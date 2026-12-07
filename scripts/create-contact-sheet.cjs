'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const DEFAULTS = Object.freeze({
  samples: 16,
  columns: 4,
  thumbWidth: 320,
  padding: 12,
  margin: 12,
});

const USAGE = 'Usage: node scripts/create-contact-sheet.cjs <input-video> [output-image] [--samples 16] [--columns 4] [--thumb-width 320] [--padding 12] [--margin 12] [--force]';

const parseRational = (value) => {
  if (typeof value !== 'string' && typeof value !== 'number') return NaN;
  const text = String(value);
  if (!text.includes('/')) {
    const decimal = Number(text);
    return Number.isFinite(decimal) ? decimal : NaN;
  }
  const [numerator, denominator] = text.split('/').map(Number);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return NaN;
  return numerator / denominator;
};

const getFrameRate = (videoStream) => {
  const average = parseRational(videoStream?.avg_frame_rate);
  if (Number.isFinite(average) && average > 0) return average;
  return parseRational(videoStream?.r_frame_rate);
};

const parseIntegerOption = (value, name, min, max) => {
  if (!/^\d+$/.test(String(value))) throw new Error('Invalid ' + name + ': expected a whole number.');
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(name + ' must be between ' + min + ' and ' + max + '.');
  }
  return number;
};

const parseArgs = (args) => {
  const positional = [];
  const options = {...DEFAULTS, force: false};
  const optionMap = {
    '--samples': ['samples', 2, 64, 'samples'],
    '--columns': ['columns', 1, 8, 'columns'],
    '--thumb-width': ['thumbWidth', 80, 1280, 'thumb width'],
    '--padding': ['padding', 0, 128, 'padding'],
    '--margin': ['margin', 0, 128, 'margin'],
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--force') {
      options.force = true;
      continue;
    }
    if (arg.startsWith('--')) {
      const definition = optionMap[arg];
      if (!definition) throw new Error('Unknown option: ' + arg);
      const value = args[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error('Missing value for ' + arg + '.');
      }
      options[definition[0]] = parseIntegerOption(value, definition[3], definition[1], definition[2]);
      index += 1;
      continue;
    }
    positional.push(arg);
  }

  if (positional.length < 1 || positional.length > 2) throw new Error(USAGE);
  const inputPath = path.resolve(positional[0]);
  const outputPath = path.resolve(
    positional[1] || path.join(path.dirname(inputPath), path.basename(inputPath, path.extname(inputPath)) + '.contact-sheet.jpg'),
  );
  if (inputPath === outputPath) throw new Error('Output image must not overwrite input video.');
  const extension = path.extname(outputPath).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(extension)) {
    throw new Error('Output image must use .jpg, .jpeg, .png, or .webp.');
  }
  if (options.columns > options.samples) throw new Error('Columns cannot exceed the number of samples.');

  return {...options, inputPath, outputPath, manifestPath: outputPath + '.json'};
};

const getEffectiveSampleCount = (requestedCount, durationSeconds, frameRate) => {
  if (!Number.isSafeInteger(requestedCount) || requestedCount < 2 || requestedCount > 64) {
    throw new Error('Requested sample count must be between 2 and 64.');
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error('Video duration must be a positive finite number.');
  }
  if (!Number.isFinite(frameRate) || frameRate <= 0) {
    throw new Error('Video frame rate must be a positive finite number.');
  }
  return Math.min(requestedCount, Math.max(2, Math.floor(durationSeconds * frameRate)));
};

const buildSampleTimestamps = (durationSeconds, sampleCount, frameRate) => {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error('Video duration must be a positive finite number.');
  }
  if (!Number.isSafeInteger(sampleCount) || sampleCount < 2 || sampleCount > 64) {
    throw new Error('Sample count must be between 2 and 64.');
  }
  if (!Number.isFinite(frameRate) || frameRate <= 0) {
    throw new Error('Video frame rate must be a positive finite number.');
  }

  const lastFrameTime = durationSeconds - 1 / frameRate;
  if (lastFrameTime <= 0) {
    throw new Error('Video duration must contain at least two frames.');
  }
  const timestamps = [];
  for (let index = 0; index < sampleCount; index += 1) {
    timestamps.push(Number((lastFrameTime * index / (sampleCount - 1)).toFixed(3)));
  }
  return timestamps;
};

const getThumbnailDimensions = (videoWidth, videoHeight, thumbWidth) => {
  if (!Number.isSafeInteger(videoWidth) || videoWidth <= 0 ||
      !Number.isSafeInteger(videoHeight) || videoHeight <= 0 ||
      !Number.isSafeInteger(thumbWidth) || thumbWidth <= 0) {
    throw new Error('Video and thumbnail dimensions must be positive integers.');
  }
  return {
    width: thumbWidth,
    height: Math.max(1, Math.round(thumbWidth * videoHeight / videoWidth)),
  };
};

const getGridDimensions = (sampleCount, requestedColumns) => {
  if (!Number.isSafeInteger(sampleCount) || sampleCount < 1 || sampleCount > 64) {
    throw new Error('Sample count for grid must be between 1 and 64.');
  }
  if (!Number.isSafeInteger(requestedColumns) || requestedColumns < 1 || requestedColumns > 8) {
    throw new Error('Grid columns must be between 1 and 8.');
  }
  const columns = Math.min(sampleCount, requestedColumns);
  return {columns, rows: Math.ceil(sampleCount / columns)};
};

const buildTileFilter = ({columns, rows, padding, margin}) => {
  for (const [name, value, min, max] of [
    ['columns', columns, 1, 8],
    ['rows', rows, 1, 64],
    ['padding', padding, 0, 128],
    ['margin', margin, 0, 128],
  ]) {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new Error(name + ' is outside its supported range.');
    }
  }
  return 'tile=' + columns + 'x' + rows +
    ':padding=' + padding + ':margin=' + margin + ':color=0x202020';
};

const run = (command, args, label) => {
  const result = spawnSync(command, args, {encoding: 'utf8', maxBuffer: 4 * 1024 * 1024});
  if (result.error || result.status !== 0) {
    const detail = result.error?.message || result.stderr?.trim() || (command + ' exited with status ' + result.status);
    throw new Error(label + ' failed: ' + detail);
  }
  return result.stdout;
};

const readVideoMetadata = (inputPath) => {
  if (!fs.existsSync(inputPath) || !fs.statSync(inputPath).isFile()) {
    throw new Error('Input video not found: ' + inputPath);
  }
  const output = run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration:stream=codec_type,width,height,avg_frame_rate,r_frame_rate',
    '-of', 'json',
    inputPath,
  ], 'ffprobe');
  const metadata = JSON.parse(output);
  const video = (metadata.streams || []).find((stream) => stream.codec_type === 'video');
  const durationSeconds = Number(metadata.format?.duration);
  const frameRate = getFrameRate(video);
  if (!video || !Number.isSafeInteger(video.width) || !Number.isSafeInteger(video.height)) {
    throw new Error('Input does not contain a video stream with valid dimensions.');
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 ||
      !Number.isFinite(frameRate) || frameRate <= 0) {
    throw new Error('Input video has invalid duration or frame-rate metadata.');
  }
  return {durationSeconds, frameRate, width: video.width, height: video.height};
};

const createContactSheet = (options) => {
  const metadata = readVideoMetadata(options.inputPath);
  const sampleCount = getEffectiveSampleCount(options.samples, metadata.durationSeconds, metadata.frameRate);
  const timestamps = buildSampleTimestamps(metadata.durationSeconds, sampleCount, metadata.frameRate);
  const thumbnail = getThumbnailDimensions(metadata.width, metadata.height, options.thumbWidth);
  const grid = getGridDimensions(timestamps.length, options.columns);
  const tileFilter = buildTileFilter({
    columns: grid.columns,
    rows: grid.rows,
    padding: options.padding,
    margin: options.margin,
  });
  const outputExtension = path.extname(options.outputPath).toLowerCase();
  const outputPixelFormat = ['.jpg', '.jpeg'].includes(outputExtension)
    ? 'yuvj420p'
    : outputExtension === '.png' ? 'rgb24' : 'yuv420p';

  fs.mkdirSync(path.dirname(options.outputPath), {recursive: true});
  if (!options.force && fs.existsSync(options.outputPath)) {
    throw new Error('Output already exists. Pass --force to replace it: ' + options.outputPath);
  }
  if (!options.force && fs.existsSync(options.manifestPath)) {
    throw new Error('Manifest already exists. Pass --force to replace it: ' + options.manifestPath);
  }

  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'imperal-contact-sheet-'));
  try {
    const framePattern = path.join(tempDirectory, 'frame-%03d.jpg');
    const videoFilter = 'scale=' + thumbnail.width + ':' + thumbnail.height +
      ':force_original_aspect_ratio=decrease,pad=' + thumbnail.width + ':' + thumbnail.height +
      ':(ow-iw)/2:(oh-ih)/2:color=0x202020';

    timestamps.forEach((timestamp, index) => {
      const framePath = path.join(tempDirectory, 'frame-' + String(index).padStart(3, '0') + '.jpg');
      run('ffmpeg', [
        '-hide_banner', '-loglevel', 'error',
        '-ss', timestamp.toFixed(3),
        '-i', options.inputPath,
        '-map', '0:v:0',
        '-frames:v', '1',
        '-vf', videoFilter,
        '-q:v', '3',
        // FFmpeg's MJPEG encoder requires an explicit full-range pixel format.
        '-pix_fmt', 'yuvj420p',
        '-y', framePath,
      ], 'Frame extraction at ' + timestamp.toFixed(3) + ' seconds');
      if (!fs.existsSync(framePath) || fs.statSync(framePath).size === 0) {
        throw new Error('FFmpeg did not produce the expected frame at ' + timestamp.toFixed(3) + ' seconds.');
      }
    });

    run('ffmpeg', [
      '-hide_banner', '-loglevel', 'error',
      '-framerate', '1',
      '-start_number', '0',
      '-i', framePattern,
      '-frames:v', '1',
      '-vf', tileFilter,
      '-q:v', '2',
      // Select a pixel format supported by the chosen image encoder.
      '-pix_fmt', outputPixelFormat,
      '-y', options.outputPath,
    ], 'Contact sheet assembly');

    const manifest = {
      schemaVersion: 1,
      inputFile: path.basename(options.inputPath),
      outputFile: path.basename(options.outputPath),
      durationSeconds: metadata.durationSeconds,
      frameRate: metadata.frameRate,
      sourceResolution: {width: metadata.width, height: metadata.height},
      thumbnailResolution: thumbnail,
      grid: {columns: grid.columns, rows: grid.rows, padding: options.padding, margin: options.margin},
      requestedSampleCount: options.samples,
      sampleCount: timestamps.length,
      samples: timestamps.map((timestampSeconds, index) => ({index: index + 1, timestampSeconds})),
      note: 'Samples are evenly spaced from the first frame to the last frame interval; inspect the original video before approving visual quality.',
    };
    fs.writeFileSync(options.manifestPath, JSON.stringify(manifest, null, 2) + '\n', {flag: options.force ? 'w' : 'wx'});
    return {outputPath: options.outputPath, manifestPath: options.manifestPath, manifest};
  } finally {
    fs.rmSync(tempDirectory, {recursive: true, force: true});
  }
};

const main = () => {
  try {
    const options = parseArgs(process.argv.slice(2));
    const result = createContactSheet(options);
    console.log('Contact sheet created: ' + result.outputPath);
    console.log('Frame/time manifest created: ' + result.manifestPath);
    console.log('Samples: ' + result.manifest.sampleCount + ' | Grid: ' +
      result.manifest.grid.columns + 'x' + result.manifest.grid.rows);
  } catch (error) {
    console.error(error.message);
    if (error.message.startsWith('Usage:')) console.error(USAGE);
    process.exitCode = 1;
  }
};

if (require.main === module) main();

module.exports = {
  DEFAULTS,
  USAGE,
  parseRational,
  getFrameRate,
  parseArgs,
  buildSampleTimestamps,
  getEffectiveSampleCount,
  getThumbnailDimensions,
  getGridDimensions,
  buildTileFilter,
  readVideoMetadata,
  createContactSheet,
};

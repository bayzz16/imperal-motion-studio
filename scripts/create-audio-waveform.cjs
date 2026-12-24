'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const DEFAULTS = Object.freeze({width: 2048, height: 256, filter: 'peak', splitChannels: false});

function positiveInteger(value, name, min, max) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new RangeError(name + ' must be an integer between ' + min + ' and ' + max + '.');
  }
  return number;
}

function validateOptions(options = {}) {
  const width = positiveInteger(options.width ?? DEFAULTS.width, 'width', 64, 8192);
  const height = positiveInteger(options.height ?? DEFAULTS.height, 'height', 32, 4096);
  const filter = options.filter ?? DEFAULTS.filter;
  if (!['average', 'peak'].includes(filter)) {
    throw new RangeError('filter must be either average or peak.');
  }
  if (typeof (options.splitChannels ?? DEFAULTS.splitChannels) !== 'boolean') {
    throw new TypeError('splitChannels must be a boolean.');
  }
  return {width, height, filter, splitChannels: options.splitChannels ?? DEFAULTS.splitChannels};
}

function parseArgs(argv) {
  let input = null;
  let output = null;
  const options = {...DEFAULTS};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return {help: true};
    const valueOptions = {'--output': 'output', '--width': 'width', '--height': 'height', '--filter': 'filter'};
    if (valueOptions[arg]) {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error('Missing value for ' + arg + '.');
      const value = argv[++i];
      if (valueOptions[arg] === 'output') output = value;
      else if (valueOptions[arg] === 'width' || valueOptions[arg] === 'height') options[valueOptions[arg]] = positiveInteger(value, valueOptions[arg], valueOptions[arg] === 'width' ? 64 : 32, valueOptions[arg] === 'width' ? 8192 : 4096);
      else options.filter = value;
      continue;
    }
    if (arg === '--split-channels') {
      options.splitChannels = true;
      continue;
    }
    if (arg.startsWith('-')) throw new Error('Unknown option: ' + arg);
    if (input !== null) throw new Error('Only one input media file may be supplied.');
    input = arg;
  }
  if (!input) throw new Error('Input media file is required.');
  return {input, output, options: validateOptions(options)};
}

function buildFilter(options) {
  const checked = validateOptions(options);
  return 'showwavespic=s=' + checked.width + 'x' + checked.height +
    ':split_channels=' + (checked.splitChannels ? 1 : 0) + ':filter=' + checked.filter;
}

function createWaveform(input, output, options = DEFAULTS, dependencies = {}) {
  const inputPath = path.resolve(input);
  if (!fs.existsSync(inputPath) || !fs.statSync(inputPath).isFile()) {
    throw new Error('Input media file does not exist or is not a file: ' + inputPath);
  }
  const outputPath = path.resolve(output || path.join('out', path.basename(inputPath, path.extname(inputPath)) + '.waveform.png'));
  if (inputPath === outputPath) throw new Error('Output path must not overwrite the input media file.');
  const checked = validateOptions(options);
  fs.mkdirSync(path.dirname(outputPath), {recursive: true});
  const graph = '[0:a:0]' + buildFilter(checked) + '[wave]';
  const run = dependencies.spawnSync || spawnSync;
  const result = run(dependencies.ffmpegPath || 'ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', inputPath,
    '-filter_complex', graph, '-map', '[wave]', '-frames:v', '1', outputPath,
  ], {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024});
  if (result.error) throw new Error('Could not run FFmpeg: ' + result.error.message);
  if (result.status !== 0) throw new Error((result.stderr || 'FFmpeg waveform generation failed.').trim());
  if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size === 0) {
    throw new Error('FFmpeg reported success but did not create a non-empty waveform image.');
  }
  return {
    input: inputPath,
    output: outputPath,
    dimensions: {width: checked.width, height: checked.height},
    filter: checked.filter,
    splitChannels: checked.splitChannels,
    mode: 'waveform-preview',
    note: 'This is a visual amplitude overview, not a loudness, clipping, or audio-quality certification.',
  };
}

function main(argv = process.argv.slice(2)) {
  try {
    const parsed = parseArgs(argv);
    if (parsed.help) {
      console.log('Usage: node scripts/create-audio-waveform.cjs <media-file> [--output out/waveform.png] [--width 2048] [--height 256] [--filter peak|average] [--split-channels]');
      console.log('Requires FFmpeg with the showwavespic filter. Creates a PNG preview; does not modify source media.');
      return;
    }
    console.log(JSON.stringify(createWaveform(parsed.input, parsed.output, parsed.options), null, 2));
  } catch (error) {
    console.error('Audio waveform generation failed: ' + error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = {DEFAULTS, positiveInteger, validateOptions, parseArgs, buildFilter, createWaveform};

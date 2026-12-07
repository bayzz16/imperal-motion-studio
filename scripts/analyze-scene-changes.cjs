'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const DEFAULT_THRESHOLD = 12;
const USAGE = 'Usage: node scripts/analyze-scene-changes.cjs <input-video> [--threshold 12] [--output report.json] [--force]';

const parseTimestamp = (value) => {
  if (typeof value !== 'string' || value.trim() === '') return NaN;
  const text = value.trim();
  if (!text.includes(':')) {
    const seconds = Number(text);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : NaN;
  }
  const parts = text.split(':').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part) || part < 0)) return NaN;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
};

const parseSceneChanges = (log) => {
  const detections = [];
  const pattern = /lavfi\.scd\.score:\s*([0-9]+(?:\.[0-9]+)?)\s*,\s*lavfi\.scd\.time:\s*([0-9:.]+)/g;
  for (const match of log.matchAll(pattern)) {
    const score = Number(match[1]);
    const timeSeconds = parseTimestamp(match[2]);
    if (!Number.isFinite(score) || !Number.isFinite(timeSeconds)) continue;
    detections.push({timeSeconds, score});
  }
  return detections;
};

const parseArgs = (args) => {
  const positional = [];
  const options = {threshold: DEFAULT_THRESHOLD, outputPath: null, force: false};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--force') {
      options.force = true;
      continue;
    }
    if (arg === '--threshold' || arg === '--output') {
      const value = args[index + 1];
      if (value === undefined || value.startsWith('--')) throw new Error('Missing value for ' + arg + '.');
      if (arg === '--threshold') {
        const threshold = Number(value);
        if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
          throw new Error('Threshold must be a number from 0 to 100.');
        }
        options.threshold = threshold;
      } else {
        options.outputPath = path.resolve(value);
      }
      index += 1;
      continue;
    }
    if (arg.startsWith('--')) throw new Error('Unknown option: ' + arg);
    positional.push(arg);
  }
  if (positional.length !== 1) throw new Error(USAGE);
  const inputPath = path.resolve(positional[0]);
  const outputPath = options.outputPath ||
    path.join(path.dirname(inputPath), path.basename(inputPath, path.extname(inputPath)) + '.scene-changes.json');
  if (inputPath === outputPath) throw new Error('Report output must not overwrite the input video.');
  return {...options, inputPath, outputPath};
};

const run = (command, args, label) => {
  const result = spawnSync(command, args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
  if (result.error) throw new Error(label + ': ' + result.error.message);
  if (result.status !== 0) throw new Error(label + ': ' + (result.stderr || 'process failed').trim());
  return result;
};

const analyzeVideo = (inputPath, threshold = DEFAULT_THRESHOLD) => {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
    throw new Error('Threshold must be a number from 0 to 100.');
  }
  const probe = run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration:stream=codec_type',
    '-of', 'json',
    inputPath,
  ], 'FFprobe failed');
  const metadata = JSON.parse(probe.stdout);
  const durationSeconds = Number(metadata?.format?.duration);
  if (!Array.isArray(metadata?.streams) || !metadata.streams.some((stream) => stream.codec_type === 'video')) {
    throw new Error('Input file has no video stream.');
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error('Input video duration is invalid.');
  }

  const scan = run('ffmpeg', [
    '-hide_banner', '-i', inputPath,
    '-vf', 'scdet=threshold=' + threshold,
    '-an', '-f', 'null', '-',
  ], 'FFmpeg scene-change scan failed');
  const detections = parseSceneChanges(scan.stderr || '');

  return {
    source: path.basename(inputPath),
    durationSeconds,
    detector: 'FFmpeg scdet',
    threshold,
    detectionCount: detections.length,
    detections,
    interpretation: 'Detections are visual-change candidates, not proof of an editorial cut or an animation defect. Fast motion, flashes, and large camera moves can also trigger them.',
  };
};

const main = () => {
  const options = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(options.inputPath) || !fs.statSync(options.inputPath).isFile()) {
    throw new Error('Input video not found: ' + options.inputPath);
  }
  if (fs.existsSync(options.outputPath) && !options.force) {
    throw new Error('Report already exists: ' + options.outputPath + '. Pass --force to replace it.');
  }
  const report = analyzeVideo(options.inputPath, options.threshold);
  fs.writeFileSync(options.outputPath, JSON.stringify(report, null, 2) + '\n', {flag: options.force ? 'w' : 'wx'});
  console.log('Scene-change analysis completed');
  console.log('Video: ' + report.source);
  console.log('Duration: ' + report.durationSeconds.toFixed(2) + ' s');
  console.log('Threshold: ' + report.threshold);
  console.log('Candidates: ' + report.detectionCount);
  console.log('Report: ' + options.outputPath);
  console.log('Review candidates against the contact sheet; detections are advisory.');
};

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {DEFAULT_THRESHOLD, parseTimestamp, parseSceneChanges, parseArgs, analyzeVideo};

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const DEFAULTS = Object.freeze({peakWarningDbfs: -1});
const OVERALL_KEYS = Object.freeze({
  'DC offset': 'dcOffset',
  'Peak level dB': 'peakLevelDbfs',
  'RMS level dB': 'rmsLevelDbfs',
  'Crest factor': 'crestFactor',
  'Peak count': 'peakCount',
  'Number of samples': 'numberOfSamples',
});

function finiteNumber(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseAstats(stderr) {
  if (typeof stderr !== 'string') throw new TypeError('FFmpeg stderr must be text.');
  const lines = stderr.split(/\r?\n/);
  const overallIndex = lines.findIndex((line) => /\bOverall\s*$/.test(line));
  if (overallIndex < 0) throw new Error('FFmpeg astats Overall section was not found.');

  const measurements = Object.fromEntries(Object.values(OVERALL_KEYS).map((key) => [key, null]));
  for (const line of lines.slice(overallIndex + 1)) {
    const match = line.match(/\]\s*([^:]+):\s*([^\s]+)/);
    if (!match) continue;
    const key = OVERALL_KEYS[match[1].trim()];
    if (key) measurements[key] = finiteNumber(match[2]);
  }

  if (measurements.peakLevelDbfs === null && measurements.rmsLevelDbfs === null) {
    throw new Error('FFmpeg astats Overall section did not contain usable peak or RMS measurements.');
  }
  return measurements;
}

function validateOptions(options) {
  const peakWarningDbfs = finiteNumber(options.peakWarningDbfs);
  if (peakWarningDbfs === null || peakWarningDbfs > 0 || peakWarningDbfs < -24) {
    throw new RangeError('peakWarningDbfs must be between -24 and 0 dBFS.');
  }
  return {peakWarningDbfs};
}

function parseArgs(argv) {
  let file = null;
  let output = null;
  const options = {...DEFAULTS};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return {help: true};
    if (arg === '--output') {
      if (!argv[i + 1]) throw new Error('Missing value for --output.');
      output = argv[++i];
      continue;
    }
    if (arg === '--peak-warning-dbfs') {
      if (!argv[i + 1]) throw new Error('Missing value for --peak-warning-dbfs.');
      options.peakWarningDbfs = finiteNumber(argv[++i]);
      if (options.peakWarningDbfs === null) throw new Error('--peak-warning-dbfs must be numeric.');
      continue;
    }
    if (arg.startsWith('-')) throw new Error('Unknown option: ' + arg);
    if (file !== null) throw new Error('Only one input media file may be supplied.');
    file = arg;
  }
  if (!file) throw new Error('Input media file is required.');
  return {file, output, options: validateOptions(options)};
}

function analyzeFile(file, options = DEFAULTS, dependencies = {}) {
  const absolute = path.resolve(file);
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
    throw new Error('Input media file does not exist or is not a file: ' + absolute);
  }
  const checked = validateOptions(options);
  const run = dependencies.spawnSync || spawnSync;
  const result = run(dependencies.ffmpegPath || 'ffmpeg', [
    '-hide_banner', '-nostats', '-i', absolute, '-vn',
    '-af', 'astats=metadata=0:reset=0', '-f', 'null', '-',
  ], {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024});
  if (result.error) throw new Error('Could not run FFmpeg: ' + result.error.message);
  if (result.status !== 0) throw new Error((result.stderr || 'FFmpeg audio signal analysis failed.').trim());

  const measurements = parseAstats(result.stderr || '');
  const peak = measurements.peakLevelDbfs;
  const peakWarning = peak !== null && peak >= checked.peakWarningDbfs;
  return {
    file: absolute,
    mode: 'analysis-only',
    measurements,
    checks: {
      peakWarningDbfs: checked.peakWarningDbfs,
      peakHeadroomDb: peak === null ? null : Number((-peak).toFixed(3)),
      peakWarning,
      dcOffsetWarning: measurements.dcOffset === null ? null : Math.abs(measurements.dcOffset) >= 0.01,
    },
    note: 'Peak warnings indicate low digital headroom, not proof of clipping. This analysis does not measure true peak, loudness compliance, or audible quality and does not modify media.',
  };
}

function main(argv = process.argv.slice(2)) {
  try {
    const parsed = parseArgs(argv);
    if (parsed.help) {
      console.log('Usage: node scripts/analyze-audio-signal.cjs <media-file> [--peak-warning-dbfs -1] [--output report.json]');
      console.log('Analysis only; requires FFmpeg with the astats filter. Does not modify media; --output writes only a JSON report.');
      return;
    }
    const report = analyzeFile(parsed.file, parsed.options);
    const json = JSON.stringify(report, null, 2) + '\n';
    if (parsed.output) fs.writeFileSync(path.resolve(parsed.output), json, 'utf8');
    else process.stdout.write(json);
  } catch (error) {
    console.error('Audio signal audit failed: ' + error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = {DEFAULTS, OVERALL_KEYS, finiteNumber, parseAstats, validateOptions, parseArgs, analyzeFile};

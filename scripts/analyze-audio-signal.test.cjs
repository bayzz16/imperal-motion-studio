'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {parseAstats, validateOptions, parseArgs, analyzeFile} = require('./analyze-audio-signal.cjs');

const sample = `[Parsed_astats_0 @ 0x1] Channel: 1
[Parsed_astats_0 @ 0x1] Peak level dB: -0.20
[Parsed_astats_0 @ 0x1] Overall
[Parsed_astats_0 @ 0x1] DC offset: 0.012000
[Parsed_astats_0 @ 0x1] Peak level dB: -0.200000
[Parsed_astats_0 @ 0x1] RMS level dB: -18.400000
[Parsed_astats_0 @ 0x1] Crest factor: 8.1
[Parsed_astats_0 @ 0x1] Peak count: 3.000000
[Parsed_astats_0 @ 0x1] Number of samples: 48000`;

test('parses only the Overall astats measurements, not per-channel values', () => {
  assert.deepEqual(parseAstats(sample), {
    dcOffset: 0.012, peakLevelDbfs: -0.2, rmsLevelDbfs: -18.4,
    crestFactor: 8.1, peakCount: 3, numberOfSamples: 48000,
  });
});

test('preserves unavailable measurements as null', () => {
  assert.equal(parseAstats(sample.replace('Peak level dB: -0.200000', 'Peak level dB: -inf')).peakLevelDbfs, null);
});

test('rejects missing or unusable Overall measurements', () => {
  assert.throws(() => parseAstats('no astats output'), /Overall section/);
  assert.throws(() => parseAstats('[x] Overall\n[x] DC offset: 0'), /usable peak or RMS/);
});

test('validates peak warning threshold', () => {
  assert.deepEqual(validateOptions({peakWarningDbfs: -3}), {peakWarningDbfs: -3});
  assert.throws(() => validateOptions({peakWarningDbfs: 1}), RangeError);
  assert.throws(() => validateOptions({peakWarningDbfs: -30}), RangeError);
});

test('parses CLI arguments and rejects unknown or missing options', () => {
  assert.deepEqual(parseArgs(['clip.wav', '--peak-warning-dbfs', '-2', '--output', 'report.json']), {
    file: 'clip.wav', output: 'report.json', options: {peakWarningDbfs: -2},
  });
  assert.equal(parseArgs(['--help']).help, true);
  assert.throws(() => parseArgs([]), /required/);
  assert.throws(() => parseArgs(['clip.wav', '--output']), /Missing value/);
  assert.throws(() => parseArgs(['clip.wav', '--wat']), /Unknown option/);
});

test('runs FFmpeg through an injectable runner and reports headroom without claiming clipping', () => {
  const file = path.join(os.tmpdir(), 'imperal-audio-signal-test.wav');
  fs.writeFileSync(file, 'fixture');
  try {
    const report = analyzeFile(file, {peakWarningDbfs: -1}, {
      spawnSync: (_command, args) => {
        assert.ok(args.includes('astats=metadata=0:reset=0'));
        return {status: 0, stderr: sample};
      },
    });
    assert.equal(report.checks.peakWarning, true);
    assert.equal(report.checks.peakHeadroomDb, 0.2);
    assert.equal(report.checks.dcOffsetWarning, true);
    assert.match(report.note, /not proof of clipping/);
    assert.equal(report.mode, 'analysis-only');
  } finally {
    fs.rmSync(file, {force: true});
  }
});

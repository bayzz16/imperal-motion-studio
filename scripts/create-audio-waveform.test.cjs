'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {validateOptions, parseArgs, buildFilter, createWaveform} = require('./create-audio-waveform.cjs');

test('validates bounded dimensions and supported filters', () => {
  assert.deepEqual(validateOptions({width: 1024, height: 128, filter: 'average', splitChannels: true}), {
    width: 1024, height: 128, filter: 'average', splitChannels: true,
  });
  assert.throws(() => validateOptions({width: 10}), RangeError);
  assert.throws(() => validateOptions({height: 5000}), RangeError);
  assert.throws(() => validateOptions({filter: 'loudness'}), RangeError);
  assert.throws(() => validateOptions({splitChannels: 'yes'}), TypeError);
});

test('parses CLI options and rejects missing or unknown arguments', () => {
  assert.deepEqual(parseArgs(['voice.wav', '--width', '1024', '--height', '128', '--filter', 'average', '--split-channels']), {
    input: 'voice.wav', output: null,
    options: {width: 1024, height: 128, filter: 'average', splitChannels: true},
  });
  assert.equal(parseArgs(['--help']).help, true);
  assert.throws(() => parseArgs([]), /required/);
  assert.throws(() => parseArgs(['voice.wav', '--width']), /Missing value/);
  assert.throws(() => parseArgs(['voice.wav', '--unknown']), /Unknown option/);
});

test('builds a constrained FFmpeg showwavespic filtergraph', () => {
  assert.equal(buildFilter({width: 800, height: 120, filter: 'peak', splitChannels: true}),
    'showwavespic=s=800x120:split_channels=1:filter=peak');
});

test('invokes FFmpeg without a shell and verifies the generated file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'imperal-waveform-'));
  const input = path.join(dir, 'voice.wav');
  const output = path.join(dir, 'waveform.png');
  fs.writeFileSync(input, 'fixture');
  try {
    const report = createWaveform(input, output, {width: 800, height: 120}, {
      spawnSync: (command, args, options) => {
        assert.equal(command, 'ffmpeg');
        assert.equal(options.encoding, 'utf8');
        assert.ok(args.includes('[0:a:0]showwavespic=s=800x120:split_channels=0:filter=peak[wave]'));
        fs.writeFileSync(output, Buffer.from('PNG fixture'));
        return {status: 0, stderr: ''};
      },
    });
    assert.equal(report.mode, 'waveform-preview');
    assert.equal(report.dimensions.width, 800);
    assert.ok(fs.statSync(output).size > 0);
    assert.throws(() => createWaveform(input, input, {}), /must not overwrite/);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('creates a real PNG from a generated sine wave when FFmpeg is available', (t) => {
  const version = spawnSync('ffmpeg', ['-version'], {encoding: 'utf8'});
  if (version.error || version.status !== 0) {
    t.skip('FFmpeg is not installed in this environment.');
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'imperal-waveform-integration-'));
  const input = path.join(dir, 'tone.wav');
  const output = path.join(dir, 'tone.png');
  try {
    const generated = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.3', input], {encoding: 'utf8'});
    assert.equal(generated.status, 0, generated.stderr);
    createWaveform(input, output, {width: 512, height: 96, splitChannels: true});
    const png = fs.readFileSync(output);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), 512);
    assert.equal(png.readUInt32BE(20), 96);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

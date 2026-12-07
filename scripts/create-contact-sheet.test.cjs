'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {
  parseRational,
  getFrameRate,
  buildSampleTimestamps,
  getEffectiveSampleCount,
  parseArgs,
  buildTileFilter,
  getThumbnailDimensions,
  getGridDimensions,
  createContactSheet,
} = require('./create-contact-sheet.cjs');

test('parseRational accepts decimal and rational frame rates', () => {
  assert.equal(parseRational('30/1'), 30);
  assert.equal(parseRational('24000/1001'), 24000 / 1001);
  assert.equal(parseRational('29.97'), 29.97);
  assert.ok(Number.isNaN(parseRational('0/0')));
  assert.ok(Number.isNaN(parseRational('invalid')));
});

test('frame-rate selection falls back when the average rate is unusable', () => {
  assert.equal(getFrameRate({avg_frame_rate: '0/0', r_frame_rate: '25/1'}), 25);
  assert.equal(getFrameRate({avg_frame_rate: '24000/1001', r_frame_rate: '24/1'}), 24000 / 1001);
  assert.ok(Number.isNaN(getFrameRate({avg_frame_rate: '0/0', r_frame_rate: '0/0'})));
});

test('sample timestamps span the clip without selecting its exclusive end', () => {
  const samples = buildSampleTimestamps(10, 5, 30);
  assert.equal(samples.length, 5);
  assert.equal(samples[0], 0);
  assert.ok(samples[4] < 10);
  assert.ok(Math.abs(samples[4] - (10 - 1 / 30)) < 0.001);
  for (let i = 1; i < samples.length; i += 1) {
    assert.ok(samples[i] > samples[i - 1]);
  }
});

test('short videos reduce the requested sample count to available frames', () => {
  assert.equal(getEffectiveSampleCount(16, 0.5, 30), 15);
  assert.equal(getEffectiveSampleCount(8, 10, 30), 8);
  assert.throws(() => getEffectiveSampleCount(1, 10, 30), /between 2 and 64/);
});

test('sample timestamp inputs are validated', () => {
  assert.throws(() => buildSampleTimestamps(0, 5, 30), /duration/);
  assert.throws(() => buildSampleTimestamps(10, 1, 30), /between 2 and 64/);
  assert.throws(() => buildSampleTimestamps(10, 65, 30), /between 2 and 64/);
  assert.throws(() => buildSampleTimestamps(10, 4, 0), /frame rate/);
});

test('CLI arguments have safe defaults and accept supported options', () => {
  const defaults = parseArgs(['/tmp/source.mp4']);
  assert.equal(defaults.inputPath, '/tmp/source.mp4');
  assert.equal(defaults.samples, 16);
  assert.equal(defaults.columns, 4);
  assert.equal(defaults.thumbWidth, 320);

  const custom = parseArgs([
    '/tmp/source.mp4',
    '/tmp/review.png',
    '--samples', '12',
    '--columns', '3',
    '--thumb-width', '240',
  ]);
  assert.equal(custom.outputPath, '/tmp/review.png');
  assert.equal(custom.samples, 12);
  assert.equal(custom.columns, 3);
  assert.equal(custom.thumbWidth, 240);
});

test('CLI rejects malformed, unsupported, and conflicting options', () => {
  assert.throws(() => parseArgs([]), /Usage/);
  assert.throws(() => parseArgs(['/tmp/source.mp4', '--samples', 'many']), /samples/);
  assert.throws(() => parseArgs(['/tmp/source.mp4', '--columns', '9']), /columns/);
  assert.throws(() => parseArgs(['/tmp/source.mp4', '--thumb-width', '20']), /thumb width/);
  assert.throws(() => parseArgs(['/tmp/source.mp4', '--unknown', '1']), /Unknown option/);
  assert.throws(() => parseArgs(['/tmp/source.mp4', '/tmp/source.mp4']), /must not overwrite input/);
  assert.throws(() => parseArgs(['/tmp/source.mp4', '/tmp/review.mov']), /Output image must use/);
});

test('grid geometry never allocates empty columns for short clips', () => {
  assert.deepEqual(getGridDimensions(3, 4), {columns: 3, rows: 1});
  assert.deepEqual(getGridDimensions(16, 4), {columns: 4, rows: 4});
  assert.throws(() => getGridDimensions(0, 4), /between 1 and 64/);
});

test('tile geometry and filter use deterministic rows and columns', () => {
  assert.deepEqual(getThumbnailDimensions(1920, 1080, 320), {width: 320, height: 180});
  assert.deepEqual(getThumbnailDimensions(1080, 1920, 320), {width: 320, height: 569});
  assert.equal(
    buildTileFilter({columns: 4, rows: 3, padding: 12, margin: 16}),
    'tile=4x3:padding=12:margin=16:color=0x202020',
  );
});

const ffmpegAvailable = spawnSync('ffmpeg', ['-version'], {stdio: 'ignore'}).status === 0;
const ffprobeAvailable = spawnSync('ffprobe', ['-version'], {stdio: 'ignore'}).status === 0;

test('creates a real contact sheet and frame manifest from a synthetic MP4', {
  skip: ffmpegAvailable && ffprobeAvailable ? false : 'FFmpeg and FFprobe are required for this integration test',
}, () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'imperal-contact-sheet-test-'));
  try {
    const inputPath = path.join(directory, 'synthetic.mp4');
    const outputPath = path.join(directory, 'review.jpg');
    const generated = spawnSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=24:duration=2',
      '-an', '-c:v', 'mpeg4', '-pix_fmt', 'yuv420p', '-y', inputPath,
    ], {encoding: 'utf8'});
    assert.equal(generated.status, 0, generated.stderr || 'Could not create synthetic MP4');

    const result = createContactSheet(parseArgs([
      inputPath, outputPath, '--samples', '4', '--columns', '2', '--thumb-width', '160',
    ]));
    assert.ok(fs.statSync(result.outputPath).size > 0);
    assert.equal(result.manifest.sampleCount, 4);
    assert.equal(result.manifest.grid.rows, 2);
    assert.equal(result.manifest.samples[0].timestampSeconds, 0);
    assert.ok(result.manifest.samples[3].timestampSeconds < result.manifest.durationSeconds);
    const savedManifest = JSON.parse(fs.readFileSync(result.manifestPath, 'utf8'));
    assert.equal(savedManifest.sampleCount, 4);

    const imageProbe = spawnSync('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height', '-of', 'json', outputPath,
    ], {encoding: 'utf8'});
    assert.equal(imageProbe.status, 0, imageProbe.stderr || 'Could not inspect contact sheet image');
    const dimensions = JSON.parse(imageProbe.stdout).streams[0];
    assert.equal(dimensions.width, 356);
    assert.equal(dimensions.height, 216);
  } finally {
    fs.rmSync(directory, {recursive: true, force: true});
  }
});

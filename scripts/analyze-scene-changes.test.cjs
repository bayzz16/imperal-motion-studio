'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const test = require('node:test');
const {DEFAULT_THRESHOLD, parseTimestamp, parseSceneChanges, parseArgs} = require('./analyze-scene-changes.cjs');

const hasFfmpeg = spawnSync('ffmpeg', ['-version'], {encoding: 'utf8'}).status === 0 &&
  spawnSync('ffprobe', ['-version'], {encoding: 'utf8'}).status === 0;

test('uses a conservative documented default threshold', () => {
  assert.equal(DEFAULT_THRESHOLD, 12);
});

test('parses decimal and clock timestamps without accepting invalid values', () => {
  assert.equal(parseTimestamp('1.25'), 1.25);
  assert.equal(parseTimestamp('00:02:03.500'), 123.5);
  assert.ok(Number.isNaN(parseTimestamp('not-a-time')));
  assert.ok(Number.isNaN(parseTimestamp('-1')));
});

test('parses scene-change log lines and ignores unrelated or malformed lines', () => {
  const parsed = parseSceneChanges(
    '[scdet] lavfi.scd.score: 15.625, lavfi.scd.time: 1\n' +
    '[scdet] lavfi.scd.score: 20.125, lavfi.scd.time: 00:00:02.500\n' +
    '[other] unrelated diagnostic\n' +
    '[scdet] lavfi.scd.score: invalid, lavfi.scd.time: 3\n',
  );
  assert.deepEqual(parsed, [
    {timeSeconds: 1, score: 15.625},
    {timeSeconds: 2.5, score: 20.125},
  ]);
});

test('validates CLI options and prevents invalid thresholds', () => {
  assert.equal(parseArgs(['clip.mp4']).threshold, DEFAULT_THRESHOLD);
  assert.equal(parseArgs(['clip.mp4', '--threshold', '8.5']).threshold, 8.5);
  assert.throws(() => parseArgs(['clip.mp4', '--threshold', '101']), /0 to 100/);
  assert.throws(() => parseArgs(['clip.mp4', '--unknown']), /Unknown option/);
  assert.throws(() => parseArgs([]), /Usage:/);
});

test('detects a hard cut in a synthetic video and writes a timestamped JSON report', {skip: !hasFfmpeg}, (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'imperal-scene-change-'));
  t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
  const video = path.join(directory, 'hard-cut.mp4');
  const report = path.join(directory, 'report.json');
  const generated = spawnSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'color=c=red:s=160x90:r=24:d=1',
    '-f', 'lavfi', '-i', 'color=c=blue:s=160x90:r=24:d=1',
    '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0[v]',
    '-map', '[v]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video, '-y',
  ], {encoding: 'utf8'});
  assert.equal(generated.status, 0, generated.stderr);

  const analyzed = spawnSync(process.execPath, [
    path.join(__dirname, 'analyze-scene-changes.cjs'),
    video, '--output', report,
  ], {encoding: 'utf8'});
  assert.equal(analyzed.status, 0, analyzed.stderr);
  const result = JSON.parse(fs.readFileSync(report, 'utf8'));
  assert.equal(result.detector, 'FFmpeg scdet');
  assert.equal(result.threshold, DEFAULT_THRESHOLD);
  assert.ok(result.durationSeconds > 1.9 && result.durationSeconds < 2.1);
  assert.ok(result.detections.some((item) => Math.abs(item.timeSeconds - 1) <= 0.1));
});

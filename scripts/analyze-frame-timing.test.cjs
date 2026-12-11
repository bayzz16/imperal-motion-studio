'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {analyzeFrameTimestamps} = require('./analyze-frame-timing.cjs');

const frames = (values) => values.map((value) => ({best_effort_timestamp_time: String(value)}));

test('identifies regular constant-like frame cadence', () => {
  const report = analyzeFrameTimestamps(frames([0, 1 / 30, 2 / 30, 3 / 30, 4 / 30]));
  assert.equal(report.frameCount, 5);
  assert.equal(report.cadence, 'constant-like');
  assert.equal(report.duplicateTimestamps, 0);
  assert.equal(report.nonMonotonicTimestamps, 0);
});

test('flags variable or irregular cadence without calling it a defect', () => {
  const report = analyzeFrameTimestamps(frames([0, 0.04, 0.08, 0.15, 0.19, 0.23]));
  assert.equal(report.cadence, 'variable-or-irregular');
  assert.ok(report.irregularIntervalCount > 0);
  assert.match(report.note, /does not prove/);
});

test('counts duplicate and backwards timestamps separately', () => {
  const report = analyzeFrameTimestamps(frames([0, 0.04, 0.04, 0.02, 0.06]));
  assert.equal(report.duplicateTimestamps, 1);
  assert.equal(report.nonMonotonicTimestamps, 1);
});

test('reports long timestamp gaps', () => {
  const report = analyzeFrameTimestamps(frames([0, 0.04, 0.08, 0.30, 0.34]));
  assert.equal(report.largeGaps.length, 1);
  assert.ok(report.largeGaps[0].seconds > 0.2);
});

test('rejects malformed frame data and invalid options', () => {
  assert.throws(() => analyzeFrameTimestamps(null), /array/);
  assert.throws(() => analyzeFrameTimestamps([{best_effort_timestamp_time: 'N/A'}]), /valid/);
});

test('handles empty and single-frame streams explicitly', () => {
  assert.equal(analyzeFrameTimestamps([]).cadence, 'insufficient-data');
  const single = analyzeFrameTimestamps(frames([2]));
  assert.equal(single.durationSeconds, 0);
  assert.equal(single.medianFps, null);
});

'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {analyzeColorMetadata, isSpecified} = require('./analyze-color-metadata.cjs');

const probe = (overrides = {}) => ({
  streams: [{
    codec_type: 'video',
    codec_name: 'h264',
    width: 1920,
    height: 1080,
    pix_fmt: 'yuv420p',
    color_range: 'tv',
    color_space: 'bt709',
    color_transfer: 'bt709',
    color_primaries: 'bt709',
    ...overrides,
  }],
});

test('recognizes a fully tagged BT.709 stream without declaring its pixels correct', () => {
  const report = analyzeColorMetadata(probe());
  assert.equal(report.metadataStatus, 'complete');
  assert.equal(report.transferClass, 'other-or-sdr');
  assert.deepEqual(report.missingFields, []);
  assert.equal(report.pixelFormat, 'yuv420p');
});

test('reports missing and unspecified tags explicitly', () => {
  const report = analyzeColorMetadata(probe({
    color_range: 'unknown',
    color_space: undefined,
    color_transfer: 'unspecified',
    color_primaries: '',
  }));
  assert.equal(report.metadataStatus, 'incomplete');
  assert.deepEqual(report.missingFields, [
    'color_range', 'color_space', 'color_transfer', 'color_primaries',
  ]);
  assert.equal(report.metadata.color_space, null);
});

test('identifies PQ and HLG transfer signaling without assuming mastering validity', () => {
  const pq = analyzeColorMetadata(probe({color_transfer: 'smpte2084'}));
  assert.equal(pq.transferClass, 'pq');
  assert.match(pq.warnings.join(' '), /HDR transfer/);
  const hlg = analyzeColorMetadata(probe({color_transfer: 'arib-std-b67'}));
  assert.equal(hlg.transferClass, 'hlg');
});

test('does not classify unknown transfer metadata as SDR', () => {
  const report = analyzeColorMetadata(probe({color_transfer: 'unspecified'}));
  assert.equal(report.transferClass, 'unknown');
});

test('rejects malformed probe data and streams without video', () => {
  assert.throws(() => analyzeColorMetadata(null), /streams array/);
  assert.throws(() => analyzeColorMetadata({streams: [{codec_type: 'audio'}]}), /no video stream/);
});

test('treats reserved and unspecified values as absent', () => {
  assert.equal(isSpecified('reserved'), false);
  assert.equal(isSpecified('UNSPECIFIED'), false);
  assert.equal(isSpecified('bt709'), true);
});

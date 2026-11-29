'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {analyzeLineLayout} = require('./analyze-subtitle-lines.cjs');

const vtt = (payload) => 'WEBVTT\n\n00:00.000 --> 00:03.000\n' + payload + '\n';

test('accepts two lines within the 42-grapheme reference limit', () => {
  const report = analyzeLineLayout(vtt('Hello there\nHow are you?'));
  assert.equal(report.withinLimit, true);
  assert.deepEqual(report.cues[0].lineLengths, [11, 12]);
});

test('reports a line that exceeds the configured character limit', () => {
  const report = analyzeLineLayout(vtt('1234567890123456789012345678901234567890123'));
  assert.equal(report.withinLimit, false);
  assert.deepEqual(report.cues[0].issues[0], {code: 'line.length', line: 1, actual: 43, limit: 42});
});

test('reports more than two explicit subtitle lines', () => {
  const report = analyzeLineLayout(vtt('one\ntwo\nthree'));
  assert.equal(report.cues[0].lineCount, 3);
  assert.equal(report.cues[0].issues[0].code, 'cue.lines');
});

test('counts visible grapheme clusters and ignores formatting tags', () => {
  const report = analyzeLineLayout(vtt('<i>e\u0301👨‍👩‍👧‍👦</i> &amp; test'));
  assert.equal(report.cues[0].lineLengths[0], 8);
});

test('supports explicit limits and rejects invalid limits or malformed VTT', () => {
  assert.equal(analyzeLineLayout(vtt('123456'), {maxLineChars: 5}).withinLimit, false);
  assert.throws(() => analyzeLineLayout(vtt('x'), {maxLines: 0}), /maxLines/);
  assert.throws(() => analyzeLineLayout('invalid'), /structural validation/);
});

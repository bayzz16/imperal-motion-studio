'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {parseTimestamp, validateWebVtt} = require('./validate-webvtt.cjs');

const valid = 'WEBVTT\n\n00:00.000 --> 00:02.000\nHello\n\n00:02.000 --> 00:04.250\nWorld\n';

test('parses valid minute and hour timestamps', () => {
  assert.equal(parseTimestamp('01:02.003'), 62003);
  assert.equal(parseTimestamp('01:02:03.004'), 3723004);
  assert.equal(parseTimestamp('00:60.000'), null);
});

test('accepts BOM and CRLF and valid cues', () => {
  assert.equal(validateWebVtt('\uFEFF' + valid.replace(/\n/g, '\r\n')).valid, true);
});

test('rejects missing header and malformed timestamps', () => {
  assert.equal(validateWebVtt('00:00.000 --> 00:01.000\nText').errors[0].code, 'header.missing');
  assert.ok(validateWebVtt('WEBVTT\n\n00:60.000 --> 00:61.000\nText').errors.some(e => e.code === 'timestamp.invalid'));
});

test('requires end after start and ordered cue starts', () => {
  assert.ok(validateWebVtt('WEBVTT\n\n00:02.000 --> 00:02.000\nA\n\n00:01.000 --> 00:03.000\nB').errors.some(e => e.code === 'cue.duration'));
  assert.ok(validateWebVtt('WEBVTT\n\n00:02.000 --> 00:03.000\nA\n\n00:01.000 --> 00:04.000\nB').errors.some(e => e.code === 'cue.order'));
});

test('allows overlaps but rejects duplicate identifiers and empty payload', () => {
  const overlap = 'WEBVTT\n\nA\n00:00.000 --> 00:03.000\nFirst\n\nB\n00:01.000 --> 00:04.000\nSecond';
  assert.equal(validateWebVtt(overlap).valid, true);
  assert.equal(validateWebVtt('WEBVTT\n\n00:00.000 --> 00:01.000\nFirst\n\n00:01.000 --> 00:02.000\nSecond').valid, true);
  const duplicate = 'WEBVTT\n\nA\n00:00.000 --> 00:01.000\nOne\n\nA\n00:01.000 --> 00:02.000\nTwo';
  assert.ok(validateWebVtt(duplicate).errors.some(e => e.code === 'cue.identifier.duplicate'));
  assert.ok(validateWebVtt('WEBVTT\n\n00:00.000 --> 00:01.000\n').errors.some(e => e.code === 'cue.payload.empty'));
});

test('skips NOTE blocks and warns when cues exceed known media duration', () => {
  const input = 'WEBVTT\n\nNOTE generated for editorial review\nNo cue here\n\n00:00.000 --> 00:02.000\nCaption';
  const report = validateWebVtt(input, {durationMs: 1000});
  assert.equal(report.cueCount, 1);
  assert.equal(report.valid, true);
  assert.equal(report.warnings[0].code, 'cue.outside.duration');
});

test('rejects non-text input safely', () => {
  assert.equal(validateWebVtt(null).errors[0].code, 'input.type');
});

test('validates supported cue positioning settings and percentages', () => {
  const input = 'WEBVTT\n\n00:00.000 --> 00:02.000 line:90%,center position:50%,line-left size:80% align:start\nCaption';
  assert.equal(validateWebVtt(input).valid, true);
  const vertical = 'WEBVTT\n\n00:00.000 --> 00:02.000 vertical:rl line:-1,end\nCaption';
  assert.equal(validateWebVtt(vertical).valid, true);
});

test('rejects duplicate, unknown, malformed, and out-of-range cue settings', () => {
  const duplicate = validateWebVtt('WEBVTT\n\n00:00.000 --> 00:02.000 align:left align:right\nCaption');
  assert.ok(duplicate.errors.some(e => e.code === 'cue.setting.duplicate'));
  const unknown = validateWebVtt('WEBVTT\n\n00:00.000 --> 00:02.000 color:red\nCaption');
  assert.ok(unknown.errors.some(e => e.code === 'cue.setting.unknown'));
  const invalid = validateWebVtt('WEBVTT\n\n00:00.000 --> 00:02.000 size:120% vertical:sideways position:50%,top\nCaption');
  assert.equal(invalid.errors.filter(e => e.code === 'cue.setting.value').length, 3);
  const malformed = validateWebVtt('WEBVTT\n\n00:00.000 --> 00:02.000 align\nCaption');
  assert.ok(malformed.errors.some(e => e.code === 'cue.setting.syntax'));
});

test('accepts a declared region and a cue that references it', () => {
  const input = 'WEBVTT\n\nREGION\nid:lower-third\nwidth:80%\nlines:3\nregionanchor:50%,100%\nviewportanchor:50%,90%\nscroll:up\n\n00:00.000 --> 00:02.000 region:lower-third\nCaption';
  const report = validateWebVtt(input);
  assert.equal(report.valid, true);
  assert.deepEqual(report.errors, []);
});

test('rejects undeclared region references and missing region identifiers', () => {
  const missingReference = validateWebVtt('WEBVTT\n\n00:00.000 --> 00:02.000 region:unknown\nCaption');
  assert.ok(missingReference.errors.some(e => e.code === 'cue.region.missing'));
  const missingId = validateWebVtt('WEBVTT\n\nREGION\nwidth:50%\n\n00:00.000 --> 00:02.000\nCaption');
  assert.ok(missingId.errors.some(e => e.code === 'region.id.missing'));
});

test('rejects duplicate region identifiers and invalid region settings', () => {
  const duplicate = 'WEBVTT\n\nREGION\nid:lower\n\nREGION\nid:lower\n\n00:00.000 --> 00:02.000 region:lower\nCaption';
  assert.ok(validateWebVtt(duplicate).errors.some(e => e.code === 'region.id.duplicate'));
  const invalid = 'WEBVTT\n\nREGION\nid:bad\nwidth:120%\nlines:three\nregionanchor:10%,101%\nscroll:sideways\n\n00:00.000 --> 00:02.000\nCaption';
  const errors = validateWebVtt(invalid).errors;
  assert.ok(errors.some(e => e.code === 'region.setting.value' && e.message.includes('width')));
  assert.ok(errors.some(e => e.code === 'region.setting.value' && e.message.includes('lines')));
  assert.ok(errors.some(e => e.code === 'region.setting.value' && e.message.includes('regionanchor')));
  assert.ok(errors.some(e => e.code === 'region.setting.value' && e.message.includes('scroll')));
});

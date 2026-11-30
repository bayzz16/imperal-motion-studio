'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {validateGraphicBounds} = require('./check-graphic-safe-area.cjs');

const canvas = {width: 1920, height: 1080};
const box = (id, x, y, width, height) => ({id, x, y, width, height});

test('accepts a graphic fully inside the configured safe rectangle', () => {
  const report = validateGraphicBounds({canvas, elements: [box('title', 100, 100, 800, 120)]});
  assert.equal(report.valid, true);
  assert.equal(report.safe, true);
  assert.equal(report.marginPercent, 5);
});

test('reports each side that crosses the safe boundary', () => {
  const report = validateGraphicBounds({canvas, elements: [box('lower-third', 10, 900, 1900, 170)]});
  assert.equal(report.safe, false);
  assert.deepEqual(report.elements[0].violations, ['left', 'right', 'bottom']);
});

test('treats exact safe-boundary contact as safe', () => {
  const report = validateGraphicBounds({canvas, elements: [box('edge', 96, 54, 1728, 972)]});
  assert.equal(report.safe, true);
});

test('rejects malformed canvas and element geometry', () => {
  assert.equal(validateGraphicBounds({canvas: {width: 0, height: 1080}, elements: []}).valid, false);
  const report = validateGraphicBounds({canvas, elements: [box('bad', 0, 0, -1, 10)]});
  assert.equal(report.valid, false);
  assert.equal(report.elements[0].violations[0], 'invalid-bounds');
});

test('rejects unsafe margin values', () => {
  assert.equal(validateGraphicBounds({canvas, elements: []}, {marginPercent: 50}).valid, false);
  assert.equal(validateGraphicBounds({canvas, elements: []}, {marginPercent: NaN}).valid, false);
});

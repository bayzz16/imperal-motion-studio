'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {parseHexColor, contrastRatio, analyzeContrast} = require('./check-contrast.cjs');

test('parses short and full hex colors', () => {
  assert.deepEqual(parseHexColor('#abc'), [170, 187, 204]);
  assert.deepEqual(parseHexColor('000000'), [0, 0, 0]);
  assert.equal(parseHexColor('#abcd'), null);
});

test('matches WCAG reference contrast ratios for black and white', () => {
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]), 21);
});

test('applies the normal text threshold without rounding up', () => {
  const report = analyzeContrast({pairs: [
    {id: 'pass', foreground: '#767676', background: '#fff', kind: 'normal'},
    {id: 'fail', foreground: '#777777', background: '#fff', kind: 'normal'}
  ]});
  assert.equal(report.passed, false);
  assert.equal(report.pairs[0].passed, true);
  assert.equal(report.pairs[1].passed, false);
});

test('uses 3:1 for large text and non-text graphics', () => {
  const report = analyzeContrast({pairs: [
    {foreground: '#777', background: '#fff', kind: 'large'},
    {foreground: '#777', background: '#fff', kind: 'non-text'}
  ]});
  assert.equal(report.passed, true);
});

test('rejects malformed colors and unsupported kinds', () => {
  const report = analyzeContrast({pairs: [
    {foreground: 'red', background: '#fff', kind: 'normal'},
    {foreground: '#000', background: '#fff', kind: 'decorative'}
  ]});
  assert.equal(report.valid, false);
  assert.equal(report.passed, false);
  assert.equal(report.errors.length, 2);
});

test('rejects missing and empty pair lists', () => {
  assert.equal(analyzeContrast({}).valid, false);
  const empty = analyzeContrast({pairs: []});
  assert.equal(empty.valid, false);
  assert.equal(empty.passed, false);
  assert.equal(empty.errors[0].code, 'pairs.empty');
});

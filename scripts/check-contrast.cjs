'use strict';

const fs = require('node:fs');

function parseHexColor(value) {
  if (typeof value !== 'string') return null;
  const hex = value.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return hex.split('').map((part) => parseInt(part + part, 16));
  }
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }
  return null;
}

function channelToLinear(channel) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map(channelToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(first, second) {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

const TARGETS = Object.freeze({normal: 4.5, large: 3, 'non-text': 3});

function analyzeContrast(document) {
  const errors = [];
  if (!document || !Array.isArray(document.pairs)) {
    return {valid: false, passed: false, errors: [{code: 'pairs.invalid', message: 'pairs must be an array of color pairs.'}], pairs: []};
  }
  if (document.pairs.length === 0) {
    return {valid: false, passed: false, errors: [{code: 'pairs.empty', message: 'At least one color pair is required for a meaningful preflight.'}], pairs: []};
  }
  const results = document.pairs.map((pair, index) => {
    const id = typeof pair?.id === 'string' && pair.id.trim() ? pair.id : 'pair-' + (index + 1);
    const kind = pair?.kind ?? 'normal';
    const foreground = parseHexColor(pair?.foreground);
    const background = parseHexColor(pair?.background);
    if (!foreground || !background || !Object.hasOwn(TARGETS, kind)) {
      errors.push({code: 'pair.invalid', id, message: 'foreground/background must be #RGB or #RRGGBB and kind must be normal, large, or non-text.'});
      return {id, valid: false, passed: false, ratio: null, required: null};
    }
    const ratio = contrastRatio(foreground, background);
    const required = TARGETS[kind];
    return {id, valid: true, passed: ratio >= required, foreground: pair.foreground, background: pair.background, kind, ratio, required};
  });
  return {valid: errors.length === 0, passed: errors.length === 0 && results.every((item) => item.passed), errors, pairs: results};
}

function main() {
  const [file] = process.argv.slice(2);
  if (!file || process.argv.length !== 3) {
    console.error('Usage: node scripts/check-contrast.cjs <colors.json>');
    process.exitCode = 2;
    return;
  }
  let document;
  try {
    document = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    console.error('Could not read contrast JSON: ' + error.message);
    process.exitCode = 2;
    return;
  }
  const report = analyzeContrast(document);
  console.log(JSON.stringify(report, null, 2));
  if (!report.valid) process.exitCode = 2;
  else if (!report.passed) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = {parseHexColor, relativeLuminance, contrastRatio, analyzeContrast};

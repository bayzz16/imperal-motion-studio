'use strict';

const fs = require('node:fs');

function validateGraphicBounds(document, options = {}) {
  const errors = [];
  const marginPercent = options.marginPercent ?? 5;
  if (!Number.isFinite(marginPercent) || marginPercent < 0 || marginPercent >= 50) {
    return {valid: false, safe: false, errors: [{code: 'margin.invalid', message: 'Margin percent must be finite and in [0, 50).'}], elements: []};
  }
  const canvas = document?.canvas;
  const elements = document?.elements;
  if (!canvas || !Number.isFinite(canvas.width) || !Number.isFinite(canvas.height) || canvas.width <= 0 || canvas.height <= 0) {
    return {valid: false, safe: false, errors: [{code: 'canvas.invalid', message: 'canvas.width and canvas.height must be positive finite pixel dimensions.'}], elements: []};
  }
  if (!Array.isArray(elements)) {
    return {valid: false, safe: false, errors: [{code: 'elements.invalid', message: 'elements must be an array of graphic bounding boxes.'}], elements: []};
  }

  const insetX = canvas.width * marginPercent / 100;
  const insetY = canvas.height * marginPercent / 100;
  const safeRect = {left: insetX, top: insetY, right: canvas.width - insetX, bottom: canvas.height - insetY};
  const results = elements.map((element, index) => {
    const id = typeof element?.id === 'string' && element.id.trim() ? element.id : 'element-' + (index + 1);
    const {x, y, width, height} = element || {};
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      errors.push({code: 'element.bounds.invalid', id, message: 'x, y, width and height must be finite; width and height must be positive.'});
      return {id, valid: false, safe: false, bounds: null, violations: ['invalid-bounds']};
    }
    const bounds = {left: x, top: y, right: x + width, bottom: y + height};
    const violations = [];
    if (bounds.left < safeRect.left) violations.push('left');
    if (bounds.top < safeRect.top) violations.push('top');
    if (bounds.right > safeRect.right) violations.push('right');
    if (bounds.bottom > safeRect.bottom) violations.push('bottom');
    return {id, valid: true, safe: violations.length === 0, bounds, violations};
  });
  return {valid: errors.length === 0, safe: errors.length === 0 && results.every((item) => item.safe), marginPercent, canvas: {width: canvas.width, height: canvas.height}, safeRect, errors, elements: results};
}

function main() {
  const [file, marginArg] = process.argv.slice(2);
  if (!file || process.argv.length > 4) {
    console.error('Usage: node scripts/check-graphic-safe-area.cjs <layout.json> [margin-percent]');
    process.exitCode = 2;
    return;
  }
  let document;
  try {
    document = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    console.error('Could not read layout JSON: ' + error.message);
    process.exitCode = 2;
    return;
  }
  const marginPercent = marginArg === undefined ? 5 : Number(marginArg);
  const report = validateGraphicBounds(document, {marginPercent});
  console.log(JSON.stringify(report, null, 2));
  if (!report.valid) process.exitCode = 2;
  else if (!report.safe) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = {validateGraphicBounds};

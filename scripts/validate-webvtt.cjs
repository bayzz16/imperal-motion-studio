'use strict';

const fs = require('node:fs');

const TIMESTAMP = /^(?:(\d{2,}):)?([0-5]\d):([0-5]\d)\.(\d{3})$/;

function parseTimestamp(value) {
  if (typeof value !== 'string') return null;
  const match = TIMESTAMP.exec(value);
  if (!match) return null;
  const hours = match[1] === undefined ? 0 : Number(match[1]);
  const total = ((hours * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000 + Number(match[4]);
  return Number.isSafeInteger(total) ? total : null;
}

function validateCueSettings(settings, line, errors) {
  if (!settings) return;
  const seen = new Set();
  const percentage = (value) => {
    const match = /^(\d+(?:\.\d+)?)%$/.exec(value);
    return Boolean(match && Number(match[1]) >= 0 && Number(match[1]) <= 100);
  };
  for (const token of settings.trim().split(/[ \t]+/)) {
    const match = /^([^:]+):(.+)$/.exec(token);
    if (!match) {
      errors.push({code: 'cue.setting.syntax', line, message: 'Cue settings must use name:value syntax.'});
      continue;
    }
    const [, name, value] = match;
    if (seen.has(name)) {
      errors.push({code: 'cue.setting.duplicate', line, message: 'Cue setting "' + name + '" must not appear more than once.'});
      continue;
    }
    seen.add(name);
    let valid = false;
    if (name === 'vertical') valid = value === 'rl' || value === 'lr';
    else if (name === 'line') valid = /^-?\d+(?:,(?:start|center|end))?$/.test(value) || (() => {
      const parts = value.split(',');
      return parts.length <= 2 && percentage(parts[0]) && (parts.length === 1 || ['start', 'center', 'end'].includes(parts[1]));
    })();
    else if (name === 'position') {
      const parts = value.split(',');
      valid = parts.length <= 2 && percentage(parts[0]) && (parts.length === 1 || ['line-left', 'center', 'line-right'].includes(parts[1]));
    } else if (name === 'size') valid = percentage(value);
    else if (name === 'align') valid = ['start', 'center', 'end', 'left', 'right'].includes(value);
    else if (name === 'region') valid = !/[\s]/.test(value) && !value.includes('-->');
    else errors.push({code: 'cue.setting.unknown', line, message: 'Unknown WebVTT cue setting "' + name + '".'});
    if (name !== 'region' && !['vertical', 'line', 'position', 'size', 'align'].includes(name)) continue;
    if (!valid) errors.push({code: 'cue.setting.value', line, message: 'Invalid value for WebVTT cue setting "' + name + '".'});
  }
}

function validateRegionBlock(block, line, regionIds, errors) {
  const values = new Map();
  for (const entry of block) {
    const match = /^([A-Za-z]+):([^\s]+)$/.exec(entry.text);
    if (!match) {
      errors.push({code: 'region.setting.syntax', line: entry.line, message: 'Region settings must use name:value syntax.'});
      continue;
    }
    const [, name, value] = match;
    if (values.has(name)) {
      errors.push({code: 'region.setting.duplicate', line: entry.line, message: 'Region setting "' + name + '" must not appear more than once.'});
      continue;
    }
    values.set(name, value);
    const percentage = (part) => {
      const parsed = /^(\d+(?:\.\d+)?)%$/.exec(part);
      return Boolean(parsed && Number(parsed[1]) >= 0 && Number(parsed[1]) <= 100);
    };
    let valid = false;
    if (name === 'id') valid = value.length > 0 && !value.includes('-->');
    else if (name === 'width') valid = percentage(value);
    else if (name === 'lines') valid = /^\d+$/.test(value);
    else if (name === 'regionanchor' || name === 'viewportanchor') {
      const parts = value.split(',');
      valid = parts.length === 2 && percentage(parts[0]) && percentage(parts[1]);
    } else if (name === 'scroll') valid = value === 'up';
    else errors.push({code: 'region.setting.unknown', line: entry.line, message: 'Unknown WebVTT region setting "' + name + '".'});
    if (['id', 'width', 'lines', 'regionanchor', 'viewportanchor', 'scroll'].includes(name) && !valid) {
      errors.push({code: 'region.setting.value', line: entry.line, message: 'Invalid value for WebVTT region setting "' + name + '".'});
    }
  }
  const id = values.get('id');
  if (id === undefined) {
    errors.push({code: 'region.id.missing', line, message: 'WebVTT region must declare an id.'});
  } else if (regionIds.has(id)) {
    errors.push({code: 'region.id.duplicate', line, message: 'WebVTT region identifiers must be unique.'});
  } else {
    regionIds.add(id);
  }
}

function validateWebVtt(input, options = {}) {
  const errors = [];
  const warnings = [];
  if (typeof input !== 'string') {
    return {valid: false, cueCount: 0, errors: [{code: 'input.type', message: 'WebVTT input must be text.'}], warnings};
  }

  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  if (lines[0] !== 'WEBVTT' && !/^WEBVTT(?:[ \t].*)?$/.test(lines[0] || '')) {
    errors.push({code: 'header.missing', line: 1, message: 'File must begin with WEBVTT header.'});
  }

  const cues = [];
  const identifiers = new Set();
  const regionIds = new Set();
  const regionReferences = [];
  let index = 1;
  let previousStart = -1;
  while (index < lines.length) {
    while (index < lines.length && lines[index].trim() === '') index++;
    if (index >= lines.length) break;
    const lineNumber = index + 1;
    if (/^REGION(?:[ \t]|$)/.test(lines[index])) {
      const block = [];
      index++;
      while (index < lines.length && lines[index].trim() !== '') {
        block.push({text: lines[index], line: index + 1});
        index++;
      }
      validateRegionBlock(block, lineNumber, regionIds, errors);
      continue;
    }
    if (/^(NOTE|STYLE)(?:[ \t]|$)/.test(lines[index])) {
      while (index < lines.length && lines[index].trim() !== '') index++;
      continue;
    }

    let identifier = null;
    if (!lines[index].includes('-->')) {
      identifier = lines[index];
      if (!identifier || identifier.includes('-->')) {
        errors.push({code: 'cue.identifier', line: lineNumber, message: 'Invalid cue identifier.'});
      }
      if (identifier !== null) {
        if (identifiers.has(identifier)) {
          errors.push({code: 'cue.identifier.duplicate', line: lineNumber, message: 'Cue identifiers must be unique.'});
        }
        identifiers.add(identifier);
      }
      index++;
      if (index >= lines.length) {
        errors.push({code: 'cue.timing.missing', line: lineNumber, message: 'Cue identifier is not followed by timing.'});
        break;
      }
    }

    const timingLine = lines[index];
    const timingLineNumber = index + 1;
    const timing = /^(\S+)\s+-->\s+(\S+)(?:[ \t]+(.*))?$/.exec(timingLine);
    if (!timing) {
      errors.push({code: 'cue.timing.invalid', line: timingLineNumber, message: 'Invalid cue timing line.'});
      while (index < lines.length && lines[index].trim() !== '') index++;
      continue;
    }
    validateCueSettings(timing[3], timingLineNumber, errors);
    if (timing[3]) {
      for (const token of timing[3].trim().split(/[ \t]+/)) {
        const setting = /^region:(.+)$/.exec(token);
        if (setting) regionReferences.push({id: setting[1], line: timingLineNumber});
      }
    }
    const start = parseTimestamp(timing[1]);
    const end = parseTimestamp(timing[2]);
    if (start === null || end === null) {
      errors.push({code: 'timestamp.invalid', line: timingLineNumber, message: 'Timestamp must use mm:ss.mmm or hh:mm:ss.mmm with valid ranges.'});
    } else {
      if (start < previousStart) errors.push({code: 'cue.order', line: timingLineNumber, message: 'Cue start times must be non-decreasing.'});
      if (end <= start) errors.push({code: 'cue.duration', line: timingLineNumber, message: 'Cue end must be later than cue start.'});
      previousStart = start;
      cues.push({identifier, startMs: start, endMs: end, line: timingLineNumber});
    }
    index++;
    const payload = [];
    while (index < lines.length && lines[index].trim() !== '') {
      if (lines[index].includes('-->')) {
        errors.push({code: 'cue.payload.arrow', line: index + 1, message: 'Cue payload must not contain -->.'});
      }
      payload.push(lines[index]);
      index++;
    }
    if (!payload.some((line) => line.trim() !== '')) {
      errors.push({code: 'cue.payload.empty', line: timingLineNumber, message: 'Cue payload must not be empty.'});
    }
  }

  for (const reference of regionReferences) {
    if (!regionIds.has(reference.id)) {
      errors.push({code: 'cue.region.missing', line: reference.line, message: 'Cue references an undeclared WebVTT region "' + reference.id + '".'});
    }
  }

  if (Number.isFinite(options.durationMs) && options.durationMs >= 0) {
    for (const cue of cues) {
      if (cue.endMs > options.durationMs) warnings.push({code: 'cue.outside.duration', line: cue.line, message: 'Cue ends after the supplied media duration.'});
    }
  }
  return {valid: errors.length === 0, cueCount: cues.length, errors, warnings};
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node scripts/validate-webvtt.cjs <file.vtt> [duration-ms]');
    process.exitCode = 2;
    return;
  }
  let input;
  try { input = fs.readFileSync(file, 'utf8'); }
  catch (error) {
    console.error('Could not read WebVTT file: ' + error.message);
    process.exitCode = 2;
    return;
  }
  const durationMs = process.argv[3] === undefined ? undefined : Number(process.argv[3]);
  const report = validateWebVtt(input, {durationMs});
  console.log(JSON.stringify(report, null, 2));
  if (!report.valid) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = {parseTimestamp, validateCueSettings, validateRegionBlock, validateWebVtt};

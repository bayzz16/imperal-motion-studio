'use strict';

const fs = require('node:fs');
const {validateWebVtt} = require('./validate-webvtt.cjs');
const {countGraphemes, visibleCueText} = require('./analyze-subtitle-cps.cjs');

function extractLineCues(input) {
  const validation = validateWebVtt(input);
  if (!validation.valid) {
    const error = new Error('WebVTT structural validation failed.');
    error.validation = validation;
    throw error;
  }
  const normalized = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues = [];
  for (const block of blocks.slice(1)) {
    const lines = block.split('\n');
    if (/^(NOTE|STYLE|REGION)(?:[ \t]|$)/.test(lines[0] || '')) continue;
    const timingIndex = lines.findIndex((line) => line.includes('-->'));
    if (timingIndex < 0) continue;
    const payload = lines.slice(timingIndex + 1);
    // The newline ending a cue block is not an authored empty subtitle line.
    while (payload.length && payload[payload.length - 1].trim() === '') payload.pop();
    const lineLengths = payload.map((line) => countGraphemes(visibleCueText(line).trim()));
    cues.push({cue: cues.length + 1, lineLengths});
  }
  return cues;
}

function analyzeLineLayout(input, options = {}) {
  const maxLines = options.maxLines === undefined ? 2 : Number(options.maxLines);
  const maxLineChars = options.maxLineChars === undefined ? 42 : Number(options.maxLineChars);
  if (!Number.isInteger(maxLines) || maxLines < 1 || maxLines > 10) {
    throw new RangeError('maxLines must be an integer from 1 to 10.');
  }
  if (!Number.isInteger(maxLineChars) || maxLineChars < 1 || maxLineChars > 500) {
    throw new RangeError('maxLineChars must be an integer from 1 to 500.');
  }
  const cues = extractLineCues(input).map((cue) => {
    const issues = [];
    if (cue.lineLengths.length > maxLines) {
      issues.push({code: 'cue.lines', actual: cue.lineLengths.length, limit: maxLines});
    }
    cue.lineLengths.forEach((length, index) => {
      if (length > maxLineChars) {
        issues.push({code: 'line.length', line: index + 1, actual: length, limit: maxLineChars});
      }
    });
    return {...cue, lineCount: cue.lineLengths.length, issues, withinLimit: issues.length === 0};
  });
  return {maxLines, maxLineChars, cueCount: cues.length, withinLimit: cues.every((cue) => cue.withinLimit), cues};
}

function main(argv = process.argv.slice(2)) {
  let file = null;
  let maxLines = 2;
  let maxLineChars = 42;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/analyze-subtitle-lines.cjs <file.vtt> [--max-lines N] [--max-line-chars N]');
      return;
    }
    if (arg === '--max-lines' || arg === '--max-line-chars') {
      if (i + 1 >= argv.length) throw new Error('Missing value for ' + arg);
      const value = Number(argv[++i]);
      if (arg === '--max-lines') maxLines = value;
      else maxLineChars = value;
      continue;
    }
    if (arg.startsWith('-')) throw new Error('Unknown option: ' + arg);
    if (file !== null) throw new Error('Only one subtitle file may be supplied.');
    file = arg;
  }
  if (!file) throw new Error('Input WebVTT file is required.');
  const report = analyzeLineLayout(fs.readFileSync(file, 'utf8'), {maxLines, maxLineChars});
  console.log(JSON.stringify(report, null, 2));
  if (!report.withinLimit) process.exitCode = 1;
}

if (require.main === module) {
  try { main(); }
  catch (error) {
    console.error('Subtitle line-layout preflight failed: ' + error.message);
    if (error.validation) console.error(JSON.stringify(error.validation, null, 2));
    process.exitCode = 1;
  }
}

module.exports = {extractLineCues, analyzeLineLayout};

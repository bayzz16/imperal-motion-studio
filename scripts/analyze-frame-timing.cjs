'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const percentile = (values, fraction) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1))];
};

const analyzeFrameTimestamps = (frames, options = {}) => {
  if (!Array.isArray(frames)) throw new TypeError('Frames must be an array.');
  const timestampField = options.timestampField || 'best_effort_timestamp_time';
  const timestamps = frames.map((frame, index) => {
    const value = Number(frame?.[timestampField]);
    if (!Number.isFinite(value)) throw new Error('Frame ' + index + ' has no valid ' + timestampField + '.');
    return value;
  });
  const deltas = [];
  let duplicateTimestamps = 0;
  let nonMonotonicTimestamps = 0;
  for (let index = 1; index < timestamps.length; index++) {
    const delta = timestamps[index] - timestamps[index - 1];
    if (Math.abs(delta) <= 1e-9) duplicateTimestamps++;
    else if (delta < 0) nonMonotonicTimestamps++;
    else deltas.push({afterFrame: index - 1, seconds: delta});
  }
  const deltaValues = deltas.map((entry) => entry.seconds);
  const medianDelta = median(deltaValues);
  const tolerance = options.relativeTolerance ?? 0.02;
  const deviations = medianDelta === null ? [] : deltaValues.filter((delta) =>
    Math.abs(delta - medianDelta) > Math.max(1e-6, medianDelta * tolerance));
  const gapThreshold = medianDelta === null ? null : medianDelta * (options.gapFactor ?? 1.5);
  const largeGaps = gapThreshold === null ? [] : deltas
    .filter((entry) => entry.seconds > gapThreshold);
  const irregularRatio = deltaValues.length ? deviations.length / deltaValues.length : 0;
  const cadence = deltaValues.length < 2 ? 'insufficient-data'
    : irregularRatio > (options.irregularRatioThreshold ?? 0.01) ? 'variable-or-irregular'
      : 'constant-like';
  return {
    frameCount: timestamps.length,
    timestampField,
    durationSeconds: timestamps.length > 1 ? timestamps[timestamps.length - 1] - timestamps[0] : 0,
    medianFrameIntervalSeconds: medianDelta,
    medianFps: medianDelta && medianDelta > 0 ? 1 / medianDelta : null,
    minFrameIntervalSeconds: deltaValues.length ? Math.min(...deltaValues) : null,
    maxFrameIntervalSeconds: deltaValues.length ? Math.max(...deltaValues) : null,
    p95FrameIntervalSeconds: percentile(deltaValues, 0.95),
    irregularIntervalCount: deviations.length,
    irregularIntervalRatio: irregularRatio,
    duplicateTimestamps,
    nonMonotonicTimestamps,
    largeGaps,
    cadence,
    note: 'Cadence classification is heuristic. Timestamp irregularity does not prove dropped frames or a defective file.',
  };
};

const probeFrames = (file) => {
  const result = spawnSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-show_frames',
    '-show_entries', 'frame=best_effort_timestamp_time',
    '-of', 'json', file,
  ], {encoding: 'utf8', maxBuffer: 128 * 1024 * 1024});
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message || result.stderr || 'ffprobe frame analysis failed.');
  }
  const data = JSON.parse(result.stdout);
  return data.frames || [];
};

const main = () => {
  const args = process.argv.slice(2);
  const file = args.find((arg) => !arg.startsWith('--'));
  if (!file || !fs.existsSync(file)) {
    throw new Error('Usage: npm run analyze:frame-timing -- <video-file> [--output report.json]');
  }
  const outputIndex = args.indexOf('--output');
  const outputPath = outputIndex >= 0 ? args[outputIndex + 1] : null;
  if (outputIndex >= 0 && (!outputPath || outputPath.startsWith('--'))) {
    throw new Error('--output requires a JSON file path.');
  }
  const report = analyzeFrameTimestamps(probeFrames(file));
  const json = JSON.stringify({file: path.resolve(file), ...report}, null, 2);
  if (outputPath) {
    fs.mkdirSync(path.dirname(path.resolve(outputPath)), {recursive: true});
    fs.writeFileSync(outputPath, json + '\n');
  }
  console.log(json);
};

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {analyzeFrameTimestamps, median, percentile};

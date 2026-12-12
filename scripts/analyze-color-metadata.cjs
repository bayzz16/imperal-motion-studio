'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const COLOR_FIELDS = [
  'color_range',
  'color_space',
  'color_transfer',
  'color_primaries',
];

const isSpecified = (value) =>
  typeof value === 'string' && value.trim() !== '' &&
  !['unknown', 'unspecified', 'reserved'].includes(value.trim().toLowerCase());

const analyzeColorMetadata = (probeData) => {
  if (!probeData || !Array.isArray(probeData.streams)) {
    throw new TypeError('ffprobe data must contain a streams array.');
  }
  const stream = probeData.streams.find((item) => item.codec_type === 'video');
  if (!stream) throw new Error('Input has no video stream.');

  const metadata = Object.fromEntries(COLOR_FIELDS.map((field) => [
    field,
    isSpecified(stream[field]) ? stream[field] : null,
  ]));
  const missingFields = COLOR_FIELDS.filter((field) => metadata[field] === null);
  const transfer = (metadata.color_transfer || '').toLowerCase();
  const transferClass = transfer === 'smpte2084' ? 'pq'
    : transfer === 'arib-std-b67' ? 'hlg'
      : isSpecified(metadata.color_transfer) ? 'other-or-sdr' : 'unknown';

  const warnings = [];
  if (missingFields.length) {
    warnings.push('Color metadata is incomplete: ' + missingFields.join(', ') + '.');
  }
  if (transferClass === 'pq' || transferClass === 'hlg') {
    warnings.push('HDR transfer characteristic is signaled; verify the complete HDR mastering and delivery metadata separately.');
  }

  return {
    codec: stream.codec_name || null,
    width: Number.isFinite(Number(stream.width)) ? Number(stream.width) : null,
    height: Number.isFinite(Number(stream.height)) ? Number(stream.height) : null,
    pixelFormat: stream.pix_fmt || null,
    bitsPerRawSample: stream.bits_per_raw_sample && Number(stream.bits_per_raw_sample) > 0
      ? Number(stream.bits_per_raw_sample) : null,
    metadata,
    missingFields,
    metadataStatus: missingFields.length ? 'incomplete' : 'complete',
    transferClass,
    warnings,
    note: 'This audits stream tags only. It does not inspect pixel values, prove the source color space, or convert/repair the video.',
  };
};

const probeVideo = (file) => {
  const result = spawnSync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height,pix_fmt,bits_per_raw_sample,color_range,color_space,color_transfer,color_primaries',
    '-of', 'json',
    file,
  ], {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024});
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message || result.stderr || 'ffprobe color metadata inspection failed.');
  }
  return JSON.parse(result.stdout);
};

const main = () => {
  const args = process.argv.slice(2);
  const file = args.find((arg) => !arg.startsWith('--'));
  if (!file || !fs.existsSync(file)) {
    throw new Error('Usage: npm run analyze:color-metadata -- <video-file> [--output report.json]');
  }
  const outputIndex = args.indexOf('--output');
  const outputPath = outputIndex >= 0 ? args[outputIndex + 1] : null;
  if (outputIndex >= 0 && (!outputPath || outputPath.startsWith('--'))) {
    throw new Error('--output requires a JSON file path.');
  }
  const report = {file: path.resolve(file), ...analyzeColorMetadata(probeVideo(file))};
  const json = JSON.stringify(report, null, 2);
  if (outputPath) {
    fs.mkdirSync(path.dirname(path.resolve(outputPath)), {recursive: true});
    fs.writeFileSync(outputPath, json + '\\n');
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

module.exports = {analyzeColorMetadata, isSpecified, probeVideo};

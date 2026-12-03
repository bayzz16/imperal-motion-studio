# Render silence diagnostics

## Purpose

The render validator now reports prolonged low-level audio intervals in addition to its existing MP4 structure, black-frame, freeze, and mean-volume checks.

## Research basis

Primary source: [FFmpeg Filters Documentation — silencedetect](https://ffmpeg.org/ffmpeg-filters.html#silencedetect).

The FFmpeg filter reports silence when audio volume is at or below a configurable noise threshold for at least a configured duration. The validator uses `silencedetect=n=-60dB:d=2`: a conservative diagnostic threshold, not a delivery loudness target.

FFmpeg may report a trailing silence start without an end timestamp when the stream ends before non-silent audio resumes. The parser preserves that as an open interval with null end and duration rather than inventing a value.

## Behavior

`npm run validate:render` adds silence detection to the existing full-stream FFmpeg scan. It reports the number of detected long silence intervals and warns for human review.

Silence is not automatically a render failure. It can be intentional in documentaries, dramatic pauses, title cards, music-only sections, and outros. The check is diagnostic and does not alter media.

## Limitations

- The fixed default is 2 seconds at or below -60 dBFS; projects with quieter ambience or intentional silence may need a configurable profile later.
- The filter operates on the combined audio stream by default, not a per-speaker dialogue track.
- It cannot determine whether a pause is editorially correct.
- This check does not replace LUFS/true-peak analysis or listening review.
- FFmpeg is an external executable already required by the render validator; no npm dependency is added.

## Acceptance checks

- Parse a closed silence interval and its explicit duration.
- Preserve a trailing open interval without fabricating an end.
- Preserve existing black, freeze, and mean-volume parsing.
- Full repository CI passes.

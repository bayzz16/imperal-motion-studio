# Audio waveform preview

## Decision

Use FFmpeg's `showwavespic` filter to create a deterministic PNG overview of an audio track. This complements, rather than replaces, the existing `astats` signal audit and `loudnorm` measurement scripts.

## Why

A waveform image helps an editor or reviewer spot broad pauses, dense dialogue sections, and large amplitude changes before opening a full timeline. It is useful across films, education, promos, documentaries, and social edits.

## Usage

```bash
node scripts/create-audio-waveform.cjs public/audio/voice.wav
node scripts/create-audio-waveform.cjs public/audio/music.wav --output out/music-waveform.png --width 2048 --height 256 --filter peak --split-channels
```

The default output is `out/<input-name>.waveform.png`. FFmpeg must be installed with `showwavespic` enabled.

## Design limits

- `peak` preserves transient peaks within each drawn column; `average` gives a smoother average representation.
- `split_channels` draws channels separately and can make stereo differences easier to inspect.
- The PNG is a static overview, not frame-addressable waveform data and not a loudness or clipping certification.
- Source media is read only; the tool writes a separate image.
- No additional npm dependency is required.

## Research

- FFmpeg Filters documentation, section 20.30 `showwavespic`: https://ffmpeg.org/ffmpeg-filters.html#showwavespic
- Remotion Audio Visualization (updated 2026-12-22): https://www.remotion.dev/docs/audio/visualization
- Remotion `@remotion/media-utils`: https://www.remotion.dev/docs/media-utils

Remotion's `@remotion/media-utils` provides frame-aware visualization APIs, but it is not currently listed as a project dependency. This implementation deliberately avoids adding it or changing the pinned Remotion version. A future interactive timeline can evaluate the package separately with version-aligned tests.

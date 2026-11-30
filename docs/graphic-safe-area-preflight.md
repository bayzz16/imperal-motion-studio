# Graphic Safe-Area Preflight

Checks declared graphic bounding boxes against a configurable inset safe rectangle. It is project-agnostic and does not modify assets or render video.

## Usage

Create a JSON layout file:

```json
{
  "canvas": {"width": 1920, "height": 1080},
  "elements": [
    {"id": "title", "x": 140, "y": 96, "width": 900, "height": 180},
    {"id": "lower-third", "x": 120, "y": 820, "width": 1200, "height": 150}
  ]
}
```

Run the default 5% graphics inset:

```bash
npm run graphics:safe-area -- layout.json
```

Or provide a different inset percentage:

```bash
npm run graphics:safe-area -- layout.json 3.5
```

Exit codes: 0 = all declared boxes are within the rectangle; 1 = one or more boxes cross it; 2 = invalid input or usage.

## Research basis

EBU R 095 (version 1.1, June 2017; published 6 July 2017) recommends a 5% graphics-safe inset and 3.5% action-safe inset on each edge for 16:9 television production. This CLI defaults to 5% as a conservative graphics reference; it is not a universal rule for social video, mobile UI, or every delivery platform.

- https://tech.ebu.ch/publications/r095
- https://tech.ebu.ch/docs/r/r095.pdf

WebVTT positioning is viewport/region-relative and includes position, size, line and alignment settings. This tool intentionally validates supplied pixel bounding boxes rather than guessing the final browser/player layout:
- https://www.w3.org/TR/2026/CRD-webvtt1-20260520/

## Limitations

The input boxes must be measured or authored by the project. This check does not inspect rendered pixels, font metrics, stroke/shadow extent, crop/scale transforms, subtitle player behavior, or overlaps between graphics. A passing report is geometry preflight only; inspect the final composition at its delivery aspect ratio.

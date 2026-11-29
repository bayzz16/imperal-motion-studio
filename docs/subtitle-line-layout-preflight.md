# Subtitle line-layout preflight

Research checked: 29 November 2026.

## Evidence

- [Netflix Indonesian Timed Text Style Guide](https://partnerhelp.netflixstudios.com/hc/en-us/articles/216009727-Indonesian-Timed-Text-Style-Guide): Indonesian subtitle guidance specifies 42 characters per line and a maximum of two lines. This is a delivery profile, not a universal rule for every language or platform.
- [Netflix Timed Text Style Guide: General Requirements](https://partnerhelp.netflixstudios.com/hc/en-us/articles/215758617-Timed-Text-Style-Guide-General-Requirements): generally limits subtitle events to two lines and gives grammatical line-break guidance.
- [W3C WebVTT](https://www.w3.org/TR/webvtt1/): explicit cue line breaks are honored; user agents may additionally wrap text to fit the cue box. W3C advises authors to keep cues on one line unless a line break is needed.

## Decision

Add a read-only CLI to report explicit cue line count and visible grapheme count per line. Defaults use the Indonesian reference profile (2 lines, 42 grapheme clusters per line); both values can be overridden for project-specific delivery specs. It reuses WebVTT structural validation and the studio's existing grapheme counting/visible-text helpers.

## Usage

    npm run captions:lines -- captions.vtt
    node scripts/analyze-subtitle-lines.cjs captions.vtt --max-lines 2 --max-line-chars 42

The command writes JSON and returns exit code 1 if a cue exceeds either limit. It does not rewrite subtitle files.

## Limitations

This checks authored line breaks, not the actual pixel width or browser/player auto-wrapping. Grapheme clusters approximate visible characters; they do not model glyph width, font size, safe areas, language-specific segmentation, or semantic quality of line breaks. Follow the actual language and delivery specification, and visually review subtitles over the final picture.

No third-party code or media assets added.

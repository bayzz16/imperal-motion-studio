# Scene-change review

IMPERAL Motion Studio can produce an advisory scene-change report for an MP4. It uses FFmpeg's \`scdet\` filter and does not modify or re-encode the source video.

## Run

\`\`\`bash
npm run analyze:scenes -- out/your-video.mp4
\`\`\`

Optional settings:

\`\`\`bash
node scripts/analyze-scene-changes.cjs out/your-video.mp4 --threshold 12 --output out/review.scene-changes.json
\`\`\`

The default threshold is 12. FFmpeg documents 8–14 as a useful starting range; footage-specific tuning may be needed. The report contains the source filename, duration, threshold, candidate count, and each candidate timestamp and score. Existing reports are protected; pass \`--force\` only when replacement is intended.

## Interpretation and limits

A candidate means FFmpeg's frame-difference-based scene detector crossed the selected threshold. It does not prove that an editorial cut occurred. Rapid motion, camera movement, flashes, large lighting changes, and animated transitions can also trigger candidates. Conversely, subtle cuts may not be detected.

Use the JSON timestamps with the contact-sheet manifest to inspect nearby frames. This is a review aid, not semantic object tracking, camera-path validation, or automatic creative approval. The detector reports visual-change candidates only; it cannot determine whether an object changed shape or whether a camera move is artistically correct.

## Reference

- FFmpeg Filters Documentation, \`scdet\`: https://ffmpeg.org/ffmpeg-filters.html#scdet

# Graphic Contrast Preflight

Checks explicitly declared foreground/background sRGB hex pairs. It is a design-time readability aid for titles, lower-thirds, captions, labels, charts, and other studio graphics. It does not certify a video or website as WCAG-conformant.

## Usage

Create a color-pair JSON file:

\`\`\`json
{
  "pairs": [
    {"id": "title", "foreground": "#FFFFFF", "background": "#202020", "kind": "normal"},
    {"id": "large-heading", "foreground": "#777777", "background": "#FFFFFF", "kind": "large"},
    {"id": "chart-line", "foreground": "#767676", "background": "#FFFFFF", "kind": "non-text"}
  ]
}
\`\`\`

Run:

\`\`\`bash
npm run graphics:contrast -- colors.json
\`\`\`

Kinds and minimum ratios:
- \`normal\`: 4.5:1 (WCAG 2.2 SC 1.4.3 text)
- \`large\`: 3:1 (large text; approximate author-selected classification)
- \`non-text\`: 3:1 (WCAG 2.2 SC 1.4.11 relevant graphical objects)

Exit codes: 0 = all pairs pass; 1 = one or more pairs fail; 2 = invalid input. An empty pair list is rejected so an empty report cannot produce a false pass.

## Research basis

W3C WCAG 2.2 Understanding SC 1.4.3 specifies 4.5:1 for normal text and 3:1 for large text. SC 1.4.11 specifies 3:1 for visual information needed to identify UI components and graphical objects. The contrast ratio uses relative luminance and the sRGB transfer function threshold 0.04045.

- https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- https://www.w3.org/TR/WCAG22/

## Limitations

Only opaque \`#RGB\` and \`#RRGGBB\` colors are supported. Alpha, gradients, image/video backgrounds, color management beyond assumed sRGB, stroke/shadow contribution, font-weight/size verification, and composited pixel sampling are not evaluated. \`large\` is supplied by the author; the tool does not infer typography size. For moving or textured backgrounds, inspect the actual rendered frames and test the lowest-contrast areas. This is a preflight metric, not an accessibility certification.

# Memory-aware Remotion parallel encoding

**Research date:** 2026-12-29  
**Repository baseline:** main at `59396a352691b0177cc175a982ec1eb898be3aa1`

## Evidence

- Remotion's parallel encoding is enabled by default from v4.0.534.
- It overlaps Chromium frame rendering and FFmpeg encoding. Remotion documents an empirical additional memory requirement of approximately 30–80 MB at 1080p.
- Remotion documents `disallowParallelEncoding` / `--disallow-parallel-encoding` as a slower, more memory-efficient fallback.
- The repository pins Remotion to 4.0.543, so this option is available in the installed major/minor release line.
- Existing `scripts/render-profile.cjs` already limits concurrent Chromium renderers using a 4 GiB free-memory-per-renderer heuristic.

Sources:
- https://www.remotion.dev/docs/parallel-encoding
- https://www.remotion.dev/docs/options/disallow-parallel-encoding
- https://www.remotion.dev/docs/renderer/render-media

## Decision

Reuse the existing 4 GiB free-memory reserve as a conservative switch: when measured free memory is below 4 GiB, set `disallowParallelEncoding=true`; otherwise leave Remotion's default parallel encoding enabled. The workflow passes the flag only when the resolver requests it.

The 4 GiB threshold is an existing repository heuristic, not a Remotion requirement. Remotion's documented 30–80 MB estimate is empirical and specific to its testing context; actual memory needs depend on composition dimensions, assets, browser, and host.

## Expected benefit and trade-off

On constrained runners, serializing frame rendering and encoding may reduce peak memory pressure and lower the chance of out-of-memory failures. It may increase total render time. On machines with at least 4 GiB free memory, the current faster default remains unchanged.

## Acceptance checks

- Under 4 GiB free memory, resolver requests the fallback.
- At or above 4 GiB, parallel encoding remains enabled.
- GitHub render workflow conditionally adds the CLI flag.
- Existing concurrency, scale, JPEG quality, and CRF outputs remain unchanged.
- Quality workflow typecheck, full unit tests, and composition discovery pass.
- No production MP4 is rendered as part of this tooling-only PR.

## Limitations

This is a conservative heuristic, not a guarantee against OOM. It does not benchmark every project, and it does not dynamically measure peak memory during rendering. Human review of render performance is still needed on representative constrained hardware.

---
name: imperal-video-production
description: Production workflow for multi-project Remotion videos in IMPERAL Motion Studio.
---

# IMPERAL Video Production Skill

Treat this repository as a reusable production engine, not unrelated one-off compositions.

## System-wide standards
- Prefer shared, typed, deterministic components for motion, camera, lighting, scene transitions, typography, audio, and reusable subjects.
- Keep project story, copy, assets, and art direction isolated from shared engine code.
- Make animation frame-driven and deterministic. Avoid wall-clock time and unseeded randomness.
- Validate public component inputs and add regression tests for shared helpers.
- Add heavyweight dependencies only when their rendering benefit is measured.

## Development skill routing\n\nUse the applicable Antigravity skills as specialist perspectives rather than treating all catalog entries as universally relevant:\n- `architect-review`: protect project boundaries and shared-engine architecture.\n- `tdd-orchestrator` and the TDD red/green/refactor skills: test behavior before implementation and preserve a green regression suite.\n- `code-review-excellence`: review correctness, security, resource cleanup, and maintainability.\n- `performance-engineer`: measure resource impact and avoid unneeded dependencies.\n- `dx-optimizer`: keep developer commands documented and errors actionable.\n- `ui-visual-validator` and accessibility skills: inspect representative frames, legibility, contrast, and safe areas.\n- `data-storytelling`: use only when structuring explanatory or educational narratives.\n\nThe upstream Antigravity catalog has no dedicated Remotion/video-animation skill. Unity/Godot skills are engine-specific and do not directly apply to this Remotion codebase. The upstream `article-illustrations` skill is explicitly static-only and excludes animation/3D. Do not force unrelated skills into a task.\n\n## Visual standards
- Build depth with layered lighting, atmospheric perspective, highlights, shadows, texture, parallax, and controlled camera movement.
- Use object-specific motion: axial spin, orbital movement, environmental drift, and secondary animation.
- Preserve visual continuity. Avoid static icons when a subject should visibly move.
- Keep labels readable on mobile and maintain safe margins for vertical and horizontal formats.

## Audio standards
- Keep narration, music, ambience, and effects on separate tracks.
- Measure generated narration duration and derive cue positions from actual files.
- Duck music under speech, fade transitions, and avoid clipping.
- Use original or properly licensed assets and record provenance.
- Validate every generated file before rendering.

## Automated quality gates
- Install dependencies with the lockfile when present.
- Run TypeScript validation, unit tests, and Remotion composition discovery.
- Validate IDs, frame rate, dimensions, duration, and referenced asset paths.
- Render the requested composition and inspect the MP4 with FFprobe.
- Extract contact sheets and listen to representative audio sections where possible.
- A successful CI render is not the same as human creative review.

## Architecture
- src/projects: independent compositions and metadata.
- src/motion: reusable frame-driven motion and camera mathematics.
- src/visual: reusable visual subjects and scene primitives.
- src/timeline: timeline planning and sequencing.
- src/voice: voice metadata and prepared dialogue tracks.
- scripts: deterministic asset generation, validation, and QA.
- .github/workflows: CI validation, rendering, and artifact upload.

## Mandatory reference-first visual development

**Do not start drawing, modeling, or animating a requested subject until its visual identity has been understood.** This gate applies to every new composition and every materially new subject in an existing composition.

### 1. Parse the request
- Identify the exact subject, species/type/variant where relevant, setting, time period, intended style, action, camera view, and target aspect ratios.
- Separate required facts from artistic choices. If the requested subject is ambiguous in a way that changes its appearance, ask one concise clarification instead of silently choosing.
- For educational/scientific content, identify the facts that must remain accurate.

### 2. Research visual references
- Gather multiple relevant references before production. Prefer primary, educational, museum, botanical, scientific, manufacturer, or other domain-authoritative sources for factual subjects; use high-quality photographic or observational references for visual detail.
- Inspect the actual reference images when available. Do not claim to have inspected an image based only on its title, caption, or search snippet.
- Study the whole subject and its important parts: silhouette, proportions, anatomy/structure, color variation, surface/material, texture, attachment points, and how parts relate in 3D.
- For motion, research how the subject moves: joints, deformation, timing, weight, wind response, growth stages, and secondary motion as relevant.
- Record source URLs, source type, what each source verifies, and any uncertainty in a compact reference sheet.
- References guide observation; do not copy a single artist's composition, distinctive style, copyrighted character, or protected asset. Create an original synthesis and use assets only when licensed or otherwise permitted.

### 3. Create a subject visual specification
Before animation, write a concise visual specification containing:
- canonical subject/type and recognizable silhouette;
- required structural details and proportions;
- color/material/lighting notes;
- details that must not be simplified away;
- motion behavior and physical constraints;
- camera/framing requirements for each requested aspect ratio;
- source links and confidence/uncertainty notes.

For example, a flower specification should identify the flower type first, then its petal count/arrangement and shape, central reproductive structure where visible, stem, leaves, leaf attachment, natural color variation, and how petals/stem respond to movement. Do not substitute a generic circle of petals for a specific flower.

### 4. Build and review before final animation
- Create a still keyframe, silhouette, or low-cost animatic first. Check it against the reference sheet before adding complex motion, lighting, particles, or effects.
- Preserve subject identity across shots, camera angles, lighting changes, and aspect-ratio variants.
- Use layered geometry, connected silhouettes, believable overlap, and object-specific detail; avoid disconnected placeholder shapes when they misrepresent the subject.
- Animate only plausible motion. Keep frame-driven deterministic timing.
- Review representative close, medium, and wide frames. Compare silhouette, structure, proportions, color, and motion against the references; correct visible mismatches before final render.
- For educational subjects, verify labels, measurements, and explanatory diagrams independently of artistic appearance.

### 5. Reference-first quality gate
A project is not ready for final rendering until:
- the request has been interpreted correctly;
- the reference sheet and provenance notes exist;
- the subject specification covers its defining details;
- a keyframe/animatic has passed a visual comparison;
- animation does not break the subject's anatomy or identity;
- source and licensing notes are recorded.

If browsing, image inspection, or reference access is unavailable, state that limitation and request suitable references or proceed only with an explicitly labeled provisional design. Never fabricate research, source URLs, or image inspection.


## Mandatory causal and physical continuity gate

Every meaningful action or scientific claim in narration must have a visible cause, process, and consequence in the animation. Do not use narration as a substitute for showing the process.

Before animating, build a cause-and-effect table for key beats: cause/precondition, visible process, result, and narration cue. Ensure the cause appears before the effect.

For example, if narration says a seed absorbs water, establish a plausible moisture source or condition (rain, irrigation, or already-moist soil), show moisture entering the soil and reaching the seed, then show the seed swelling before the radicle emerges. Rain is one possible source, not a universal requirement. Germination also depends on suitable moisture, oxygen, and temperature. Do not imply sunlight is required by every species for germination; show light as important for the emerging seedling's later photosynthetic growth.

Reject sequences where an object changes without a visible or established cause, narration describes an action absent from the frame, an effect appears before its cause, physical continuity breaks between shots, or audio timing contradicts the visuals.

Apply this gate to educational, scientific, procedural, and story-driven animations. Record the sequence in the storyboard/reference sheet and verify it in rendered frames.

## Mandatory environment, weather, and soundscape continuity gate

Treat the environment as a causal system, not a decorative background. This gate applies whenever a scene includes weather, sunlight, clouds, wind, water, fire, dust, day/night, or any environmental condition that affects the subject.

### 1. Build an environment state before animation

For every scene, explicitly define:
- weather state: clear, partly cloudy, overcast, rain, storm, snow, fog, etc.;
- light source and direction, intensity, color temperature, and shadow behavior;
- cloud coverage, shape, movement direction, and density;
- wind direction and strength, including which objects respond to it;
- precipitation or particles: source, direction, speed, density, and interaction with surfaces;
- ground/surface state: dry, damp, wet, puddled, muddy, steaming, or drying;
- ambient sound and event sounds, with exact timeline ranges;
- transition trigger and transition duration to the next environment state.

A storyboard must include an environment-state row for every shot. Do not let the environment silently reset between shots unless the story establishes a location/time cut.

### 2. Enforce physical direction and cause/effect

- Gravity-driven rain, snow, and falling objects must travel from higher screen/world positions to lower ones. Wind may add a consistent horizontal drift, but must not make rain appear to rise.
- Clouds must exist before or during the rainfall they cause. Build a legible sequence such as cloud approach/thickening -> daylight reduction and cooler/dimmer lighting -> first drops -> sustained rain -> surface wetting/runoff or absorption -> rain easing/stopping -> clouds thinning and light returning.
- Do not show full-strength harsh sunshine and a dense dark storm as simultaneous dominant conditions unless the shot intentionally depicts a physically plausible sunshower or a clear break in cloud cover. If sunshower is intended, communicate it clearly through lighting and narration.
- If narration says the sun is intense, show a clear sky or appropriate cloud cover, directional bright light, and coherent shadows/heat cues. Do not leave storm clouds in the same shot without an explained transition.
- Rain must visibly interact with the world: ground darkens or becomes wet, leaves/soil receive droplets, runoff or absorption appears where relevant. Do not show water reaching a seed before the water source and path are established.
- Wind should affect appropriate elements (tree crowns, grass, loose leaves, rain angle, cloud drift) in one coherent direction. Do not animate unrelated objects with contradictory wind directions.
- Thunder, lightning, and storm intensity must agree. Do not add thunder as generic ambience in a calm drizzle; do not imply lightning in audio while showing an ordinary clear sky.

### 3. Audio must describe the same world as the image

Keep narration, music, ambience, and discrete effects on separate tracks. For every environment event:
- create an audio cue with start/end frames and a clear relationship to the visual event;
- use a continuous ambience bed only while that environment state is active;
- synchronize first raindrops, rainfall build, thunder, wind gusts, birds, insects, or other distinct events to visible or established causes;
- fade ambience in/out across weather transitions rather than abruptly switching or leaving rain audio under a sunny scene;
- keep ambience below narration, avoid masking speech, clipping, loops with obvious seams, and unexplained sound sources;
- record whether each sound is original, generated, licensed, or otherwise permitted, with provenance.

If no suitable audio asset exists, do not silently substitute an unrelated sound. Mark the cue as missing and either generate/create a suitable permitted asset or disclose the limitation.

### 4. Create a synchronized environment cue sheet

Before rendering, prepare a table with at least:
- shot/timecode or frame range;
- weather and lighting state;
- cloud/sun state;
- wind and precipitation direction;
- visible environmental change;
- ambient/effect audio cue and fade;
- narration phrase;
- continuity notes.

Every narration statement about the environment must map to a visible cue and, when appropriate, a matching sound cue. Conversely, every prominent weather visual or sound must have a narrative/story purpose.

### 5. Automated and human acceptance checks

Add deterministic tests for reusable environment helpers and cue timelines where code supports them. At minimum, verify:
- precipitation direction has a downward gravity component;
- cue frame ranges are valid, ordered, and within composition duration;
- environment transitions do not overlap in contradictory states unless explicitly marked as intentional;
- ambience does not continue beyond its state without a fade;
- audio files referenced by the composition exist;
- scene metadata and rendered composition agree on frame rate, duration, and dimensions.

Then inspect rendered frames at weather-state boundaries and listen to audio at the same timecodes. A passing TypeScript check or MP4 metadata check does not prove that rain direction, lighting, cloud behavior, or audio synchronization looks and sounds correct. Record unverified items as unverified; never claim the environmental gate passed without both code-level checks and audiovisual inspection.


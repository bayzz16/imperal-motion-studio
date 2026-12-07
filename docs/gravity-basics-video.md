# Gravity Basics — educational video

## Learning goals
- Distinguish mass (kg) from weight / gravitational force (N).
- Calculate weight with W = m g when local g is known.
- Understand g = GM/r² and the universal gravitation equation F = Gm₁m₂/r².
- Compare surface gravity on Earth, the Moon, and Mars.

## Narration and visual plan
The Indonesian narration is authored in `scripts/generate-gravity-voice.cjs`; each of its eight paragraphs maps to one animated scene:
1. Why objects fall — an animated ball and Earth.
2. Mass versus weight — side-by-side quantities and units.
3. Worked example — 2 kg × 9.8 m/s² = 19.6 N.
4. Surface acceleration — g = GM/r², with r measured from the body's centre.
5. Earth / Moon / Mars gravity comparison.
6. Same 2 kg object: 19.6 N, 3.24 N, and 7.42 N (rounded).
7. Newton's universal law; doubling centre-to-centre distance reduces force to one quarter.
8. Recap.

## Equations and assumptions
- Weight near a celestial body's surface: W = mg.
- Surface gravitational acceleration (spherical-body approximation): g = GM/r².
- Universal gravitation: F = Gm₁m₂/r².
- Values used: Earth 9.8 m/s², Moon 1.62 m/s², Mars 3.71 m/s².
- Example weights are rounded to two decimal places. Air resistance is not part of this calculation.
- The visual is a conceptual illustration, not a scale model.

## Sources
- NASA Glenn Research Center, Weight Equation: https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/weight-equation-2/
- NASA Goddard, Newton's Law of Gravitation classroom guide: https://imagine.gsfc.nasa.gov/educators/programs/swift/classroom/law_grav_guide.html
- NASA NSSDC, Moon Fact Sheet: https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html
- NASA NSSDC, Mars Fact Sheet: https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html

## Rendering
Composition ID: `GravityBasics` (1920×1080, 30 FPS).
Generate voice and timing, then render:
```bash
node scripts/generate-gravity-voice.cjs
npx remotion render src/index.tsx GravityBasics out/gravity-basics.mp4
npm run validate:render
npm run contact-sheet -- out/gravity-basics.mp4
npm run analyze:scenes -- out/gravity-basics.mp4
``

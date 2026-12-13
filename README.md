# Jason vs. Pro

[Open the 3D comparison](https://vpark.github.io/golf-pose-3d/)

Drag to orbit both figures or choose a preset. The overlay aligns hip centers and scales each pose to the same vertical head-center to mean-knee span. Select a row to see its segment and reference axis in the original orthographic projection. Controls allow changing the assumed depth independently of the match tolerance.

## Reading the numbers

The input consists of hand-placed landmarks in two separate views. The first two components in `src/poses.js` are image-plane coordinates with y increasing downwards. The third is an illustrative depth prior, in the same units. Only the first two enter the score. Hidden shoes, surface geometry, and exact joint centers are approximations. The scene illustrates a plausible arrangement of points, with no claim of a unique 3D solution. Camera position, lens, body proportions and capture timing can change the appearance.

The match is the fraction of eight absolute angle differences at or below the chosen threshold. These lines are correlated, and 10° is a user-adjustable descriptive choice. None of the numbers establish performance or swing quality. The primary result at 10° is 7/8. At 5° it is 4/8. The mean gap is 4.86°. The shaft is included. For body lines alone, six out of seven fall within 10°.

The sensitivity check independently perturbs each joint uniformly in a disk of radius 7 source pixels at the shoulders, hips and knees and 4 pixels at other points, scaled by 1.15 on the larger reference. The radii illustrate uncertainty. No error distribution was measured. Across 10,000 seeded trials the 5th and 95th percentiles of the 10° match are 62.5% and 100%. The corresponding mean-gap percentiles are 3.8° and 7.0°.

## Running locally

Install Node 22 or newer. Run `npm ci`, `npm test`, `npm run build`, then `npm run dev`. Open http://127.0.0.1:5187/ with WebGL 2 enabled. GitHub Pages serves the static contents of `docs/`. Rebuild the bundle after source changes. The viewer runs without external asset requests.

## Lighting

A CPU radiosity solve evaluates four diffuse bounces across 864 room patches. The result becomes a linear half-float HDR environment map that Three.js prefilters for physically based materials. The room includes high-intensity emitters and a green floor. The light probe is shared by the figures. Local moving geometry receives direct shadows and environment light but does not feed back into the room solve. The renderer uses ACES filmic tone mapping and redraws on interaction.

Three.js and Lucide license notices are included in `docs/`.

## Photo alignment

[Open Jason’s photo view](https://vpark.github.io/golf-pose-3d/#jason). The Jason photo toggle locks the camera to the original projection so you can pan, zoom and adjust skeleton opacity. Switch to 3D to orbit again. The texture contains only Jason’s crop. Dashed segments indicate where grass obscures the feet. The fit is a check on the hand-placed 2D landmarks. It cannot verify the depth assumptions.

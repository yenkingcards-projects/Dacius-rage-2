# Graphics list: what is really in Dacius Rage 2

The game is a flat Canvas 2D picture. A second see-through sheet (`js/glass.js`, WebGL1) lies over it and works on every pixel: texture, shine, fog, bloom and colour. The lights in the picture are also drawn into a small lamp map (`glow()` in `js/light.js`), which is what the sheet lights things by.

"Real" = the effect is worked out from the light and the surface. "Look-alike" = painted or stamped so it reads the same; there is no 3D surface to work it out from.

| Effect | How | Honest answer |
|---|---|---|
| Procedural noise | 256 px tiling noise: fine grain in red, smooth clouds in green. Used for ground texture, fog and water | Real |
| Normal mapping | The slope of the noise tilts each pixel toward or away from the sun and the nearest lamp | Real, but one shared grain, not a map per building |
| Roughness mapping | The same noise makes patches shinier or duller | Real, same limit |
| Ambient occlusion | `seamOf()` darkens where a building, tree or crew member meets the ground | Look-alike, one per sprite shape |
| Soft directional shadows | `castOf()` lays each sprite's own outline along the ground, crisp at the foot and softer far away. All lean the same way from the sun | Real outline, stamped not traced |
| Subsurface scattering | Warm band inside the light edge of crew, champions and leaves (`flesh`) | Look-alike |
| Planar reflection | The pond shows the trees and lantern behind it upside down in swaying strips. Lakes on the map mirror whatever stands on the hex behind them | Real mirror of the drawings |
| Water caustics | 16 painted light nets that melt into each other, on the pond and the lakes | Look-alike, moving |
| Fresnel rim light | Cool light edge on the side away from the sun (`rim`), stronger on crew | Look-alike, made from the outline |
| Emissive bloom | Bright pixels and lamps are blurred at two sizes and added back | Real |
| Volumetric fog | Drifting fog in layers, thicker at the edges, lit by the sun and the lamps | Look-alike: it has no depth, so it stays mostly off the middle of the board |
| ACES filmic tone mapping | The full ACES curve on the final picture | Real |

## Showdown and archery

Both paint their scenery once, then add light every frame. Showdown (`boardPic()`, `lakeLight()` in `js/showdown.js`): grass with grain, one joined lake with banks and water nets, trees, peaks and stones with height, all shadows leaning the same way. Archery (`scenery()`, `leaves()`, `water()` in `js/bow.js`): sun, hazy hills, a pond that mirrors the trees, leaves that let the sun through at the top.

## Slow phones

`pace()` watches the time between frames and steps down: 0 everything, 1 no fog, 2 no sheet (the flat picture with its painted shadows, seams and rims), 3 also no water nets and no mirrored water. If WebGL is missing or fails, the sheet hides and the game plays as before.

Low motion (the phone's reduce motion setting) stops the water and lantern flicker.

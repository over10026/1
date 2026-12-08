# 03 · What if friction vanished for 5 seconds?
Status: **v1 rendered 2026-12-08** for the A/B round with [[04 Mariana Trench]]. Folder: `whatif-shorts/episodes/friction-5-seconds/`. Backlog #19. Caption: `caption.txt`. 64.2 s.

## Angle
Myth flip (same family as [[01 Gravity 7 seconds]]): you'd think everything slides away, but standing things stay put. The danger is whatever's already moving: walkers fall, phones squirt out of hands, cars can't brake or steer (50 km/h → 69 m straight on), knots open, screws unwind. Climax: faults are locked by friction, so every stressed fault slips at once. Friction returns, the shaking doesn't stop. Facts: `script.json` → `sources`.

## Build (v1, 21 shots)
- Sets: town (`townSquareSet({bunting:true})`, `st.slide` myth, bunting drops on "ropes let go"), new `roadSet()` (road bends left at x 0, car goes straight; brake lights, steered wheels, distance trail), new `faultSet()` (strike-slip block: road and fence bend under stress, then offset on slip), globe with `st.faults` plate lines + `faultQuakes`.
- 2D close-ups on white cards: magnifier (sole bumps lock into paving, go smooth on "gone"), coffee force diagram (no sideways push), phone squeezed out of the hands, sneaker bow opening, screw hook turning itself out.
- HUD: countdown 3-2-1, FRICTION RETURNS IN 5.00 (shown 8× slower; hidden during close-up vignettes), STILL STANDING n/6, car SPEED/DISTANCE over its own 5 s, stress meter, chips per beat.
- Rebuild: `./make.sh episodes/friction-5-seconds --keep`.

## Review notes
- 2D people always draw over 3D props (no depth test), so walker lanes avoid the fountain.

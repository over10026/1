# 04 · What if you sank to the bottom of the Mariana Trench?
Status: **v1 rendered 2026-12-08** for the A/B round with [[03 Friction 5 seconds]]. Folder: `whatif-shorts/episodes/mariana-trench/`. Backlog #9. Caption: `caption.txt`. 63.7 s.

## Angle
A one-way dive on a DEPTH counter, 0 → 10,935 m: sunlight gone by 200 m, black by 1,000 m, Titanic, the deepest fish filmed, Everest would sit 2 km under, 1.1 t on every fingertip at the bottom. Twist: a plastic bag got there first (1998), and only 27 people ever have. Facts: `script.json` → `sources`.

## Build (v1, 14 shots)
- New `engine3d/ocean.js`: `oceanSet()` (depth-driven water colour/ambient, marine snow, sun rays, rock wall, sea floor, plastic bag, sediment puff), submersible with capybara in the dome and headlights, creatures (jellyfish, anglerfish, snailfish, amphipods), `trenchCutawaySet()` (Everest vs trench, widths not to scale).
- HUD: DEPTH counter (yellow at 10,935), PRESSURE atm + SUNLIGHT % readouts, left depth ruler (sqrt scale), fingertip card, chips per milestone.
- Rebuild: `./make.sh episodes/mariana-trench --keep`.

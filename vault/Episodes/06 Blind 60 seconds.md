# 06 · What if everyone went blind for 60 seconds?
Status: **v1 rendering 2026-12-08**. Folder: `whatif-shorts/episodes/blind-60-seconds/`. Backlog #4. Caption: `caption.txt`. 62.1 s.

## Angle
3-2-1, then the world loses colour on a SIGHT RETURNS IN 60.00 counter (shown 1.7× faster, labelled). Street (people freeze, kids grab hands), cars (35 m to stop from 50 km/h, nobody steering), ~600 operations and ~250 births in that minute, 10,000+ planes (autopilot, landings go around). Colour floods back. Twist: for 43 million people it never comes back (cane walker). Facts: `script.json` → `sources`.

## Build (19 shots)
- New `engine3d/places.js`: `hospitalSet()` (theatre, live ECG monitor, wall clock, crib), `airliner()`, `airportSet()` (runway along +x, approach lights, terminal, tower, cloud deck for `st.cruise`).
- `toon.js`: `spec.mask`, `hat:'scrub'`, `spec.shades`.
- Blindness = `EP.post` desaturation (saturation composite) + dark vignette + black flash at the start.

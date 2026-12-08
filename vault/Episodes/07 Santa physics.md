# 07 · What if Santa really delivered every present in one night?
Status: **v1 rendered 2026-12-08** (render 33.5 min with post-FX). Post by **~20 Dec** (NORAD tracking runs 24 Dec). Folder: `whatif-shorts/episodes/santa-physics/`. Backlog #21. Caption: `caption.txt`. 71.2 s.

## Angle
2.4 bn children, ≈1 bn homes, 31 h chasing midnight west → route ≈1.5× Earth–Sun → SLEIGH SPEED 2,060 km/s (Mach 6,000, 11× Parker). 1/10,000 s per home, shock wave 1,000× Concorde 5 km away, 300,000× humanity's power per m² (burns up like a meteor), 2.4 Mt of presents = 10 biggest container ships, 18 M reindeer. Twist: one part is real, NORAD has tracked Santa since a 1955 wrong number. Numbers: [[Santa physics]].

## Build (18 shots)
- First episode with post-FX on (half-res AO, bloom, DOF on sleigh close-ups): ~1 s/frame.
- New `engine3d/winter.js`: `villageSet()` (snowy night street, glowing windows/bulbs, chimney smoke, falling snow with `freeze`, `shatter` glass + roof puffs + shock `ring`, Santa-hat capybara), `sleighTeam()` (3D Santa, 9 reindeer, Rudolph, `heat`/`shock`/`streak`/`sack`), `nightGlobeSet()` (city lights shader, midnight line, route trail).
- 2D: radar scope, recreated 1955 ad (labelled RECREATED), container-ship card, 🦌 herd grid, blink lids.

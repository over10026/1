# 11 · What if the biggest solar storm ever recorded hit Earth tomorrow?
Status: **v1 rendered 2026-12-12** (render 20 min, 65 MB, −14.1 LUFS; chip auto-fit fix in).  Folder: `whatif-shorts/episodes/carrington-storm/`. Backlog #18. Caption: `caption.txt` (+ `youtube.txt`, `reels.txt`). 70.2 s. Topical while Cycle 25 is in its declining phase (big storms still happen).

## Angle
1859 happened once; we're far more plugged in now → flare light in 8 min, the cloud in ~17.6 h (counter) → field squashed, aurora to the Caribbean (latitude counter), telegraphs shock, burn paper, run 2 h on storm current → grids: Québec 1989 down in ~90 s; transformers take up to 4 years → 38 of 49 Starlinks lost to a minor storm; Lloyd's: up to 40 M Americans without power for weeks–2 years. Twist: July 2012, a Carrington-class cloud crossed Earth's orbit; a week earlier it would have hit us (top-down map). Ask: "Could you last a week without power?". Numbers: [[Carrington storm]].

## Build (16 shots, no people)
- New `engine3d/storm.js`: `sunSet()` (flare, CME to a small Earth), `stormGlobeSet()` (field, wind, aurora oval, satellites, city lights with `cut`/`kill`/`flick`), `addAurora(set)`, `telegraphSet()`, `substationSet()`, `nearMissSet()` (top-down Sun, orbit, Earth, STEREO-A, CME in any direction).
- Reuses `heatCitySet()` at night with `power` blackout + `addAurora`.

## Results
(log views / likes / avg watch % per platform after posting)

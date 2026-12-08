# 05 · What if the asteroid behind the Geminids hit Earth?
Status: **v1.1 rendered 2026-12-08**. Post by **12 Dec** (Geminids peak night of 13–14 Dec). Folder: `whatif-shorts/episodes/geminids-asteroid/`. Backlog #20. Caption: `caption.txt`. 63.2 s.

## Angle
3200 Phaethon (~5.5 km, 35 km/s) aimed at Earth on a DISTANCE TO IMPACT counter: Moon to Earth in 3 hours, then the atmosphere in real time. Impact (1.3 billion Hiroshimas, dinosaur-killer league), ~70 km crater, ejecta fires, impact winter. Twist: it won't hit us (next pass 14 Dec 2093, 7.7 lunar distances); its dust is the Geminids. Facts: `script.json` → `sources`.

## Build (19 shots)
- New `engine3d/space.js`: `rock()`, `impactSet({impact:{lon,lat}})` (globe + rock/tail, Moon, dust stream, dome → smoke, shock ring, plume sprite, ejecta arcs → embers, haze shell), `craterSet()` (1 unit = 1 km: terrain, melt, forest on terrain, radial fire, quake rings).
- Voice: "Phaethon" respelled "Fayathon" for Kokoro.
- v1.1: end card and "GEMINIDS PEAK" chip moved to the word "Send".

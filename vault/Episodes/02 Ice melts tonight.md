# 02 · What if all the ice on Earth melted tonight?
Status: **v1 rendered 2026-12-08**, sent to the user. Folder: `whatif-shorts/episodes/ice-melts-tonight/`. Backlog #14. Voice: Kokoro `bm_fable`. Caption: `caption.txt`.

## Angle
One night on one clock: midnight → sunrise, SEA LEVEL counter +0 → +65.64 m as glaciers (0.32), Greenland (7.42), then Antarctica (58) go. Twists: the sea *drops* next to melting ice (its gravity stops pulling the ocean), and the day gets ~0.5 s longer. Honest close: real melt takes 5,000+ years, but it has started. Facts and sources: `script.json` → `sources`.

## Build (v1, 73.4 s, 18 shots)
- Sets: `iceSheetSet` (cliff, calving block, toppling front columns, sea bulge `waterAt`), globe with `iceLayers` (ice fades per region, flood patches in light blue), town square with rising water (capped just over the roofs, NOT TO SCALE), capybara swims then dives (`under: true`).
- HUD: SEA LEVEL counter + TIME / ICE LEFT readouts (midnight → capy beat); chips per source number; tide posts NEXT TO THE ICE / FAR AWAY; ONE DAY LASTS counter; end card "Would your home stay *dry*? / Comment your city".
- Sky follows the clock: dusk → night → dawn → day (`skyAt`).
- Rebuild: `./make.sh episodes/ice-melts-tonight --keep` · stills: `node tools/render.mjs episodes/ice-melts-tonight --stills 16.5,35.2,47.9`.

## Review notes
- Antarctica plateau still reads as a grey slab under night light after the front collapses (~1.5 s). Fine for v1.

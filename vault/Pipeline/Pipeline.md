# Pipeline
Repo: `whatif-shorts/` (branch `claude/admiring-ramanujan-n1ofqf`, push only there, no PRs unless asked).

## Build
- `./make.sh episodes/<ep>`: free voice (Kokoro, per `script.json` → `voice.scratch_voice`), then render, then mix, giving `out/<ep>.mp4`.
- `./make.sh episodes/<ep> voice.mp3 [words.json]`: use a finished voiceover instead.
- `./make.sh episodes/<ep> --keep`: re-render visuals only.
- `node tools/render.mjs episodes/<ep> --stills 2,10.5,30`: single frames go to `out/stills/`. Always check stills before a full render.

## Engine (`whatif-shorts/engine3d/`)
- `core3d.js`: renderer, camera (`cam: {from,to,look,lookTo,fov,ease,handheld}`, a function, or `camPath(points, looks)`), shots keyed to words via `wt(beat, word)`, captions (`captionStyle:'line'` = house one-liner; `captionsOff(t)`), `hud(t, shot)` hook, cue export.
- `kit.js`: scene parts (sky, forest, rain, clouds, fire, smoke, vapour, streams) and the capybara mascot `capybara()` → `{group, update(t,{mood,float})}`.
- `sets.js`: reusable sets `globeSet()` (swell, cracks, quakes, rings from a lon/lat, face), `townSquareSet()` (myth float, cracks, café, trampoline, capybara; `floatY` for 2D actors), `crustSet()` (rock stretches, springs, dashed ground line). `geo.js`: continent outlines.
- `toon.js`: 2D characters (arm poses incl. `pour`), faces, callouts.
- `hud.js`: `titleCard`, `counter`, `readouts`, `chip`, `endCard`, `flash`, `richText` (`*word*` = italic yellow accent). `await hudReady` at the top of `shots.js`.
- `tools/mix.py` SFX types: whoosh, pop, tick, click, zip, impact, wobble, riser, count, crack, down, tear, bell; beds rain/fire/rumble.
- `fonts/`: DM Serif Display (OFL), served as .woff2 by `render.mjs`.

## Gotchas
- Never scale a TubeGeometry mesh along its length (coils smear into a solid column): build the curve at full size.
- Portrait framing: horizontal FOV is only ~23° at fov 40, so wide sets need distance or fov 44–46.
- Keep HUD at y 300–800 and subjects at y 850–1300; captions sit at 1335.

## Environment gotchas
- Use the global Playwright. A local `node_modules/playwright` breaks rendering (version mismatch). Don't `npm install` packages; use `npm pack` and copy files.
- Network: allowlisted hosts only (tiktok.com + CDNs, huggingface.co + CDNs; package registries are open). Search summaries for everything else.
- ElevenLabs connector: every generation spends credits. Never retry blindly.
- Chatterbox: venv in the session scratchpad (lost between sessions). Rebuild: torch CPU + `chatterbox-tts` + `setuptools<80`, env `HF_HUB_DISABLE_XET=1`. About 4–12 s of CPU per second of audio.

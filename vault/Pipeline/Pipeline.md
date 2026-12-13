# Pipeline
Repo: `whatif-shorts/` (branch `claude/admiring-ramanujan-n1ofqf`, push only there, no PRs unless asked).

## Build
- `./make.sh episodes/<ep>`: free voice (Kokoro, per `script.json` → `voice.scratch_voice`), then render, then mix, giving `out/<ep>.mp4`.
- `./make.sh episodes/<ep> voice.mp3 [words.json]`: use a finished voiceover instead.
- `./make.sh episodes/<ep> --keep`: re-render visuals only.
- `python3 tools/platforms.py episodes/<ep> [...] [--kit kit.md]`: writes `youtube.txt` (title + description) and `reels.txt` (Instagram/Facebook) from `caption.txt`; swaps TikTok-only tags (#STEMTok → #STEM, drops #learnontiktok); warns on platform length limits. Write captions without "last month"-style dates (YouTube videos live for months).
- `node tools/render.mjs episodes/<ep> --stills 2,10.5,30`: single frames go to `out/stills/`. Always check stills before a full render.

## Engine (`whatif-shorts/engine3d/`)
- `core3d.js`: renderer, camera (`cam: {from,to,look,lookTo,fov,ease,handheld}`, a function, or `camPath(points, looks)`), shots keyed to words via `wt(beat, word)`, captions (`captionStyle:'line'` = house one-liner; `captionsOff(t)`), `hud(t, shot)` hook, cue export.
- `kit.js`: scene parts (sky, forest, rain, clouds, fire, smoke, vapour, streams) and the capybara mascot `capybara()` → `{group, update(t,{mood,float})}`.
- `sets.js`: reusable sets `globeSet()` (swell, cracks, quakes, rings from a lon/lat, face), `townSquareSet()` (myth float, cracks, café, trampoline, capybara; `floatY` for 2D actors), `crustSet()` (rock stretches, springs, dashed ground line). `iceSheetSet()` (ice cliff with vertex-coloured jittered blocks; `st: melt, retreat, collapse, calve, level, bulge, L, sky`; `waterAt(x, st)` for the bulge). `globeSet({iceLayers:true})` adds `st.ice {n,s,g}` and `st.flood`. Town: `st.water`, `st.sky`, `st.under`, `st.capyY`. `geo.js`: continent outlines.
- `toon.js`: 2D characters (arm poses incl. `pour`, or custom `[[elbowX,elbowY],[handX,handY]]`; `pose.prop(ctx)` draws a held object between body and hands), faces, callouts.
- `sets.js` (new for ep 03): `roadSet()` (road bends left at x 0; `st: carX, brake, steer, wheelAng, trail, x0`), `faultSet()` (strike-slip block; `st: stress, slip, glow, arrows, dust`), globe `st.faults` (plate lines `FAULTS`) + `st.faultQuakes` (rings on `FAULT_PTS`), town `{bunting:true}` + `st.bunting` drop, `st.slide` myth (`slideXZ` for 2D actors).
- `ocean.js` (ep 04): `oceanSet()` (st: depth, lights, mood, creatures, floor, bag, puff, sink, subYaw, pitch), `makeSub()`, `trenchCutawaySet()` (1 unit = 1 km). `M2U = 0.06`.
- `space.js` (ep 05): `rock()`, `impactSet()`, `craterSet()`. `places.js` (ep 06): `hospitalSet()`, `airliner()` (faces +x, ~43 m long, 35 m span), `airportSet()` (`st.plane {pos,pitch,roll,yaw,gear}`, Euler 'YZX'). `makeFire` takes `axis:'r'` for a radial front.
- `toon.js` extras: `spec.mask`, `spec.shades`, `hat:'scrub'` (`capColor`).
- Desaturate a whole frame in `EP.post`: `globalCompositeOperation = 'saturation'` + grey fill at alpha k.
- Post-FX (`core3d.js`, opt-in): `run({fx})`, `set.fx`, `shot.fx` (object or `t => ({…})`) merge in that order. `fx = {ao: {radius, intensity}, bloom: {strength, radius, threshold}, dof: {at: [x,y,z] | focus, aperture, maxblur}}`. Emissive/HDR colours above 1.0 bloom (`C(c).multiplyScalar(3)` on MeshBasic). `FX=0|1 node tools/render.mjs …` forces it off/on for A/B stills.
- `winter.js` (ep 07): `villageSet()`, `sleighTeam()`, `makeSanta()`, `nightGlobeSet()`. Test harness: `episodes/_winter-test`.
- `orbit.js` (ep 08): `orbitSet()` (globe + ≤150k satellite points, Kessler rings, flash), `collisionSet()` (slow-mo collision over Earth's limb, `dc` data-centre sat), `satellite()`, `addSkySats(set)` (moving satellites + re-entry `fireballs` on any ground set). Test harness: `episodes/_orbit-test`.
- `heat.js` (ep 09): `heatCitySet()` (street canyon, AC units, pharmacy LED sign `sign:{big,small,color}`, `haze`, `night`, `power` blackout), `skinSet()` (macro skin, glass sweat beads via `MeshPhysicalMaterial` transmission + RoomEnvironment, `evap`/`grow`/`drip`). Test harness: `episodes/_heat-test`.
- `storm.js` (ep 11): `sunSet()` (st: flare{t0}, cme{k}, field, earth), `stormGlobeSet()` (st: lights, cut, kill, flick, aurora{lat,k,red}, field{k,squash}, wind, sats{k,fail,drag}), `addAurora(set, {rotY})` (st.aurora; `rotY: -π/2` for `heatCitySet`, which looks along +x), `telegraphSet()` (1 unit = 1 cm), `substationSet()`, `nearMissSet()` (top-down; `at(deg)` → Vector3; st: earth, stereo, face, flare, cme{k,dir,width,fade}, hit). Exports `GLSL_NOISE`, `starField`, `earthTex`, `fieldDots`. Test harness: `episodes/_storm-test`.
- `neutron.js` (ep 10): `kitchenSet()` (CUBE at (0.2, 0.92, −2.62); st: cube, pull, zone, sink, flash, shock, capy), `neutronStarSet()` (merge{k,t0}, kilo, gold), `strataSet()` (y = depth), `earthCutSet()` (pos −1..1), `ringSet()`, `blastGlobeSet()`. Test harness: `episodes/_neutron-test`.
- `sea.js` (ep 12): `oceanSet()` (st: phase 0..1 time of day, waves, cup, still, gulls, rain, boats, haze, capy), `cellsSet()` (salt, shrink, flow, tint), `labSet()` (sea / urine in litres, flow, glass, salt, spoon; `PER_L` m per litre).
- `build.js` (CAPY BUILDS, eps 13–15): `desertSet()` (yakhchal: pit, stepped dome with `cut` cutaway, shade wall, pool, sarooj yard `ingAt(i)`, air sprites, day/night), `antarcticSet()` (Halley VI: shelf/crack/berg, 8 modules on jackable legs, skis, corridors, dozer `lead`, aurora; `modAt(i)`), `barrierSet()` (Maeslantkering: river along x, dry docks, sector gates `close/float/sink/dock`, split `sea`/`city` levels, wall + doors, ship, city, storm; exports `R, PZ, BED, BANK, arcX, gateMid`).
- Capybara: `capybara({hat})` (yellow hard hat), state `walk` 0..1 (trot in place), mood `sleepy` (eyes shut). In `build.js` sets, `capy.s` scales it per shot.
- `hud.js`: `titleCard` (`series` label chip above the title), `counter`, `readouts`, `chip`, `stamp` (rotated rubber-stamp reveal, `sub`), `endCard` (`follow: true` adds the follow button), `flash`, `richText` (`*word*` = italic yellow accent). Karaoke captions: `run({captionStyle:'pop', captionHi:true, chunkMax:3})`. `await hudReady` at the top of `shots.js`.
- `tools/mix.py` SFX types: whoosh (stereo sweep), pop, tick, click, zip, impact, wobble, riser, count, crack, down, tear, bell, ping, bubbles; beds rain/fire/rumble/waves. Any cue takes `gain`, `pan` (−1..1), `shake`. Room reverb on voice and SFX, voice EQ/de-ess/compress chain, −14 LUFS.
- Music: procedural score from cues `{type:'music', t, level 0–3, mood (curious|tense|wonder), bpm}` (first cue sets mood/bpm; 0 = silent drop on the beat, 1 pad, 2 + bass/plucks, 3 + drums). Ducked under the voice.
- `tools/voice.py`: trims each beat's silence, joins with `voice.beat_gap` (0.3 s) or a beat's `pause`. `tools/cuecheck.py episodes/<ep>` prints every `wt()` cue with context (or MISSING): run before rendering.
- Look: punch-in on every cut (`shot.punch`/`EP.punch`, default 2.5° fov), film grain (`EP.grain`, 0 = off).
- `fonts/`: DM Serif Display (OFL), served as .woff2 by `render.mjs`.

## Gotchas
- Never scale a TubeGeometry mesh along its length (coils smear into a solid column): build the curve at full size.
- Portrait framing: horizontal FOV is only ~23° at fov 40, so wide sets need distance or fov 44–46.
- Keep HUD at y 300–800 and subjects at y 850–1300; captions sit at 1335.
- `wt(beat, word, n)` matches case-insensitively by prefix: 'The', 1 also counts lowercase 'the'. Check cues with a quick resolver script before rendering.
- `S.setSky()` copies its bottom colour into the *active* fog. Switch fogs before calling it, or a swapped-in fog gets overwritten (the underwater shot turned pale).
- Plain box columns read as tower blocks. Ice needs jittered corners, white tops and blue lower faces.
- `THREE.Points` without a `map` draw squares; a point near the lens becomes a big grey square. Use `softTex` and cull points near the camera.
- 2D actors (`person`) always draw over the 3D render: keep their lanes clear of props they'd pass behind.
- 2D close-ups read best on a white `card()` over a dimmed 3D background, kept inside y 840–1300.
- `person` arms: a custom arm must be given per side, `arms: [ARM, ARM]`. `arms: [[x,y],[x,y]]` is read as [left, right] and crashes (`p[0].slice`).
- Chase cams on a moving plane: compute `from`/`look` from the plane's position in a `cam: t => …` function; fixed cams lose it. Front 3/4 at ~120 m (fov 36) fits a 43 m airliner in portrait.
- `makeForest`: to lift trees onto terrain, shift `blobs[].y` and the trunk matrices (`setState` rebuilds leaf matrices from blobs).
- Additive trail/streak sprites near the lens become giant blobs, and DOF blurs anything close into a beige disc: put cameras ahead of a streaking object, not beside its trail.
- Facades facing away from the key light read black at night: stage close-ups on the lit side (village: houses at z < 0 face the moon).
- `PointsMaterial` with `sizeAttenuation`: on-screen px = size × 960 ÷ distance (no FOV term). A dense additive cloud near the lens turns into white haze: shrink `size` for close shots.
- Big planet spheres seen from near the surface: rotate the pole away from the camera (`rot: [0,0,π/2]`) or the UV pole shows as a fan. Keep flash sprites small: a full-frame additive sprite + bloom whites out the shot.
- Glassy water: `MeshPhysicalMaterial({transmission: 1, ior: 1.33})` + a RoomEnvironment PMREM `envMap` at ~0.5. Plain transparent Standard + bright env turns droplets into glowing discs under bloom.
- Heat shimmer: in `draw`, re-blit 4 px strips of `out` onto itself with a sine x-offset (cheap, before the HUD).
- A PointLight a few cm above a surface whites out close-ups (intensity ÷ d² explodes): keep glow lights ≥25 cm up and make worktops dark so a glowing prop reads.
- `chip()` now shrinks its font to fit W − 120 px (the ep 11 "batteries" chip ran off both edges). Still keep chips ≤ ~38 characters so they stay big.
- `project()` takes an array `[x,y,z]`, not a Vector3 (it silently returns NaN → invisible labels).
- `wt(beat, 'A')` matches the first word starting with "a" (e.g. "a", "about"): cue on a longer word instead.
- Portrait framing of a 2.6 m raft or a 6 m boat: stand ≥4 m off at fov 40, and turn long objects bow-on.
- Explaining something under water (a gap, a seal): a 2D cross-section panel over a dimmed aerial reads at once; 3D underwater views through a translucent surface read as murk.
- Scale gags: shoot from inside a pit or dock at fov ~60 so the giant thing and the capybara (scaled up to ~1.8) share the frame. From the rim, the edge hides the floor.
- `metalness` ≥0.5 without an `envMap` renders black (the ball joint): keep it ≤0.2 on sets without a PMREM.
- A camera near a set's cranes or towers: check stills for a giant slab across the frame (crane booms at ~50 m).
- Contact sheets for review: render stills, then ffmpeg `xstack` 4×2 at 360×640.
- Film grain makes x264 explode (friction hit 239 MB at CRF 17). `render.mjs` now caps at 8 Mbps (CRF 18), ~60 MB a minute. GitHub rejects files over 100 MB.

## Environment gotchas
- Waiting on a render: `pgrep -f 'make.sh episodes/x'` inside `bash -c "…"` matches its own command line and waits forever. Wait on a PID (`while kill -0 $PID`) or on the output file instead.
- Use the global Playwright. A local `node_modules/playwright` breaks rendering (version mismatch). Don't `npm install` packages; use `npm pack` and copy files.
- Network: allowlisted hosts only (tiktok.com + CDNs, huggingface.co + CDNs; package registries are open). Search summaries for everything else.
- ElevenLabs connector: every generation spends credits. Never retry blindly.
- Chatterbox: venv in the session scratchpad (lost between sessions). Rebuild: torch CPU + `chatterbox-tts` + `setuptools<80`, env `HF_HUB_DISABLE_XET=1`. About 4–12 s of CPU per second of audio.

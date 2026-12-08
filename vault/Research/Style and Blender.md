# Style and Blender
2026-12-08. Question: would Blender give better videos? Builds on [[Blueprint summary]] and [[House style]]. Data: [[Data]]. **M** = measured here, **I** = inference.

## What the top channels look like (M: frame sheets of 13 top-`x` videos, 1 frame per 3 s)
| Account (hits viewed) | Render look | Light and post | People, sims, camera | Text |
|---|---|---|---|---|
| meanwhileanimations (54.2M, 25.1M, 3.0M) | Stylised mid-poly 3D, cinematic | Warm/cool neon, bloom, haze, DOF bokeh, glossy floors | Wooden-mannequin people, huge crowds, confetti, candles; slow dolly | Serif italic line; WORLD POPULATION counter; black share card |
| what_if_space (7.0M, 5.9M) | Semi-real 3D; paper video turns into glow-line infographic | Night, emissive screens, bloom | Realistic people, first-person hands, phone UI; one long pull-out | Condensed sans digits or serif |
| simplysimulated (25.0M, 2.2M) | Plain low-poly, flat colours | Sun shadows, soft AO, fog, DOF on close-ups, muted | Faceless mannequins, box cars; white-flash vanish, red balloon | Serif title, pink keyword, "+1 HOUR" |
| zackdfilms92 (1.4M, 0.87M) | Realistic 3D, fur | Soft GI, DOF, wide-angle close-ups | Realistic humans and animals | Bold white word-by-word captions |
| lizard_animations (2.2M, 1.5M) | Low-poly town + VFX | Bright sun, fog, bloom, glass bubbles | Gnome mascot in foreground; crater, collapse and debris sims; one locked shot | Serif counter with thin rule; black card |
| whatif.animation (20.5M, 8.7M) | Flat 2D anime on painted backdrops, 16:9 | None | Flag + character per country | Caption box |
- Cuts per minute (M, ffmpeg scene > 0.3): meanwhile 12.7, simplysimulated 23.7, lizard oxygen 1.8, paper fold 1.9 (one continuous shot).
- **Same topic, different polish (M):** "all women vanish". Meanwhile's cinematic version got 54.2M (9 Oct). Simplysimulated's plain low-poly version, two days later, got 25.0M (x 370). Likes per view were 13% vs 12%. **I:** topic and format make the hit; polish maybe doubles the ceiling.
- None of the six uses toon outlines. Two of the three biggest use simple mannequin people, not realistic humans.

## What drives the look (I, ranked by how often it shows on the hits)
1. **Light mood per set:** a warm key, cool fill, coloured practicals (screens, candles, alarms, windows) and fog/haze for depth.
2. **Contact shading:** soft sun shadows plus ambient occlusion, so objects sit in the world.
3. **Bloom on emissives:** screens, windows, fire, sun.
4. **Depth of field on close-ups:** reads "cinematic" at once.
5. **Calm camera:** slow continuous dolly/push, or one locked wide shot where the event plays out inside it.
6. **Scale and debris:** instanced crowds, papers, confetti, rubble, particles. Fluid sims are rare.

## Blender test results (M: this 4-core CPU box, 1080×1920, 384 objects ≈70K tris, sun + sky, one subdivided Suzanne; mean of frames 2–3)
| Renderer | s/frame | 1,950 frames |
|---|---|---|
| Blender 4.0.2 apt Workbench (shadow, cavity, outline, 8× AA) | 2.2 | 72 min |
| Blender 4.0.2 EEVEE legacy, 16 smp, GTAO + bloom (Mesa llvmpipe, surfaceless EGL) | 8.7 | 4.7 h |
| Blender 4.0.2 Cycles CPU 16 / 32 spp, **no denoise** (Ubuntu build has no OIDN) | 15.1 / 26.8 | 8.2 / 14.5 h |
| bpy 5.3.1 from PyPI, Cycles 16 / 32 spp + OIDN (OIDN alone ≈ 10 s/frame) | 23.2 / 36.4 | 12.6 / 19.7 h |
| bpy 5.3.1 EEVEE Next 16 smp / Workbench | 21 / 3–4 | 11.4 h / ~1.8 h |
| **three.js, our current settings** (Chromium SwiftShader) | 0.30 | 10 min |
| three.js + GTAO + bloom + DOF, full res | 2.6 | 86 min |
| three.js + half-res GTAO + bloom + DOF / without DOF | 1.5 / 0.96 | 50 / 31 min |
- Per-effect cost in three.js: GTAO 1.4 s at full res or 0.4 s at half (looks the same), DOF 0.45 s, bloom + composer ≈0.5 s, OutlinePass +0.37 s, VSM soft shadows +0.6 s. Four parallel pages give no speed-up, because SwiftShader already uses all 4 cores.
- **Blender → GLB → three.js works:** 382 meshes, 6.5 MB, loads in 0.1 s, renders at 0.37 s/frame. A Cycles AO bake into vertex colours took 4.4 s for 32K vertices; it came out too dark and needs remapping. The exporter needs `python3-numpy`. EEVEE and Workbench need `libegl1 libegl-mesa0`.
- Installed: apt `blender` (423 MB, kept), Mesa EGL, numpy. The PyPI `bpy` venv (1 GB) was deleted.

## Recommendation
- **Don't move rendering to Blender (M + I).** Every Blender path that looks better than our engine costs 5–20 h per video here. Workbench is fast but looks worse than our three.js, and topic beats polish anyway.
- **Adopt now in three.js** (budget about 30–45 min a render):
  1. A light recipe per set: warm key, cool hemisphere, emissive practicals, fog colour matched (free).
  2. Half-res GTAO on every shot. For static sets, bake AO into vertex colours at build time instead, which is free per frame.
  3. `UnrealBloomPass` with a high threshold, so only emissives glow.
  4. `BokehPass` only on close-ups, through a per-shot toggle (`shot.post = {ao, bloom, dof}`).
  5. Slow continuous moves and one locked wide "simulation" shot per act, plus instanced crowds and debris.
- **Use Blender for:** modelling hero assets (capybara, vehicles, buildings, rigs) exported to GLB, and baking AO/light into vertex colours or textures. Rare 2–4 s Cycles hero inserts are possible: 90 frames × 23 s ≈ 35 min, using PyPI `bpy` for OIDN.
- **Skip:** Cycles or EEVEE for whole videos, realistic humans (one Zack D. freelancer alone made 100+ of that channel's shorts; an unverified summary claims ~30 animators), toon outlines, fluid sims, AI-realistic footage.

## Sources
- Zack D. Films: freelancer portfolio (supersets.chrisreillyportfolio.com/zackdfilms.php) lists Blender as the main tool, plus Cascadeur, BlenderKit, After Effects, EmberGen and Flamenco. A job post says "Blender preferred". Search summaries only.
- Kurzgesagt: Illustrator + After Effects, 2D vector (Adobe article and Gigazine, via search). kurzgesagt.org is blocked here.
- Meanwhile, simplysimulated, lizard, what_if_space and Low Poly Shorts: no published tool info found (Low Poly Shorts only has an IMDb listing).
- Style vs retention: no controlled study found. Vendor claims (e.g. "3D +80% engagement") are unsourced. A Univ. Twente MSc thesis (2025, TikTok ads, eye-tracking) found native-looking visuals held viewers longer than high-production ones (abstract via search).
- three.js docs: GTAOPass is better than SSAOPass but costs more. pmndrs `postprocessing` + N8AO are reported faster (forum anecdote, untested here).
- glTF has no lightmap slot: bake into base colour, AO or vertex colours, or assign `lightMap` in code (discourse.threejs.org).

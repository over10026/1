# What If Shorts — Home

> Read this first. Update **Now**, **Next** and **Blockers** at the end of every work session (keep it short).
> Last updated: 2026-12-08.

## Objective
Grow a TikTok channel of animated "What if…?" science shorts: low-poly 3D sets, flat 2D cartoon people, a recurring capybara mascot, AI narration. Cadence: start at 1 a day, go to 2 a day once quality holds.

## Now
- **Topical batch:** [[05 Geminids asteroid]] (v1.1, **post by 12 Dec**) and [[06 Blind 60 seconds]] (v1) rendered and delivered, captions in each `caption.txt`. Ep 01 posted (~400 views, 16 likes in ~1 h); 02–04 delivered.
- **Daily trends scan** runs as a scheduled task (06:43 UTC, first run 9 Dec) → `vault/Trends/`. See [[Trends]].
- **Blender verdict:** don't render in Blender (5–20 h a video here); upgrade three.js post-FX instead. See [[Style and Blender]].
- Engine additions: `space.js`, `places.js`, toon mask/scrub/shades, `EP.post` desaturation. See [[Pipeline]].

## Next
1. Post Geminids by 12 Dec; log views / likes / avg watch % in each episode note.
2. Prototype post-FX (half-res GTAO, bloom on emissives, per-shot DOF) as an EffectComposer toggle in `core3d.js`; A/B on stills before adopting (render ~30–45 min).
3. #21 Santa physics (post by ~20 Dec), then #22 1M satellites, #10 wet-bulb, #6 neutron-star sugar cube, #1 doctors, #18 Carrington, #8 seawater.
4. Read each day's `Trends/` file; promote strong ideas into [[Backlog]].
5. The user picks a handle and avatar ([[Brand]]).

## Blockers
- Never push `vault/Research/data/` (git-ignored at the user's request). mp4s must stay under 100 MB.
- ElevenLabs: optional, spends credits (see [[Voice]]).
- Blender 4.0.2 (apt) is installed in this container only; a new container needs `apt-get install blender libegl1 libegl-mesa0 python3-numpy`.

## Map
[[Decisions]] · [[Blueprint summary]] · [[Data]] · [[Backlog]] · [[House style]] · [[Pipeline]] · [[Voice]] · [[Playbook]] · [[Brand]]
Full research doc (Claude Docs): https://claude.ai/artifact/FzXSDaCBU6csUVruSmeb9W

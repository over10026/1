# 01 · What if Earth lost gravity for 7 seconds?
Status: **posted 2026-12-08**. First stats (user, ~1 h after posting): ~400 views, 16 likes (≈4% like rate). Folder: `whatif-shorts/episodes/gravity-7-seconds/`. Voice: Kokoro `bm_fable` (see [[Voice]]).
User feedback: voice flow choppy, SFX weak, visuals "okay but can be better" → fixed in the [[03 Friction 5 seconds]] / [[04 Mariana Trench]] round (see [[Decisions]]).

## Angle
Myth flip. Everyone thinks we'd float away. In reality nothing seems to happen for 7 s, because the rock under you was compressed by the weight above it. With gravity gone, that squeeze pushes the ground (and you, the air and the sea) up at exactly 9.8 m/s², which is Einstein's equivalence principle. The disaster comes after: when gravity returns, the planet's surface is still moving outward at ~247 km/h. It overshoots, and Earth rings like a bell.

## Physics (check before publishing)
- v = 9.8 × 7 = 68.6 m/s ≈ 247 km/h. Rise = ½ × 9.8 × 49 ≈ 240 m. Exact arithmetic.
- In a uniform field the stress gradient balances ρg. Remove g and every supported element accelerates at g, so strain is unchanged (equivalence principle). Robust.
- Earth's radial "breathing" mode 0S0 has a period of about 20.5 min. After the 2004 Sumatra quake the whole planet rang for weeks, by about 1 cm (UCSC news 2005; NBC/Science 2005). "Months" is not verified, so the script says "weeks".
- Swell amplitude ≈ v/ω = 68.6 × 1227/2π ≈ 13 km. This is **our estimate**, labelled as such.
- Peak surface strain ≈ 13/6371 ≈ 0.2%, versus about 0.01–0.02% for rock to fail in tension, so the crust is stretched about 10× past breaking. Order of magnitude.
- Felt weight change at peak ≈ ω²A ≈ 0.35 m/s² (±3.6%).
- Orbits barely change. The ISS drifts about 200 m; the Moon about 7 cm.

## Beats (~70 s)
1. 0–3 s, cold open. Myth: people, cars and the capybara float over the town. Title on screen. "Everyone thinks we'd float away. We wouldn't."
2. 3–35 s, the counter "GRAVITY RETURNS IN 7.00" in slow motion. Nothing changes: a trampoline kid lands on time and coffee pours. Cutaway: the rock under the town as a compressed spring. Readouts: GROUND SPEED ↑ 0 → 247 km/h, HEIGHT +0 → 240 m.
3. 35–60 s. Gravity returns with a bell strike. The planet is still flying outward. Globe: radius +13 km, back again every 20 min, crust cracks, quakes everywhere.
4. 60–70 s. End card: "What should we switch off next: friction or the Sun? Comment."

## Build (v1)
- Files: `script.json` (beats + sources), `shots.js` (21 shots), `timings.json` + `voiceover.wav` (Kokoro bm_fable, 66.7 s incl. 2.6 s end pad).
- Sets: town square (myth float, kid on trampoline, café pour, cracks), crust cutaway (springs stretch, dashed "where the ground was"), globe (swell, sound rings, cracks, quake rings, Sumatra rings).
- HUD: title 0–3.6 s; MYTH / REALITY chips; "GRAVITY RETURNS IN" counter from "Gravity off"; GROUND SPEED / GROUND RISEN readouts from "pushes"; flash + bell on "comes back"; stretch meter (10×); chips EVERY 20 MIN, 2004 · SUMATRA, RANG FOR WEEKS, ≈ 1 CM; end card at the outro.
- Rebuild: `./make.sh episodes/gravity-7-seconds --keep` (visual changes only) · stills: `node tools/render.mjs episodes/gravity-7-seconds --stills 3.6,14.6,44.4`.

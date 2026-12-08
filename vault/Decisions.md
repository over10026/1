# Decisions
Newest first. One line each. The reason goes after the dash.

- 2026-12-08 · Geminids asteroid (#20) made first, blind 60 s (#4) second: Geminids has a hard date (peak night of 13 Dec, post by 12 Dec).
- 2026-12-08 · No Blender rendering: every Blender path that beats our look costs 5–20 h a video on this CPU box. Improve three.js instead (light recipes, half-res GTAO, bloom on emissives, DOF on close-ups); Blender only for GLB assets and AO bakes. See [[Style and Blender]].
- 2026-12-08 · Daily trends scan as a scheduled task (06:43 UTC, fresh session, phone push) writes `vault/Trends/YYYY-MM-DD.md`; good ideas get promoted into [[Backlog]] by hand. See [[Trends]].
- 2026-12-08 · Kokoro mispronounces names: respell in `say` only ("Phaethon" → "Fayathon"); on-screen text keeps the real spelling.
- 2026-12-08 · Sped-up or slowed counters are labelled on screen ("SHOWN 1.7× FASTER") so the real duration stays honest.
- 2026-12-08 · Topical ideas are fine (user asked for current-news hooks) but not attack scenarios on real countries in active wars: real victims, likely TikTok restriction, off-brand fear. Use the science angle instead (e.g. nuke in space, oil tankers stop).
- 2026-12-08 · Ep 01 posted: ~400 views, 16 likes in ~1 h. User feedback: voice flow, SFX and visuals need work → this round fixes all three and makes 2 episodes to compare (friction = myth-flip countdown like ep 01; trench = descent with a depth counter).
- 2026-12-08 · Voice flow: trim silence per beat and join with 0.3 s gaps (was ~1 s), Kokoro sentence pause 0.2 s, clause 0.07 s. Bigger pauses only where a beat sets `pause`.
- 2026-12-08 · Audio rebuilt: stereo panned SFX with room reverb, voice EQ/de-ess/compression, procedural music that follows the story (levels 0–3, drops to silence before reveals), all ducked under the voice.
- 2026-12-08 · Look: punch-in on every cut and light film grain for all episodes. 2D close-ups (hands, knots, screws, fingertips) go on white cards.
- 2026-12-08 · Friction ep: the counter hides during close-up vignettes; the car shows its own 5 s (SPEED 50 km/h, DISTANCE 0 → 69 m) so numbers never contradict. "Every fault slips at once" is labelled our extrapolation in the caption.
- 2026-12-08 · Trench ep: no depth gates/rings (clutter); widths in the Everest cutaway are labelled not to scale.
- 2026-12-08 · Episode 02 is "all the ice melted tonight" (Backlog #14): one night on one clock (midnight → sunrise) with a SEA LEVEL counter. It uses source numbers (0.32 + 7.42 + 58 ≈ 66 m), not USGS's rounder 70 m, so the counter matches the chips.
- 2026-12-08 · Town water stops just over the roofs (the real +66 m would hide the set). Labelled NOT TO SCALE; the counter carries the real number.
- 2026-12-08 · Globe shots under the HUD use a smaller, lower globe (top edge below y 800). Place labels sit off the patch they point at.
- 2026-12-08 · Voice locked: Kokoro `bm_fable` (en-gb, speed 1.05) for all episodes. The user compared it with Chatterbox (default voice and Fable clone) and preferred Fable. It is also free, fast and Apache-2.0.
- 2026-12-08 · Gravity counter runs in slow motion (shown ~4× slower, labelled on screen). It hits 0.00 on the word "247" so the readout matches the narration, then holds until "gravity comes back".
- 2026-12-08 · Planet swell and the crust are drawn exaggerated, labelled "NOT TO SCALE". Real numbers come from the readouts and chips only.
- 2026-12-08 · Einstein shown as the lift thought experiment (standing on Earth = pushed up in space), not a caricature of a real person.
- 2026-12-07 · Project memory lives in this Obsidian vault (`/vault`) plus a `CLAUDE.md` pointer, so each session starts from state instead of re-research.
- 2026-12-07 · Voice: Kokoro `bm_fable` (British male), free and Apache-2.0, so commercial use is fine. Chatterbox (MIT) is being evaluated as a more natural option.
- 2026-12-07 · Brian/ElevenLabs voiceover dropped. The reminder for 19 Dec was deleted. ElevenLabs' free plan has no commercial licence and needs attribution, so don't use it for monetised posts.
- 2026-12-07 · First video: "What if Earth lost gravity for 7 seconds?". It's in the physics-extreme family (73% hit rate), uses a countdown format, and rides the 2026 viral hoax. The twist is the equivalence principle. Backup idea: "everyone blind for 60 s".
- 2026-12-07 · House look moves to the "simulation" style: serif title question, ticking counter, about 15–20 shots a minute, a capybara mascot, and a black end card with one specific ask. See [[House style]].
- 2026-12-07 · Length 61–75 s. Creator Rewards pays only on videos over 1 minute, and 60–90 s hit most often in our data.
- 2026-12-07 · Reference style (@woqiknows1 fast cuts) is not the target. That account sells tutorials, and its other posts get 1.4–6.5K views.
- 2026-12 (earlier) · Engine: three.js low-poly sets + 2D canvas characters, rendered headless (Playwright), cuts keyed to spoken words.

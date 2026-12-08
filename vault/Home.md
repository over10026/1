# What If Shorts — Home

> Read this first. Update **Now**, **Next** and **Blockers** at the end of every work session (keep it short).
> Last updated: 2026-12-08.

## Objective
Grow a TikTok channel of animated "What if…?" science shorts: low-poly 3D sets, flat 2D cartoon people, a recurring capybara mascot, AI narration. Cadence: start at 1 a day, go to 2 a day once quality holds.

## Now
- **Episode 01: [[01 Gravity 7 seconds]].** First full render with Kokoro `bm_fable` (`out/gravity-7-seconds.mp4`), sent to the user for review.
- **Engine upgrade done:** `engine3d/hud.js` (title, counter, readouts, chips, end card, flash), `sets.js` (globe / town square / crust cutaway), `geo.js` (continents), capybara in `kit.js`, `camPath`, one-line subtitles, `bell` SFX. See [[Pipeline]] and [[House style]].
- **Voice: locked to Kokoro `bm_fable`** (the user preferred it over Chatterbox). See [[Voice]].

## Next
1. Get the user's feedback on episode 01 (visuals, pacing).
2. The draft caption is in `episodes/gravity-7-seconds/caption.txt`. Post it once the user approves the video.
3. Episode template (`episodes/_template/`) for faster episodes. Next episode from [[Backlog]].
4. The user picks a handle and avatar ([[Brand]]).
5. Re-cut [[00 Amazon no rain]] with the new HUD (lower priority).

## Blockers
- `git commit`/`push` was blocked by the auto-mode permission check (2026-12-07). Asked the user for approval. Still awaiting approval. Uncommitted: engine changes (hud/sets/geo/kit/core3d/toon), the gravity episode, `voice.py`/`mix.py`, fonts, voice samples, this vault and `CLAUDE.md`.
- ElevenLabs: optional. If the user buys a plan, recommend Creator for 2 a day, or Starter at $1 as a trial (see [[Voice]]).

## Map
[[Decisions]] · [[Blueprint summary]] · [[Data]] · [[Backlog]] · [[House style]] · [[Pipeline]] · [[Voice]] · [[Playbook]] · [[Brand]]
Full research doc (Claude Docs): https://claude.ai/artifact/FzXSDaCBU6csUVruSmeb9W

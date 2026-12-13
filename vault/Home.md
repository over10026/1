# What If Shorts — Home

> Read this first. Update **Now**, **Next** and **Blockers** at the end of every work session (keep it short).
> Last updated: 2026-12-13.

## Objective
Grow a TikTok-first channel (cross-posted to YouTube Shorts and Instagram/Facebook Reels) of animated "What if…?" science shorts: low-poly 3D sets with post-FX (no 2D stick people from ep 10), a recurring capybara mascot, AI narration. Cadence: start at 1 a day, go to 2 a day once quality holds.

## Now
- **Posted on TikTok @whatif.capy (8–12 Dec):** 01, 02, 03, 04, 05, 08, 09, 07, 10, 11. All stall at ~600–800 views, 3 followers ([[Our stats]]). **Not yet posted:** [[06 Blind 60 seconds]], [[12 Seawater]]. Captions in each `caption.txt`; cross-post texts in `youtube.txt` / `reels.txt`.
- **CAPY BUILDS (2026-12-13):** [[13 Yakhchal]], [[14 Halley VI]], [[15 Maeslantkering]] rendered, checked and sent (`out/yakhchal.mp4`, `halley-vi.mp4`, `storm-barrier.mp4`; captions + `youtube.txt`/`reels.txt` in each folder; added to `out/brand/YouTube upload pack.md`). Sets in `engine3d/build.js`. Eps 06 and 12 re-rendered with the follow end card. YouTube kit sent (`out/brand/`, [[Brand]]).
- **Style change (2026-12-11):** no 2D stick people; 3D sets, objects, maps, macro shots and the capybara only ([[House style]], [[Decisions]]).
- **Look upgrade live:** post-FX (half-res AO, bloom, DOF on close-ups) from ep 07 on, ~1 s/frame (~35 min a render). See [[Style and Blender]], [[Pipeline]].
- **Scheduled tasks:** daily trends scan (06:43 UTC → `vault/Trends/`, see [[Trends]]; its pushes failed with 403 until 13 Dec, now it attaches the repo first) and a weekly competitor + own-stats check (Sun 21:17 UTC → [[Our stats]], [[Benchmarks]]).

## Next
1. User posts CAPY BUILDS 13–15 (one a day) and post 06 (as FOR N SECONDS #3) and 12. Ask the user for TikTok Studio retention screenshots (avg watch time, % watched to the end) of 2–3 videos: the public numbers can't say why videos stall.
2. After ~5 days, compare the CAPY BUILDS videos with the bank in [[Our stats]]. Keep the winner's template.
3. Next builds: pick from [[Backlog]] topics that work without people (#1 doctors is parked). Candidates: #11 needle at light speed, #13 clouds vanish, #15 Atlantic conveyor, #23 super El Niño. Use `fx` on all new episodes.
4. Check that the 13 Dec trends run pushed a `Trends/` file (fixed with add_repo). Promote strong ideas into [[Backlog]].
5. Optional look work: light recipe per older set (town, road, hospital) so they match the winter set; consider a GLB hero asset from Blender.
6. Use the same handle and avatar on YouTube and Instagram as TikTok's @whatif.capy ([[Brand]]).

## Blockers
- Never push `vault/Research/data/` (git-ignored at the user's request). mp4s must stay under 100 MB.
- ElevenLabs: optional, spends credits (see [[Voice]]).
- Blender 4.0.2 (apt) is installed in this container only; a new container needs `apt-get install blender libegl1 libegl-mesa0 python3-numpy`.

## Map
[[Decisions]] · [[Blueprint summary]] · [[Data]] · [[Backlog]] · [[House style]] · [[Pipeline]] · [[Voice]] · [[Playbook]] · [[Brand]] · [[Benchmarks]] · [[YouTube growth]]
Full research doc (Claude Docs): https://claude.ai/artifact/FzXSDaCBU6csUVruSmeb9W

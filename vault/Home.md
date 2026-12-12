# What If Shorts — Home

> Read this first. Update **Now**, **Next** and **Blockers** at the end of every work session (keep it short).
> Last updated: 2026-12-12.

## Objective
Grow a TikTok-first channel (cross-posted to YouTube Shorts and Instagram/Facebook Reels) of animated "What if…?" science shorts: low-poly 3D sets with post-FX (no 2D stick people from ep 10), a recurring capybara mascot, AI narration. Cadence: start at 1 a day, go to 2 a day once quality holds.

## Now
- **Ready to post:** [[05 Geminids asteroid]] (**by 12 Dec**), [[06 Blind 60 seconds]], [[07 Santa physics]] (**by ~20 Dec**), [[08 Million satellites]] (Dec–Jan, topical), [[09 Wet-bulb 35]], [[10 Neutron star cube]], [[11 Carrington storm]], [[12 Seawater]] (all evergreen; 10–12 rendered and sent 11–12 Dec). Captions in each `caption.txt`; cross-post texts in `youtube.txt` / `reels.txt`. Ep 01 posted (~400 views, 16 likes in ~1 h); 02–04 delivered.
- **Style change (2026-12-11):** no 2D stick people; 3D sets, objects, maps, macro shots and the capybara only ([[House style]], [[Decisions]]).
- **Look upgrade live:** post-FX (half-res AO, bloom, DOF on close-ups) from ep 07 on, ~1 s/frame (~35 min a render). See [[Style and Blender]], [[Pipeline]].
- **Daily trends scan** runs as a scheduled task (06:43 UTC, first run 9 Dec) → `vault/Trends/`. See [[Trends]].

## Next
1. **Post the bank now, at least 1 a day** (11 rendered, 1 posted). Every breakout account in [[Benchmarks]] hit within ~2 weeks and ~25 posts. Geminids peaks the night of 13 Dec; Santa by ~20 Dec. Same day on TikTok + YouTube Shorts + Instagram/Facebook ([[Playbook]]). Log views / likes / avg watch % per platform in each episode note. Ask the user for the TikTok handle so we can track our own stats.
2. **Competitor study (12 Dec, [[Benchmarks]]): proposals awaiting the user's pick.** (a) Brand our "X for N seconds" episodes (01 gravity, 03 friction, 06 blind) as one series. (b) Build-chain format, [[Backlog]] #26–30. (c) Bright daylight sets and one thing on screen at a time. (d) End card with an animated follow button plus a "which next?" comment ask. (e) "You asked for it" sequels from comments.
3. Next builds: pick from [[Backlog]] topics that work without people (#1 doctors is parked). Candidates: #11 needle at light speed, #13 clouds vanish, #15 Atlantic conveyor, #23 super El Niño. Use `fx` on all new episodes.
4. The trends scheduled task has written no `Trends/` daily files to the repo yet (its fresh sessions may not push): check its runs. Promote strong ideas into [[Backlog]].
5. Optional look work: light recipe per older set (town, road, hospital) so they match the winter set; consider a GLB hero asset from Blender.
6. The user picks a handle and avatar ([[Brand]]), the same on all three platforms.

## Blockers
- Never push `vault/Research/data/` (git-ignored at the user's request). mp4s must stay under 100 MB.
- ElevenLabs: optional, spends credits (see [[Voice]]).
- Blender 4.0.2 (apt) is installed in this container only; a new container needs `apt-get install blender libegl1 libegl-mesa0 python3-numpy`.

## Map
[[Decisions]] · [[Blueprint summary]] · [[Data]] · [[Backlog]] · [[House style]] · [[Pipeline]] · [[Voice]] · [[Playbook]] · [[Brand]] · [[Benchmarks]] · [[YouTube growth]]
Full research doc (Claude Docs): https://claude.ai/artifact/FzXSDaCBU6csUVruSmeb9W

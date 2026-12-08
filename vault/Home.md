# What If Shorts — Home

> Read this first. Update **Now**, **Next** and **Blockers** at the end of every work session (keep it short).
> Last updated: 2026-12-08.

## Objective
Grow a TikTok channel of animated "What if…?" science shorts: low-poly 3D sets, flat 2D cartoon people, a recurring capybara mascot, AI narration. Cadence: start at 1 a day, go to 2 a day once quality holds.

## Now
- **A/B round** (user asked for 2 more to compare after ep 01 feedback): [[03 Friction 5 seconds]] and [[04 Mariana Trench]] rendered with the new voice flow, audio mix (music + stereo SFX) and look (punch-ins, grain, 2D cards). Captions in each `caption.txt`.
- **Ep 01** posted: ~400 views, 16 likes in ~1 h (≈4%). **Ep 02** [[02 Ice melts tonight]] delivered (old voice gaps and mix).
- Engine additions: `roadSet`, `faultSet`, globe fault lines, town bunting/slide, `ocean.js`, `tools/cuecheck.py`. See [[Pipeline]].

## Next
1. User compares 03 vs 04 (and posts). Log views / likes / avg watch % per episode in its note; pick the stronger format for the next batch.
2. If ep 02 isn't posted yet: rebuild it with the new voice flow + mix (`./make.sh episodes/ice-melts-tonight`, ~12 min; re-voicing shifts cues, so check stills first).
3. Topical batch from [[Backlog]]: #20 Geminids asteroid (post by 12 Dec), #21 Santa physics (by 20 Dec), #22 1M satellites. Then #4 blind 60 s / #10 wet-bulb.
4. The user picks a handle and avatar ([[Brand]]).

## Blockers
- Commit/push needs the user's explicit OK each time (auto-mode blocked it). Never push `vault/Research/data/` (git-ignored at the user's request).
- ElevenLabs: optional. If the user buys a plan, recommend Creator for 2 a day, or Starter at $1 as a trial (see [[Voice]]).

## Map
[[Decisions]] · [[Blueprint summary]] · [[Data]] · [[Backlog]] · [[House style]] · [[Pipeline]] · [[Voice]] · [[Playbook]] · [[Brand]]
Full research doc (Claude Docs): https://claude.ai/artifact/FzXSDaCBU6csUVruSmeb9W

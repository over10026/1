# House style
Every episode looks the same at first glance. Changes are logged in [[Decisions]].

## Look
- Low-poly 3D sets (three.js, flat shading, soft lighting, post-FX). **No 2D stick people from ep 10 on** (the user's call): tell the story with sets, objects, maps, macro shots and the capybara. `toon.js` stays for old episodes only.
- **Mascot:** a low-poly capybara who sits calmly through every disaster. He appears in every episode, and his reaction is a beat.
- **CAPY BUILDS look (eps 13+):** bright daylight sets, the capybara in a yellow hard hat as "you". One chip per step: red `BUT: …` for each problem, yellow `SO: …` for each fix (size 44, y 300), one number on screen at a time, karaoke captions. A rubber `stamp()` names the real place on "You've built…", then the follow end card "What should Capy build next?".
- **Camera:** one hero set per act, long takes of 4–8 s in the middle, quick cuts only in the first 5 s and at time jumps. Target 15–20 shots a minute.

## On-screen text (1080×1920, keep clear of the TikTok UI: top ~150 px, bottom ~380 px, right ~140 px)
1. **Title question.** DM Serif Display, about 90 px, white, upper-middle (y ≈ 330–520). Key word in italic and yellow `#FFD34D`. Visible for the first 3–5 s.
2. **Counter.** A small-caps Inter label (e.g. "GRAVITY RETURNS IN") over big serif digits in fixed-width cells, counting in hundredths. Below the title area.
3. **Time chip.** A white pill with dark Inter 800 text ("+10 MIN") that pops on each jump.
4. **Subtitles.** One short line at a time (≤ 32 characters), Inter 600 at about 50 px, white with a soft shadow, at y ≈ 1335.
5. **End card.** Black. The question in serif, then one ask in Inter 800 uppercase yellow: a two-option comment, share with a named person, or Part 2.

## Sound
- Own audio only. Narration plus a soft instrumental bed at about 20–30% of the voice level, made in `mix.py`.
- Motifs: a clock tick under counters, and a deep bell when something big flips.
- Master at −14 LUFS, peak ≤ −1.5 dBFS.

## Script
- 61–75 s. Hook formulas: clock, absurd number, you-POV, group loss, myth flip. Build: hook → rules and clock → 5–7 escalation steps → peak → end card.
- One fact per step, sourced. A sources line goes in the caption.

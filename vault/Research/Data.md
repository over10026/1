# Data
- `data/tiktok-videos-2026-12-07.json`: 830 videos from 12 accounts (yt-dlp public metadata). Fields: `h` handle, `id`, `v` views, `l` likes, `c` comments, `s` shares, `sv` saves, `d` duration (s), `ts` unix time, `t` title, `x` views ÷ account median.
- **Hit** = `x ≥ 5`, **flop** = `x ≤ 0.5`. The what-if subset (lizard_animations, what_if_space, simplysimulated, whatif.withgeorge, whatif.animation, meanwhileanimations, whatifshow, earthimpacts) is 430 videos with a 20.2% hit rate.
- **Tooling notes:**
  - `yt-dlp --flat-playlist -J --playlist-end N https://www.tiktok.com/@handle` works.
  - The `tiktok:tag` extractor is broken.
  - TikTok subtitle downloads are blocked by the proxy, so use frame sheets (`ffmpeg -vf fps=1/5,scale=180:-1,tile=7x2`).
  - The network reaches only tiktok.com plus its CDNs. Other sites need search summaries.
  - 2026-12-12: video downloads work again (`yt-dlp -o ... https://www.tiktok.com/@h/video/ID`). Profile stats (followers, likes, created): curl the profile page with a desktop User-Agent and read `webapp.user-detail` in `__UNIVERSAL_DATA_FOR_REHYDRATION__`. `/discover/` pages are client-rendered (no data). Web search finds TikTok accounts poorly; guess handles and check them.
  - Transcripts: `faster-whisper` (pip, `small.en`, int8). This PyAV build breaks file input, so pipe audio through `ffmpeg -f s16le` into a numpy array. Scripts: `whatif-shorts/tools/transcribe.py <video_dir> <out_dir>` and `tools/tiktok_profile.py <handles…>`.

| Account | Style | Median views | Max | Length | Posts/wk |
|---|---|---|---|---|---|
| meanwhileanimations | 3D sim, countdown | 1.3M | 54.2M | 120 s | ~3 |
| whatif.animation | 2D anime flags | 2.1M | 20.5M | 36 s | — |
| what_if_space | 3D sim, POV | 373K | 7.0M | 70 s | 10.5 |
| zackdfilms92 | realistic 3D narrated | 189K | 1.4M | 34 s | 34.7 |
| whatif.withgeorge | cat mascot | 131K | 1.4M | 72 s | 5.2 |
| simplysimulated | 3D sim, counters | 68K | 25M | 80 s | 9.8 |
| lizard_animations | 3D sim, gnome | 6.9K | 2.2M | 68 s | 8.1 |
| earthimpacts | AI realistic | 30K | 5.7M | 32 s | 2.7 |

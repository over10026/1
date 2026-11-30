# Football Pick System — rules for Claude Code sessions

Commands: `./fp research|picks|lineups|results <YYYY-MM-DD>`, `./fp report`. See README.md.

## Hard rules
- Picks come ONLY from this system's own calculations on raw API-Football data. Never read, search for or use
  tipster sites, AI prediction sites, "best bets", previews with predictions, or anyone else's picks.
- No made-up stats. If data is missing, say so; lower confidence or skip. Never invent odds — prices come from
  API-Football or the user.
- `API_FOOTBALL_KEY` lives only in `.env` (git-ignored). Never print, hard-code or commit it.
- Respect the API budget: rely on the cache; do not add `refresh=True` calls casually.
- Paper-trade: the first 30 days of picks are paper (handled automatically).

## Late team news (web search)
When running `research` or `lineups`, search for late team news only on: official club sites, manager press
conferences, BBC Sport, Sky Sports, reputable local club reporters. For each relevant claim record it with
`./fp news add ... --url <source> --published <date> --tag CONFIRMED|RUMOUR`. Unconfirmed = RUMOUR.
Add a reputable local/club domain to `data/allowed_domains.txt` before recording from it. Then re-run
`research` so the news is applied.

## Obsidian
Vault path is `OBSIDIAN_VAULT` in `.env`. Before researching a match, read the user's notes in Teams/,
Players/, Referees/ (the match note's "Prior notes from vault" section collects them). Only write inside the
auto markers or via the tool; never overwrite user text.

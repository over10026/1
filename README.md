# Football Pick System

Research and pick system for football betting markets, built from **our own calculations on raw
API-Football per-match data**. It never uses tipster sites, AI-prediction sites or anyone else's picks.
Starts with the English Championship; other leagues are one entry in `footpicks/config.py` (`LEAGUES`,
`ZONES`) and are selected with `--league` (League One, League Two, Scottish Premiership, Premier League,
Champions League are already defined).

## Setup

```bash
pip install -r requirements.txt
cp .env.example .env        # then edit: API_FOOTBALL_KEY, OBSIDIAN_VAULT
./fp test                   # checks key, quota, vault and the league's data coverage
./fp sync                   # pulls this + last season into data/footpicks.sqlite (≈30–60 calls once, then cached)
```

`.env` and `data/` are git-ignored. The key is only read from `.env`.

## Daily workflow

| Command | What it does |
|---|---|
| `./fp research 2026-12-05` | Syncs data, pulls injuries + odds per fixture, runs the full checklist, writes Team/Player/Referee/Match notes |
| `./fp picks 2026-12-05` | Compares our probabilities with bet365/Paddy Power prices → PICK or **NO BET**; lists markets that need a price |
| `./fp lineups 2026-12-05` | ~1h before KO: re-pulls lineups/injuries/odds, cancels picks for players not starting or whose edge has gone |
| `./fp results 2026-12-05` | Settles picks, records closing odds, appends match logs (incl. model-expected vs actual) to notes |
| `./fp report` | P/L, ROI, hit rate, average CLV and average edge by market, paper vs real |

Helpers: `fixtures <date>`, `players <fixture>`, `bookmakers <fixture>` (shows whether bet365/Paddy Power
and player-prop markets exist in API-Football for that game), `odds add|show`, `news add|list`.

### Manual odds (bet365 / Paddy Power)

API-Football covers bet365 for some leagues/markets but not Paddy Power, and its player-prop coverage is
not guaranteed — `./fp bookmakers <fixture>` tells you what is there. `picks` prints the exact command and
the minimum price needed for each strong candidate:

```bash
./fp odds add 1234567 PLAYER_FOULS_DRAWN OVER 1.5 2.40 --player 19185 --bookmaker bet365
./fp odds add 1234567 TOTAL_GOALS UNDER 2.5 1.85 --bookmaker paddypower
./fp odds add 1234567 PLAYER_FOULS_DRAWN OVER 1.5 2.10 --player 19185 --closing   # closing price for CLV
```

### Late team news

Only from official club sites, press conferences, BBC Sport, Sky Sports and reputable local reporters.
Add local/club domains to `data/allowed_domains.txt` (one per line). Tipster/prediction URLs are rejected.

```bash
./fp news add --fixture 1234567 --team 63 --player 19185 --player-name "J. Smith" \
   --effect OUT --tag CONFIRMED --claim "Ruled out by manager (hamstring)" \
   --url https://www.bbc.co.uk/sport/football/... --published 2026-12-04
```

`RUMOUR` items get half weight (e.g. a rumoured OUT halves start probability).

## How probabilities are made

**Player props** (fouls committed, fouls drawn, shots on target; over 0.5/1.5/2.5):

```
rate/90 = 0.7 × season rate (shrunk toward position average with 900 pseudo-minutes)
        + 0.3 × last-6-appearance rate
λ       = rate/90 × expected minutes if starting / 90 × opponent factor × referee factor × direct-opponent factor
P(over) = Poisson tail
```

- Opponent factor: opponent's fouls committed (for fouls drawn), fouls drawn (for fouls committed), or
  SOT conceded (for SOT) vs league average, shrunk toward 1 (8 pseudo-games), capped 0.7–1.4.
- Referee factor (fouls only): referee's fouls/game this + last season vs league, shrunk (10 pseudo-games), 0.8–1.25.
- Direct opponent: wide player vs the mirrored opposing full-back from lineup grids, 50% weight, 0.85–1.2.
  This is a heuristic — check it against real lineups.
- Players under **450 minutes** this season, goalkeepers, and players unlikely to start (<50% of recent
  starts, injured, or OUT in news) are not modelled.

**Match markets** (1X2, over/under 1.5/2.5/3.5, BTTS): Poisson goals model on attack/defence ratings vs league
averages (shrunk with 6 pseudo-games; xG blended in when the API provides it). Confidence is capped at medium.

**Pick rules**: edge = our probability − 1/odds. Pick only if edge ≥ 5% (10% for low confidence);
edges > 25% are flagged as probable data errors and never bet. One line per player-market. Pre-lineup prop picks
need ≥80% start likelihood and are re-checked by `lineups`. Stakes: 1 unit, 2 units only for high confidence
with ≥10% edge; stakes never depend on previous results. All picks are **paper** for the first 30 days after the
first pick.

Each pick stores market, odds, our probability, implied probability, edge, confidence, stake and the
reasoning list with sources.

## Obsidian vault

```
Teams/<Team>.md      Players/<Player>.md      Referees/<Referee>.md
Matches/YYYY-MM-DD <Home> v <Away>.md        Picks/Picks Log.md
```

Auto content sits between `<!-- footpicks:auto -->` markers and is rewritten each run. **Anything you write
outside the markers is kept**, and is read back into the "Prior notes from vault" section of each match note
before new research. Match logs are append-only.

## API budget (free plan: 100 calls/day, 10/minute)

- Every response is cached in SQLite. Finished-match data is cached forever; volatile data has a TTL
  (season fixture list 3h, odds 1h, injuries 2h, lineups 10 min when forced by `lineups`).
- Full match details are fetched 20 fixtures per call (`fixtures?ids=`), so a full season ≈ 28 calls.
- Requests are spaced 6.5 s apart and a daily counter stops at the limit (cached data keeps working).
- Typical match day (12 fixtures): `research` ≈ 26 calls, `lineups` ≈ 25, `results` ≈ 1.

## Known limitations

- Rest days only see matches in leagues we have pulled (cup games are missing).
- No home/away split in player prop rates; team splits are shown in notes only.
- Bookmaker settlement rules for player props vary (e.g. void if the player doesn't start). `results` voids
  props only when the player did not play at all.
- CLV is only meaningful if odds are captured close to kick-off (`lineups` does this for API odds; use
  `odds add --closing` for manual prices).

## Tests

`python -m pytest -q` runs the full pipeline against a synthetic API-Football server (`tests/fake_api.py`,
same JSON shapes, fake numbers).

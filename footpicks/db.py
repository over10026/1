"""SQLite storage. All raw per-match data lives here; every average is computed from it."""
from __future__ import annotations

import sqlite3
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS api_cache (
    key TEXT PRIMARY KEY, endpoint TEXT, params TEXT, fetched_at TEXT,
    expires_at TEXT, response TEXT
);
CREATE TABLE IF NOT EXISTS api_usage (day TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0,
    remaining INTEGER);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE IF NOT EXISTS teams (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE IF NOT EXISTS fixtures (
    id INTEGER PRIMARY KEY, league_key TEXT, league_id INTEGER, season INTEGER,
    date_utc TEXT, ts INTEGER, round TEXT, status TEXT,
    home_id INTEGER, away_id INTEGER, home_goals INTEGER, away_goals INTEGER,
    referee_raw TEXT, referee TEXT, venue TEXT, details_loaded INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_fix_date ON fixtures(date_utc);
CREATE INDEX IF NOT EXISTS ix_fix_ref ON fixtures(referee);
CREATE TABLE IF NOT EXISTS lineups (
    fixture_id INTEGER, team_id INTEGER, formation TEXT, coach_id INTEGER, coach_name TEXT,
    PRIMARY KEY (fixture_id, team_id)
);
CREATE TABLE IF NOT EXISTS lineup_players (
    fixture_id INTEGER, team_id INTEGER, player_id INTEGER, starter INTEGER, pos TEXT, grid TEXT,
    PRIMARY KEY (fixture_id, player_id)
);
CREATE TABLE IF NOT EXISTS player_match (
    fixture_id INTEGER, team_id INTEGER, player_id INTEGER, minutes INTEGER, position TEXT,
    substitute INTEGER, shots INTEGER, sot INTEGER, fouls_committed INTEGER,
    fouls_drawn INTEGER, yellow INTEGER, red INTEGER,
    PRIMARY KEY (fixture_id, player_id)
);
CREATE INDEX IF NOT EXISTS ix_pm_player ON player_match(player_id);
CREATE TABLE IF NOT EXISTS team_match (
    fixture_id INTEGER, team_id INTEGER, fouls INTEGER, shots INTEGER, sot INTEGER,
    yellow INTEGER, red INTEGER, corners INTEGER, xg REAL,
    PRIMARY KEY (fixture_id, team_id)
);
CREATE TABLE IF NOT EXISTS injuries (
    fixture_id INTEGER, team_id INTEGER, player_id INTEGER, player_name TEXT,
    type TEXT, reason TEXT, fetched_at TEXT,
    PRIMARY KEY (fixture_id, player_id)
);
CREATE TABLE IF NOT EXISTS odds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fixture_id INTEGER, bookmaker TEXT, market TEXT, selection TEXT, line REAL,
    player_id INTEGER, price REAL, source TEXT, kind TEXT, captured_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_odds_fix ON odds(fixture_id);
CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fixture_id INTEGER, team_id INTEGER, player_id INTEGER, player_name TEXT,
    effect TEXT, claim TEXT, url TEXT NOT NULL, domain TEXT, published TEXT NOT NULL,
    tag TEXT NOT NULL, recorded_at TEXT
);
CREATE TABLE IF NOT EXISTS candidates (
    fixture_id INTEGER, market TEXT, selection TEXT, line REAL, player_id INTEGER,
    our_prob REAL, confidence TEXT, details TEXT, computed_at TEXT,
    PRIMARY KEY (fixture_id, market, selection, line, player_id)
);
CREATE TABLE IF NOT EXISTS picks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fixture_id INTEGER, created_at TEXT, market TEXT, selection TEXT, line REAL,
    player_id INTEGER, bookmaker TEXT, odds_taken REAL, our_prob REAL, implied_prob REAL,
    edge REAL, confidence TEXT, stake_units REAL, paper INTEGER, status TEXT,
    closing_odds REAL, profit REAL, reasoning TEXT, note TEXT
);
"""


def connect(path: Path | str) -> sqlite3.Connection:
    if str(path) != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(str(path))
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    con.executescript(SCHEMA)
    return con


def meta_get(con, key, default=None):
    r = con.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
    return r["value"] if r else default


def meta_set(con, key, value):
    con.execute("INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)", (key, str(value)))
    con.commit()

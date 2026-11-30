"""Pull raw per-match data from API-Football into SQLite.

Cost on the free plan (100 calls/day): one call lists a whole season's fixtures; full match details
(events, lineups, team stats, per-player stats) come 20 fixtures per call via `fixtures?ids=`.
A full 552-match Championship season is therefore ~29 calls, and each is cached permanently once
the matches are finished.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone

from .api import ApiClient, ApiError
from .config import LEAGUES

FINISHED = {"FT", "AET", "PEN", "AWD", "WO"}
NOT_PLAYED = {"PST", "CANC", "ABD", "SUSP", "INT"}


def norm_referee(raw: str | None) -> str | None:
    """'Michael Salisbury, England' / 'M. Salisbury' -> 'M. Salisbury'."""
    if not raw:
        return None
    name = raw.split(",")[0].strip()
    name = re.sub(r"\s+", " ", name)
    if not name:
        return None
    parts = name.replace(".", ". ").split()
    if len(parts) == 1:
        return parts[0].title()
    return f"{parts[0][0].upper()}. {' '.join(p.title() for p in parts[1:])}".replace(". .", ".")


def _int(v):
    if v is None or v == "":
        return None
    if isinstance(v, str):
        v = v.strip().rstrip("%")
        try:
            return int(float(v))
        except ValueError:
            return None
    return int(v)


def _float(v):
    try:
        return None if v in (None, "") else float(v)
    except (TypeError, ValueError):
        return None


def _fixtures_ttl(payload):
    items = payload.get("response", [])
    if items and all(i["fixture"]["status"]["short"] in FINISHED | {"CANC"} for i in items):
        return None  # final forever
    return 3 * 3600


def upsert_fixture(con, league_key: str, item: dict):
    f, lg, t, g = item["fixture"], item["league"], item["teams"], item["goals"]
    for side in ("home", "away"):
        con.execute("INSERT OR REPLACE INTO teams(id,name) VALUES(?,?)", (t[side]["id"], t[side]["name"]))
    con.execute(
        """INSERT INTO fixtures(id,league_key,league_id,season,date_utc,ts,round,status,home_id,away_id,
               home_goals,away_goals,referee_raw,referee,venue)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET date_utc=excluded.date_utc, ts=excluded.ts, status=excluded.status,
               home_goals=excluded.home_goals, away_goals=excluded.away_goals,
               referee_raw=COALESCE(excluded.referee_raw, fixtures.referee_raw),
               referee=COALESCE(excluded.referee, fixtures.referee), round=excluded.round""",
        (f["id"], league_key, lg["id"], lg["season"], f["date"], f.get("timestamp"), lg.get("round"),
         f["status"]["short"], t["home"]["id"], t["away"]["id"], g.get("home"), g.get("away"),
         f.get("referee"), norm_referee(f.get("referee")), (f.get("venue") or {}).get("name")),
    )


def store_details(con, item: dict):
    """Store lineups, team statistics and per-player statistics embedded in a fixture item."""
    fid = item["fixture"]["id"]
    for lu in item.get("lineups") or []:
        tid = lu["team"]["id"]
        coach = lu.get("coach") or {}
        con.execute("INSERT OR REPLACE INTO lineups VALUES(?,?,?,?,?)",
                    (fid, tid, lu.get("formation"), coach.get("id"), coach.get("name")))
        for starter, key in ((1, "startXI"), (0, "substitutes")):
            for p in lu.get(key) or []:
                p = p["player"]
                if not p.get("id"):
                    continue
                con.execute("INSERT OR IGNORE INTO players(id,name) VALUES(?,?)", (p["id"], p["name"]))
                con.execute("INSERT OR REPLACE INTO lineup_players VALUES(?,?,?,?,?,?)",
                            (fid, tid, p["id"], starter, p.get("pos"), p.get("grid")))
    for ts in item.get("statistics") or []:
        s = {x["type"]: x["value"] for x in ts.get("statistics") or []}
        con.execute("INSERT OR REPLACE INTO team_match VALUES(?,?,?,?,?,?,?,?,?)",
                    (fid, ts["team"]["id"], _int(s.get("Fouls")), _int(s.get("Total Shots")),
                     _int(s.get("Shots on Goal")), _int(s.get("Yellow Cards")) or 0,
                     _int(s.get("Red Cards")) or 0, _int(s.get("Corner Kicks")),
                     _float(s.get("expected_goals"))))
    for tp in item.get("players") or []:
        tid = tp["team"]["id"]
        for p in tp.get("players") or []:
            pl, st = p["player"], (p.get("statistics") or [{}])[0]
            games = st.get("games") or {}
            mins = _int(games.get("minutes"))
            if not pl.get("id") or not mins:
                continue  # unused sub: no minutes, contributes nothing
            con.execute("INSERT OR REPLACE INTO players(id,name) VALUES(?,?)", (pl["id"], pl["name"]))
            shots, fouls, cards = st.get("shots") or {}, st.get("fouls") or {}, st.get("cards") or {}
            con.execute("INSERT OR REPLACE INTO player_match VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                        (fid, tid, pl["id"], mins, games.get("position"), 1 if games.get("substitute") else 0,
                         _int(shots.get("total")) or 0, _int(shots.get("on")) or 0,
                         _int(fouls.get("committed")) or 0, _int(fouls.get("drawn")) or 0,
                         _int(cards.get("yellow")) or 0, _int(cards.get("red")) or 0))
    has_players = bool(item.get("players"))
    if item["fixture"]["status"]["short"] in FINISHED and has_players:
        con.execute("UPDATE fixtures SET details_loaded=1 WHERE id=?", (fid,))


def pull_season(api: ApiClient, con, league_key: str, season: int, refresh=False) -> int:
    lg = LEAGUES[league_key]
    payload = api.get("fixtures", {"league": lg["id"], "season": season}, ttl=_fixtures_ttl, refresh=refresh)
    for item in payload["response"]:
        upsert_fixture(con, league_key, item)
    con.commit()
    return len(payload["response"])


def _ids_supported(con) -> bool:
    from .db import meta_get
    return meta_get(con, "ids_param") != "unsupported"


def _store_items(con, items) -> int:
    for item in items:
        upsert_fixture(con, _league_key_for(item["league"]["id"]), item)
        store_details(con, item)
    con.commit()
    return len(items)


def pull_details(api: ApiClient, con, fixture_ids: list[int], refresh=False, ttl=None, reserve: int = 0) -> int:
    """Full match details. Uses `ids=` (20 per call) where the plan allows it; the free plan rejects
    `ids`, so it falls back to one call per fixture (`id=`) and remembers that.
    Stops (without error) when only `reserve` calls are left today."""
    from .db import meta_set
    ttl = ttl if ttl is not None else _fixtures_ttl
    n, todo = 0, list(fixture_ids)
    def budget_ok():
        return api.cfg.daily_limit - api.used_today() > reserve

    while todo and _ids_supported(con) and budget_ok():
        chunk = todo[:20]
        try:
            payload = api.get("fixtures", {"ids": "-".join(map(str, chunk))}, ttl=ttl, refresh=refresh)
        except ApiError as e:
            if "Ids parameter" in str(e):
                meta_set(con, "ids_param", "unsupported")
                break
            raise
        n += _store_items(con, payload["response"])
        todo = todo[20:]
    for fid in todo:
        if not api.cached("fixtures", {"id": fid}) and not budget_ok():
            break
        n += _store_items(con, api.get("fixtures", {"id": fid}, ttl=ttl, refresh=refresh)["response"])
    return n


def _league_key_for(league_id: int) -> str:
    return next((k for k, v in LEAGUES.items() if v["id"] == league_id), str(league_id))


def missing_details(con, league_key: str, seasons: list[int], before_ts: int | None = None) -> list[int]:
    """Finished fixtures without details; the latest season first (most useful if the budget runs out)."""
    out = []
    for s in sorted(seasons, reverse=True):
        rows = con.execute(
            f"SELECT id FROM fixtures WHERE league_key=? AND season=? AND details_loaded=0 AND ts<? "
            f"AND status IN ({','.join('?' * len(FINISHED))}) ORDER BY ts",
            (league_key, s, before_ts or 2**62, *FINISHED)).fetchall()
        out += [r["id"] for r in rows]
    return out


def sync(api: ApiClient, con, league_key: str, season: int, include_previous=True, log=print,
         before_ts: int | None = None, reserve: int = 0) -> dict:
    """Bring the local DB up to date: fixture lists + details of finished matches (before `before_ts`).
    If the daily budget runs out part-way, what was fetched is kept; re-run to continue."""
    seasons = [season - 1, season] if include_previous else [season]
    out = {}
    for s in seasons:
        out[f"fixtures_{s}"] = pull_season(api, con, league_key, s)
    todo = missing_details(con, league_key, seasons, before_ts)
    per = 20 if _ids_supported(con) else 1
    log(f"  {len(todo)} finished fixtures need details (~{(len(todo) + per - 1) // per} API calls; "
        f"{api.cfg.daily_limit - api.used_today()} left today)")
    out["details_loaded"] = pull_details(api, con, todo, reserve=reserve)
    left = len(todo) - out["details_loaded"]
    if left:
        log(f"  ! {left} fixtures still need details (budget reserve {reserve} kept) — re-run tomorrow to continue")
    out["details_pending"] = left
    return out


def pull_injuries(api: ApiClient, con, fixture_id: int, refresh=False) -> int:
    payload = api.get("injuries", {"fixture": fixture_id}, ttl=2 * 3600, refresh=refresh)
    now = datetime.now(timezone.utc).isoformat()
    con.execute("DELETE FROM injuries WHERE fixture_id=?", (fixture_id,))
    for it in payload["response"]:
        p = it["player"]
        con.execute("INSERT OR REPLACE INTO injuries VALUES(?,?,?,?,?,?,?)",
                    (fixture_id, it["team"]["id"], p.get("id"), p.get("name"), p.get("type"),
                     p.get("reason"), now))
    con.commit()
    return len(payload["response"])

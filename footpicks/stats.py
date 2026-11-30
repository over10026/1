"""All averages are calculated here from raw per-match rows. `before` (unix ts) prevents look-ahead:
research for a fixture only ever uses matches that kicked off before it."""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field

from .ingest import FINISHED

_FIN = tuple(FINISHED)
_FIN_SQL = ",".join("?" * len(_FIN))


def _rows(con, sql, *args):
    return con.execute(sql, args).fetchall()


# --------------------------------------------------------------------------- league
def league_averages(con, league_key: str, season: int, before: int) -> dict:
    r = con.execute(
        f"""SELECT COUNT(*) n, AVG(tm.fouls) fouls, AVG(tm.sot) sot, AVG(tm.shots) shots,
                   AVG(tm.yellow) yellow
            FROM team_match tm JOIN fixtures f ON f.id=tm.fixture_id
            WHERE f.league_key=? AND f.season=? AND f.ts<? AND f.status IN ({_FIN_SQL})
              AND tm.fouls IS NOT NULL""",
        (league_key, season, before, *_FIN)).fetchone()
    g = con.execute(
        f"""SELECT COUNT(*) n, AVG(home_goals) hg, AVG(away_goals) ag FROM fixtures
            WHERE league_key=? AND season=? AND ts<? AND status IN ({_FIN_SQL})""",
        (league_key, season, before, *_FIN)).fetchone()
    return {"team_games": r["n"], "fouls_pg": r["fouls"], "sot_pg": r["sot"], "shots_pg": r["shots"],
            "yellow_pg": r["yellow"], "matches": g["n"], "home_goals": g["hg"], "away_goals": g["ag"]}


def position_priors(con, league_key: str, season: int, before: int) -> dict:
    out = {}
    for r in _rows(con, f"""
            SELECT pm.position pos, SUM(pm.minutes) m, SUM(fouls_committed) fc, SUM(fouls_drawn) fd,
                   SUM(shots) sh, SUM(sot) sot, SUM(yellow) y
            FROM player_match pm JOIN fixtures f ON f.id=pm.fixture_id
            WHERE f.league_key=? AND f.season=? AND f.ts<? GROUP BY pm.position""",
                   league_key, season, before):
        if r["m"]:
            k = r["m"] / 90
            out[r["pos"]] = {"fc": r["fc"] / k, "fd": r["fd"] / k, "shots": r["sh"] / k,
                             "sot": r["sot"] / k, "yellow": r["y"] / k}
    return out


# --------------------------------------------------------------------------- teams
@dataclass
class TeamProfile:
    team_id: int
    name: str
    games: int = 0
    fouls_pg: float | None = None          # fouls committed per game
    fouls_drawn_pg: float | None = None    # opponent fouls per game
    shots_conceded_pg: float | None = None
    sot_conceded_pg: float | None = None
    sot_pg: float | None = None
    stat_games: int = 0
    home: dict = field(default_factory=dict)
    away: dict = field(default_factory=dict)
    last6: list = field(default_factory=list)   # [(date, venue, opp, gf, ga, res)]
    xg_for_pg: float | None = None
    xg_against_pg: float | None = None
    last_match_date: str | None = None
    formation: str | None = None
    coach: str | None = None
    coach_changed: str | None = None


def team_profile(con, team_id: int, league_key: str, season: int, before: int) -> TeamProfile:
    name = (con.execute("SELECT name FROM teams WHERE id=?", (team_id,)).fetchone() or {"name": str(team_id)})["name"]
    tp = TeamProfile(team_id, name)
    fx = _rows(con, f"""SELECT * FROM fixtures WHERE league_key=? AND season=? AND ts<? AND status IN ({_FIN_SQL})
                         AND (home_id=? OR away_id=?) ORDER BY ts""",
               league_key, season, before, *_FIN, team_id, team_id)
    tp.games = len(fx)
    for venue in ("home", "away"):
        sub = [f for f in fx if (f["home_id"] == team_id) == (venue == "home")]
        gf = sum((f["home_goals"] if venue == "home" else f["away_goals"]) or 0 for f in sub)
        ga = sum((f["away_goals"] if venue == "home" else f["home_goals"]) or 0 for f in sub)
        pts = sum(_points(f, team_id) for f in sub)
        getattr(tp, venue).update(games=len(sub), gf=gf, ga=ga, pts=pts)
    for f in fx[-6:]:
        home = f["home_id"] == team_id
        opp_id = f["away_id"] if home else f["home_id"]
        opp = (con.execute("SELECT name FROM teams WHERE id=?", (opp_id,)).fetchone() or {"name": "?"})["name"]
        gf, ga = (f["home_goals"], f["away_goals"]) if home else (f["away_goals"], f["home_goals"])
        tp.last6.append((f["date_utc"][:10], "H" if home else "A", opp, gf, ga,
                         "W" if gf > ga else "L" if gf < ga else "D"))
    # any-competition last match we hold (rest days); only leagues we have pulled
    last = con.execute("SELECT MAX(date_utc) d FROM fixtures WHERE ts<? AND (home_id=? OR away_id=?) "
                       f"AND status IN ({_FIN_SQL})", (before, team_id, team_id, *_FIN)).fetchone()
    tp.last_match_date = last["d"]
    st = con.execute(f"""
        SELECT COUNT(*) n, AVG(us.fouls) f, AVG(op.fouls) fd, AVG(op.shots) shc, AVG(op.sot) sotc,
               AVG(us.sot) sot, AVG(us.xg) xgf, AVG(op.xg) xga
        FROM fixtures fx JOIN team_match us ON us.fixture_id=fx.id AND us.team_id=?
        JOIN team_match op ON op.fixture_id=fx.id AND op.team_id<>?
        WHERE fx.league_key=? AND fx.season=? AND fx.ts<? AND fx.status IN ({_FIN_SQL})""",
                     (team_id, team_id, league_key, season, before, *_FIN)).fetchone()
    tp.stat_games = st["n"]
    tp.fouls_pg, tp.fouls_drawn_pg = st["f"], st["fd"]
    tp.shots_conceded_pg, tp.sot_conceded_pg, tp.sot_pg = st["shc"], st["sotc"], st["sot"]
    tp.xg_for_pg, tp.xg_against_pg = st["xgf"], st["xga"]
    lus = _rows(con, """SELECT l.formation, l.coach_name, f.date_utc FROM lineups l JOIN fixtures f ON f.id=l.fixture_id
                        WHERE l.team_id=? AND f.ts<? ORDER BY f.ts""", team_id, before)
    if lus:
        tp.formation = Counter(r["formation"] for r in lus[-6:] if r["formation"]).most_common(1)[0][0] \
            if any(r["formation"] for r in lus[-6:]) else None
        tp.coach = lus[-1]["coach_name"]
        changes = [i for i in range(1, len(lus)) if lus[i]["coach_name"] and lus[i - 1]["coach_name"]
                   and lus[i]["coach_name"] != lus[i - 1]["coach_name"]]
        if changes:
            i = changes[-1]
            tp.coach_changed = (f"{lus[i - 1]['coach_name']} -> {lus[i]['coach_name']} "
                                f"(first match {lus[i]['date_utc'][:10]}, {len(lus) - i} games since)")
    return tp


def _points(f, team_id) -> int:
    home = f["home_id"] == team_id
    gf, ga = (f["home_goals"], f["away_goals"]) if home else (f["away_goals"], f["home_goals"])
    if gf is None or ga is None:
        return 0
    return 3 if gf > ga else 1 if gf == ga else 0


def standings(con, league_key: str, season: int, before: int) -> list[dict]:
    table: dict[int, dict] = {}
    for f in _rows(con, f"SELECT * FROM fixtures WHERE league_key=? AND season=? AND ts<? AND status IN ({_FIN_SQL})",
                   league_key, season, before, *_FIN):
        for tid, gf, ga in ((f["home_id"], f["home_goals"], f["away_goals"]),
                            (f["away_id"], f["away_goals"], f["home_goals"])):
            row = table.setdefault(tid, {"team_id": tid, "p": 0, "pts": 0, "gd": 0, "gf": 0})
            row["p"] += 1
            row["gd"] += (gf or 0) - (ga or 0)
            row["gf"] += gf or 0
            row["pts"] += _points(f, tid)
    rows = sorted(table.values(), key=lambda r: (-r["pts"], -r["gd"], -r["gf"]))
    for i, r in enumerate(rows, 1):
        r["pos"] = i
    return rows


def h2h(con, a: int, b: int, before: int, limit=6) -> list:
    return _rows(con, f"""SELECT date_utc, home_id, away_id, home_goals, away_goals FROM fixtures
                         WHERE ts<? AND status IN ({_FIN_SQL}) AND ((home_id=? AND away_id=?) OR (home_id=? AND away_id=?))
                         ORDER BY ts DESC LIMIT ?""", before, *_FIN, a, b, b, a, limit)


# --------------------------------------------------------------------------- players
@dataclass
class PlayerProfile:
    player_id: int
    name: str
    team_id: int
    minutes: int = 0
    apps: int = 0
    starts: int = 0
    position: str | None = None
    season90: dict = field(default_factory=dict)
    last6_90: dict = field(default_factory=dict)
    last6_minutes: int = 0
    avg_start_minutes: float | None = None
    team_last6_started: int = 0
    team_last6_games: int = 0


STATS = {"fc": "fouls_committed", "fd": "fouls_drawn", "shots": "shots", "sot": "sot", "yellow": "yellow"}


def _per90(rows, minutes) -> dict:
    if not minutes:
        return {}
    return {k: sum(r[c] for r in rows) * 90 / minutes for k, c in STATS.items()}


def player_profile(con, player_id: int, team_id: int, league_key: str, season: int, before: int) -> PlayerProfile:
    name = (con.execute("SELECT name FROM players WHERE id=?", (player_id,)).fetchone() or {"name": str(player_id)})["name"]
    pp = PlayerProfile(player_id, name, team_id)
    rows = _rows(con, """SELECT pm.*, f.ts FROM player_match pm JOIN fixtures f ON f.id=pm.fixture_id
                         WHERE pm.player_id=? AND f.league_key=? AND f.season=? AND f.ts<? ORDER BY f.ts""",
                 player_id, league_key, season, before)
    pp.apps = len(rows)
    pp.minutes = sum(r["minutes"] for r in rows)
    pp.starts = sum(1 for r in rows if not r["substitute"])
    if rows:
        pp.position = Counter(r["position"] for r in rows).most_common(1)[0][0]
    pp.season90 = _per90(rows, pp.minutes)
    last = rows[-6:]
    pp.last6_minutes = sum(r["minutes"] for r in last)
    pp.last6_90 = _per90(last, pp.last6_minutes)
    starts = [r["minutes"] for r in rows if not r["substitute"]]
    pp.avg_start_minutes = sum(starts) / len(starts) if starts else None
    # starts across the team's last 6 league games (detects rotation / being dropped)
    team_fx = [r["id"] for r in _rows(con, f"""SELECT id FROM fixtures WHERE league_key=? AND season=? AND ts<?
                    AND status IN ({_FIN_SQL}) AND (home_id=? OR away_id=?) ORDER BY ts DESC LIMIT 6""",
                                      league_key, season, before, *_FIN, team_id, team_id)]
    pp.team_last6_games = len(team_fx)
    if team_fx:
        q = ",".join("?" * len(team_fx))
        pp.team_last6_started = con.execute(
            f"SELECT COUNT(*) c FROM player_match WHERE player_id=? AND substitute=0 AND fixture_id IN ({q})",
            (player_id, *team_fx)).fetchone()["c"]
    return pp


def squad(con, team_id: int, league_key: str, season: int, before: int) -> list[int]:
    return [r["player_id"] for r in _rows(con, """SELECT DISTINCT pm.player_id FROM player_match pm
                JOIN fixtures f ON f.id=pm.fixture_id WHERE pm.team_id=? AND f.league_key=? AND f.season=? AND f.ts<?""",
                                          team_id, league_key, season, before)]


# --------------------------------------------------------------------------- referees
def referee_profile(con, referee: str | None, season: int, before: int) -> dict:
    """Per-season fouls/cards per game, across every league we hold for that referee."""
    if not referee:
        return {}
    out = {}
    for s in (season, season - 1):
        r = con.execute(f"""
            SELECT COUNT(*) n, AVG(tf) fouls, AVG(ty) yellow, AVG(tr) red FROM (
                SELECT f.id, SUM(tm.fouls) tf, SUM(tm.yellow) ty, SUM(tm.red) tr
                FROM fixtures f JOIN team_match tm ON tm.fixture_id=f.id
                WHERE f.referee=? AND f.season=? AND f.ts<? AND f.status IN ({_FIN_SQL}) AND tm.fouls IS NOT NULL
                GROUP BY f.id HAVING COUNT(*)=2)""", (referee, s, before, *_FIN)).fetchone()
        out[s] = {"games": r["n"], "fouls_pg": r["fouls"], "yellow_pg": r["yellow"], "red_pg": r["red"]}
    return out


def league_match_fouls(con, league_key: str, seasons: list[int], before: int) -> float | None:
    q = ",".join("?" * len(seasons))
    r = con.execute(f"""SELECT AVG(tf) a FROM (SELECT SUM(tm.fouls) tf FROM fixtures f
                        JOIN team_match tm ON tm.fixture_id=f.id WHERE f.league_key=? AND f.season IN ({q})
                        AND f.ts<? AND tm.fouls IS NOT NULL GROUP BY f.id HAVING COUNT(*)=2)""",
                    (league_key, *seasons, before)).fetchone()
    return r["a"]

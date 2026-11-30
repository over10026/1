"""Per-fixture research: builds the full checklist and our own probabilities for candidate bets."""
from __future__ import annotations

import json
from datetime import datetime, timezone

from . import news as newsmod
from .config import LEAGUES, ZONES, Settings
from .models import match_probs, p_over, shrink
from .stats import (h2h, league_averages, league_match_fouls, player_profile, position_priors, referee_profile,
                    squad, standings, team_profile)

PROP_MARKETS = {  # market -> (stat key, opponent factor source, lines, uses referee)
    "PLAYER_FOULS_COMMITTED": ("fc", "fouls_drawn_pg", (0.5, 1.5, 2.5), True),
    "PLAYER_FOULS_DRAWN": ("fd", "fouls_pg", (0.5, 1.5, 2.5), True),
    "PLAYER_SOT": ("sot", "sot_conceded_pg", (0.5, 1.5), False),
}
# which of the direct opponent's per-90 stats pushes our player's stat up
COUNTER_STAT = {"fd": "fc", "fc": "fd"}
SEASON_PRIOR_MIN = 900      # pseudo-minutes of position average blended into season rate
LAST6_WEIGHT = 0.3
OPP_K, REF_K = 8, 10        # pseudo-games for shrinking opponent / referee factors toward 1
CONF_ORDER = ["low", "medium", "high"]


def _lower(conf: str, steps=1) -> str:
    return CONF_ORDER[max(0, CONF_ORDER.index(conf) - steps)]


def _factor(raw: float | None, avg: float | None, n: int, k: float, lo=0.7, hi=1.4) -> float:
    if not raw or not avg or n <= 0:
        return 1.0
    f = 1 + (raw / avg - 1) * n / (n + k)
    return max(lo, min(hi, f))


# --------------------------------------------------------------------------- lineups
def confirmed_lineup(con, fixture_id: int, team_id: int) -> dict | None:
    rows = con.execute("SELECT * FROM lineup_players WHERE fixture_id=? AND team_id=?",
                       (fixture_id, team_id)).fetchall()
    starters = {r["player_id"]: r for r in rows if r["starter"]}
    return starters if len(starters) >= 11 else None


def last_grids(con, team_id: int, before: int) -> dict:
    """Most recent lineup grid per player (for predicted direct-opponent matching)."""
    rows = con.execute("""SELECT lp.player_id, lp.grid, lp.pos FROM lineup_players lp JOIN fixtures f ON f.id=lp.fixture_id
                          WHERE lp.team_id=? AND lp.starter=1 AND f.ts<? ORDER BY f.ts""", (team_id, before)).fetchall()
    out = {}
    for r in rows:
        out[r["player_id"]] = r
    return out


def _parse_grid(g):
    try:
        row, col = (int(x) for x in g.split(":"))
        return row, col
    except (AttributeError, ValueError):
        return None


def direct_opponents(our: dict, their: dict) -> dict:
    """Heuristic: a wide player (first/last column of an attacking row) faces the opposing back line's
    mirrored end. Mirroring holds whatever side column 1 represents, provided both teams share the same
    grid convention. Returns {our_player_id: their_player_id}."""
    def rows_of(lu):
        rows = {}
        for pid, r in lu.items():
            rc = _parse_grid(r["grid"])
            if rc:
                rows.setdefault(rc[0], []).append((rc[1], pid))
        return {k: sorted(v) for k, v in rows.items()}
    ours, theirs = rows_of(our), rows_of(their)
    if 2 not in theirs or len(theirs[2]) < 4:
        return {}
    back = theirs[2]
    out = {}
    for row, players in ours.items():
        if row < 3 or len(players) < 3:
            continue
        for idx in (0, len(players) - 1):
            out[players[idx][1]] = back[len(back) - 1 - idx][1]
        # our full-backs face their wide attackers too
    if 2 in ours and len(ours[2]) >= 4:
        att_rows = [r for r in sorted(theirs) if r >= 3 and len(theirs[r]) >= 3]
        if att_rows:
            wide = theirs[att_rows[-1]]
            out[ours[2][0][1]] = wide[-1][1]
            out[ours[2][-1][1]] = wide[0][1]
    return out


# --------------------------------------------------------------------------- motivation
def motivation(table: list[dict], team_id: int, league_key: str) -> str:
    row = next((r for r in table if r["team_id"] == team_id), None)
    if not row:
        return "No table data yet."
    games_total = (LEAGUES[league_key]["teams"] - 1) * 2
    remaining = games_total - row["p"]
    zones = ZONES.get(league_key, {})
    by_pos = {r["pos"]: r for r in table}
    parts = [f"{row['pos']} of {len(table)}, {row['pts']} pts from {row['p']} ({remaining} left)"]
    parts += [f"in {z.replace('_', ' ')} zone" for z, (a, b) in zones.items() if a <= row["pos"] <= b]
    upper_name = "playoffs" if "playoffs" in zones else "europe" if "europe" in zones else None
    upper = by_pos.get(zones[upper_name][1]) if upper_name else None
    drop = by_pos.get(zones["relegation"][0]) if "relegation" in zones else None
    if upper and row["pos"] > zones[upper_name][1]:
        parts.append(f"{upper['pts'] - row['pts']} pts off {upper_name}")
    if drop and row["pos"] < zones["relegation"][0]:
        parts.append(f"{row['pts'] - drop['pts']} pts above drop zone")
    if upper and drop and zones[upper_name][1] < row["pos"] < zones["relegation"][0]:
        cant_go_up = row["pts"] + 3 * remaining < upper["pts"]
        cant_go_down = row["pts"] > drop["pts"] + 3 * (games_total - drop["p"])
        if cant_go_up and cant_go_down:
            parts.append("DEAD RUBBER (nothing left to play for mathematically)")
    return "; ".join(parts)


# --------------------------------------------------------------------------- props
def _availability(con, fixture_id, team_id, player_id, news_rows, cfg: Settings):
    notes = []
    inj = con.execute("SELECT * FROM injuries WHERE fixture_id=? AND player_id=?", (fixture_id, player_id)).fetchone()
    mult = 1.0
    if inj:
        mult = 0.0 if (inj["type"] or "").lower().startswith("missing") else 0.5
        notes.append(f"API-Football injuries: {inj['type']} ({inj['reason']})")
    nm, items = newsmod.availability(news_rows, player_id, cfg.rumour_weight)
    for n in items[:1]:
        notes.append(f"News [{n['tag']}] {n['effect']}: {n['claim']} — {n['url']} ({n['published']})")
    return mult * nm, notes


def player_props(con, cfg: Settings, fx, team_id: int, opp, ctx: dict, news_rows) -> list[dict]:
    lk, season, before = fx["league_key"], fx["season"], fx["ts"]
    lineup = ctx["lineups"].get(team_id)
    out = []
    for pid in squad(con, team_id, lk, season, before):
        pp = player_profile(con, pid, team_id, lk, season, before)
        avail, avail_notes = _availability(con, fx["id"], team_id, pid, news_rows, cfg)
        if lineup is not None:
            if pid not in lineup:
                continue
            p_start, start_src = 1.0, "confirmed lineup"
        else:
            if not pp.team_last6_games:
                continue
            p_start = pp.team_last6_started / pp.team_last6_games * avail
            start_src = f"started {pp.team_last6_started}/{pp.team_last6_games} recent games"
            if p_start < 0.5:
                continue
        entry = {"player_id": pid, "name": pp.name, "team_id": team_id, "position": pp.position,
                 "minutes": pp.minutes, "apps": pp.apps, "starts": pp.starts,
                 "season90": pp.season90, "last6_90": pp.last6_90, "last6_minutes": pp.last6_minutes,
                 "p_start": round(p_start, 2), "start_src": start_src, "avail_notes": avail_notes,
                 "rotation_risk": p_start < 0.8 or (pp.avg_start_minutes or 0) < 65, "markets": []}
        out.append(entry)
        if pp.position == "G":
            entry["skip"] = "goalkeeper — props not modelled"
            continue
        if pp.minutes < cfg.min_minutes:
            entry["skip"] = f"only {pp.minutes} min this season (< {cfg.min_minutes})"
            continue
        if not pp.avg_start_minutes:
            entry["skip"] = "no starts this season — expected minutes unknown"
            continue
        exp_min = pp.avg_start_minutes
        prior = ctx["pos_priors"].get(pp.position, {})
        opp_player = ctx["direct"].get(pid)
        for market, (stat, opp_attr, lines, uses_ref) in PROP_MARKETS.items():
            season_rate = shrink(pp.season90.get(stat, 0), pp.minutes / 90, prior.get(stat, pp.season90.get(stat, 0)),
                                 SEASON_PRIOR_MIN / 90)
            rate = season_rate
            if pp.last6_minutes >= 180:
                rate = (1 - LAST6_WEIGHT) * season_rate + LAST6_WEIGHT * pp.last6_90.get(stat, 0)
            league_avg = ctx["league"]["sot_pg"] if stat == "sot" else ctx["league"]["fouls_pg"]
            f_opp = _factor(getattr(opp, opp_attr), league_avg, opp.stat_games, OPP_K)
            f_ref = ctx["ref_factor"] if uses_ref else 1.0
            f_dir, dir_note = 1.0, None
            if opp_player and stat in COUNTER_STAT:
                op = ctx["opp_profiles"].get(opp_player)
                cs = COUNTER_STAT[stat]
                op_prior = ctx["pos_priors"].get(op.position, {}).get(cs) if op else None
                if op and op.minutes >= cfg.min_minutes and op_prior:
                    f_dir = max(0.85, min(1.2, 1 + 0.5 * (op.season90.get(cs, 0) / op_prior - 1)))
                    dir_note = (f"Direct opponent (grid heuristic): {op.name} {op.season90.get(cs, 0):.2f} "
                                f"{'fouls committed' if cs == 'fc' else 'fouls drawn'}/90 vs {op_prior:.2f} position avg "
                                f"-> x{f_dir:.2f}")
            lam = rate * exp_min / 90 * f_opp * f_ref * f_dir
            conf = "high" if pp.minutes >= 1350 else "medium" if pp.minutes >= 900 else "low"
            gaps = []
            if lineup is None:
                conf = min(conf, "medium", key=CONF_ORDER.index)
                gaps.append("lineup not confirmed")
            if entry["rotation_risk"]:
                conf = _lower(conf)
                gaps.append("rotation risk")
            if uses_ref and not ctx["ref_known"]:
                conf = _lower(conf)
                gaps.append("referee unknown/thin sample")
            if opp.stat_games < 5:
                conf = _lower(conf)
                gaps.append(f"opponent sample {opp.stat_games} games")
            if any("RUMOUR" in n for n in avail_notes):
                conf = _lower(conf)
            reasons = [
                f"Season {pp.season90.get(stat, 0):.2f}/90 over {pp.minutes} min ({pp.apps} apps); "
                f"last 6 apps {pp.last6_90.get(stat, 0):.2f}/90 over {pp.last6_minutes} min",
                f"Rate used {rate:.2f}/90 (season shrunk to {pp.position} avg {prior.get(stat, 0):.2f}, "
                f"{int(LAST6_WEIGHT * 100)}% last-6 weight); expected minutes if starting {exp_min:.0f}",
                f"Opponent {opp.name} {opp_attr.replace('_pg', '').replace('_', ' ')} "
                f"{(getattr(opp, opp_attr) or 0):.2f}/g vs league {league_avg or 0:.2f} -> x{f_opp:.2f}",
            ]
            if uses_ref:
                reasons.append(ctx["ref_note"])
            if dir_note:
                reasons.append(dir_note)
            reasons += avail_notes
            reasons.append(f"Source: API-Football per-match player stats ({pp.apps} matches, own calculation)")
            m = {"market": market, "lambda": round(lam, 3), "confidence": conf, "gaps": gaps,
                 "factors": {"opp": round(f_opp, 3), "ref": round(f_ref, 3), "direct": round(f_dir, 3)},
                 "rate90": round(rate, 3), "exp_min": round(exp_min, 1), "reasons": reasons,
                 "lines": {str(l): round(p_over(l, lam), 4) for l in lines}}
            entry["markets"].append(m)
    out.sort(key=lambda e: -e["minutes"])
    return out


# --------------------------------------------------------------------------- match markets
def match_model(home, away, league: dict) -> dict | None:
    if not league["matches"] or league["matches"] < 20 or home.games < 4 or away.games < 4:
        return None
    lh, la = league["home_goals"], league["away_goals"]
    per_team = (lh + la) / 2

    def rates(tp):
        gf = (tp.home["gf"] + tp.away["gf"]) / tp.games
        ga = (tp.home["ga"] + tp.away["ga"]) / tp.games
        if tp.xg_for_pg is not None and tp.xg_against_pg is not None:
            gf, ga = (gf + tp.xg_for_pg) / 2, (ga + tp.xg_against_pg) / 2
        n = tp.games
        return shrink(gf / per_team, n, 1.0, 6), shrink(ga / per_team, n, 1.0, 6)

    ha, hd = rates(home)
    aa, ad = rates(away)
    lam_h, lam_a = lh * ha * ad, la * aa * hd
    probs = match_probs(lam_h, lam_a)
    conf = "medium" if min(home.games, away.games) >= 10 else "low"
    xg_note = "xG blended in" if home.xg_for_pg is not None else "xG not provided by API for this league — goals only"
    return {"lam_home": round(lam_h, 3), "lam_away": round(lam_a, 3), "probs": probs, "confidence": conf,
            "reasons": [f"Poisson goals model: {home.name} exp {lam_h:.2f}, {away.name} exp {lam_a:.2f}",
                        f"Attack/defence vs league per-team avg {per_team:.2f}, shrunk to average (k=6 games); "
                        f"league home/away goals {lh:.2f}/{la:.2f} over {league['matches']} matches",
                        xg_note, "Source: API-Football fixture results (own calculation)"]}


MATCH_CANDIDATES = [("MATCH_RESULT", "HOME", 0.0, "HOME"), ("MATCH_RESULT", "DRAW", 0.0, "DRAW"),
                    ("MATCH_RESULT", "AWAY", 0.0, "AWAY"), ("BTTS", "YES", 0.0, "BTTS_YES"),
                    ("BTTS", "NO", 0.0, "BTTS_NO")] + \
                   [("TOTAL_GOALS", s, l, f"{s}_{l}") for l in (1.5, 2.5, 3.5) for s in ("OVER", "UNDER")]


# --------------------------------------------------------------------------- fixture
def research_fixture(con, cfg: Settings, fx) -> dict:
    lk, season, before = fx["league_key"], fx["season"], fx["ts"]
    home = team_profile(con, fx["home_id"], lk, season, before)
    away = team_profile(con, fx["away_id"], lk, season, before)
    league = league_averages(con, lk, season, before)
    table = standings(con, lk, season, before)
    gaps = []
    ref = referee_profile(con, fx["referee"], season, before)
    lg_match_fouls = league_match_fouls(con, lk, [season - 1, season], before)
    ref_games = sum(v["games"] for v in ref.values()) if ref else 0
    if ref and ref_games:
        tot = sum((v["fouls_pg"] or 0) * v["games"] for v in ref.values()) / ref_games
        ref_factor = _factor(tot, lg_match_fouls, ref_games, REF_K, 0.8, 1.25)
        ref_note = (f"Referee {fx['referee']}: {tot:.1f} fouls/game over {ref_games} games (this+last season) vs "
                    f"league {lg_match_fouls or 0:.1f} -> x{ref_factor:.2f}")
    else:
        ref_factor = 1.0
        ref_note = ("Referee not yet appointed in API data — no referee adjustment" if not fx["referee"]
                    else f"Referee {fx['referee']}: no matches in our data — no adjustment")
        gaps.append(ref_note)
    lineups = {t: confirmed_lineup(con, fx["id"], t) for t in (fx["home_id"], fx["away_id"])}
    if not all(lineups.values()):
        gaps.append("Confirmed lineups not available yet — using predicted (recent starts)")
    grids = {t: (lineups[t] or last_grids(con, t, before)) for t in lineups}
    direct = {}
    if all(grids.values()):
        direct.update(direct_opponents(grids[fx["home_id"]], grids[fx["away_id"]]))
        direct.update(direct_opponents(grids[fx["away_id"]], grids[fx["home_id"]]))
    opp_profiles = {pid: player_profile(con, pid, fx["away_id"] if pid in grids[fx["away_id"]] else fx["home_id"],
                                        lk, season, before) for pid in set(direct.values())}
    news_rows = newsmod.for_fixture(con, fx["id"], (fx["home_id"], fx["away_id"]))
    if home.xg_for_pg is None:
        gaps.append("xG not available from API-Football for this league")
    ctx = {"lineups": lineups, "pos_priors": position_priors(con, lk, season, before), "league": league,
           "ref_factor": ref_factor, "ref_note": ref_note, "ref_known": ref_games >= 5, "direct": direct,
           "opp_profiles": opp_profiles}
    props = {fx["home_id"]: player_props(con, cfg, fx, fx["home_id"], away, ctx, news_rows),
             fx["away_id"]: player_props(con, cfg, fx, fx["away_id"], home, ctx, news_rows)}
    for tp in (home, away):
        with_players = con.execute(
            """SELECT COUNT(DISTINCT pm.fixture_id) c FROM player_match pm JOIN fixtures f ON f.id=pm.fixture_id
               WHERE pm.team_id=? AND f.league_key=? AND f.season=? AND f.ts<?""",
            (tp.team_id, lk, season, before)).fetchone()["c"]
        if with_players < tp.games:
            gaps.append(f"{tp.name}: player stats loaded for only {with_players}/{tp.games} matches — "
                        f"props unreliable/missing until sync completes")
    mm = match_model(home, away, league)
    if mm is None:
        gaps.append("Too few matches for the match-market model (needs 20 league / 4 per team)")
    kickoff = datetime.fromisoformat(fx["date_utc"])
    rest = {}
    for tp in (home, away):
        rest[tp.team_id] = (kickoff.date() - datetime.fromisoformat(tp.last_match_date).date()).days \
            if tp.last_match_date else None
    injuries = con.execute("SELECT * FROM injuries WHERE fixture_id=?", (fx["id"],)).fetchall()
    return {"fixture": dict(fx), "home": home, "away": away, "league": league, "referee": ref,
            "ref_note": ref_note, "ref_factor": ref_factor, "motivation": {
                home.team_id: motivation(table, home.team_id, lk), away.team_id: motivation(table, away.team_id, lk)},
            "rest_days": rest, "h2h": h2h(con, home.team_id, away.team_id, before), "lineups": lineups,
            "injuries": injuries, "news": news_rows, "props": props, "match_model": mm, "gaps": gaps,
            "direct": direct}


def save_candidates(con, res: dict):
    fid = res["fixture"]["id"]
    now = datetime.now(timezone.utc).isoformat()
    con.execute("DELETE FROM candidates WHERE fixture_id=?", (fid,))
    mm = res["match_model"]
    if mm:
        for market, sel, line, key in MATCH_CANDIDATES:
            con.execute("INSERT INTO candidates VALUES(?,?,?,?,?,?,?,?,?)",
                        (fid, market, sel, line, 0, mm["probs"][key], mm["confidence"],
                         json.dumps({"reasons": mm["reasons"]}), now))
    for team_props in res["props"].values():
        for e in team_props:
            for m in e["markets"]:
                for line, p in m["lines"].items():
                    con.execute("INSERT INTO candidates VALUES(?,?,?,?,?,?,?,?,?)",
                                (fid, m["market"], "OVER", float(line), e["player_id"], p, m["confidence"],
                                 json.dumps({"player": e["name"], "lambda": m["lambda"], "reasons": m["reasons"],
                                             "gaps": m["gaps"], "p_start": e["p_start"],
                                             "lineup_confirmed": res["lineups"].get(e["team_id"]) is not None}),
                                 now))
    con.commit()

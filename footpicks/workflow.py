"""The five user commands: research, picks, lineups, results, report."""
from __future__ import annotations

import json
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from . import ingest, notes
from .api import AccountBlocked, ApiClient, ApiError
from .config import LEAGUES, Settings, season_for
from .db import meta_get, meta_set
from .obsidian import Vault, link, match_note_name
from .odds import closing_price, latest_prices, pull_api_odds
from .research import research_fixture, save_candidates

MAX_SANE_EDGE = 0.25   # bigger "edges" are almost always bad data / wrong line — flagged, never bet


class Ctx:
    def __init__(self, con, cfg: Settings, api: ApiClient | None, league: str, log=print):
        self.con, self.cfg, self.api, self.league, self.log = con, cfg, api, league, log
        self.vault = None
        if cfg.vault:
            try:
                self.vault = Vault(cfg.vault)
            except FileNotFoundError as e:
                log(f"! {e} — notes will not be written")

    def online(self) -> bool:
        return bool(self.api and self.cfg.api_key)

    def names(self) -> dict:
        return {r["id"]: r["name"] for r in self.con.execute("SELECT id,name FROM teams")}

    def fixtures_on(self, d: str):
        return self.con.execute("SELECT * FROM fixtures WHERE league_key=? AND substr(date_utc,1,10)=? ORDER BY ts",
                                (self.league, d)).fetchall()

    def safe(self, label, fn, *a, **k):
        try:
            return fn(*a, **k)
        except AccountBlocked:
            raise
        except ApiError as e:
            self.log(f"! {label}: {e}")
            return None


# --------------------------------------------------------------------------- research
def research(ctx: Ctx, d: str) -> list[dict]:
    season = season_for(date.fromisoformat(d))
    if ctx.online():
        ctx.log(f"Syncing {LEAGUES[ctx.league]['name']} {season - 1}-{season}…")
        end_ts = int(datetime.fromisoformat(d).replace(tzinfo=timezone.utc).timestamp())
        n_today = ctx.con.execute("SELECT COUNT(*) c FROM fixtures WHERE league_key=? AND substr(date_utc,1,10)=?",
                                  (ctx.league, d)).fetchone()["c"] or 12
        ctx.safe("sync", ingest.sync, ctx.api, ctx.con, ctx.league, season, log=ctx.log, before_ts=end_ts,
                 reserve=2 * n_today + 2)
    else:
        ctx.log("! No API key — using cached data only.")
    fixtures = ctx.fixtures_on(d)
    if not fixtures:
        ctx.log(f"No {LEAGUES[ctx.league]['name']} fixtures on {d} in local data.")
        return []
    names, results = ctx.names(), []
    for fx in fixtures:
        if ctx.online():
            ctx.safe("injuries", ingest.pull_injuries, ctx.api, ctx.con, fx["id"])
            rep = ctx.safe("odds", pull_api_odds, ctx.api, ctx.con, fx["id"])
            if rep is not None and not rep["user_bookmakers"]:
                ctx.log(f"  {names[fx['home_id']]} v {names[fx['away_id']]}: no bet365/Paddy Power odds in API "
                        f"({len(rep['bookmakers'])} other bookmakers) — enter odds manually")
        res = research_fixture(ctx.con, ctx.cfg, fx)
        save_candidates(ctx.con, res)
        note = match_note_name(d, res["home"].name, res["away"].name)
        if ctx.vault:
            prior = notes.prior_notes_for(ctx.vault, res)
            notes.write_research(ctx.vault, res, names, prior)
        n_props = sum(len(e["markets"]) for pl in res["props"].values() for e in pl)
        ctx.log(f"  {res['home'].name} v {res['away'].name}: {n_props} player-market models, "
                f"match model {'yes' if res['match_model'] else 'no'}; gaps: {len(res['gaps'])}")
        results.append({"note": note, "research": res})
    return results


# --------------------------------------------------------------------------- picks
def _paper(ctx: Ctx) -> bool:
    first = meta_get(ctx.con, "first_pick_date")
    if not first:
        return True
    return date.today() < date.fromisoformat(first) + timedelta(days=ctx.cfg.paper_days)


def _stake(conf: str, edge: float) -> float:
    return 2.0 if conf == "high" and edge >= 0.10 else 1.0


def evaluate(ctx: Ctx, fx, write=True) -> dict:
    """Compare our candidate probabilities with user-bookmaker prices. Returns picks, near-misses, needs-odds."""
    cands = ctx.con.execute("SELECT * FROM candidates WHERE fixture_id=?", (fx["id"],)).fetchall()
    prices = latest_prices(ctx.con, fx["id"])
    best: dict = {}
    flagged, needs_odds, misses = [], [], []
    for c in cands:
        det = json.loads(c["details"])
        key = (c["market"], c["selection"], c["line"], c["player_id"])
        label = notes.market_label(c["market"], c["selection"], c["line"], det.get("player"))
        if key not in prices:
            if c["our_prob"] >= 0.35 and c["confidence"] != "low":
                needs_odds.append((label, c["our_prob"], c["player_id"], c["market"], c["selection"], c["line"]))
            continue
        price, bm = prices[key]
        implied = 1 / price
        edge = c["our_prob"] - implied
        row = {"fixture_id": fx["id"], "market": c["market"], "selection": c["selection"], "line": c["line"],
               "player_id": c["player_id"], "bookmaker": bm, "odds_taken": price, "our_prob": c["our_prob"],
               "implied_prob": implied, "edge": edge, "confidence": c["confidence"], "label": label,
               "reasons": det.get("reasons", []) + [f"Odds: {bm} {price} (implied {implied:.1%})"],
               "gaps": det.get("gaps", [])}
        if edge > MAX_SANE_EDGE:
            flagged.append(row)
            continue
        if c["market"].startswith("PLAYER_") and not det.get("lineup_confirmed") and det.get("p_start", 0) < 0.8:
            row["skip"] = "start not likely enough before lineups"
            misses.append(row)
            continue
        need = ctx.cfg.min_edge * (2 if c["confidence"] == "low" else 1)
        if edge < need:
            if edge > 0:
                misses.append(row)
            continue
        # one pick per player-market / per match market (best edge wins)
        gk = (c["market"], c["player_id"]) if c["market"].startswith("PLAYER_") else (c["market"],)
        if gk not in best or edge > best[gk]["edge"]:
            best[gk] = row
    picks = list(best.values())
    if write:
        for p in picks:
            exists = ctx.con.execute("""SELECT id FROM picks WHERE fixture_id=? AND market=? AND selection=? AND line=?
                                        AND player_id=? AND status IN ('OPEN','WON','LOST','VOID')""",
                                     (fx["id"], p["market"], p["selection"], p["line"], p["player_id"])).fetchone()
            if exists:
                p["id"], p["status"] = exists["id"], "existing"
                continue
            if not meta_get(ctx.con, "first_pick_date"):
                meta_set(ctx.con, "first_pick_date", date.today().isoformat())
            p["paper"] = 1 if _paper(ctx) else 0
            p["stake_units"] = _stake(p["confidence"], p["edge"])
            note = "pending lineup confirmation" if p["market"].startswith("PLAYER_") else None
            cur = ctx.con.execute(
                """INSERT INTO picks(fixture_id,created_at,market,selection,line,player_id,bookmaker,odds_taken,our_prob,
                   implied_prob,edge,confidence,stake_units,paper,status,reasoning,note)
                   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'OPEN',?,?)""",
                (fx["id"], datetime.now(timezone.utc).isoformat(), p["market"], p["selection"], p["line"],
                 p["player_id"], p["bookmaker"], p["odds_taken"], p["our_prob"], p["implied_prob"], p["edge"],
                 p["confidence"], p["stake_units"], p["paper"], json.dumps(p["reasons"]), note))
            p["id"], p["status"] = cur.lastrowid, "OPEN"
        ctx.con.commit()
    return {"picks": picks, "flagged": flagged, "needs_odds": sorted(needs_odds, key=lambda x: -x[1]),
            "misses": sorted(misses, key=lambda r: -r["edge"])}


def picks(ctx: Ctx, d: str) -> list[dict]:
    out = []
    names = ctx.names()
    for fx in ctx.fixtures_on(d):
        if not ctx.con.execute("SELECT 1 FROM candidates WHERE fixture_id=? LIMIT 1", (fx["id"],)).fetchone():
            ctx.log(f"{names[fx['home_id']]} v {names[fx['away_id']]}: not researched — run `research {d}` first")
            continue
        ev = evaluate(ctx, fx)
        title = f"{names[fx['home_id']]} v {names[fx['away_id']]}"
        ctx.log(f"\n=== {title} ===")
        if not ev["picks"]:
            ctx.log("NO BET")
        for p in ev["picks"]:
            stored = ctx.con.execute("SELECT * FROM picks WHERE id=?", (p["id"],)).fetchone()
            ctx.log(f"PICK  {p['label']} @ {p['odds_taken']} ({p['bookmaker']}) | ours {p['our_prob']:.1%} "
                    f"implied {p['implied_prob']:.1%} edge {p['edge']:+.1%} | {p['confidence']} | "
                    f"{stored['stake_units']}u{' PAPER' if stored['paper'] else ''}"
                    f"{' (already logged)' if p['status'] == 'existing' else ''}")
            for r in p["reasons"]:
                ctx.log(f"      - {r}")
            if p["gaps"]:
                ctx.log(f"      - Data gaps: {', '.join(p['gaps'])}")
        for f in ev["flagged"]:
            ctx.log(f"CHECK {f['label']} @ {f['odds_taken']}: edge {f['edge']:+.1%} is implausibly large — "
                    "verify odds/line; not bet")
        if ev["needs_odds"]:
            ctx.log("  No bet365/Paddy Power price stored for (fair odds -> min price for edge):")
            for label, p, pid, market, sel, line in ev["needs_odds"][:8]:
                ctx.log(f"    {label}: ours {p:.1%}, fair {1 / p:.2f}, need ≥ {1 / max(p - ctx.cfg.min_edge, 0.01):.2f}"
                        f"  [fp odds add {fx['id']} {market} {sel} {line}" + (f" <price> --player {pid}" if pid else " <price>") + "]")
        if ctx.vault:
            note = match_note_name(d, names[fx["home_id"]], names[fx["away_id"]])
            stored = [dict(r) | {"label": l} for r, l in _picks_with_labels(ctx, fx["id"])]
            reasons = ["no candidate beat the bookmaker price by the required edge"]
            if ev["needs_odds"]:
                reasons.append(f"{len(ev['needs_odds'])} markets have no bet365/Paddy Power price stored")
            _write_picks_into_note(ctx, note, stored, reasons)
        out.append({"fixture": title, **ev})
    if ctx.vault:
        _refresh_picks_log(ctx)
    return out


def _picks_with_labels(ctx, fixture_id):
    rows = ctx.con.execute("""SELECT p.*, pl.name pname FROM picks p LEFT JOIN players pl ON pl.id=p.player_id
                              WHERE fixture_id=? ORDER BY id""", (fixture_id,)).fetchall()
    return [(r, notes.market_label(r["market"], r["selection"], r["line"], r["pname"])) for r in rows]


def _write_picks_into_note(ctx, note_name, stored, reasons):
    p = ctx.vault.path("Matches", note_name)
    if not p.exists():
        return
    txt = p.read_text(encoding="utf-8")
    block = notes.picks_section(stored, reasons)
    s, e = "<!-- footpicks:picks:start -->", "<!-- footpicks:picks:end -->"
    new = f"{s}\n{block}\n{e}"
    if s in txt:
        import re
        txt = re.sub(re.escape(s) + ".*?" + re.escape(e), lambda _: new, txt, flags=re.S)
    else:
        txt = txt.rstrip() + "\n\n" + new + "\n"
    p.write_text(txt, encoding="utf-8")


def _refresh_picks_log(ctx):
    rows = []
    names = ctx.names()
    for r in ctx.con.execute("""SELECT p.*, f.date_utc, f.home_id, f.away_id, pl.name pname FROM picks p
                                JOIN fixtures f ON f.id=p.fixture_id LEFT JOIN players pl ON pl.id=p.player_id
                                ORDER BY p.id""").fetchall():
        rows.append(dict(r) | {"label": notes.market_label(r["market"], r["selection"], r["line"], r["pname"]),
                               "match_note": match_note_name(r["date_utc"][:10], names[r["home_id"]], names[r["away_id"]])})
    notes.picks_log(ctx.vault, rows)


# --------------------------------------------------------------------------- lineups
def lineups(ctx: Ctx, d: str):
    fixtures = ctx.fixtures_on(d)
    if ctx.online() and fixtures:
        ctx.safe("lineups", ingest.pull_details, ctx.api, ctx.con, [f["id"] for f in fixtures], refresh=True, ttl=600)
        for fx in fixtures:
            ctx.safe("injuries", ingest.pull_injuries, ctx.api, ctx.con, fx["id"], refresh=True)
            ctx.safe("odds", pull_api_odds, ctx.api, ctx.con, fx["id"], refresh=True)
    names = ctx.names()
    for fx in ctx.fixtures_on(d):
        res = research_fixture(ctx.con, ctx.cfg, fx)
        save_candidates(ctx.con, res)
        confirmed = {t: lu for t, lu in res["lineups"].items() if lu}
        title = f"{names[fx['home_id']]} v {names[fx['away_id']]}"
        ctx.log(f"\n=== {title}: lineups confirmed for {len(confirmed)}/2 teams ===")
        if ctx.vault:
            notes.write_research(ctx.vault, res, names, notes.prior_notes_for(ctx.vault, res))
        for p, label in _picks_with_labels(ctx, fx["id"]):
            if p["status"] != "OPEN":
                continue
            team_lineup = None
            if p["player_id"]:
                team = ctx.con.execute("""SELECT pm.team_id FROM player_match pm JOIN fixtures f ON f.id=pm.fixture_id
                                          WHERE pm.player_id=? ORDER BY f.ts DESC LIMIT 1""",
                                       (p["player_id"],)).fetchone()
                team_lineup = team["team_id"] if team else None
                lu = confirmed.get(team_lineup)
                if lu is not None and p["player_id"] not in lu:
                    _cancel(ctx, p["id"], "player not in confirmed starting XI")
                    ctx.log(f"CANCEL {label}: not starting")
                    continue
                if lu is None:
                    team_lineup = None
            c = ctx.con.execute("""SELECT * FROM candidates WHERE fixture_id=? AND market=? AND selection=? AND line=?
                                   AND player_id=?""", (fx["id"], p["market"], p["selection"], p["line"],
                                                         p["player_id"])).fetchone()
            if not c:
                _cancel(ctx, p["id"], "no longer modelled after lineup update")
                ctx.log(f"CANCEL {label}: no longer modelled")
                continue
            edge = c["our_prob"] - 1 / p["odds_taken"]
            if edge < ctx.cfg.min_edge:
                _cancel(ctx, p["id"], f"edge fell to {edge:+.1%} after lineup update")
                ctx.log(f"CANCEL {label}: edge now {edge:+.1%}")
                continue
            ctx.con.execute("UPDATE picks SET our_prob=?, edge=?, confidence=?, note=? WHERE id=?",
                            (c["our_prob"], edge, c["confidence"],
                             "lineup confirmed" if team_lineup else p["note"], p["id"]))
            ctx.log(f"KEEP  {label} @ {p['odds_taken']}: ours {c['our_prob']:.1%}, edge {edge:+.1%}, {c['confidence']}")
        ctx.con.commit()
        # new value may appear once lineups are known
        ev = evaluate(ctx, fx)
        for p in ev["picks"]:
            if p.get("status") == "OPEN":
                ctx.log(f"NEW   {p['label']} @ {p['odds_taken']} edge {p['edge']:+.1%}")
    if ctx.vault:
        _refresh_picks_log(ctx)


def _cancel(ctx, pick_id, why):
    ctx.con.execute("UPDATE picks SET status='CANCELLED', note=? WHERE id=?", (why, pick_id))
    ctx.con.commit()


# --------------------------------------------------------------------------- results
def _settle(ctx, p, fx) -> tuple[str, float | None]:
    if p["market"].startswith("PLAYER_"):
        pm = ctx.con.execute("SELECT * FROM player_match WHERE fixture_id=? AND player_id=?",
                             (fx["id"], p["player_id"])).fetchone()
        if not pm:
            return "VOID", None  # did not play — most bookmakers void player props (check your bookmaker's rules)
        val = {"PLAYER_FOULS_COMMITTED": pm["fouls_committed"], "PLAYER_FOULS_DRAWN": pm["fouls_drawn"],
               "PLAYER_SOT": pm["sot"]}[p["market"]]
        return ("WON" if val > p["line"] else "LOST"), val
    hg, ag = fx["home_goals"], fx["away_goals"]
    if p["market"] == "MATCH_RESULT":
        actual = "HOME" if hg > ag else "AWAY" if ag > hg else "DRAW"
        return ("WON" if actual == p["selection"] else "LOST"), None
    if p["market"] == "TOTAL_GOALS":
        tot = hg + ag
        return ("WON" if (tot > p["line"]) == (p["selection"] == "OVER") else "LOST"), tot
    if p["market"] == "BTTS":
        yes = hg > 0 and ag > 0
        return ("WON" if yes == (p["selection"] == "YES") else "LOST"), None
    return "VOID", None


def results(ctx: Ctx, d: str):
    fixtures = ctx.fixtures_on(d)
    if ctx.online() and fixtures:
        ctx.safe("results", ingest.pull_details, ctx.api, ctx.con, [f["id"] for f in fixtures],
                 refresh=any(f["details_loaded"] == 0 for f in fixtures))
    names = ctx.names()
    for fx in ctx.fixtures_on(d):
        title = f"{names[fx['home_id']]} v {names[fx['away_id']]}"
        if fx["status"] not in ingest.FINISHED:
            ctx.log(f"{title}: status {fx['status']} — not finished, nothing settled")
            if fx["status"] in ingest.NOT_PLAYED:
                for p, label in _picks_with_labels(ctx, fx["id"]):
                    if p["status"] == "OPEN":
                        ctx.con.execute("UPDATE picks SET status='VOID', profit=0, note=? WHERE id=?",
                                        (f"match {fx['status']}", p["id"]))
            continue
        ctx.log(f"\n=== {title} {fx['home_goals']}-{fx['away_goals']} ===")
        for p, label in _picks_with_labels(ctx, fx["id"]):
            if p["status"] != "OPEN":
                continue
            status, actual = _settle(ctx, p, fx)
            profit = p["stake_units"] * (p["odds_taken"] - 1) if status == "WON" else \
                -p["stake_units"] if status == "LOST" else 0.0
            close = closing_price(ctx.con, fx["id"], p["market"], p["selection"], p["line"], p["player_id"],
                                  p["bookmaker"], fx["date_utc"])
            ctx.con.execute("UPDATE picks SET status=?, profit=?, closing_odds=? WHERE id=?",
                            (status, profit, close, p["id"]))
            ctx.log(f"{status:5} {label} @ {p['odds_taken']} -> {profit:+.2f}u"
                    + (f" (actual {actual})" if actual is not None else "")
                    + (f", closing {close}" if close else ", no closing odds stored"))
        ctx.con.commit()
        if ctx.vault:
            _post_match_notes(ctx, fx, names)
    if ctx.vault:
        _refresh_picks_log(ctx)


def _post_match_notes(ctx, fx, names):
    v, fid = ctx.vault, fx["id"]
    d = fx["date_utc"][:10]
    note = match_note_name(d, names[fx["home_id"]], names[fx["away_id"]])
    tm = {r["team_id"]: r for r in ctx.con.execute("SELECT * FROM team_match WHERE fixture_id=?", (fid,))}
    for tid, oid in ((fx["home_id"], fx["away_id"]), (fx["away_id"], fx["home_id"])):
        gf, ga = (fx["home_goals"], fx["away_goals"]) if tid == fx["home_id"] else (fx["away_goals"], fx["home_goals"])
        s = tm.get(tid)
        extra = f" · fouls {s['fouls']}, shots {s['shots']} (SOT {s['sot']}), YC {s['yellow']}" if s else ""
        v.append_log("Teams", names[tid], f"fx{fid}", f"- {d} vs {link(names[oid])} {gf}-{ga}{extra} → [[{note}]]")
    if fx["referee"] and len(tm) == 2:
        f = sum(r["fouls"] or 0 for r in tm.values())
        y = sum(r["yellow"] or 0 for r in tm.values())
        v.append_log("Referees", fx["referee"], f"fx{fid}", f"- {d} [[{note}]]: {f} fouls, {y} yellows")
    # players we modelled: log actual vs our expectation (what was learned)
    cands = {(r["player_id"], r["market"]): json.loads(r["details"]) for r in ctx.con.execute(
        "SELECT * FROM candidates WHERE fixture_id=? AND player_id!=0 AND line=0.5", (fid,))}
    for r in ctx.con.execute("""SELECT pm.*, pl.name FROM player_match pm JOIN players pl ON pl.id=pm.player_id
                                WHERE fixture_id=?""", (fid,)):
        if not v.path("Players", r["name"]).exists():
            continue
        exp = {m: cands.get((r["player_id"], m), {}).get("lambda") for m in
               ("PLAYER_FOULS_COMMITTED", "PLAYER_FOULS_DRAWN", "PLAYER_SOT")}
        def fmt(actual, e):
            return f"{actual}" + (f" (exp {e:.1f})" if e is not None else "")
        v.append_log("Players", r["name"], f"fx{fid}",
                     f"- {d} [[{note}]]: {r['minutes']}′, FC {fmt(r['fouls_committed'], exp['PLAYER_FOULS_COMMITTED'])}, "
                     f"FD {fmt(r['fouls_drawn'], exp['PLAYER_FOULS_DRAWN'])}, SOT {fmt(r['sot'], exp['PLAYER_SOT'])}, "
                     f"YC {r['yellow']}")
    v.append_log("Matches", note, "result", f"**Result: {fx['home_goals']}-{fx['away_goals']}**")


# --------------------------------------------------------------------------- report
def report(ctx: Ctx) -> dict:
    rows = ctx.con.execute("SELECT * FROM picks WHERE status IN ('WON','LOST','VOID')").fetchall()
    open_n = ctx.con.execute("SELECT COUNT(*) c FROM picks WHERE status='OPEN'").fetchone()["c"]
    groups = defaultdict(list)
    for r in rows:
        groups[r["market"]].append(r)
        groups["ALL"].append(r)
        groups["ALL (paper)" if r["paper"] else "ALL (real)"].append(r)
    table = {}
    for k, rs in groups.items():
        settled = [r for r in rs if r["status"] != "VOID"]
        staked = sum(r["stake_units"] for r in settled)
        profit = sum(r["profit"] or 0 for r in settled)
        won = sum(r["status"] == "WON" for r in settled)
        clv = [r["odds_taken"] / r["closing_odds"] - 1 for r in settled if r["closing_odds"]]
        table[k] = {"bets": len(settled), "void": len(rs) - len(settled), "won": won, "staked": staked,
                    "profit": profit, "roi": profit / staked if staked else None,
                    "hit_rate": won / len(settled) if settled else None,
                    "avg_clv": sum(clv) / len(clv) if clv else None, "clv_n": len(clv),
                    "avg_edge": sum(r["edge"] for r in settled) / len(settled) if settled else None}
    ctx.log(f"{'Market':26} {'Bets':>4} {'Won':>4} {'Void':>4} {'Staked':>7} {'P/L':>7} {'ROI':>7} {'Hit':>6} "
            f"{'CLV':>7} {'AvgEdge':>7}")
    pct = lambda x: "—" if x is None else f"{x:+.1%}"
    for k in sorted(table, key=lambda k: (not k.startswith("ALL"), k)):
        t = table[k]
        hit = "—" if t["hit_rate"] is None else f"{t['hit_rate']:.0%}"
        ctx.log(f"{k:26} {t['bets']:>4} {t['won']:>4} {t['void']:>4} {t['staked']:>7.1f} {t['profit']:>+7.2f} "
                f"{pct(t['roi']):>7} {hit:>6} "
                f"{pct(t['avg_clv']):>7} {pct(t['avg_edge']):>7}")
    ctx.log(f"Open picks: {open_n}. Paper trading {'ON' if _paper(ctx) else 'OFF'}"
            + (f" (since {meta_get(ctx.con, 'first_pick_date')})" if meta_get(ctx.con, "first_pick_date") else ""))
    if not rows:
        ctx.log("No settled picks yet.")
    return table

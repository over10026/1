"""Command line: python -m footpicks <command> ...  (or ./fp <command>)"""
from __future__ import annotations

import argparse
import sys
from datetime import date

from . import ingest, news, odds
from .api import ApiClient, ApiError
from .config import DEFAULT_LEAGUE, LEAGUES, season_for, settings
from .db import connect
from .workflow import Ctx, lineups, picks, report, research, results


def _date(s: str) -> str:
    if s == "today":
        return date.today().isoformat()
    return date.fromisoformat(s).isoformat()


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="fp", description="Football research & pick system (own calculations only).")
    ap.add_argument("--league", default=DEFAULT_LEAGUE, choices=sorted(LEAGUES))
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("test", help="Check API key, connection, quota and cache")
    s = sub.add_parser("sync", help="Pull season fixtures + details of finished matches into SQLite")
    s.add_argument("--season", type=int)
    s.add_argument("--until", type=_date, help="only load matches before this date")
    for name, h in (("research", "Research all fixtures on a date and write match notes"),
                    ("picks", "Produce picks (or NO BET) from the research"),
                    ("lineups", "Re-check confirmed lineups; update or cancel picks"),
                    ("results", "Log results and closing odds; update notes")):
        sub.add_parser(name, help=h).add_argument("date", type=_date, help="YYYY-MM-DD or 'today'")
    sub.add_parser("report", help="P/L, ROI, hit rate and CLV by market")
    f = sub.add_parser("fixtures", help="List fixtures (ids) on a date")
    f.add_argument("date", type=_date)
    pl = sub.add_parser("players", help="List player ids for a fixture's teams (for manual odds)")
    pl.add_argument("fixture", type=int)
    bk = sub.add_parser("bookmakers", help="Check which bookmakers/markets API-Football has for a fixture")
    bk.add_argument("fixture", type=int)

    o = sub.add_parser("odds", help="Manual odds entry / view")
    osub = o.add_subparsers(dest="ocmd", required=True)
    oa = osub.add_parser("add", help="Add a bookmaker price")
    oa.add_argument("fixture", type=int)
    oa.add_argument("market", choices=list(odds.MARKETS))
    oa.add_argument("selection", help="HOME/DRAW/AWAY, OVER/UNDER, YES/NO")
    oa.add_argument("line", type=float, help="line, e.g. 0.5 / 1.5 / 2.5 (0 for 1X2 and BTTS)")
    oa.add_argument("price", type=float, help="decimal odds")
    oa.add_argument("--player", type=int, default=0)
    oa.add_argument("--bookmaker", default="bet365", choices=["bet365", "paddypower"])
    oa.add_argument("--closing", action="store_true", help="record as closing odds")
    os_ = osub.add_parser("show")
    os_.add_argument("fixture", type=int)

    n = sub.add_parser("news", help="Record late team news from an allowed source")
    nsub = n.add_subparsers(dest="ncmd", required=True)
    na = nsub.add_parser("add")
    na.add_argument("--fixture", type=int)
    na.add_argument("--team", type=int, required=True)
    na.add_argument("--player", type=int)
    na.add_argument("--player-name")
    na.add_argument("--effect", required=True, choices=sorted(news.EFFECTS))
    na.add_argument("--tag", required=True, choices=sorted(news.TAGS))
    na.add_argument("--claim", required=True)
    na.add_argument("--url", required=True)
    na.add_argument("--published", required=True, help="YYYY-MM-DD")
    nl = nsub.add_parser("list")
    nl.add_argument("fixture", type=int)
    return ap


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    cfg = settings()
    con = connect(cfg.db_path)
    api = ApiClient(con, cfg)
    ctx = Ctx(con, cfg, api, args.league)
    try:
        return _run(args, cfg, con, api, ctx) or 0
    except (ApiError, ValueError) as e:
        print(f"Error: {e}", file=sys.stderr)
        return 1
    finally:
        if api.live_calls or api.cache_hits:
            print(f"[API: {api.live_calls} live calls, {api.cache_hits} cache hits, {api.used_today()} used today "
                  f"of {cfg.daily_limit}]")


def _run(args, cfg, con, api, ctx):
    if args.cmd == "test":
        print(f"API key: {'set' if cfg.api_key else 'MISSING (.env API_FOOTBALL_KEY)'}")
        print(f"Obsidian vault: {cfg.vault or 'not set (.env OBSIDIAN_VAULT)'}"
              + ("" if not cfg.vault or ctx.vault else " — folder not found"))
        print(f"Database: {cfg.db_path}")
        n = con.execute("SELECT COUNT(*) c FROM api_cache").fetchone()["c"]
        print(f"Cached responses: {n}")
        if cfg.api_key:
            st = api.status()["response"]
            acct, req = st.get("subscription", {}), st.get("requests", {})
            print(f"Connected. Plan: {acct.get('plan')}, active: {acct.get('active')}, "
                  f"requests today: {req.get('current')}/{req.get('limit_day')}")
            lg = LEAGUES[args.league]
            cov = api.get("leagues", {"id": lg["id"]}, ttl=86400)["response"]
            if cov:
                for s in cov[0]["seasons"][-3:]:
                    c = s.get("coverage", {})
                    fxc = c.get("fixtures", {})
                    print(f"  {lg['name']} {s['year']}: player stats={fxc.get('statistics_players')}, "
                          f"team stats={fxc.get('statistics_fixtures')}, lineups={fxc.get('lineups')}, "
                          f"injuries={c.get('injuries')}, odds={c.get('odds')}")
        return 0
    if args.cmd == "sync":
        season = args.season or season_for(date.today())
        from datetime import datetime, timezone
        until = int(datetime.fromisoformat(args.until).replace(tzinfo=timezone.utc).timestamp()) if args.until else None
        print(ingest.sync(api, con, args.league, season, before_ts=until))
        return 0
    if args.cmd == "research":
        research(ctx, args.date)
    elif args.cmd == "picks":
        picks(ctx, args.date)
    elif args.cmd == "lineups":
        lineups(ctx, args.date)
    elif args.cmd == "results":
        results(ctx, args.date)
    elif args.cmd == "report":
        report(ctx)
    elif args.cmd == "fixtures":
        names = ctx.names()
        for f in ctx.fixtures_on(args.date):
            print(f"{f['id']}  {f['date_utc'][11:16]} UTC  {names[f['home_id']]} v {names[f['away_id']]}  "
                  f"[{f['status']}] ref: {f['referee'] or '—'}")
    elif args.cmd == "players":
        fx = con.execute("SELECT * FROM fixtures WHERE id=?", (args.fixture,)).fetchone()
        if not fx:
            raise ValueError("Unknown fixture id")
        for t in (fx["home_id"], fx["away_id"]):
            print(f"-- {ctx.names()[t]} ({t})")
            for r in con.execute("""SELECT pl.id, pl.name, SUM(pm.minutes) m FROM player_match pm
                                    JOIN players pl ON pl.id=pm.player_id JOIN fixtures f ON f.id=pm.fixture_id
                                    WHERE pm.team_id=? AND f.season=? GROUP BY pl.id ORDER BY m DESC""",
                                 (t, fx["season"])):
                print(f"   {r['id']:>8}  {r['name']}  ({r['m']} min)")
    elif args.cmd == "bookmakers":
        rep = odds.pull_api_odds(api, con, args.fixture)
        print(f"Bookmakers in API-Football for fixture {args.fixture}: {', '.join(rep['bookmakers']) or 'none'}")
        print(f"bet365 present: {'bet365' in rep['user_bookmakers']}; "
              f"Paddy Power present: {'paddypower' in rep['user_bookmakers']}")
        print(f"Markets not mapped (incl. any player props): {', '.join(sorted(rep['unmapped_bets'])) or 'none'}")
    elif args.cmd == "odds":
        if args.ocmd == "add":
            odds.add_manual(con, args.fixture, args.bookmaker, args.market, args.selection, args.price,
                            args.line, args.player, "closing" if args.closing else "snapshot")
            print("Stored.")
        else:
            for k, (price, bm) in sorted(odds.latest_prices(con, args.fixture, user_only=False).items(),
                                         key=lambda kv: str(kv[0])):
                print(f"{k[0]:24} {k[1]:6} {k[2]:>4} player={k[3] or '-':<8} {price:>6} {bm}")
    elif args.cmd == "news":
        if args.ncmd == "add":
            nid = news.add(con, fixture_id=args.fixture, team_id=args.team, player_id=args.player,
                           player_name=args.player_name, effect=args.effect, claim=args.claim, url=args.url,
                           published=args.published, tag=args.tag)
            print(f"Recorded news #{nid}.")
        else:
            fx = con.execute("SELECT * FROM fixtures WHERE id=?", (args.fixture,)).fetchone()
            for r in news.for_fixture(con, args.fixture, (fx["home_id"], fx["away_id"])):
                print(f"[{r['tag']}] {r['effect']} {r['player_name'] or ''}: {r['claim']} — {r['url']} ({r['published']})")
    return 0

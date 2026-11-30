import json
import math

import pytest

from footpicks import ingest, news, odds
from footpicks.api import ApiClient, ApiError, BudgetExceeded
from footpicks.config import Settings
from footpicks.db import connect
from footpicks.models import match_probs, p_over, poisson_pmf
from footpicks.stats import player_profile, referee_profile
from footpicks.workflow import Ctx, lineups, picks, report, research, results
from tests.fake_api import FakeApi

DATE = "2026-12-05"


@pytest.fixture
def env(tmp_path):
    vault = tmp_path / "vault"
    vault.mkdir()
    cfg = Settings(api_key="test-key", vault=str(vault), data_dir=tmp_path / "data", daily_limit=1000,
                   min_interval=0.0)
    con = connect(cfg.db_path)
    fake = FakeApi()
    api = ApiClient(con, cfg, session=fake)
    logs = []
    ctx = Ctx(con, cfg, api, "championship", log=logs.append)
    return {"cfg": cfg, "con": con, "fake": fake, "api": api, "ctx": ctx, "vault": vault, "logs": logs}


# ------------------------------------------------------------------ models
def test_poisson_tail():
    lam = 1.3
    assert p_over(0.5, lam) == pytest.approx(1 - math.exp(-lam))
    assert p_over(1.5, lam) == pytest.approx(1 - math.exp(-lam) * (1 + lam))
    assert sum(poisson_pmf(k, 2.0) for k in range(30)) == pytest.approx(1.0)


def test_match_probs_consistent():
    p = match_probs(1.5, 1.1)
    assert p["HOME"] + p["DRAW"] + p["AWAY"] == pytest.approx(1.0)
    assert p["OVER_2.5"] + p["UNDER_2.5"] == pytest.approx(1.0)
    assert p["HOME"] > p["AWAY"]


# ------------------------------------------------------------------ api/cache
def test_cache_never_requests_twice(env):
    api, fake = env["api"], env["fake"]
    a = api.get("fixtures", {"league": 40, "season": 2025})
    b = api.get("fixtures", {"league": 40, "season": 2025})
    assert a == b
    assert len([c for c in fake.calls if c[0] == "fixtures"]) == 1
    assert api.cache_hits == 1


def test_errors_not_cached_and_budget(env, tmp_path):
    cfg = Settings(api_key="k", data_dir=tmp_path / "d2", daily_limit=1, min_interval=0.0)
    con = connect(cfg.db_path)
    api = ApiClient(con, cfg, session=env["fake"])
    with pytest.raises(ApiError):
        api.get("nonsense")
    assert con.execute("SELECT COUNT(*) c FROM api_cache").fetchone()["c"] == 0
    with pytest.raises(BudgetExceeded):
        api.get("fixtures", {"league": 40, "season": 2025})


def test_missing_key(tmp_path):
    cfg = Settings(api_key=None, data_dir=tmp_path / "d3", min_interval=0.0)
    api = ApiClient(connect(cfg.db_path), cfg, session=FakeApi())
    with pytest.raises(ApiError, match="API_FOOTBALL_KEY"):
        api.get("status")


# ------------------------------------------------------------------ ingest & stats
def test_sync_batches_and_stores(env):
    con, fake, api = env["con"], env["fake"], env["api"]
    ingest.sync(api, con, "championship", 2026, log=lambda *_: None)
    finished = sum(1 for f in fake.fixtures.values() if f["status"] == "FT")
    detail_calls = [c for c in fake.calls if "ids" in c[1]]
    assert len(detail_calls) == math.ceil(finished / 20)
    assert con.execute("SELECT COUNT(*) c FROM fixtures WHERE details_loaded=1").fetchone()["c"] == finished
    # second sync: only the season lists may be re-requested (they're cached for 3h) -> zero calls
    n = len(fake.calls)
    ingest.sync(api, con, "championship", 2026, log=lambda *_: None)
    assert len(fake.calls) == n
    assert ingest.norm_referee("Alan Referee, England") == "A. Referee"
    assert ingest.norm_referee("B. Whistle") == "B. Whistle"


def test_per90_matches_hand_calculation(env):
    con = env["con"]
    ingest.sync(env["api"], con, "championship", 2026, log=lambda *_: None)
    pid, tid = 10005, 100
    rows = con.execute("""SELECT pm.* FROM player_match pm JOIN fixtures f ON f.id=pm.fixture_id
                          WHERE player_id=? AND f.season=2026""", (pid,)).fetchall()
    mins = sum(r["minutes"] for r in rows)
    fd = sum(r["fouls_drawn"] for r in rows)
    before = 1_900_000_000
    pp = player_profile(con, pid, tid, "championship", 2026, before)
    assert pp.minutes == mins
    assert pp.season90["fd"] == pytest.approx(fd * 90 / mins)
    # no look-ahead: a cutoff before the season yields nothing
    early = player_profile(con, pid, tid, "championship", 2026, 1_700_000_000)
    assert early.minutes == 0


def test_referee_profile(env):
    con = env["con"]
    ingest.sync(env["api"], con, "championship", 2026, log=lambda *_: None)
    prof = referee_profile(con, "A. Referee", 2026, 1_900_000_000)
    r = con.execute("""SELECT COUNT(*) n, SUM(tm.fouls) f FROM fixtures fx JOIN team_match tm ON tm.fixture_id=fx.id
                       WHERE fx.referee='A. Referee' AND fx.season=2026 AND fx.status='FT'""").fetchone()
    assert prof[2026]["games"] == r["n"] // 2
    assert prof[2026]["fouls_pg"] == pytest.approx(r["f"] / (r["n"] // 2))
    assert 2025 in prof and prof[2025]["games"] > 0


# ------------------------------------------------------------------ news
def test_news_source_rules(env):
    con = env["con"]
    with pytest.raises(ValueError, match="Blocked"):
        news.add(con, fixture_id=None, team_id=100, player_id=None, player_name=None, effect="OUT", claim="x",
                 url="https://www.forebet.com/en/predictions", published="2026-12-01", tag="CONFIRMED")
    with pytest.raises(ValueError, match="not an allowed"):
        news.add(con, fixture_id=None, team_id=100, player_id=None, player_name=None, effect="OUT", claim="x",
                 url="https://randomblog.example/post", published="2026-12-01", tag="CONFIRMED")
    nid = news.add(con, fixture_id=None, team_id=100, player_id=10003, player_name="P", effect="OUT",
                   claim="ruled out", url="https://www.bbc.co.uk/sport/football/123", published="2026-12-03",
                   tag="RUMOUR")
    assert nid
    rows = con.execute("SELECT * FROM news").fetchall()
    mult, _ = news.availability(rows, 10003, 0.5)
    assert mult == pytest.approx(0.5)   # rumour of OUT only halves availability


# ------------------------------------------------------------------ end to end
def _first_target(env):
    return max(env["fake"].fixtures) - 1


def test_research_writes_notes_and_respects_rules(env):
    ctx, vault, con = env["ctx"], env["vault"], env["con"]
    (vault / "Teams").mkdir(exist_ok=True)
    (vault / "Teams" / "Team A.md").write_text("# Team A\n\n## My notes\n\nPresses high; keeper weak on crosses.\n")
    out = research(ctx, DATE)
    assert len(out) == 2
    for folder in ("Teams", "Players", "Referees", "Matches"):
        assert any((vault / folder).iterdir()), folder
    team_a = (vault / "Teams" / "Team A.md").read_text()
    assert "Presses high" in team_a and "footpicks:auto:start" in team_a
    match = (vault / "Matches" / f"{DATE} Team A v Team B.md").read_text()
    assert "Prior notes from vault" in match and "Presses high" in match
    assert "[[Team B]]" in match
    # injured player excluded from predicted props
    fid = _first_target(env)
    assert not con.execute("SELECT 1 FROM candidates WHERE fixture_id=? AND player_id=?", (fid, 10007)).fetchone()
    # < 450 minutes -> no prop candidates (index 11 plays 20 min/game)
    assert not con.execute("SELECT 1 FROM candidates WHERE player_id=10011").fetchone()
    # re-running research rewrites the auto block but keeps user text once
    research(ctx, DATE)
    assert (vault / "Teams" / "Team A.md").read_text().count("Presses high") == 1


def test_picks_need_edge_and_have_required_fields(env):
    ctx, con = env["ctx"], env["con"]
    research(ctx, DATE)
    fid = _first_target(env)
    c = con.execute("""SELECT * FROM candidates WHERE fixture_id=? AND market='PLAYER_FOULS_DRAWN' AND line=0.5
                       ORDER BY our_prob DESC LIMIT 1""", (fid,)).fetchone()
    p = c["our_prob"]
    # price with clear value and one without
    odds.add_manual(con, fid, "bet365", "PLAYER_FOULS_DRAWN", "OVER", round(1 / (p - 0.12), 2), 0.5, c["player_id"])
    weak = con.execute("""SELECT * FROM candidates WHERE fixture_id=? AND market='PLAYER_SOT' AND line=0.5
                          ORDER BY our_prob DESC LIMIT 1""", (fid,)).fetchone()
    odds.add_manual(con, fid, "paddypower", "PLAYER_SOT", "OVER", round(1 / weak["our_prob"], 2), 0.5, weak["player_id"])
    out = picks(ctx, DATE)
    allp = [p for o in out for p in o["picks"]]
    prop = [x for x in allp if x["market"] == "PLAYER_FOULS_DRAWN"]
    assert prop, env["logs"]
    pk = con.execute("SELECT * FROM picks WHERE market='PLAYER_FOULS_DRAWN'").fetchone()
    assert pk["edge"] >= 0.05 and pk["paper"] == 1 and pk["stake_units"] in (1.0, 2.0)
    assert pk["confidence"] in ("low", "medium", "high")
    assert json.loads(pk["reasoning"]) and pk["implied_prob"] == pytest.approx(1 / pk["odds_taken"])
    assert not con.execute("SELECT 1 FROM picks WHERE market='PLAYER_SOT'").fetchone()
    # every pick clears the edge threshold; API odds also processed (bet365 match markets)
    assert all(x["edge"] >= 0.05 for x in allp)
    # idempotent
    picks(ctx, DATE)
    assert con.execute("SELECT COUNT(*) c FROM picks WHERE market='PLAYER_FOULS_DRAWN'").fetchone()["c"] == 1
    assert (env["vault"] / "Picks" / "Picks Log.md").exists()


def test_lineups_cancel_then_results_and_report(env):
    ctx, con, fake = env["ctx"], env["con"], env["fake"]
    research(ctx, DATE)
    fid = _first_target(env)
    c = con.execute("""SELECT * FROM candidates WHERE fixture_id=? AND market='PLAYER_FOULS_DRAWN' AND line=0.5
                       AND player_id BETWEEN 10000 AND 10099 ORDER BY our_prob DESC LIMIT 1""", (fid,)).fetchone()
    keep = con.execute("""SELECT * FROM candidates WHERE fixture_id=? AND market='PLAYER_FOULS_COMMITTED' AND line=0.5
                          AND player_id BETWEEN 10000 AND 10099 AND player_id!=? ORDER BY our_prob DESC LIMIT 1""",
                       (fid, c["player_id"])).fetchone()
    odds.add_manual(con, fid, "bet365", "PLAYER_FOULS_DRAWN", "OVER", round(1 / (c["our_prob"] - 0.15), 2), 0.5,
                    c["player_id"])
    odds.add_manual(con, fid, "bet365", "PLAYER_FOULS_COMMITTED", "OVER", round(1 / (keep["our_prob"] - 0.15), 2), 0.5,
                    keep["player_id"])
    picks(ctx, DATE)
    assert con.execute("SELECT COUNT(*) c FROM picks WHERE market LIKE 'PLAYER_%'").fetchone()["c"] == 2
    # confirmed lineups: the first player is dropped
    fake.lineup_override[fid] = {c["player_id"]}
    fake.fixtures[fid]["lineups_out"] = True
    lineups(ctx, DATE)
    st = {r["player_id"]: r for r in con.execute("SELECT * FROM picks WHERE market LIKE 'PLAYER_%'")}
    assert st[c["player_id"]]["status"] == "CANCELLED"
    assert st[keep["player_id"]]["status"] in ("OPEN", "CANCELLED")
    # match is played
    for f in fake.fixtures.values():
        if f["status"] == "NS":
            f["status"] = "FT"
    results(ctx, DATE)
    settled = con.execute("SELECT * FROM picks WHERE status IN ('WON','LOST','VOID')").fetchall()
    assert settled
    for r in settled:
        assert r["profit"] is not None
        if r["status"] == "WON":
            assert r["profit"] == pytest.approx(r["stake_units"] * (r["odds_taken"] - 1))
        if r["status"] == "LOST":
            assert r["profit"] == -r["stake_units"]
    table = report(ctx)
    allrow = table["ALL"]
    assert allrow["profit"] == pytest.approx(sum(r["profit"] for r in settled if r["status"] != "VOID"))
    team_note = (env["vault"] / "Teams" / "Team A.md").read_text()
    assert "Match log" in team_note and "fouls" in team_note
    log = (env["vault"] / "Picks" / "Picks Log.md").read_text()
    assert "WON" in log or "LOST" in log


def test_bookmaker_coverage_reports_unmapped(env):
    con, api = env["con"], env["api"]
    research(env["ctx"], DATE)
    rep = odds.pull_api_odds(api, con, _first_target(env), refresh=True)
    assert "bet365" in rep["user_bookmakers"] and "paddypower" not in rep["user_bookmakers"]
    assert "Player Fouls Committed" in rep["unmapped_bets"]


def test_free_plan_falls_back_to_single_fixture_calls(env):
    con, fake, api = env["con"], env["fake"], env["api"]
    fake.no_ids = True
    ingest.sync(api, con, "championship", 2026, log=lambda *_: None)
    finished = sum(1 for f in fake.fixtures.values() if f["status"] == "FT")
    assert con.execute("SELECT COUNT(*) c FROM fixtures WHERE details_loaded=1").fetchone()["c"] == finished
    assert len([c for c in fake.calls if "ids" in c[1]]) == 1          # tried once, remembered
    assert len([c for c in fake.calls if "id" in c[1]]) == finished


def test_sync_keeps_budget_reserve(env, tmp_path):
    cfg = Settings(api_key="k", data_dir=tmp_path / "d4", daily_limit=12, min_interval=0.0)
    con = connect(cfg.db_path)
    fake = FakeApi()
    fake.no_ids = True
    api = ApiClient(con, cfg, session=fake)
    out = ingest.sync(api, con, "championship", 2026, log=lambda *_: None, reserve=5)
    assert api.used_today() == 12 - 5
    assert out["details_pending"] > 0


def test_suspended_account_stops_everything(env, tmp_path):
    from footpicks.api import AccountBlocked
    from tests.fake_api import FakeResponse
    cfg = Settings(api_key="k", data_dir=tmp_path / "d5", min_interval=0.0)
    con = connect(cfg.db_path)
    fake = FakeApi()
    fake.get = lambda *a, **k: (fake.calls.append(a), FakeResponse(
        {"errors": {"access": "Your account is suspended"}, "response": []}))[1]
    ctx = Ctx(con, cfg, ApiClient(con, cfg, session=fake), "championship", log=lambda *_: None)
    with pytest.raises(AccountBlocked):
        research(ctx, DATE)
    assert len(fake.calls) == 1

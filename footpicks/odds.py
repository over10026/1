"""Bookmaker odds: API-Football pull (where available) + manual entry for bet365 / Paddy Power."""
from __future__ import annotations

from datetime import datetime, timezone

from .api import ApiClient
from .config import USER_BOOKMAKERS

MARKETS = {
    "MATCH_RESULT": "Match result (1X2)",
    "TOTAL_GOALS": "Total goals over/under",
    "BTTS": "Both teams to score",
    "PLAYER_FOULS_COMMITTED": "Player fouls committed",
    "PLAYER_FOULS_DRAWN": "Player fouls drawn (won)",
    "PLAYER_SOT": "Player shots on target",
}


def canon_bookmaker(name: str) -> str | None:
    n = name.lower().replace(" ", "")
    for key, aliases in USER_BOOKMAKERS.items():
        if any(a.replace(" ", "") in n for a in aliases):
            return key
    return None


def _parse_bet(bet_name: str, value: str):
    """Map API-Football bet/value to (market, selection, line). Unknown -> None."""
    v = str(value).strip()
    if bet_name == "Match Winner":
        return {"Home": ("MATCH_RESULT", "HOME", 0.0), "Draw": ("MATCH_RESULT", "DRAW", 0.0),
                "Away": ("MATCH_RESULT", "AWAY", 0.0)}.get(v)
    if bet_name == "Goals Over/Under":
        side, _, line = v.partition(" ")
        if side in ("Over", "Under"):
            try:
                return ("TOTAL_GOALS", side.upper(), float(line))
            except ValueError:
                return None
    if bet_name == "Both Teams Score":
        return {"Yes": ("BTTS", "YES", 0.0), "No": ("BTTS", "NO", 0.0)}.get(v)
    return None


def pull_api_odds(api: ApiClient, con, fixture_id: int, kind="snapshot", refresh=False) -> dict:
    """Store all mapped markets from every bookmaker. Returns a coverage report."""
    payload = api.get("odds", {"fixture": fixture_id}, ttl=3600, refresh=refresh)
    now = datetime.now(timezone.utc).isoformat()
    report = {"bookmakers": [], "user_bookmakers": set(), "unmapped_bets": set(), "stored": 0}
    for item in payload["response"]:
        for bm in item.get("bookmakers", []):
            report["bookmakers"].append(bm["name"])
            key = canon_bookmaker(bm["name"])
            if key:
                report["user_bookmakers"].add(key)
            for bet in bm.get("bets", []):
                mapped_any = False
                for val in bet.get("values", []):
                    m = _parse_bet(bet["name"], val["value"])
                    if not m:
                        continue
                    mapped_any = True
                    con.execute("INSERT INTO odds(fixture_id,bookmaker,market,selection,line,player_id,price,source,kind,captured_at)"
                                " VALUES(?,?,?,?,?,0,?,'api',?,?)",
                                (fixture_id, key or bm["name"], *m, float(val["odd"]), kind, now))
                    report["stored"] += 1
                if not mapped_any:
                    report["unmapped_bets"].add(bet["name"])
    con.commit()
    return report


def add_manual(con, fixture_id: int, bookmaker: str, market: str, selection: str, price: float,
               line: float = 0.0, player_id: int = 0, kind: str = "snapshot"):
    market, selection = market.upper(), selection.upper()
    if market not in MARKETS:
        raise ValueError(f"Unknown market {market}. Use one of: {', '.join(MARKETS)}")
    if price <= 1.0:
        raise ValueError("Decimal odds must be > 1.0")
    if market.startswith("PLAYER_") and not player_id:
        raise ValueError("Player markets need --player <api player id>")
    con.execute("INSERT INTO odds(fixture_id,bookmaker,market,selection,line,player_id,price,source,kind,captured_at)"
                " VALUES(?,?,?,?,?,?,?,'manual',?,?)",
                (fixture_id, bookmaker.lower(), market, selection, float(line), int(player_id), float(price), kind,
                 datetime.now(timezone.utc).isoformat()))
    con.commit()


def latest_prices(con, fixture_id: int, user_only=True) -> dict:
    """{(market, selection, line, player_id): (best_price, bookmaker)} from the latest capture per bookmaker."""
    rows = con.execute("""SELECT o.* FROM odds o JOIN (
            SELECT bookmaker, market, selection, line, player_id, MAX(id) mid FROM odds
            WHERE fixture_id=? AND kind!='closing' GROUP BY bookmaker, market, selection, line, player_id) t
            ON t.mid=o.id""", (fixture_id,)).fetchall()
    best: dict = {}
    for r in rows:
        if user_only and r["bookmaker"] not in USER_BOOKMAKERS:
            continue
        k = (r["market"], r["selection"], r["line"], r["player_id"])
        if k not in best or r["price"] > best[k][0]:
            best[k] = (r["price"], r["bookmaker"])
    return best


def closing_price(con, fixture_id, market, selection, line, player_id, bookmaker, kickoff_iso) -> float | None:
    """Explicit closing odds if entered, else the last snapshot captured before kick-off."""
    r = con.execute("""SELECT price FROM odds WHERE fixture_id=? AND market=? AND selection=? AND line=? AND player_id=?
                       AND bookmaker=? AND (kind='closing' OR captured_at<?)
                       ORDER BY (kind='closing') DESC, id DESC LIMIT 1""",
                    (fixture_id, market, selection, line, player_id, bookmaker, kickoff_iso)).fetchone()
    return r["price"] if r else None

"""Synthetic API-Football server (same JSON shapes as v3) for offline tests. Not real data."""
from __future__ import annotations

import math
import random
from datetime import datetime, timedelta, timezone

LEAGUE = 40
TEAMS = [(100 + i, f"Team {chr(65 + i)}") for i in range(6)]
REFS = ["Alan Referee, England", "B. Whistle", "Carl Card, England"]
POS = ["G", "D", "D", "D", "D", "M", "M", "M", "F", "F", "F", "D", "M", "F"]
GRID = ["1:1", "2:1", "2:2", "2:3", "2:4", "3:1", "3:2", "3:3", "4:1", "4:2", "4:3"]


def _pois(rng, lam):
    l, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= rng.random()
        if p <= l:
            return k
        k += 1


class FakeResponse:
    def __init__(self, payload, status=200):
        self._p, self.status_code, self.headers, self.text = payload, status, {"x-ratelimit-requests-remaining": "90"}, ""

    def json(self):
        return self._p


class FakeApi:
    def __init__(self, seed=1):
        self.rng = random.Random(seed)
        self.calls = []
        self.players = {}       # team_id -> list[(pid, name, pos, rates)]
        for tid, _ in TEAMS:
            plist = []
            for j, pos in enumerate(POS):
                pid = tid * 100 + j
                rates = {"fc": 0.6 + 0.15 * j % 1.5, "fd": 0.5 + (j % 5) * 0.4, "sot": 0.1 + (0.5 if pos == "F" else 0.1)}
                plist.append((pid, f"Player {tid}-{j}", pos, rates))
            self.players[tid] = plist
        self.fixtures = {}      # id -> dict(meta)
        fid = 1000
        for season, start in ((2025, datetime(2025, 8, 9, 14, tzinfo=timezone.utc)),
                              (2026, datetime(2026, 8, 8, 14, tzinfo=timezone.utc))):
            rnd = 0
            pairs = [(h, a) for h, _ in TEAMS for a, _ in TEAMS if h != a]
            self.rng.shuffle(pairs)
            for i, (h, a) in enumerate(pairs):
                ko = start + timedelta(days=7 * (i // 3))
                if season == 2026 and ko >= datetime(2026, 12, 1, tzinfo=timezone.utc):
                    break
                self.fixtures[fid] = {"id": fid, "season": season, "home": h, "away": a, "ko": ko,
                                      "ref": REFS[i % 3], "status": "FT", "round": f"Regular Season - {rnd}"}
                fid += 1
        # target fixtures (not started)
        for h, a in ((100, 101), (102, 103)):
            self.fixtures[fid] = {"id": fid, "season": 2026, "home": h, "away": a,
                                  "ko": datetime(2026, 12, 5, 15, tzinfo=timezone.utc), "ref": REFS[0],
                                  "status": "NS", "round": "Regular Season - 20"}
            fid += 1
        self._details = {}
        self.lineup_override = {}   # fixture_id -> set of excluded player ids (for lineups test)

    # ---------------------------------------------------------------- data
    def _team_name(self, tid):
        return dict(TEAMS)[tid]

    def _base(self, f):
        played = f["status"] == "FT"
        d = self._play(f) if played else None
        return {"fixture": {"id": f["id"], "referee": f["ref"], "timezone": "UTC", "date": f["ko"].isoformat(),
                            "timestamp": int(f["ko"].timestamp()), "venue": {"name": "Ground"},
                            "status": {"short": f["status"], "long": "", "elapsed": 90 if played else None}},
                "league": {"id": LEAGUE, "season": f["season"], "round": f["round"]},
                "teams": {"home": {"id": f["home"], "name": self._team_name(f["home"])},
                          "away": {"id": f["away"], "name": self._team_name(f["away"])}},
                "goals": {"home": d["hg"] if d else None, "away": d["ag"] if d else None}}

    def _play(self, f):
        if f["id"] in self._details:
            return self._details[f["id"]]
        rng = random.Random(f["id"])
        hg, ag = _pois(rng, 1.5), _pois(rng, 1.1)
        out = {"hg": hg, "ag": ag, "players": {}, "lineups": {}}
        for tid in (f["home"], f["away"]):
            plist = self.players[tid]
            excluded = self.lineup_override.get(f["id"], set())
            starters = [p for p in plist[:11] if p[0] not in excluded]
            bench = [p for p in plist[11:]] + [p for p in plist[:11] if p[0] in excluded]
            need = 11 - len(starters)
            if need > 0:
                starters += bench[:need]
                bench = bench[need:]
            # player 13 (index 13) rarely plays -> low minutes
            rows = []
            for i, p in enumerate(starters):
                mins = 90 if i < 8 else 70
                rows.append((p, mins, False))
            sub = bench[0]
            rows.append((sub, 20, True))
            pstats = []
            for p, mins, is_sub in rows:
                k = mins / 90
                pstats.append({"player": {"id": p[0], "name": p[1]}, "statistics": [{
                    "games": {"minutes": mins, "position": p[2], "substitute": is_sub},
                    "shots": {"total": _pois(rng, p[3]["sot"] * 2.5 * k), "on": _pois(rng, p[3]["sot"] * k)},
                    "fouls": {"committed": _pois(rng, p[3]["fc"] * k), "drawn": _pois(rng, p[3]["fd"] * k)},
                    "cards": {"yellow": 1 if rng.random() < 0.1 else 0, "red": 0}}]})
            # unused sub
            pstats.append({"player": {"id": bench[-1][0], "name": bench[-1][1]},
                           "statistics": [{"games": {"minutes": None, "substitute": True}}]})
            out["players"][tid] = pstats
            out["lineups"][tid] = starters
        self._details[f["id"]] = out
        return out

    def _full(self, f):
        item = self._base(f)
        lineups, stats, players = [], [], []
        if f["status"] == "FT" or f.get("lineups_out"):
            d = self._play(f)
            for tid in (f["home"], f["away"]):
                lineups.append({"team": {"id": tid, "name": self._team_name(tid)}, "formation": "4-3-3",
                                "coach": {"id": tid + 9000, "name": f"Coach {tid}"},
                                "startXI": [{"player": {"id": p[0], "name": p[1], "pos": p[2], "grid": GRID[i]}}
                                            for i, p in enumerate(d["lineups"][tid])],
                                "substitutes": []})
        if f["status"] == "FT":
            d = self._play(f)
            for tid in (f["home"], f["away"]):
                ps = d["players"][tid]
                tot = lambda path: sum((x["statistics"][0].get(path[0]) or {}).get(path[1]) or 0 for x in ps)
                stats.append({"team": {"id": tid, "name": self._team_name(tid)}, "statistics": [
                    {"type": "Fouls", "value": tot(("fouls", "committed"))},
                    {"type": "Total Shots", "value": tot(("shots", "total"))},
                    {"type": "Shots on Goal", "value": tot(("shots", "on"))},
                    {"type": "Yellow Cards", "value": tot(("cards", "yellow")) or None},
                    {"type": "Red Cards", "value": None}, {"type": "Corner Kicks", "value": 5}]})
                players.append({"team": {"id": tid, "name": self._team_name(tid)}, "players": ps})
        item.update(lineups=lineups, statistics=stats, players=players, events=[])
        return item

    # ---------------------------------------------------------------- routing
    def get(self, url, params=None, headers=None, timeout=None):
        ep = url.rsplit("/", 1)[-1]
        params = params or {}
        self.calls.append((ep, dict(params)))
        if not headers or not headers.get("x-apisports-key"):
            return FakeResponse({"errors": {"token": "missing"}, "response": []})
        if ep == "status":
            return FakeResponse({"errors": [], "response": {"subscription": {"plan": "Free", "active": True},
                                                            "requests": {"current": 1, "limit_day": 100}}})
        if ep == "leagues":
            return FakeResponse({"errors": [], "response": [{"seasons": [{"year": 2026, "coverage": {
                "fixtures": {"statistics_players": True, "statistics_fixtures": True, "lineups": True},
                "injuries": True, "odds": True}}]}]})
        if ep == "fixtures" and "ids" in params and getattr(self, "no_ids", False):
            return FakeResponse({"errors": {"plan": "Free plans do not have access to the Ids parameter."},
                                 "response": []})
        if ep == "fixtures" and "id" in params:
            return FakeResponse({"errors": [], "response": [self._full(self.fixtures[int(params["id"])])]})
        if ep == "fixtures" and "ids" in params:
            ids = [int(x) for x in str(params["ids"]).split("-")]
            assert len(ids) <= 20
            return FakeResponse({"errors": [], "response": [self._full(self.fixtures[i]) for i in ids]})
        if ep == "fixtures":
            items = [self._base(f) for f in self.fixtures.values() if f["season"] == int(params["season"])]
            return FakeResponse({"errors": [], "response": items})
        if ep == "injuries":
            fid = int(params["fixture"])
            f = self.fixtures[fid]
            resp = []
            if fid == max(self.fixtures) - 1:  # first target fixture: one home player out
                p = self.players[f["home"]][7]
                resp.append({"player": {"id": p[0], "name": p[1], "type": "Missing Fixture", "reason": "Knee Injury"},
                             "team": {"id": f["home"], "name": self._team_name(f["home"])}, "fixture": {"id": fid}})
            return FakeResponse({"errors": [], "response": resp})
        if ep == "odds":
            fid = int(params["fixture"])
            return FakeResponse({"errors": [], "response": [{"fixture": {"id": fid}, "bookmakers": [
                {"id": 8, "name": "Bet365", "bets": [
                    {"id": 1, "name": "Match Winner", "values": [{"value": "Home", "odd": "2.10"},
                                                                  {"value": "Draw", "odd": "3.40"},
                                                                  {"value": "Away", "odd": "3.60"}]},
                    {"id": 5, "name": "Goals Over/Under", "values": [{"value": "Over 2.5", "odd": "1.95"},
                                                                      {"value": "Under 2.5", "odd": "1.85"}]},
                    {"id": 8, "name": "Both Teams Score", "values": [{"value": "Yes", "odd": "1.80"},
                                                                      {"value": "No", "odd": "1.95"}]},
                    {"id": 99, "name": "Player Fouls Committed", "values": [{"value": "Someone - Over 0.5", "odd": "1.5"}]}]},
                {"id": 2, "name": "Marathonbet", "bets": []}]}]})
        return FakeResponse({"errors": {"endpoint": "unknown"}, "response": []})

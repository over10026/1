"""API-Football client with a permanent local cache and rate limiting.

Cache policy: each request is cached under (endpoint, params). Data about finished matches never
changes, so it is cached forever (expires_at NULL). Volatile data (upcoming fixtures, odds, lineups
before kick-off, injuries) is cached with a TTL so repeated runs within that window cost nothing.
"""
from __future__ import annotations

import hashlib
import json
import time
from datetime import datetime, timedelta, timezone
from typing import Callable

import requests

from .config import API_BASE, Settings


class ApiError(RuntimeError):
    pass


class BudgetExceeded(ApiError):
    pass


class AccountBlocked(ApiError):
    """Key invalid/missing or account suspended: stop the whole run, never keep calling."""


def _now() -> datetime:
    return datetime.now(timezone.utc)


def cache_key(endpoint: str, params: dict) -> str:
    raw = endpoint + "?" + json.dumps(params, sort_keys=True, default=str)
    return hashlib.sha256(raw.encode()).hexdigest()


class ApiClient:
    def __init__(self, con, cfg: Settings, session: requests.Session | None = None):
        self.con = con
        self.cfg = cfg
        self.session = session or requests.Session()
        self._last_call = 0.0
        self.live_calls = 0
        self.cache_hits = 0

    # ---- budget -------------------------------------------------------
    def used_today(self) -> int:
        r = self.con.execute("SELECT count FROM api_usage WHERE day=?", (_now().date().isoformat(),)).fetchone()
        return r["count"] if r else 0

    def _record_call(self, remaining: int | None):
        day = _now().date().isoformat()
        self.con.execute(
            "INSERT INTO api_usage(day,count,remaining) VALUES(?,1,?) "
            "ON CONFLICT(day) DO UPDATE SET count=count+1, remaining=COALESCE(?,remaining)",
            (day, remaining, remaining),
        )
        self.con.commit()

    # ---- cache --------------------------------------------------------
    def cached(self, endpoint: str, params: dict):
        r = self.con.execute("SELECT response, expires_at FROM api_cache WHERE key=?",
                             (cache_key(endpoint, params),)).fetchone()
        if not r:
            return None
        if r["expires_at"] and r["expires_at"] < _now().isoformat():
            return None
        return json.loads(r["response"])

    def _store(self, endpoint, params, payload, ttl: float | None):
        exp = None if ttl is None else (_now() + timedelta(seconds=ttl)).isoformat()
        self.con.execute(
            "INSERT OR REPLACE INTO api_cache(key,endpoint,params,fetched_at,expires_at,response) "
            "VALUES(?,?,?,?,?,?)",
            (cache_key(endpoint, params), endpoint, json.dumps(params, sort_keys=True),
             _now().isoformat(), exp, json.dumps(payload)),
        )
        self.con.commit()

    # ---- request ------------------------------------------------------
    def get(self, endpoint: str, params: dict | None = None,
            ttl: float | None | Callable[[dict], float | None] = None, refresh: bool = False) -> dict:
        """Return the full API payload ({'response': [...], ...}).

        ttl: None = cache forever; seconds; or a function of the payload returning either.
        """
        params = dict(params or {})
        if not refresh:
            hit = self.cached(endpoint, params)
            if hit is not None:
                self.cache_hits += 1
                return hit
        if not self.cfg.api_key:
            raise ApiError("API_FOOTBALL_KEY is not set. Copy .env.example to .env and add your key.")
        if self.used_today() >= self.cfg.daily_limit:
            raise BudgetExceeded(
                f"Daily API budget used ({self.cfg.daily_limit}). Cached data still works; "
                "re-run tomorrow to continue where it stopped.")
        wait = self.cfg.min_interval - (time.monotonic() - self._last_call)
        if wait > 0:
            time.sleep(wait)
        for attempt in range(3):
            resp = self.session.get(f"{API_BASE}/{endpoint}", params=params,
                                    headers={"x-apisports-key": self.cfg.api_key}, timeout=30)
            self._last_call = time.monotonic()
            remaining = resp.headers.get("x-ratelimit-requests-remaining")
            self._record_call(int(remaining) if remaining and remaining.isdigit() else None)
            self.live_calls += 1
            if resp.status_code == 429:
                time.sleep(61)
                continue
            if resp.status_code in (401, 403):
                raise AccountBlocked(f"HTTP {resp.status_code} from API — check key/account: {resp.text[:200]}")
            if resp.status_code != 200:
                raise ApiError(f"{endpoint} HTTP {resp.status_code}: {resp.text[:300]}")
            payload = resp.json()
            errors = payload.get("errors")
            if errors:
                msg = json.dumps(errors)
                if "rateLimit" in msg or "Too many requests" in msg:
                    time.sleep(61)
                    continue
                if "access" in errors or "token" in errors or "suspended" in msg.lower():
                    raise AccountBlocked(f"API account problem — stopping all calls: {msg}")
                raise ApiError(f"{endpoint} {params}: {msg}")
            t = ttl(payload) if callable(ttl) else ttl
            self._store(endpoint, params, payload, t)
            return payload
        raise ApiError(f"{endpoint}: rate-limited 3 times in a row; try later.")

    def status(self) -> dict:
        """Account status. Not cached (and does not count toward the API's daily quota)."""
        return self.get("status", ttl=0, refresh=True)

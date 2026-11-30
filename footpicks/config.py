"""Configuration: .env loading, leagues, thresholds."""
from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

API_BASE = "https://v3.football.api-sports.io"

# API-Football league ids. Add a league here to support it; everything else is league-agnostic.
LEAGUES = {
    "championship": {"id": 40, "name": "Championship", "country": "England", "teams": 24},
    "league-one": {"id": 41, "name": "League One", "country": "England", "teams": 24},
    "league-two": {"id": 42, "name": "League Two", "country": "England", "teams": 24},
    "scottish-prem": {"id": 179, "name": "Premiership", "country": "Scotland", "teams": 12},
    "premier-league": {"id": 39, "name": "Premier League", "country": "England", "teams": 20},
    "champions-league": {"id": 2, "name": "UEFA Champions League", "country": "World", "teams": 36},
}
DEFAULT_LEAGUE = "championship"

# Table zones used for motivation flags (position ranges, 1-based, inclusive).
ZONES = {
    "championship": {"auto_promotion": (1, 2), "playoffs": (3, 6), "relegation": (22, 24)},
    "league-one": {"auto_promotion": (1, 2), "playoffs": (3, 6), "relegation": (21, 24)},
    "league-two": {"auto_promotion": (1, 3), "playoffs": (4, 7), "relegation": (23, 24)},
    "premier-league": {"europe": (1, 6), "relegation": (18, 20)},
    "scottish-prem": {"europe": (1, 3), "relegation": (11, 12)},
}

# Bookmakers the user bets with. Matched case-insensitively against API-Football bookmaker names.
USER_BOOKMAKERS = {"bet365": ["bet365"], "paddypower": ["paddy power", "paddypower", "paddy"]}

# Sources allowed for late team news. Anything else is rejected by `news add`.
ALLOWED_NEWS_DOMAINS = [
    "bbc.co.uk", "bbc.com", "skysports.com",
    # official club sites and local reporters are added per club in data/allowed_domains.txt
]
# Tipster / prediction sites must never be used as inputs.
BLOCKED_DOMAINS = [
    "forebet", "predictz", "windrawwin", "betensured", "footballpredictions", "zulubet",
    "vitibet", "statarea", "soccervista", "betshoot", "oddschecker.com/tips", "tips",
    "tipster", "prediction", "predictions", "pickswise", "freesupertips", "olbg", "betideas",
]


def _f(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    api_key: str | None = os.getenv("API_FOOTBALL_KEY") or None
    vault: str | None = os.getenv("OBSIDIAN_VAULT") or None
    data_dir: Path = Path(os.getenv("FOOTPICKS_DATA", ROOT / "data"))
    daily_limit: int = int(_f("API_DAILY_LIMIT", 100))
    min_interval: float = _f("API_MIN_INTERVAL", 6.5)
    min_edge: float = _f("MIN_EDGE", 0.05)
    min_minutes: int = int(_f("MIN_PROP_MINUTES", 450))
    paper_days: int = int(_f("PAPER_DAYS", 30))
    rumour_weight: float = 0.5

    @property
    def db_path(self) -> Path:
        return self.data_dir / "footpicks.sqlite"


def settings() -> Settings:
    return Settings()


def season_for(d: date) -> int:
    """European season label = starting year (Aug 2026 – May 2027 -> 2026)."""
    return d.year if d.month >= 7 else d.year - 1

"""Late team news from the web. Every claim must carry a source URL and publish date.

Allowed: official club sites, manager press conferences, BBC Sport, Sky Sports, reputable local
club reporters (add their domains to data/allowed_domains.txt). Tipster / prediction sites are
rejected outright. Unconfirmed reports must be tagged RUMOUR and get half weight.
"""
from __future__ import annotations

from datetime import date, datetime, timezone
from urllib.parse import urlparse

from .config import ALLOWED_NEWS_DOMAINS, BLOCKED_DOMAINS, settings

EFFECTS = {"OUT", "DOUBTFUL", "FIT", "STARTING", "BENCHED", "INFO"}
TAGS = {"CONFIRMED", "RUMOUR"}


def allowed_domains() -> list[str]:
    extra = settings().data_dir / "allowed_domains.txt"
    doms = list(ALLOWED_NEWS_DOMAINS)
    if extra.exists():
        doms += [l.strip().lower() for l in extra.read_text().splitlines() if l.strip() and not l.startswith("#")]
    return doms


def check_url(url: str) -> str:
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.netloc:
        raise ValueError(f"Not a valid URL: {url}")
    host = p.netloc.lower().removeprefix("www.")
    full = (host + p.path).lower()
    for bad in BLOCKED_DOMAINS:
        if bad in full:
            raise ValueError(f"Blocked source ('{bad}'): tipster/prediction content may never be used as input.")
    if not any(host == d or host.endswith("." + d) for d in allowed_domains()):
        raise ValueError(f"{host} is not an allowed news source. If it is an official club site or a reputable "
                         f"local reporter, add the domain to {settings().data_dir / 'allowed_domains.txt'}.")
    return host


def add(con, *, fixture_id: int | None, team_id: int | None, player_id: int | None, player_name: str | None,
        effect: str, claim: str, url: str, published: str, tag: str) -> int:
    effect, tag = effect.upper(), tag.upper()
    if effect not in EFFECTS:
        raise ValueError(f"effect must be one of {sorted(EFFECTS)}")
    if tag not in TAGS:
        raise ValueError("tag must be CONFIRMED or RUMOUR")
    date.fromisoformat(published[:10])  # must be a real date
    host = check_url(url)
    cur = con.execute("""INSERT INTO news(fixture_id,team_id,player_id,player_name,effect,claim,url,domain,published,tag,recorded_at)
                         VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                      (fixture_id, team_id, player_id, player_name, effect, claim, url, host, published[:10], tag,
                       datetime.now(timezone.utc).isoformat()))
    con.commit()
    return cur.lastrowid


def for_fixture(con, fixture_id: int, team_ids: tuple[int, int]) -> list:
    return con.execute("""SELECT * FROM news WHERE fixture_id=? OR (fixture_id IS NULL AND team_id IN (?,?)
                          AND published >= date('now','-10 day')) ORDER BY published DESC, id DESC""",
                       (fixture_id, *team_ids)).fetchall()


def availability(news_rows, player_id: int, rumour_weight: float) -> tuple[float, list]:
    """Multiplier on start probability from news (1.0 = no info). Latest item per player wins."""
    items = [n for n in news_rows if n["player_id"] == player_id]
    if not items:
        return 1.0, []
    n = items[0]
    base = {"OUT": 0.0, "DOUBTFUL": 0.5, "BENCHED": 0.15, "FIT": 1.0, "STARTING": 1.0, "INFO": 1.0}[n["effect"]]
    w = 1.0 if n["tag"] == "CONFIRMED" else rumour_weight
    return 1.0 - w * (1.0 - base), items

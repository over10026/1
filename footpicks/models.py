"""Probability helpers: Poisson tails and a team-goals Poisson match model."""
from __future__ import annotations

import math


def poisson_pmf(k: int, lam: float) -> float:
    if lam <= 0:
        return 1.0 if k == 0 else 0.0
    return math.exp(-lam + k * math.log(lam) - math.lgamma(k + 1))


def p_over(line: float, lam: float) -> float:
    """P(X > line) for half-point lines, e.g. line 0.5 -> P(X >= 1)."""
    need = math.floor(line) + 1
    return 1.0 - sum(poisson_pmf(k, lam) for k in range(need))


def shrink(value: float, n: float, prior: float, k: float) -> float:
    """Bayesian-style shrinkage of a rate toward a prior with pseudo-sample k."""
    return (value * n + prior * k) / (n + k) if (n + k) > 0 else prior


def implied_prob(decimal_odds: float) -> float:
    return 1.0 / decimal_odds


def match_probs(lam_home: float, lam_away: float, max_goals: int = 10) -> dict:
    ph = [poisson_pmf(i, lam_home) for i in range(max_goals + 1)]
    pa = [poisson_pmf(j, lam_away) for j in range(max_goals + 1)]
    out = {"HOME": 0.0, "DRAW": 0.0, "AWAY": 0.0, "BTTS_YES": 0.0}
    totals = [0.0] * (2 * max_goals + 1)
    for i, a in enumerate(ph):
        for j, b in enumerate(pa):
            p = a * b
            out["HOME" if i > j else "AWAY" if j > i else "DRAW"] += p
            if i and j:
                out["BTTS_YES"] += p
            totals[i + j] += p
    s = out["HOME"] + out["DRAW"] + out["AWAY"]
    for k in ("HOME", "DRAW", "AWAY", "BTTS_YES"):
        out[k] /= s
    out["BTTS_NO"] = 1 - out["BTTS_YES"]
    for line in (1.5, 2.5, 3.5):
        over = sum(totals[int(line) + 1:]) / s
        out[f"OVER_{line}"] = over
        out[f"UNDER_{line}"] = 1 - over
    return out

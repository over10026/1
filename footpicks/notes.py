"""Render research into Obsidian notes."""
from __future__ import annotations

from .obsidian import Vault, link, match_note_name
from .odds import MARKETS


def _f(v, d=2):
    return "n/a" if v is None else f"{v:.{d}f}"


def team_auto(tp, mot: str, rest, injuries, news) -> str:
    h, a = tp.home, tp.away
    form = " ".join(r[5] for r in tp.last6) or "n/a"
    lines = [
        "## Current profile",
        f"- Manager: {tp.coach or 'n/a'}" + (f" — **change detected**: {tp.coach_changed}" if tp.coach_changed else ""),
        f"- Usual formation (last 6 lineups): {tp.formation or 'n/a'}",
        f"- Table / motivation: {mot}",
        f"- Form last 6: {form} ({sum(3 if r[5] == 'W' else 1 if r[5] == 'D' else 0 for r in tp.last6)} pts)",
        f"- Home: {h.get('games', 0)} P, {h.get('pts', 0)} pts, GF {h.get('gf', 0)} GA {h.get('ga', 0)} | "
        f"Away: {a.get('games', 0)} P, {a.get('pts', 0)} pts, GF {a.get('gf', 0)} GA {a.get('ga', 0)}",
        f"- xG for/against per game: {_f(tp.xg_for_pg)} / {_f(tp.xg_against_pg)}",
        f"- Fouls committed {_f(tp.fouls_pg)}/g, fouls drawn {_f(tp.fouls_drawn_pg)}/g, "
        f"shots conceded {_f(tp.shots_conceded_pg)}/g, SOT conceded {_f(tp.sot_conceded_pg)}/g "
        f"({tp.stat_games} games with stats)",
        f"- Rest days before next fixture: {rest if rest is not None else 'n/a'} (league games we hold only)",
    ]
    if injuries:
        lines.append("- API-Football injuries/suspensions: " +
                     "; ".join(f"{link(i['player_name'])} ({i['type']}: {i['reason']})" for i in injuries))
    for n in news:
        lines.append(f"- News [{n['tag']}] {n['effect']} {n['player_name'] or ''}: {n['claim']} "
                     f"— [{n['domain']}]({n['url']}) {n['published']}")
    lines.append("\n### Last 6\n| Date | H/A | Opponent | Score | Res |\n|---|---|---|---|---|")
    lines += [f"| {d} | {v} | {link(o)} | {gf}-{ga} | {r} |" for d, v, o, gf, ga, r in tp.last6]
    return "\n".join(lines)


def player_auto(e: dict, team_name: str) -> str:
    s, l6 = e["season90"], e["last6_90"]
    rows = [("Fouls committed", "fc"), ("Fouls drawn", "fd"), ("Shots", "shots"), ("Shots on target", "sot"),
            ("Yellow cards", "yellow")]
    out = [f"Team: {link(team_name)} · Position: {e['position']} · {e['minutes']} min, {e['apps']} apps, "
           f"{e['starts']} starts",
           f"Start likelihood: {e['p_start']:.0%} ({e['start_src']})" + (" · ⚠ rotation risk" if e["rotation_risk"] else ""),
           "", "| Per 90 | Season | Last 6 apps |", "|---|---|---|"]
    out += [f"| {n} | {_f(s.get(k))} | {_f(l6.get(k))} |" for n, k in rows]
    if e.get("skip"):
        out.append(f"\nProps not modelled: {e['skip']}")
    return "\n".join(out)


def referee_auto(name: str, prof: dict, factor: float) -> str:
    out = ["| Season | Games | Fouls/g | Yellows/g | Reds/g |", "|---|---|---|---|---|"]
    for s, v in sorted(prof.items(), reverse=True):
        out.append(f"| {s} | {v['games']} | {_f(v['fouls_pg'], 1)} | {_f(v['yellow_pg'])} | {_f(v['red_pg'])} |")
    out.append(f"\nFoul adjustment factor used in props: x{factor:.2f}")
    return "\n".join(out)


def match_auto(res: dict, names: dict, prior_notes: dict) -> str:
    fx, home, away = res["fixture"], res["home"], res["away"]
    out = [f"**{link(home.name)} v {link(away.name)}** — {fx['date_utc'][:16].replace('T', ' ')} UTC · "
           f"{fx['round']} · {fx['venue'] or ''}",
           f"Referee: {link(fx['referee']) if fx['referee'] else 'not appointed yet'} · fixture id {fx['id']}", ""]
    if res["gaps"]:
        out.append("### ⚠ Data gaps\n" + "\n".join(f"- {g}" for g in res["gaps"]) + "\n")
    if prior_notes:
        out.append("### Prior notes from vault")
        out += [f"- {k}: {v[:400].replace(chr(10), ' ')}" for k, v in prior_notes.items() if v]
        out.append("")
    for tp in (home, away):
        out.append(f"### {tp.name}")
        out.append(team_auto(tp, res["motivation"][tp.team_id], res["rest_days"][tp.team_id],
                             [i for i in res["injuries"] if i["team_id"] == tp.team_id],
                             [n for n in res["news"] if n["team_id"] == tp.team_id]))
        out.append("")
    out.append("### Head to head (low weight)")
    out += [f"- {r['date_utc'][:10]}: {names.get(r['home_id'], r['home_id'])} {r['home_goals']}-{r['away_goals']} "
            f"{names.get(r['away_id'], r['away_id'])}" for r in res["h2h"]] or ["- none in our data"]
    out.append(f"\n### Referee\n{res['ref_note']}")
    mm = res["match_model"]
    if mm:
        p = mm["probs"]
        out.append(f"\n### Match model (our probabilities, confidence {mm['confidence']})")
        out.append(f"Home {p['HOME']:.1%} · Draw {p['DRAW']:.1%} · Away {p['AWAY']:.1%} · "
                   f"O2.5 {p['OVER_2.5']:.1%} · BTTS {p['BTTS_YES']:.1%}")
        out += [f"- {r}" for r in mm["reasons"]]
    out.append("\n### Player props (our probabilities)")
    for tid, plist in res["props"].items():
        out.append(f"\n**{names.get(tid, tid)}**\n")
        out.append("| Player | Pos | Min | Start | FC/90 | FD/90 | SOT/90 | FC o0.5 | FC o1.5 | FD o0.5 | FD o1.5 | SOT o0.5 | Conf |")
        out.append("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
        for e in plist:
            m = {x["market"]: x for x in e["markets"]}

            def pr(mk, line):
                return f"{m[mk]['lines'][line]:.0%}" if mk in m else "—"
            conf = m["PLAYER_FOULS_DRAWN"]["confidence"] if m else (e.get("skip") or "—")
            out.append(f"| {link(e['name'])} | {e['position']} | {e['minutes']} | {e['p_start']:.0%} | "
                       f"{_f(e['season90'].get('fc'))} | {_f(e['season90'].get('fd'))} | {_f(e['season90'].get('sot'))} | "
                       f"{pr('PLAYER_FOULS_COMMITTED', '0.5')} | {pr('PLAYER_FOULS_COMMITTED', '1.5')} | "
                       f"{pr('PLAYER_FOULS_DRAWN', '0.5')} | {pr('PLAYER_FOULS_DRAWN', '1.5')} | "
                       f"{pr('PLAYER_SOT', '0.5')} | {conf} |")
    return "\n".join(out)


def picks_section(picks: list, no_bet_reasons: list[str]) -> str:
    if not picks:
        return "## Picks\n**NO BET**\n" + "\n".join(f"- {r}" for r in no_bet_reasons)
    out = ["## Picks"]
    for p in picks:
        out.append(f"- **{p['label']}** @ {p['odds_taken']} ({p['bookmaker']}) — our {p['our_prob']:.1%} vs implied "
                   f"{p['implied_prob']:.1%}, edge {p['edge']:+.1%}, {p['confidence']} confidence, "
                   f"{p['stake_units']}u{' (paper)' if p['paper'] else ''} — status {p['status']}")
    return "\n".join(out)


def write_research(vault: Vault, res: dict, names: dict, prior_notes: dict):
    fx = res["fixture"]
    for tp in (res["home"], res["away"]):
        vault.write("Teams", tp.name, team_auto(tp, res["motivation"][tp.team_id], res["rest_days"][tp.team_id],
                                                [i for i in res["injuries"] if i["team_id"] == tp.team_id],
                                                [n for n in res["news"] if n["team_id"] == tp.team_id]))
    for tid, plist in res["props"].items():
        for e in plist:
            vault.write("Players", e["name"], player_auto(e, names.get(tid, str(tid))))
    if fx["referee"]:
        vault.write("Referees", fx["referee"], referee_auto(fx["referee"], res["referee"], res["ref_factor"]))
    name = match_note_name(fx["date_utc"][:10], res["home"].name, res["away"].name)
    vault.write("Matches", name, match_auto(res, names, prior_notes), title=name)
    return name


def prior_notes_for(vault: Vault, res: dict) -> dict:
    """Read the user's own notes on teams/referee/key players before writing new research."""
    out = {}
    for tp in (res["home"], res["away"]):
        out[f"Team {tp.name}"] = vault.manual_part("Teams", tp.name)
    if res["fixture"]["referee"]:
        out[f"Referee {res['fixture']['referee']}"] = vault.manual_part("Referees", res["fixture"]["referee"])
    for plist in res["props"].values():
        for e in plist:
            t = vault.manual_part("Players", e["name"])
            if t:
                out[f"Player {e['name']}"] = t
    return {k: v for k, v in out.items() if v and v != "## My notes"}


def picks_log(vault: Vault, rows: list[dict]):
    out = ["| Date | Match | Market | Bookmaker | Odds taken | Closing | CLV | Stake | Paper | Result | P/L |",
           "|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        clv = f"{r['odds_taken'] / r['closing_odds'] - 1:+.1%}" if r["closing_odds"] else "—"
        pl = "" if r["profit"] is None else f"{r['profit']:+.2f}"
        out.append(f"| {r['created_at'][:10]} | [[{r['match_note']}]] | {r['label']} | {r['bookmaker']} | "
                   f"{r['odds_taken']} | {r['closing_odds'] or '—'} | {clv} | {r['stake_units']} | "
                   f"{'yes' if r['paper'] else 'no'} | {r['status']} | {pl} |")
    vault.write("Picks", "Picks Log", "\n".join(out), title="Picks Log")


def market_label(market: str, selection: str, line: float, player: str | None) -> str:
    base = MARKETS.get(market, market)
    if market.startswith("PLAYER_"):
        return f"{player} {base.split('Player ')[-1]} over {line}"
    if market == "TOTAL_GOALS":
        return f"{selection.title()} {line} goals"
    if market == "BTTS":
        return f"BTTS {selection.title()}"
    return f"Match result: {selection.title()}"

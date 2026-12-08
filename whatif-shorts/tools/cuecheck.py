#!/usr/bin/env python3
"""Resolve every wt()/we()/at() word cue in an episode's shots.js and print its context (catches prefix/case mismatches)."""
import json, re, sys
ep = sys.argv[1]
t = json.load(open(f"{ep}/timings.json")); B = {b["id"]: b for b in t["beats"]}
norm = lambda s: re.sub(r"[^a-z0-9']", "", s.lower())
src = open(f"{ep}/shots.js").read()
for b, w, n in sorted(set(re.findall(r"\b(?:wt|we|at)\('(\w+)',\s*'([^']+)'(?:,\s*(\d+))?", src))):
    n = int(n or 0); ws = B[b]["words"]; hits = [i for i, x in enumerate(ws) if norm(x["w"]).startswith(norm(w))]
    if len(hits) <= n: print(f"MISSING {b} {w!r} #{n}"); continue
    i = hits[n]; print(f"{b:10} {w!r:12} #{n} @{ws[i]['s']:6.2f}  ...{' '.join(x['w'] for x in ws[max(0, i - 3):i + 4])}...")

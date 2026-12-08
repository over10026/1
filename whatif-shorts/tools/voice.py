#!/usr/bin/env python3
"""Voiceover + word timings for an episode.

  scratch  EP                 Free local stand-in voice (Kokoro), synthesised beat by beat.
  align    EP AUDIO [--words WORDS.json]
                              Any finished voiceover (e.g. an ElevenLabs download): copies it in
                              and works out beat/word timings. WORDS.json = an ElevenLabs
                              transcript word list ([{text,start,end}, ...]) for exact timings;
                              without it, timings come from pauses in the audio + syllable counts.

Both write EP/voiceover.wav and EP/timings.json, which render.mjs reads.
"""
import argparse, json, re, subprocess, sys
from pathlib import Path
import numpy as np
import soundfile as sf

SR = 24000
MODELS = Path(__file__).resolve().parent.parent / "models"

# ---------------------------------------------------------------- text helpers
END_P = re.compile(r"(\.\.\.|[.?!…])[\"')\]]*$")
MID_P = re.compile(r"[,:;—-][\"')\]]*$")


def syllables(word):
    w = word.lower()
    digits = re.sub(r"\D", "", w)
    if digits:
        return {1: 1.2, 2: 2.0, 3: 3.5, 4: 5.0}.get(len(digits), len(digits) * 1.3)
    w = re.sub(r"[^a-z]", "", w)
    if not w:
        return 0.5
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and not w.endswith(("le", "ee")) and n > 1:
        n -= 1
    return max(1, n)


def phrases_of(words):
    """Split a word list into phrases at punctuation. Returns [(start_idx, end_idx_excl, kind)]."""
    out, start = [], 0
    for i, w in enumerate(words):
        kind = "end" if END_P.search(w) else "mid" if MID_P.search(w) else None
        if kind or i == len(words) - 1:
            out.append((start, i + 1, kind or "end"))
            start = i + 1
    return out


# ---------------------------------------------------------------- audio helpers
def load_mono(path):
    tmp = Path(path).with_suffix(".tmp24k.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), str(tmp)], check=True)
    a, _ = sf.read(tmp, dtype="float32")
    tmp.unlink()
    return a


def find_gaps(a, min_gap=0.09, hop=0.01):
    """Silent stretches -> [(start, end)] seconds, plus (speech_start, speech_end)."""
    n = int(SR * hop)
    frames = a[: len(a) // n * n].reshape(-1, n)
    db = 20 * np.log10(np.sqrt((frames ** 2).mean(1)) + 1e-9)
    loud = np.percentile(db, 95)
    voiced = db > loud - 32
    idx = np.flatnonzero(voiced)
    if not len(idx):
        raise SystemExit("audio is silent")
    s0, s1 = idx[0] * hop, (idx[-1] + 1) * hop
    gaps, run = [], None
    for i in range(idx[0], idx[-1] + 1):
        if not voiced[i]:
            run = i if run is None else run
        elif run is not None:
            if (i - run) * hop >= min_gap:
                gaps.append((run * hop, i * hop))
            run = None
    return gaps, (s0, s1)


def anchor_phrases(phrases, weights, gaps, span):
    """Monotone DP: give each phrase boundary a silent gap (or none) so phrase durations
    best match their syllable weight. Returns phrase (start, end) times."""
    P, G = len(phrases), len(gaps)
    s0, s1 = span
    gap_len = [b - a for a, b in gaps]
    speech = (s1 - s0) - sum(gap_len)
    rate = speech / max(sum(weights), 1e-6)  # seconds per syllable
    cw = np.concatenate([[0], np.cumsum(weights)])
    # node (k, j): boundary k (0..P) placed at gap j; j=-1 start, j=G end
    pos = lambda j, side: s0 if j == -1 else s1 if j == G else gaps[j][side]
    skip_pen = {"end": 6.0, "mid": 1.2}
    INF = 1e18
    best = {(0, -1): (0.0, None)}
    order = [(0, -1)]
    for k in range(1, P + 1):
        js = [G] if k == P else range(G)
        for j in js:
            cand = (INF, None)
            for kp in range(max(0, k - 4), k):
                for jp in ([-1] if kp == 0 else range(max(0, j - 10), min(j, G))):
                    if (kp, jp) not in best or jp >= j:
                        continue
                    dur = pos(j, 0) - pos(jp, 1)
                    used = sum(gap_len[jp + 1 : j]) if j > jp + 1 else 0.0
                    exp = rate * (cw[k] - cw[kp]) + 0.15 * (k - kp - 1)
                    if dur <= 0.05:
                        continue
                    c = best[(kp, jp)][0]
                    c += ((dur - exp) / (0.25 + 0.25 * exp)) ** 2
                    c += sum(skip_pen[phrases[m - 1][2]] for m in range(kp + 1, k))
                    c += 8.0 * used  # long silences inside a phrase are unlikely
                    if k < P:
                        c -= (1.5 if phrases[k - 1][2] == "end" else 0.6) * min(gap_len[j], 0.6)
                    if c < cand[0]:
                        cand = (c, (kp, jp))
            if cand[1] is not None:
                best[(k, j)] = cand
    node = (P, G)
    if node not in best:
        raise SystemExit("alignment failed")
    anchors = []
    while node:
        anchors.append(node)
        node = best[node][1]
    anchors.reverse()
    times = [None] * (P + 1)  # boundary k -> (end of phrase k, start of phrase k+1)
    for (kp, jp), (k, j) in zip(anchors, anchors[1:]):
        a, b = pos(jp, 1), pos(j, 0)
        times[kp] = times[kp] or (a, a)
        times[k] = (b, pos(j, 1))
        for m in range(kp + 1, k):  # unanchored boundaries: interpolate by weight
            t = a + (b - a) * (cw[m] - cw[kp]) / max(cw[k] - cw[kp], 1e-6)
            times[m] = (t, t)
    return [(times[i][1], times[i + 1][0]) for i in range(P)]


def words_in(start, end, words):
    w = [syllables(x) for x in words]
    tot = sum(w)
    out, t = [], start
    for word, wt in zip(words, w):
        d = (end - start) * wt / tot
        out.append({"w": word, "s": round(t, 3), "e": round(t + d, 3)})
        t += d
    return out


def timings_from_audio(a, beats, offset=0.0):
    """Word timings for a list of beats spoken (in order) in audio a."""
    all_words, ph, owner = [], [], []
    for bi, b in enumerate(beats):
        ws = b["text"].split()
        for s, e, kind in phrases_of(ws):
            # beat end is always a hard sentence boundary
            ph.append((len(all_words) + s, len(all_words) + e, "end" if e == len(ws) else kind))
            owner.append(bi)
        all_words += ws
    weights = [sum(syllables(w) for w in all_words[s:e]) for s, e, _ in ph]
    gaps, span = find_gaps(a)
    try:
        spans = anchor_phrases(ph, weights, gaps, span)
    except SystemExit:
        # no usable pauses: spread phrases over the speech span by syllable weight
        tot, t, spans = sum(weights), span[0], []
        for wgt in weights:
            d = (span[1] - span[0]) * wgt / tot
            spans.append((t, t + d)); t += d
        print(f"  note: no pause alignment for beat(s) {', '.join(b['id'] for b in beats)}; used syllable weights")
    out = [[] for _ in beats]
    for (s, e, _), (t0, t1), bi in zip(ph, spans, owner):
        out[bi] += words_in(t0 + offset, t1 + offset, all_words[s:e])
    return out


def timings_from_transcript(words_json, beats):
    """Map an ElevenLabs transcript (word list with times) onto the script words."""
    import difflib
    raw = json.loads(Path(words_json).read_text())
    raw = raw.get("words", raw) if isinstance(raw, dict) else raw
    tw = [w for w in raw if w.get("type", "word") == "word" and w.get("text", "").strip()]
    norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    script = [(bi, w) for bi, b in enumerate(beats) for w in b["text"].split()]
    sm = difflib.SequenceMatcher(None, [norm(w) for _, w in script], [norm(w["text"]) for w in tw], autojunk=False)
    times = [None] * len(script)
    for blk in sm.get_matching_blocks():
        for i in range(blk.size):
            t = tw[blk.b + i]
            times[blk.a + i] = (float(t["start"]), float(t["end"]))
    known = [i for i, t in enumerate(times) if t]
    if len(known) < len(script) * 0.5:
        raise SystemExit(f"transcript matched only {len(known)}/{len(script)} words; check it is this script")
    for i, t in enumerate(times):  # interpolate unmatched words (e.g. numbers spelled differently)
        if t is None:
            lo = max([k for k in known if k < i], default=None)
            hi = min([k for k in known if k > i], default=None)
            a = times[lo][1] if lo is not None else times[hi][0] - 0.3
            b = times[hi][0] if hi is not None else a + 0.3
            n = (hi if hi is not None else i + 1) - (lo if lo is not None else i - 1) - 1
            pos = i - (lo if lo is not None else i - 1)
            times[i] = (a + (b - a) * (pos - 1) / n, a + (b - a) * pos / n)
    out = [[] for _ in beats]
    for (bi, w), (s, e) in zip(script, times):
        out[bi].append({"w": w, "s": round(s, 3), "e": round(e, 3)})
    return out


def trim_silence(a, thresh=0.012, keep=0.03):
    """Cut leading/trailing silence, keeping a few ms so consonants aren't clipped."""
    hop = int(SR * 0.005)
    env = np.array([np.sqrt(np.mean(a[i:i + hop] ** 2)) for i in range(0, max(1, len(a) - hop), hop)])
    loud = np.nonzero(env > thresh)[0]
    if not len(loud):
        return a
    i0 = max(0, loud[0] * hop - int(keep * SR)); i1 = min(len(a), (loud[-1] + 1) * hop + int(keep * 2 * SR))
    return a[i0:i1]


def write_timings(ep, beats, words, duration, audio_name, end_pad=1.0):
    res = []
    for i, (b, ws) in enumerate(zip(beats, words)):
        start = 0.0 if i == 0 else round(ws[0]["s"] - 0.12, 3)
        res.append({"id": b["id"], "label": b.get("label", ""), "start": start, "words": ws})
    total = round(max(duration, res[-1]["words"][-1]["e"]) + end_pad, 3)
    for i, r in enumerate(res):
        r["end"] = res[i + 1]["start"] if i + 1 < len(res) else total
    (ep / "timings.json").write_text(json.dumps({"audio": audio_name, "duration": total, "beats": res}, indent=1))
    print(f"timings.json: {len(res)} beats, {total:.2f}s")


# ---------------------------------------------------------------- commands
def cmd_scratch(ep, spec):
    from kokoro_onnx import Kokoro
    v = spec.get("voice", {})
    k = Kokoro(str(MODELS / "kokoro-v1.0.int8.onnx"), str(MODELS / "voices-v1.0.bin"))
    # Flow: each beat is trimmed to its speech and joined with a short, even gap (per-beat "pause" overrides it).
    # Untrimmed beats left ~0.9-1.0 s of dead air at every join, which made the read sound choppy.
    beat_gap = v.get("beat_gap", 0.3)
    parts, words, t = [], [], 0.0
    for b in spec["beats"]:
        audio, sr = k.create(b.get("say", b["text"]), voice=v.get("scratch_voice", "af_heart"),
                             speed=v.get("scratch_speed", 1.1), lang=v.get("scratch_lang", "en-us"),
                             sentence_pause=v.get("sentence_pause", 0.2), clause_pause=v.get("clause_pause", 0.07))
        if sr != SR:
            raise SystemExit(f"unexpected sample rate {sr}")
        audio = trim_silence(audio.astype(np.float32))
        gap = np.zeros(int(SR * b.get("pause", beat_gap)), dtype=np.float32)
        words += timings_from_audio(audio, [b], offset=t)
        parts += [audio, gap]
        t += (len(audio) + len(gap)) / SR
    full = np.concatenate(parts)
    sf.write(ep / "voiceover.wav", full, SR)
    write_timings(ep, spec["beats"], words, len(full) / SR, "voiceover.wav", spec.get("end_pad", 1.0))


def cmd_align(ep, spec, audio, words_json):
    a = load_mono(audio)
    sf.write(ep / "voiceover.wav", a, SR)
    if words_json:
        words = timings_from_transcript(words_json, spec["beats"])
    else:
        words = timings_from_audio(a, spec["beats"])
    write_timings(ep, spec["beats"], words, len(a) / SR, "voiceover.wav", spec.get("end_pad", 1.0))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["scratch", "align"])
    ap.add_argument("episode")
    ap.add_argument("audio", nargs="?")
    ap.add_argument("--words")
    o = ap.parse_args()
    ep = Path(o.episode)
    spec = json.loads((ep / "script.json").read_text())
    if o.cmd == "scratch":
        cmd_scratch(ep, spec)
    else:
        if not o.audio:
            sys.exit("align needs the voiceover audio file")
        cmd_align(ep, spec, o.audio, o.words)

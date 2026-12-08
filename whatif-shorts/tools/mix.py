#!/usr/bin/env python3
"""Mix voiceover + synthesised SFX (from cues.json) + a light music bed, loudness-normalise
to TikTok level (-14 LUFS), and mux onto the rendered video.

  python3 tools/mix.py episodes/amazon-no-rain [--no-music] [--music-gain 0.13]
"""
import argparse, json, re, subprocess
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter

SR = 48000
RNG = np.random.default_rng(7)


def tt(d):
    return np.arange(int(d * SR)) / SR


def bp(x, lo, hi, order=2):
    b, a = butter(order, [lo / (SR / 2), hi / (SR / 2)], "band")
    return lfilter(b, a, x)


def lp(x, f, order=2):
    b, a = butter(order, f / (SR / 2), "low")
    return lfilter(b, a, x)


def hp(x, f, order=2):
    b, a = butter(order, f / (SR / 2), "high")
    return lfilter(b, a, x)


def noise(d):
    return RNG.standard_normal(int(d * SR))


def env_ad(n, a, d):
    """attack/decay envelope over n samples, a and d in seconds"""
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4))


def sweep(f0, f1, d, shape="exp"):
    t = tt(d)
    f = f0 * (f1 / f0) ** (t / d) if shape == "exp" else f0 + (f1 - f0) * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


# ---------------------------------------------------------------- SFX
def pink(d):
    """Pink-ish noise (-3 dB/oct) via a 3-pole filter: warmer than white noise for air sounds."""
    w = noise(d)
    b = [0.049922035, -0.095993537, 0.050612699, -0.004408786]; a = [1, -2.494956002, 2.017265875, -0.522189400]
    return lfilter(b, a, w)


def whoosh(d=0.55):
    """Air pass-by: pink noise through a rising-then-falling band, panned left to right (returns stereo)."""
    n = pink(d)
    out = np.zeros_like(n)
    seg = int(SR * 0.015)
    for i in range(0, len(n), seg):
        k = i / len(n)
        c = 250 + 1800 * np.sin(np.pi * k) ** 1.6
        out[i:i + seg] = bp(n[max(0, i - 2400):i + seg], c * 0.55, min(c * 1.8, 16000))[-len(n[i:i + seg]):]
    e = np.sin(np.pi * np.linspace(0, 1, len(n)) ** 0.8) ** 2
    m = norm(out * e, 0.8)
    pan_t = np.linspace(-0.7, 0.7, len(m))
    return np.stack([m * np.cos((pan_t + 1) * np.pi / 4), m * np.sin((pan_t + 1) * np.pi / 4)], 1) * 1.3


def pop():
    """Soft bubble blip (used for labels and numbers)."""
    d = 0.16
    t = tt(d)
    f = 620 * (1 + 0.55 * np.exp(-t * 45))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30) + 0.3 * np.sin(2 * np.pi * np.cumsum(2.01 * f) / SR) * np.exp(-t * 50)
    x += 0.12 * hp(noise(d), 4000) * np.exp(-t * 350)
    return norm(x, 0.6)


def tick():
    """Wooden clock tick."""
    d = 0.08
    t = tt(d)
    x = bp(noise(d), 1800, 4200) * np.exp(-t * 260) + 0.5 * np.sin(2 * np.pi * 950 * t) * np.exp(-t * 90)
    return norm(x, 0.5)


def click():
    d = 0.06
    x = hp(noise(d), 2500) * env_ad(int(d * SR), 0.0005, 0.005) + 0.6 * np.sin(2 * np.pi * 1400 * tt(d)) * env_ad(int(d * SR), 0.001, 0.012)
    return norm(x, 0.6)


def zip_():
    d = 0.45
    x = sweep(2400, 160, d) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 38 * tt(d))))
    x = lp(x, 5000) * np.linspace(1, 0, len(x)) ** 0.7
    return norm(x, 0.55)


def impact(d=1.4):
    """Cinematic hit: sub drop + body thump + short noise burst (the reverb send adds the tail)."""
    t = tt(d)
    boom = np.sin(2 * np.pi * np.cumsum(32 + 55 * np.exp(-t * 9)) / SR) * np.exp(-t * 2.6)
    body = lp(noise(d), 900) * np.exp(-t * 14)
    tr = hp(noise(d), 3000) * np.exp(-t * 70)
    return norm(np.tanh(1.6 * boom) * 1.0 + body * 0.55 + tr * 0.2, 0.95)


def wobble():
    d = 0.55
    t = tt(d)
    f = 340 + 60 * np.sin(2 * np.pi * 11 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(len(t), 0.01, 0.25)
    return norm(x, 0.35)


def riser(d):
    t = tt(d)
    k = t / d
    x = 0.5 * bp(noise(d), 800, 6000) * k ** 2 + 0.5 * sweep(180, 900, d) * k ** 1.5
    return norm(x, 0.5)


def count(d):
    out = np.zeros(int(d * SR) + SR // 10)
    i, k = 0.0, 0
    while i < d:
        f = 1400 + 1400 * (i / d)
        b = np.sin(2 * np.pi * f * tt(0.03)) * env_ad(int(0.03 * SR), 0.001, 0.006)
        s = int(i * SR); out[s:s + len(b)] += b
        i += 0.05 - 0.02 * (i / d); k += 1
    return norm(out, 0.4)


def crack():
    d = 1.0
    t = tt(d)
    x = np.zeros(len(t))
    for s in [0, 0.03, 0.07, 0.12, 0.2]:
        n = int(0.09 * SR); i = int(s * SR)
        x[i:i + n] += hp(noise(0.09), 1500) * env_ad(n, 0.0005, 0.02) * (1 - s * 2)
    x += 0.8 * np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t * 3) + 35) / SR) * np.exp(-t * 5)
    return norm(x, 0.95)


def tear():
    """Quick paper flip: a few band-passed noise flutters plus a soft swish."""
    d = 0.35
    x = np.zeros(int(d * SR))
    for i, s0 in enumerate([0, 0.035, 0.075, 0.12]):
        n = int(0.05 * SR); a = int(s0 * SR)
        x[a:a + n] += bp(noise(n / SR), 1800, 7000) * env_ad(n, 0.001, 0.02) * (1 - 0.18 * i)
    sw = bp(noise(d), 600, 3500) * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2
    return norm(x + 0.5 * sw, 0.6)


def down():
    d = 1.0
    x = sweep(620, 110, d) * env_ad(int(d * SR), 0.02, 0.5)
    x += 0.5 * sweep(930, 165, d) * env_ad(int(d * SR), 0.02, 0.4)
    return norm(lp(x, 2500), 0.45)


def ping():
    """Sonar ping: clean sine with a slight droop (the reverb send gives the echo)."""
    d = 1.4
    t = tt(d)
    x = np.sin(2 * np.pi * np.cumsum(1180 - 40 * t) / SR) * env_ad(len(t), 0.003, 0.35)
    return norm(x, 0.5)


def bubbles(d=1.6):
    """Rising bubble chirps."""
    out = np.zeros(int(d * SR) + SR // 4)
    for i in range(int(d * 18)):
        s = int(RNG.uniform(0, d) * SR); dd = RNG.uniform(0.03, 0.08); f0 = RNG.uniform(500, 1400)
        x = sweep(f0, f0 * 2.2, dd) * env_ad(int(dd * SR), 0.004, dd * 0.4)
        out[s:s + len(x)] += x * RNG.uniform(0.3, 1)
    return norm(out, 0.5)


def bell(d=3.2):
    """Struck bell: inharmonic partials with long decays (gravity returns / Earth rings)."""
    t = tt(d)
    f0 = 196.0
    x = np.zeros(len(t))
    for ratio, amp, dec in ((0.5, 0.5, 2.6), (1.0, 1.0, 2.0), (1.183, 0.45, 1.4), (1.506, 0.35, 1.1), (2.0, 0.3, 0.9), (2.514, 0.2, 0.6), (3.011, 0.12, 0.45)):
        x += amp * np.sin(2 * np.pi * f0 * ratio * t + RNG.uniform(0, 6.28)) * np.exp(-t / dec)
    x *= 1 + 0.08 * np.sin(2 * np.pi * 4.5 * t)  # slow beating
    strike = np.zeros(len(t)); m = int(0.03 * SR)
    strike[:m] = bp(noise(0.03), 2000, 8000) * env_ad(m, 0.0005, 0.006)
    return norm(x + 0.6 * strike, 0.6)


def bed(d, kind, fade_in=0.15, fade_out=0.4):
    n = noise(d)
    if kind == "rain":
        x = 0.7 * bp(n, 1500, 9000) + 0.5 * lp(n, 700)
        drops = np.zeros(len(n))
        for _ in range(int(d * 45)):
            i = RNG.integers(0, max(1, len(n) - 2000))
            drops[i:i + 1200] += hp(noise(1200 / SR), 2500) * env_ad(1200, 0.0005, 0.004) * RNG.uniform(0.3, 1)
        x = x + drops * 1.2
        peak = 0.55
    elif kind == "fire":
        x = 0.8 * lp(n, 400)
        cr = np.zeros(len(n))
        for _ in range(int(d * 70)):
            i = RNG.integers(0, max(1, len(n) - 1500))
            cr[i:i + 900] += bp(noise(900 / SR), 1200, 7000) * env_ad(900, 0.0003, 0.003) * RNG.uniform(0.2, 1.4)
        x = x + cr * 2.2
        peak = 0.75
    elif kind == "waves":  # slow surf
        t = np.arange(len(n)) / SR
        swell = 0.55 + 0.45 * np.sin(2 * np.pi * t / 4.2) ** 2
        x = (lp(n, 700) + 0.25 * bp(n, 1500, 6000)) * swell
        peak = 0.6
    else:  # rumble
        x = lp(n, 160, 4)
        peak = 0.8
    e = np.ones(len(n))
    a, r = int(fade_in * SR), int(fade_out * SR)
    e[:a] = np.linspace(0, 1, a); e[-r:] = np.minimum(e[-r:], np.linspace(1, 0, r))
    return norm(x, peak) * e


GAIN = {"whoosh": 0.42, "pop": 0.4, "tick": 0.32, "click": 0.55, "zip": 0.5, "impact": 0.6, "wobble": 0.4, "riser": 0.35,
        "count": 0.35, "crack": 0.65, "down": 0.45, "tear": 0.45, "rain": 0.4, "fire": 0.45, "rumble": 0.45, "bell": 0.5, "waves": 0.35, "ping": 0.35, "bubbles": 0.35}


def make_sfx(c):
    k = c["type"]
    if k == "whoosh": return whoosh()
    if k == "pop": return pop()
    if k == "tick": return tick()
    if k == "click": return click()
    if k == "zip": return zip_()
    if k == "impact": return impact()
    if k == "wobble": return wobble()
    if k == "riser": return riser(max(0.3, c["dur"]))
    if k == "count": return count(c["dur"])
    if k == "crack": return crack()
    if k == "down": return down()
    if k == "tear": return tear()
    if k == "bell": return bell(c.get("dur", 3.2))
    if k == "ping": return ping()
    if k == "bubbles": return bubbles(c.get("dur", 1.6))
    if k in ("rain", "fire", "rumble", "waves"):
        return bed(c["dur"], k, fade_in=c.get("fadeIn", 0.15), fade_out=0.08 if k == "rain" and c["t"] == 0 else 0.5)
    raise ValueError(k)


# ---------------------------------------------------------------- space: pan + reverb
def pan(x, p):
    """Mono -> stereo, constant power. p in [-1, 1]."""
    if x.ndim == 2:
        return x
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def reverb_ir(dur=2.4, seed=3, predelay=0.014):
    """Decorrelated stereo noise tail: bright early, darker late (cheap but smooth hall)."""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    for c in range(2):
        x = r.standard_normal(n) * np.exp(-t * 6.9 / dur)
        dark = lp(x, 2800)
        k = np.exp(-t * 2.5)
        ir[:, c] = x * k + dark * (1 - k)
    ir[: int(predelay * SR)] = 0
    return ir / np.sqrt(np.sum(ir ** 2) / 2)


def reverb(x, ir, wet):
    from scipy.signal import fftconvolve
    out = np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)
    return out * wet


# ---------------------------------------------------------------- music: original, procedural, follows the story
MOODS = {  # chord progressions as MIDI note lists (low to high)
    "curious": [[45, 52, 57, 60, 64, 71], [41, 48, 53, 57, 60, 67], [48, 55, 60, 64, 67, 74], [43, 50, 55, 59, 62, 69]],  # Am9 Fmaj9 Cadd9 G6/9
    "tense": [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [38, 45, 50, 53, 57], [40, 47, 52, 56, 59]],                    # Am F Dm E
    "wonder": [[38, 45, 50, 54, 57, 64], [43, 50, 55, 59, 62, 69], [47, 54, 59, 62, 66, 73], [45, 52, 57, 61, 64, 71]],     # D G Bm A (add9s)
}
_KS = {}


def ks_pluck(midi, d=1.2, bright=0.6):
    """Karplus-Strong plucked string, cached per pitch."""
    key = (midi, d, bright)
    if key in _KS:
        return _KS[key]
    f = 440 * 2 ** ((midi - 69) / 12)
    N = max(2, int(SR / f))
    exc = lp(np.random.default_rng(midi).standard_normal(N), 1500 + 6000 * bright)
    x = np.zeros(int(d * SR)); x[:N] = exc
    dec = 0.996
    a = np.zeros(N + 2); a[0] = 1; a[N] = -0.5 * dec; a[N + 1] = -0.5 * dec
    y = lfilter([1.0], a, x)
    y *= np.minimum(1, (len(y) - np.arange(len(y))) / (0.05 * SR))
    _KS[key] = norm(y, 1.0)
    return _KS[key]


def saw_pad(midi, n, detunes=(-0.09, -0.03, 0.03, 0.09)):
    """Additive band-limited saw stack -> stereo (alternate detuned voices left/right)."""
    t = np.arange(n) / SR
    f0 = 440 * 2 ** ((midi - 69) / 12)
    L = np.zeros(n); R = np.zeros(n)
    for j, det in enumerate(detunes):
        f = f0 * 2 ** (det / 12)
        ph = RNG.uniform(0, 6.28)
        v = sum(np.sin(2 * np.pi * f * h * t + ph * h) / h for h in range(1, 9) if f * h < 9000)
        (L if j % 2 == 0 else R)[:] += v
    return np.stack([L, R], 1)


def score(d, plan, bpm=96, mood="curious"):
    """Music that follows the story. plan = [(t, level)], level 0 silent, 1 pad, 2 + bass and plucks, 3 + drums.
    Changes land on the next bar, except drops to 0, which cut on the beat for drama."""
    beat = 60 / bpm; bar = beat * 4
    chords = MOODS.get(mood, MOODS["curious"])
    n = int(d * SR)
    out = np.zeros((n + SR * 4, 2)); wet = np.zeros_like(out)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)

    def put(x, t0, buf=out, p=0.0):
        i = int(t0 * SR)
        if i >= len(buf): return
        x = pan(x, p); m = min(len(x), len(buf) - i)
        buf[i:i + m] += x[:m]

    plan = sorted(plan) or [(0, 2)]
    def level_at(t):
        lv = plan[0][1]
        for tp, l in plan:
            if t + 1e-6 >= tp: lv = l
        return lv

    nb = int(np.ceil(d / bar)) + 1
    for b in range(nb):
        t0 = b * bar
        lv_bar = level_at(t0)
        ch = chords[b % len(chords)]
        if lv_bar >= 1:  # pad
            m = int((bar + 1.2) * SR)
            pad = sum(saw_pad(x, m) for x in ch[1:4])
            tp = np.arange(m) / SR
            env = np.minimum(1, tp / 0.9) * np.clip((bar + 1.2 - tp) / 1.1, 0, 1)
            pad = np.stack([lp(pad[:, c], 1100 + 500 * np.sin(np.pi * b / 8) ** 2) for c in range(2)], 1) * env[:, None]
            put(pad * 0.034, t0); put(pad * 0.026, t0, wet)
            if b % 2 == 0:  # glimmer: soft high bell on the chord's top note
                tg = np.arange(int(2.5 * SR)) / SR; fg = hz(ch[-1] + 12)
                g = (np.sin(2 * np.pi * fg * tg) + 0.3 * np.sin(2 * np.pi * fg * 2.76 * tg) * np.exp(-tg * 3)) * np.exp(-tg * 1.6)
                put(g * 0.035, t0 + beat * 2, p=0.35); put(g * 0.05, t0 + beat * 2, wet, p=0.35)
        for q in range(4):
            tq = t0 + q * beat
            lv = level_at(tq)
            if lv == 0 or lv_bar == 0:
                continue
            if lv >= 2:  # bass: root, pulsing 8ths with a pumping envelope
                for e in range(2):
                    m = int(beat / 2 * SR); tb = np.arange(m) / SR
                    f = hz(ch[0] - 12)
                    bs = np.tanh(1.5 * (np.sin(2 * np.pi * f * tb) + 0.25 * np.sin(4 * np.pi * f * tb)))
                    bs *= np.minimum(1, tb / 0.02) * np.exp(-tb * 5)
                    put(bs * (0.16 if e == 0 else 0.1), tq + e * beat / 2)
                arp = [ch[2] + 12, ch[3] + 12, ch[4] + 12, ch[3] + 12]  # plucks, 8ths
                for e in range(2):
                    k = q * 2 + e
                    pl = ks_pluck(arp[k % 4], 1.1, 0.5)
                    p = -0.45 if k % 2 == 0 else 0.45
                    put(pl * 0.13, tq + e * beat / 2, p=p); put(pl * 0.09, tq + e * beat / 2, wet, p=p)
            if lv >= 3:  # drums: kick 1 and 3, soft clap 2 and 4, shaker 8ths
                if q % 2 == 0:
                    tk = tt(0.35); kick = np.sin(2 * np.pi * np.cumsum(48 + 110 * np.exp(-tk * 35)) / SR) * np.exp(-tk * 11)
                    put(np.tanh(2 * kick) * 0.3, tq)
                else:
                    tc = tt(0.2); clap = bp(noise(0.2), 900, 3500) * np.exp(-tc * 28)
                    put(clap * 0.07, tq); put(clap * 0.08, tq, wet)
                for e in range(2):
                    sh = hp(noise(0.05), 6500) * env_ad(int(0.05 * SR), 0.004, 0.012)
                    put(sh * (0.035 if e else 0.02), tq + e * beat / 2, p=0.25)
    # silence (level 0) cuts the dry sound with a short ramp; reverb tails still ring out
    g = np.array([1.0 if level_at(i / 100) > 0 else 0.0 for i in range(len(out) * 100 // SR + 1)])
    g = np.repeat(g, SR // 100)[: len(out)]; g = np.pad(g, (0, len(out) - len(g)), constant_values=g[-1])
    r = int(0.03 * SR); g = np.convolve(g, np.ones(r) / r, "same")
    out *= g[:, None]; wet *= g[:, None]
    out = out + reverb(wet, reverb_ir(3.0, seed=11), 0.9)
    out = out[:n]
    fo = int(1.5 * SR)
    out[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return norm(out, 1.0)


# ---------------------------------------------------------------- mixdown
VOICE_CHAIN = ("highpass=f=80,equalizer=f=250:t=q:w=1.1:g=-2.5,equalizer=f=3000:t=q:w=1.0:g=2.5,"
               "deesser=i=0.35,acompressor=threshold=0.1:ratio=3:attack=6:release=120:makeup=2")


def load48(path, af=None):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path)] + (["-af", af] if af else []) + ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def lufs(src, af):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(src), "-af", af + ",ebur128", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", err)[-1])


def loudnorm(src, dst, target=-14.0):
    """Limit SFX peaks, then gain + brickwall to hit the target loudness (TikTok ~ -14 LUFS)."""
    pre = "alimiter=limit=0.5:attack=4:release=80:level=false"
    gain = target - lufs(src, pre)
    for _ in range(3):
        chain = f"{pre},volume={gain:.2f}dB,alimiter=limit=0.7:attack=5:release=60:level=false"
        err = target - lufs(src, chain)
        if abs(err) < 0.2:
            break
        gain += err
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", chain, "-ar", str(SR), str(dst)], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode")
    ap.add_argument("--no-music", action="store_true")
    ap.add_argument("--music-gain", type=float, default=0.14)
    o = ap.parse_args()
    ep = Path(o.episode)
    root = Path(__file__).resolve().parent.parent
    cues = json.loads((ep / "cues.json").read_text())
    tim = json.loads((ep / "timings.json").read_text())
    n = int(cues["duration"] * SR)
    room = reverb_ir(1.6, seed=5)

    # voice: EQ + de-ess + compression, centred, a touch of room
    vo = np.zeros(n)
    v = norm(load48(ep / tim["audio"], VOICE_CHAIN), 0.7)
    vo[: min(n, len(v))] = v[:n]
    vo2 = pan(vo, 0)
    vo2 = vo2 + reverb(vo2, room, 0.05)

    # SFX: panned, with a shared reverb send
    sfx = np.zeros((n + SR * 3, 2))
    music_plan, style = [], {}
    for c in cues["cues"]:
        if c["type"] == "music":
            music_plan.append((c["t"], c.get("level", 2)))
            style.update({k: c[k] for k in ("bpm", "mood") if k in c})
            continue
        x = pan(make_sfx(c), c.get("pan", 0.0)) * GAIN[c["type"]] * c.get("gain", 1)
        i = int(c["t"] * SR)
        m = min(len(x), len(sfx) - i)
        sfx[i:i + m] += x[:m]
    sfx = sfx[:n]
    sfx = sfx + reverb(sfx, room, 0.22)

    # duck music + SFX under the voice
    win = int(0.05 * SR)
    venv = np.sqrt(np.convolve(vo ** 2, np.ones(win) / win, "same"))
    duck = 1 - 0.6 * np.clip(venv / 0.08, 0, 1)
    duck = np.convolve(duck, np.ones(int(0.15 * SR)) / int(0.15 * SR), "same")[:, None]

    if o.no_music:
        mus = np.zeros((n, 2))
    else:
        mus = score(cues["duration"], music_plan, bpm=style.get("bpm", 96), mood=style.get("mood", "curious")) * o.music_gain
    mixd = vo2 + sfx * (0.5 + 0.5 * duck) + mus * duck
    mixd = np.tanh(mixd * 0.9) / 0.9  # soft clip safety
    tmp = ep / "mix_pre.wav"
    sf.write(tmp, mixd.astype(np.float32), SR)
    final = ep / "mix.wav"
    loudnorm(tmp, final)
    tmp.unlink()
    print(f"audio: {final}")

    video = root / "out" / f"{ep.name}_video.mp4"
    if video.exists():
        dst = root / "out" / f"{ep.name}.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(final), "-map", "0:v", "-map", "1:a",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(dst)], check=True)
        print(f"final: {dst}")


if __name__ == "__main__":
    main()

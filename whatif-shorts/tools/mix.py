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
def whoosh(d=0.5):
    n = noise(d)
    out = np.zeros_like(n)
    seg = int(SR * 0.02)
    for i in range(0, len(n), seg):  # band-pass whose centre rises then falls
        k = i / len(n)
        c = 300 + 2500 * np.sin(np.pi * k) ** 1.5
        out[i:i + seg] = bp(n[max(0, i - 2000):i + seg], c * 0.6, min(c * 1.6, 20000))[-len(n[i:i + seg]):]
    e = np.sin(np.pi * np.linspace(0, 1, len(n))) ** 2
    return norm(out * e, 0.8)


def pop():
    d = 0.11
    x = sweep(950, 320, d) * env_ad(int(d * SR), 0.002, 0.03)
    return norm(x, 0.7)


def tick():
    d = 0.05
    x = np.sin(2 * np.pi * 2200 * tt(d)) * env_ad(int(d * SR), 0.001, 0.008) + 0.4 * hp(noise(d), 3000) * env_ad(int(d * SR), 0.0005, 0.004)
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


def impact(d=0.9):
    t = tt(d)
    boom = np.sin(2 * np.pi * np.cumsum(38 + 30 * np.exp(-t * 10)) / SR) * np.exp(-t * 4.5)
    hit = lp(noise(d), 1800) * np.exp(-t * 18)
    tr = hp(noise(d), 4000) * np.exp(-t * 90)
    return norm(boom * 1.0 + hit * 0.5 + tr * 0.25, 0.95)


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
    else:  # rumble
        x = lp(n, 160, 4)
        peak = 0.8
    e = np.ones(len(n))
    a, r = int(fade_in * SR), int(fade_out * SR)
    e[:a] = np.linspace(0, 1, a); e[-r:] = np.minimum(e[-r:], np.linspace(1, 0, r))
    return norm(x, peak) * e


GAIN = {"whoosh": 0.42, "pop": 0.4, "tick": 0.32, "click": 0.55, "zip": 0.5, "impact": 0.6, "wobble": 0.4, "riser": 0.35,
        "count": 0.35, "crack": 0.65, "down": 0.45, "tear": 0.45, "rain": 0.4, "fire": 0.45, "rumble": 0.45, "bell": 0.5}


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
    if k in ("rain", "fire", "rumble"):
        return bed(c["dur"], k, fade_in=c.get("fadeIn", 0.15), fade_out=0.08 if k == "rain" and c["t"] == 0 else 0.5)
    raise ValueError(k)


# ---------------------------------------------------------------- music bed
def music(d, bpm=100):
    """Original loop: i–VI–III–VII in A minor, soft pad + bass + pluck + light drums."""
    beat = 60 / bpm
    bar = beat * 4
    n = int(d * SR)
    out = np.zeros(n + SR * 3)
    chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G (MIDI)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)

    def put(x, t0):
        i = int(t0 * SR)
        if i < len(out):
            out[i:i + len(x)] += x[: len(out) - i]

    nb = int(np.ceil(d / bar))
    for b in range(nb):
        ch = chords[b % 4]
        t0 = b * bar
        # pad: stacked detuned partials, slow swell
        tp = tt(bar + 0.6)
        pad = np.zeros(len(tp))
        for m in ch:
            for det in (-0.12, 0.12):
                f = hz(m + 12) * 2 ** (det / 12)
                for h, amp in ((1, 1), (2, 0.35), (3, 0.15)):
                    pad += amp * np.sin(2 * np.pi * f * h * tp + RNG.uniform(0, 6.28))
        e = np.minimum(1, tp / 0.5) * np.minimum(1, np.maximum(0, (bar + 0.6 - tp) / 0.6))
        put(lp(pad * e, 2200) * 0.05, t0)
        # bass on 1 and 3
        for q in (0, 2):
            tb = tt(beat * 1.8)
            bs = np.sin(2 * np.pi * hz(ch[0] - 24) * tb) + 0.3 * np.sin(2 * np.pi * hz(ch[0] - 12) * tb)
            put(bs * env_ad(len(tb), 0.01, 0.45) * 0.22, t0 + q * beat)
        # pluck arpeggio, 8ths
        arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24]
        for s in range(8):
            tq = tt(0.4)
            f = hz(arp[s % 4])
            pl = (np.sin(2 * np.pi * f * tq) + 0.4 * np.sin(4 * np.pi * f * tq)) * env_ad(len(tq), 0.003, 0.12)
            put(pl * 0.07, t0 + s * beat / 2)
        # drums: soft kick each beat, hat on off-beats
        for q in range(4):
            tk = tt(0.3)
            kick = np.sin(2 * np.pi * np.cumsum(45 + 90 * np.exp(-tk * 30)) / SR) * np.exp(-tk * 14)
            put(kick * 0.35, t0 + q * beat)
            hat = hp(noise(0.06), 7000) * env_ad(int(0.06 * SR), 0.001, 0.015)
            put(hat * 0.06, t0 + q * beat + beat / 2)
    out = out[:n]
    f = int(1.5 * SR)
    out[-f:] *= np.linspace(1, 0, f)
    return out


# ---------------------------------------------------------------- mixdown
def load48(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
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
    ap.add_argument("--music-gain", type=float, default=0.13)
    o = ap.parse_args()
    ep = Path(o.episode)
    root = Path(__file__).resolve().parent.parent
    cues = json.loads((ep / "cues.json").read_text())
    tim = json.loads((ep / "timings.json").read_text())
    n = int(cues["duration"] * SR)

    vo = np.zeros(n)
    v = norm(load48(ep / tim["audio"]), 0.7)
    vo[: min(n, len(v))] = v[:n]

    sfx = np.zeros(n + SR * 3)
    for c in cues["cues"]:
        x = make_sfx(c) * GAIN[c["type"]] * c.get("gain", 1)
        i = int(c["t"] * SR)
        sfx[i:i + len(x)] += x[: len(sfx) - i]
    sfx = sfx[:n]

    # duck music + beds under the voice
    win = int(0.05 * SR)
    venv = np.sqrt(np.convolve(vo ** 2, np.ones(win) / win, "same"))
    duck = 1 - 0.6 * np.clip(venv / 0.08, 0, 1)
    duck = np.convolve(duck, np.ones(int(0.15 * SR)) / int(0.15 * SR), "same")

    mus = np.zeros(n) if o.no_music else music(cues["duration"]) * o.music_gain
    mixd = vo + sfx * (0.55 + 0.45 * duck) + mus * duck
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

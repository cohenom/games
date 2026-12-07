"""Synthesize the Claude Wrapped soundtrack: 120 BPM, A minor, 70 s.

Scene cuts fall every 2 s (one bar), so drums, whooshes and chord changes
line up with the visuals. Pure numpy, no samples.
"""
import wave
import numpy as np

SR = 44100
BPM = 120
BEAT = 60 / BPM
BAR = BEAT * 4
DUR = 70.0
N = int(SR * DUR)
CUTS = [6, 12, 18, 24, 32, 38, 44, 50, 56, 62]   # scene transitions (s)
DROP, OUTRO = 6.0, 62.0

rng = np.random.default_rng(7)
mixL = np.zeros(N)
mixR = np.zeros(N)


def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    mixL[i:i + len(sig)] += sig * (1 - max(0, pan))
    mixR[i:i + len(sig)] += sig * (1 + min(0, pan))


def lowpass(x, cutoff):
    """One-pole low-pass via FFT (offline, zero-phase-ish brick-ish slope)."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / cutoff) ** 4)
    return np.fft.irfft(X, len(x))


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def saw(freq, n, detune=0.0):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, 14):
        out += np.sin(2 * np.pi * freq * (1 + detune) * k * t) / k
    return out * 0.6


def note(m):
    return 440 * 2 ** ((m - 69) / 12)


# ---- instruments ----------------------------------------------------------
def kick():
    n = int(.45 * SR)
    t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7) + 0.3 * np.exp(-t * 300) * rng.standard_normal(n) * 0.2


def clap():
    n = int(.3 * SR)
    noise = rng.standard_normal(n)
    noise = noise - lowpass(noise, 900)
    e = np.zeros(n)
    for o in (0, .011, .022):
        i = int(o * SR)
        e[i:] += env(n - i, .001, .06 if o == .022 else .012)
    return noise * e * .5


def hat(open_=False):
    n = int((.25 if open_ else .06) * SR)
    noise = rng.standard_normal(n)
    noise = noise - lowpass(noise, 7000)
    return noise * env(n, .001, .09 if open_ else .018) * .35


def pluck(freq, dur=.25):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * freq * t) + .35 * np.sin(4 * np.pi * freq * t) + .15 * np.sign(np.sin(2 * np.pi * freq * t))
    return s * env(n, .002, .09)


def whoosh(length=.9):
    n = int(length * SR)
    noise = rng.standard_normal(n)
    t = np.linspace(0, 1, n)
    # sweep: blend of a dark and a bright copy
    dark, bright = lowpass(noise, 600), lowpass(noise, 6000)
    s = dark * (1 - t) + bright * t
    shape = np.sin(np.pi * t) ** 2
    return s * shape * .25


def riser(length):
    n = int(length * SR)
    t = np.linspace(0, 1, n)
    noise = rng.standard_normal(n)
    s = lowpass(noise, 300) * (1 - t) + lowpass(noise, 8000) * t
    tone = np.sin(2 * np.pi * np.cumsum(200 + 900 * t ** 2) / SR) * .15
    return (s * .25 + tone) * t ** 2


# chords: Am  F  C  G   (one per bar)
PROG = [(57, 60, 64), (53, 57, 60), (48, 55, 60), (55, 59, 62)]
ROOTS = [45, 41, 48, 43]

bars = int(DUR / BAR)
for b in range(bars):
    t0 = b * BAR
    ci = b % 4
    full = DROP <= t0 < OUTRO
    # pad (whole bar, soft attack)
    n = int(BAR * SR) + int(.6 * SR)
    pad = np.zeros(n)
    for m in PROG[ci]:
        pad += saw(note(m + 12), n, .004) + saw(note(m + 12), n, -.005)
    pad = lowpass(pad, 1400 if full else 900)
    tt = np.arange(n) / SR
    pad *= np.minimum(1, tt / .25) * np.minimum(1, (n / SR - tt) / .6)
    add(pad, t0, .045, -.2)
    add(pad, t0, .045, .2)

    # arp: 16ths over chord tones
    tones = list(PROG[ci]) + [PROG[ci][1] + 12]
    for s in range(16):
        if not full and s % 2:
            continue
        m = tones[[0, 1, 2, 3, 2, 1, 3, 2][s % 8]] + 12
        add(pluck(note(m), .22), t0 + s * BEAT / 4, .07 if full else .05, .35 if s % 2 else -.35)

    if full:
        for k in range(4):
            bt = t0 + k * BEAT
            add(kick(), bt, .9)
            if k in (1, 3):
                add(clap(), bt, .55)
            add(hat(), bt + BEAT / 2, .5, .25)
            add(hat(), bt + BEAT / 4, .18, -.25)
            add(hat(), bt + 3 * BEAT / 4, .18, -.25)
            # bass: 8ths on the root with octave pops
            for e in range(2):
                bn = int(BEAT / 2 * SR)
                f = note(ROOTS[ci] - 12 + (12 if (k == 3 and e == 1) else 0))
                bs = lowpass(saw(f, bn), 500) * env(bn, .004, .18)
                add(bs, bt + e * BEAT / 2, .35)
        add(hat(True), t0 + BAR - BEAT / 2, .35)

# sidechain-style ducking on everything except kick, keyed on beats in the groove
duck = np.ones(N)
for b in np.arange(DROP, OUTRO, BEAT):
    i = int(b * SR)
    n = min(int(.3 * SR), N - i)
    duck[i:i + n] *= 1 - .45 * np.exp(-np.arange(n) / SR / .08)
mixL *= duck
mixR *= duck
# re-add kicks un-ducked (they were ducked above along with everything else)
for b in np.arange(DROP, OUTRO, BEAT):
    add(kick(), b, .25)

# transitions
add(riser(4.0), DROP - 4.0, .9)
for c in CUTS:
    add(whoosh(), c - .45, 1.0, .0)
    if c != DROP:
        add(kick(), c, .4)
# final impact + ring-out chord
n = int(8 * SR)
ring = sum(saw(note(m + 12), n, d) for m in PROG[0] for d in (.003, -.004))
ring = lowpass(ring, 1100) * np.exp(-np.arange(n) / SR / 2.2)
add(ring, OUTRO, .05)

# master: fade in/out, soft clip, normalize
t = np.arange(N) / SR
fade = np.minimum(1, t / .4) * np.clip((DUR - t) / 1.5, 0, 1)
L, R = np.tanh(mixL * fade * 1.3), np.tanh(mixR * fade * 1.3)
peak = max(np.abs(L).max(), np.abs(R).max())
L, R = L / peak * .89, R / peak * .89
data = (np.stack([L, R], 1) * 32767).astype('<i2')

with wave.open('music.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(data.tobytes())
print('wrote music.wav', DUR, 's')

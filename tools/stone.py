"""Plaster and honed limestone, made from noise. R,G = surface tilt, B = tone. Tileable.

    pip install -r tools/requirements.txt
    python tools/stone.py [out dir]              public/tex unless you name another folder"""

import os
import sys
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/tex'
os.makedirs(OUT, exist_ok=True)
N = 1024
rng = np.random.default_rng(7)
fx = np.fft.fftfreq(N) * N
X, Y = np.meshgrid(fx, fx)


def noise(p, lo, hi, ax=1, ay=1):
    r = np.hypot(X * ax, Y * ay)
    r[0, 0] = 1
    s = r ** (-p) * (1 - np.exp(-((r / lo) ** 2))) * np.exp(-((r / hi) ** 2))
    v = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * s).real
    return v / v.std()


def pack(h, tone, k, f):
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1)
    gy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    s = k / np.hypot(gx, gy).std()
    im = np.stack([np.clip(0.5 + gx * s, 0, 1), np.clip(0.5 + gy * s, 0, 1), np.clip(tone, 0, 1)], -1)
    Image.fromarray((im * 255).round().astype(np.uint8)).save(f, quality=82, method=6)


trowel = noise(1.9, 2, 34, 1, 2.0) + noise(1.9, 2, 34, 2.0, 1) * 0.8
fine = noise(0.9, 40, 300)
pits = np.minimum(noise(0.8, 30, 160) + 2.5, 0)
sweep = noise(2.2, 1, 26, 1, 1.6)
pack(
    trowel + fine * 0.035 + pits * 0.35,
    0.5 + 0.10 * sweep + 0.035 * noise(1.2, 8, 120) + 0.02 * fine + 0.10 * pits,
    0.11,
    f'{OUT}/plaster.webp',
)
sp = noise(0.4, 80, 400)
bed = noise(1.5, 2, 120, 0.5, 2.4)
shell = np.maximum(noise(0.8, 30, 160) - 1.5, 0)
pack(
    sp * 0.12 + shell * 0.4,
    0.5 + 0.075 * bed + 0.035 * sp - 0.10 * shell + 0.05 * noise(1.8, 1, 20),
    0.035,
    f'{OUT}/stone.webp',
)

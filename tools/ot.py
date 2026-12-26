"""Optimal transport: which way must every sample of an even sheet of sunlight bend so that together they draw the picture?
Back-and-forth method (Jacobs and Leger, 2020). The map is the gradient of one scalar, so it can also be read as the relief of a pane.

    npm run targets                              draws the pictures into targets/
    pip install -r tools/requirements.txt
    python tools/ot.py targets public/maps       solves all of them, or add names to solve only some

It also writes targets/_<name>.png, the light that the solution throws, to compare with the picture."""

import sys
import os
import json
import gzip
import numpy as np
from numba import njit, prange
from scipy.fft import dctn, idctn
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

# how bright the wall stays around each picture, 0 to 1; more makes the solve easier and the contrast lower
BG = {
    'name': 0.10,
    'name-tall': 0.10,
    'lens': 0.09,
    'list4': 0.05,
    'list3': 0.05,
    'docs': 0.10,
    'docs-tall': 0.10,
    'tally': 0.06,
    'tally-tall': 0.06,
    'pools': 0.035,
    'pools-tall': 0.035,
    'talk': 0.10,
}


@njit(fastmath=True, parallel=True, cache=True)
def legendre_rows(f, x):  # g[j] = min_i (x_i-x_j)^2/2 - f[i], per row, by lower envelope of parabolas
    m, n = f.shape
    g = np.empty_like(f)
    for r in prange(m):
        v = np.empty(n, np.int64)
        z = np.empty(n + 1)
        k = 0
        v[0] = 0
        z[0] = -1e30
        z[1] = 1e30
        h = -f[r]
        for q in range(1, n):
            while True:
                p = v[k]
                s = ((2 * h[q] + x[q] * x[q]) - (2 * h[p] + x[p] * x[p])) / (2 * (x[q] - x[p]))
                if s <= z[k] and k > 0:
                    k -= 1
                else:
                    break
            k += 1
            v[k] = q
            z[k] = s
            z[k + 1] = 1e30
        k = 0
        for q in range(n):
            while z[k + 1] < x[q]:
                k += 1
            d = x[q] - x[v[k]]
            g[r, q] = d * d / 2 + h[v[k]]
    return g


def ctrans(f, x, y):  # min over both axes of |x-y|^2/2 - f
    a = legendre_rows(f, x)
    return legendre_rows(np.ascontiguousarray(-a.T), y).T.copy()


@njit(fastmath=True, cache=True)
def push(phi, mu, h):  # push density mu through x - grad phi, splitting stretched cells
    ny, nx = phi.shape
    out = np.zeros_like(phi)
    gx = np.zeros((ny + 1, nx + 1))
    gy = np.zeros((ny + 1, nx + 1))
    for j in range(ny + 1):
        for i in range(nx + 1):
            a = min(max(i, 0), nx - 1)
            b = max(i - 1, 0)
            c = min(j, ny - 1)
            d = max(j - 1, 0)
            if 0 < i < nx:
                gx[j, i] = 0.5 * (phi[c, a] - phi[c, b] + phi[d, a] - phi[d, b]) / h
            if 0 < j < ny:
                gy[j, i] = 0.5 * (phi[c, a] - phi[d, a] + phi[c, b] - phi[d, b]) / h
    for j in range(ny):
        for i in range(nx):
            m = mu[j, i]
            if m <= 0:
                continue
            sx = 1 - min(gx[j, i + 1] - gx[j, i], gx[j + 1, i + 1] - gx[j + 1, i]) / h
            sy = 1 - min(gy[j + 1, i] - gy[j, i], gy[j + 1, i + 1] - gy[j, i + 1]) / h
            nxs = min(max(int(np.ceil(abs(sx) * 1.5)), 1), 60)
            nys = min(max(int(np.ceil(abs(sy) * 1.5)), 1), 60)
            w = m / (nxs * nys)
            for b in range(nys):
                v = (b + 0.5) / nys
                for a in range(nxs):
                    u = (a + 0.5) / nxs
                    px = (
                        i
                        + u
                        - (
                            (1 - v) * ((1 - u) * gx[j, i] + u * gx[j, i + 1])
                            + v * ((1 - u) * gx[j + 1, i] + u * gx[j + 1, i + 1])
                        )
                        / h
                        - 0.5
                    )
                    py = (
                        j
                        + v
                        - (
                            (1 - v) * ((1 - u) * gy[j, i] + u * gy[j, i + 1])
                            + v * ((1 - u) * gy[j + 1, i] + u * gy[j + 1, i + 1])
                        )
                        / h
                        - 0.5
                    )
                    px = min(max(px, 0.0), nx - 1.0)
                    py = min(max(py, 0.0), ny - 1.0)
                    i0 = min(int(px), nx - 2)
                    j0 = min(int(py), ny - 2)
                    fx = px - i0
                    fy = py - j0
                    out[j0, i0] += w * (1 - fx) * (1 - fy)
                    out[j0, i0 + 1] += w * fx * (1 - fy)
                    out[j0 + 1, i0] += w * (1 - fx) * fy
                    out[j0 + 1, i0 + 1] += w * fx * fy
    return out


def solve(nu, iters=260):
    ny, nx = nu.shape
    h = 1 / nx
    x = (np.arange(nx) + 0.5) * h
    y = (np.arange(ny) + 0.5) * h
    mu = np.ones_like(nu)
    nu = nu / nu.mean()
    k = (2 - 2 * np.cos(np.pi * np.arange(nx) / nx))[None] / h / h + (
        2 - 2 * np.cos(np.pi * np.arange(ny) / ny)
    )[:, None] / h / h
    k[0, 0] = 1

    def poisson(r):
        t = dctn(r, norm='ortho', workers=8) / k
        t[0, 0] = 0
        u = idctn(t, norm='ortho', workers=8)
        return u, float((u * r).mean())

    phi = np.zeros_like(nu)
    psi = np.zeros_like(nu)
    val = lambda: float((phi * nu).mean() + (psi * mu).mean())

    def sig(s, new, old, g2):
        gain = new - old
        if gain > 0.75 * s * g2:
            return s * 1.25
        if gain < 0.25 * s * g2:
            return s * 0.8
        return s

    s = 8 / nu.max()
    D = val()
    best = (9, None)
    for it in range(iters):  # phi lives on the picture, psi on the glass
        g, g2 = poisson(nu - push(psi, mu, h))
        phi = phi + s * g
        psi = ctrans(phi, x, y)
        phi = ctrans(psi, x, y)
        n = val()
        s = sig(s, n, D, g2)
        D = n
        g, g2 = poisson(mu - push(phi, nu, h))
        psi = psi + s * g
        phi = ctrans(psi, x, y)
        psi = ctrans(phi, x, y)
        n = val()
        s = sig(s, n, D, g2)
        D = n
        if it % 20 == 19:
            e = float(np.abs(push(psi, mu, h) - nu).mean())
            if e < best[0]:
                best = (e, psi.copy())
            if e > best[0] * 1.3:
                break
    return best[1], best[0], h


# where each vertex of the light sheet lands, as an offset in units of the picture's width
def grid(psi, h, gx, gy):
    ny, nx = psi.shape
    p = np.pad(psi, 1, mode='edge')
    X = np.linspace(0, nx, gx)
    Y = np.linspace(0, ny, gy)
    dx = 0.5 * (p[1:, 1:] - p[1:, :-1] + p[:-1, 1:] - p[:-1, :-1]) / h
    dy = 0.5 * (p[1:, 1:] - p[:-1, 1:] + p[1:, :-1] - p[:-1, :-1]) / h
    q = np.meshgrid(Y, X, indexing='ij')
    return -map_coordinates(dx, q, order=1, mode='nearest'), -map_coordinates(dy, q, order=1, mode='nearest')


def main():
    src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    f = os.path.join(out, 'maps.json')
    meta = json.load(open(f)) if os.path.exists(f) else {}
    for n in names or list(BG):
        im = np.asarray(Image.open(f'{src}/{n}.png').convert('L'), float)[::-1] / 255
        ny, nx = im.shape  # row 0 is the bottom
        X = np.minimum(np.arange(nx) + 0.5, nx - np.arange(nx) - 0.5) / ny
        Y = np.minimum(np.arange(ny) + 0.5, ny - np.arange(ny) - 0.5) / ny
        sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
        fall = 0.22 + 0.78 * sm(X / 0.16)[None] * sm(Y / 0.16)[:, None]
        nu = BG[n] * fall + gaussian_filter(im, 0.9) * (1 - BG[n])
        psi, e, h = solve(nu)
        gx = 520 if nx >= ny else 400
        gy = round(gx * ny / nx)
        a, b = grid(psi, h, gx, gy)
        Q = 1 / 6000
        lay = [np.round(v / Q).astype(np.int32) for v in (a, b)]
        raw = b''
        for v in lay:
            d = np.diff(v, axis=1, prepend=0)
            d = np.diff(d, axis=0, prepend=0).astype(np.int16)
            raw += (d & 255).astype(np.uint8).tobytes() + ((d >> 8) & 255).astype(np.uint8).tobytes()
        z = gzip.compress(raw, 9, mtime=0)
        open(f'{out}/{n}.bin', 'wb').write(z)
        meta[n] = dict(w=gx, h=gy, q=Q, a=round(nx / ny, 5), gain=round(float(nu.max() / nu.mean()), 2))
        json.dump(meta, open(f, 'w'))
        bend = float(np.hypot(a, b).max())
        print(f'{n}: left over {e:.4f}, {len(z) // 1024} kB, largest bend {bend:.3f}', flush=True)
        proof = np.clip(push(psi, np.ones_like(nu), h) / nu.max() * nu.mean(), 0, 1)
        Image.fromarray((proof * 255).astype(np.uint8)[::-1]).save(f'{src}/_{n}.png')


if __name__ == '__main__':
    main()

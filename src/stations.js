// The eight places in the room. Each owns its glass, the light that glass throws, and the camera that looks at it.
import { Group } from 'three';
import { glass } from './glass.js';
import { grains, lightScene, pieces, shapes, sheet } from './light.js';
import { clamp, ease, mix } from './score.js';
import { plate, steel } from './solid.js';
const rnd = (s) => {
  const x = Math.sin(s * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const land = (x, y, z, L) => [x + (L[0] * z) / -L[2], y + (L[1] * z) / -L[2]];
/** put a sheet of light where a standing pane would cast it */
function cast(s, q, L) {
  const c = Math.cos(q.yaw ?? 0),
    n = Math.sin(q.yaw ?? 0),
    o = land(q.x, q.y, q.z, L),
    a = land(q.x + (q.w / 2) * c, q.y, q.z - (q.w / 2) * n, L),
    b = land(q.x, q.y + q.h / 2, q.z, L),
    u = s.u;
  u.uC.value.set(o[0], o[1]);
  u.uEx.value.set(a[0] - o[0], a[1] - o[1]);
  u.uEy.value.set(b[0] - o[0], b[1] - o[1]);
  s.src = [Math.abs(q.w * c), q.h];
}
const wall = (s, x, y, w, a) => {
  s.u.uW.value.set(x, y, w, w / a);
  return s;
};
/** noise to meaning and away again */
const gather = (t, a = -0.42, b = 0.3) => ease(a, b, t) * (1 - ease(1.02, 1.75, t));
const foot = (x, z, hw, hd, yaw = 0, pitch = 0, n = 1) => ({
  a: [x, z, hw, hd],
  b: [pitch, n, Math.cos(yaw), Math.sin(yaw) < 0 ? -1 : 1],
});
/** the shape a piece keeps out of the direct sun */
function block(m, i, q, L, yaw = q.yaw ?? 0, w = q.w) {
  const c = (Math.cos(yaw) * w) / 2,
    n = (Math.sin(yaw) * w) / 2,
    o = land(q.x, q.y, q.z, L),
    a = land(q.x + c, q.y, q.z - n, L);
  m.put(i, o[0], o[1], a[0] - o[0], a[1] - o[1], q.h / 2);
}
const plane = (q) => {
  const y = q.yaw ?? 0;
  return [Math.sin(y), Math.cos(y), q.x * Math.sin(y) + q.z * Math.cos(y)];
};

export function stations(M, tall) {
  const T = (a, b) => (tall ? b : a),
    EAST = [-0.62, -0.15, -0.77],
    WEST = [0.62, -0.15, -0.77],
    out = [],
    RECT = T([0, 1.55, 8.6, 5.3], [0, 1.9, 5.4, 6.2]),
    OPEN = T([-4.3, 4.3, -3, 4.6], [-2.55, 2.55, -3, 6]);
  const add = (s) => {
    s.group = new Group();
    s.group.add(...s.solids);
    s.open ??= OPEN;
    s.rect ??= RECT;
    out.push(s);
    return s;
  };
  const slab = (q, map, img, L, o = {}) => {
    const g = glass([{ map: 1, relief: 1, ...q }], { mapA: map, ...o }),
      l = lightScene(),
      s = wall(sheet(map), ...img, map.a),
      b = shapes(1);
    block(b, 0, q, L);
    b.flush();
    cast(s, q, L);
    s.u.uSeed.value = g.u.uSeed.value;
    l.add(b, s);
    s.u.uFine.value = g.u.uFine.value;
    return { g, l, s };
  };
  const same = (list, f, r, t) => {
    for (const u of list) {
      u.uF.value = f;
      u.uR.value = r;
      u.uT.value = t;
    }
  };

  {
    // 1. one large pane; ripples gather into a name
    const q = T(
        { x: 1.95, y: 2.1, z: 2.65, w: 4.3, h: 4.2, d: 0.2, yaw: 0.95 },
        { x: 1.52, y: 2.1, z: 1.75, w: 3.15, h: 4.2, d: 0.16, yaw: 0.976 },
      ),
      { g, l, s } = slab(q, M.name, T([-0.85, 1.98, 4.1], [-0.33, 2.38, 2.45]), EAST, { seed: 3.1, deep: 2.6 });
    add({
      sun: EAST,
      warm: 0.15,
      solids: [g],
      light: l,
      plane: plane(q),
      feet: foot(q.x, q.z, q.w / 2, q.d / 2, q.yaw),
      cam: T(
        [
          [0, 1.7, 9.4],
          [0.12, 1.55, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: [0.15, 0, -0.35],
      update(t, time, intro) {
        const f = gather(Math.max(t, 0.3)) * intro;
        same([s.u], f, 1 - f, time * 0.5);
        same([g.u], f, mix(1, 0.2, f), time * 0.5);
      },
    });
  }
  {
    // 2. a wall of glass bricks: eight answer, one of them exactly
    const nx = T(10, 6),
      ny = T(9, 10),
      S = T(0.42, 0.42),
      gap = 0.014,
      yaw = T(0.72, 0.85),
      cx = T(2.35, 1.45),
      cz = T(2.3, 1.75),
      items = [],
      c = Math.cos(yaw),
      n = Math.sin(yaw),
      W = nx * (S + gap);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = (i + 0.5) * (S + gap) - W / 2;
        items.push({
          x: cx + a * c,
          y: (j + 0.5) * (S + gap),
          z: cz - a * n,
          w: S,
          h: S,
          d: 0.16,
          yaw,
          relief: 1,
          map: 0,
          seed: rnd(j * 31 + i) * 40,
          i,
          j,
        });
      }
    const hit = T(
      [
        [2, 5],
        [1, 2],
        [3, 1],
        [5, 2],
        [7, 3],
        [8, 1],
        [4, 0],
        [6, 0],
      ],
      [
        [1, 7],
        [0, 5],
        [2, 4],
        [4, 5],
        [5, 4],
        [3, 5],
        [1, 4],
        [4, 3],
      ],
    ).map(([i, j]) => j * nx + i);
    items[hit[0]].map = 1;
    const g = glass(items, { mapA: M.lens, seed: 0, deep: 1.6, asp: 1, bevel: 0.02 }),
      l = lightScene(),
      b = shapes(items.length),
      s = wall(sheet(M.lens), ...T([-0.45, 2.15, 3.7], [-0.4, 2.75, 2.15]), M.lens.a),
      P = pieces(items.length + 7 * 4);
    items.forEach((q, i) => block(b, i, { ...q, h: S + 0.004 }, EAST, q.yaw, S + 0.004));
    b.flush();
    cast(s, items[hit[0]], EAST);
    s.u.uSeed.value = items[hit[0]].seed;
    s.u.uFine.value = 0.7;
    l.add(b, s, P);
    const wide = c + n * 0.8;
    add({
      sun: EAST,
      warm: 0.25,
      solids: [g],
      light: l,
      plane: plane({ x: cx, z: cz, yaw }),
      feet: foot(cx, cz, W / 2, 0.08, yaw),
      cam: T(
        [
          [-1.4, 1.5, 9.0],
          [-0.72, 1.74, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: [-0.3, 0.05, -0.4],
      update(t, time) {
        const pick = ease(0, 0.34, t) * (1 - ease(1.1, 1.8, t)),
          f = ease(0.12, 0.5, t) * (1 - ease(1.02, 1.6, t));
        same([s.u], f, 1 - f, time * 0.4);
        same([g.u], f, 1, time * 0.4);
        items.forEach((q, k) => {
          const h = hit.indexOf(k),
            o = land(q.x, q.y, q.z, EAST),
            v = h >= 0 ? 1 : 1 - pick;
          g.lit(k, h >= 0 ? mix(1, 2.2, pick) : 1 - pick * 0.9, k === hit[0] ? 1 - f : 1);
          P.put(k, o[0], o[1], S * wide, S, k === hit[0] ? 0 : v * (h >= 0 ? 1 - f : 1), 0.8, q.seed, S * wide * S);
        });
        for (let a = 0; a < 7; a++) {
          const q = items[hit[a + 1]],
            o = land(q.x, q.y, q.z, EAST);
          for (let e = 0; e < 4; e++) {
            const w = S * wide * [0.95, 0.7, 0.85, 0.5][(a + e) % 4],
              ind = [0, 0.09, 0.09, 0.02][e] * S;
            P.put(
              items.length + a * 4 + e,
              mix(o[0], o[0] - S * wide * 0.45 + ind + w / 2, f),
              o[1] + (1.5 - e) * S * mix(0.25, 0.24, f),
              mix(S * wide, w, f),
              S * mix(0.25, 0.075, f),
              f * 0.8,
              0.05,
              q.seed + e,
              S * wide * S * 0.25,
            );
          }
        }
        P.flush();
        P.u.uT.value = time * 0.4;
      },
    });
  }
  {
    // 3. a call, standing up as a row of glass fins; its light settles into a list on the shaded wall
    const n = T(64, 30),
      pitch = T(0.112, 0.105),
      W = n * pitch,
      cx = T(0.35, 0.1),
      cz = T(2.3, 2.1),
      items = [],
      yaw = 0.5,
      L = [-0.45, -0.1, -0.8];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        env = 0.14 + 0.86 * Math.abs(Math.sin(u * 9.2 + 0.5) * Math.sin(u * 3.9 + 0.9)),
        h = T(1.35, 1.5) * (0.09 + 0.91 * env * (0.4 + 0.6 * rnd(i * 3.7)));
      items.push({
        x: cx + (i + 0.5) * pitch - W / 2,
        y: h / 2,
        z: cz,
        w: pitch * 0.6,
        h,
        d: 0.17,
        yaw,
        relief: 1,
        seed: i * 1.7,
      });
    }
    const g = glass(items, { seed: 0, deep: 1.0, asp: 6, bevel: 0.01 }),
      l = lightScene(),
      b = shapes(n),
      s = wall(sheet(M.list4, M.list3), ...T([1.2, 2.3, 3.7], [0, 2.95, 2.75]), M.list4.a),
      P = pieces(n, 10);
    items.forEach((q, i) => block(b, i, q, L, 0, q.w * 1.35));
    b.flush();
    cast(s, { x: cx + 0.8, y: 0.9, z: cz, w: W * 0.8, h: 1.2, yaw: 0 }, L);
    l.add(b, s, P);
    s.u.uSeed.value = 5.3;
    s.u.uFine.value = 0.28;
    const top = T(1.12, 1.35);
    add({
      sun: L,
      warm: 0.3,
      solids: [g],
      light: l,
      open: [T(-4.3, -2.55), T(4.3, 2.55), -3, top],
      plane: [0, 1, cz],
      feet: foot(cx, cz, pitch * 0.3, 0.085, yaw, pitch, n),
      cam: T(
        [
          [-0.35, 1.5, 8.8],
          [0.05, 1.72, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: [0.35, 0, -0.35],
      update(t, time) {
        const f = ease(-0.3, 0.32, t) * (1 - ease(1.02, 1.75, t)),
          v = ease(0.55, 0.82, t);
        same([s.u], f, 0.8 * (1 - f) + 0.07 * Math.sin(Math.PI * v) ** 2, time * 0.5);
        s.u.uMix.value = v;
        s.u.uGain.value = ease(-0.25, 0.2, t) * (1 - ease(1.3, 1.8, t)) * 0.95;
        g.u.uT.value = time * 0.3;
        items.forEach((q, i) => {
          const o = land(q.x, q.y, q.z, L);
          P.put(i, o[0], o[1], q.w * 1.5, q.h, 1 - 0.45 * f, 0.5, q.seed, q.w * q.h * 1.35);
        });
        P.flush();
        P.u.uT.value = time * 0.4;
      },
    });
  }
  {
    // 4. rules cut in steel first, then the glass that writes
    const q = T(
        { x: 1.3, y: 1.35, z: 2.0, w: 2.6, h: 2.7, d: 0.15, yaw: 0.3 },
        { x: 1.52, y: 2.1, z: 1.75, w: 3.15, h: 4.2, d: 0.16, yaw: 0.976 },
      ),
      { g, l, s } = slab(q, M.docs, T([-0.36, 1.42, 3.05], [-0.33, 2.2, 1.95]), EAST, {
        seed: 7.7,
        deep: 2.6,
        fine: 0.4,
      });
    const pw = T(1.9, 1.5),
      ph = T(2.3, 2.1),
      sl = 9,
      items = [...Array(sl)].map((_, i) => [(i - 4) * pw * 0.099, ph * -0.02, pw * 0.034, ph * 0.88]),
      st = steel(plate(pw, ph, 0.04, items));
    st.position.set(...T([2.45, ph / 2, 3.4], [1.3, ph / 2, 3.6]));
    st.rotation.y = T(0.3, 0.35);
    const shut = items.map((r, i) => {
      const m = steel(plate(r[2] * 1.8, r[3] * 1.04, 0.012, []), 0.36);
      m.userData = { r, keep: i % 3 === 1 };
      m.position.set(r[0], r[1], -0.032);
      st.add(m);
      return m;
    });
    const pl = [st.position.x, st.position.z, st.rotation.y, pw / 2, ph, 0];
    add({
      plate: pl,
      sun: EAST,
      warm: 0.35,
      solids: [g, st],
      light: l,
      open: T([-4.3, 4.6, -3, 4.6], [-2.55, 2.55, -3, 6]),
      plane: plane(q),
      feet: foot(q.x, q.z, q.w / 2, q.d / 2, q.yaw),
      feet2: foot(st.position.x, st.position.z, pw / 2, 0.02, st.rotation.y),
      cam: T(
        [
          [-3.6, 1.7, 9.6],
          [1.55, 1.5, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: T([-0.5, 0.1, -0.2], [0, 0, -0.4]),
      update(t, time) {
        const rule = ease(-0.05, 0.25, t);
        pl[5] = rule;
        const f = ease(0.12, 0.55, t) * (1 - ease(1.02, 1.75, t));
        shut.forEach((m, i) => {
          m.scale.y = m.userData.keep ? 1e-3 : ease(0, 1, clamp(rule * 1.6 - i * 0.07)) + 1e-3;
          m.visible = m.scale.y > 0.01;
        });
        same([s.u], f, 1 - f, time * 0.5);
        same([g.u], f, mix(1, 0.2, f), time * 0.5);
      },
    });
  }
  {
    // 5. a rehearsal, a copy, then the real mark in the log
    const map = M.tally,
      q = T(
        { x: -2.15, y: 2.15, z: 2.5, w: 3.9, h: 4.3, d: 0.19, yaw: -0.92 },
        { x: -1.52, y: 2.1, z: 1.75, w: 3.15, h: 4.2, d: 0.16, yaw: -0.976 },
      ),
      img = T([0.5, 2.1, 3.8], [0.36, 2.2, 2.2]),
      { g, l, s } = slab(q, map, img, WEST, { seed: 11.3, deep: 2.6, fine: 0.4 }),
      P = pieces(2, 8);
    l.add(P);
    // the 274th stroke belongs at the end of the last group
    const cols = T(11, 6),
      rows = T(5, 10),
      hgt = img[2] / map.a,
      cw = img[2] / (cols + 0.5),
      ch = hgt / (rows + 0.35),
      gx = T(10, 0),
      ex = img[0] - img[2] / 2 + cw * (gx + 0.42) + 3 * cw * 0.155,
      ey = img[1] + hgt / 2 - ch * (rows - 1 + 0.36) - ch * 0.31,
      sw = cw * 0.075,
      sh = ch * 0.68;
    const hx = T(-1.68, 1.05),
      hy = T(2.1, 0.42),
      big = T(1.5, 0.5);
    add({
      sun: WEST,
      warm: 0.5,
      solids: [g],
      light: l,
      plane: plane(q),
      feet: foot(q.x, q.z, q.w / 2, q.d / 2, q.yaw),
      cam: T(
        [
          [1.0, 1.7, 9.2],
          [0.66, 1.74, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: [-0.2, 0, -0.35],
      update(t, time) {
        const f = gather(t, -0.5, 0.12);
        same([s.u], f, 1 - f, time * 0.5);
        same([g.u], f, mix(1, 0.2, f), time * 0.5);
        const go = 1 - ease(1.1, 1.6, t),
          dry = ease(0.16, 0.3, t),
          copy = ease(0.38, 0.55, t),
          real = ease(0.62, 0.84, t);
        P.put(
          0,
          mix(hx, ex, real),
          mix(hy, ey, real),
          mix(sw * 3.2, sw, real),
          mix(big, sh, real),
          go * dry * mix(0.3, 1, ease(0.6, 0.72, t)),
          mix(0.3 * (1 - copy) + 0.05, 0.02, real),
          4,
          sw * sh * mix(9, 5.6, real),
        );
        P.put(1, mix(hx, hx - T(0.42, 0.36), copy), hy, sw * 2.6, big, go * copy * 0.24, 0.05, 9, sw * big * 6);
        P.flush();
      },
    });
  }
  {
    // 6. a field of bright grains, one lens each, parted by feeling
    const q = T(
        { x: -2.15, y: 2.15, z: 2.5, w: 4.3, h: 4.3, d: 0.19, yaw: -0.85 },
        { x: -1.52, y: 2.1, z: 1.75, w: 3.15, h: 4.2, d: 0.16, yaw: -0.976 },
      ),
      map = M.pools,
      img = T([0.45, 2.05, 3.9], [0.36, 2.2, 2.0]),
      H = img[2] / map.a,
      g = glass([{ ...q, relief: 0.4, seed: 2 }], { seed: 13, deep: 1.2, lens: 0.5, cell: [0.115, 0.1], bevel: 0.012 }),
      l = lightScene(),
      b = shapes(1),
      s = wall(sheet(map), ...img, map.a);
    block(b, 0, q, WEST);
    b.flush();
    cast(s, q, WEST);
    s.u.uSeed.value = 13;
    s.u.uFine.value = 0.25;
    const list = [],
      NX = T(84, 48),
      NY = T(48, 80);
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i,
          a = rnd(k),
          e = rnd(k + 0.37),
          c = rnd(k + 0.71),
          m = Math.floor(rnd(k * 1.31 + 5) * 3),
          u = e * 2 - 1,
          v = (c + rnd(k + 0.93) - 1) * 0.5,
          bend = [1, 0, -1][m],
          R = img[2] * T(0.125, 0.2);
        const x1 = T(img[0] + img[2] * (-0.32 + 0.32 * m), img[0]) + u * R,
          y1 =
            T(img[1] + H * 0.14, img[1] + H * (0.5 - 0.15 - 0.32 * m)) +
            (u * u - 0.4) * R * 0.62 * bend +
            v * R * 0.62 * (1 - 0.5 * u * u),
          fx = ((i + 0.5 + 0.5 * (j % 2)) / NX) * 2 - 1,
          fy = ((j + 0.5) / NY) * 2 - 1,
          o = s.u;
        if (o.uC.value.y + o.uEx.value.y * fx + o.uEy.value.y * fy < T(0.95, 0.5)) continue;
        list.push({
          x0: o.uC.value.x + o.uEx.value.x * fx + (a - 0.5) * 0.02,
          y0: o.uC.value.y + o.uEx.value.y * fx + o.uEy.value.y * fy + (e - 0.5) * 0.02,
          x1,
          y1,
          d: rnd(k + 0.11),
          r: 0.008 + 0.008 * a * a,
          s: c,
          g: 1.1 + 2.6 * e * e,
        });
      }
    const G = grains(list);
    l.add(b, s, G);
    add({
      sun: WEST,
      warm: 0.6,
      solids: [g],
      light: l,
      plane: plane(q),
      feet: foot(q.x, q.z, q.w / 2, q.d / 2, q.yaw),
      cam: T(
        [
          [0.1, 1.6, 9.0],
          [0, 1.2, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: [0.3, 0, -0.35],
      update(t, time) {
        const f = ease(0.3, 0.8, t) * (1 - ease(1.02, 1.6, t));
        same([s.u], f, 0.4 * (1 - f), time * 0.4);
        s.u.uGain.value = mix(0.12, 0.8, f);
        G.u.uGo.value = ease(0.18, 0.76, t);
        G.u.uFocus.value = ease(-0.6, 0.02, t) * (1 - ease(1.1, 1.8, t));
        G.u.uT.value = time;
        g.u.uT.value = time * 0.2;
      },
    });
  }
  {
    // 7. fourteen panes that turn by themselves; each lets through one June
    const n = 14,
      pitch = T(0.47, 0.2),
      W = n * pitch,
      cx = T(0.05, 0),
      cz = T(2.2, 2.2),
      h = T(1.1, 1.35),
      items = [...Array(n)].map((_, i) => ({
        x: cx + (i + 0.5) * pitch - W / 2,
        y: h / 2,
        z: cz,
        w: pitch * 0.86,
        h,
        d: T(0.05, 0.03),
        relief: 0.5,
        seed: i * 2.3,
        yaw: 0,
      })),
      share = 393836 / 29184;
    const g = glass(items, { seed: 0, deep: 0.8, asp: 3, bevel: 0.007 }),
      l = lightScene(),
      b = shapes(n),
      P = pieces(n, 24),
      cw = T(0.43, 0.19),
      ch = T(1.1, 1.35),
      y0 = T(2.0, 3.0);
    l.add(b, P);
    P.u.uSoft.value = 0.012;
    const A = [0.25, -0.12, -0.77],
      B = [0.85, -0.1, -0.62],
      sunNow = (t) => A.map((v, k) => mix(v, B[k], ease(0, 1, clamp(t))));
    add({
      sun: A,
      sunTo: B,
      warm: 0.6,
      warmTo: 0.95,
      solids: [g],
      light: l,
      open: [T(-4.3, -2.55), T(4.3, 2.55), -3, T(0.98, 1.45)],
      plane: [0, 1, cz],
      feet: foot(cx, cz, pitch * 0.4, 0.03, 0, pitch, n),
      cam: T(
        [
          [0.5, 1.5, 8.9],
          [0.1, 1.72, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: [-0.7, 0.05, -0.2],
      update(t, time) {
        const go = ease(-0.4, -0.02, t) * (1 - ease(1.05, 1.6, t)),
          grow = clamp((t - 0.36) / 0.4),
          slide = T(1, 0.4) * mix(-0.1, 0.1, ease(0, 1, clamp(t))),
          L = sunNow(t);
        items.forEach((q, i) => {
          const open = i === 0 ? go : go * ease(0, 1, clamp(grow * 2.1 - (i / n) * 1.1)),
            part = clamp(share - i, 0, 1),
            yaw = mix(1.3, T(0.38, 0.6), open * (part < 1 ? 0.62 : 1)) + 0.015 * Math.sin(time * 0.4 + i);
          g.place(i, yaw);
          g.lit(i, open);
          block(b, i, q, L, yaw);
          const w = cw * 0.93 * part;
          P.put(
            i,
            cx + slide + (i + 0.5) * cw - (n * cw) / 2 - cw * 0.465 + w / 2,
            y0,
            w * mix(0.05, 1, open),
            ch,
            open * 1.7,
            0.36,
            q.seed,
            w * ch,
          );
        });
        b.flush();
        P.flush();
        P.u.uT.value = time * 0.4;
        g.u.uT.value = time * 0.1;
      },
    });
  }
  {
    // 8. the pane again, at the end of the day
    const q = T(
        { x: -2.05, y: 2.1, z: 2.6, w: 4.2, h: 4.2, d: 0.2, yaw: -0.95 },
        { x: -1.52, y: 2.1, z: 1.75, w: 3.15, h: 4.2, d: 0.16, yaw: -0.976 },
      ),
      L = [0.62, -0.1, -0.77],
      { g, l, s } = slab(q, M.talk, T([0.5, 2.25, 3.75], [0.4, 2.6, 2.1]), L, { seed: 17.9, deep: 2.6, fine: 0.9 });
    add({
      sun: L,
      warm: 1,
      solids: [g],
      light: l,
      plane: plane(q),
      feet: foot(q.x, q.z, q.w / 2, q.d / 2, q.yaw),
      cam: T(
        [
          [0, 1.7, 9.2],
          [0, 1.28, 0],
        ],
        [
          [0, 0.85, 12.2],
          [0, 0.97, 0],
        ],
      ),
      push: [-0.15, 0, -0.3],
      update(t, time) {
        const f = gather(Math.min(t, 1), -0.45, 0.55);
        same([s.u], f, 1 - f, time * 0.5);
        same([g.u], f, mix(1, 0.2, f), time * 0.5);
      },
    });
  }
  return out;
}

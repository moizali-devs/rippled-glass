import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { captions } from './captions.js';
import { lightTable } from './light.js';
import { loadMap, loadStone } from './maps.js';
import { U } from './optics.js';
import { buildRoom } from './room.js';
import { ease, local, mix, ORDER, progress, STOPS } from './score.js';
import { scroller } from './scroll.js';
import { stations } from './stations.js';

const q = new URLSearchParams(location.search),
  root = document.documentElement,
  canvas = document.getElementById('stage');
const canGL = () => {
  try {
    const g = document.createElement('canvas').getContext('webgl2');
    return !!g && !!g.getExtension('EXT_color_buffer_float') && !!g.getExtension('OES_texture_float_linear');
  } catch {
    return false;
  }
};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still') || !canGL();
const NAMES = {
  wide: {
    name: 'name',
    lens: 'lens',
    list4: 'list4',
    list3: 'list3',
    docs: 'docs',
    tally: 'tally',
    pools: 'pools',
    talk: 'talk',
  },
};
NAMES.tall = { ...NAMES.wide, name: 'name-tall', tally: 'tally-tall', docs: 'docs-tall', pools: 'pools-tall' };
const DESIGN = { wide: 1.6, tall: 390 / 844 },
  FOV = 30,
  STEP = { wide: [0, 9, 18, 27, 39, 48, 57, 66], tall: [0, 5.3, 10.6, 15.9, 21.2, 26.5, 31.8, 37.1] };

// the plain page underneath: every beat with its photograph
function showStill(ready) {
  root.classList.remove('live');
  root.classList.add('still');
  for (const beat of document.querySelectorAll('.beat')) beat.removeAttribute('style');
  root.dataset.ready = ready;
}

async function live() {
  history.scrollRestoration = 'manual';
  let raf = 0,
    lost = false;
  // the graphics context can vanish mid-visit: carry on as the still page, at the beat on screen
  canvas.addEventListener('webglcontextlost', () => {
    const p = scrollY / Math.max(1, root.scrollHeight - innerHeight);
    const reading = ORDER.findLast((_, i) => i === 0 || local(i, p) >= -0.22); // captions start to appear at -0.22
    lost = true;
    cancelAnimationFrame(raf);
    showStill('lost');
    document.querySelector(`[data-beat=${reading}]`).scrollIntoView();
  });
  const breathe = () => new Promise((ok) => setTimeout(ok)),
    t0 = performance.now();
  const r = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
  r.info.autoReset = false;
  r.autoClear = false;
  const scene = new Scene(),
    camera = new PerspectiveCamera(FOV, 1, 0.3, 80),
    room = buildRoom();
  scene.add(room);
  let dpr = Math.min(Math.max(devicePixelRatio, 1.5), 1.75),
    name,
    S,
    tables;
  const store = {},
    sets = {};
  const map = (n) => (store[n] ||= loadMap(n));
  async function build(kind) {
    return (sets[kind] ||= (async () => {
      const M = Object.fromEntries(
        await Promise.all(Object.entries(NAMES[kind]).map(async ([k, v]) => [k, await map(v)])),
      );
      const L = stations(M, kind === 'tall');
      L.forEach((s, i) => {
        s.x = STEP[kind][i];
        s.group.position.x = s.x;
        s.group.visible = false;
        scene.add(s.group);
      });
      return L;
    })());
  }
  const kindNow = () => (innerWidth / innerHeight > 1 ? 'wide' : 'tall');
  [U.uPlaster.value, U.uStone.value] = await Promise.all([loadStone('plaster.webp'), loadStone('stone.webp')]);
  name = kindNow();
  S = await build(name);
  tables = [lightTable(r, 2048, 1280), lightTable(r, 2048, 1280)];
  U.uLight.value = tables.map((t) => t.rt.texture);
  const sc = scroller(0.17),
    cap = captions(),
    ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      ptr.x = (e.clientX / innerWidth) * 2 - 1;
      ptr.y = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true },
  );
  let clock = 0,
    intro = 0;
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    e = new Vector3();
  const COOL = [1.0, 0.885, 0.715],
    WARM = [1.0, 0.76, 0.46],
    SKY = [
      [0.315, 0.342, 0.378],
      [0.33, 0.335, 0.364],
    ];
  const eye = (s, t, P, L) => {
    const k = Math.min(1, Math.max(0, t)) - 0.5,
      [p, l] = s.cam,
      [px, y, z] = s.push,
      x = name === 'tall' ? px * 0.25 : px;
    P.set(p[0] + s.x + x * k, p[1] + y * k, p[2] + z * k);
    L.set(l[0] + s.x + x * k * 0.55, l[1] + y * k * 0.5, l[2]);
  };

  function pose(p) {
    let i = 0;
    while (i < ORDER.length - 1 && local(i + 1, p) >= 0) i++;
    const t = local(i, p),
      s = S[i],
      w = t > 1 && S[i + 1] ? ease(0, 1, t - 1) : 0,
      n = S[i + 1] ?? s;
    eye(s, t, a, b);
    if (w) {
      eye(n, 0, c, e);
      a.lerp(c, w);
      b.lerp(e, w);
    }
    let tan = Math.tan((FOV * Math.PI) / 360);
    const D = DESIGN[name],
      asp = camera.aspect;
    if (asp < D) tan *= D / asp;
    else if (name === 'tall') tan *= Math.sqrt(D / asp);
    camera.fov = (Math.atan(tan) * 360) / Math.PI;
    camera.position.set(a.x + ptr.sx * 0.14, a.y - ptr.sy * 0.07, a.z);
    camera.lookAt(b.x, b.y, b.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // the day: the sun crosses from one side of the room to the other and warms
    const sun = (q, u) => (q.sunTo ? q.sun.map((v, k) => mix(v, q.sunTo[k], ease(0, 1, u))) : q.sun),
      heat = (q, u) => mix(q.warm, q.warmTo ?? q.warm, ease(0, 1, u));
    const d0 = sun(s, Math.min(1, t)),
      d1 = sun(n, 0);
    U.uSunDir.value.set(...d0.map((v, k) => mix(v, d1[k], w))).normalize();
    const h = mix(heat(s, Math.min(t, 1)), heat(n, 0), w);
    U.uSun.value.set(...COOL.map((v, k) => mix(v, WARM[k], h))).multiplyScalar(0.56);
    U.uSky.value.set(...SKY[0].map((v, k) => mix(v, SKY[1][k], h)));
    U.uPlateB.value.z = 0;
    S.forEach((q, k) => {
      const u = local(k, p),
        on = k === i || (k === i + 1 && w > 0);
      q.group.visible = on;
      if (!on) return;
      const R = U.uRect.value[k % 2];
      R.set(q.rect[0] + q.x, q.rect[1], q.rect[2], q.rect[3]);
      U.uOpen.value[k % 2].set(q.open[0] + q.x, q.open[1] + q.x, q.open[2], q.open[3]);
      {
        const [nx, nz, d] = q.plane;
        U.uPlane.value[k % 2].set(nx, nz, d + nx * q.x, 1);
      }
      const F = q.feet,
        A = U.uFootA.value,
        B = U.uFootB.value;
      A[k % 2].set(F.a[0] + q.x, F.a[1], F.a[2], F.a[3]);
      B[k % 2].set(...F.b);
      if (q.feet2 && w === 0) {
        const g = q.feet2,
          m = 1 - (k % 2);
        A[m].set(g.a[0] + q.x, g.a[1], g.a[2], g.a[3]);
        B[m].set(...g.b);
      }
      q.update(u, clock, intro);
      if (q.plate) {
        const [x, z, yaw, hw, h, shut] = q.plate;
        U.uPlateA.value.set(x + q.x, z, Math.cos(yaw), Math.sin(yaw));
        U.uPlateB.value.set(hw, h, 1, shut);
      }
    });
    if (!w) {
      const o = 1 - (i % 2);
      U.uRect.value[o].set(-999, -999, 1, 1);
      U.uOpen.value[o].set(-999, -998, 0, 0);
      U.uPlane.value[o].set(0, 0, 1, 1);
      if (!s.feet2) U.uFootB.value[o].w = 0;
    }
    return { i, w };
  }
  const v = { x: 0, y: 0, z: 1, w: 1 };
  function draw(p) {
    r.info.reset();
    const { i, w } = pose(p);
    for (const k of w ? [i, i + 1] : [i]) {
      const q = S[k],
        R = q.rect;
      v.x = R[0];
      v.y = R[1];
      v.z = R[2];
      v.w = R[3];
      q.light.children.forEach((m) => {
        if (m.src) {
          const f = m.u.uF.value,
            W = m.u.uW.value;
          m.area = [mix(m.src[0], W.z, f), mix(m.src[1], W.w, f)];
        }
      });
      tables[k % 2].draw(q.light, v);
    }
    room.aim(camera);
    r.setRenderTarget(null);
    r.clear();
    r.render(scene, camera);
  }
  function size() {
    U.uJoint.value.set(...(name === 'wide' ? [9, 33, 3] : [5.3, 1e4, 0]));
    r.setPixelRatio(dpr);
    r.setSize(innerWidth, canvas.clientHeight, false);
    camera.aspect = innerWidth / canvas.clientHeight;
    sc.measure();
  }
  async function pick() {
    const k = kindNow();
    if (k !== name) {
      const L = await build(k);
      S.forEach((s) => {
        s.group.visible = false;
      });
      S = L;
      name = k;
    }
    root.dataset.frame = name;
    size();
  }
  async function warm() {
    // compile, upload and settle the resolution before anyone sees a frame
    size();
    root.dataset.frame = name;
    S.forEach((s) => {
      s.group.visible = true;
    });
    await r.compileAsync(scene, camera);
    for (let i = 0; i < S.length; i++) {
      draw(progress(i, 0.7));
      await breathe();
    }
    const gl = r.getContext(),
      px = new Uint8Array(4),
      ms = () => {
        const t = [];
        for (let i = 0; i < 5; i++) {
          const z = performance.now();
          draw(progress(1, 0.7 + i * 0.001));
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          t.push(performance.now() - z);
        }
        return t.sort((x, y) => x - y)[2];
      };
    ms();
    let cost = ms();
    root.dataset.cost = cost.toFixed(1);
    for (const step of [1.25, 1, 0.8]) {
      if (cost < 12 || dpr <= step) continue;
      dpr = step;
      size();
      ms();
      cost = ms();
    }
    if (cost > 12) {
      tables.forEach((t) => t.rt.dispose());
      tables = [0, 1].map(() => lightTable(r, 1280, 800, 0));
      U.uLight.value = tables.map((t) => t.rt.texture);
    }
    root.dataset.dpr = dpr;
  }
  await warm();
  root.dataset.build = Math.round(performance.now() - t0);
  document.querySelector('.skip').addEventListener('click', (ev) => {
    ev.preventDefault();
    scrollTo(0, root.scrollHeight);
  });
  const frames = [];
  let last = 0,
    forced = null,
    born = 0;
  const frame = (tm) => {
    raf = requestAnimationFrame(frame);
    const raw = tm - last;
    last = tm;
    const dt = Math.min(raw, 50) / 1000;
    if (frames.on) frames.push(raw);
    if (forced !== null) return;
    const k = 1 - Math.exp(-dt * 3);
    ptr.sx += (ptr.x - ptr.sx) * k;
    ptr.sy += (ptr.y - ptr.sy) * k;
    clock += dt;
    born += dt;
    intro = ease(0.5, 3.4, born);
    const p = sc.step(dt);
    draw(p);
    cap(p);
  };
  const run = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || lost) cancelAnimationFrame(raf);
    else run();
  });
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (!lost) pick();
    }, 120);
  });
  if (lost) return;
  draw(sc.p);
  cap(sc.p);
  run();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (!lost) root.dataset.ready = '1';
    }),
  );
  // for the scripts in tools/: draws one exact progress with the clock frozen
  window.__glass = {
    at(p, t = 3, n = 1) {
      forced = p;
      clock = t;
      intro = n;
      ptr.sx = ptr.sy = 0;
      draw(p);
      cap(p);
    },
    free() {
      forced = null;
    },
    frames,
    get p() {
      return sc.p;
    },
    info: r.info,
    STOPS,
    progress,
  };
}
if (still) showStill('1');
else
  live().catch((err) => {
    console.error(err);
    showStill('failed');
  });

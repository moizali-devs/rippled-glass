// The light pass. A sheet of sunlight, cut into a fine mesh, is carried through the glass and laid on the wall.
// Every triangle keeps its energy: brightness = area it had at the glass / area it has on the wall. Where the sheet folds, light adds up, as real caustics do.
import {
  AddEquation,
  CustomBlending,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import { RIPPLE } from './optics.js';
const FRAG = /* glsl */ `
varying vec2 s, bend, uvv;
varying float gn;
uniform vec2 uMetre;
uniform float uSoft;
void main() {
  vec2 a = dFdx(s), b = dFdy(s);
  float k = min(abs(a.x * b.y - a.y * b.x) * uMetre.x * uMetre.y, 14.) * gn;
  vec2 e = min(uvv, 1. - uvv);
  k *= smoothstep(0., uSoft, e.x) * smoothstep(0., uSoft, e.y);
  gl_FragColor = vec4(k, bend * k, 0.);
}
`;
const mat = (uniforms, vertexShader, fragmentShader = FRAG) =>
  new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    side: 2,
  });
/** about 150,000 to 180,000 triangles whatever the picture's shape */
const density = (m) => {
  const k = Math.min(1, Math.sqrt(88000 / (m.w * m.h)));
  return [Math.round(m.w * k) - 1, Math.round(m.h * k) - 1];
};
/** a full pane. uP: where its light would land with no relief (centre, half axes). uW: the picture on the wall. */
export function sheet(mapA, mapB = mapA) {
  const u = {
    tA: { value: mapA.tex },
    tB: { value: mapB.tex },
    uMix: { value: 0 },
    uC: { value: new Vector2() },
    uEx: { value: new Vector2(1, 0) },
    uEy: { value: new Vector2(0, 1) },
    uW: { value: new Vector4(0, 0, 1, 1) },
    uF: { value: 0 },
    uR: { value: 1 },
    uSeed: { value: 1 },
    uT: { value: 0 },
    uGain: { value: 1 },
    uMetre: { value: new Vector2(1, 1) },
    uSoft: { value: 0.012 },
    uFine: { value: 1 },
  };
  const g = new PlaneGeometry(1, 1, ...density(mapA));
  g.deleteAttribute('normal');
  const m = new Mesh(
    g,
    mat(
      u,
      /* glsl */ `
${RIPPLE}
uniform sampler2D tA, tB;
uniform vec2 uC, uEx, uEy;
uniform vec4 uW;
uniform float uMix, uF, uR, uSeed, uT, uGain, uFine;
varying vec2 s, bend, uvv;
varying float gn;
void main() {
  vec2 T = vec2(${mapA.w}., ${mapA.h}.), q = (uv * (T - 1.) + .5) / T;
  vec2 d = mix(texture2D(tA, q).xy, texture2D(tB, q).xy, uMix);
  vec2 a = uv - .5;
  float asp = uW.w / uW.z;
  vec2 P = uC + uEx * 2. * a.x + uEy * 2. * a.y, W = uW.xy + a * uW.zw + d * uW.z;
  vec2 x = mix(P, W, uF) + swell(uv, asp, uSeed, uT, uR, uF, uFine) * uW.z;
  s = uv;
  uvv = uv;
  gn = uGain;
  bend = x - mix(P, uW.xy + a * uW.zw, uF);
  gl_Position = projectionMatrix * vec4(x, 0., 1.);
}
`,
    ),
  );
  m.frustumCulled = false;
  m.u = u;
  return m;
}
/** many small pieces of glass, each with its own scrap of light. Attributes are written per frame. */
export function pieces(n, seg = 14) {
  const b = new PlaneGeometry(1, 1, seg, seg),
    g = new InstancedBufferGeometry();
  g.index = b.index;
  g.setAttribute('position', b.attributes.position);
  g.setAttribute('uv', b.attributes.uv);
  g.instanceCount = n;
  const A = {};
  for (const k of ['iBox', 'iArg', 'iSkew']) {
    A[k] = new Float32Array(n * 4);
    g.setAttribute(k, new InstancedBufferAttribute(A[k], 4).setUsage(35048));
  }
  const u = { uMetre: { value: new Vector2(1, 1) }, uSoft: { value: 0.03 }, uT: { value: 0 } };
  const m = new Mesh(
    g,
    mat(
      u,
      /* glsl */ `
${RIPPLE}
attribute vec4 iBox, iArg, iSkew;
uniform float uT;
varying vec2 s, bend, uvv;
varying float gn; // iBox centre+size, iArg gain, ripple, seed, source area; iSkew second axis
void main() {
  vec2 a = uv - .5;
  vec2 r = (ripple(uv * .62, iArg.z, uT) + ripple(uv * 2.1 + iArg.z, iArg.z + 2., uT) * .32) * iArg.y * iBox.z *
           (iArg.y > .4 ? 1. : 16. * uv.x * (1. - uv.x) * uv.y * (1. - uv.y));
  vec2 x = iBox.xy + vec2(iBox.z, iSkew.x) * a.x + vec2(iSkew.y, iBox.w) * a.y + r;
  s = uv * sqrt(iArg.w);
  uvv = uv;
  gn = iArg.x;
  bend = r + iSkew.zw;
  gl_Position = projectionMatrix * vec4(x, 0., 1.);
}
`,
    ),
  );
  m.frustumCulled = false;
  m.u = u;
  m.put = (i, x, y, w, h, gain, rip = 0, seed = 1, area = w * h, kx = 0, ky = 0) => {
    i *= 4;
    const B = A.iBox,
      C = A.iArg,
      D = A.iSkew;
    B[i] = x;
    B[i + 1] = y;
    B[i + 2] = w;
    B[i + 3] = h;
    C[i] = gain;
    C[i + 1] = rip;
    C[i + 2] = seed;
    C[i + 3] = area;
    D[i] = ky;
    D[i + 1] = kx;
  };
  m.flush = () => {
    for (const k in A) g.attributes[k].needsUpdate = true;
  };
  return m;
}
/** what the glass itself keeps from passing straight through: one flat shape per piece, written to alpha */
export function shapes(n) {
  const b = new PlaneGeometry(1, 1),
    g = new InstancedBufferGeometry();
  g.index = b.index;
  g.setAttribute('position', b.attributes.position);
  g.instanceCount = n;
  const A = new Float32Array(n * 4),
    B = new Float32Array(n * 4);
  g.setAttribute('iO', new InstancedBufferAttribute(A, 4).setUsage(35048));
  g.setAttribute('iE', new InstancedBufferAttribute(B, 4).setUsage(35048));
  const m = new Mesh(
    g,
    mat(
      {},
      /* glsl */ `
attribute vec4 iO, iE;
void main() {
  vec2 x = iO.xy + iE.xy * position.x * 2. + vec2(0., iO.z) * position.y * 2.;
  gl_Position = projectionMatrix * vec4(x, 0., 1.);
}
`,
      /* glsl */ `
void main() {
  gl_FragColor = vec4(0., 0., 0., 1.);
}
`,
    ),
  );
  m.frustumCulled = false;
  m.u = {};
  m.put = (i, x, y, ex, ey, h) => {
    i *= 4;
    A[i] = x;
    A[i + 1] = y;
    A[i + 2] = h;
    B[i] = ex;
    B[i + 1] = ey;
  };
  m.flush = () => {
    g.attributes.iO.needsUpdate = g.attributes.iE.needsUpdate = true;
  };
  return m;
}
/** lenslet grains: start and end are fixed, the crossing is a function of one number */
export function grains(list) {
  const n = list.length,
    b = new PlaneGeometry(2, 2),
    g = new InstancedBufferGeometry();
  g.index = b.index;
  g.setAttribute('position', b.attributes.position);
  g.instanceCount = n;
  const a = new Float32Array(n * 4),
    c = new Float32Array(n * 4);
  list.forEach((q, i) => {
    a.set([q.x0, q.y0, q.x1, q.y1], i * 4);
    c.set([q.d, q.r, q.s, q.g], i * 4);
  });
  g.setAttribute('iPath', new InstancedBufferAttribute(a, 4));
  g.setAttribute('iArg', new InstancedBufferAttribute(c, 4));
  const u = {
    uGo: { value: 0 },
    uFocus: { value: 1 },
    uT: { value: 0 },
    uGain: { value: 1 },
    uAt: { value: new Vector2() },
  };
  const m = new Mesh(
    g,
    mat(
      u,
      /* glsl */ `
attribute vec4 iPath, iArg;
uniform float uGo, uFocus, uT, uGain;
uniform vec2 uAt;
varying vec2 q;
varying float k;
varying vec2 bd;
void main() {
  float t = clamp(uGo * 1.9 - iArg.x * .9, 0., 1.);
  t = t * t * t * (t * (t * 6. - 15.) + 10.);
  vec2 d = iPath.zw - iPath.xy;
  vec2 n = vec2(-d.y, d.x) * .16 * sin(3.1416 * t) * sin(iArg.z * 6.28);
  vec2 c = mix(iPath.xy, iPath.zw, t) + n + .006 * vec2(sin(uT * .7 + iArg.z * 50.), cos(uT * .6 + iArg.z * 31.));
  float r = iArg.y * mix(3.4, 1., uFocus);
  vec2 dir = normalize(d + 1e-5);
  float st = 1. + 2.6 * sin(3.1416 * t);
  vec2 p = position.xy * r * 2.2;
  p += dir * dot(p, dir) * (st - 1.);
  q = position.xy * 2.2;
  k = iArg.w * uGain / (st * mix(11.6, 1., uFocus));
  bd = (position.xy * r * 1.4);
  gl_Position = projectionMatrix * vec4(uAt + c + p, 0., 1.);
}
`,
      /* glsl */ `
varying vec2 q, bd;
varying float k;
void main() {
  float r = dot(q, q);
  float a = exp(-r * 1.7) * k * smoothstep(4.8, 3., r);
  gl_FragColor = vec4(a, bd * a, 0.);
}
`,
    ),
  );
  m.frustumCulled = false;
  m.u = u;
  return m;
}
export function lightTable(r, w, h, samples = 4) {
  const rt = new WebGLRenderTarget(w, h, {
    type: HalfFloatType,
    format: RGBAFormat,
    depthBuffer: false,
    samples,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
  });
  const cam = new OrthographicCamera(-1, 1, 1, -1, -1, 1);
  return {
    rt,
    draw(scene, R) {
      cam.left = R.x - R.z / 2;
      cam.right = R.x + R.z / 2;
      cam.bottom = R.y - R.w / 2;
      cam.top = R.y + R.w / 2;
      cam.updateProjectionMatrix();
      const mx = rt.width / R.z,
        my = rt.height / R.w;
      scene.children.forEach(
        (c) => c.u.uMetre && c.u.uMetre.value.set(mx * (c.area?.[0] ?? 1), my * (c.area?.[1] ?? 1)),
      );
      r.setRenderTarget(rt);
      r.setClearColor(0, 0);
      r.clear();
      r.render(scene, cam);
    },
  };
}
export const lightScene = () => new Scene();

// Glass as a solid: a ray enters, travels, bounces inside until it is allowed out, and only then looks at the room.
import {
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector2,
  Vector3,
  Euler,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RIPPLE, ROOM, U } from './optics.js';
const VERT = /* glsl */ `
attribute vec3 iHalf;
attribute vec4 iOpt;
uniform float uBev;
varying vec3 vP, vN, vO, vW;
flat varying vec3 vH;
flat varying vec4 vOpt;
flat varying mat3 vM;
void main() {
  vec3 c = sign(position);
  vec3 p = c * (iHalf - uBev) + normal * uBev;
  mat4 M = modelMatrix * instanceMatrix;
  vP = p;
  vN = normal;
  vH = iHalf;
  vOpt = iOpt;
  vM = mat3(M);
  vec4 w = M * vec4(p, 1.);
  vW = w.xyz;
  vO = transpose(vM) * (cameraPosition - M[3].xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FRAG = /* glsl */ `
precision highp float;
varying vec3 vP, vN, vO, vW;
flat varying vec3 vH;
flat varying vec4 vOpt;
flat varying mat3 vM;
uniform float uBev, uMix, uF, uR, uSeed, uT, uDeep, uLens, uAsp, uFine;
uniform sampler2D tA, tB;
uniform vec3 uTint;
uniform vec2 uCell;
${RIPPLE}
${ROOM}

vec2 relief(vec3 p) {
  vec2 q = p.xy / (2. * vH.xy) + .5;
  vec2 g = vec2(0.);
  float edge = 1.;
  if (vOpt.y > .5) g += mix(texture2D(tA, q).xy, texture2D(tB, q).xy, uMix) * uF * uDeep;
  g += swell(q, uAsp, vOpt.z + uSeed, uT, uR * vOpt.x, uF, uFine) * uDeep;
  if (uLens > 0.) {
    vec2 c = p.xy / uCell;
    float row = floor(c.y);
    c.x += .5 * mod(row, 2.);
    vec2 f = fract(c) - .5;
    float r = length(f);
    g += -f * uLens * smoothstep(.52, .40, r);
  }
  return g;
}
vec3 facing(vec3 q) {
  vec3 v = max(abs(q) - (vH - uBev), 0.);
  vec3 s = sign(q);
  float l = length(v);
  return l > 1e-5 ? s * v / l : s;
}
void main() {
  vec3 rl = normalize(vP - vO), n = normalize(vN);
  if (n.z > .985) {
    vec2 g = relief(vP);
    n = normalize(vec3(-g, 1.));
  }
  if (dot(rl, n) > -.02) n = normalize(n - rl * (dot(rl, n) + .02));
  float cs = -dot(rl, n), F = .04 + .96 * pow(1. - cs, 5.);
  vec3 rw = vM * reflect(rl, n);
  vec3 refl = mirrored(vW, rw);
  vec3 half_ = normalize(-normalize(vM * rl) - uSunDir);
  float sp = max(dot(vM * n, half_), 0.);
  vec3 glint = uSun * (vOpt.w) * (pow(sp, 900.) * 26. + pow(sp, 90.) * .55);
  vec3 d = refract(rl, n, 1. / 1.52), o = vP, c = vec3(0.);
  float len = 0.;
  bool out_ = false;
  for (int i = 0; i < 8; i++) {
    vec3 t3 = (sign(d) * vH - o) / (abs(d.x) < 1e-5 || abs(d.y) < 1e-5 || abs(d.z) < 1e-5 ? d + 1e-5 : d);
    float t = max(min(t3.x, min(t3.y, t3.z)), 0.);
    vec3 q = o + d * t;
    len += t;
    vec3 f = facing(q);
    vec3 fa = (1. - step(vec3(t + 2e-5), t3)) * sign(d);
    if (dot(f, fa) < .3) f = fa;
    if (f.z > .985) {
      vec2 g = relief(q);
      f = normalize(vec3(-g, 1.));
    }
    float ior = 1.52;
    vec3 x = refract(d, -f, ior);
    if (dot(x, x) > 0.) {
      o = q;
      d = x;
      out_ = true;
      break;
    }
    d = reflect(d, f);
    o = clamp(q, -vH + 1e-4, vH - 1e-4);
  }
  if (out_) {
    vec3 wo = vW + vM * (o - vP), wd = normalize(vM * d);
    c = wd.z < -.02 ? room(wo, wd, .6, true) : mirrored(wo, wd);
  } else
    c = mirrored(vW, normalize(vM * d)) * .8;
  vec3 absorb = exp(-clamp(len - .12, .03, 3.2) * uTint);
  c = c * absorb + uSun * (1. - absorb.r) * vec3(.0, .055, .038) * (.4 + vOpt.w * .6) * smoothstep(.4, 1.6, len);
  vec3 res = mix(c * .97, refl, F) + glint;
  if (!(dot(res, res) < 1e4)) res = uSky * 1.2;
  gl_FragColor = vec4(film(res, gl_FragCoord.xy), 1.);
}
`;
/** items: {x,y,z, w,h,d, yaw, relief, map, seed, lit} in metres, centre positions */
export function glass(items, o = {}) {
  const n = items.length,
    g = new RoundedBoxGeometry(2, 2, 2, 2, 0.4),
    p = g.attributes.position,
    nn = g.attributes.normal;
  for (let i = 0; i < p.count; i++)
    for (const a of ['X', 'Y', 'Z']) {
      const v = p[`get${a}`](i),
        k = nn[`get${a}`](i);
      p[`set${a}`](i, Math.sign(v - k * 0.4) || 1);
    }
  const H = new Float32Array(n * 3),
    O = new Float32Array(n * 4);
  items.forEach((q, i) => {
    H.set([q.w / 2, q.h / 2, q.d / 2], i * 3);
    O.set([q.relief ?? 1, q.map ?? 0, q.seed ?? 0, q.lit ?? 1], i * 4);
  });
  g.setAttribute('iHalf', new InstancedBufferAttribute(H, 3));
  g.setAttribute('iOpt', new InstancedBufferAttribute(O, 4));
  const u = {
    ...U,
    tA: { value: o.mapA?.tex ?? null },
    tB: { value: (o.mapB ?? o.mapA)?.tex ?? null },
    uMix: { value: 0 },
    uF: { value: 0 },
    uR: { value: 1 },
    uSeed: { value: o.seed ?? 1 },
    uT: { value: 0 },
    uDeep: { value: o.deep ?? 2.4 },
    uFine: { value: o.fine ?? 1 },
    uLens: { value: o.lens ?? 0 },
    uCell: { value: new Vector2(...(o.cell ?? [1, 1])) },
    uAsp: { value: o.asp ?? items[0].h / items[0].w },
    uBev: { value: o.bevel ?? 0.012 },
    uTint: { value: new Vector3(...(o.tint ?? [1.35, 0.29, 0.5])) },
  };
  const m = new InstancedMesh(g, new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG }), n);
  m.frustumCulled = false;
  m.u = u;
  m.items = items;
  const M = new Matrix4(),
    Q = new Quaternion(),
    E = new Euler(),
    P = new Vector3(),
    S = new Vector3(1, 1, 1);
  m.place = (i, yaw = items[i].yaw ?? 0, dx = 0, dy = 0) => {
    const q = items[i];
    m.setMatrixAt(i, M.compose(P.set(q.x + dx, q.y + dy, q.z), Q.setFromEuler(E.set(q.pitch ?? 0, yaw, 0)), S));
    m.instanceMatrix.needsUpdate = true;
  };
  items.forEach((_, i) => m.place(i));
  m.lit = (i, v, rel) => {
    O[i * 4 + 3] = v;
    if (rel !== undefined) O[i * 4] = rel;
    g.attributes.iOpt.needsUpdate = true;
  };
  return m;
}

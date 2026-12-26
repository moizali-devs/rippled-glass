// One description of the room, shared by everything that looks at it: the camera, and every ray that leaves a piece of glass.
import { Vector3, Vector4 } from 'three';
const v4 = (n) => Array.from({ length: n }, () => new Vector4(0, 0, 1, 1));
export const U = {
  uPlaster: { value: null },
  uStone: { value: null },
  uLight: { value: [null, null] },
  uRect: { value: v4(2) }, // the light that has landed on the wall: two pictures, and where each sits
  uSun: { value: new Vector3(1, 0.86, 0.66) },
  uSunDir: { value: new Vector3(-0.6, -0.3, -0.7).normalize() },
  uSky: { value: new Vector3(0.4, 0.415, 0.44) },
  uSpread: { value: 0.03 },
  uExp: { value: 1 },
  uFootA: { value: v4(2) },
  uFootB: { value: v4(2) },
  uPlateA: { value: new Vector4() },
  uPlateB: { value: new Vector4() },
  uJoint: { value: new Vector3(9, 33, 3) },
  uOpen: { value: v4(2) },
  uPlane: { value: v4(2) },
};
export const RIPPLE = /* glsl */ `
vec2 ripple(vec2 p, float s, float t) { // slope of a random swell; p in picture widths
  vec2 g = vec2(0.);
  p += .045 * vec2(sin(p.y * 7. + s * 1.3), cos(p.x * 6. + s * 2.1));
  float a = s * 1.7, f = 2.1;
  for (int i = 0; i < 7; i++) {
    vec2 d = vec2(cos(a), sin(a));
    g += d * cos(6.2832 * f * dot(d, p) + s * float(i * i + 1) + t * (.22 + .05 * float(i))) / f;
    a += 2.39996;
    f *= 1.27;
  }
  return g * .085;
}
vec2 swell(
    vec2 q, float asp, float s, float t, float amp, float f,
    float
        fine) { // the whole surface: loose at the rim, a fine shimmer everywhere, calm where it has something to say
  vec2 p = q * vec2(1., asp), e = min(q, 1. - q) * vec2(1., asp);
  float rim = smoothstep(.034, .0, min(e.x, e.y));
  return ripple(p, s, t) * (amp + f * rim * .2) +
         ripple(p * 6.3 + 3., s + 4., t * 1.7) * .026 * fine * (.35 + .65 * f);
}
`;
export const ROOM = /* glsl */ `
uniform sampler2D uPlaster, uStone, uLight[2];
uniform vec4 uRect[2], uFootA[2], uFootB[2], uOpen[2], uPlane[2];
uniform vec3 uSun, uSunDir, uSky, uJoint;
uniform vec4 uPlateA, uPlateB;
uniform float uSpread, uExp;
const vec3 WALL = vec3(1.0, .975, .94), FLOOR = vec3(.93, .90, .86);
vec3 landed0(vec2 p, float lod, float spread) { // sunlight at a point of the wall; blue bends a little more than red
  vec4 R = uRect[0];
  vec2 q = (p - R.xy) / R.zw + .5;
  float in_ = step(0., q.x) * step(0., q.y) * step(q.x, 1.) * step(q.y, 1.);
  vec4 c = textureLod(uLight[0], q, lod);
  if (spread <= 0.) return vec3(c.x * in_);
  vec4 w = textureLod(uLight[0], q, lod + 2.);
  vec2 b = w.yz / max(w.x, .02) * spread;
  b *= min(1., .013 / max(length(b), 1e-5));
  b /= R.zw;
  float r1 = textureLod(uLight[0], q + b, lod).x, r2 = textureLod(uLight[0], q + b * .5, lod).x,
        b1 = textureLod(uLight[0], q - b, lod).x, b2 = textureLod(uLight[0], q - b * .5, lod).x;
  return vec3(r1 * .62 + r2 * .38, r2 * .22 + c.x * .56 + b2 * .22, b1 * .62 + b2 * .38) * in_;
}
float beam0(vec2 p) {
  vec4 a = uOpen[0];
  return smoothstep(a.x - .10, a.x + .10, p.x) * smoothstep(a.y + .10, a.y - .10, p.x) *
         smoothstep(a.w + .09, a.w - .09, p.y) * smoothstep(a.z - .09, a.z + .09, p.y);
}
float shade0(vec2 p, float lod) {
  vec4 R = uRect[0];
  vec2 q = (p - R.xy) / R.zw + .5;
  float in_ = step(0., q.x) * step(0., q.y) * step(q.x, 1.) * step(q.y, 1.);
  return 1. - clamp(textureLod(uLight[0], q, max(lod, 2.1)).w, 0., 1.) * in_;
}
vec3 glow0(vec2 p, float lod) {
  vec4 R = uRect[0];
  vec2 q = (p - R.xy) / R.zw + .5, c = clamp(q, .04, .96);
  return textureLod(uLight[0], c, lod).x * exp(-length((q - c) * R.zw) * 1.6) * uSun;
}
vec3 landed1(vec2 p, float lod, float spread) { // sunlight at a point of the wall; blue bends a little more than red
  vec4 R = uRect[1];
  vec2 q = (p - R.xy) / R.zw + .5;
  float in_ = step(0., q.x) * step(0., q.y) * step(q.x, 1.) * step(q.y, 1.);
  vec4 c = textureLod(uLight[1], q, lod);
  if (spread <= 0.) return vec3(c.x * in_);
  vec4 w = textureLod(uLight[1], q, lod + 2.);
  vec2 b = w.yz / max(w.x, .02) * spread;
  b *= min(1., .013 / max(length(b), 1e-5));
  b /= R.zw;
  float r1 = textureLod(uLight[1], q + b, lod).x, r2 = textureLod(uLight[1], q + b * .5, lod).x,
        b1 = textureLod(uLight[1], q - b, lod).x, b2 = textureLod(uLight[1], q - b * .5, lod).x;
  return vec3(r1 * .62 + r2 * .38, r2 * .22 + c.x * .56 + b2 * .22, b1 * .62 + b2 * .38) * in_;
}
float beam1(vec2 p) {
  vec4 a = uOpen[1];
  return smoothstep(a.x - .10, a.x + .10, p.x) * smoothstep(a.y + .10, a.y - .10, p.x) *
         smoothstep(a.w + .09, a.w - .09, p.y) * smoothstep(a.z - .09, a.z + .09, p.y);
}
float shade1(vec2 p, float lod) {
  vec4 R = uRect[1];
  vec2 q = (p - R.xy) / R.zw + .5;
  float in_ = step(0., q.x) * step(0., q.y) * step(q.x, 1.) * step(q.y, 1.);
  return 1. - clamp(textureLod(uLight[1], q, max(lod, 2.1)).w, 0., 1.) * in_;
}
vec3 glow1(vec2 p, float lod) {
  vec4 R = uRect[1];
  vec2 q = (p - R.xy) / R.zw + .5, c = clamp(q, .04, .96);
  return textureLod(uLight[1], c, lod).x * exp(-length((q - c) * R.zw) * 1.6) * uSun;
}
float plateAt(vec3 p) { // the steel plate: solid except where a slot stands open
  if (uPlateB.z < .5) return 1.;
  vec3 D = -uSunDir, n = vec3(uPlateA.w, 0., uPlateA.z), e = vec3(uPlateA.z, 0., -uPlateA.w),
       q = vec3(uPlateA.x, 0., uPlateA.y) - p;
  float t = dot(q, n) / dot(D, n);
  if (t < 0.) return 1.;
  q = p + D * t - vec3(uPlateA.x, 0., uPlateA.y);
  float u = dot(q, e), s = .006 + .007 * t, w = uPlateB.x,
        b = smoothstep(w + s, w - s, abs(u)) * smoothstep(uPlateB.y + s, uPlateB.y - s, q.y), g = w * .198,
        i = floor(u / g + .5), x = abs(u - i * g);
  float slot = smoothstep(w * .040 + s, w * .040 - s, x) * step(abs(i), 4.5) *
               smoothstep(.035 * uPlateB.y, .05 * uPlateB.y, q.y) * smoothstep(.93 * uPlateB.y, .91 * uPlateB.y, q.y);
  float keep = step(.5, 1. - min(abs(mod(i + 4., 3.) - 1.), 1.));
  return 1. - b * (1. - slot * mix(1., keep, uPlateB.w));
}
vec3 sunAt(vec2 p, vec3 at, float lod,
           float spread) { // sunlight that reaches a point: straight in, or by way of the glass
  float o = max(beam0(p), beam1(p)), h0 = step(dot(at.xz, uPlane[0].xy), uPlane[0].z),
        h1 = step(dot(at.xz, uPlane[1].xy), uPlane[1].z);
  o *= plateAt(at);
  o *= mix(1., shade0(p, lod), h0) * mix(1., shade1(p, lod), h1);
  return landed0(p, lod, spread) * h0 + landed1(p, lod, spread) * h1 + o;
}
vec3 glow(vec2 p, float lod) {
  return glow0(p, lod) + glow1(p, lod);
}
vec3 wallAt(vec3 p, float lod, bool full) {
  vec2 q = p.xy / 2.7;
  vec3 m = textureLod(uPlaster, q, full ? max(lod - 1., 0.) : lod + 1.).xyz;
  vec2 b = (m.xy - .5);
  float up = p.y / 4.6;
  vec3 amb = uSky * (.92 + .14 * smoothstep(-.1, .8, up) - .12 * smoothstep(.8, 1.5, up));
  amb *= 1. + dot(b, vec2(.55, .9) * vec2(sign(-uSunDir.x + 1e-3), 1.)) * .30;
  float ao = 1. - .22 * exp(-p.y * 3.2) - .15 * exp(-p.y * 22.);
  amb *= ao;
  float j = abs(fract((p.x - step(uJoint.y, p.x) * uJoint.z) / uJoint.x) - .5) * uJoint.x, px = .0043 * exp2(lod);
  float line = smoothstep(.003 + px, .002, j) * min(1., .005 / px);
  vec3 sun = sunAt(p.xy, p, lod, full ? uSpread : 0.);
  sun *= clamp(1. - dot(b, uSunDir.xy) * .85, 0., 2.);
  vec3 c = amb * mix(1., .45, line) + uSun * sun * mix(1., .6, line) + glow(p.xy, 7.) * .11 * ao;
  return c * WALL * (.92 + .16 * m.z);
}
float foot(vec3 p, vec4 A, vec4 B) { // soft contact shade under standing glass: one block, or a row of them
  if (B.w == 0.) return 0.;
  float sn = B.w * sqrt(1. - B.z * B.z);
  vec2 q = p.xz - A.xy;
  if (B.y > 1.) q.x -= B.x * clamp(floor(q.x / B.x + .5 * B.y), 0., B.y - 1.) + B.x * (.5 - .5 * B.y);
  q = vec2(B.z * q.x - sn * q.y, sn * q.x + B.z * q.y);
  vec2 d = max(abs(q) - A.zw, 0.);
  float l = length(d);
  return .42 * exp(-l * 26.) + .26 * exp(-l * 5.);
}
vec3 floorBase(
    vec3 p, vec3 m, float lod,
    inout float ao) { // honed stone: sky, contact shade, and whatever sun crosses it on the way to the wall
  float z = p.z;
  vec3 amb = uSky * (1.02 + .10 * smoothstep(0., 6., z));
  ao = 1. - .24 * exp(-z * 2.6) - .13 * exp(-z * 20.);
  ao *= 1. - foot(p, uFootA[0], uFootB[0]);
  ao *= 1. - foot(p, uFootA[1], uFootB[1]);
  vec2 jq = abs(fract(vec2(p.x / 1.8 + .31, z / 1.8 + .12)) - .5) * 1.8;
  float px = .0043 * exp2(lod) * (1. + .25 * z);
  float line = smoothstep(.003 + px, .0015, min(jq.x, jq.y)) * min(1., .006 / px) * .8;
  vec2 vq = vec2(p.x, 0.) + uSunDir.xy * (z / -uSunDir.z);
  vec3 sf = sunAt(vq, p, max(lod, 1.), 0.) * (.40 - dot(m.xy - .5, uSunDir.xz) * 1.1);
  return (amb * ao + uSun * sf + glow(vec2(p.x, .55), 6.5) * .30 * exp(-z * .75) * ao) * FLOOR * (.86 + .28 * m.z) *
         mix(1., .55, line);
}
vec3 floorAt(vec3 p, vec3 rd, float lod) {
  float ao = 1.;
  vec3 m = textureLod(uStone, p.xz / 2.3, lod).xyz;
  vec3 c = floorBase(p, m, lod, ao);
  if (rd.z > -.01) return c;
  float F = .035 + .62 * pow(1. - clamp(-rd.y, 0., 1.), 5.), ty = p.z / rd.z * rd.y;
  vec2 w = vec2(p.x - rd.x * p.z / rd.z, ty) + (m.xy - .5) * .10 * ty;
  return c * (1. - F) + wallAt(vec3(w, 0.), 3.2 + 1.2 * clamp(ty, 0., 2.), false) * F * mix(1., ao, .6);
}
vec3 behind(vec3 d) { // the side of the room the camera stands in, only ever seen in reflections
  float a = atan(d.x, d.z), e = d.y;
  vec3 c = mix(uSky * .62, uSky * 1.25, smoothstep(-.25, .75, e));
  c = mix(c, uSky * .40, smoothstep(.02, -.05, e) * .8);
  float s = sign(-uSunDir.x);
  float w = 0.;
  for (int i = 0; i < 3; i++) {
    float x = a * s - (.42 + .40 * float(i));
    w += smoothstep(.155, .135, abs(x));
  }
  w *= smoothstep(-.02, .01, e) * smoothstep(.86, .80, e);
  c += w * vec3(2.3, 2.25, 2.15) * (.65 + .5 * e);
  float g = smoothstep(.55, .40, abs(a * s + 1.25)) * smoothstep(-.02, .2, e) * smoothstep(1., .5, e);
  return c + g * vec3(.62, .66, .72);
}
vec3 room(vec3 o, vec3 d, float lod, bool full) {
  vec3 c = vec3(0.);
  float tw = d.z < -1e-4 ? -o.z / d.z : 1e5, tf = d.y < -1e-4 ? -o.y / d.y : 1e5;
  vec3 p = o + d * min(tw, tf);
  if (tw < 9e4 && tw < tf)
    c = wallAt(p, lod, full);
  else if (tf < 9e4 && p.z < 14.)
    c = floorAt(p, d, lod);
  else
    c = behind(d);
  return c;
}
vec3 mirrored(vec3 o, vec3 d) { // what a polished face shows of the room
  vec3 c = vec3(0.);
  vec3 w = d.z < -.02 ? o - d * (o.z / d.z) : vec3(0., -1., 0.),
       f = d.y < -.005 ? o - d * (o.y / d.y) : vec3(0., 0., 99.);
  if (w.y > 0.)
    c = uSky * 1.1 + uSun * sunAt(w.xy, w, 3., 0.);
  else if (f.z < 14.) {
    float ao = 1.;
    c = floorBase(f, vec3(.5), 3., ao);
  } else
    c = behind(d);
  return c;
}
vec3 film(vec3 x, vec2 fc) {
  x *= uExp;
  float l = max(max(x.r, x.g), x.b), k = l < .62 ? l : .62 + .38 * (1. - exp(-(l - .62) / .38 * .92));
  vec3 c = x * (k / max(l, 1e-4));
  c = mix(c, vec3(k), .55 * smoothstep(1.1, 3.2, l));
  c = mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  return c + (fract(52.9829 * fract(dot(fc, vec2(.06711056, .00583715)))) - .5) / 255. * 2.6;
}
`;

// Brushed steel, for the plate that holds the rules.
import { ExtrudeGeometry, Mesh, Path, ShaderMaterial, Shape } from 'three';
import { ROOM, U } from './optics.js';
export function steel(geo, dim = 1) {
  return new Mesh(
    geo,
    new ShaderMaterial({
      uniforms: { ...U, uDim: { value: dim } },
      vertexShader: /* glsl */ `
varying vec3 w, n, l;
void main() {
  l = position;
  vec4 q = modelMatrix * vec4(position, 1.);
  w = q.xyz;
  n = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * q;
}
`,
      fragmentShader: /* glsl */ `
${ROOM}
uniform float uDim;
varying vec3 w, n, l;
float h1(float x) {
  return fract(sin(x * 127.1) * 43758.5);
}
float ln(float x) {
  float i = floor(x), f = fract(x);
  return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f));
}
void main() {
  vec3 N = normalize(n), V = normalize(w - cameraPosition);
  float g = (ln(l.y * 420. + ln(l.x * 3.) * 2.) - .5) * .6 + (ln(l.y * 1300.) - .5) * .4;
  float fade = clamp(.004 / max(fwidth(l.y), 1e-5), 0., 1.);
  g *= fade;
  vec3 c = vec3(0.);
  vec3 T = normalize(cross(N, abs(N.y) > .9 ? vec3(1, 0, 0) : vec3(0, 1, 0)));
  for (int i = 0; i < 7; i++) {
    float k = (float(i) - 3.) * .085;
    vec3 r = reflect(V, normalize(N + vec3(0., 1., 0.) * (k * .35 + g * .022) + T * k));
    c += r.y < 0. ? uSky * .85 + uSun * .12 : behind(r);
  }
  c /= 7.;
  vec3 H = normalize(-uSunDir - V);
  float d = max(dot(N, -uSunDir), 0.);
  float s = pow(max(1. - abs(dot(normalize(H - T * dot(H, T)), N) - 1.) * 1., 0.), 60.);
  c = c * vec3(.60, .61, .62) * (1. + g * .09) + uSun * d * (.10 + s * .30) * (1. + g * .18);
  c *= uDim * (1. - .45 * exp(-w.y * 14.)) * (.86 + .2 * smoothstep(0., 2.4, w.y));
  gl_FragColor = vec4(film(c, gl_FragCoord.xy), 1.);
}
`,
    }),
  );
}
export function plate(w, h, d, slots, r = 0.012) {
  // slots: [x, y, w, h] from the centre
  const s = new Shape(),
    a = w / 2,
    b = h / 2,
    box = (S, x0, y0, x1, y1, q) => {
      S.moveTo(x0 + q, y0);
      S.lineTo(x1 - q, y0);
      S.absarc(x1 - q, y0 + q, q, -Math.PI / 2, 0);
      S.lineTo(x1, y1 - q);
      S.absarc(x1 - q, y1 - q, q, 0, Math.PI / 2);
      S.lineTo(x0 + q, y1);
      S.absarc(x0 + q, y1 - q, q, Math.PI / 2, Math.PI);
      S.lineTo(x0, y0 + q);
      S.absarc(x0 + q, y0 + q, q, Math.PI, Math.PI * 1.5);
    };
  box(s, -a, -b, a, b, r);
  for (const [x, y, sw, sh] of slots) {
    const p = new Path();
    box(p, x - sw / 2, y - sh / 2, x + sw / 2, y + sh / 2, Math.min(sw / 2 - 1e-4, 0.03));
    s.holes.push(p);
  }
  const g = new ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelSize: 0.0025,
    bevelThickness: 0.0025,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -d / 2);
  return g;
}

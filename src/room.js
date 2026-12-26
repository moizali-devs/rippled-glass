import { Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { ROOM, U } from './optics.js';
/** wall and floor, solved per pixel behind everything else */
export function buildRoom() {
  const m = new ShaderMaterial({
    uniforms: { ...U, uA: { value: new Vector3() }, uX: { value: new Vector3() }, uY: { value: new Vector3() } },
    depthWrite: false,
    vertexShader: /* glsl */ `
uniform vec3 uA, uX, uY;
varying vec3 d;
void main() {
  d = uA + uX * position.x + uY * position.y;
  gl_Position = vec4(position.xy, .99999, 1.);
}
`,
    fragmentShader: /* glsl */ `
${ROOM}
varying vec3 d;
void main() {
  vec3 r = normalize(d);
  vec3 o = cameraPosition;
  float tw = -o.z / min(r.z, -1e-4), tf = -o.y / min(r.y, -1e-4);
  vec3 p = o + r * min(tw, tf);
  float w = max(length(dFdx(p)), length(dFdy(p)));
  vec3 c = room(o, r, clamp(log2(max(min(w, .05), 1e-5) * 230.), 0., 4.), true);
  gl_FragColor = vec4(film(c, gl_FragCoord.xy), 1.);
}
`,
  });
  const q = new Mesh(new PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  q.renderOrder = 10;
  q.aim = (cam) => {
    const t = Math.tan((cam.fov * Math.PI) / 360),
      e = cam.matrixWorld.elements;
    m.uniforms.uX.value.set(e[0], e[1], e[2]).multiplyScalar(t * cam.aspect);
    m.uniforms.uY.value.set(e[4], e[5], e[6]).multiplyScalar(t);
    m.uniforms.uA.value.set(-e[8], -e[9], -e[10]);
  };
  return q;
}

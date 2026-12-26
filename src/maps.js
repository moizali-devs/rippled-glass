// Loads the solved light maps: for every sample of an even sheet of sun, how far the glass bends it to draw the picture.
import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGFormat,
  RepeatWrapping,
  LinearMipmapLinearFilter,
  TextureLoader,
  NoColorSpace,
} from 'three';
const base = import.meta.env.BASE_URL;
let meta;
export async function loadMap(name) {
  meta ||= fetch(`${base}maps/maps.json`).then((r) => r.json());
  const m = (await meta)[name],
    res = await fetch(`${base}maps/${name}.bin`),
    n = m.w * m.h;
  let raw = new Uint8Array(await res.arrayBuffer());
  if (raw[0] === 31 && raw[1] === 139)
    raw = new Uint8Array(
      await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    );
  const out = new Uint16Array(n * 2),
    half = DataUtils.toHalfFloat;
  for (let k = 0; k < 2; k++) {
    const lo = k * 2 * n,
      hi = lo + n,
      col = new Int32Array(m.w);
    for (let j = 0; j < m.h; j++) {
      let run = 0;
      for (let i = 0; i < m.w; i++) {
        const q = j * m.w + i,
          d = ((raw[lo + q] | (raw[hi + q] << 8)) << 16) >> 16;
        col[i] += d;
        run += col[i];
        out[q * 2 + k] = half(run * m.q);
      }
    }
  }
  const t = new DataTexture(out, m.w, m.h, RGFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.needsUpdate = true;
  return { tex: t, ...m };
}
export async function loadStone(name) {
  const t = await new TextureLoader().loadAsync(`${base}tex/${name}`);
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

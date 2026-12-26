// npm run contrast   (after npm run build)
// Text contrast through every caption, measured against the pixels of the canvas behind the words.
// Prints the worst 1% of samples at six moments of each beat. WCAG asks for 4.5, or 3 for large text.
import { DESKTOP, PHONE, launch, open, serve } from './browser.mjs';
import { ORDER, progress } from '../src/score.js';

const { url, close } = await serve();
const browser = await launch();
for (const [name, options] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  const page = await open(browser, url, options);
  const table = {};
  for (const [i, beat] of ORDER.entries()) {
    const moments = [0.02, 0.2, 0.4, 0.6, 0.8, 1].map((t) => progress(i, t));
    table[beat] = await page.evaluate(
      ([beat, moments]) => {
        const canvas = document.getElementById('stage');
        const gl = canvas.getContext('webgl2');
        const { width: W, height: H } = canvas;
        const px = new Uint8Array(W * H * 4);
        const scale = W / innerWidth;
        const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
        const luminance = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
        return moments.map((p) => {
          window.__glass.at(p);
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const all = [];
          for (const el of document.querySelectorAll(`[data-beat=${beat}] :is(h1, h2, p)`)) {
            if (el.classList.contains('links')) continue;
            const text = luminance(...getComputedStyle(el).color.match(/\d+/g).map(Number));
            const range = document.createRange();
            range.selectNodeContents(el);
            for (const r of range.getClientRects())
              for (let y = r.top; y < r.bottom; y += 6)
                for (let x = r.left; x < r.right; x += 6) {
                  const k = ((H - 1 - Math.round(y * scale)) * W + Math.round(x * scale)) * 4;
                  const behind = luminance(px[k], px[k + 1], px[k + 2]);
                  all.push((Math.max(behind, text) + 0.05) / (Math.min(behind, text) + 0.05));
                }
          }
          all.sort((a, b) => a - b);
          return +all[Math.floor(all.length * 0.01)].toFixed(1);
        });
      },
      [beat, moments],
    );
  }
  console.log(name);
  console.table(table);
}
await browser.close();
await close();
process.exit(0);

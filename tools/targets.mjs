// npm run targets
// Draws the pictures the glass has to throw, in the site's own typeface: one greyscale PNG each, read by tools/ot.py
import fs from 'node:fs';
import { launch } from './browser.mjs';
const out = process.argv[2] || 'targets';
fs.mkdirSync(out, { recursive: true });
const font = fs
  .readFileSync('node_modules/@fontsource-variable/jost/files/jost-latin-wght-normal.woff2')
  .toString('base64');
const b = await launch(),
  pg = await b.newPage();
await pg.setContent(
  `<style>@font-face{font-family:J;src:url(data:font/woff2;base64,${font});font-weight:100 900}</style><p style="font:500 20px J">a</p>`,
);
await pg.evaluate(() => document.fonts.load('500 40px J'));
const pics = await pg.evaluate(() => {
  const make = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.t = (s, x, y, px, wt = 500, al = 'left', sp = 0) => {
      g.font = `${wt} ${px}px J`;
      g.letterSpacing = sp + 'px';
      g.textAlign = al;
      g.textBaseline = 'alphabetic';
      g.fillText(s, x, y);
      return g.measureText(s).width;
    };
    g.fit = (s, x0, x1, y, wt = 500) => {
      g.font = `${wt} 100px J`;
      const m = g.measureText(s),
        px = (100 * (x1 - x0)) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
      g.font = `${wt} ${px}px J`;
      const n = g.measureText(s);
      g.fillText(s, x0 + n.actualBoundingBoxLeft, y);
      return px;
    };
    g.l = (x0, y0, x1, y1, lw) => {
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    };
    f(g, w, h);
    return c.toDataURL('image/png');
  };
  const list = (g, w, h, items) => {
    g.t('Example', 74, 104, 52, 500);
    items.forEach((s, i) => {
      if (!s) return;
      const y = 226 + i * 116;
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(74, y - 24);
      g.lineTo(94, y - 3);
      g.lineTo(130, y - 48);
      g.stroke();
      g.t(s, 172, y, 82, 500);
    });
  };
  const doc = (g, x, y, w, h, title, kind) => {
    const u = w / 300;
    g.lineWidth = 6 * u;
    g.strokeRect(x, y, w, h);
    const px = 41 * u;
    const lines = title.split('|');
    lines.forEach((s, i) => g.t(s, x + 28 * u, y + (62 + i * 44) * u, px, 600));
    let yy = y + (62 + lines.length * 44) * u;
    const R =
      kind === 0
        ? [1, 0.92, 0.97, 0.6, 0, 1, 0.86, 0.95, 0.4]
        : kind === 1
          ? [0.45, 0, 0.98, 1, 0.9, 0.96, 0.7, 0, 0.35]
          : [0.7, 0.6, 0.78, 0.5, 0.66, 0.74, 0.55];
    const step = (kind === 2 ? 36 : 29) * u;
    g.save();
    g.lineCap = 'butt';
    for (const r of R) {
      if (yy > y + h - 24 * u) break;
      if (r) {
        if (kind === 2) {
          g.lineWidth = 5 * u;
          g.beginPath();
          g.moveTo(x + 30 * u, yy - 5 * u);
          g.lineTo(x + 38 * u, yy + 4 * u);
          g.lineTo(x + 53 * u, yy - 13 * u);
          g.stroke();
          g.l(x + 72 * u, yy, x + 72 * u + (w - 100 * u) * r, yy, 7 * u);
        } else g.l(x + 29 * u, yy, x + 29 * u + (w - 58 * u) * r, yy, 7 * u);
      }
      yy += step;
    }
    g.restore();
  };
  const tally = (g, w, h, cols, n) => {
    const rows = Math.ceil(275 / 5 / cols),
      cw = w / (cols + 0.5),
      ch = h / (rows + 0.35),
      sh = ch * 0.62;
    let k = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = cw * (c + 0.42),
          y = ch * (r + 0.36);
        for (let i = 0; i < 5; i++) {
          if (k >= n) return;
          const j = Math.sin(k * 12.9) * cw * 0.012,
            d = cw * 0.155;
          if (i < 4) g.l(x + i * d + j, y, x + i * d - j, y + sh, cw * 0.058);
          else g.l(x - d * 0.75, y + sh * 0.78, x + 3.75 * d, y + sh * 0.22, cw * 0.058);
          k++;
        }
      }
  };
  const P = {};
  P.name = make(1152, 480, (g, w, h) => g.fit('Moiz Ali', 70, w - 70, 362, 500));
  P['name-tall'] = make(800, 720, (g, w, h) => {
    const px = g.fit('Moiz', 70, w - 60, 330, 500);
    g.t('Ali', 66, 330 + px * 0.98, px, 500);
  });
  P.lens = make(1152, 448, (g, w) => {
    g.fit('YoutubeDL.py', 60, w - 60, 200, 500);
    g.fit('lines 1257 to 1486', 60, w - 60, 372, 500);
  });
  P.list4 = make(960, 640, (g, w, h) =>
    list(g, w, h, ['Send the summary', 'Book the next call', 'Update the budget', 'Fix the old ticket']),
  );
  P.list3 = make(960, 640, (g, w, h) => list(g, w, h, ['Send the summary', 'Book the next call', 'Update the budget']));
  P.docs = make(1152, 512, (g, w, h) => {
    doc(g, 52, 50, 300, 412, 'Case|report', 0);
    doc(g, 426, 50, 300, 412, 'Appeal|draft', 1);
    doc(g, 800, 50, 300, 412, 'Evidence|checklist', 2);
  });
  P['docs-tall'] = make(640, 896, (g, w, h) =>
    ['Case report', 'Appeal draft', 'Evidence checklist'].forEach((s, i) => {
      const y = 34 + i * 284,
        x = 40;
      g.lineWidth = 7;
      g.strokeRect(x, y, w - 80, 256);
      g.t(s, x + 32, y + 74, 58, 600);
      g.save();
      g.lineCap = 'butt';
      [
        [0.98, 0.84, 0.92],
        [0.42, 0.97, 0.7],
        [0.7, 0.58, 0.77],
      ][i].forEach((r, k) => {
        const yy = y + 124 + k * 44;
        let x0 = x + 34;
        if (i === 2) {
          g.lineWidth = 7;
          g.beginPath();
          g.moveTo(x0, yy - 4);
          g.lineTo(x0 + 10, yy + 7);
          g.lineTo(x0 + 30, yy - 16);
          g.stroke();
          x0 += 52;
        }
        g.l(x0, yy, x0 + 480 * r, yy, 10);
      });
      g.restore();
    }),
  );
  P.tally = make(1152, 544, (g, w, h) => tally(g, w, h, 11, 273));
  P['tally-tall'] = make(720, 896, (g, w, h) => tally(g, w, h, 6, 273));
  P.pools = make(1152, 512, (g, w, h) =>
    ['Positive', 'Neutral', 'Negative'].forEach((s, i) => g.t(s, w * (0.18 + 0.32 * i), h * 0.87, 82, 500, 'center')),
  );
  P['pools-tall'] = make(640, 896, (g, w, h) =>
    ['Positive', 'Neutral', 'Negative'].forEach((s, i) => g.t(s, w * 0.5, h * (0.305 + 0.32 * i), 78, 500, 'center')),
  );
  P.talk = make(1152, 448, (g, w) => g.fit('Let’s talk', 80, w - 80, 325, 500));
  return P;
});
for (const [k, v] of Object.entries(pics)) fs.writeFileSync(`${out}/${k}.png`, Buffer.from(v.split(',')[1], 'base64'));
const pg2 = await b.newPage({ viewport: { width: 1500, height: 100 } });
await pg2.setContent(
  '<body style="background:#555;margin:4px">' +
    Object.values(pics)
      .map((v) => `<img height=300 style="margin:4px" src="${v}">`)
      .join(''),
);
await pg2.waitForTimeout(200);
await pg2.screenshot({ path: out + '/_sheet.png', fullPage: true });
await b.close();

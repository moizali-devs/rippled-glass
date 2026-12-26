// npm run media   (after npm run build)
// Takes every picture in the README and the social image. Needs ffmpeg on the PATH, or its location in FFMPEG.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DESKTOP, PHONE, at, launch, open, serve } from './browser.mjs';
import { STOPS } from '../src/score.js';

const OUT = 'docs/images';
const ON_PHONES = ['hero', 'devlens', 'notes', 'rules', 'reviews', 'running'];
const FPS = 15;
const ffmpeg = (...args) =>
  execFileSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rippled-glass-'));
const { url, close } = await serve();
const browser = await launch();

async function desktop() {
  const page = await open(browser, url, { ...DESKTOP, deviceScaleFactor: 1.25 });
  for (const [i, [beat, p]] of Object.entries(STOPS).entries()) {
    await at(page, p);
    await page.screenshot({ path: `${OUT}/${i + 1}-${beat}.jpg`, type: 'jpeg', quality: 86 });
  }
  await page.context().close();
}

// six phones side by side on a transparent strip
async function phones() {
  const page = await open(browser, url, PHONE);
  const shots = [];
  for (const beat of ON_PHONES) {
    await at(page, STOPS[beat]);
    shots.push((await page.screenshot({ type: 'jpeg', quality: 92 })).toString('base64'));
  }
  await page.context().close();
  const strip = await browser.newPage({ viewport: { width: 1860, height: 660 } });
  await strip.setContent(
    `<body style="margin:0;padding:10px;display:flex;gap:20px;background:transparent">${shots
      .map((s) => `<img style="width:290px;border-radius:26px" src="data:image/jpeg;base64,${s}">`)
      .join('')}`,
  );
  await strip.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await strip.screenshot({ path: `${tmp}/phones.png`, omitBackground: true });
  ffmpeg('-i', `${tmp}/phones.png`, '-quality', '88', `${OUT}/phones.webp`);
}

async function social() {
  const page = await open(browser, url, { viewport: { width: 1200, height: 630 } });
  await at(page, 0);
  await page.screenshot({ path: 'public/social.jpg', type: 'jpeg', quality: 88 });
  await page.context().close();
}

// the ripples gather into the name, one trip through the scroll, then a fast rewind, so the clip loops
async function loop() {
  const page = await open(browser, url, { viewport: { width: 1280, height: 800 } });
  await page.addStyleTag({ content: '[data-on] { transition: none !important }' });
  const span = (seconds, fn) => {
    const length = Math.round(seconds * FPS);
    return Array.from({ length }, (_, i) => fn(i / length));
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const track = [
    ...span(1.4, (t) => [0, smooth(t)]),
    ...span(0.6, () => [0, 1]),
    ...span(15, (t) => [t, 1]),
    ...span(1.2, () => [1, 1]),
    ...span(1.5, (t) => [1 - smooth(t), 1 - smooth(t)]),
  ];
  for (const [i, [p, intro]] of track.entries()) {
    await page.evaluate(([p, time, intro]) => window.__glass.at(p, time, intro), [p, i / FPS, intro]);
    await page.screenshot({ path: `${tmp}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
  }
  await page.context().close();
  ffmpeg('-framerate', `${FPS}`, '-i', `${tmp}/%04d.jpg`, '-vf', 'scale=800:-2:flags=lanczos',
    '-c:v', 'libwebp_anim', '-quality', '55', '-compression_level', '6', '-loop', '0', `${OUT}/scroll.webp`); // prettier-ignore
}

for (const take of [desktop, phones, social, loop]) await take();
await browser.close();
await close();
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(0);

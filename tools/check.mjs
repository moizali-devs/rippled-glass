// npm run check   (after npm run build)
// Scrolls to the end and back at four window sizes and compares the frames pixel for pixel, tests the links,
// then opens the still versions, also after losing the graphics context half way.
import fs from 'node:fs';
import { DESKTOP, PHONE, launch, open, serve } from './browser.mjs';

const OUT = 'shots/check';
const STOPS = [0, 0.13, 0.2, 0.3, 0.42, 0.5, 0.6, 0.7, 0.88, 1];
const SIZES = {
  desktop: DESKTOP,
  phone: PHONE,
  tablet: { viewport: { width: 820, height: 1180 } },
  large: { viewport: { width: 1920, height: 1080 } },
};
fs.mkdirSync(OUT, { recursive: true });
const { url, close } = await serve();
let failed = 0;
const report = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', name, detail);
};

// scrolls in steps, then waits until the damped scroll has landed exactly on its target
const scroll = async (page, f) => {
  const [from, max] = await page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight]);
  for (let i = 1; i <= 8; i++) {
    await page.evaluate((y) => scrollTo(0, y), from + ((Math.round(f * max) - from) * i) / 8);
    await page.waitForTimeout(30);
  }
  const settled = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    return window.__glass.p === Math.min(1, Math.max(0, scrollY / max));
  };
  await page.waitForFunction(settled).catch(async (e) => {
    const state = await page.evaluate(() => ({
      progress: window.__glass.p,
      scroll: scrollY / (document.documentElement.scrollHeight - innerHeight),
      contextLost: document.getElementById('stage').getContext('webgl2').isContextLost(),
    }));
    throw new Error(`scroll did not settle: ${JSON.stringify(state)} ${page.log.join(' | ')}`, { cause: e });
  });
};

// Keeps the frame at this scroll position the first time, compares with it the second time.
// Returns how many colour values differ, the largest difference out of 255, and whether the captions match.
const compare = (page, stop) =>
  page.evaluate((stop) => {
    const canvas = document.getElementById('stage');
    const gl = canvas.getContext('webgl2');
    const px = new Uint8Array(canvas.width * canvas.height * 4);
    const p = window.__glass.p;
    window.__glass.at(p);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const words = [...document.querySelectorAll('.beat')].map((e) => e.style.cssText).join('|');
    window.__glass.free();
    const kept = (window.kept ||= {});
    const first = kept[stop];
    if (!first) {
      kept[stop] = { px, words, p };
      return null;
    }
    let values = 0;
    let largest = 0;
    for (let i = 0; i < px.length; i++) {
      const d = Math.abs(px[i] - first.px[i]);
      if (d) values++;
      if (d > largest) largest = d;
    }
    return { values, largest, words: words === first.words, p: p === first.p };
  }, stop);

const browser = await launch();
// one at a time, because they share the GPU
for (const [name, options] of Object.entries(SIZES)) {
  const page = await open(browser, url, options);
  const ready = await page.evaluate(() => document.documentElement.dataset.ready);
  report(`${name}: scene starts`, ready === '1', ready);
  for (const f of STOPS) {
    await scroll(page, f);
    await compare(page, f);
  }
  const bad = [];
  for (const f of [...STOPS].reverse()) {
    await scroll(page, f);
    const d = await compare(page, f);
    if (d.values || !d.words || !d.p) bad.push(`${f}: ${JSON.stringify(d)}`);
  }
  report(`${name}: same frames scrolling down and up`, !bad.length, bad.join(' ') || `${STOPS.length} stops`);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  report(`${name}: no sideways scroll`, over <= 0, over > 0 ? `${over}px` : '');
  // each link must be the top element at its own centre when its beat is on screen
  const covered = [];
  for (const [i, beat] of [
    [1, 'devlens'],
    [7, 'contact'],
  ]) {
    await page.evaluate((i) => window.__glass.at(window.__glass.progress(i, 0.7)), i);
    await page.waitForTimeout(620);
    covered.push(
      ...(await page.evaluate(
        (beat) =>
          [...document.querySelectorAll(`[data-beat=${beat}] a`)]
            .filter((a) => {
              const r = a.getClientRects()[0];
              return !a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            })
            .map((a) => a.textContent),
        beat,
      )),
    );
  }
  report(`${name}: links can be clicked`, !covered.length, covered.join(', '));
  if (name === 'desktop') {
    await page.evaluate(() => window.__glass.free());
    await page.setViewportSize({ width: 600, height: 900 }); // loads the tall room on the fly
    await page.waitForTimeout(2500);
    const frame = await page.evaluate(() => document.documentElement.dataset.frame);
    report('desktop: a narrow window switches to the tall room', frame === 'tall', frame);
  }
  report(`${name}: console is clean`, !page.log.length, page.log.join(' | '));
  await page.context().close();
}

const isStill = (page) =>
  page.evaluate(
    () =>
      document.documentElement.classList.contains('still') &&
      [...document.querySelectorAll('.beat')].every(
        (e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity === '1',
      ),
  );
const still = async (browser, name, target, options) => {
  const page = await open(browser, target, options);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  report(`${name}: still page with every caption`, (await isStill(page)) && !page.log.length, page.log.join(' | '));
  await page.context().close();
};
// the graphics context goes away in the middle of a visit; a resize afterwards must not bring the scene back
const lost = async (name, options, at, beat) => {
  const page = await open(browser, url, options);
  await scroll(page, at);
  await page.evaluate(() =>
    document.getElementById('stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
  );
  await page.waitForTimeout(400);
  const onScreen = await page.evaluate(
    (beat) => Math.abs(document.querySelector(`[data-beat=${beat}]`).getBoundingClientRect().top) < 2,
    beat,
  );
  const { width, height } = options.viewport;
  await page.setViewportSize({ width: width - 20, height });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/context-lost-${name}.png`, fullPage: true });
  report(`${name}, graphics context lost: still page with every caption`, await isStill(page));
  report(`${name}, graphics context lost: the reader keeps their place`, onScreen, beat);
  await page.context().close();
};
await still(browser, 'reduced-motion', url, { ...DESKTOP, reducedMotion: 'reduce' });
await still(browser, 'still-phone', `${url}?still`, PHONE);
await lost('desktop', DESKTOP, 0.6, 'guard');
await lost('phone', PHONE, 0.5, 'rules'); // between two captions
await browser.close();

const noGL = await launch(['--disable-gpu', '--disable-3d-apis']); // WebGL really switched off
await still(noGL, 'webgl-off', url, DESKTOP);
await noGL.close();
await close();
process.exit(failed ? 1 : 0);

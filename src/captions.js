import { clamp, local, ORDER } from './score.js';
const s = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export function captions() {
  const els = ORDER.map((k, i) => ({ el: document.querySelector(`[data-beat=${k}]`), i, o: '' })),
    marks = [...document.querySelectorAll('[data-on]')].map((el) => ({
      el,
      i: ORDER.indexOf(el.closest('.beat').dataset.beat),
      t: +el.dataset.on,
      v: null,
    }));
  return (p) => {
    for (const c of els) {
      const t = local(c.i, p),
        a = c.i ? s(-0.22, 0.02, t) : 1,
        b = c.i === ORDER.length - 1 ? 0 : s(1.02, 1.24, t),
        o = (a * (1 - b)).toFixed(3),
        y = ((1 - a) * 22 - b * 22).toFixed(2),
        key = `${o} ${y}`;
      if (key === c.o) continue;
      c.o = key;
      c.el.style.opacity = o;
      c.el.style.visibility = +o > 0.01 ? 'visible' : 'hidden';
      c.el.style.transform = `translate3d(0,${y}px,0)`;
    }
    for (const m of marks) {
      const v = local(m.i, p) >= m.t;
      if (v !== m.v) {
        m.v = v;
        m.el.classList.toggle('on', v);
      }
    }
  };
}

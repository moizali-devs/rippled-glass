// Where the scroll is: eight stays with a walk between them. Everything on the page is a function of one number.
export const ORDER = ['hero', 'devlens', 'notes', 'rules', 'guard', 'reviews', 'running', 'contact'];
const STAY = [0.45, 1.25, 1.6, 1.3, 1.6, 1.45, 1.7, 0.35],
  WALK = 0.95;
const at = [];
let total = 0;
STAY.forEach((s, i) => {
  at.push([total, total + s]);
  total += s + (i < STAY.length - 1 ? WALK : 0);
});
export const LENGTH = total;
/** local time of beat i: 0..1 while the camera stays, -1..0 walking in, 1..2 walking out */
export const local = (i, p) => {
  const x = p * total,
    [a, b] = at[i];
  return x < a ? (x - a) / WALK : x > b ? 1 + (x - b) / WALK : i === ORDER.length - 1 && x >= b ? 1 : (x - a) / (b - a);
};
export const progress = (i, t) => {
  const [a, b] = at[i];
  return Math.min(1, Math.max(0, (t < 0 ? a + t * WALK : t > 1 ? b + (t - 1) * WALK : a + t * (b - a)) / total));
};
const best = { hero: 0, devlens: 0.72, notes: 0.86, rules: 0.75, guard: 0.86, reviews: 0.8, running: 0.88, contact: 1 };
export const STOPS = Object.fromEntries(ORDER.map((k, i) => [k, progress(i, best[k])]));
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

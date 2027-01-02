// Small helpers shared by the whole simulation. Nothing here touches the page, so the rules can run in node.

// A seeded generator whose whole state is one number, so that it can live inside a save.
export function makeRng(seed) {
  const r = { s: seed >>> 0 };
  return r;
}
export function rnd(r) {
  r.s = (r.s + 0x6D2B79F5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (r, a, b) => a + Math.floor(rnd(r) * (b - a + 1));
export const pick = (r, a) => a[Math.floor(rnd(r) * a.length)];
export const chance = (r, p) => rnd(r) < p;
export function shuffle(r, a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(r) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const sum = (a, f) => { let t = 0; for (const x of a) t += f ? f(x) : x; return t; };
export const maxBy = (a, f) => { let b = null, bv = -Infinity; for (const x of a) { const v = f(x); if (v > bv) { bv = v; b = x; } } return b; };
export const minBy = (a, f) => maxBy(a, x => -f(x));
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// Value noise and its sums.
export function noise2(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
  };
}
export const fbm = (n, x, y, o = 4) => { let a = .5, t = 0, w = 0; for (let i = 0; i < o; i++) { t += n(x, y) * a; w += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return t / w; };
export const ridge = (n, x, y, o = 4) => { let a = .5, t = 0, w = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(n(x, y) * 2 - 1); t += v * v * a; w += a; a *= .5; x = x * 2.1 + 31.7; y = y * 2.1 + 11.3; } return t / w; };

// A binary heap for the path finder.
export class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) {
    const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v);
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v, top = V[0], k = K.pop(), v = V.pop(), n = K.length;
    if (n) { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; }
    return top;
  }
}

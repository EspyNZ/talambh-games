// Trees and grass. Each is a handful of small cards that carry a picture of leaves, painted here once when the game starts.
import * as THREE from '../../vendor/three.module.js';
import { hash } from './kit.js';

// The sheet: [left, top, width, height] of each picture, in pixels.
const W = 1024, H = 512, CELL = { fir: [0, 0, 256, 512], star: [256, 0, 256, 256], leafA: [512, 0, 256, 256], leafB: [768, 0, 256, 256], palm: [256, 256, 256, 256], grass: [512, 256, 384, 256], solid: [1000, 480, 16, 16] };
let sheet;
export function leafSheet() {
  if (sheet) return sheet; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); let k = 0; const r = () => hash(++k * 1.618), rr = (a, b) => a + r() * (b - a); x.lineCap = 'round';
  const needle = (x0, y0, a, l, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); x.stroke(); };
  const green = (h, s, l) => `hsl(${h + rr(-7, 7)},${s + rr(-6, 6)}%,${l}%)`;
  // a bough with needles on both sides
  const bough = (x0, y0, a, len, l) => { const n = len / 2.3; for (let i = 0; i < n; i++) { const t = i / n, px = x0 + Math.cos(a) * len * t, py = y0 + Math.sin(a) * len * t + t * t * len * .12, q = (1 - t * .6) * 17; for (const s of [-1, 1]) needle(px, py, a + s * rr(.5, 1.05), q * rr(.6, 1.1), green(112, 30, l + rr(-6, 7)), 2.2); } };
  // fir from the side
  x.fillStyle = '#3b2c20'; x.fillRect(122, 60, 12, 448); for (let y = 468; y > 26; y -= 15) { const t = (468 - y) / 450, half = (1 - t) ** .88 * 108 + 7; for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, l = half * rr(.55, 1.08); bough(128, y + rr(-9, 9), s > 0 ? rr(.1, .42) : Math.PI - rr(.1, .42), l, 15 + t * 10 + (s < 0 ? 4 : 0)); } } bough(128, 34, -1.57, 26, 25);
  // fir from above
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + rr(-.12, .12); bough(384, 128, a, rr(82, 112), 19); } for (let i = 0; i < 9; i++) bough(384, 128, i / 9 * 6.283 + .3, rr(40, 62), 26);
  // clumps of broad leaves: dark ones first, light ones on top and to the left
  for (const [cx, seed] of [[640, 1], [896, 2]]) for (let i = 0; i < 900; i++) { const t = i / 900, a = r() * 6.283, d = Math.sqrt(r()) * (112 - t * 22) * (.8 + .26 * Math.sin(a * 5 + seed * 2) * Math.cos(a * 3)), px = cx + Math.cos(a) * d - t * 6, py = 128 + Math.sin(a) * d * .9 - t * 8, li = 15 + t * 15 + (1 - (py / 256)) * 9 + rr(-4, 5); x.save(); x.translate(px, py); x.rotate(r() * 6.283); x.fillStyle = green(86, 36, li); x.beginPath(); x.ellipse(0, 0, rr(5, 9), rr(2.6, 4.2), 0, 0, 7); x.fill(); x.restore(); }
  // a palm frond, from the trunk (left) to its tip (right)
  x.strokeStyle = '#6d7a3c'; x.lineWidth = 5; x.beginPath(); x.moveTo(262, 384); x.quadraticCurveTo(390, 366, 502, 392); x.stroke(); for (let i = 0; i < 58; i++) { const t = i / 58, px = 268 + t * 228, py = 384 - Math.sin(t * 3) * 14 + t * 8; for (const s of [-1, 1]) needle(px, py, s * rr(.75, 1.05), (1 - Math.abs(t - .4) * 1.1) * rr(74, 92), green(84, 36, 27 + rr(-6, 8)), 4); }
  // a tuft of grass. Pale, so that the ground can colour it
  for (let i = 0; i < 120; i++) { const px = rr(560, 850), h = rr(70, 215) * (1 - Math.abs(px - 704) / 230), b = rr(-46, 46); const g = x.createLinearGradient(0, 508, 0, 508 - h); const l = rr(52, 74); g.addColorStop(0, `hsl(70,18%,${l * .55}%)`); g.addColorStop(1, `hsl(64,26%,${l}%)`); x.strokeStyle = g; x.lineWidth = rr(3, 6); x.beginPath(); x.moveTo(px, 508); x.quadraticCurveTo(px + b * .2, 508 - h * .6, px + b, 508 - h); x.stroke(); }
  x.fillStyle = '#fff'; x.fillRect(...CELL.solid);
  const D = x.getImageData(0, 0, W, H), d = D.data, out = new Uint8Array(d.length); const tone = [40, 56, 26]; for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const j = (y * W + i) * 4, a = d[j + 3], pale = y > 256 && i > 512, t = pale ? [140, 140, 100] : tone, q = a < 128 ? a / 128 : 1; for (let e = 0; e < 3; e++) out[j + e] = t[e] + (d[j + e] - t[e]) * q; out[j + 3] = a; }
  sheet = new THREE.DataTexture(out, W, H); sheet.colorSpace = THREE.SRGBColorSpace; sheet.magFilter = THREE.LinearFilter; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.generateMipmaps = true; sheet.anisotropy = 4; sheet.needsUpdate = true; return sheet;
}
class Cards {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  // one card. o: centre of its lower edge (or its middle if mid), r: along, t: up. nf gives the normal at a point.
  card(o, r, t, cell, nf, sh = 1, mid = 0) { const [X, Y, w, h] = CELL[cell], b = this.p.length / 3, m = mid ? .5 : 0; for (const [a, e] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const p = [0, 1, 2].map(k => o[k] + r[k] * a + t[k] * (e - m)); this.p.push(...p); let n = nf(p); const l = Math.hypot(...n) || 1; this.n.push(n[0] / l, n[1] / l, n[2] / l); this.u.push((X + 3 + (a + .5) * (w - 6)) / W, (Y + 3 + (1 - e) * (h - 6)) / H); const f = typeof sh === 'function' ? sh(p) : sh; this.c.push(f, f, f); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  trunk(P, n, col) { const [X, Y] = CELL.solid, b = this.p.length / 3, c = new THREE.Color(col); for (const [x, y, z, r] of P) for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; this.p.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); this.n.push(Math.cos(a), .1, Math.sin(a)); this.u.push((X + 8) / W, (Y + 8) / H); this.c.push(c.r, c.g, c.b); } for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) { const q = b + j * (n + 1) + i; this.i.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
  done() { const g = new THREE.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('color', this.c, 3); F('mask', new Array(this.p.length / 3).fill(2), 1); g.setIndex(this.i); return g; }
}
// 0 fir, 1 broad-leaved, 2 palm. About .45 high. fine: for the battlefield, where you stand among them.
export function treeGeo(kind, fine) {
  const g = new Cards();
  if (kind === 0) {
    const nf = p => [p[0] * 5, .55, p[2] * 5], sh = p => .62 + Math.min(1, p[1] / .5) * .6; if (fine) g.trunk([[0, -.02, 0, .014], [0, .5, 0, .003]], 6, '#4a382a'); const V = fine ? 4 : 2; for (let i = 0; i < V; i++) { const a = i / V * 3.1416 + .3, w = .25; g.card([0, .01, 0], [Math.cos(a) * w, 0, Math.sin(a) * w], [0, .53, 0], 'fir', nf, sh); }
    const T = fine ? 7 : 3; for (let i = 0; i < T; i++) { const t = (i + .6) / T, w = .27 * (1 - t) ** .85 + .02, a = i * 1.1; g.card([0, .07 + t * .38, 0], [Math.cos(a) * w, 0, Math.sin(a) * w], [-Math.sin(a) * w, .012, Math.cos(a) * w], 'star', p => [p[0] * 3, 1, p[2] * 3], .7 + t * .55, 1); }
  } else if (kind === 1) {
    g.trunk(fine ? [[0, -.02, 0, .03], [.004, .07, 0, .019], [0, .2, .005, .014], [.01, .32, 0, .005]] : [[0, -.02, 0, .022], [0, .2, 0, .012]], fine ? 7 : 4, '#5a4734'); if (fine) for (let i = 0; i < 4; i++) { const a = i * 1.6 + .4; g.trunk([[0, .13 + i * .015, 0, .01], [Math.cos(a) * .09, .24, Math.sin(a) * .09, .004]], 4, '#5a4734'); }
    const N = fine ? 30 : 9, C = [0, .29, 0], nf = p => [(p[0] - C[0]) * 1.2, (p[1] - C[1]) * 1.3 + .1, (p[2] - C[2]) * 1.2], sh = p => .55 + Math.min(1, Math.max(0, (p[1] - .12) / .32)) * .65; for (let i = 0; i < N; i++) { const t = (i + .5) / N, y = 1 - 1.75 * t, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, R = fine ? .125 : .1, c = [Math.cos(a) * q * R, C[1] + y * .11, Math.sin(a) * q * R], s = (fine ? .15 : .21) * (.85 + hash(i * 3.7) * .35), b = hash(i * 1.9) * 6.283, e = (hash(i * 5.1) - .5) * 1.5 + (y > .5 ? 1.2 : .2); g.card(c, [Math.cos(b) * s, 0, Math.sin(b) * s], [-Math.sin(b) * Math.sin(e) * s, Math.cos(e) * s, Math.cos(b) * Math.sin(e) * s], i % 2 ? 'leafA' : 'leafB', nf, sh, 1); }
  } else {
    g.trunk([[0, -.02, 0, .018], [.02, .12, 0, .012], [.03, .3, .01, .01]], fine ? 7 : 4, '#8a7050'); const N = fine ? 13 : 7; for (let i = 0; i < N; i++) { const a = i / N * 6.283 + i % 2 * .2, up = i % 2 ? .05 : -.045, ca = Math.cos(a), sa = Math.sin(a), l = .2, w = .13; g.card([.03 + ca * l * .5, .3 + up * .5, .01 + sa * l * .5], [ca * l, up, sa * l], [-sa * w, .01, ca * w], 'palm', p => [ca * .4, 1, sa * .4], 1, 1); }
  } return g.done();
}
export function grassGeo() { const g = new Cards(); for (let i = 0; i < 2; i++) { const a = i * 1.5708 + .4; g.card([0, -.04, 0], [Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], [0, .62, 0], 'grass', () => [0, 1, 0], p => p[1] > .2 ? 1.05 : .8); } return g.done(); }

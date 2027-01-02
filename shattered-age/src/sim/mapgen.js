// Builds the world: height, climate, rivers, deposits and landmarks. The same settings always give the same world, so a save only keeps the settings.
import { makeRng, rnd, rint, pick, clamp, lerp, smooth, noise2, fbm, ridge, dist2, shuffle } from './util.js';
import { TALAMBH_N, TALAMBH_RLE } from '../data/talambh-map.js';
import { LANDMARKS, DEPOSITS, TALAMBH_LANDMARKS } from '../data/world.js';

// What a cell is.
export const B = { DEEP: 0, SHALLOW: 1, GRASS: 2, PLAIN: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6, DESERT: 7, TUNDRA: 8, SNOW: 9, MARSH: 10, ASH: 11 };
export const BIOME_NAMES = ['Deep sea', 'Coastal water', 'Grassland', 'Dry plain', 'Forest', 'Hills', 'Mountains', 'Desert', 'Tundra', 'Snowfield', 'Marsh', 'Ash wood'];
const FERT = [0, .18, .85, .55, .38, .32, .03, .1, .2, .06, .35, .3];
const WOOD = [0, 0, .14, .06, 1, .3, .15, .01, .15, .05, .3, .8];
// How long a cell takes to walk over, against open grass.
export const WALK = [0, 0, 1, 1, 1.5, 1.6, 4.5, 1.4, 1.3, 2.0, 2.1, 1.5];

export const SIZES = { small: 144, medium: 192, large: 240 };
export const LIBRARY = {
  talambh: { name: 'Talambh', about: 'The known world: the Spine, the Gulf of Arden, the ice in the north and the desert in the east.' },
  continents: { name: 'Two continents', about: 'Two large lands with a sea between them.' },
  pangaea: { name: 'One land', about: 'A single great landmass. Everybody has neighbours.' },
  islands: { name: 'Broken islands', about: 'Many islands. Ships matter from the beginning.' },
  inland: { name: 'Inland sea', about: 'Land all around one great sea.' }
};

function blobs(r, kind) {
  const L = [];
  if (kind === 'continents') { L.push([.28, .5, .25, .38], [.74, .48, .22, .38]); for (let i = 0; i < 7; i++) L.push([.35 + rnd(r) * .3, .12 + rnd(r) * .76, .05, .05]); }
  else if (kind === 'pangaea') { L.push([.5, .5, .38, .34], [.3, .36, .2, .2], [.7, .64, .2, .2]); }
  else if (kind === 'islands') { for (let i = 0; i < 24; i++) { const s = .06 + rnd(r) * .1; L.push([.12 + rnd(r) * .76, .12 + rnd(r) * .76, s, s * (.7 + rnd(r) * .6)]); } }
  return L;
}

export function makeWorld(opt) {
  const talambh = opt.map === 'talambh';
  const N = talambh ? TALAMBH_N : (SIZES[opt.size] || 192), H = N * 2 + 1;
  const seed = opt.seed >>> 0, r = makeRng(seed ^ 0x5bd1e995);
  const n1 = noise2(seed), n2 = noise2(seed + 101), n3 = noise2(seed + 202), n4 = noise2(seed + 303);
  const land = new Float32Array(N * N), mount = new Float32Array(N * N), moist = new Float32Array(N * N), temp = new Float32Array(N * N);
  let cls = null;
  if (talambh) {
    cls = []; for (const m of TALAMBH_RLE.matchAll(/(\d*)([a-zA-Z])/g)) for (let k = +(m[1] || 1); k > 0; k--) cls.push(m[2]);
    for (let i = 0; i < N * N; i++) { const c = cls[i]; land[i] = c === 'w' ? 0 : 1; mount[i] = c === 'M' ? 1 : c === 'H' ? .45 : 0; }
  } else {
    const L = blobs(r, opt.map);
    const ang = rnd(r) * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const u = x / N, v = z / N, wx = u + (fbm(n1, u * 5, v * 5) - .5) * .22, wz = v + (fbm(n2, u * 5, v * 5) - .5) * .22;
      let e;
      if (opt.map === 'inland') { const d = Math.hypot((wx - .5) / .25, (wz - .5) / .2); const o = Math.hypot((wx - .5) / .47, (wz - .5) / .47); e = Math.min(d - 1, (1.02 - o) * 2.2); }
      else { e = -1; for (const b of L) e = Math.max(e, 1 - Math.hypot((wx - b[0]) / b[2], (wz - b[1]) / b[3])); }
      e += (fbm(n3, u * 14, v * 14, 4) - .5) * .55;
      const edge = Math.min(u, v, 1 - u, 1 - v); e -= smooth(.07, 0, edge) * 3;
      const i = z * N + x; land[i] = e > 0 ? 1 : 0;
      const a = u * ca + v * sa, b = -u * sa + v * ca;
      const rg = ridge(n2, a * 2.2 + 3, b * 5 + 7, 3); mount[i] = e > .05 ? smooth(.62, .86, rg + (fbm(n4, u * 9, v * 9) - .5) * .25) : 0;
    }
  }
  // Distance to the shore, both ways, in cells.
  const shore = distances(land, N);
  // Heights at twice the cell grid.
  const height = new Float32Array(H * H);
  const samp = (A, x, z) => { x = clamp(x, 0, N - 1.001); z = clamp(z, 0, N - 1.001); const xi = x | 0, zi = z | 0, fx = x - xi, fz = z - zi, i = zi * N + xi; return lerp(lerp(A[i], A[i + 1], fx), lerp(A[i + N], A[i + N + 1], fx), fz); };
  for (let z = 0; z < H; z++) for (let x = 0; x < H; x++) {
    const cx = x / 2 - .5, cz = z / 2 - .5, wx = cx + (fbm(n2, cx * .45, cz * .45, 2) - .5) * 1.5, wz = cz + (fbm(n3, cx * .45, cz * .45, 2) - .5) * 1.5;
    const d = samp(shore, wx, wz) * .4 + (samp(shore, wx + .8, wz) + samp(shore, wx - .8, wz) + samp(shore, wx, wz + .8) + samp(shore, wx, wz - .8)) * .15 + (fbm(n4, cx * .35, cz * .35, 3) - .5) * .7;
    let m = samp(mount, cx, cz); m = m * .7 + samp(mount, cx + 1.3, cz + .8) * .15 + samp(mount, cx - 1.1, cz - 1.2) * .15;
    let h;
    if (d > 0) {
      h = .16 + Math.min(d, 9) * .035 + (fbm(n1, cx * .11, cz * .11, 4) - .35) * .75 * smooth(0, 5, d);
      h += m * smooth(0, 2.5, d) * (1.0 + ridge(n3, cx * .17, cz * .17, 5) * 4.6);
      h = Math.max(h, .1 + Math.min(d, 1) * .08);
    } else h = Math.max(-2.4, -.12 + d * .17 - smooth(2, 9, -d) * .6 + (fbm(n2, cx * .15, cz * .15) - .5) * .2 * smooth(0, 3, -d));
    height[z * H + x] = h;
  }
  const hAt = (x, z) => { x = clamp(x * 2, 0, H - 1.001); z = clamp(z * 2, 0, H - 1.001); const xi = x | 0, zi = z | 0, fx = x - xi, fz = z - zi, i = zi * H + xi; return lerp(lerp(height[i], height[i + 1], fx), lerp(height[i + H], height[i + H + 1], fx), fz); };
  // Climate and biomes.
  const biome = new Uint8Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x, lat = z / N, h = hAt(x + .5, z + .5);
    temp[i] = clamp(smooth(0, .42, lat) * .75 + lat * .3 - Math.max(0, h - 1) * .1 + (fbm(n2, x * .05, z * .05) - .5) * .18, 0, 1);
    moist[i] = clamp(fbm(n3, x * .035 + 50, z * .035, 4) * 1.5 - .25 + (shore[i] < 5 ? .08 : 0), 0, 1);
    let b;
    if (!land[i]) b = shore[i] > -3.2 ? B.SHALLOW : B.DEEP;
    else if (talambh) {
      b = { M: B.MOUNTAIN, H: B.HILL, s: B.SNOW, t: B.TUNDRA, a: B.ASH, r: B.DESERT, d: B.DESERT, y: B.PLAIN, f: B.FOREST, g: B.GRASS, w: B.SHALLOW }[cls[i]];
      if (b === B.GRASS && moist[i] < .33) b = B.PLAIN;
      if (b === B.GRASS && moist[i] > .68 && fbm(n4, x * .2, z * .2) > .5) b = B.FOREST;
      if (b === B.SNOW && z > 24 && moist[i] > .45) b = B.TUNDRA;
    } else if (h > 2.3) b = B.MOUNTAIN;
    else if (h > 1.15 || mount[i] > .45) b = B.HILL;
    else if (temp[i] < .16) b = B.SNOW;
    else if (temp[i] < .3) b = moist[i] > .55 ? B.FOREST : B.TUNDRA;
    else if (temp[i] > .6 && moist[i] < .36) b = B.DESERT;
    else if (moist[i] > .58) b = (moist[i] > .8 && h < .4) ? B.MARSH : B.FOREST;
    else if (moist[i] < .4) b = B.PLAIN;
    else b = B.GRASS;
    biome[i] = b;
  }
  // Rivers run downhill from wet high ground to the sea.
  const river = new Uint8Array(N * N), rivers = [];
  const springs = []; for (let i = 0; i < N * N; i++) if (land[i] && shore[i] > 7 && hAt(i % N + .5, (i / N | 0) + .5) > .95) springs.push(i);
  shuffle(r, springs);
  for (const s0 of springs) {
    if (rivers.length >= N / 9) break;
    const sx = s0 % N, sz = s0 / N | 0;
    if (rivers.some(R => dist2(R[0][0], R[0][1], sx, sz) < N / 14)) continue;
    const path = flow(s0, N, land, shore, hAt, river, n4); if (!path || path.length < 9) continue;
    for (const i of path) river[i] = 1;
    rivers.push(path.map(i => [i % N + .5, (i / N | 0) + .5]));
  }
  // Cut the river beds into the height field.
  for (const R of rivers) for (let k = 0; k < R.length - 1; k++) for (let t = 0; t < 1; t += .25) {
    const x = lerp(R[k][0], R[k + 1][0], t) * 2, z = lerp(R[k][1], R[k + 1][1], t) * 2;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const X = Math.round(x) + dx, Z = Math.round(z) + dz; if (X < 0 || Z < 0 || X >= H || Z >= H) continue; const d = Math.hypot(X - x, Z - z); if (d < 2 && height[Z * H + X] > .1) height[Z * H + X] = Math.max(.05, height[Z * H + X] - .1 * (1 - d / 2)); }
  }
  // Which lands and seas hang together.
  const region = regions(N, biome);
  const fert = new Float32Array(N * N), wood = new Float32Array(N * N), walk = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const b = biome[i]; let f = FERT[b];
    if (b > 1) { f *= .75 + fbm(n2, (i % N) * .1, (i / N | 0) * .1) * .5; f *= .6 + .4 * smooth(.05, .5, temp[i]); let near = river[i]; if (!near) for (const d of [1, -1, N, -N]) if (river[i + d]) near = 1; if (near) f = Math.min(1.1, f + (b === B.DESERT ? .6 : .28)); }
    fert[i] = f; wood[i] = WOOD[b]; walk[i] = WALK[b] * (river[i] ? 1.3 : 1);
  }
  const W = { N, H, seed, opt: { ...opt }, land, height, biome, temp, moist, shore, river, rivers, region: region.id, regionInfo: region.info, fert, wood, walk, hAt, deposits: [], landmarks: [] };
  placeDeposits(W, r); placeLandmarks(W, r, talambh);
  return W;
}

function distances(land, N) {
  const D = new Float32Array(N * N), big = 999, f = new Float32Array(N * N);
  for (const sign of [1, 0]) {
    for (let i = 0; i < N * N; i++) f[i] = land[i] === sign ? big : 0;
    const at = (x, z) => x < 0 || z < 0 || x >= N || z >= N ? (sign ? 0 : big) : f[z * N + x];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = z * N + x; f[i] = Math.min(f[i], at(x - 1, z) + 1, at(x, z - 1) + 1, at(x - 1, z - 1) + 1.41, at(x + 1, z - 1) + 1.41); }
    for (let z = N - 1; z >= 0; z--) for (let x = N - 1; x >= 0; x--) { const i = z * N + x; f[i] = Math.min(f[i], at(x + 1, z) + 1, at(x, z + 1) + 1, at(x + 1, z + 1) + 1.41, at(x - 1, z + 1) + 1.41); }
    for (let i = 0; i < N * N; i++) if (land[i] === sign) D[i] = sign ? f[i] - .5 : -(f[i] - .5);
  }
  return D;
}
function flow(s, N, land, shore, hAt, river, n) {
  const path = [s], seen = new Set([s]); let i = s;
  for (let k = 0; k < 400; k++) {
    let best = -1, bv = 1e9; const x = i % N, z = i / N | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const X = x + dx, Z = z + dz; if (X < 1 || Z < 1 || X >= N - 1 || Z >= N - 1) continue; const j = Z * N + X; if (seen.has(j)) continue;
      const v = hAt(X + .5, Z + .5) * .8 + shore[j] * .22 + n(X * .3, Z * .3) * .7 + (dx && dz ? .05 : 0); if (v < bv) { bv = v; best = j; }
    }
    if (best < 0) return null; i = best; seen.add(i); path.push(i);
    if (!land[i] || river[i]) return straighten(path, N);
  }
  return null;
}
// A stream that doubles back on itself cuts through the neck of the loop.
function straighten(path, N) {
  const out = []; for (let i = 0; i < path.length; i++) { out.push(path[i]); const x = path[i] % N, z = path[i] / N | 0; for (let j = path.length - 1; j > i + 3; j--) { const X = path[j] % N, Z = path[j] / N | 0; if (Math.max(Math.abs(X - x), Math.abs(Z - z)) <= 3) { const n = Math.max(Math.abs(X - x), Math.abs(Z - z)); for (let k = 1; k < n; k++) out.push(Math.round(z + (Z - z) * k / n) * N + Math.round(x + (X - x) * k / n)); i = j - 1; break; } } } return out;
}
function regions(N, biome) {
  const id = new Int16Array(N * N).fill(-1), info = [], st = [];
  for (let s = 0; s < N * N; s++) {
    if (id[s] >= 0) continue; const k = info.length, sea = biome[s] < 2; let n = 0; id[s] = k; st.push(s);
    while (st.length) { const i = st.pop(); n++; const x = i % N; for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && id[j] < 0 && (biome[j] < 2) === sea) { id[j] = k; st.push(j); } }
    info.push({ sea, n });
  }
  return { id, info };
}
function placeDeposits(W, r) {
  const { N, biome } = W, area = W.land.reduce((a, b) => a + b, 0);
  let id = 0;
  for (const [res, d] of Object.entries(DEPOSITS)) {
    const want = Math.max(4, Math.round(area / 1000 * d.per)); let tries = 0, n = 0;
    while (n < want && tries++ < 6000) {
      const x = rint(r, 3, N - 4), z = rint(r, 3, N - 4), i = z * N + x; if (!W.land[i]) continue;
      const w = d.in[biome[i]] || 0; if (rnd(r) > w) continue;
      if (W.deposits.some(p => dist2(p.x, p.z, x, z) < (p.res === res ? N / 15 : 2.5))) continue;
      W.deposits.push({ id: id++, res, x: x + .5, z: z + .5, rich: +(1 + (rnd(r) + rnd(r) - 1) * .5).toFixed(2) }); n++;
    }
  }
}
function placeLandmarks(W, r, talambh) {
  const { N, biome } = W, put = (k, x, z) => W.landmarks.push({ id: W.landmarks.length, kind: k, x, z });
  if (talambh) { for (const [k, x, z] of TALAMBH_LANDMARKS) put(k, x * N, z * N); return; }
  for (const k of shuffle(r, Object.keys(LANDMARKS)).slice(0, Math.round(N / 20))) for (let t = 0; t < 3000; t++) {
    const x = rint(r, 5, N - 6), z = rint(r, 5, N - 6), i = z * N + x; if (!LANDMARKS[k].in.includes(biome[i]) || W.shore[i] < (LANDMARKS[k].inland ?? 1)) continue;
    if (W.landmarks.some(p => dist2(p.x, p.z, x, z) < N / 9)) continue; put(k, x + .5, z + .5); break;
  }
}

// Fair places to begin: fertile, apart from one another, and on land large enough to grow into.
export function findStarts(W, count, r, minArea = 260) {
  const { N } = W, spots = [];
  for (let z = 6; z < N - 6; z += 2) for (let x = 6; x < N - 6; x += 2) { const i = z * N + x; if (!W.land[i] || W.biome[i] === B.MOUNTAIN || W.regionInfo[W.region[i]].n < minArea) continue; spots.push({ x: x + .5, z: z + .5, v: siteValue(W, x, z) }); }
  spots.sort((a, b) => b.v - a.v); const pool = spots.slice(0, Math.max(count * 30, spots.length * .45 | 0)), out = [];
  if (!pool.length) return out;
  out.push(pool[rint(r, 0, Math.min(20, pool.length - 1))]);
  while (out.length < count) { let b = null, bv = -1; for (const p of pool) { let d = 1e9; for (const q of out) d = Math.min(d, dist2(p.x, p.z, q.x, q.z)); const v = d * (.6 + p.v * .4); if (v > bv) { bv = v; b = p; } } out.push(b); }
  return out;
}
export function siteValue(W, x, z, R = 5) {
  const { N } = W; let f = 0, w = 0, n = 0, water = 0;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { if (dx * dx + dz * dz > R * R) continue; const X = (x | 0) + dx, Z = (z | 0) + dz; n++; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const i = Z * N + X; f += W.fert[i]; w += W.wood[i]; if (!W.land[i]) water++; }
  let v = f / n + Math.min(w / n, .3) * .8; if (water && water / n < .45) v += .12; if (W.river[(z | 0) * N + (x | 0)]) v += .08; return v;
}

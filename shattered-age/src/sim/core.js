// The state of a game, and the things worked out from it. `g.s` is plain data and is the whole save. `g.W` is the world and `g.rt` is everything that can be worked out again.
import { rnd, pick, rint, clamp, dist, dist2, sum, Heap, chance } from './util.js';
import { makeWorld, findStarts, B } from './mapgen.js';
import { GAME, STRATEGIC, GOODS, LANDMARKS, WONDERS } from '../data/world.js';
import { TIERS, BUILDINGS } from '../data/settlements.js';
import { TECHS } from '../data/techs.js';
import { GENES, STOCKS, VOCATIONS, GOVS, ROLES, QUALITIES, PEOPLES, THREATS } from '../data/people.js';

export const LENGTHS = { short: { name: 'Short', units: 12000, about: 'A few hours' }, standard: { name: 'Standard', units: 30000, about: 'About ten hours' }, grand: { name: 'Grand', units: 60000, about: 'Twenty hours or more' } };
export const ECON = 5;          // the economy is counted every five units of time
export const STEP = .5;         // one step of the clock

// ---------- time
export const progress = g => clamp(g.s.t / LENGTHS[g.s.opt.length].units, 0, 1);
export function yearAt(t, len) { const p = clamp(t / LENGTHS[len].units, 0, 1); return GAME.start + (GAME.end - GAME.start) * (1 - Math.pow(1 - p, 1.35)); }
export const year = g => yearAt(g.s.t, g.s.opt.length);
export const yearText = y => { y = Math.round(y); return y < 0 ? -y + ' BC' : y === 0 ? '1' : '' + y; };
export const pace = g => LENGTHS[g.s.opt.length].units / 12000;   // longer games stretch research and lives, not marches

// ---------- new game
export function newGame(opt) {
  opt = { map: 'talambh', size: 'medium', seed: 1, rivals: 7, length: 'short', difficulty: 1, threats: 1, ...opt };
  const g = { s: null, W: makeWorld(opt), rt: {} };
  const s = g.s = { v: 1, opt, t: 0, rng: { s: (opt.seed * 7919 + 13) >>> 0 }, next: 1, ks: [], setts: {}, armies: {}, wars: [], rel: {}, market: {}, routes: [], council: null, wonders: {}, threats: {}, log: [], ask: [], known: {}, player: opt.spectate ? -1 : 0, won: null, lost: false, stats: [] };
  for (const k in GOODS) s.market[k] = { p: GOODS[k].price, d: 0 };
  initRt(g);
  const civs = [];
  const mine = opt.civ || presetCiv('cathair'); civs.push(mine);
  const others = Object.keys(PEOPLES).filter(k => k !== mine.key && PEOPLES[k].name !== mine.name);
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rnd(s.rng) * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  for (const k of others.slice(0, opt.rivals)) civs.push(presetCiv(k));
  const N = g.W.N; let spots = [];
  if (opt.map === 'talambh') {
    // Peoples of Talambh begin at home. One that the player has made begins in the place of nobody.
    const free = Object.keys(PEOPLES).filter(k => !civs.some(c => c.key === k));
    const homes = new Map();
    for (const c of civs) { let at = c.key && PEOPLES[c.key] ? PEOPLES[c.key].at : null; if (opt.home && c === mine) at = opt.home; if (!at) at = PEOPLES[pick(s.rng, free.length ? free : Object.keys(PEOPLES))].at; homes.set(c, at); }
    spots = civs.map(c => { const at = homes.get(c); return nearestSite(g, at[0] * N, at[1] * N, 7); });
  } else spots = findStarts(g.W, civs.length, s.rng);
  civs.forEach((c, i) => addKingdom(g, c, spots[i], i === 0 && !opt.spectate));
  refresh(g);
  return g;
}
// A game put back from a save.
export function fromState(s) { const g = { s, W: makeWorld(s.opt), rt: {} }; initRt(g); refresh(g); return g; }
function initRt(g) { const n = g.W.N ** 2; g.rt = { own: new Int32Array(n).fill(0), ownK: new Int8Array(n).fill(-1), road: new Uint8Array(n), land: {}, links: [], dirty: true, ver: 0, paths: new Map(), flows: {}, vis: null, fx: [] }; }

export function presetCiv(k, src = PEOPLES) { const p = src[k]; return { key: k, name: p.name, adj: p.adj, stock: p.stock, genes: { ...p.genes }, vocation: p.vocation, gov: p.gov, color: p.color, color2: p.color2, emblem: p.emblem, towns: p.towns, people: p.people, temper: { ...p.temper }, talk: p.talk ?? 1, threat: src === THREATS ? 1 : 0, about: p.about }; }

export function addKingdom(g, civ, spot, human) {
  const s = g.s, id = s.ks.length, r = s.rng;
  const K = { id, civ, human: !!human, alive: true, coin: 140, goods: {}, techs: {}, tech: null, queue: [], rp: 0, gov: civ.gov, adv: {}, pool: [], tax: 1, unrest: 8, weary: 0, overlord: -1, cult: {}, mem: {}, policy: {}, designs: [], paths: {}, missions: [], doneM: 0, capital: 0, townN: 0, armyN: 0, born: s.t, goal: null, score: {}, acts: {}, autoR: !human, autoD: true, stab: 0 };
  for (const x of STRATEGIC) K.goods[x] = 0;
  s.ks.push(K);
  for (const o of s.ks) if (o !== K) s.rel[id > o.id ? o.id + '-' + id : id + '-' + o.id] = { met: false, treaty: {}, truce: 0 };
  recomputeMods(g, K);
  for (const role of rolesOf(g, K)) K.adv[role] = makePerson(g, K, role); for (let i = 0; i < 3; i++) K.pool.push(makePerson(g, K));
  const st = addSettlement(g, K, spot.x, spot.z, { pop: 5, tier: 0, name: civ.towns?.[0] }); K.capital = st.id; st.b.palace = 1; st.stock = { food: 24, fuel: 20, equip: 36 };
  return K;
}

export function nearestSite(g, x, z, R = 6) {
  let best = null, bv = -1e9; const { W } = g, N = W.N;
  for (let rr = R; rr < 40 && !best; rr += 6) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { const X = clamp(Math.round(x + dx), 3, N - 4), Z = clamp(Math.round(z + dz), 3, N - 4); if (!canSettle(g, X + .5, Z + .5)) continue; const v = siteScore(g, X + .5, Z + .5) - Math.hypot(dx, dz) * .05; if (v > bv) { bv = v; best = { x: X + .5, z: Z + .5 }; } }
  return best || { x, z };
}
export const cellOf = (g, x, z) => (clamp(z | 0, 0, g.W.N - 1)) * g.W.N + clamp(x | 0, 0, g.W.N - 1);
export const isSea = (g, x, z) => g.W.biome[cellOf(g, x, z)] < 2;
export const ownerAt = (g, x, z) => g.rt.ownK[cellOf(g, x, z)];
export const MIN_GAP = 6;
export function canSettle(g, x, z) {
  const i = cellOf(g, x, z), b = g.W.biome[i]; if (b < 2 || b === B.MOUNTAIN && g.W.hAt(x, z) > 3.2) return false; if (x < 2 || z < 2 || x > g.W.N - 2 || z > g.W.N - 2) return false;
  for (const id in g.s.setts) { const t = g.s.setts[id]; if (dist2(t.x, t.z, x, z) < MIN_GAP) return false; } return true;
}
export function siteScore(g, x, z, K) {
  const { W, rt } = g, N = W.N, R = 5; let f = 0, w = 0, n = 0, water = 0, taken = 0; const m = K ? K.mods : null;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { if (dx * dx + dz * dz > R * R) continue; const X = (x | 0) + dx, Z = (z | 0) + dz; n++; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const i = Z * N + X; if (rt.ownK[i] >= 0) { taken++; continue; } f += W.fert[i] + (m ? foodBonus(m, W.biome[i]) : 0); w += W.wood[i]; if (W.biome[i] < 2) water++; }
  let v = f / n + Math.min(w / n, .3) * .7 - taken / n * .6; if (water && water / n < .5) v += .1; if (W.river[cellOf(g, x, z)]) v += .07; v -= W.temp[cellOf(g, x, z)] < .15 ? .1 : 0;
  for (const d of W.deposits) if (dist2(d.x, d.z, x, z) < 4.5) v += .1; for (const d of W.landmarks) if (dist2(d.x, d.z, x, z) < 4.5) v += .15;
  return v;
}
export const foodBonus = (m, b) => b === B.HILL ? (m.hillfood || 0) : b === B.MOUNTAIN ? (m.hillfood || 0) * .8 : b === B.DESERT || b === B.MARSH ? (m.dryfood || 0) : b === B.FOREST || b === B.ASH ? (m.woodfood || 0) : 0;

export function addSettlement(g, K, x, z, o = {}) {
  const s = g.s, id = s.next++; const names = K.civ.towns || ['Camp'];
  const used = new Set(Object.values(s.setts).map(t => t.name)); let name = o.name; for (let i = K.townN; !name && i < names.length; i++) if (!used.has(names[i])) name = names[i]; if (!name || used.has(name)) name = coinName(g, K, used); K.townN++;
  const st = s.setts[id] = { id, k: K.id, name, x, z, tier: o.tier || 0, pop: o.pop || 2.5, b: {}, q: [], train: [], stock: { food: 10, fuel: 8, equip: 0 }, coh: 50, disorder: 0, born: s.t, from: -1, foreign: 0, siege: null, garrison: 1, auto: !K.human, wonder: null, coast: coastOf(g, x, z), hist: 0 };
  g.rt.dirty = true; return st;
}
const PARTS = { a: ['Stone', 'Oak', 'Salt', 'Red', 'Grey', 'High', 'Low', 'Ash', 'Black', 'Long', 'Cold', 'Wind', 'Elder', 'New', 'Bright', 'Thorn', 'Amber', 'Mill', 'Kings', 'Otter', 'Raven', 'Sun'], b: ['ford', 'holm', 'wick', 'stead', 'bridge', 'hollow', 'gate', 'market', 'haven', 'field', 'watch', 'mere', 'barrow', 'cross', 'hill', 'well', 'moor', 'bank'] };
function coinName(g, K, used) { for (let i = 0; i < 60; i++) { const n = pick(g.s.rng, PARTS.a) + pick(g.s.rng, PARTS.b); if (!used.has(n)) return n; } return 'Camp ' + g.s.next; }
export function coastOf(g, x, z) { const N = g.W.N; let best = -1, bd = 3.6; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const X = (x | 0) + dx, Z = (z | 0) + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const i = Z * N + X, d = Math.hypot(dx, dz); if (g.W.biome[i] < 2 && g.W.regionInfo[g.W.region[i]].n > 60 && d < bd) { bd = d; best = i; } } return best; }

// ---------- people
const FIRST = ['Ada', 'Bram', 'Corin', 'Delia', 'Edric', 'Fenna', 'Garrick', 'Hale', 'Isolde', 'Joren', 'Kesta', 'Lorcan', 'Mirel', 'Nesta', 'Osric', 'Petra', 'Quill', 'Rowan', 'Sabra', 'Tobin', 'Una', 'Varek', 'Wynn', 'Yara', 'Zev'];
export const rolesOf = (g, K) => { const r = ['ruler', 'steward', 'marshal', 'envoy', 'sage']; const m = K.mods; r.push(K.techs.scrying && (m.magic || 0) >= .6 ? 'seer' : 'whisper'); if ((m.sail || 0) >= 1 || K.techs.sails) r.push('admiral'); if (K.civ.vocation === 'builders' || K.techs.vault) r.push('builder'); return r; };
export function makePerson(g, K, role, boost = 0) {
  const r = g.s.rng, pool = K.civ.people || [], used = new Set([...Object.values(K.adv), ...K.pool].map(p => p.name)); let name = null;
  if (chance(r, .5)) { const c = pool.filter(n => !used.has(n)); if (c.length) name = pick(r, c); } if (!name) name = pick(r, FIRST) + ' ' + (pool.length ? pick(r, pool).split(' ').pop() : 'of the Hill');
  let skill = 1 + (rnd(r) < .55 ? 1 : 0) + (rnd(r) < .3 + boost * .2 ? 1 : 0) + (rnd(r) < .12 + boost * .12 ? 1 : 0) + (boost > 1 && rnd(r) < .3 ? 1 : 0);
  const q = pick(r, Object.keys(QUALITIES));
  return { name, skill: Math.min(5, skill), q, bent: role && role !== 'ruler' ? role : pick(r, Object.keys(ROLES)), age: rnd(r) * .3, life: (1100 + rnd(r) * 1300) * pace(g) * (STOCKS[K.civ.stock].mod.ageless ? 2.4 : 1) / (QUALITIES[q].age || 1), face: Math.floor(rnd(r) * 1e6) };
}
export const ageWord = a => a < .25 ? 'Young' : a < .6 ? 'In their prime' : a < .85 ? 'Growing old' : 'Failing';
export const roleName = (K, role) => role === 'ruler' ? GOVS[K.gov].ruler : ROLES[role].alt?.[K.gov] || ROLES[role].alt?.[K.civ.vocation] || ROLES[role].name;

// ---------- modifiers: everything that helps or hinders a whole kingdom, added up in one place
export function recomputeMods(g, K) {
  const m = {}, why = {}, s = g.s; const add = (o, f = 1, src) => { for (const k in o) { m[k] = (m[k] || 0) + o[k] * f; (why[k] ||= []).push([src, o[k] * f]); } };
  const st = STOCKS[K.civ.stock]; for (const k in GENES) { const v = K.civ.genes[k] ?? st.free[k] ?? 0; if (v) add(GENES[k].mod, v, GENES[k].name); }
  add(st.mod, 1, st.name); add(VOCATIONS[K.civ.vocation].mod, 1, VOCATIONS[K.civ.vocation].name); add(GOVS[K.gov].mod, 1, GOVS[K.gov].name);
  for (const t in K.techs) add(TECHS[t].give, 1, TECHS[t].name);
  for (const role in K.adv) { const p = K.adv[role]; if (!p) continue; if (role === 'ruler') { add({ cohesion: .8, tolerance: .6, coin: .01 }, p.skill, p.name); if (ROLES[p.bent]) add(ROLES[p.bent].per, p.skill * .5, p.name); } else { const f = p.skill * (p.bent === role ? 1.25 : .9); add(ROLES[role].per, f, p.name); } add(QUALITIES[p.q].mod, 1, p.name); }
  for (const L of g.W.landmarks) if (ownerAt(g, L.x, L.z) === K.id) add(LANDMARKS[L.kind].gift, 1, LANDMARKS[L.kind].name);
  for (const w in s.wonders) { const t = s.setts[s.wonders[w]]; if (t && t.k === K.id) add(WONDERS[w].gift, 1, WONDERS[w].name); }
  if (s.council && s.council.members.includes(K.id)) for (const l in s.council.laws) add(s.council.laws[l].mod, 1, s.council.laws[l].name);
  for (const k in K.boons || {}) if (K.boons[k].until > s.t) add(K.boons[k].mod, 1, K.boons[k].name); else delete K.boons[k];
  const wars = s.wars.some(w => w.att.includes(K.id) || w.def.includes(K.id)); if (m.warjoy && wars) add({ cohesion: 5, morale: .05 }, 1, 'War brings them together');
  if (!K.human && !K.civ.threat) { const d = s.opt.difficulty; if (d !== 1) add({ food: .1, coin: .15, research: .12, equip: .12, tolerance: 4 }, d - 1, 'Difficulty'); }
  if (K.civ.threat) add({ tolerance: 26 }, 1, 'No fixed abode');
  K.mods = m; Object.defineProperty(K, 'why', { value: why, enumerable: false, configurable: true, writable: true }); return m;
}
export const mod = (K, k) => 1 + (K.mods[k] || 0);
// How far along a kingdom is, from 0 to 1, for how things look.
export function techLook(K) { let y = -1000, n = 0; const ys = Object.keys(K.techs).map(t => TECHS[t].year).sort((a, b) => b - a).slice(0, 8); for (const v of ys) { y = n ? y + v : v; n++; } return clamp(((n ? y / Math.max(n, 5) - (n < 5 ? (5 - n) * 200 : 0) : -1000) + 1000) / 2900, 0, 1); }

// ---------- who is where
export const settsOf = (g, k) => g.rt.byK?.[k] || [];
export const armiesOf = (g, k) => Object.values(g.s.armies).filter(a => a.k === k);
export const capital = (g, K) => g.s.setts[K.capital];
export const radiusOf = st => TIERS[st.tier].r;

// Everything that depends on where settlements stand: territory, working land, roads and links.
export function refresh(g) {
  const { s, W, rt } = g, N = W.N; rt.dirty = false; rt.ver++;
  rt.byK = s.ks.map(() => []); for (const id in s.setts) rt.byK[s.setts[id].k].push(s.setts[id]);
  rt.own.fill(0); rt.ownK.fill(-1); const best = new Float32Array(N * N).fill(1e9);
  for (const id in s.setts) {
    const t = s.setts[id], R = radiusOf(t) + Math.min(2.5, (t.b.palace || 0) * .5), sea = R * .8; 
    for (let z = Math.max(0, Math.floor(t.z - R)); z <= Math.min(N - 1, t.z + R); z++) for (let x = Math.max(0, Math.floor(t.x - R)); x <= Math.min(N - 1, t.x + R); x++) {
      const i = z * N + x, d = Math.hypot(x + .5 - t.x, z + .5 - t.z), b = W.biome[i]; if (d > R || b === 0 || (b === 1 && d > sea)) continue;
      const v = d / R + (b === 6 ? .12 : 0); if (v < best[i]) { best[i] = v; rt.own[i] = t.id; rt.ownK[i] = t.k; }
    }
  }
  rt.land = {}; for (const id in s.setts) rt.land[id] = { cells: 0, fert: 0, wood: 0, sea: 0, deps: [], marks: [] };
  for (let i = 0; i < N * N; i++) { const o = rt.own[i]; if (!o) continue; const L = rt.land[o], m = s.ks[rt.ownK[i]].mods; if (W.biome[i] < 2) { L.sea++; L.fert += W.fert[i] * .7; continue; } L.cells++; L.fert += W.fert[i] + foodBonus(m, W.biome[i]); L.wood += W.wood[i]; }
  for (const d of W.deposits) { const o = rt.own[cellOf(g, d.x, d.z)]; if (o) rt.land[o].deps.push(d.id); } for (const d of W.landmarks) { const o = rt.own[cellOf(g, d.x, d.z)]; if (o) rt.land[o].marks.push(d.id); }
  buildLinks(g);
  for (const K of s.ks) recomputeMods(g, K);
}

// Settlements of one kingdom are joined by roads to their near neighbours, and by sea from harbour to harbour.
function buildLinks(g) {
  const { s, rt, W } = g; const keep = new Map(rt.links.map(l => [l.key, l])); rt.links = []; rt.road.fill(0);
  for (const K of s.ks) {
    const S = settsOf(g, K.id); const lv = Math.min(3, K.mods?.roads || 0);
    const add = (a, b, sea) => { const key = Math.min(a.id, b.id) + (sea ? '~' : '-') + Math.max(a.id, b.id); let L = keep.get(key); if (!L || L.sig !== a.x + ',' + b.x) { const p = sea ? seaPath(g, cellXZ(g, a.coast), cellXZ(g, b.coast)) : findPath(g, a, b, { land: 1, road: 1 }); if (!p) return false; let len = 0; for (let i = 1; i < p.length; i++) len += dist2(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); if (!sea && len > 46) return false; L = { key, path: p, len, sea: !!sea, sig: a.x + ',' + b.x }; } L.a = a.id; L.b = b.id; L.k = K.id; L.lv = lv; L.cut = 0; rt.links.push(L); if (!sea) for (const [x, z] of L.path) { const i = cellOf(g, x, z); rt.road[i] = Math.max(rt.road[i], 1 + lv); } return true; };
    // relative neighbours: a and b are joined unless somebody stands between them
    const comp = new Map(S.map(t => [t.id, t.id])), find = i => { while (comp.get(i) !== i) i = comp.get(i); return i; };
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j], d = dist(a, b); if (d > 34 || W.region[cellOf(g, a.x, a.z)] !== W.region[cellOf(g, b.x, b.z)]) continue; if (S.some(c => c !== a && c !== b && Math.max(dist(a, c), dist(b, c)) < d * .98)) continue; if (add(a, b, 0)) comp.set(find(a.id), find(b.id)); }
    const H = S.filter(t => (t.b.harbour || 0) > 0 && t.coast >= 0);
    const P = []; for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) P.push([H[i], H[j], dist(H[i], H[j])]); P.sort((a, b) => a[2] - b[2]);
    for (const [a, b, d] of P) { if (d > 90 || find(a.id) === find(b.id)) continue; if (W.region[a.coast] !== W.region[b.coast]) continue; if (add(a, b, 1)) comp.set(find(a.id), find(b.id)); }
    // Is each settlement joined to the capital?
    const c = find(K.capital); for (const t of S) t.joined = comp.has(K.capital) && find(t.id) === c;
  }
}
export const cellXZ = (g, i) => ({ x: i % g.W.N + .5, z: (i / g.W.N | 0) + .5 });

// ---------- finding the way
const gs = { n: 0 };
function grids(n) { if (gs.n !== n) { gs.n = n; gs.cost = new Float32Array(n); gs.from = new Int32Array(n); gs.stamp = new Int32Array(n); gs.k = 0; } gs.k++; return gs; }
const ROAD = [1, .62, .5, .4, .28];
export function findPath(g, a, b, o = {}) {
  const { W, rt } = g, N = W.N, A = cellOf(g, a.x, a.z), Z = cellOf(g, b.x, b.z); if (A === Z) return [[a.x, a.z], [b.x, b.z]];
  const sea = !!o.sea, ok = i => (W.biome[i] < 2) === sea; let goal = Z; if (!ok(Z)) { goal = nearCell(g, Z, ok, 5); if (goal < 0) return null; } let start = A; if (!ok(A)) { start = nearCell(g, A, ok, 5); if (start < 0) return null; }
  if (W.region[start] !== W.region[goal]) return null;
  const G = grids(N * N), { cost, from, stamp, k } = G, H = new Heap(), gx = goal % N, gz = goal / N | 0, hmin = sea ? 1 : o.road ? .55 : .3;
  cost[start] = 0; from[start] = -1; stamp[start] = k; H.push(0, start); let n = 0;
  while (H.size && n++ < 60000) {
    const i = H.pop(); if (i === goal) break; const x = i % N, z = i / N | 0, c = cost[i];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const X = x + dx, Zz = z + dz; if (X < 0 || Zz < 0 || X >= N || Zz >= N) continue; const j = Zz * N + X; if (!ok(j)) continue;
      let w; if (sea) w = W.biome[j] === 1 ? 1.05 : 1; else { const rd = rt.road[j]; w = rd ? Math.min(W.walk[j], 1.6) * ROAD[rd] : W.walk[j]; if (o.road && !rd) w = W.walk[j] * 1.0; }
      const v = c + w * (dx && dz ? 1.414 : 1); if (stamp[j] !== k || v < cost[j] - 1e-6) { stamp[j] = k; cost[j] = v; from[j] = i; H.push(v + Math.hypot(X - gx, Zz - gz) * hmin, j); }
    }
  }
  if (stamp[goal] !== k) return null; const out = []; for (let i = goal; i >= 0; i = from[i]) out.push([i % N + .5, (i / N | 0) + .5]); out.reverse();
  out[0] = [a.x, a.z]; if (ok(Z)) out[out.length - 1] = [b.x, b.z]; return out;
}
export const seaPath = (g, a, b) => findPath(g, a, b, { sea: 1 });
export function nearCell(g, c, ok, R) { const N = g.W.N, x = c % N, z = c / N | 0; let best = -1, bd = 1e9; for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const j = Z * N + X, d = dx * dx + dz * dz; if (d < bd && ok(j)) { bd = d; best = j; } } return best; }
export const sameLand = (g, a, b) => g.W.region[cellOf(g, a.x, a.z)] === g.W.region[cellOf(g, b.x, b.z)];

// ---------- between kingdoms
export const rel = (g, a, b) => g.s.rel[a < b ? a + '-' + b : b + '-' + a];
export const atWar = (g, a, b) => a !== b && g.s.wars.some(w => w.att.includes(a) && w.def.includes(b) || w.att.includes(b) && w.def.includes(a));
export const warOf = (g, a, b) => g.s.wars.find(w => w.att.includes(a) && w.def.includes(b) || w.att.includes(b) && w.def.includes(a));
export const warsOf = (g, k) => g.s.wars.filter(w => w.att.includes(k) || w.def.includes(k));
export const hostile = (g, a, b) => a !== b && (atWar(g, a, b) || g.s.ks[a].civ.threat && !g.s.ks[a].civ.talk && !(g.s.ks[b].civ.threat && !g.s.ks[b].civ.talk) || g.s.ks[b].civ.threat && !g.s.ks[b].civ.talk && !(g.s.ks[a].civ.threat && !g.s.ks[a].civ.talk));
export const friendly = (g, a, b) => a === b || !!rel(g, a, b)?.treaty.ally || g.s.ks[a].overlord === b || g.s.ks[b].overlord === a;
export function remember(g, a, b, why, v) { const M = (g.s.ks[a].mem[b] ||= []); const o = M.find(x => x.w === why); if (o) o.v = clamp(o.v + v, -80, 80); else M.push({ w: why, v }); }

// ---------- telling the player
export function tell(g, k, text, o = {}) { const K = g.s.ks[k]; if (!K || !K.human) return; g.s.log.push({ t: g.s.t, text, kind: o.kind || 'info', x: o.x, z: o.z, id: o.id }); if (g.s.log.length > 140) g.s.log.shift(); g.rt.fx.push({ type: 'note', text, ...o }); }
export const K = (g, k) => g.s.ks[k];

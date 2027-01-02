// Armies and fleets on the map: marching, camping, blockades, sieges, battles, and what happens to a settlement that falls.
import { clamp, dist, dist2, sum, maxBy, minBy, rnd, chance, pick } from './util.js';
import { STEP, settsOf, armiesOf, mod, cellOf, cellXZ, ownerAt, atWar, warOf, warsOf, hostile, friendly, rel, remember, tell, findPath, seaPath, nearCell, capital, addSettlement, canSettle, MIN_GAP, sameLand, coastOf, isSea, recomputeMods } from './core.js';
import { stats, unitCost, makeUnit, armyPower, unitPower, autoDesigns } from './units.js';
import { bsum, takeFlow, flowTotal, prospect } from './economy.js';
import { quickBattle, MAXU } from './battle.js';
import { TIERS, BUILDINGS } from '../data/settlements.js';
import { makePeace, endVassal, declareWar } from './diplomacy.js';
import { B } from './mapgen.js';

// ---------- making armies
const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
export function newArmy(g, K, x, z, units, o = {}) { const id = g.s.next++; const n = K.armyN++; const a = g.s.armies[id] = { id, k: K.id, x, z, px: x, pz: z, units, sea: !!o.sea, path: null, goal: null, camp: 0, name: o.name || (ORD[n % 12] + (o.sea ? ' Fleet' : ' Host')), xp: 0, trail: null, sup: 1, cargo: null, aboard: 0, kind: o.kind || 'army', task: null, rest: 0 }; return a; }
export const speedOf = (g, a) => a.kind === 'settlers' ? .42 * (1 + (g.s.ks[a.k].mods.move || 0)) : a.units.length ? Math.min(...a.units.map(u => stats(g.s.ks[a.k], u.d).march)) : .4;
export const sightOf = (g, a) => 6 + (g.s.ks[a.k].mods.sight || 0) + (a.sea ? 2 : 0);
export const at = (g, a) => { for (const i in g.s.setts) { const t = g.s.setts[i], x = t.x - a.x, z = t.z - a.z; if (x < 1.8 && x > -1.8 && z < 1.8 && z > -1.8 && x * x + z * z < 3.24) return t; } return null; };
export function recruit(g, t, d, n = 1, into = 0) {
  const K = g.s.ks[t.k], c = unitCost(K, d); if (t.siege) return 'Under siege'; if (d.sea && !(t.b.harbour > 0)) return 'Needs a harbour'; if (K.coin < c.coin) return `Needs ${c.coin} coin`; if (flowTotal(g, K, 'equip') < c.equip) return `Needs ${c.equip} equipment`; for (const k in c.strat) if (K.goods[k] < c.strat[k]) return `Needs ${c.strat[k]} ${k}`; if (t.pop < 2 + c.pop) return 'Too few people'; if (t.train.length >= 6) return 'The barracks are full';
  K.coin -= c.coin; takeFlow(g, K, 'equip', c.equip, true, t); for (const k in c.strat) K.goods[k] -= c.strat[k]; t.pop -= c.pop; t.train.push({ d: { ...d }, need: c.time, done: 0, into, coin: c.coin }); return null;
}
// Regiments can be raised straight into an army in the field. They walk there from the nearest settlement, so it takes longer.
export function recruitInto(g, a, d) { const K = g.s.ks[a.k]; if (!!d.sea !== !!a.sea) return 'Not that kind of force'; if (a.units.length + pendingFor(g, a) >= MAXU) return 'This force is full'; const S = settsOf(g, a.k).filter(t => !t.siege && (!d.sea || t.b.harbour)); if (!S.length) return 'Nowhere to raise them'; const t = minBy(S.filter(t => t.train.length < 6 && t.pop > 3).length ? S.filter(t => t.train.length < 6 && t.pop > 3) : S, t => dist(t, a)); const e = recruit(g, t, d, 1, a.id); if (!e) t.train[t.train.length - 1].need += dist(t, a) * 1.1; return e; }
export const pendingFor = (g, a) => sum(Object.values(g.s.setts), t => t.k === a.k ? t.train.filter(q => q.into === a.id).length : 0);
export function muster(g, K, t, q) {
  const u = makeUnit(g, K, q.d); u.xp = Math.min(3, (t.b.barracks || 0) * .5); let a = q.into && g.s.armies[q.into]; if (!a || a.units.length >= MAXU || a.sea !== !!q.d.sea) a = Object.values(g.s.armies).find(x => x.k === K.id && x.kind === 'army' && x.sea === !!q.d.sea && !x.aboard && x.units.length < MAXU && !x.path && (q.d.sea ? t.coast >= 0 && dist(cellXZ(g, t.coast), x) < 2.5 : dist(x, t) < 2)); if (a) { a.units.push(u); } else { const p = q.d.sea ? cellXZ(g, t.coast) : t; a = newArmy(g, K, p.x, p.z, [u], { sea: q.d.sea }); } tell(g, K.id, `${u.d.name || 'New regiment'} ready at ${t.name}`, { kind: 'minor', x: a.x, z: a.z });
}
export function settlerCost(g, K) { const n = settsOf(g, K.id).length; return { coin: Math.round(22 + n * 13), pop: 2, food: 12 }; }
export function sendSettlers(g, K, from, x, z) {
  const c = settlerCost(g, K); if (from.siege) return 'Under siege'; if (K.coin < c.coin) return `Needs ${c.coin} coin`; if (from.pop < c.pop + 2.5) return `${from.name} has too few people to spare`; if (!canSettle(g, x, z)) return 'Nobody can settle there'; const o = ownerAt(g, x, z); if (o >= 0 && o !== K.id) return 'That land belongs to somebody'; const p = marchPath(g, K, from, { x, z }); if (!p) return 'There is no way there yet'; K.coin -= c.coin; from.pop -= c.pop; takeFlow(g, K, 'food', c.food, true, from); const a = newArmy(g, K, from.x, from.z, [], { kind: 'settlers', name: 'Settlers' }); a.path = p; a.goal = { x, z, settle: 1 }; return null;
}
// Settlers and the like may cross water by themselves once their people have sails. They go shore to shore.
function marchPath(g, K, a, b) { if (sameLand(g, a, b)) return findPath(g, a, b); if (!((K.mods.sail || 0) >= 1)) return null; const ca = coastOfLand(g, a, 30), cb = coastOfLand(g, b, 30); if (!ca || !cb) return null; for (const A of ca) for (const C of cb) if (g.W.region[A.sea] === g.W.region[C.sea]) { const p = findPath(g, a, A), q = seaPath(g, cellXZ(g, A.sea), cellXZ(g, C.sea)), r = findPath(g, C, b); if (p && q && r && q.length < 40 + 50 * (K.mods.sail || 0)) return [...p, ...q, ...r]; } return null; }
function coastOfLand(g, a, R) { const { W } = g, N = W.N, out = [], reg = W.region[cellOf(g, a.x, a.z)], seen = new Set(); for (let rr = 1; rr < R; rr += 2) for (let k = 0; k < 24; k++) { const x = a.x + Math.cos(k / 24 * 6.283) * rr, z = a.z + Math.sin(k / 24 * 6.283) * rr; if (x < 1 || z < 1 || x > N - 1 || z > N - 1) continue; const i = cellOf(g, x, z); if (W.region[i] !== reg) continue; for (const j of [i + 1, i - 1, i + N, i - N]) if (W.biome[j] < 2 && !seen.has(W.region[j]) && W.regionInfo[W.region[j]].n > 60) { seen.add(W.region[j]); out.push({ ...cellXZ(g, i), sea: j }); } } return out.length ? out : null; }

// ---------- orders
export function moveArmy(g, a, x, z, goal = {}) {
  if (a.aboard) { const f = g.s.armies[a.aboard]; if (!f) { a.aboard = 0; } else return landFrom(g, f, x, z); } if (a.rest > 0) return 'They are still re-forming'; const sea = isSea(g, x, z); if (a.sea && !sea) { const j = nearCell(g, cellOf(g, x, z), i => g.W.biome[i] < 2, 4); if (j < 0) return 'Ships cannot go there'; const c = cellXZ(g, j); x = c.x; z = c.z; } if (!a.sea && sea) return 'They need ships'; const p = a.sea ? seaPath(g, a, { x, z }) : a.kind === 'settlers' ? marchPath(g, g.s.ks[a.k], a, { x, z }) : findPath(g, a, { x, z }); if (!p) return 'There is no way there'; a.path = p; a.goal = { x, z, ...goal }; a.camp = 0; if (a.siege) liftSiege(g, g.s.setts[a.siege]); return null;
}
export function halt(g, a) { a.path = null; a.goal = null; }
export const cargoRoom = (g, f) => sum(f.units, u => stats(g.s.ks[f.k], u.d).cargo);
export function embark(g, a, f) { if (a.sea || !f.sea || f.cargo) return 'That fleet is already carrying somebody'; if (dist(a, f) > 5) return 'The fleet is too far away'; if (a.units.length > cargoRoom(g, f)) return `The ships have room for ${cargoRoom(g, f)} regiments`; if (a.siege) liftSiege(g, g.s.setts[a.siege]); a.aboard = f.id; a.path = null; f.cargo = a.id; a.x = f.x; a.z = f.z; return null; }
export function landFrom(g, f, x, z) { const a = g.s.armies[f.cargo]; if (!a) return 'Nobody aboard'; if (isSea(g, x, z)) return moveArmy(g, f, x, z); const j = nearCell(g, cellOf(g, x, z), i => g.W.biome[i] < 2, 6); if (j < 0) return 'Too far from the water'; const c = cellXZ(g, j); if (dist(f, c) < 2.5) { disembark(g, f, x, z); return null; } return moveArmy(g, f, c.x, c.z, { land: { x, z } }); }
function disembark(g, f, x, z) { const a = g.s.armies[f.cargo]; if (!a) return; const j = nearCell(g, cellOf(g, f.x, f.z), i => g.W.biome[i] > 1 && g.W.walk[i] < 4, 6); if (j < 0) return; const c = cellXZ(g, j); a.aboard = 0; f.cargo = null; a.x = a.px = c.x; a.z = a.pz = c.z; a.trail = null; if (x !== undefined) moveArmy(g, a, x, z, a.then || {}); a.then = null; }
export function merge(g, a, b) { if (a.k !== b.k || a.sea !== b.sea || dist(a, b) > 3 || a.kind !== 'army' || b.kind !== 'army') return 'They are too far apart'; while (b.units.length && a.units.length < MAXU) a.units.push(b.units.shift()); if (!b.units.length) removeArmy(g, b); return null; }
export function split(g, a, ids) { const u = a.units.filter(x => ids.includes(x.id)); if (!u.length || u.length === a.units.length) return 'Choose some of them'; a.units = a.units.filter(x => !ids.includes(x.id)); const b = newArmy(g, g.s.ks[a.k], a.x + .8, a.z + .4, u, { sea: a.sea }); if (!a.sea && isSea(g, b.x, b.z)) { b.x = b.px = a.x; b.z = b.pz = a.z; } return null; }
export function disband(g, a, ids) { a.units = a.units.filter(u => { if (!ids.includes(u.id)) return true; const t = minBy(settsOf(g, a.k), q => dist(q, a)); if (t && !a.sea) t.pop = Math.min(TIERS[t.tier].cap, t.pop + .5); return false; }); if (!a.units.length) removeArmy(g, a); }
export function removeArmy(g, a) { if (a.siege) liftSiege(g, g.s.setts[a.siege]); if (a.cargo) { const c = g.s.armies[a.cargo]; if (c) removeArmy(g, c); } if (a.aboard) { const f = g.s.armies[a.aboard]; if (f) f.cargo = null; } delete g.s.armies[a.id]; }

// ---------- every step
export function moveAll(g) {
  const { s } = g; for (const id in s.armies) {
    const a = s.armies[id]; if (!a) continue; a.px = a.x; a.pz = a.z; if (a.rest > 0) a.rest -= STEP; if (a.aboard) { const f = s.armies[a.aboard]; if (f) { a.x = f.x; a.z = f.z; } else a.aboard = 0; continue; } if (!a.path || a.fighting) { a.camp += STEP; continue; }
    let left = speedOf(g, a) * STEP * (a.rest > 0 ? 1.3 : 1); while (left > 0 && a.path && a.path.length) { const [x, z] = a.path[0], d = dist2(x, z, a.x, a.z), i = cellOf(g, a.x, a.z), w = a.sea || g.W.biome[i] < 2 ? .55 : g.rt.road[i] ? [1, .62, .5, .4, .28][g.rt.road[i]] * Math.min(g.W.walk[i], 1.6) : g.W.walk[i], step = left / w; if (d <= step) { a.x = x; a.z = z; left -= d * w; a.path.shift(); } else { a.x += (x - a.x) / d * step; a.z += (z - a.z) / d * step; left = 0; } }
    if (!a.path.length) { a.path = null; arrive(g, a); }
  }
}
function arrive(g, a) {
  const o = a.goal || {}; a.goal = null; a.camp = 0; const K = g.s.ks[a.k];
  if (a.kind === 'settlers') { const own = ownerAt(g, a.x, a.z); if (!canSettle(g, a.x, a.z) || own >= 0 && own !== a.k) { const t = minBy(settsOf(g, a.k), q => dist(q, a)); if (t && dist(t, a) < 2.5) { t.pop = Math.min(TIERS[t.tier].cap, t.pop + 2); removeArmy(g, a); return; } tell(g, a.k, 'The settlers found the place taken, and have come home', { kind: 'bad', x: a.x, z: a.z }); if (t && !moveArmy(g, a, t.x, t.z)) return; removeArmy(g, a); return; } const t = addSettlement(g, K, a.x, a.z); removeArmy(g, a); K.score.wide = (K.score.wide || 0) + 1; tell(g, a.k, `${t.name} is founded`, { kind: 'good', x: t.x, z: t.z }); g.hooks.founded?.(g, K, t); return; }
  if (o.land && a.cargo) { disembark(g, a, o.land.x, o.land.z); return; } if (o.join) { const b = g.s.armies[o.join]; if (b) merge(g, b, a); return; }
}
// Every two units of time: who meets whom, sieges, camps and hunger.
export function clash(g, dt) {
  const { s } = g, A = Object.values(s.armies).filter(a => !a.aboard); g.rt.near = A;
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const a = A[i], b = A[j]; if (a.sea !== b.sea || !s.armies[a.id] || !s.armies[b.id] || !hostile(g, a.k, b.k)) continue; if (dist(a, b) > 1.7 || a.rest > 0 || b.rest > 0) continue;
    if (a.kind === 'settlers' || b.kind === 'settlers') { const v = a.kind === 'settlers' ? a : b, w = v === a ? b : a; if (w.kind === 'settlers') continue; tell(g, v.k, 'Settlers were caught on the road and scattered', { kind: 'bad', x: v.x, z: v.z }); s.ks[w.k].coin += 20; removeArmy(g, v); continue; }
    if (!a.units.length || !b.units.length) continue; const att = a.path && !b.path ? a : b.path && !a.path ? b : armyPower(g, a) > armyPower(g, b) ? a : b, def = att === a ? b : a; const d = at(g, def); startBattle(g, { att: att.id, def: def.id, sett: d && friendly(g, d.k, def.k) && !d.siege ? d.id : 0 }); if (g.s.pending) return;
  }
  for (const a of A) { if (!s.armies[a.id] || a.sea || a.kind !== 'army') continue; const t = at(g, a); if (t && !a.path && hostile(g, a.k, t.k) && !t.siege && a.rest <= 0) besiege(g, a, t); if (t && friendly(g, a.k, t.k)) t.garrisoned = s.t; }
  for (const id in s.setts) { const t = s.setts[id]; if (t.siege) siege(g, t, dt); t.garrisoned = t.garrisoned && s.t - t.garrisoned < 8 ? t.garrisoned : 0; } for (const a of A) if (s.armies[a.id]) camp(g, a, dt);
}
function camp(g, a, dt) {
  if (a.kind !== 'army') return; const K = g.s.ks[a.k], o = ownerAt(g, a.x, a.z), home = o >= 0 && friendly(g, a.k, o), sup = mod(K, 'supply'); const need = a.sea ? .5 : home ? 0 : .55 / sup * (1 + .5 * (1 - g.W.fert[cellOf(g, a.x, a.z)])); if (need) a.sup = Math.max(0, a.sup - need * dt * .0042); else a.sup = Math.min(1, a.sup + .03 * dt); if (a.sea) { if (home) a.sup = Math.min(1, a.sup + .04 * dt); }
  if (a.sup <= 0) for (const u of a.units) u.n = Math.max(1, u.n - stats(K, u.d).men * .0025 * dt); 
  if (a.camp > 6 && !a.siege) for (const u of a.units) { const m = stats(K, u.d).men; if (u.n >= m) continue; const c = unitCost(K, u.d), rate = (home ? .011 : .003 * a.sup) * (1 + (stats(K, u.d).heal || 0)) * (at(g, a) ? 1.8 : 1) * dt, n = Math.min(m - u.n, m * rate), share = n / m; const coin = c.coin * share * .5; if (K.coin < coin) break; if (takeFlow(g, K, 'equip', c.equip * share * .5, false, a) <= 0 && c.equip * share > .3) continue; K.coin -= coin; u.n += n; }
}

// ---------- sieges
export const wallsOf = (g, t) => t.b.walls || 0;
export function garrison(g, t) { // the people who would fight for a settlement with nobody else in it
  const K = g.s.ks[t.k], n = clamp(Math.round(1 + (t.b.palace ? 1.5 : 0) + t.tier * .45 + (t.b.barracks || 0) * .6), 1, 6), L = K.designs.find(d => d.role === 'line') || { body: 'foot', weapon: 'clubs', armour: 'none', extra: 'none' }, S = K.designs.find(d => d.role === 'shot') || L; const out = []; for (let i = 0; i < n; i++) { const d = i % 2 ? S : L, m = stats(K, d).men; out.push({ id: -(t.id * 10 + i), d, n: Math.max(6, m * clamp((t.pop / (6 + i * 7)), .25, 1) * (t.gar ?? 1)), xp: t.b.palace ? 1 : 0 }); } return out;
}
export function besiege(g, a, t) { if (!hostile(g, a.k, t.k)) return 'You are not at war'; const d = Object.values(g.s.armies).find(x => !x.sea && !x.aboard && x.id !== a.id && dist(x, t) < 1.9 && friendly(g, x.k, t.k) && x.units.length && x.rest <= 0); t.siege = { by: a.id, k: a.k, t: 0, food: 1, works: 0, breach: 0 }; a.siege = t.id; a.path = null; tell(g, t.k, `${t.name} is under siege by ${g.s.ks[a.k].civ.name}`, { kind: 'war', x: t.x, z: t.z }); if (wallsOf(g, t) === 0 && g.s.ks[a.k].human === false) { t.siege.storm = 1; } return null; }
export function liftSiege(g, t) { if (!t || !t.siege) return; const a = g.s.armies[t.siege.by]; if (a) a.siege = 0; t.siege = null; }
export const canStorm = (g, t) => { const S = t.siege; if (!S) return false; const a = g.s.armies[S.by]; return wallsOf(g, t) === 0 || S.works >= 1 || a && a.units.some(u => stats(g.s.ks[a.k], u.d).siege > .5); };
function siege(g, t, dt) {
  const S = t.siege, a = g.s.armies[S.by]; if (!a || a.path || dist(a, t) > 2.5 || !hostile(g, a.k, t.k) || t.k === a.k) { liftSiege(g, t); return; } S.t += dt; const K = g.s.ks[a.k], eng = sum(a.units, u => stats(K, u.d).siege); S.works = Math.min(1, S.works + dt * (.006 + eng * .0015)); S.breach = Math.min(1, S.breach + dt * eng * .0009 / (1 + wallsOf(g, t))); const hold = (70 + 45 * wallsOf(g, t) + 90 * bsum(t, 'store') + t.tier * 12); S.food = Math.max(0, S.food - dt / hold); t.pop = Math.max(1, t.pop - t.pop * .0004 * dt); K.weary += .0015 * dt;
  const port = t.b.harbour && t.coast >= 0 && !Object.values(g.s.armies).some(f => f.sea && hostile(g, f.k, t.k) && dist(f, cellXZ(g, t.coast)) < 4); if (port) S.food = Math.min(1, S.food + dt / hold * .6);
  const help = Object.values(g.s.armies).find(x => !x.sea && !x.aboard && x.kind === 'army' && friendly(g, x.k, t.k) && x.units.length && x.rest <= 0 && x.id !== a.id && dist(x, t) < 1.9); if (help) { startBattle(g, help.path || S.t > 3 && help.camp < 4 ? { att: help.id, def: a.id, relief: t.id } : { att: a.id, def: help.id, sett: t.id }); return; }
  if (S.food <= 0) { tell(g, a.k, `${t.name} has opened its gates`, { kind: 'good', x: t.x, z: t.z }); fall(g, t, a); return; } if (!g.s.ks[a.k].human && canStorm(g, t) && S.t > 4) { const gp = sum(garrison(g, t), u => unitPower(g.s.ks[t.k], u)) * (1 + wallsOf(g, t) * .35); if (armyPower(g, a) > gp * 1.25) storm(g, t); }
}
export function storm(g, t) { if (!canStorm(g, t)) return 'They need rams, ladders or engines'; return startBattle(g, { att: t.siege.by, def: 0, sett: t.id }); }

// ---------- battles
export const groundAt = (g, x, z) => { const b = g.W.biome[cellOf(g, x, z)]; return ['sea', 'sea', 'grass', 'plain', 'forest', 'hill', 'mountain', 'desert', 'plain', 'snow', 'marsh', 'ash'][b]; };
export const openGate = (g, k, t) => (g.s.ks[k].gates?.[t.k] || 0) > g.s.t; // a gate left open by spies
export function battleSpec(g, p) {
  const { s } = g, a = s.armies[p.att], d = p.def ? s.armies[p.def] : null, t = p.sett ? s.setts[p.sett] : null, kd = d ? d.k : t.k; const near = (k, x, z, sea, not) => Object.values(s.armies).filter(q => q.sea === sea && !q.aboard && q.kind === 'army' && !not.includes(q.id) && friendly(g, k, q.k) && (q.k === k || !atWar(g, q.k, k)) && hostileAny(g, q.k, k === a.k ? kd : a.k) && dist2(q.x, q.z, x, z) < 3 && q.rest <= 0); const P = d || t;
  const au = [[a, a.units]], du = d ? [[d, d.units]] : []; for (const q of near(a.k, a.x, a.z, a.sea, [a.id, d?.id])) au.push([q, q.units]); for (const q of near(kd, P.x, P.z, a.sea, [a.id, d?.id])) du.push([q, q.units]); const G = t && !a.sea ? garrison(g, t) : [];
  const flat = L => L.flatMap(([q, u]) => u).sort((x, y) => y.n / stats0(g, y) - x.n / stats0(g, x)).slice(0, MAXU); const A = flat(au), D = [...flat(du), ...G].slice(0, MAXU); const S = [{ k: a.k, name: s.ks[a.k].civ.name, K: s.ks[a.k], units: A, from: au.map(q => q[0].id) }, { k: kd, name: s.ks[kd].civ.name, K: s.ks[kd], units: D, from: du.map(q => q[0].id) }];
  const wl = t && !p.relief && !a.sea ? Math.max(0, wallsOf(g, t) - (t.siege && t.siege.breach >= 1 ? 2 : 0)) : 0; return { sea: a.sea, ground: a.sea ? 'sea' : groundAt(g, P.x, P.z), seed: (s.t * 7 + a.id * 13) >>> 0, wall: wl, hole: wl && openGate(g, a.k, t) ? 1 : 0, sides: S, x: P.x, z: P.z, sett: t ? t.id : 0, relief: p.relief || 0, att: a.id, def: d ? d.id : 0 };
}
const stats0 = (g, u) => 60; const hostileAny = (g, a, b) => hostile(g, a, b);
export function startBattle(g, p) {
  const spec = battleSpec(g, p); const mine = spec.sides.findIndex(S => g.s.ks[S.k].human); if (!spec.sides[0].units.length || !spec.sides[1].units.length) { const B = { over: { win: spec.sides[0].units.length ? 0 : 1, left: [] }, sides: [{ lost: 0 }, { lost: 0 }] }; settle(g, spec, B); return null; }
  if (mine >= 0) { g.s.pending = { ...p, side: mine }; g.rt.fx.push({ type: 'battle' }); return null; } const B = quickBattle(spec); settle(g, spec, B); return null;
}
export function autoPending(g) { const p = g.s.pending; if (!p) return null; const spec = battleSpec(g, p), B = quickBattle(spec); g.s.pending = null; return settle(g, spec, B); }
// Put the result of a battle back on the map.
export function settle(g, spec, B) {
  const { s } = g, win = B.over.win, L = new Map(B.over.left.map(u => [u.id, u])); const lost = [0, 0], start = [0, 0]; spec.sides.forEach((S, i) => { const K = s.ks[S.k]; for (const u of S.units) { const r = L.get(u.id); if (!r) continue; let n = r.n; const back = i === win ? .3 : .08; n = Math.min(u.n, n + (u.n - n) * (back + (stats(K, u.d).heal || 0) * .5)); if (i === win && K.mods.raise) n = Math.min(stats(K, u.d).men, n + (u.n - n) * .6); start[i] += u.n; lost[i] += Math.max(0, u.n - n); u.n = Math.round(n); u.xp = Math.min(9, (u.xp || 0) + (i === win ? .8 : .35) + (r.kills || 0) / 120); } });
  spec.sides.forEach((S, i) => { for (const id of S.from) { const a = s.armies[id]; if (!a) continue; a.units = a.units.filter(u => u.n > stats(s.ks[a.k], u.d).men * (a.sea ? .01 : .07)); if (!a.units.length) { removeArmy(g, a); continue; } if (i !== win) flee(g, a); else { a.camp = 0; a.rest = Math.min(a.rest, 0); } } if (i !== win) s.ks[S.k].weary += Math.min(6, lost[i] / Math.max(1, start[i]) * 3.2); else s.ks[S.k].weary = Math.max(0, s.ks[S.k].weary - .8); s.ks[S.k].score.war = (s.ks[S.k].score.war || 0) + (i === win ? 1 : 0); });
  const a = spec.sides[0].k, d = spec.sides[1].k, w = warOf(g, a, d); if (w) { const big = clamp(sum(lost) / 60, .5, 9) * (spec.sett ? 1.1 : 1); w.score += (w.att.includes(spec.sides[win].k) ? 1 : -1) * big; w.battles = (w.battles || 0) + 1; } const res = { win, lost: lost.map(Math.round), start: start.map(Math.round), names: spec.sides.map(S => S.name), ks: [a, d], x: spec.x, z: spec.z, place: nearName(g, spec) };
  for (const i of [0, 1]) tell(g, spec.sides[i].k, `${i === win ? 'Victory' : 'Defeat'} ${res.place}. ${Math.round(lost[i])} of yours and ${Math.round(lost[1 - i])} of theirs lost`, { kind: i === win ? 'great' : 'bad', x: spec.x, z: spec.z }); g.hooks.fought?.(g, spec, res);
  const t = spec.sett ? s.setts[spec.sett] : null; if (t && !spec.relief && !spec.sea) { const A = s.armies[spec.att]; if (win === 0 && A) { t.gar = .15; fall(g, t, A); } else { liftSiege(g, t); t.gar = Math.max(.3, (t.gar ?? 1) * .7); } } g.rt.last = res; return res;
}
export const nearName = (g, p) => { const t = minBy(Object.values(g.s.setts), q => dist(q, p)); return t ? (dist(t, p) < 2 ? 'at ' : 'near ') + t.name : 'in the wilds'; };
function flee(g, a) {
  if (a.siege) liftSiege(g, g.s.setts[a.siege]); a.path = null; a.goal = null; const T = settsOf(g, a.k).filter(t => !t.siege && (a.sea ? t.coast >= 0 : sameLand(g, t, a))); let t = minBy(T, q => dist(q, a)); if (t && dist(t, a) < 2.2) t = minBy(T.filter(q => q !== t), q => dist(q, a)); if (a.sea) { const c = t ? cellXZ(g, t.coast) : null; const p = c && seaPath(g, a, c); if (p) a.path = p; a.rest = 30; return; } if (!t) { a.rest = 20; a.x += (rnd(g.s.rng) - .5) * 5; a.z += (rnd(g.s.rng) - .5) * 5; if (isSea(g, a.x, a.z) || g.W.walk[cellOf(g, a.x, a.z)] > 4) { a.x = a.px; a.z = a.pz; } a.px = a.x; a.pz = a.z; for (const u of a.units) u.n = Math.ceil(u.n * .8); return; } a.path = findPath(g, a, t); if (a.path) a.path = a.path.slice(0, 16); a.rest = 26;
}

// ---------- a settlement falls
export function fall(g, t, a) {
  const K = g.s.ks[a.k], V = g.s.ks[t.k]; liftSiege(g, t); g.s.fallen = null; if (K.human) { g.s.fallen = { sett: t.id, army: a.id }; g.rt.fx.push({ type: 'fallen' }); return; }
  // a kingdom about to lose its last settlement may be spared as a vassal
  let c = 'capture'; if (K.civ.threat && !K.civ.talk) c = settsOf(g, V.id).length === 1 && chance(g.s.rng, .9) ? 'sack' : chance(g.s.rng, t.tier < 2 ? .3 : .08) ? 'raze' : 'capture'; else if (settsOf(g, V.id).length === 1 && !(V.civ.threat && !V.civ.talk) && V.overlord !== K.id) c = 'vassal'; else if (K.unrest > 45 && V.id !== K.id) c = chance(g.s.rng, .5) ? 'sack' : 'capture'; fate(g, t, a, c);
}
export const FATES = { capture: { name: 'Capture', about: 'Yours until the peace, and perhaps after it. They will not like it.' }, sack: { name: 'Sack', about: 'Take the coin and the stores and leave it smoking. It stays theirs.' }, raze: { name: 'Raze', about: 'Nothing left. Everybody will hear of it.' }, vassal: { name: 'Vassalize', about: 'They keep their crown and kneel. It ends your war with them.' }, release: { name: 'Release', about: 'Set it free as a new small kingdom that owes you thanks.' } };
export function fateBlock(g, t, a, c) { const V = g.s.ks[t.k]; if (c === 'vassal') { if (V.civ.threat && !V.civ.talk) return 'They do not kneel'; const n = settsOf(g, V.id).length; if (n > 3 && t.id !== V.capital) return 'Take their capital, or leave them with three settlements or fewer'; } if (c === 'release' && g.s.ks.length >= 60) return 'Nobody to lead them'; return null; }
export function fate(g, t, a, c) {
  const { s } = g, K = s.ks[a.k], V = s.ks[t.k], w = warOf(g, K.id, V.id); s.fallen = null; const loot = 20 + t.pop * 2.2 + (t.b.market || 0) * 25; const worst = (v, why) => { for (const o of s.ks) if (o.alive && o !== K && rel(g, K.id, o.id).met) remember(g, o.id, K.id, why, o === V ? v * 2.5 : v); };
  if (c === 'raze') { K.coin += loot; worst(-9, 'They razed a settlement'); tell(g, V.id, `${t.name} has been burned to the ground`, { kind: 'bad', x: t.x, z: t.z }); dropSettlement(g, t); K.score.cruel = (K.score.cruel || 0) + 1; if (w) w.score += (w.att.includes(K.id) ? 1 : -1) * 5; }
  else if (c === 'sack') { K.coin += loot * 1.6 * mod(K, 'sack'); K.goods.iron += 2; takeTo(g, K, t); t.pop = Math.max(1, t.pop * .6); t.disorder = 40; t.stock = { food: 2, fuel: 2, equip: 0 }; t.gar = .2; t.sacked = s.t + 420; worst(-3, 'They sacked a settlement'); tell(g, V.id, `${t.name} has been sacked`, { kind: 'bad', x: t.x, z: t.z }); if (w) w.score += (w.att.includes(K.id) ? 1 : -1) * 4; for (const b in t.b) if (chance(s.rng, .25) && t.b[b] > 1) t.b[b]--; push(g, a, t); }
  else if (c === 'capture') { K.coin += loot * .5; take(g, t, K); }
  else if (c === 'vassal') { if (w) { makePeace(g, w, K.id, V.id, [{ k: 'vassal', from: V.id, to: K.id }]); } else setVassalDirect(g, V, K); push(g, a, t); }
  else if (c === 'release') { const civ = { ...V.civ, name: 'Free ' + t.name, adj: t.name, key: null, towns: [t.name, ...V.civ.towns.slice(3)], color: freshColor(g), color2: '#efe6d0', threat: 0, talk: 1, temper: { ...V.civ.temper, war: .2 } }; const N = birth(g, civ, t, V); remember(g, N.id, K.id, 'They set us free', 50); rel(g, N.id, K.id).met = true; worst(3, 'They freed a people'); if (w) w.score += (w.att.includes(K.id) ? 1 : -1) * 5; }
  if (!settsOf(g, V.id).length || !Object.values(s.setts).some(q => q.k === V.id)) perish(g, V, K); else if (V.capital === t.id && t.k !== V.id || !s.setts[V.capital]) newCapital(g, V); g.hooks.taken?.(g, K, V, t, c);
}
function push(g, a, t) { const p = nearCell(g, cellOf(g, t.x + 3, t.z + 2), i => g.W.biome[i] > 1 && g.W.walk[i] < 4 && dist(cellXZ(g, i), t) > 2, 6); if (p >= 0) { const c = cellXZ(g, p); if (dist(a, t) < 2.5) { a.x = a.px = c.x; a.z = a.pz = c.z; a.trail = null; } } a.camp = 0; a.rest = 4; }
function takeTo(g, K, t) { const c = capital(g, K); if (c) for (const k of ['food', 'fuel', 'equip']) c.stock[k] += t.stock[k] * .6; }
export function setVassalDirect(g, V, K) { V.overlord = K.id; V.fealty = g.s.t; }
export function take(g, t, K, peace) {
  const V = g.s.ks[t.k]; if (t.from < 0 && !peace) { t.from = V.id; } if (K.id === t.from) t.from = -1; t.k = K.id; t.q = []; t.train = []; t.foreign = K.civ.stock === V.civ.stock ? 70 : 100; if (t.home === K.id) t.foreign = 0; t.home ??= V.id; t.pop = Math.max(1, t.pop * .85); t.disorder = 20; t.gar = .4; t.auto = K.human ? t.auto : true; if (t.b.palace) delete t.b.palace; liftSiege(g, t); if (peace) t.from = -1; g.rt.dirty = true; g.refreshNow(); K.score.conquest = (K.score.conquest || 0) + 1; tell(g, V.id, `${t.name} is lost to ${K.civ.name}`, { kind: 'bad', x: t.x, z: t.z }); if (V.capital === t.id) newCapital(g, V);
}
export function dropSettlement(g, t) { liftSiege(g, t); for (const w in g.s.wonders) if (g.s.wonders[w] === t.id) delete g.s.wonders[w]; (g.s.ruins ||= []).push({ x: t.x, z: t.z, t: g.s.t, n: t.name }); if (g.s.ruins.length > 30) g.s.ruins.shift(); delete g.s.setts[t.id]; g.rt.dirty = true; g.refreshNow(); }
export function newCapital(g, K) { const S = Object.values(g.s.setts).filter(t => t.k === K.id); if (!S.length) return; const t = maxBy(S, q => q.pop + q.tier * 8 - q.foreign * .2); K.capital = t.id; t.b.palace = Math.max(1, t.b.palace || 0); K.stab = (K.stab || 0) + 8; g.rt.dirty = true; tell(g, K.id, `${t.name} is the capital now`, { x: t.x, z: t.z }); }
export function perish(g, V, by) { if (!V.alive) return; V.alive = false; for (const a of armiesOf(g, V.id)) if (g.s.armies[a.id]) removeArmy(g, a); for (const w of g.s.wars.slice()) { w.att = w.att.filter(i => i !== V.id); w.def = w.def.filter(i => i !== V.id); if (!w.att.length || !w.def.length) g.hooks.warOver(g, w); } for (const o of g.s.ks) if (o.overlord === V.id) o.overlord = -1; if (g.s.council) g.s.council.members = g.s.council.members.filter(i => i !== V.id); for (const o of g.s.ks) if (o.human && o !== V && rel(g, o.id, V.id).met) tell(g, o.id, `${V.civ.name} is no more`, { kind: 'war' }); if (V.human) g.s.lost = true; }
export function birth(g, civ, t, from) { // a new kingdom out of one settlement
  const K = g.hooks.addKingdom(g, civ, t); delete g.s.setts[K.capital]; K.capital = t.id; t.k = K.id; t.from = -1; t.foreign = 0; t.disorder = 0; t.auto = true; t.home = K.id; t.b.palace ??= 1; t.q = []; t.train = []; liftSiege(g, t); if (from) { K.techs = { ...from.techs }; K.gov = civ.gov; } g.rt.dirty = true; g.refreshNow(); autoDesigns(g, K); return K;
}
const NEWC = ['#8a5fb0', '#3f8f86', '#b5652f', '#5d7fb8', '#9a8f35', '#a84c74', '#4f8a4a', '#7a5a8c', '#c07f52', '#467a9c', '#94603d', '#6d9a6a', '#b04a4a', '#5a6fa0'];
export const freshColor = g => NEWC[g.s.ks.length % NEWC.length];
export function revolt(g, K, t) {
  const { s } = g; t.disorder = 45; t.gar = .5; for (const o of s.ks) if (o.human && o !== K && rel(g, o.id, K.id).met) tell(g, o.id, `${t.name} has risen against ${K.civ.name}`, { x: t.x, z: t.z }); const guard = Object.values(s.armies).some(a => a.k === K.id && !a.sea && a.units.length && dist(a, t) < 3); if (guard) { tell(g, K.id, `Your soldiers put down a rising in ${t.name}`, { kind: 'bad', x: t.x, z: t.z }); t.pop *= .9; return; }
  // those who were conquered go home if home still stands. A far settlement strikes out alone. The capital only burns things.
  const home = t.home >= 0 && t.home !== undefined ? s.ks[t.home] : null; if (home && home.alive && home.id !== K.id) { tell(g, K.id, `${t.name} has thrown you out and gone back to ${home.civ.name}`, { kind: 'bad', x: t.x, z: t.z }); tell(g, home.id, `${t.name} has risen and come home to you`, { kind: 'great', x: t.x, z: t.z }); take(g, t, home, true); t.foreign = 0; t.disorder = 0; return; }
  if (t.id === K.capital || s.ks.filter(k => k.alive).length > 24 || settsOf(g, K.id).length < 4) { K.coin -= Math.min(Math.max(0, K.coin), 40 + t.pop * 2); t.pop *= .8; for (const b in t.b) if (t.b[b] > 1 && chance(s.rng, .2)) t.b[b]--; K.stab = (K.stab || 0) + 4; tell(g, K.id, `Riots in ${t.name}. Parts of it are burning`, { kind: 'bad', x: t.x, z: t.z }); return; }
  tell(g, K.id, `${t.name} has declared itself free of you`, { kind: 'bad', x: t.x, z: t.z }); const civ = { ...K.civ, name: 'Free ' + t.name, adj: t.name, key: null, color: freshColor(g), color2: '#efe6d0', towns: [t.name], threat: 0, talk: 1, temper: { ...(K.civ.temper || { war: .4, trade: .5, magic: .3, tall: .5 }), war: .3 } }; const N = birth(g, civ, t, K); rel(g, N.id, K.id).met = true; remember(g, N.id, K.id, 'They ruled us badly', -30);
}

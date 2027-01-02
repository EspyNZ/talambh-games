// A battle, land or sea, with fewer than ten regiments on a side. It runs by itself from a list of orders, so the same code serves the battle screen and the quick result.
// Distances are paces. The attacker starts at the bottom (+z) and the defender at the top (-z).
import { makeRng, rnd, clamp, maxBy, minBy, sum } from './util.js';
import { stats } from './units.js';

export const FW = 260, FH = 190, MAXU = 9;
const GROUND = { // trees, hills, and how the ground slows feet
  grass: { trees: 5, hill: .5, slow: 1 }, plain: { trees: 1, hill: .25, slow: 1 }, forest: { trees: 15, hill: .6, slow: .95 }, hill: { trees: 4, hill: 1.5, slow: .95 }, mountain: { trees: 3, hill: 2.1, slow: .85 }, desert: { trees: 0, hill: .8, slow: .92 }, snow: { trees: 3, hill: .7, slow: .85 }, marsh: { trees: 5, hill: .1, slow: .78 }, sea: { trees: 0, hill: 0, slow: 1 }, ash: { trees: 13, hill: .7, slow: .95 }
};
// spec: { sea, ground, seed, wall (0-5), sides: [{ k, name, mods holder K, units, ai }, ...] } where side 0 attacks.
export function createBattle(spec) {
  const r = makeRng(spec.seed), G = GROUND[spec.ground] || GROUND.grass; const B = { spec, sea: !!spec.sea, r, t: 0, units: [], shots: [], fx: [], over: null, woods: [], hills: [], wall: null, sides: [{ lost: 0, start: 0 }, { lost: 0, start: 0 }], think: 0, slow: G.slow };
  for (let i = 0; i < G.trees; i++) B.woods.push({ x: (rnd(r) - .5) * FW, z: (rnd(r) - .5) * FH * .8, r: 10 + rnd(r) * 14 }); for (let i = 0; i < 5; i++) B.hills.push({ x: (rnd(r) - .5) * FW, z: (rnd(r) - .5) * FH, r: 35 + rnd(r) * 40, h: (rnd(r) * 9 + 2) * G.hill });
  if (spec.wall > 0 && !spec.sea) { const z = -38, n = 7, w = 26; B.wall = { z, lv: spec.wall, seg: [] }; B.woods = B.woods.filter(t => t.z > z + 22); for (let i = 0; i < n; i++) { const gate = i === 3, hp = (gate ? 260 : 700) * (1 + spec.wall * .9); B.wall.seg.push({ x: (i - 3) * w, w, hp: gate && spec.hole ? 0 : hp, max: hp, gate }); } }
  spec.sides.forEach((S, side) => S.units.slice(0, MAXU).forEach(u => { const s = stats(S.K, u.d); B.units.push({ id: u.id, side, ref: u, s, d: u.d, n: Math.max(1, Math.round(u.n)), max: s.men, n0: Math.max(1, Math.round(u.n)), pool: 0, x: 0, z: 0, a: side ? Math.PI : 0, ta: side ? Math.PI : 0, morale: s.morale + u.xp * 3, top: s.morale + u.xp * 3, tired: 0, ammo: s.ammo, cool: rnd(r) * s.reload, state: 'ready', ord: null, run: false, free: true, chT: 0, melee: 0, gone: false, rout: 0, hit: 0, xp: u.xp, files: s.sea ? 1 : Math.max(2, Math.round(Math.sqrt(s.men * (s.range && !s.pieces ? 3.6 : 2.4)))) }); }));
  for (const u of B.units) B.sides[u.side].start += u.n; B.ai = [spec.sides[0].ai, spec.sides[1].ai]; deploy(B, 0); deploy(B, 1); return B;
}
export const spacing = u => u.s.sea ? 15 : u.s.mass > 1.5 ? 4.6 : u.s.mounted ? 2.2 : 1.35;
export const width = u => u.s.sea ? 12 + u.n * 7 : Math.min(u.files, u.n) * spacing(u) * (u.s.pieces ? .9 : 1); export const depth = u => u.s.sea ? 14 : Math.ceil(u.n / u.files) * spacing(u);
export const hillAt = (B, x, z) => { let h = 0; for (const k of B.hills) { const d = Math.hypot(x - k.x, z - k.z) / k.r; if (d < 1) h += k.h * (1 - d * d) ** 2; } return h; };
const inWood = (B, u) => B.woods.some(w => Math.hypot(w.x - u.x, w.z - u.z) < w.r);
export function deploy(B, side) {
  const U = B.units.filter(u => u.side === side), f = side ? -1 : 1, inside = side && B.wall; const line = [], shot = [], guns = [], horse = []; for (const u of U) (u.s.sea ? line : u.s.pieces ? guns : u.s.mounted ? horse : u.s.range > 30 && u.s.atk < 14 ? shot : line).push(u);
  const row = (R, z) => { const w = R.map(u => width(u) + 7), t = sum(w); let x = -t / 2; R.forEach((u, i) => { u.x = x + w[i] / 2; u.z = z; x += w[i]; u.a = u.ta = side ? Math.PI : 0; }); };
  if (inside) { row([...shot, ...line], B.wall.z - 7); row(guns, B.wall.z - 24); row(horse, B.wall.z - 40); return; }
  row(line.length ? line : shot, 52 * f); if (line.length) row(shot, 66 * f); row(guns, 80 * f); horse.forEach((u, i) => { const s = i % 2 ? 1 : -1, n = i >> 1; u.x = s * (Math.max(50, sum(line, q => width(q) + 7) / 2 + 20) + n * 26); u.z = 60 * f; u.a = u.ta = side ? Math.PI : 0; });
}
// Angle 0 looks up the field (-z). 
const fwd = a => [Math.sin(a), -Math.cos(a)];
export const aim = (ax, az, bx, bz) => Math.atan2(bx - ax, -(bz - az));
const turn = (a, b, m) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + clamp(d, -m, m); };
const gap = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
export const live = u => !u.gone && u.n > 0;
export const fights = u => live(u) && !u.rout;

// orders: {type:'move',x,z,a} {type:'attack',id} {type:'hold'}
export function order(B, id, o) { const u = B.units.find(q => q.id === id); if (!u || u.rout || u.gone) return; u.ord = o.type === 'hold' ? null : { ...o }; if (o.run !== undefined) u.run = o.run; if (o.type === 'hold') u.ta = u.a; }

export function stepBattle(B, dt) {
  if (B.over) return; B.t += dt; B.fx.length = Math.min(B.fx.length, 200);
  if (!B.ready) return; B.think -= dt; if (B.think <= 0) { B.think = 1.2; for (const s of [0, 1]) if (B.ai[s]) tactics(B, s); }
  const U = B.units.filter(live);
  for (const u of U) { u.foes = null; u.melee = Math.max(0, u.melee - dt); u.hit *= Math.pow(.86, dt); u.cool -= dt; }
  for (const u of U) move(B, u, dt, U);
  for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) { const a = U[i], b = U[j]; const d = Math.hypot(a.x - b.x, a.z - b.z), reach = (reachOf(a) + reachOf(b)) * .5 + 1.5; if (a.side === b.side) { const m = reach * .72; if (d < m && d > .01 && !a.rout && !b.rout) { const p = (m - d) * .5 * Math.min(1, dt * 2), nx = (a.x - b.x) / d, nz = (a.z - b.z) / d; if (!a.melee) { a.x += nx * p; a.z += nz * p; } if (!b.melee) { b.x -= nx * p; b.z -= nz * p; } } continue; } if (d < reach && !wallBetween(B, a, b)) { (a.foes ||= []).push(b); (b.foes ||= []).push(a); } }
  for (const u of U) if (u.foes && !u.rout) fight(B, u, dt); for (const u of U) if (!u.foes && !u.rout) shoot(B, u, dt); for (const u of U) { siegeWork(B, u, dt); nerve(B, u, dt, U); }
  for (const s of B.shots) s.t += dt; B.shots = B.shots.filter(s => s.t < s.T);
  const A = [0, 1].map(s => B.units.some(u => u.side === s && fights(u))); if (!A[0] || !A[1]) finish(B, A[0] ? 0 : 1); else if (B.t > 900) finish(B, 1);
}
const reachOf = u => Math.max(5, (width(u) * .55 + depth(u) * .45));
function wallBetween(B, a, b) { const w = B.wall; if (!w) return false; if ((a.z > w.z) === (b.z > w.z)) return false; const x = (a.x + b.x) / 2, s = w.seg.find(q => Math.abs(q.x - x) <= q.w / 2); return !(s && s.hp <= 0) && !(a.climb > 1 || b.climb > 1); }
function breachX(B, x) { const S = B.wall.seg.filter(s => s.hp <= 0); return S.length ? minBy(S, s => Math.abs(s.x - x)) : null; }
function goal(B, u) {
  if (u.rout) return { x: u.x + Math.sin(u.id) * 20, z: u.side ? -FH : FH, a: null, run: 1 }; const o = u.ord; if (!o) return null; if (o.type === 'move') return o; if (o.type === 'attack') { const e = B.units.find(q => q.id === o.id); if (!e || !live(e) || e.rout > 6) { u.ord = null; return null; } const d = Math.hypot(e.x - u.x, e.z - u.z); if (u.s.range > 12 && u.ammo > 0 && !o.charge && d < u.s.range * .92 && (!wallBetween(B, u, e) || d < u.s.range * .8)) { u.ta = u.s.broad ? aim(u.x, u.z, e.x, e.z) + Math.PI / 2 : aim(u.x, u.z, e.x, e.z); return null; } return { x: e.x, z: e.z, a: null, run: d < 55 || u.run, hit: 1 }; } return null;
}
function move(B, u, dt, U) {
  if (u.foes && !u.rout) return; if (u.melee > 0 && !u.rout && !(u.ord && u.ord.type === 'move')) { u.state = 'fight'; return; }
  let t = goal(B, u); u.v = 0; if (!t) { u.a = turn(u.a, u.ta, (u.s.mounted ? 1.4 : .9) * dt); if (u.state !== 'fight') u.state = 'ready'; u.tired = Math.max(0, u.tired - dt * .012); u.chT = Math.max(0, u.chT - dt * 2); return; }
  let tx = t.x, tz = t.z; const w = B.wall; u.climb = 0;
  if (w && !u.rout && (u.z > w.z) !== (tz > w.z)) { const b = breachX(B, u.x); if (b && (!u.s.climb || Math.abs(b.x - u.x) < 60)) { if (Math.abs(u.x - b.x) > b.w * .3) { tx = b.x; tz = w.z + Math.sign(u.z - w.z) * 9; } } else if (u.side === 1) { const g = w.seg[3]; if (Math.abs(u.x - g.x) > 5) { tx = g.x; tz = w.z - 9; } } else if (Math.abs(u.z - w.z) < 6 + depth(u) * .5) { if (u.s.climb) { u.climb = 2; u.z += Math.sign(tz - u.z) * dt * .9; u.state = 'climb'; u.tired = Math.min(1, u.tired + dt * .01); return; } u.state = 'hack'; u.hack = 1; return; } else { const g = minBy(w.seg, s => Math.abs(s.x - u.x) * .6 + s.hp * .02); tx = g.x; tz = w.z + 4; } }
  const d = Math.hypot(tx - u.x, tz - u.z); if (d < (t.hit ? .5 : 1.2)) { if (t.a != null) u.ta = t.a; if (u.ord?.type === 'move') { u.ord = null; } return; }
  const A = aim(u.x, u.z, tx, tz), back = t.a != null && d < 18 && gap(A, t.a) > 1.8, side = t.a != null && d < 22; if (!back && !side) u.a = turn(u.a, A, (u.s.sea ? .55 : u.s.mounted ? 2 : 1.5) * dt); else u.a = turn(u.a, t.a, 1.4 * dt);
  const run = (t.run || u.run) && u.tired < .85; let v = u.s.speed * (run ? 1.75 : 1) * (1 - u.tired * .35) * B.slow; if (inWood(B, u)) v *= u.s.mounted || u.s.engine ? .5 : .78; const up = hillAt(B, u.x + Math.sin(A) * 4, u.z - Math.cos(A) * 4) - hillAt(B, u.x, u.z); v *= clamp(1 - up * .22, .5, 1.2); const off = gap(u.a, A); if (!back && !side) v *= Math.max(u.s.sea ? .25 : .15, Math.cos(Math.min(off, 1.5))); if (back) v *= .6; if (u.s.sea) { u.x += Math.sin(u.a) * v * dt; u.z -= Math.cos(u.a) * v * dt; } else { const s = Math.min(d, v * dt); u.x += (tx - u.x) / d * s; u.z += (tz - u.z) / d * s; }
  u.v = v; u.state = u.rout ? 'rout' : run ? 'run' : 'walk'; u.chT = run && t.hit ? Math.min(3, u.chT + dt) : Math.max(0, u.chT - dt); u.tired = clamp(u.tired + (run ? .016 : .002) * dt * (u.s.arm > 9 ? 1.5 : 1), 0, 1); if (!u.rout) { u.x = clamp(u.x, -FW / 2, FW / 2); u.z = clamp(u.z, -FH / 2, FH / 2); } else if (Math.abs(u.z) > FH / 2 + 8) u.gone = true;
}
function hurt(B, t, dmgMen, by, far) { // dmgMen is counted in wounds
  t.pool += dmgMen; const k = Math.min(t.n, Math.floor(t.pool / t.s.hp)); if (t.s.sea) { /* ships go down one at a time */ } if (k > 0) { t.pool -= k * t.s.hp; t.n -= k; B.sides[t.side].lost += k; t.morale -= k / t.max * (far ? 62 : 52) * (t.s.sea ? .5 : 1); by.kills = (by.kills || 0) + k; B.fx.push({ k: 'fall', id: t.id, n: k }); } t.hit += dmgMen / t.s.hp; if (t.n <= 0) { t.gone = true; B.fx.push({ k: 'lost', id: t.id }); }
}
function fight(B, u, dt) {
  const e = u.foes.find(f => u.ord?.type === 'attack' && u.ord.id === f.id) || minBy(u.foes, f => Math.hypot(f.x - u.x, f.z - u.z) + (f.rout ? 5 : 0)); u.melee = 1.5; u.state = 'fight'; if (!u.s.sea) u.a = turn(u.a, aim(u.x, u.z, e.x, e.z), dt * (u.foes.length > 1 ? .4 : 1.3)); const from = gap(aim(e.x, e.z, u.x, u.z), e.a), flank = e.s.sea ? 1 : from > 2.2 ? 2.1 : from > 1.15 ? 1.5 : 1;
  let atk = u.s.atk + u.xp * 1.5, im = 0; if (u.chT > .5) { const braced = e.s.brace && from < 1 && u.s.mounted; im = u.s.charge * Math.min(1, u.chT / 1.5) * (braced ? .15 : 1) * (inWood(B, u) ? .5 : 1); if (!u.struck) { u.struck = 1; const men = Math.min(u.n, 40); hurt(B, e, men * im * .03 * u.s.dmg * flank * (u.s.mounted ? 1.1 : .7), u); e.morale -= im * .28 * flank; B.fx.push({ k: 'crash', x: (u.x + e.x) / 2, z: (u.z + e.z) / 2 }); if (braced) hurt(B, u, Math.min(e.n, 30) * 7, e); } atk += im * .5; u.chT -= dt * .35; } else u.struck = 0;
  if (e.s.mounted && !e.s.hull) atk *= u.s.anti; const wallB = B.wall && u.side === 0 && Math.abs(u.z - B.wall.z) < 9 && u.climb ? .42 : 1; const men = u.s.sea ? u.n * 9 : Math.min(u.n, 14 + u.files * 1.7), hit = clamp(.34 + (atk - e.s.def * (flank > 1 ? .4 : 1) - e.xp) * .013, .07, .88), dm = Math.max(u.s.dmg * .12, u.s.dmg - e.s.arm * (1 - u.s.ap) * .42); hurt(B, e, men * hit * dm * .125 * dt * flank * (1 - u.tired * .25) * wallB * (e.rout ? 1.8 : 1) * (1 + clamp(hillAt(B, u.x, u.z) - hillAt(B, e.x, e.z), -3, 3) * .05), u); if (flank > 1) e.morale -= dt * (flank > 2 ? 2.4 : 1.1); u.tired = clamp(u.tired + .0055 * dt, 0, 1); if (!e.rout && !e.ord && !e.foes) e.ta = aim(e.x, e.z, u.x, u.z);
}
function shoot(B, u, dt) {
  if (!u.s.range || u.ammo <= 0 || !u.free || u.cool > 0) return; if (u.v > .5 && !(u.s.mounted || u.s.sea)) return; const o = u.ord?.type === 'attack' ? B.units.find(q => q.id === u.ord.id) : null; let best = null, bv = 1e9;
  const high = B.wall && u.side === 1 && Math.abs(u.z - B.wall.z) < 14 ? 1.15 : 1;
  for (const e of B.units) { if (e.side === u.side || !live(e)) continue; const d = Math.hypot(e.x - u.x, e.z - u.z); if (d > u.s.range * high) continue; const A = gap(aim(u.x, u.z, e.x, e.z), u.a), arc = u.s.broad ? Math.abs(A - Math.PI / 2) < .75 : A < (u.s.sea ? 2.6 : .95); if (!arc) continue; if (e.foes && !u.s.sea && (u.s.gun || u.s.burst) && !e.foes.every(f => f === u)) continue; const v = d * (e === o ? .2 : 1) * (e.rout ? 2 : 1); if (v < bv) { bv = v; best = e; } }
  const w = B.wall; if (w && u.side === 0 && u.s.siege > 1.5 && u.s.range && (!w.seg.some(s => s.hp <= 0) || !best)) { const g = minBy(w.seg, s => Math.abs(s.x - u.x) + (s.hp <= 0 ? 999 : s.hp * .03)); if (g.hp > 0 && Math.hypot(g.x - u.x, w.z - u.z) < u.s.range) { u.cool = u.s.reload * (.9 + rnd(B.r) * .2); u.ammo--; g.hp -= u.s.siege * 24 * (u.n / u.max) * (u.s.pieces || 1) * .8; if (g.hp <= 0) B.fx.push({ k: 'breach', x: g.x, z: w.z }); B.shots.push({ x: u.x, z: u.z, tx: g.x + rnd(B.r) * 8 - 4, tz: w.z, t: 0, T: .9, k: 'ball' }); B.fx.push({ k: 'boom', id: u.id }); return; } }
  if (!best) return; const e = best, d = Math.hypot(e.x - u.x, e.z - u.z); u.cool = u.s.reload * (.88 + rnd(B.r) * .24) * (u.tired > .6 ? 1.15 : 1); u.ammo--; let cover = 1 - Math.min(.55, e.s.rdef || 0); if (inWood(B, e)) cover *= .6; if (!e.v) cover *= 1 - (e.s.cover || 0); if (B.wall && e.side === 1 && e.z < B.wall.z && e.z > B.wall.z - 15 && u.z > B.wall.z) cover *= .42; const acc = (.44 - .24 * d / u.s.range) * (1 + u.xp * .06) * cover * (1 + clamp(hillAt(B, u.x, u.z) - hillAt(B, e.x, e.z), -3, 4) * .05), pen = Math.max(.15, 1 - e.s.arm * (1 - u.s.rap) * .07);
  const n = u.s.sea ? u.n : u.s.pieces ? Math.max(1, Math.round(u.s.pieces * u.n / u.max)) : Math.min(u.n, u.files * 3); let D = n * acc * u.s.rdmg * pen * (u.s.sea || u.s.burst ? .8 : u.s.gun ? .54 : .95) * (.8 + rnd(B.r) * .4); if (u.s.sea) D *= 1.25; if (u.s.burst && !u.s.sea) D *= 1.3 * clamp(e.n / 40, .35, 1.2) * u.s.burst; if (e.s.sea && !u.s.gun && !u.s.magic) D *= .8; hurt(B, e, D, u, 1); if (u.s.fear) e.morale -= u.s.fear * .55 * n / (u.s.pieces ? 4 : 40); B.shots.push({ x: u.x, z: u.z, tx: e.x, tz: e.z, w: width(u), a: u.a, n: Math.min(14, n), t: 0, T: u.s.gun && !u.s.pieces ? .22 : clamp(d / 70, .3, 1.5), k: u.s.magic ? 'magic' : u.s.pieces || u.s.sea && u.s.gun ? 'ball' : u.s.gun ? 'gun' : 'arrow' }); if (u.s.gun || u.s.magic) B.fx.push({ k: 'boom', id: u.id, magic: u.s.magic });
}
function siegeWork(B, u, dt) { const w = B.wall; if (!w || u.side !== 0 || u.rout || u.foes || !u.hack) { u.hack = 0; return; } const s = minBy(w.seg, q => Math.abs(q.x - u.x)); if (s.hp > 0) { s.hp -= (3 + u.s.siege * 30) * (u.n / u.max) * (s.gate ? 1.3 : .35) * (u.s.siege ? 1 : .5) * dt * .5; if (s.hp <= 0) B.fx.push({ k: 'breach', x: s.x, z: w.z }); } u.hack = 0; }
function nerve(B, u, dt, U) {
  const frac = u.n / u.n0; if (u.rout) { u.rout += dt; if (u.rout > 12 && !u.broken && frac > .35 && !u.foes) { u.morale += dt * 3; if (u.morale > u.top * .45) { u.rout = 0; u.broken = 1; u.state = 'ready'; u.ord = null; u.ta = u.side ? Math.PI : 0; } } return; }
  let rest = u.top * (.45 + .55 * frac); const near = U.filter(q => q !== u && Math.hypot(q.x - u.x, q.z - u.z) < 45); for (const q of near) { if (q.side === u.side && q.rout) u.morale -= dt * .9; } const mates = near.filter(q => q.side === u.side && !q.rout).length, foes = near.filter(q => q.side !== u.side && !q.rout).length; if (foes > mates + 1) rest -= 7 * (foes - mates - 1); const S = B.sides, my = S[u.side], th = S[1 - u.side]; if (my.lost / my.start > .45) rest -= 14 * (my.lost / my.start - .45) * 4; if (u.tired > .7) rest -= 5; rest = Math.min(rest, u.top);
  u.morale += (rest - u.morale) * dt * (u.foes ? .02 : .07); if (u.s.morale > 90) u.morale = Math.max(u.morale, 30); if (u.morale <= 8 || (frac < .14 && u.s.morale < 90 && u.n0 > 8)) { u.rout = .1; u.ord = null; u.chT = 0; B.fx.push({ k: 'rout', id: u.id }); }
}
function finish(B, win) { B.over = { win, t: B.t, left: B.units.map(u => ({ id: u.id, side: u.side, n: u.n, n0: u.n0, kills: u.kills || 0, rout: !!u.rout })) }; }
export function withdraw(B, side) { for (const u of B.units) if (u.side === side && live(u)) { u.rout = .1; u.broken = 1; } B.gave = side; }

// How a side without a player thinks.
function tactics(B, side) {
  const M = B.units.filter(u => u.side === side && fights(u)), E = B.units.filter(u => u.side !== side && fights(u)); if (!M.length || !E.length) return; const dir = side ? Math.PI : 0, f = side ? 1 : -1;
  const shotM = sum(M, u => u.s.range > 30 ? u.s.rdmg * u.n * (u.s.range / 60) * (u.ammo > 0 ? 1 : 0) * (u.s.pieces ? .5 : 1) / u.s.reload : 0), shotE = sum(E, u => u.s.range > 30 ? u.s.rdmg * u.n * (u.s.range / 60) * (u.ammo > 0 ? 1 : 0) * (u.s.pieces ? .5 : 1) / u.s.reload : 0);
  const wait = side === 1 && (B.wall || shotM >= shotE * .9) && B.t < (B.wall ? 700 : 170); const cz = sum(E, u => u.z) / E.length, near = Math.min(...M.map(a => Math.min(...E.map(b => Math.hypot(a.x - b.x, a.z - b.z)))));
  for (const u of M) {
    if (u.foes) { if (u.s.mounted && u.melee && u.s.charge > 15 && !u.s.hull && B.t % 9 < 1.2 && u.n / u.n0 > .4 && u.foes.length && !u.chT && u.foes[0].s.anti > 1.4) u.ord = { type: 'move', x: u.x, z: clamp(u.z - f * 45, -90, 90), a: dir, run: 1 }; continue; } const foe = (score) => maxBy(E, e => score(e, Math.hypot(e.x - u.x, e.z - u.z)));
    if (u.s.sea) { const e = foe((e, d) => -d - e.n * 3); u.ord = u.s.range > 30 && u.ammo > 0 ? { type: 'attack', id: e.id } : { type: 'attack', id: e.id, charge: 1, run: 1 }; continue; }
    if (u.s.pieces || (u.s.range > 30 && u.ammo > 0 && u.s.atk < 16)) { const e = foe((e, d) => -d + (e.s.mounted ? -10 : 0) + (e.foes ? -40 : 0)), d = Math.hypot(e.x - u.x, e.z - u.z); if (wait && B.wall) { if (Math.abs(u.ta - dir) > .1) u.ta = dir; continue; } if (d < 14 && !u.s.pieces) { u.ord = { type: 'attack', id: e.id, charge: 1 }; continue; } if (wait && d > u.s.range) { u.ord = null; continue; } if (B.wall && side === 0 && u.s.siege > 1.5 && B.wall.seg.every(s => s.hp > 0)) { const s = minBy(B.wall.seg, q => Math.abs(q.x - u.x)); if (Math.hypot(s.x - u.x, B.wall.z - u.z) > u.s.range * .9) u.ord = { type: 'move', x: s.x, z: B.wall.z + u.s.range * .85, a: dir }; else { u.ord = null; u.ta = aim(u.x, u.z, s.x, B.wall.z); } continue; } if (u.ord?.type !== 'attack' || !E.some(q => q.id === u.ord.id) || d < u.s.range * .5) u.ord = { type: 'attack', id: e.id }; continue; }
    if (u.s.mounted && !u.s.hull) { if (B.wall) { const open = breachX(B, u.x); if (!open && side === 0 || side === 1 && near > 14) { u.ord = null; continue; } } const e = foe((e, d) => -d * .5 + (e.s.range > 30 && e.s.atk < 14 ? 45 : 0) + (e.s.pieces ? 60 : 0) + (e.foes ? 30 : 0) - (e.s.anti > 1.4 && !e.foes ? 55 : 0) - (e.s.mounted ? 0 : 5)); if (wait && Math.hypot(e.x - u.x, e.z - u.z) > 65) continue; if (B.t < 14 && near > 70) continue; const d = Math.hypot(e.x - u.x, e.z - u.z), gz = gap(aim(e.x, e.z, u.x, u.z), e.a); if (!e.foes && e.s.anti > 1.2 && gz < 1 && d > 30 && Math.abs(u.x) < FW / 2 - 12) { u.ord = { type: 'move', x: clamp(e.x + Math.sign(u.x - e.x || 1) * 55, -FW / 2, FW / 2), z: e.z + f * 12, a: null, run: d < 70 }; continue; } u.ord = { type: 'attack', id: e.id, charge: 1, run: d < 60 }; continue; }
    const e = foe((e, d) => -d + (e.s.mounted && u.s.anti > 1.3 ? 12 : 0) - Math.abs(e.x - u.x) * .6 - (M.filter(q => q !== u && q.ord?.id === e.id).length) * 14), d = Math.hypot(e.x - u.x, e.z - u.z); const inside = B.wall && side === 1; if (inside ? !(e.z < B.wall.z + 3 && d < 75) : (wait && d > 32)) { if (!inside && Math.abs(gap(u.a, aim(u.x, u.z, e.x, e.z))) > .7 && d < 80) u.ta = aim(u.x, u.z, e.x, e.z); continue; } const shooters = u.s.range > 30 && u.ammo > 4 && d > 24 && shotM > shotE * .6; u.ord = { type: 'attack', id: e.id, charge: !shooters, run: d < 38 && !shooters };
  }
}
export function quickBattle(spec) { spec.sides[0].ai = spec.sides[1].ai = true; const B = createBattle(spec); B.ready = true; for (let i = 0; i < 4200 && !B.over; i++) { stepBattle(B, .25); B.fx.length = 0; } if (!B.over) finish(B, 1); return B; }

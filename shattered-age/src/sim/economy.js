// Settlements: what they make and eat, how they grow, how goods and goodwill soak through the network, and how kingdoms trade.
import { clamp, dist, dist2, sum, maxBy, rnd, chance, pick } from './util.js';
import { TIERS, BUILDINGS, LEVEL_COST } from '../data/settlements.js';
import { FLOWS, STRATEGIC, GOODS, DEPOSITS, WONDERS, LANDMARKS } from '../data/world.js';
import { TECHS, TECH_LIST } from '../data/techs.js';
import { GOVS } from '../data/people.js';
import { ECON, settsOf, mod, cellOf, capital, rel, atWar, hostile, tell, year, pace, findPath, seaPath, cellXZ, sameLand, recomputeMods, armiesOf } from './core.js';
import { unitCost, upkeepOf } from './units.js';

export const TAXES = [{ name: 'Light', coin: .7, unrest: -5 }, { name: 'Fair', coin: 1, unrest: 0 }, { name: 'Heavy', coin: 1.35, unrest: 9 }];
const LUX = ['salt', 'spice'];
const lv = (t, b) => t.b[b] || 0;
export const bsum = (t, key) => { let v = 0; for (const b in t.b) v += (BUILDINGS[b].does[key] || 0) * t.b[b]; return v; };
export const isKnown = (g, K, d) => !!(g.s.known[K.id] || {})[d.id];

// What one settlement does in one unit of time. The settlement panel shows these same numbers.
export function yields(g, t) {
  const K = g.s.ks[t.k], m = K.mods, L = g.rt.land[t.id] || { cells: 1, fert: 1, wood: 1, deps: [] }, W = g.W, cold = clamp(.45 - W.temp[cellOf(g, t.x, t.z)], 0, .45) * 2 * Math.max(.1, 1 - (m.cold || 0));
  const work = t.pop / (t.pop + L.cells * .1), calm = 1 - clamp(t.disorder, 0, 100) / 100 * .6, siege = t.siege ? .25 : 1, out = calm * siege;
  const y = {};
  y.food = (L.fert * .235 * work * (1 + bsum(t, 'food') + (m.food || 0)) + bsum(t, 'foodFlat') * mod(K, 'food')) * out; y.eat = t.pop * (.33 + .17 * clamp((year(g) + 1000) / 2900, 0, 1)) * Math.max(.1, mod(K, 'eat'));
  y.fuel = ((L.wood * .24 * work + .35) * (1 + bsum(t, 'fuel') + (m.fuel || 0)) + bsum(t, 'fuelFlat')) * out; y.burn = (t.pop * .07 * (1 + cold) + lv(t, 'smithy') * .35 + (lv(t, 'masons') > 3 ? 1.5 : 0)) * (1 - Math.min(.5, m.fuelUse || 0));
  y.equip = (lv(t, 'smithy') ? bsum(t, 'equip') * (.35 + t.pop * .045) : .05) * mod(K, 'equip') * (t.stock.fuel > 1 ? 1 : .35) * out;
  y.coin = t.pop * .034 * (1 + bsum(t, 'coin') + (m.coin || 0)) * TAXES[K.tax].coin * out + (t.id === K.capital ? .95 : 0); y.keep = sum(Object.values(t.b), l => l ** 1.7) * .035;
  y.research = (.12 + t.pop * .016 * (1 + bsum(t, 'research')) + bsum(t, 'researchFlat')) * mod(K, 'research') * out;
  y.work = (.55 + t.pop * .042) * (1 + bsum(t, 'build') + (m.build || 0)) * out;
  y.culture = (.02 + t.pop * .0015 + bsum(t, 'culture') * .09) * mod(K, 'culture') * out; y.magic = lv(t, 'shrine') * (1 + (m.magic || 0));
  y.cap = TIERS[t.tier].cap; y.store = (22 + t.pop * 3) * (1 + bsum(t, 'store') + (m.store || 0));
  y.goods = {}; if (lv(t, 'mine')) for (const i of L.deps) { const d = W.deposits[i]; if (isKnown(g, K, d)) y.goods[d.res] = (y.goods[d.res] || 0) + .045 * d.rich * (1 + .5 * (lv(t, 'mine') - 1)) * mod(K, 'mine') * out; }
  // pull: how much people want to live here
  const fill = clamp(t.stock.food / y.store, 0, 1), famine = t.stock.food <= 0 && y.food < y.eat;
  y.pull = [['People are born', .42], ['Food in store', fill * .5], ['Healers and stores', bsum(t, 'growth') + (m.growth || 0)], ['Goodwill', (t.coh - 50) / 160], ['Disorder', -t.disorder / 90], ['Crowding', -t.tier * .11]]; const big = K.topTier || 0; if (big > t.tier) y.pull.push(['Larger places draw them away', -.13 * (big - t.tier)]); if (famine) y.pull.push(['Hunger', -1.4]); if (t.stock.fuel <= 0) y.pull.push(['Cold hearths', -.35]); if (t.siege) y.pull.push(['Siege', -.8]); if ((t.b.palace || 0)) y.pull.push(['The capital', .2]);
  y.pullT = sum(y.pull, p => p[1]); y.famine = famine;
  y.grow = y.pullT > 0 ? t.pop * .0062 * y.pullT * (1 - t.pop / y.cap) / (1 + t.pop / 22) : t.pop * .004 * y.pullT;
  return y;
}
// How much bad temper a settlement will put up with.
export function tolerance(g, t) {
  const K = g.s.ks[t.k], c = capital(g, K), far = c ? Math.max(0, dist(t, c) - 12 - (K.mods.reach || 0) - bsum(c, 'reach')) : 20;
  const a = [['People’s patience', 34 - t.tier * 2], ['Buildings', bsum(t, 'tolerance')], ['Character and laws', K.mods.tolerance || 0], ['Cohesion here', (t.coh - 50) * .35]]; if (far > 0) a.push(['Distance from the capital', -Math.min(26, far * .38)]); if (t.foreign > 0) a.push(['Conquered', -t.foreign * .22]); if (!t.joined && t.id !== K.capital) a.push(['Cut off', -7]); if (t.garrisoned) a.push(['Soldiers in the street', 6]);
  return { total: sum(a, x => x[1]), parts: a };
}
export function unrestParts(g, K) {
  const S = settsOf(g, K.id), n = S.length, a = [['Ordinary grumbling', 10]]; if (n > 1) a.push(['Number of settlements', 2.3 * Math.pow(n - 1, .88)]); const coh = n ? sum(S, t => t.coh * t.pop) / Math.max(1, sum(S, t => t.pop)) : 50; a.push(['Cohesion', -(coh - 50) * .5]); a.push(['New ideas', 16 * clamp((year(g) + 600) / 2500, 0, 1)]);
  if (TAXES[K.tax].unrest) a.push(['Taxes', TAXES[K.tax].unrest]); if (K.weary > .5) a.push(['War weariness', K.weary]); if (K.coin < 0) a.push(['Empty treasury', 12]); const h = S.filter(t => t.stock.food <= 0).length; if (h) a.push(['Hungry settlements', Math.min(20, h * 4)]); if (K.stab) a.push(['Change of government', K.stab]);
  return { total: clamp(sum(a, x => x[1]), 0, 100), parts: a };
}

export function economy(g) {
  const { s, rt } = g, dt = ECON; rt.flows = {};
  cutLinks(g);
  for (const K of s.ks) {
    if (!K.alive) continue; const S = settsOf(g, K.id); K.topTier = S.reduce((a, t) => Math.max(a, t.tier), 0); let inc = 0, keep = 0, rp = 0, culture = 0, magic = 0; const made = {};
    if ((s.t / ECON | 0) % 8 === K.id % 8) recomputeMods(g, K);
    for (const t of S) {
      const y = rt.flows[t.id] = yields(g, t), st = t.stock;
      st.food = clamp(st.food + (y.food - y.eat) * dt, 0, y.store); st.fuel = clamp(st.fuel + (y.fuel - y.burn) * dt, 0, y.store); st.equip = clamp(st.equip + y.equip * dt, 0, y.store * 1.3);
      t.pop = clamp(t.pop + y.grow * dt, 1, y.cap); inc += y.coin; keep += y.keep; rp += y.research; culture += y.culture; magic += y.magic; for (const k in y.goods) made[k] = (made[k] || 0) + y.goods[k];
      build(g, K, t, y.work * dt); train(g, K, t, dt);
      if (t.foreign > 0) t.foreign = Math.max(0, t.foreign - .035 * dt); if (t.tired > 0) t.tired -= dt;
    }
    for (const k in made) K.goods[k] += made[k] * dt;
    // comforts
    let cheer = 0; for (const k of LUX) { const need = .004 * S.length * dt; if (K.goods[k] > need) { K.goods[k] -= need; cheer += 3; } } K.cheer = cheer;
    // the army eats and is paid
    let pay = 0, rations = 0; for (const id in s.armies) { const a = s.armies[id]; if (a.k !== K.id) continue; for (const u of a.units) { const c = upkeepOf(g, K, u); pay += c.coin; rations += c.food; } } pay *= mod(K, 'upkeep'); takeFlow(g, K, 'food', rations * dt * .6, true);
    const wages = sum(Object.values(K.adv), p => p ? .05 * p.skill : 0) * Math.min(1, S.length / 4);
    let tribute = 0; if (K.overlord >= 0) { tribute = inc * .15; s.ks[K.overlord].coin += tribute * dt; } for (const o of s.ks) { const R = o !== K && rel(g, K.id, o.id); if (R && R.treaty.tribute) { const v = R.treaty.tribute.v; if (s.t - (R.treaty.tribute.t ||= s.t) > 700) { delete R.treaty.tribute; continue; } if (R.treaty.tribute.from === K.id) tribute += Math.min(v, inc * .2); else if (o.alive) inc += v; } if (R && o.alive && K.secret?.[o.id]) tribute += .4; }
    K.coin += (inc - keep - pay - wages - tribute) * dt; K.flow = { inc, keep, pay, wages, tribute, rp, culture, magic, made, rations, trade: K.flow?.trade || 0 }; K.magicP = magic;
    if (K.coin < -60) K.coin = -60; if (K.coin > 3000) { const leak = (K.coin - 3000) * .003; K.coin -= leak * dt; K.flow.leak = leak; }
    research(g, K, rp * dt); spreadCulture(g, K, culture * dt);
    // cohesion and unrest
    const c = capital(g, K); for (const t of S) { const far = c ? Math.max(0, dist(t, c) - 14 - (K.mods.reach || 0)) : 25; const target = clamp(46 + bsum(t, 'cohesion') + (K.mods.cohesion || 0) + cheer - Math.min(18, far * .25) - (rt.flows[t.id].famine ? 18 : 0) - t.foreign * .25 - (t.joined || t.id === K.capital ? 0 : 6), 0, 100); t.coh += (target - t.coh) * .012 * dt; }
    K.weary = Math.max(0, K.weary - .012 * dt); if (K.stab > 0) K.stab = Math.max(0, K.stab - .03 * dt);
    K.unrest += (unrestParts(g, K).total - K.unrest) * .02 * dt;
    for (const t of S) { const tol = tolerance(g, t).total, over = K.unrest - tol; t.tol = tol; if (over > 0) t.disorder = Math.min(100, t.disorder + Math.min(1.2, .05 + over * .02) * dt * .32); else t.disorder = Math.max(0, t.disorder - (.12 + Math.min(.5, -over * .015)) * dt); if (t.disorder >= 100) g.hooks.revolt(g, K, t); else if (t.disorder > 45 && !t.warned) { t.warned = 1; tell(g, K.id, `${t.name} is close to revolt`, { kind: 'bad', x: t.x, z: t.z }); } else if (t.disorder < 20) t.warned = 0; }
  }
  osmosis(g, dt);
}

// Food, fuel, equipment and cohesion soak along roads and sea lanes from where there is plenty to where there is little.
function osmosis(g, dt) {
  const { s, rt } = g;
  for (const L of rt.links) {
    const a = s.setts[L.a], b = s.setts[L.b]; L.f = {}; if (!a || !b || L.cut || a.siege || b.siege) continue; const Y = rt.flows[a.id], Z = rt.flows[b.id]; if (!Y || !Z) continue;
    const K = s.ks[L.k], c = (1 + (K.mods.conduct || 0) + (bsum(a, 'conduct') + bsum(b, 'conduct')) * .5) / (1 + L.len * (L.sea ? .035 : .07)); L.c = c;
    for (const k of FLOWS) { const fa = a.stock[k] / Y.store, fb = b.stock[k] / Z.store; let v = (fa - fb) * Math.min(Y.store, Z.store) * clamp(c * .022 * dt, 0, .3); a.stock[k] -= v; b.stock[k] += v; L.f[k] = v / dt; }
    const v = (a.coh - b.coh) * clamp(c * .01 * dt, 0, .25); a.coh -= v; b.coh += v; L.f.coh = v / dt;
  }
}
// An enemy standing on the road stops everything on it.
function cutLinks(g) {
  const A = Object.values(g.s.armies); for (const L of g.rt.links) { L.cut = 0; for (const a of A) { if (a.sea !== L.sea || !hostile(g, a.k, L.k)) continue; for (let i = 0; i < L.path.length; i += 2) if (dist2(L.path[i][0], L.path[i][1], a.x, a.z) < 2.2) { L.cut = a.k + 1; break; } if (L.cut) break; } }
}
export const flowTotal = (g, K, k) => sum(settsOf(g, K.id), t => t.stock[k]);
// Take goods from the stores, nearest first. Returns how much was found.
export function takeFlow(g, K, k, n, soft, near) { const S = settsOf(g, K.id).slice(); if (!soft && flowTotal(g, K, k) < n) return 0; if (near) S.sort((a, b) => dist(a, near) - dist(b, near)); else S.sort((a, b) => b.stock[k] - a.stock[k]); let left = n; for (const t of S) { const v = Math.min(left, t.stock[k]); t.stock[k] -= v; left -= v; if (left <= 0) break; } return n - left; }

// ---------- building
export const slotsUsed = t => Object.keys(t.b).length + t.q.filter(q => q.k === 'b' && !t.b[q.id]).length - (t.b.palace ? 1 : 0);
export const slotsOf = t => TIERS[t.tier].slots;
export function buildCost(g, t, item) {
  const K = g.s.ks[t.k]; if (item.k === 'tier') { const T = TIERS[t.tier + 1]; return { work: T.work, coin: T.coin, fuel: T.fuel, goods: {} }; } if (item.k === 'w') { const w = WONDERS[item.id]; const f = 1 - Math.min(.5, K.mods.wonder || 0); return { work: w.cost.work * f, coin: w.cost.coin * f, goods: w.needs }; }
  const c = LEVEL_COST[t.b[item.id] || 0]; return { work: c.work, coin: c.coin, goods: {} };
}
export function buildBlock(g, t, item) {
  const K = g.s.ks[t.k]; if (t.siege) return 'Under siege'; if (t.q.some(q => q.k === item.k && q.id === item.id)) return 'Already being built'; if (t.q.length >= 4) return 'The builders are busy'; const need = x => x && !K.techs[x] ? 'Needs ' + TECHS[x].name : null;
  if (item.k === 'tier') { const T = TIERS[t.tier + 1]; if (!T) return 'As large as it can be'; const n = need(T.tech); if (n) return n; if (t.pop < TIERS[t.tier].cap * .85) return `Needs ${Math.ceil(TIERS[t.tier].cap * .85)} people`; }
  else if (item.k === 'w') { const w = WONDERS[item.id]; const n = need(w.tech); if (n) return n; if (g.s.wonders[item.id]) return 'It already stands in ' + (g.s.setts[g.s.wonders[item.id]]?.name || 'another land'); if (t.wonder) return 'One great work to a settlement'; if (t.tier < 2) return 'Needs a town'; if (w.coast && t.coast < 0) return 'Needs the sea'; }
  else { const b = BUILDINGS[item.id], l = t.b[item.id] || 0; if (l >= 5) return 'Finished'; const n = need(b.techs[l]); if (n) return n; if (b.coast && t.coast < 0) return 'Needs the sea'; if (b.capital && K.capital !== t.id) return 'Only in the capital'; if (b.deposit && !g.rt.land[t.id].deps.some(i => isKnown(g, K, g.W.deposits[i]))) return 'No known deposit on this land'; if (!l && !b.capital && slotsUsed(t) >= slotsOf(t)) return 'No room. Expand the settlement'; if (l > t.tier + 1) return `Needs a ${TIERS[Math.min(7, l - 1)].name.toLowerCase()}`; }
  const c = buildCost(g, t, item); if (K.coin < c.coin) return `Needs ${Math.ceil(c.coin)} coin`; if (c.fuel && flowTotal(g, K, 'fuel') < c.fuel) return `Needs ${c.fuel} fuel`; for (const k in c.goods) if (K.goods[k] < c.goods[k]) return `Needs ${c.goods[k]} ${GOODS[k].name.toLowerCase()}`; return null;
}
export function startBuild(g, t, item) {
  const why = buildBlock(g, t, item); if (why) return why; const K = g.s.ks[t.k], c = buildCost(g, t, item); K.coin -= c.coin; if (c.fuel) takeFlow(g, K, 'fuel', c.fuel, true, t); for (const k in c.goods) K.goods[k] -= c.goods[k]; t.q.push({ k: item.k, id: item.id, need: c.work, done: 0, coin: c.coin }); return null;
}
function build(g, K, t, w) {
  while (w > 0 && t.q.length) { const q = t.q[0], v = Math.min(w, q.need - q.done); q.done += v; w -= v; if (q.done < q.need - 1e-6) break; t.q.shift();
    if (q.k === 'tier') { t.tier++; g.rt.dirty = true; tell(g, K.id, `${t.name} is now a ${TIERS[t.tier].name.toLowerCase()}`, { kind: 'good', x: t.x, z: t.z }); }
    else if (q.k === 'w') { if (g.s.wonders[q.id]) { K.coin += q.coin; tell(g, K.id, `Somebody else has finished ${WONDERS[q.id].name}. Your masons are paid off`, { kind: 'bad' }); } else { g.s.wonders[q.id] = t.id; t.wonder = q.id; K.score.wonder = (K.score.wonder || 0) + 1; for (const o of g.s.ks) if (o.human && (o === K || rel(g, K.id, o.id).met)) tell(g, o.id, `${WONDERS[q.id].name} stands complete in ${t.name}`, { kind: o === K ? 'great' : 'info', x: t.x, z: t.z }); recomputeMods(g, K); } }
    else { t.b[q.id] = (t.b[q.id] || 0) + 1; if (q.id === 'harbour') g.rt.dirty = true; tell(g, K.id, `${BUILDINGS[q.id].levels[t.b[q.id] - 1]} finished in ${t.name}`, { kind: 'minor', x: t.x, z: t.z }); } g.rt.looks = (g.rt.looks || 0) + 1; }
}

// ---------- training
export const trainSpeed = (g, K, t) => (1 + bsum(t, 'train') * .45) * mod(K, 'train');
function train(g, K, t, dt) { if (!t.train.length || t.siege) return; let w = dt * trainSpeed(g, K, t); while (w > 0 && t.train.length) { const q = t.train[0], v = Math.min(w, q.need - q.done); q.done += v; w -= v; if (q.done < q.need - 1e-6) break; t.train.shift(); g.hooks.muster(g, K, t, q); } }

// ---------- research
export function techCost(g, K, id) { const T = TECHS[id], i = (T.year + 1000) / 2900; let c = (16 + 62 * i + 1900 * i * i + 27000 * i ** 8) * pace(g); const y = year(g), early = T.year - y; if (early > 0) c *= 1 + Math.min(4, early / 260); else c *= Math.max(.45, 1 + early / 900); let n = 0; for (const o of g.s.ks) if (o.alive && o !== K && o.techs[id] && rel(g, K.id, o.id).met) n++; c *= 1 - Math.min(.4, n * .08); return c; }
export const canLearn = (K, id) => !K.techs[id] && TECHS[id].req.every(r => K.techs[r]);
export const open = K => TECH_LIST.filter(t => canLearn(K, t.id));
function research(g, K, n) {
  if (!K.tech) { while (K.queue.length && !canLearn(K, K.queue[0])) K.queue.shift(); if (K.queue.length) K.tech = K.queue.shift(); else if (K.autoR) K.tech = g.hooks.chooseTech(g, K); } if (!K.tech) { K.rp = Math.min((K.rp || 0) + n * .5, 400 * pace(g)); return; } K.rp += n; const c = techCost(g, K, K.tech); if (K.rp >= c) { K.rp -= c; learn(g, K, K.tech); K.tech = null; }
}
export function learn(g, K, id) { if (K.techs[id]) return; K.techs[id] = Math.round(g.s.t); if (TECHS[id].give.roads) g.rt.dirty = true; recomputeMods(g, K); g.hooks.learned(g, K, id); tell(g, K.id, `${TECHS[id].name}. ${TECHS[id].about}`, { kind: 'tech', id }); g.rt.looks = (g.rt.looks || 0) + 1; }
// Any step can be picked. The steps that lead to it are queued first.
export function aimAt(K, id) { const q = []; const go = t => { if (K.techs[t] || q.includes(t)) return; for (const r of TECHS[t].req) go(r); q.push(t); }; go(id); K.queue = q; if (K.tech !== q[0]) K.tech = null; if (!K.tech && q.length) K.tech = K.queue.shift(); else K.queue = K.queue.filter(t => t !== K.tech); }

// ---------- culture, which carries spies
function spreadCulture(g, K, n) {
  const c = capital(g, K); if (!c) return; const scry = (K.mods.scry || 0) ? (K.magicP || 0) * .02 * K.mods.scry : 0; const T = g.s.ks.filter(o => o.alive && o !== K && rel(g, K.id, o.id).met); if (!T.length) return; const w = T.map(o => { const d = capital(g, o); return (d ? 1 / (1 + dist(c, d) / 40) : .1) * (K.focus === o.id ? 3 : 1); }), tw = sum(w);
  T.forEach((o, i) => { const v = K.cult[o.id] || 0, guard = 1 + sum(settsOf(g, o.id), t => t.b.embassy || 0) * .04; K.cult[o.id] = clamp(v + (n * .55 + scry * ECON * .2) * w[i] / tw / guard * (1 - v / 110) - v * .0006 * ECON, 0, 100); });
}

// ---------- trade between kingdoms
export const maxRoutes = (g, K) => Math.min(14, 2 + Math.floor(sum(settsOf(g, K.id), t => bsum(t, 'trade')) * .8));
export function findRoutes(g) {
  const { s, rt } = g, old = new Map(s.routes.map(r => [r.a + '-' + r.b, r])), cand = []; const live = s.ks.filter(K => K.alive && (K.civ.talk ?? 1) && settsOf(g, K.id).length);
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const A = live[i], C = live[j], R = rel(g, A.id, C.id); if (!R.met || atWar(g, A.id, C.id) || R.treaty.embargo) continue; let best = null, bd = 1e9, sea = 0;
    for (const a of settsOf(g, A.id)) for (const b of settsOf(g, C.id)) { const d = dist(a, b); if (d < 48 && d < bd && sameLand(g, a, b)) { bd = d; best = [a, b]; sea = 0; } if (a.b.harbour && b.b.harbour && g.W.region[a.coast] === g.W.region[b.coast] && d * .55 < bd && d < 60 + 12 * (a.b.harbour + b.b.harbour)) { bd = d * .55; best = [a, b]; sea = 1; } }
    if (!best) continue; const v = Math.sqrt(sum(settsOf(g, A.id), t => t.pop) * sum(settsOf(g, C.id), t => t.pop)) ** .7 / (18 + bd) * (R.treaty.trade ? 1.7 : 1); cand.push({ a: A.id, b: C.id, sa: best[0].id, sb: best[1].id, sea, base: v });
  }
  cand.sort((a, b) => b.base - a.base); const n = {}, out = []; for (const c of cand) { if ((n[c.a] || 0) >= maxRoutes(g, s.ks[c.a]) || (n[c.b] || 0) >= maxRoutes(g, s.ks[c.b])) continue; n[c.a] = (n[c.a] || 0) + 1; n[c.b] = (n[c.b] || 0) + 1; const o = old.get(c.a + '-' + c.b); out.push({ ...c, vol: o ? o.vol : 0, cut: 0 }); } s.routes = out;
}
export function routePath(g, r) { const key = r.sa + (r.sea ? '~' : '>') + r.sb; let p = g.rt.paths.get(key); if (p === undefined) { const a = g.s.setts[r.sa], b = g.s.setts[r.sb]; p = a && b ? (r.sea ? seaPath(g, cellXZ(g, a.coast), cellXZ(g, b.coast)) : findPath(g, a, b)) : null; g.rt.paths.set(key, p); } return p; }
const STOCKUP = { food: 60, fuel: 50, equip: 60 };
export function stockOf(g, K, k) { return GOODS[k].flow ? flowTotal(g, K, k) : K.goods[k]; }
export function wants(g, K, k) { // what a kingdom would sell (above nought) or buy (below nought) if left to itself
  const p = K.policy[k] || 'auto', n = settsOf(g, K.id).length, have = stockOf(g, K, k); if (p === 'off') return 0; const want = GOODS[k].flow ? STOCKUP[k] * (1 + n * .5) : 30 + n * 2, seen = GOODS[k].flow || !DEPOSITS[k].see || K.techs[DEPOSITS[k].see]; if (p === 'sell') return have * .5; if (p === 'buy') return K.coin > 10 ? -want : 0; if (!seen) return have; if (have > want * 1.3) return have - want * 1.2; if (have < want * .5 && K.coin > 60) return -(want * .6 - have); return 0;
}
export function trade(g, dt) {
  const { s } = g, D = {}, S = {}; for (const K of s.ks) if (K.flow) K.flow.trade = 0; const W = {}; for (const K of s.ks) if (K.alive) { W[K.id] = {}; for (const k in GOODS) W[K.id][k] = wants(g, K, k); }
  const A = Object.values(s.armies);
  for (const r of s.routes) {
    const a = s.ks[r.a], b = s.ks[r.b]; if (!a.alive || !b.alive || !s.setts[r.sa] || !s.setts[r.sb] || atWar(g, r.a, r.b)) { r.vol = 0; continue; } const p = routePath(g, r); const was = r.cut; r.cut = -1;
    if (s.setts[r.sa].siege || s.setts[r.sb].siege) r.cut = (s.setts[r.sa].siege || s.setts[r.sb].siege).k; else if (p) for (const x of A) { if (!!x.sea !== !!r.sea || !(hostile(g, x.k, r.a) || hostile(g, x.k, r.b)) || x.k === r.a || x.k === r.b) continue; for (let i = 0; i < p.length; i += 2) if (dist2(p[i][0], p[i][1], x.x, x.z) < (r.sea ? 4 : 2.5)) { r.cut = x.k; break; } if (r.cut >= 0) break; }
    if (r.cut >= 0 && !(was >= 0)) for (const o of [a, b]) tell(g, o.id, `Trade with ${o === a ? b.civ.name : a.civ.name} is blockaded`, { kind: 'bad', x: s.setts[r.sa].x, z: s.setts[r.sa].z });
    r.vol += ((r.cut >= 0 ? 0 : r.base) - r.vol) * .1; const gain = r.vol * .42; for (const o of [a, b]) { const v = gain * mod(o, 'trade'); o.coin += v * dt; if (o.flow) o.flow.trade += v; }
    if (r.cut >= 0) continue; const capn = (1.2 + r.vol * .9) * dt;
    for (const k in GOODS) for (const [x, y] of [[a, b], [b, a]]) { const sell = W[x.id][k], buy = -W[y.id][k]; if (sell <= 0 || buy <= 0) continue; const n = Math.min(sell, buy, capn, Math.max(0, y.coin - 20) / s.market[k].p); if (n <= .01) continue; W[x.id][k] -= n; W[y.id][k] += n; const c = n * s.market[k].p; x.coin += c * .97; y.coin -= c; if (GOODS[k].flow) { takeFlow(g, x, k, n, true); const T = settsOf(g, y.id), t = s.setts[y === a ? r.sa : r.sb] || T[0]; t.stock[k] += n; } else { x.goods[k] -= n; y.goods[k] += n; } (x.sold ||= {})[k] = n / dt; (y.sold ||= {})[k] = -n / dt; }
  }
  for (const id in W) for (const k in GOODS) { if (W[id][k] > 0) S[k] = (S[k] || 0) + W[id][k]; else D[k] = (D[k] || 0) - W[id][k]; }
  for (const k in GOODS) { const m = s.market[k], x = ((D[k] || 0) - (S[k] || 0)) / ((D[k] || 0) + (S[k] || 0) + 30); m.p = clamp(m.p * (1 + x * .035) + (GOODS[k].price - m.p) * .012, GOODS[k].price * .35, GOODS[k].price * 4); m.d = x; }
}

// ---------- deposits
export function prospect(g, K, R = 16, max = 3) {
  const seen = (g.s.known[K.id] ||= {}), found = []; const S = settsOf(g, K.id); const list = g.W.deposits.filter(d => !seen[d.id] && (!DEPOSITS[d.res].see || K.techs[DEPOSITS[d.res].see])).map(d => [d, Math.min(...S.map(t => dist2(t.x, t.z, d.x, d.z)))]).filter(x => x[1] < R).sort((a, b) => a[1] - b[1]); for (const [d] of list.slice(0, max)) { seen[d.id] = 1; found.push(d); } return found;
}
export function noticeDeposits(g, K) { const seen = (g.s.known[K.id] ||= {}); for (const t of settsOf(g, K.id)) for (const i of g.rt.land[t.id].deps) { const d = g.W.deposits[i]; if (!seen[i] && !DEPOSITS[d.res].see && dist(t, d) < 4.6) { seen[i] = 1; tell(g, K.id, `${GOODS[d.res].name} found near ${t.name}`, { kind: 'good', x: d.x, z: d.z }); } } }

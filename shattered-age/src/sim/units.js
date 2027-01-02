// Regiments: putting them together from parts, and what they cost and are worth.
import { LAND, SEA, SLOTS } from '../data/parts.js';
import { clamp, maxBy, sum } from './util.js';

export const setOf = sea => sea ? SEA : LAND;
export const partOpen = (K, p) => !p.tech || !!K.techs[p.tech];
export function partFits(d, slot, id) { const S = setOf(d.sea), p = S[slot][id]; if (!p) return false; if (d.sea) return !(id === 'canoe' && 0); if (slot === 'weapon') return p.on.split(',').includes(d.body); if (slot === 'extra' && p.on) return p.on.split(',').includes(d.body); if (slot === 'armour') return !(['golem', 'landship'].includes(d.body) && id !== 'none') && !(d.body === 'crew' && ['plate', 'mail', 'scale'].includes(id)); return true; }
export const fits = d => SLOTS[d.sea ? 'sea' : 'land'].every(s => partFits(d, s, d[s]));

// The finished numbers for a design in the hands of one people.
const memo = new WeakMap(), keys = new WeakMap();
export function stats(K, d) {
  let key = keys.get(d); if (!key) keys.set(d, key = [d.sea ? 1 : 0, ...SLOTS[d.sea ? 'sea' : 'land'].map(s => d[s])].join()); let M = memo.get(K.mods); if (!M) memo.set(K.mods, M = {}); if (M[key]) return M[key];
  const m = K.mods, r = {}; 
  if (d.sea) {
    const h = SEA.hull[d.hull], v = SEA.drive[d.drive], a = SEA.arms[d.arms], x = SEA.extra[d.extra]; const nv = 1 + (m.navy || 0);
    Object.assign(r, { sea: 1, men: h.ships, hp: h.hp * (1 + (m.hp || 0) * .3), speed: v.speed * (h.quick || 1) * (x.quick || 1) * (1 + (m.speed || 0) * .3), morale: 60 + (x.morale || 0) + 50 * (m.morale || 0), def: h.def, arm: h.arm + (x.arm || 0), atk: (a.atk + (x.atk || 0)) * nv, dmg: a.dmg * 3, charge: a.charge || 0, ap: .5, range: a.range || 0, rdmg: (a.rdmg || 0) * nv, rap: a.rap || .3, reload: a.reload || 9, ammo: a.ammo || 0, broad: a.broad, gun: a.gun, magic: a.magic, burst: 1, pieces: 1, cargo: h.cargo + (x.cargo || 0), march: v.speed * .24, mass: 4, siege: a.gun ? 2 : 0, extra: d.extra });
  } else {
    const b = LAND.body[d.body], w = LAND.weapon[d.weapon], a = LAND.armour[d.armour], x = LAND.extra[d.extra], sl = (a.slow || 1) * (w.slow || 1);
    Object.assign(r, {
      men: Math.max(b.hull ? 4 : 3, Math.round(b.men * (w.men || 1) * (b.men > 20 ? 1 + (m.men || 0) : 1))), hp: b.hp * (1 + (m.hp || 0)), speed: b.speed * sl * (1 + (m.speed || 0)), morale: b.morale + (a.morale || 0) + (x.morale || 0) + 50 * (m.morale || 0), def: (b.def + (x.def || 0)) * (1 + (m.def || 0)), arm: a.arm + (m.armour || 0) + (b.hull ? 22 : 0) + (d.body === 'golem' ? 8 : 0) + (d.body === 'beast' ? 3 : 0),
      atk: (w.atk + (x.atk || 0)) * (1 + (m.atk || 0)), dmg: w.dmg * (b.mass ? b.mass * 2.2 : 1), ap: w.ap || 0, charge: (w.charge + (x.charge || 0)) * (1 + (m.charge || 0)) * (b.mounted ? 1.3 : 1), anti: w.anti || 1, brace: w.brace, range: w.range || 0, rdmg: (w.rdmg || 0) * (1 + (m.rdmg || 0)), rap: w.rap || 0, reload: w.reload || 5, ammo: w.ammo || 0, burst: w.burst || 0, pieces: w.pieces || 0, gun: w.gun, magic: w.magic, fear: w.fear || 0, rdef: (x.rdef || 0) + (a.rdef || 0), cover: (a.cover || 0) + (x.cover || 0), mounted: b.mounted, engine: b.engine, hull: b.hull, mass: b.mass || 1,
      siege: (w.siege || 0) + (x.siege || 0) + (b.hull ? 3 : 0) + (d.body === 'golem' ? 2 : 0) + (d.body === 'beast' ? 1 : 0), heal: x.heal || 0, march: clamp((b.mounted && !b.hull ? .62 : b.engine ? .36 : .46) * (1 + (x.march || 0)) * (1 + (m.move || 0)) * (sl * .4 + .6), .2, 1.3), climb: d.extra === 'ladders' || d.extra === 'grenades'
    });
  }
  r.power = power(r); return M[key] = r;
}
function power(r) {
  if (r.sea) return (r.men * r.hp * (1 + r.arm * .06)) ** .5 * (r.atk * 1.2 + (r.range ? r.rdmg / r.reload * r.men * .8 * (1 + r.range / 120) : 0) + 8) ** .5 * .9;
  const live = r.men * r.hp * (1 + r.arm * .055 + r.def * .02) * (1 + r.rdef + r.cover); const mel = (r.atk + r.charge * .4) * r.dmg / 7 * Math.min(r.men, 45) * .5, shot = r.range ? (r.pieces ? r.pieces * r.rdmg * 2.2 : r.men * r.rdmg * (r.gun ? .5 : r.burst ? .8 : .8)) / r.reload * (.5 + r.range / 110) * 1.1 : 0; return Math.sqrt(live) * Math.sqrt(mel + shot * 2.2) * (.6 + r.morale / 125) * .1 * (r.mounted ? 1.15 : 1);
}
export function unitCost(K, d) {
  const S = setOf(d.sea), c = { equip: 0, coin: 0, pop: 0, strat: {}, time: 0 }; for (const s of SLOTS[d.sea ? 'sea' : 'land']) { const p = S[s][d[s]]; c.equip += p.cost[0]; c.coin += p.cost[1]; for (const k in p.strat) c.strat[k] = (c.strat[k] || 0) + p.strat[k]; } c.pop = d.sea ? .6 : clamp(LAND.body[d.body].men / 80, .3, 1); c.time = 16 + (c.equip + c.coin) * .18; return c;
}
export const upkeepOf = (g, K, u) => { const c = unitCost(K, u.d), f = .45 + .55 * (u.n / stats(K, u.d).men); return { coin: (c.coin + c.equip) * .005 * f + .03, food: c.pop * (u.d.sea ? .18 : .3) * Math.max(.1, 1 + (K.mods.eat || 0)) * f }; };
export const makeUnit = (g, K, d) => ({ id: g.s.next++, d: { ...d }, n: stats(K, d).men, xp: 0 });
export const unitPower = (K, u) => { const s = stats(K, u.d); return s.power * (u.n / s.men) ** .8 * (1 + u.xp * .06); };
export const armyPower = (g, a) => sum(a.units, u => unitPower(g.s.ks[a.k], u));
export const designName = d => d.name || autoName(d);
export function autoName(d) { if (d.sea) return SEA.hull[d.hull].name; const w = LAND.weapon[d.weapon], b = d.body; if (b === 'crew') return w.name; if (b === 'landship') return 'Landships'; const n = { clubs: 'axemen', spear: 'spearmen', sword: 'swordsmen', iron: 'swordsmen', pike: 'pikemen', steel: 'men-at-arms', lance: 'lancers', halberd: 'halberdiers', bow: 'bowmen', longbow: 'longbowmen', xbow: 'crossbowmen', lock: 'lockmen', musket: 'musketeers', sabre: 'hussars', rifle: 'riflemen', mg: 'machine gunners', flame: 'fire-throwers', storm: 'storm-callers' }[d.weapon] || w.name; const pre = b === 'horse' ? { lance: '', sabre: '' }[d.weapon] ?? 'mounted ' : b === 'beast' ? 'beast ' : b === 'golem' ? 'golem ' : d.armour === 'plate' ? 'plated ' : d.armour === 'mail' ? 'mailed ' : ''; const s = pre + n; return s[0].toUpperCase() + s.slice(1); }

// A kingdom that does not draw its own designs gets a sensible set of them: the best line, shot, horse, guns and ships that it can make and supply.
export function autoDesigns(g, K) {
  const out = [], has = (p, lean) => partOpen(K, p) && (lean || Object.entries(p.strat || {}).every(([k, v]) => K.goods[k] >= v * 3 || (K.flow?.made[k] || 0) > .02));
  const opts = (S, slot, d) => Object.keys(S[slot]).filter(id => partFits({ ...d, [slot]: id }, slot, id) && has(S[slot][id]));
  const best = (base, weapons, score) => { let b = null, bv = -1; for (const w of weapons) { if (!has(LAND.weapon[w])) continue; for (const a of opts(LAND, 'armour', base)) for (const x of opts(LAND, 'extra', { ...base, weapon: w })) { const d = { ...base, weapon: w, armour: a, extra: x }; if (!fits(d)) continue; const s = stats(K, d), c = unitCost(K, d), v = score(s, d) / Math.pow(c.coin + c.equip * 1.3 + 30, .55); if (v > bv) { bv = v; b = d; } } } return b; };
  const push = (d, role) => { if (d) out.push({ ...d, role, name: autoName(d), auto: 1 }); };
  push(best({ body: 'foot' }, ['clubs', 'spear', 'sword', 'iron', 'pike', 'steel', 'halberd', 'musket', 'rifle'], s => s.power), 'line');
  push(best({ body: 'foot' }, ['bow', 'longbow', 'xbow', 'lock', 'musket', 'rifle', 'mg', 'flame', 'storm'], s => s.power * (s.range > 30 ? 1 : 0)), 'shot');
  if (K.techs.riding && has(LAND.body.horse)) push(best({ body: 'horse' }, ['clubs', 'spear', 'sword', 'iron', 'steel', 'lance', 'sabre'], s => s.power), 'horse');
  if (K.civ.stock === 'giantkin' || ['karvuli', 'wolves', 'dragon', 'zikari', 'comroi'].includes(K.civ.key)) if (has(LAND.body.beast)) push(best({ body: 'beast' }, ['clubs', 'spear', 'steel', 'lance'], s => s.power), 'beast');
  if (K.techs.golems && has(LAND.body.golem)) push(best({ body: 'golem' }, ['clubs', 'iron', 'steel', 'halberd', 'storm'], s => s.power), 'beast');
  if (K.techs.siege) push(best({ body: 'crew' }, ['stones', 'bombard', 'field', 'howitzer'], s => s.power), 'guns'); if (K.techs.tanks && has(LAND.body.landship)) push(best({ body: 'landship' }, ['mg', 'field'], s => s.power), 'horse');
  if (K.techs.boats) { let b = null, bv = -1; for (const h in SEA.hull) if (has(SEA.hull[h])) for (const v in SEA.drive) if (has(SEA.drive[v])) for (const a in SEA.arms) if (has(SEA.arms[a])) { const d = { sea: 1, hull: h, drive: v, arms: a, extra: 'none' }, s = stats(K, d), c = unitCost(K, d), q = s.power * (1 + s.speed * .05) / Math.pow(c.coin + c.equip + 40, .6); if (q > bv) { bv = q; b = d; } } push(b, 'ship'); }
  const mine = K.designs.filter(d => !d.auto); K.designs = [...mine, ...out];
}

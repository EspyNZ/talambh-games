// Brings everything together: the clock, the map, the page and the player's hands.
import * as THREE from '../vendor/three.module.js';
import * as G from './sim/game.js';
import { C, E, W, D, M } from './sim/game.js';
import { MapView } from './view/map.js';
import { Field } from './view/field.js';
import { dist, dist2, sum, clamp } from './sim/util.js';
import { stats } from './sim/units.js';
import { TIERS } from './data/settlements.js';
import { $, esc, wire, put, acts, hide, btn } from './ui/dom.js';
import * as P from './ui/panels.js'; import * as N from './ui/menus.js'; import * as H from './ui/hud.js'; import * as T from './ui/title.js'; import { encode, decode, store, fetchSlot, pref } from './ui/save.js';
import { ico } from './ui/icons.js';

const SPEEDS = [0, 1, 2.5, 5, 10], cv = $('#map'), touch0 = matchMedia('(pointer:coarse)').matches;
const A = { g: null, view: null, sel: null, menu: null, sub: {}, tab: 'build', pickU: new Set(), mode: null, modal: null, paused: true, speed: 1, screen: 'title', touch: touch0, set: { menuPause: true, shadows: !touch0, guideOn: true, minor: false, ...(pref('set') || {}) }, get me() { return this.g.s.ks[this.g.s.player]; }, slot: fetchSlot };
window.age = A;
for (const m of [P, N, H, T]) m.bind(A);
const ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); ren.setPixelRatio(Math.min(devicePixelRatio || 1, touch0 ? 1.5 : 2));
const fit = () => { ren.setSize(innerWidth, innerHeight, false); A.view?.resize(innerWidth, innerHeight); A.field?.resize(innerWidth, innerHeight); }; addEventListener('resize', fit);
A.say = (text, kind = 'info') => H.note({ text, kind, said: 1 });
wire(A.say);

// ---------- drawing the page
A.ui = now => { if (now) uiT = 0; if (!now) return; paint(); };
let uiT = 0; const shell = (id, html) => { const e = $(id); e.hidden = !html; if (html) put(e, html); else e._h = ''; };
function paint() {
  const g = A.g, play = A.screen === 'play'; document.body.dataset.screen = A.screen; document.body.classList.toggle('inmenu', !!A.menu && play); document.body.classList.toggle('inmode', !!A.mode && play); document.body.classList.toggle('inpanel', !!A.sel && play && !A.menu);
  shell('#screen', A.screen === 'title' ? T.title() : A.screen === 'setup' ? T.setup() : ''); $('#hud').hidden = !play || !!A.field; $('#notes').hidden = !!A.field; $('#plates').hidden = !play || !!A.field;
  if (play && !A.field) { document.documentElement.style.setProperty('--mine', A.me.civ.color); put($('#top'), H.top()); put($('#dock'), H.dock()); put($('#tools'), H.tools()); put($('#guide'), A.set.guideOn && !A.sel && !A.menu ? H.guide() : ''); put($('#asks'), H.asks()); put($('#modebar'), A.mode ? `<span>${modeText()}</span>${btn('Cancel', 'nomode', { c: 'sm' })}` : ''); }
  let h = ''; if (play && A.sel && !A.menu && !A.field) { const t = A.sel.sett && g.s.setts[A.sel.sett], a = A.sel.army && g.s.armies[A.sel.army]; if (t) h = P.settlement(t); else if (a && !(a.k !== g.s.player && !G.visible(g, a.x, a.z))) h = P.army(a); else A.sel = null; } shell('#panel', h); shell('#menu', play && A.menu && !A.field ? N.menu() : ''); shell('#modal', A.modal ? H.modal() : '');
}
const modeText = () => A.mode.k === 'land' ? 'Choose where to put them ashore' : A.mode.hint || 'Choose a place for the new hamlet';

// ---------- the clock
let last = performance.now(), acc = 0, saveT = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; const { g, view } = A; if (A.field) { A.field.frame(dt); return; } if (!view) return;
  if (A.screen !== 'play') { const t = now / 1000; view.want.x = g.W.N * (.36 + .2 * Math.sin(t * .016)); view.want.z = g.W.N * (.52 + .14 * Math.cos(t * .021)); view.frame(dt, 1); return; }
  const run = !A.paused && !A.modal && !(A.menu && A.set.menuPause) && !document.hidden; if (run) { acc += dt * SPEEDS[A.speed]; const end = performance.now() + 24; while (acc >= C.STEP) { G.step(g); acc -= C.STEP; chase(g); if (g.s.pending || g.s.fallen || g.s.lost) { acc = 0; break; } if (performance.now() > end) { acc = Math.min(acc, C.STEP); break; } } saveT += dt; if (saveT > 60) { saveT = 0; autosave(); } } drain(g); keys(dt);
  if (A.sel?.army) { const a = g.s.armies[A.sel.army]; view.sel = a ? A.sel : null; const k = a?.path ? a.id + ':' + a.path.length : ''; if (k !== A.rk) { A.rk = k; view.route(a); } } else if (A.rk) { A.rk = ''; view.route(null); view.sel = null; } else view.sel = null;
  const s = A.sel?.sett && g.s.setts[A.sel.sett]; if (A.mode && A.hov && A.mode.k !== 'land') view.U.uHot.value.set(A.hov.x, A.hov.z, 4, A.mode.ok ? .9 : .3); else if (s) view.U.uHot.value.set(s.x, s.z, .75 + s.tier * .42, .8); else view.U.uHot.value.w = 0;
  view.frame(dt, run ? clamp(acc / C.STEP, 0, 1) : 1); H.plates($('#plates')); uiT += dt; if (uiT > (A.menu ? .8 : .4)) { uiT = 0; paint(); }
}
function drain(g) { for (const f of g.rt.fx.splice(0)) { if (f.type === 'note') { if (f.kind !== 'minor' || A.set.minor) H.note(f); } else if (f.type === 'won') { A.modal = 'won'; paint(); } } const s = g.s; if (!A.modal) { const m = s.pending ? 'battle' : s.fallen ? 'fallen' : s.lost ? 'lost' : null; if (m) { A.modal = m; A.spec = null; hide(); paint(); const p = m === 'battle' ? s.armies[s.pending.att] : m === 'fallen' ? s.setts[s.fallen.sett] : null; if (p) A.view.look(p.x, p.z, Math.min(A.view.want.d, 18)); } } }
// An army sent after another army follows it.
function chase(g) { if ((g.s.t * 2 | 0) % 6) return; for (const a of Object.values(g.s.armies)) if (a.k === g.s.player && a.goal?.chase) { const b = g.s.armies[a.goal.chase]; if (!b || !G.visible(g, b.x, b.z)) { a.goal.chase = 0; continue; } if (dist2(b.x, b.z, a.goal.x, a.goal.z) > 1.5) W.moveArmy(g, a, b.x, b.z, { chase: b.id }); } }

// ---------- beginning, saving, leaving
function setGame(g, screen) { if (A.view) { A.view.dispose(); H.clearPlates(); } A.g = g; A.view = new MapView(ren, g, { shadows: A.set.shadows, low: A.touch }); A.sel = A.menu = A.mode = A.modal = A.deal = A.peace = A.draft = A.aim = null; A.sub = {}; A.pickU.clear(); A.rk = ''; acc = 0; A.screen = screen; fit(); }
const busy = f => { const was = A.modal === 'saves' ? 'saves' : null; A.modal = 'wait'; paint(); return new Promise(r => setTimeout(async () => { try { await f(); } catch (e) { console.warn(e.message); A.modal = was; A.say(e.message || 'Something went wrong', 'bad'); } paint(); r(); }, 60)); };
const home = (d = 17) => { const c = C.capital(A.g, A.me); if (c) A.view.look(c.x, c.z, d, d === 17 && !A.view.time); return c; };
function begin(g) { setGame(g, 'play'); A.paused = true; const c = C.capital(g, A.me); if (c) { A.view.look(c.x, c.z, 34, 1); A.view.look(c.x, c.z, 15); } $('#notes').innerHTML = ''; g.rt.fx.length = 0; }
const info = g => `${g.s.ks[g.s.player].civ.name}, ${C.yearText(C.year(g))}`;
async function autosave(slot = 'auto') { const g = A.g; if (A.screen !== 'play' || g.s.lost) return; try { const ok = store(slot, await encode(g), info(g)); if (!ok && !A.warned) { A.warned = 1; A.say('This browser will not keep saves. Use the game menu to copy the game as text', 'bad'); } return ok; } catch (e) { console.error(e); } }
addEventListener('visibilitychange', () => { if (document.hidden) autosave(); }); addEventListener('pagehide', () => autosave());

A.select = s => { A.sel = s; A.pickU.clear(); A.edit = null; A.sure = null; if (s?.sett && A.menu) A.menu = null; paint(); }; A.open = (m, s) => { A.menu = m; if (s !== undefined) A.sub[m] = s; A.seat = A.sure = null; hide(); paint(); if (m === 'know') { const t = document.querySelector('.tree'); if (t) t.scrollLeft = (C.year(A.g) + 1000) / 2900 * 4300 - t.clientWidth * .3; } };
Object.assign(acts, {
  resume: k => busy(async () => { const f = fetchSlot(k); if (!f) throw new Error('Nothing is saved there'); begin(G.load(await decode(f.code))); }), begin: () => { const o = T.options(); busy(() => { begin(G.create(o)); autosave(); }); }, title: () => { A.screen = 'title'; paint(); }, quit: async () => { await autosave(); A.modal = 'wait'; A.wait = 'Going home'; paint(); setTimeout(() => { backdrop(); A.wait = null; paint(); }, 60); },
  loads: k => { A.saving = k === 'save'; A.modal = 'saves'; paint(); }, saveTo: async k => { await autosave(k); A.modal = 'game'; paint(); return 'Saved'; }, loadcode: () => { const t = $('#code').value.trim(); if (!t) return 'Paste a game first'; busy(async () => begin(G.load(await decode(t)))); }, copycode: async () => { A.code = await encode(A.g); A.copied = 0; A.modal = 'code'; paint(); }, docopy: () => { const t = $('#code'); t.select(); const done = () => { A.copied = 1; paint(); }; navigator.clipboard?.writeText(A.code).then(done, () => { try { document.execCommand('copy'); done(); } catch { } }); },
  closeModal: () => { A.modal = null; hide(); paint(); }, game: () => { A.modal = 'game'; paint(); }, set: (v, k) => { A.set[k] = v; if (k === 'guideOn') A.noGuide = false; pref('set', A.set); }, noguide: () => { A.noGuide = true; paint(); },
  pause: () => { A.paused = !A.paused; paint(); }, speed: i => { A.speed = +i; A.paused = false; paint(); }, home: () => { const c = home(); if (c) A.select({ sett: c.id }); }, menu: (m, s) => { if (A.menu === m && s === undefined) { A.menu = null; hide(); paint(); } else A.open(m, s); }, sel: () => A.select(null), layers: () => { A.view.resOn = !A.view.resOn; paint(); }, zoom: f => { A.view.want.d = clamp(A.view.want.d * +f, 7, 200); },
  go: (x, z, k, id) => { A.view.look(+x, +z, Math.min(A.view.want.d, 30)); A.menu = null; A.select(k === 's' ? { sett: +id } : k === 'a' ? { army: +id } : null); }, pickS: id => { const t = A.g.s.setts[id]; if (A.mode) return place(t.x, t.z); A.select({ sett: +id }); }, pickA: id => { const a = A.g.s.armies[id]; if (A.mode) return place(a.x, a.z); A.select({ army: +id }); }, cap: k => { const c = home(); A.tab = k; A.menu = null; A.select({ sett: c.id }); }, siteAt: (x, z) => place(+x, +z), nomode: () => { A.mode = null; paint(); },
  ans: v => { const a = A.g.s.ask[0]; if (a) G.answer(A.g, a, !!v); paint(); }, captains: () => { const side = A.g.s.pending.side, r = W.autoPending(A.g); A.modal = null; result(r, side); },
  fight: () => { const g = A.g, p = g.s.pending, spec = A.spec || W.battleSpec(g, p); A.modal = null; A.menu = null; hide(); A.field = new Field(ren, A, spec, p.side, B => { A.field.dispose(); A.field = null; g.s.pending = null; result(W.settle(g, spec, B), p.side); fit(); }); paint(); }, fate: k => { const g = A.g, f = g.s.fallen; W.fate(g, g.s.setts[f.sett], g.s.armies[f.army], k); A.modal = null; paint(); }
});
function result(r, side) { A.spec = null; if (r) { A.result = { ...r, me: side }; A.modal = 'result'; } paint(); }

// ---------- orders on the map
function order(x, z) {
  const g = A.g, a = A.sel?.army && g.s.armies[A.sel.army]; if (!a || a.k !== g.s.player) return; let goal = {}; const t = Object.values(g.s.setts).find(t => dist2(t.x, t.z, x, z) < 1.3), b = Object.values(g.s.armies).find(b => b !== a && !b.aboard && G.visible(g, b.x, b.z) && dist2(b.x, b.z, x, z) < .9 && b.sea === a.sea); if (b && b.k === a.k && b.kind === 'army') goal = { join: b.id }; else if (b && C.hostile(g, a.k, b.k)) goal = { chase: b.id }; if (b && (goal.join || goal.chase)) { x = b.x; z = b.z; } else if (t && !a.sea) { x = t.x; z = t.z; }
  const f = a.cargo && !C.isSea(g, x, z), e = f ? W.landFrom(g, a, x, z) : W.moveArmy(g, a, x, z, goal); if (e) A.say(e, 'bad'); else { A.view.ping?.(x, z); if (t && t.k !== a.k && !C.hostile(g, a.k, t.k) && !C.friendly(g, a.k, t.k)) A.say(`You are not at war with ${g.s.ks[t.k].civ.name}. They will only pass through`); } A.rk = ''; paint();
}
function place(x, z) { // finishing what a button began
  const g = A.g, m = A.mode; let e; if (m.k === 'settle') { const [sx, sz] = [Math.floor(x) + .5, Math.floor(z) + .5]; e = W.sendSettlers(g, A.me, g.s.setts[m.from], sx, sz); } else if (m.k === 'resettle') { const a = g.s.armies[m.army]; e = C.canSettle(g, x, z) ? W.moveArmy(g, a, Math.floor(x) + .5, Math.floor(z) + .5) : 'Nobody can settle there'; } else if (m.k === 'land') e = W.landFrom(g, g.s.armies[m.fleet], x, z); if (e) A.say(e, 'bad'); else { A.mode = null; A.say(m.k === 'land' ? 'They are going ashore' : 'The settlers are on the road'); } paint();
}
function hoverMode() { // tells what the ground under the pointer is worth
  const m = A.mode; if (!m || !A.hov) return; const g = A.g, { x, z } = A.hov; if (m.k === 'land') return; m.ok = C.canSettle(g, x, z) && G.explored(g, x, z); const o = C.ownerAt(g, x, z); if (o >= 0 && o !== g.s.player) m.ok = false; if (!m.sites) { const from = m.from ? g.s.setts[m.from] : g.s.armies[m.army], L = []; for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) { const X = Math.floor(from.x + dx) + .5, Z = Math.floor(from.z + dz) + .5; if (X < 3 || Z < 3 || X > g.W.N - 3 || Z > g.W.N - 3 || !G.explored(g, X, Z) || !C.canSettle(g, X, Z) || C.ownerAt(g, X, Z) >= 0 && C.ownerAt(g, X, Z) !== g.s.player || !C.sameLand(g, from, { x: X, z: Z })) continue; if (C.settsOf(g, g.s.player).some(t => dist2(t.x, t.z, X, Z) < 7)) continue; L.push({ x: X, z: Z, v: C.siteScore(g, X, Z, A.me) }); } L.sort((a, b) => b.v - a.v); m.sites = []; for (const q of L) { if (m.sites.length >= 4) break; if (!m.sites.some(s => dist2(s.x, s.z, q.x, q.z) < 6)) m.sites.push(q); } }
  const v = m.ok ? C.siteScore(g, x, z, A.me) : 0, dp = g.W.deposits.filter(d => E.isKnown(g, A.me, d) && dist2(d.x, d.z, x, z) < 4.5).length; m.hint = m.ok ? `${v > .62 ? 'Rich ground' : v > .45 ? 'Good ground' : v > .3 ? 'Thin ground' : 'Poor ground'}${dp ? `, ${dp} known ${dp > 1 ? 'deposits' : 'deposit'} near` : ''}` : o >= 0 && o !== g.s.player ? 'This belongs to somebody' : 'Nobody can settle here'; if (A.mh !== m.hint) { A.mh = m.hint; paint(); }
}
const near = (x, z) => { const g = A.g, v = A.view; const r = .5 + v.d * .012; let b = null, bd = r; for (const { a, x: X, z: Z } of v.shown) { const q = dist2(X, Z, x, z); if (q < bd) { bd = q; b = { army: a.id }; } } for (const id in g.s.setts) { const t = g.s.setts[id]; if (t.k !== g.s.player && !G.explored(g, t.x, t.z)) continue; const q = dist2(t.x, t.z, x, z) - .5 - t.tier * .25; if (q < bd) { bd = q; b = { sett: t.id }; } } return b; };

const pts = new Map(); let drag = null; cv.addEventListener('contextmenu', e => e.preventDefault()); $('#plates').addEventListener('contextmenu', e => { e.preventDefault(); const b = e.target.closest('[data-ar],[data-st]'); if (!b || !A.sel?.army) return; const o = b.dataset.ar ? A.g.s.armies[b.dataset.ar] : A.g.s.setts[b.dataset.st]; if (o) order(o.x, o.z); });
cv.addEventListener('pointerdown', e => { if (A.field || A.screen !== 'play') return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); A.touch = e.pointerType === 'touch'; drag = pts.size === 1 ? { x: e.clientX, y: e.clientY, b: e.button, moved: 0, t: performance.now() } : { pinch: spread(), moved: 9 }; });
const spread = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
function pan(x0, y0, x1, y1) { const a = A.view.pick(x0, y0), b = A.view.pick(x1, y1); if (!a || !b) return; const dx = a.x - b.x, dz = a.z - b.z, w = A.view; w.want.x += dx; w.want.z += dz; w.t.x = w.want.x; w.t.z = w.want.z; w.place(); }
addEventListener('pointermove', e => { if (A.field || A.screen !== 'play') return; if (e.target === cv && A.mode) { A.hov = A.view.pick(e.clientX, e.clientY); hoverMode(); } if (!pts.has(e.pointerId) || !drag) return; const p = pts.get(e.pointerId), q = [e.clientX, e.clientY]; if (drag.pinch) { pts.set(e.pointerId, q); if (pts.size < 2) return; const s = spread(); A.view.want.d = clamp(A.view.want.d * drag.pinch.d / Math.max(20, s.d), 7, 200); A.view.d = A.view.want.d; pan(drag.pinch.x, drag.pinch.y, s.x, s.y); drag.pinch = s; return; } drag.moved += Math.hypot(q[0] - p[0], q[1] - p[1]); pts.set(e.pointerId, q); if (drag.moved > 6 && drag.b !== 2) { pan(p[0], p[1], q[0], q[1]); cv.style.cursor = 'grabbing'; } });
const up = e => { if (!pts.delete(e.pointerId)) return; cv.style.cursor = ''; const d = drag; drag = pts.size ? { x: 0, y: 0, moved: 9 } : null; if (!d || d.moved > 6 || A.field || e.type === 'pointercancel') return; const p = A.view.pick(e.clientX, e.clientY); if (!p) return; A.hov = p; if (A.mode) { if (d.b === 2) { A.mode = null; paint(); return; } hoverMode(); place(p.x, p.z); return; } if (d.b === 2) return order(p.x, p.z); const n = near(p.x, p.z), g = A.g, mine = A.sel?.army && g.s.armies[A.sel.army]?.k === g.s.player; if (A.menu) { A.menu = null; } if (A.touch && mine && !(n?.army && g.s.armies[n.army].k === g.s.player)) return order(p.x, p.z); A.select(n); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
addEventListener('wheel', e => { if (A.screen !== 'play' || A.field || e.target !== cv && !e.target.closest('#plates')) return; e.preventDefault(); const v = A.view, f = Math.exp(clamp(e.deltaY, -240, 240) * .0011), a = v.pick(e.clientX, e.clientY); const d = clamp(v.want.d * f, 7, v.N * 1.15); if (a && f < 1) { const k = 1 - d / v.want.d; v.want.x += (a.x - v.want.x) * k; v.want.z += (a.z - v.want.z) * k; } v.want.d = d; }, { passive: false });
const down = new Set(); const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox';
addEventListener('keydown', e => {
  if (e.key === 'Enter' && typing() && document.activeElement.tagName === 'INPUT') document.activeElement.blur(); if (typing() || e.ctrlKey || e.metaKey || e.altKey) return; if (A.field) { A.field.key(e); return; } if (A.screen !== 'play') return; const k = e.key.toLowerCase(); down.add(k); if (e.key === ' ') { e.preventDefault(); document.activeElement?.blur?.(); if (!A.modal) acts.pause(); } else if (k >= '1' && k <= '4') acts.speed(k); else if (k === 'escape') { if (A.modal) { if (!['battle', 'fallen', 'lost', 'wait'].includes(A.modal)) acts.closeModal(); } else if (A.mode) acts.nomode(); else if (A.menu) acts.menu(A.menu); else if (A.sel) A.select(null); else acts.game(); } else if (k === 'r') acts.layers(); else if (k === 'f' || k === 'q' || k === 'e') { const g = A.g, L = k === 'f' ? C.armiesOf(g, g.s.player).filter(a => !a.aboard) : C.settsOf(g, g.s.player); if (!L.length) return; const cur = k === 'f' ? A.sel?.army : A.sel?.sett, i = L.findIndex(o => o.id === cur), o = L[(i + (k === 'q' ? -1 : 1) + L.length) % L.length]; A.view.look(o.x, o.z); A.select(k === 'f' ? { army: o.id } : { sett: o.id }); }
}); addEventListener('keyup', e => down.delete(e.key.toLowerCase())); addEventListener('blur', () => down.clear());
function keys(dt) { if (!down.size || typing()) return; const v = A.view, s = v.want.d * dt * 1.1; if (down.has('arrowleft') || down.has('a')) v.want.x -= s; if (down.has('arrowright') || down.has('d')) v.want.x += s; if (down.has('arrowup') || down.has('w')) v.want.z -= s; if (down.has('arrowdown') || down.has('s')) v.want.z += s; if (down.has('+') || down.has('=')) v.want.d *= 1 - dt; if (down.has('-')) v.want.d *= 1 + dt; }
document.addEventListener('pointerdown', T.wiredMap);

// ---------- the first screen has the map behind it
function backdrop() { const g = G.create({ map: 'talambh', seed: 3, spectate: true, threats: 0, rivals: 13 }); setGame(g, 'title'); A.view.look(g.W.N * .36, g.W.N * .56, 44, 1); }
const go = () => { backdrop(); paint(); requestAnimationFrame(frame); }; Promise.race([document.fonts?.load?.('600 40px "Alegreya SC"') ?? 0, new Promise(r => setTimeout(r, 1500))]).catch(() => { }).then(() => setTimeout(go, 30));

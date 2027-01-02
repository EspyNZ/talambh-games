// Small helpers for the page: text, numbers, hints that explain a number, and one listener for every button.
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const n0 = v => Math.abs(v) >= 10000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v).toLocaleString('en');
export const n1 = v => Math.abs(v) >= 100 ? n0(v) : (Math.round(v * 10) / 10).toString();
export const sg = (v, f = n1) => { const t = f(Math.abs(v)); return (+t === 0 ? '' : v > 0 ? '+' : v < 0 ? '−' : '') + t; };
export const pct = v => Math.round(v * 100) + '%';
// A list of reasons becomes a hint: one line each, with its number.
export const why = (title, parts, total, f = sg) => `data-tip="${esc(JSON.stringify({ t: title, p: parts.map(([a, b]) => [a, typeof b === 'number' ? f(b) : b, typeof b === 'number' ? Math.sign(b) : 0]), s: total }))}"`;
export const tip = s => `data-tip="${esc(s)}"`;
export const bar = (v, c = '', extra = '') => `<i class="bar ${c}" ${extra}><b style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(1)}%"></b></i>`;
export const btn = (label, a, o = {}) => `<button class="btn ${o.c || ''}" data-a="${esc(a)}" ${o.off ? `aria-disabled="true" ${tip(o.off)}` : o.tip ? tip(o.tip) : ''} ${o.x || ''}>${label}</button>`;

export const acts = {};
let box, hold = 0, hoverEl = null;
export function wire(say) {
  box = document.createElement('div'); box.id = 'tip'; document.body.append(box);
  document.addEventListener('click', e => { hold = 0; /* the press is over, so the page may be redrawn */ const b = e.target.closest('[data-a]'); if (!b) return; if (b.getAttribute('aria-disabled') === 'true') { const t = b.dataset.tip; if (t && t[0] !== '{') say(t); return; } const [n, ...a] = b.dataset.a.split(':'); if (acts[n]) { const r = acts[n](...a, e, b); if (typeof r === 'string') say(r); } });
  const change = e => { hold = 0; const b = e.target.closest('[data-c]'); if (!b) return; const [n, ...a] = b.dataset.c.split(':'); acts[n]?.(b.type === 'checkbox' ? b.checked : b.value, ...a, e); }; document.addEventListener('change', change); document.addEventListener('input', e => { if (e.target.dataset.live !== undefined) change(e); });
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; show(e.target.closest?.('[data-tip]'), e); }); document.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && hoverEl) place(e.clientX, e.clientY); });
  document.addEventListener('pointerdown', e => { hold = 1; if (e.pointerType === 'touch') { hide(); const t = e.target.closest?.('[data-tip]'); if (t) { clearTimeout(box.w); box.w = setTimeout(() => { show(t, e); }, t.dataset.a ? 420 : 90); } } }); const up = e => { setTimeout(() => hold = 0, 120); clearTimeout(box.w); if (e.pointerType === 'touch') setTimeout(hide, 2600); }; document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
}
function show(el, e) { if (!el) return hide(); hoverEl = el; let d = el.dataset.tip; if (!d) return hide(); if (d[0] === '{') { const o = JSON.parse(d); box.innerHTML = `${o.t ? `<h5>${esc(o.t)}</h5>` : ''}${o.p.map(([a, b, s]) => `<p class="${s > 0 ? 'up' : s < 0 ? 'dn' : ''}"><span>${esc(a)}</span><b>${esc(b)}</b></p>`).join('')}${o.s ? `<footer>${esc(o.s)}</footer>` : ''}`; } else box.innerHTML = esc(d).replace(/\n/g, '<br>'); box.classList.add('on'); place(e.clientX, e.clientY); }
function place(x, y) { const w = box.offsetWidth, h = box.offsetHeight; box.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x + 16))}px,${Math.max(6, y + 20 + h > innerHeight ? y - h - 12 : y + 20)}px)`; }
export function hide() { hoverEl = null; box?.classList.remove('on'); }
// Put html into a box only when it has changed and nobody is pressing on it, and keep the scroll where it was.
export function put(el, html) {
  if (el._h === html) return false; if (hold && el._h && el.matches(':hover,:active')) return false; if (el.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName) && el._h) return false;
  const S = [...el.querySelectorAll('[data-s]')].map(s => [s.dataset.s, s.scrollTop, s.scrollLeft]), top = el.scrollTop, had = hoverEl && el.contains(hoverEl); el.innerHTML = html; el._h = html; el.scrollTop = top; for (const [k, t, l] of S) { const q = el.querySelector(`[data-s="${k}"]`); if (q) { q.scrollTop = t; q.scrollLeft = l; } } if (had) hide(); return true;
}

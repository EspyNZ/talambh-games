/* The few moments of story between the marching. A scene is one painted picture with people in it, and a handful of lines
   that wait for a tap. The words and the cast belong to the country (see highlands.js); this only knows how to show them. */
window.Scenes = function ({ $, M, A, snd, calm }) {
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, hash = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5; return v - Math.floor(v); };
  const smooth = (x, s) => { const i = Math.floor(x), t = x - i, u = t * t * (3 - 2 * t); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };
  const SKY = { dawn: ['#3b4766', '#5b6482', '#8a7f92', '#c0948c', '#e6b184', '#f6d59a'], noon: ['#4f7fa0', '#6a97b2', '#8bb0c1', '#adc8cd', '#cbdad2', '#e2e6d2'], snow: ['#5c6878', '#727d8b', '#8b959e', '#a5adb2', '#bfc4c4', '#d8d9d3'] };
  let on = null;

  // the parts that never move are painted once for each size of screen
  function backdrop(d, w, h) {
    const c = cv(w, h), g = c.getContext('2d'), S = SKY[d.sky], line = Math.round(h * (w > h ? .39 : .62)), R = (x, y, a, b, q) => { g.fillStyle = q; g.fillRect(x, y, a, b); };
    for (let y = 0; y < line; y++) for (let x = 0; x < w; x += 2) R(x, y, 2, 1, S[Math.max(0, Math.min(5, Math.floor(y / line * 5.4 + (((x >> 1) + y) & 1 ? .32 : 0) + (smooth(x / 34, y >> 3) - .5) * .5)))]);
    if (d.sky === 'dawn') for (let j = -9; j <= 9; j++) { const q = Math.sqrt(81 - j * j); R(Math.round(w * .8 - q), line - 26 + j, Math.round(q * 2), 1, '#fdeebc'); }
    [['#5f6f7e', 40, 70, 3], ['#4a5a5c', 26, 44, 5], ['#3f4c36', 14, 30, 8]].forEach(([q, up, wide, s], n) => { if (d.sky === 'snow') q = ['#8d98a2', '#74808a', '#5d675f'][n]; for (let x = 0; x < w; x++) { const y = Math.round(line - up * (.35 + smooth(x / wide, s) * .9 + smooth(x / wide * 3, s + 1) * .25)); R(x, y, 1, line - y + 2, q); if (d.sky === 'snow' && n < 2) R(x, y, 1, 3 + hash(x, s) * 4, '#e6eaea'); } });
    const G = d.sky === 'snow' ? ['#7d8372', '#9aa092', '#c3c9c4', '#e4e8e4'] : ['#4a5a28', '#5f7032', '#77873f', '#959c4e']; for (let y = line; y < h; y++) for (let x = 0; x < w; x += 2) R(x, y, 2, 1, G[Math.max(0, Math.min(3, Math.floor(1.2 + smooth(x / 22 + y / 9, 12 + (y >> 2)) * 1.9 + (hash(x + y * 57, 2) - .5) * 1.3)))]);
    const i = M.hold(d.place, false), k = h > 300 && w > 260 ? 2 : 1; g.imageSmoothingEnabled = false; g.drawImage(i, Math.round(w * (d.at || .5) - i.ax * k), Math.round(line + 8 - i.ay * k), i.width * k, i.height * k);
    for (let y = line + 10; y < h; y++) { const q = 5 + (y - line) * .34, x = w * (d.at || .5) + Math.sin(y * .05) * 7; for (let e = -q; e < q; e++) if (hash(e + y * 31, 6) > .2) R(Math.round(x + e), y, 1, 1, ['#97784e', '#b39363', '#ccb07e'][hash(e * 3 + y, 9) * 3 | 0]); }
    c.line = line; return c;
  }

  function play(d, then) {
    if (!d || on) return then(); const box = $('scene'), c = box.querySelector('canvas'), t = $('sWho'), b = $('sText'); box.hidden = false; let n = 0, back = null, key = '', clock = 0, last = 0, since = 0; const me = on = {};
    const line = () => { const [who, text] = d.lines[n]; t.textContent = who || ''; t.hidden = !who; b.textContent = text; $('sNext').textContent = n === d.lines.length - 1 ? d.go || 'March' : 'Next'; since = 0; };
    const done = () => { if (on !== me) return; on = null; box.hidden = true; box.onclick = null; then(); }, next = () => { if (since < .15) return; if (++n >= d.lines.length) return done(); snd.tone(420, 520, .05, .03); line(); };
    box.onclick = e => { if (e.target.id === 'sSkip') done(); else next(); }; line();
    const frame = T => {
      if (on !== me) return; requestAnimationFrame(frame); const dt = Math.min(.1, (T - last) / 1000 || 0); last = T; clock += dt; since += dt; const dpr = Math.max(1, devicePixelRatio || 1), k = Math.max(1, Math.round(Math.min(innerWidth * dpr / 300, innerHeight * dpr / 250))), w = Math.ceil(innerWidth * dpr / k), h = Math.ceil(innerHeight * dpr / k);
      if (key !== w + 'x' + h) { key = w + 'x' + h; c.width = w; c.height = h; back = backdrop(d, w, h); } const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(back, 0, 0); A.budget(8);
      const base = back.line, F = d.cast.map(p => { const go = calm || !p.from ? 1 : Math.min(1, clock / (p.time || 5)), x = p.from ? p.from + (p.x - p.from) * go : p.x; return { ...p, X: w / 2 + x * Math.min(1, w / 330), Y: base + (h - base) * p.y * (w > h ? .84 : 1), go: go < 1 }; }).sort((a, b) => a.Y - b.Y);
      for (const p of F) { const big = p.a > 5 && p.a !== 47 && p.a !== 48 && p.w ? p.w : 7; g.fillStyle = '#1d231459'; g.beginPath(); g.ellipse(p.X, p.Y, big * 1.5, big * .5, 0, 0, 7); g.fill(); A.paint(g, A.frame(4, p.a, p.v || 0, p.go ? p.x > p.from ? 0 : 4 : p.d, p.go ? 'walk' : p.pose || 'idle', p.go ? Math.floor(clock * 8) % 6 : 0), Math.round(p.X), Math.round(p.Y)); }
      if (!calm) { g.fillStyle = d.sky === 'snow' ? '#f4f6f4' : '#f3e4c466'; if (d.sky === 'snow') for (let i = 0; i < 90; i++) { const y = (hash(i, 1) * h + clock * (14 + hash(i, 3) * 16)) % h; g.fillRect(Math.round((hash(i, 2) * w + Math.sin(clock + i) * 6 + w) % w), Math.round(y), 1 + (i % 4 === 0), 1 + (i % 4 === 0)); } else for (let i = 0; i < 26; i++) { const q = (hash(i, 4) + clock * .06) % 1, x = w * (d.at || .5) + 40 + q * 60 + hash(i, 5) * 8, y = base - 40 - q * 90; g.fillStyle = `rgba(214,204,190,${.32 * (1 - q)})`; const r = 2 + q * 9; g.fillRect(Math.round(x - r), Math.round(y - r * .7), Math.round(r * 2), Math.round(r * 1.4)); } }
    }; requestAnimationFrame(frame);
  }
  return { play, get on() { return !!on; } };
};

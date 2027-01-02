/* Drawing, touch and sound for a battle. The rules live in sim.js and the sprites in art.js.
   Battle.open() shows a battle: with no arguments it is the first battle, and the campaign map passes in its own armies. */
{
  const $ = id => document.getElementById(id), cvs = $('field'), g = cvs.getContext('2d'), A = Art.build(Sim), { height, ROCKS, FIELD } = Sim;
  const TREES = [], PROPS = [], BITS = []; let sky = 'clear', sorting = A.gather();      // sorting: walls, carts and cottages are the same in every battle, so they are drawn in quiet moments on the map
 
  // which trees grow where, and the pieces of every wall, in the order they are met going down the screen
  const GROVE = { oak: [0, 1, 2, 3, 4, 5], pine: [6, 7, 8], dead: [9, 10, 11], green: [12, 13, 14], snow: [15, 16, 17], mixed: [0, 6, 2, 7, 12, 4], palm: [18, 19, 20], thorn: [21, 22, 23, 21, 14], willow: [24, 25, 26, 24, 10] }, grove = o => GROVE[(o && o.trees) || 'oak'];
  function* furnish(o) {
    const G = grove(o); BITS.length = 0; for (const t of Sim.WOOD) if (t.k < 6) t.k = G[t.k % G.length]; A.wood([...new Set([...G, ...Sim.WOOD.map(t => t.k)])]); sky = (o && o.sky) || 'clear'; let n = 0;
    for (const w of Sim.WALLS) { const L = Math.hypot(w.x1 - w.x0, w.y1 - w.y0), k = Math.max(1, Math.round(L / { stone: 7.4, hedge: 8.2, crate: 9.4 }[w.k])); for (let i = 0; i <= k; i++) BITS.push({ k: w.k, v: n++ * 7 % 11 % 4, x: w.x0 + (w.x1 - w.x0) * i / k, y: w.y0 + (w.y1 - w.y0) * i / k }); }
    for (const t of Sim.THINGS) BITS.push(t); if (BITS.length) while (sorting) { if (sorting.next().done) sorting = null; yield; }
  }
  function* plant(o) { yield* furnish(o); const G = grove(o); TREES.length = 0; const F = o && o.theme, most = { forest: 430, rock: 22, shore: 90, city: 0, grave: 60, burnt: 14, moor: 50, desert: 24, swamp: 90, snow: 70, waste: 34 }[F] || 120, near = F === 'forest' ? 22 : 34, in0 = F === 'forest' ? 0 : 45;  let q = 77; const rn = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5200 && TREES.length < most; i++) { if (i % 60 === 0) yield; const x = 20 + rn() * (Sim.W - 40), y = 70 + rn() * (Sim.H - 60); if (x > FIELD.x0 - in0 && x < FIELD.x1 + in0 && y > 105 && y < FIELD.y1 + 105) continue; if (A.ground.track(x, y) < 3.2 || A.ground.land(x, y) < (F === 'shore' && !Sim.LAND.stream ? 390 : 26) || PROPS.some(p => Math.abs(p.x - x) < p.w && y > p.y - p.up && y < p.y + 26) || TREES.some(t => Math.hypot(t[0] - x, (t[1] - y) * 1.4) < near)) continue; TREES.push([x, y, G[i % G.length]]); } }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, still = () => calm || !Prefs.get('shake');
  // zoom: screen dots for each unit of ground. Z: art pixels for each unit, picked to suit. K: screen dots for each art pixel.
  let S, fx, sel = 0, paused = true, started = false, drag = null, zoom = 4, Z = 4, K = 1, U = 2, B = 4, T = 1, L = A.L[4], dpr = 1, cam = { x: 1040, y: 600 }, vw = 0, vh = 0, now = 0, shakeT = 0, acc = 0, ended = 0;
  const kept = {}, prop = (k, f) => kept[k] || (kept[k] = f());
  let laid = 0, setup = {}, active = false, OURS = 0;                 // setup: { sides, teach, done, again }
  const ptr = new Map(); let pinch = null, seed = (Date.now() % 100000) | 0;

  function reset() { S = Sim.create(++seed, setup.sides); OURS = S.units.filter(u => !u.side).length; fx = { fall: [], puff: [], bits: [], flash: [], bolt: [], wave: [], glow: [], beam: [], lie: [], blood: [], stuck: [] }; sel = OURS - 1 >> 1; acc = 0; ended = 0; drag = null; follow = false; }
  // ---- view
  function size(first) {
    dpr = Math.max(1, window.devicePixelRatio || 1); const w = innerWidth * dpr, h = innerHeight * dpr;
    if (first) { const s = Math.min(h / 280, w / 195); zoom = s < 2.9 ? 2 : Math.max(4, Math.round(s / 2) * 2); }
    zoom = Math.max(least(), Math.min(most(), zoom));
    Z = [8, 6, 4, 2].find(z => zoom / z >= .8 && w * h / (zoom / z) ** 2 < 5e6) || (zoom < 1.45 ? 1 : 2); if (w * h / (zoom / Z) ** 2 > 5e6) Z = 1; K = zoom / Z; U = Z / 2; B = Math.min(4, Z); T = Z / B; L = A.L[B]; vw = Math.ceil(w / K); vh = Math.ceil(h / K);
    if (cvs.width !== vw || cvs.height !== vh) { cvs.width = vw; cvs.height = vh; } cvs.style.width = vw * K / dpr + 'px'; cvs.style.height = vh * K / dpr + 'px'; cvs.style.imageRendering = Math.abs(K - Math.round(K)) < .01 ? 'pixelated' : 'auto'; pin();
    $('bOut').disabled = zoom <= least() + .01; $('bIn').disabled = zoom >= most() - .01;
  }
  const least = () => Math.max(innerWidth * dpr / Sim.W, innerHeight * dpr / Sim.H), most = () => 8 * Math.max(1, dpr * .6);   // from the whole field to a few faces
  function home() { cam.x = 1034; cam.y = Math.max(912, ...S.units.filter(u => !u.side).map(u => u.y + (u.y > 930 ? 8 : 0))) + 33 + (($('hud').offsetHeight + 12) * dpr / K - vh / 2) / Z; pin(); }   // open with everybody clear of the buttons, the guns at the back too
  function pin() { const a = vw / 2 / Z, b = vh / 2 / Z; cam.x = Math.max(a, Math.min(Sim.W - a, cam.x)); cam.y = Math.max(b, Math.min(Sim.H - b, cam.y)); }
  let glide = 0;
  function zoomTo(n, cx, cy) {                              // keeps the ground under the fingers in place
    n = Math.max(least(), Math.min(most(), n)); const dx = (cx === undefined ? innerWidth / 2 : cx) - innerWidth / 2, dy = (cy === undefined ? innerHeight / 2 : cy) - innerHeight / 2;
    cam.x += dx * dpr * (1 / zoom - 1 / n); cam.y += dy * dpr * (1 / zoom - 1 / n); zoom = n; size();
  }
  const nudge = k => { const t = Math.max(least(), Math.min(most(), (glide || zoom) * k)), snap = [2, 4, 6, 8].find(v => Math.abs(v / t - 1) < .2); glide = snap && snap > least() ? snap : t; };
  let follow = false;                                       // keep the ordered company in view until the player moves the camera
  function track(dt) {
    const u = S.units[sel]; if (!follow || !u || u.state === 'gone' || drag || pinch) return; const w = vw / Z, h = vh / Z, x = u.x - cam.x, y = u.y - cam.y, q = Math.min(1, dt * 1.6);
    if (Math.abs(x) > w * .2) cam.x += (x - Math.sign(x) * w * .2) * q; if (y < h * .02) cam.y += (y - h * .02) * q; else if (y > h * .24) cam.y += (y - h * .24) * q; pin();
  }
  const left = () => Math.round(cam.x * Z - vw / 2), topY = () => Math.round(cam.y * Z - vh / 2);
  function world(cx, cy) { const x = (cx * dpr / K + left()) / Z, sy = (cy * dpr / K + topY()) / Z; let y = sy; for (let i = 0; i < 12; i++) y += (sy + height(x, y) - y) * .6; return [x, y]; }

  // ---- sound, all made from noise and simple tones
  let ac = null, mute = false, loud = 1, noiseBuf = null, shotsNow = 0;
  function audio() { if (ac || mute) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } }
  function burst(freq, q, len, vol, type, delay) {
    if (!ac || mute) return; const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    s.buffer = noiseBuf; f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * .18), t + len); f.Q.value = q;
    v.gain.setValueAtTime(vol * loud, t); v.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(v).connect(ac.destination); s.start(t, Math.random() * .5, len + .05);
  }
  function tone(a, b, len, vol, type, delay) { if (!ac || mute) return; const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), v = ac.createGain(); o.type = type || 'triangle'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); v.gain.setValueAtTime(vol * loud, t); v.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len); }
  const horn = () => { tone(196, 262, .28, .09, 'sawtooth'); tone(262, 294, .5, .09, 'sawtooth', .26); };

  let wailed = -99, sayT = 0; function say(m) { $('say').textContent = m; $('say').classList.add('show'); sayT = 3.2; }

  // ---- what the rules report, turned into things you can see
  const R = Math.random, scr = (x, y) => [x * Z, (y - height(x, y)) * Z];
  function blood(x, y, a, green) { if (!Prefs.get('blood')) return; fx.blood.push({ x: x + Math.cos(a) * 4, y: y + Math.sin(a) * 3, g: green ? 1 : 0, v: R() * 4 | 0 }); }
  function puff(x, y, z, vx, vy, r, life, a, grow) { if (fx.puff.length < 420) fx.puff.push({ x, y, z, vx, vy, r, life, grow: grow || 6.5, t: 0, a: a || .85, v: R() < .5 ? 0 : 1 }); }
  function bits(x, y, n, cols, up) { for (let i = 0; i < n; i++) fx.bits.push({ x, y, z: 2, vx: (R() - .5) * 34, vy: (R() - .5) * 22, vz: 20 + R() * (up || 30), t: .3 + R() * .4, c: cols[R() * cols.length | 0], w: R() < .45 ? 2 : 1 }); }
  function events() {
    shotsNow = 0;
    for (const e of S.ev) {
      if (e.k === 'fire') {
        const dx = Math.cos(e.a), dy = Math.sin(e.a), mx = e.x + dx * 10.5, my = e.y + dy * 9;
        fx.flash.push({ x: mx, y: my, a: e.a, t: .085 });
        for (let i = 0; i < 5; i++) puff(mx + dx * i * 2.4, my + dy * i * 2.4, 9 + R() * 3, dx * (13 - i * 1.5) + R() * 3, dy * (10 - i) + R() * 2 - 1, 1.5 + R() * 1.5, 2.4 + R() * 3.2);
        puff(e.x + dx * 3, e.y + dy * 3, 12, 2, -2, 1, 1.1, .7);
        if (shotsNow++ < 6) { burst(2400 + R() * 1400, .4, .2 + R() * .12, .16, 'lowpass', R() * .03); tone(130 + R() * 30, 44, .13, .12, 'sine'); }
      } else if (e.k === 'boom' && e.quiet) {               // a stone thrower lets go: a thump and a little dust
        bits(e.x, e.y, 8, ['#94744a', '#7b5f3c'], 26); burst(320, .8, .22, .2, 'lowpass'); tone(150, 60, .16, .12, 'triangle');
      } else if (e.k === 'boom') {                          // a gun goes off
        const dx = Math.cos(e.a), dy = Math.sin(e.a), mx = e.x + dx * 15, my = e.y + dy * 12; for (const q of [0, 5]) fx.flash.push({ x: mx + dx * q, y: my + dy * q, a: e.a, t: .13 }); for (let i = 0; i < 16; i++) { const v = R() * 34, w = (R() - .5) * (e.can ? 1 : .5); puff(mx + dx * i, my + dy * i, 9 + R() * 4, Math.cos(e.a + w) * v, Math.sin(e.a + w) * v * .8, 2.4 + R() * 2, 2.6 + R() * 2.4, .85, 9); }
        if (e.can) for (let i = 0; i < 14; i++) { const w = e.a + (R() - .5) * .5, d = 40 + R() * 60; bits(e.x + Math.cos(w) * d, e.y + Math.sin(w) * d, 2, ['#d6c375', '#94744a'], 24); } if (!still()) shakeT = Math.max(shakeT, .1); burst(900, .7, .5, .34, 'lowpass'); tone(84, 30, .4, .26, 'sine');
      } else if (e.k === 'burst') { fx.flash.push({ x: e.x, y: e.y - 3, a: -1.57, t: .1 }); if (e.big) { bits(e.x, e.y, 60, ['#7b5f3c', '#94744a', '#54411f', '#ffb03a', '#fff2b0'], 140); for (let i = 0; i < 16; i++) puff(e.x + R() * 34 - 17, e.y + R() * 22 - 11, 3 + R() * 12, R() * 26 - 13, R() * 14 - 10, 2.6 + R() * 2, 2.2 + R() * 1.6, .85, 9); if (!still()) shakeT = Math.max(shakeT, .2); burst(420, .6, .7, .3, 'lowpass'); } bits(e.x, e.y, 34, ['#7b5f3c', '#94744a', '#54411f', '#ffb03a'], 95); for (let i = 0; i < 9; i++) puff(e.x + R() * 18 - 9, e.y + R() * 12 - 6, 2 + R() * 6, R() * 22 - 11, R() * 12 - 8, 2 + R() * 1.5, 1.6 + R() * 1.2, .75, 8); burst(700, .6, .45, .24, 'lowpass'); tone(66, 34, .35, .16, 'sine'); }
      else if (e.k === 'blaze') { for (let i = 0; i < 14; i++) fx.bits.push({ x: e.x + R() * 20 - 10, y: e.y + R() * 12 - 6, z: 2, vx: R() * 16 - 8, vy: R() * 8 - 4, vz: 30 + R() * 50, t: .8, c: ['#ffb03a', '#e8641e', '#fff2b0'][i % 3], w: 2 }); burst(1500, .6, .4, .14, 'lowpass'); }
      else if (e.k === 'warded') { fx.glow.push({ k: 'ward', x: e.x, y: e.y, t: .3, T: .3, r: 5 }); if (R() < .4) tone(760 + R() * 300, 620, .12, .03, 'sine'); }
      else if (e.k === 'wail') { fx.wave.push({ x: e.x, y: e.y, r: e.r, t: 0, c: '#c9fff0' }); tone(880, 330, 1.1, .08, 'sine'); tone(932, 350, 1.1, .06, 'sine', .05); if (!(wailed > now - 25)) { wailed = now; say('The banshees wail, and the line shivers'); } }
      else if (e.k === 'spell') {
        const c = { ward: ['#ffb45c', '#f08a2c', '#fff3cf'], bind: ['#5df09a', '#17a35a', '#dcffe6'], light: ['#fff3cf', '#ffc36a', '#ffffff'] }[e.what]; fx.beam.push({ x0: e.x0, y0: e.y0, x1: e.x, y1: e.y, t: .5, T: .5, c }); bits(e.x, e.y, 34, c, 80);
        if (e.what === 'light') { fx.glow.push({ k: 'light', x: e.x, y: e.y, t: .9, T: .9, r: 46 }); if (!still()) shakeT = Math.max(shakeT, .12); } const of = e.to.side ? 'the ' + e.to.name.replace(/^(The|A house) /, '') : Names.the(e.to.name);
        say(e.what === 'ward' ? 'The Lodge raises a ward over ' + of : e.what === 'bind' ? 'Green roots take hold of ' + of : 'The Light falls on ' + of); tone(e.what === 'bind' ? 180 : 420, e.what === 'bind' ? 120 : 840, .6, .1, 'triangle'); tone(e.what === 'bind' ? 270 : 630, e.what === 'bind' ? 180 : 1260, .7, .06, 'sine', .08);
      }
      else if (e.k === 'loose') { if (R() < .5) burst(2600, 2, .07, .04, 'bandpass'); }
      else if (e.k === 'die') {
        const face = Math.cos((e.a || 0) - e.d) > 0;   // hit from behind, he goes down on his face
        fx.fall.push({ x: e.x, y: e.y, i: e.unit.art, a: e.a || 0, v: Math.floor(e.seed * 4) + 4 * worn(e.unit, e.mg), dir: A.dir8((e.a || 0) + (face ? 0 : Math.PI)), face: face ? 1 : 0, t: 0 }); const K = e.unit.k, zik = [2, 3, 4, 31, 32, 33, 54, 58, 82, 83, 84, 118, 119].includes(K.art); if (K.tank) { bits(e.x, e.y - 6, 70, ['#ffb03a', '#e8641e', '#456a70', '#d8a640', '#2b2f35'], 120); for (let i = 0; i < 26; i++) puff(e.x + R() * 34 - 17, e.y + R() * 20 - 10, 8 + R() * 14, R() * 20 - 10, R() * 10 - 8, 3 + R() * 2, 3 + R() * 2, .9, 9); fx.flash.push({ x: e.x, y: e.y - 6, a: -1.57, t: .2 }); shakeT = still() ? 0 : .35; burst(500, .6, .9, .5, 'lowpass'); } if (K.fire) { bits(e.x, e.y, 16, ['#ffb03a', '#e8641e', '#fff2b0'], 50); puff(e.x, e.y, 6, 2, -3, 2, 1.6, .7); } if (!K.dead && !K.bark && !K.tank) blood(e.x, e.y, e.a || 0, zik); bits(e.x, e.y, 11, K.dead ? K.art === 9 ? ['#d3cbb0', '#a39a80'] : K.ghost ? ['#e8f6f4', '#a3c2c8'] : ['#69cc58', '#36913e'] : zik ? ['#54301e', '#6b2a1c'] : ['#8b2a20', '#6e1a17'], 24);
        tone(e.unit.side ? 420 + R() * 160 : 210 + R() * 50, e.unit.side ? 180 : 95, .18, .035, 'sawtooth');
      } else if (e.k === 'dust') { bits(e.x, e.y, 12, ['#d6c375', '#94744a', '#7b5f3c'], 34); puff(e.x, e.y, 1, 3, -1, 1, .6, .5); }
      else if (e.k === 'star') { fx.flash.push({ x: e.x, y: e.y, a: 0, t: .05 }); bits(e.x, e.y, 9, ['#8fdcff', '#ffffff', '#3f8fd8'], 46); tone(900 + R() * 300, 300, .16, .03); }
      else if (e.k === 'wounded') { say(e.unit.name + (e.unit.side ? ', their captain,' : '') + ' is hit and carried off the field!'); shakeT = still() ? 0 : .2; tone(220, 110, .6, .1, 'sawtooth'); } else if (e.k === 'joins') say(e.unit.name + ' joins ' + Names.the(e.of.name)); else if (e.k === 'cry') { say(e.unit.side ? e.unit.name + ' calls their line back together!' : e.unit.name + ' calls to the line. Hold, and stand!'); horn(); }
      else if (e.k === 'chip') { bits(e.x, e.y, 16, ['#e8dfc8', '#b9b2a2', '#ffd98a'], 40); burst(5200, 6, .05, .08, 'bandpass'); }
      else if (e.k === 'stick') { if (fx.stuck.length < 260) fx.stuck.push({ x: e.x, y: e.y, l: R() * 2 - 1 }); }
      else if (e.k === 'clash') { if (R() < .8) puff(e.x + R() * 6 - 3, e.y + R() * 4 - 2, 3 + R() * 6, R() * 10 - 5, R() * 5 - 3, 1.3 + R(), .8 + R() * .9, .7, 2.6); if (R() < .6) bits(e.x, e.y - 4, 2, ['#fff3c4', '#dfe3e8'], 20); if (R() < .4) tone(1500 + R() * 1200, 900, .05, .03, 'square'); }
      else if (e.k === 'rout') { say(e.unit.side ? e.unit.name + ' ' + (e.unit.k.beast ? 'turn tail' : 'break and run') : e.unit.name + ' breaks! It may rally in the rear'); }
      else if (e.k === 'rally') { say(e.unit.name + ' rallies'); horn(); }
      else if (e.k === 'power') { say(e.say); if (e.unit.k.beast) { tone(90, 48, .7, .16, 'sawtooth'); burst(500, 1, .6, .14); } else horn(); }
      else if (e.k === 'tactic') { say(e.say); if (e.unit.k.beast) tone(130, 70, .5, .12, 'sawtooth'); else horn(); }
      else if (e.k === 'leads') say(e.unit.name + ' now leads ' + Names.the(e.of.name));
      else if (e.k === 'slain') { say(e.unit.name + ' is down!'); horn(); shakeT = still() ? 0 : .3; }
      else if (e.k === 'bolt') { fx.bolt.push({ x: e.x, y: e.y, t: .34, s: R() * 99 }); if (!still()) shakeT = .3; burst(3800, .5, .7, .5, 'lowpass'); tone(70, 32, .8, .3, 'sine'); bits(e.x, e.y, 40, ['#d6c375', '#94744a', '#e8fdff'], 90); for (let i = 0; i < 12; i++) puff(e.x + R() * 40 - 20, e.y + R() * 26 - 13, 2, R() * 14 - 7, R() * 8 - 4, 2, 2, .7); }
      else if (e.k === 'dig') { bits(e.x, e.y, 60, ['#7b5f3c', '#94744a', '#54411f', '#a99a7a'], e.up ? 110 : 60); for (let i = 0; i < 16; i++) puff(e.x + R() * 44 - 22, e.y + R() * 28 - 14, 1, R() * 20 - 10, R() * 10 - 5, 2.5, 2.2, .7); burst(260, .8, .7, .4); if (!still()) shakeT = .3; }
      else if (e.k === 'roar') { fx.wave.push({ x: e.x, y: e.y, r: e.r, t: 0 }); } else if (e.k === 'web') burst(1800, 1, .3, .12, 'bandpass');
      else if (e.k === 'rise') { bits(e.x, e.y, 10, ['#8fe070', '#36913e', '#54411f'], 50); let b = -1, bd = 20; fx.lie.forEach((l, i) => { const d = Math.hypot(l.x - e.x, l.y - e.y); if (d < bd) { bd = d; b = i; } }); if (b >= 0) fx.lie.splice(b, 1); }
      else if (e.k === 'beat') { fx.drum = 0; say(e.side ? 'Their drum quickens' : e.quick ? 'The drum quickens. Hit hard, and mind your backs' : 'The drum slows. Shields up'); }
      else if (e.k === 'still') { fx.wave.push({ x: e.x, y: e.y, r: 70, t: 0, c: '#ffe28a' }, { x: e.x0, y: e.y0, r: 40, t: 0, c: '#ffe28a' }); fx.glow.push({ k: 'light', x: e.x, y: e.y, t: .9, T: .9, r: 40 }); tone(523, 519, 1.4, .07, 'sine'); tone(784, 778, 1.5, .05, 'sine', .06); tone(1046, 1040, 1.2, .03, 'sine', .12); say(e.side ? 'A Keeper speaks, and ' + Names.the(e.to.name) + ' cannot move. Help them!' : 'Be still. ' + Names.The(e.to.name) + ' lower their weapons and wait'); }
      else if (e.k === 'bell') { fx.wave.push({ x: e.x, y: e.y, r: 80, t: 0, c: '#8fe070' }, { x: e.x, y: e.y, r: 44, t: 0, c: '#e8ffd8' }); tone(196, 194, 2.2, .1, 'sine'); tone(392, 389, 1.8, .05, 'sine', .05); say('A bell rings with nobody near it. ' + Names.The(e.unit.name) + ' stand up for one last fight'); }
      else if (e.k === 'hush') { tone(880, 876, 1.4, .05, 'sine'); say('The sand is falling slowly, and the enemy with it'); }
      else if (e.k === 'caught') { const n = Names.the(e.unit.name); say(e.unit.side ? (e.held ? 'Hammer and anvil! You have caught ' + n + ' between two companies' : 'You have hit ' + n + ' from behind') : (e.held ? 'The enemy has caught ' + n + ' between two companies. Help them!' : 'The enemy has hit ' + n + ' from behind')); if (e.unit.side) horn(); fx.wave.push({ x: S.mid(e.unit)[0], y: S.mid(e.unit)[1], r: 46, t: 0, c: e.unit.side ? '#ffe28a' : '#ff8a6a' }); }
      else if (e.k === 'steam') { tone(1180, 1120, .9, .06, 'square'); tone(885, 850, .9, .05, 'square', .03); say(e.side ? 'Their valves are open. The suits come on at full steam!' : 'Full steam! They hit harder now, and the boilers will not last'); }
      else if (e.k === 'hiss') { for (let i = 0; i < e.n; i++) puff(e.x + R() * 44 - 22, e.y + R() * 22 - 11, 8 + R() * 16, R() * 16 - 8, -2 - R() * 5, 2 + R() * 1.6, 1.4 + R(), .75); burst(4200, .7, .8, .16, 'highpass'); }
      else if (e.k === 'scald') { for (let i = 0; i < 26; i++) { const q = e.a + (R() - .5) * .62, v = 40 + R() * 70; puff(e.x + Math.cos(e.a) * 18, e.y + Math.sin(e.a) * 18, 9 + R() * 5, Math.cos(q) * v, Math.sin(q) * v, 1.8 + R() * 1.6, 1 + R() * .9, .85, 4); } burst(3600, .5, .9, .22, 'highpass'); }
      else if (e.k === 'lances') { horn(); if (!e.side) say('Lances down! Every knight goes for ' + Names.the(e.to.name)); }
      else if (e.k === 'horn') { horn(); setTimeout(horn, 700); if (!e.side) say('Three blasts. The pikes step aside and the Naru-Zhazra are loose!'); }
      else if (e.k === 'charge') { say(e.unit.name + ' charges'); horn(); }
    }
    if (shotsNow > 5 && !still()) shakeT = .16;
    S.ev.length = 0;
  }
  function fxStep(dt) {
    { const b = S.beats && (S.beats[0] || S.beats[1]); if (b && (fx.drum = (fx.drum || 0) - dt) <= 0) { fx.drum = b.quick ? .42 : 1.05; if (!S.over) tone(b.quick ? 92 : 74, 40, .2, .1, 'sine'); } }   // you can hear which pace they are keeping
    for (const u of S.units) if (u.k.fire && u.state !== 'gone' && !(u.under > 0)) for (const s of u.sol) if (R() < dt * .5) fx.bits.push({ x: s.x + R() * 4 - 2, y: s.y, z: 12, vx: R() * 6, vy: -2, vz: 24, t: .7, c: R() < .5 ? '#ffb03a' : '#e8641e', w: 1 });
    for (const f of fx.fall) { f.t += dt; if (f.t > .42) { fx.lie.push({ x: f.x + Math.cos(f.a) * 2, y: f.y + Math.sin(f.a) * 1.5, i: f.i, v: f.v, dir: f.dir, face: f.face }); f.done = 1; } }
    fx.fall = fx.fall.filter(f => !f.done);
    for (const p of fx.puff) { p.t += dt; const q = Math.exp(-2.1 * dt); p.vx = p.vx * q + 4.2 * (1 - q); p.vy = p.vy * q - 1.3 * (1 - q); p.x += p.vx * dt; p.y += p.vy * dt; p.z += dt * 1.6; }
    fx.puff = fx.puff.filter(p => p.t < p.life);
    for (const b of fx.bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 130 * dt; if (b.z < 0) { b.z = 0; b.vx = b.vy = 0; } } fx.bits = fx.bits.filter(b => b.t > 0);
    for (const b of fx.bolt) b.t -= dt; fx.bolt = fx.bolt.filter(b => b.t > 0); for (const w of fx.wave) w.t += dt; fx.wave = fx.wave.filter(w => w.t < .8); for (const l of [fx.glow, fx.beam]) for (let i = l.length; i--;) if ((l[i].t -= dt) <= 0) l.splice(i, 1);
    for (const w of S.webs) if (w.k === 'fire' && R() < dt * 26) fx.bits.push({ x: w.x + (R() - .5) * w.r * 1.7, y: w.y + (R() - .5) * w.r, z: 1, vx: R() * 8 - 2, vy: -1, vz: 30 + R() * 24, t: .5 + R() * .4, c: ['#ffb03a', '#e8641e', '#fff2b0'][R() * 3 | 0], w: R() < .5 ? 2 : 1 });
    for (const u of S.units) if (u.k.tank && u.sol[0]) { const s = u.sol[0], c = Math.cos(s.d), q = Math.sin(s.d); if (R() < dt * (u.moving ? 11 : 4)) puff(s.x - c * 20, s.y - q * 20, 46, 2 + R() * 3, -2, 1.6 + R(), 1.6 + R() * 1.4, .75, 7); }
    for (const u of S.units) if (u.k.steam && !u.k.cold && u.state !== 'gone' && !(u.under > 0)) for (const s of u.sol) if (R() < dt * (u.blast > 0 ? 9 : u.moving || u.contact ? 1.6 : .4)) puff(s.x - Math.cos(s.d) * 6, s.y - Math.sin(s.d) * 5, 30, R() * 4 - 1, -1.5, u.blast > 0 ? 2.2 : 1.3, 1.2 + R(), .7);
    for (const f of fx.flash) f.t -= dt; fx.flash = fx.flash.filter(f => f.t > 0);
  }

  // ---- drawing
  const boss = () => S.gen && !S.gen.down ? S.gen : null, rival = () => S.foe && !S.foe.down ? S.foe : null, leads = u => boss() && S.gen.with === u;
  const worn = (u, gun) => u.side || !u.kind ? 0 : Sim.suit(u.kind, u.kit, gun);   // kit shows on the soldiers
  function sprite(s) {
    const u = s.u, d = A.dir8(s.d), v = Math.floor(s.seed * 4) + 4 * worn(u, s.mg), at = (pose, f) => A.frame(Z, u.art, v, d, pose, f || 0);
    if (S.over && !u.side === (S.over === 'win') && u.state !== 'rout' && s.st !== 'walk' && s.st !== 'run') return at('cheer', Math.floor(now * 3 + s.seed * 6) % 2);
    if (u.k.tank) return s.flash !== undefined && S.t - s.flash < .26 ? at('fire') : at('walk', u.moving ? Math.floor(s.t * 6) % 6 : 0);
    if (u.k.spray) return s.flash !== undefined && S.t - s.flash < .55 ? at('fire') : u.moving || s.st === 'run' || s.st === 'walk' ? at('walk', Math.floor(s.t * 6) % 6) : at('idle');
    if (u.k.cast && s.st !== 'melee' && s.flash !== undefined && S.t - s.flash < .6) return at('cheer', 1);
    switch (s.st) {
      case 'walk': return at('walk', Math.floor(s.t * 7.5 * (s.pace || 1)) % 6);
      case 'run': return at('walk', Math.floor(s.t * 13) % 6);
      case 'melee': return at('melee', s.t < .14 ? 0 : s.t < .56 ? 1 : s.t < 1 ? 2 : 0);
      case 'reload': return s.flash !== undefined && S.t - s.flash < .24 ? at('fire') : u.side ? at(S.t - s.flash > 4 ? 'aim' : 'reload') : S.t - s.flash < .9 ? at('ready') : at('reload', Math.floor(s.t * 2.2) % 4);
      case 'aim': return at(s.mg || u.kind === 'foot' && u.k.gx && Sim.KIT.bayonet && (u.kneels === undefined ? (u.kneels = !!Sim.inSlot(u.kit, 'lock') && !u.kit.pistol) : u.kneels) && s.slot < u.k.files && u.sol.length > u.k.files ? 'kneel' : 'aim');
      case 'ready': return at('ready');
      default: return at('idle');
    }
  }
  // the frames a battle always needs, drawn a few at a time while the opening panel is up
  let queue = []; const line = () => { queue = []; const suits = new Map(); for (const u of S.units) { const k = worn(u); suits.set(u.art + '/' + k, [u.art, k]); } for (const c of [S.gen, S.foe]) if (c) suits.set('cap' + c.side, [c.u.art, c.look >> 2]); const arts = [...suits.values()]; for (const [pose, n] of [['idle', 1], ['walk', 6], ['aim', 1], ['kneel', 1], ['fire', 1], ['ready', 1], ['reload', 4], ['melee', 3], ['fall', 2], ['dead', 1]]) for (const [u, suit] of arts) { const own = u > 65 || u < 2 || u === 5 || u === 6 || u === 22 || u === 34 || u > 48 && u < 54, shoots = u > 65 ? u !== 68 && !!(suit >> 5 & 7) : own || [4, 8, 23, 24, 29, 33, 55, 61].includes(u); if ((pose === 'kneel' && u > 1 && u !== 66) || (pose === 'ready' && !own) || (!shoots && ['aim', 'fire', 'reload'].includes(pose))) continue; for (const d of own ? [6, 5, 7, 0, 4, 2] : [2, 1, 3, 0, 4, 6]) for (let v = 0; v < A.COUNT[u]; v++) for (let f = 0; f < n; f++) queue.push([u, v + 4 * suit, d, pose, f]); if (pose === 'idle') qn = queue.length; } for (const n of S.units) if (n.guns) for (const d of [6, 5, 7]) { const p = n.k.piece || 35, v = n.k.barrel || 0; queue.push([p, v, d, 'walk', 0], [p, v, d, 'fire', 0]); } if (S.gen) for (const [pose, n] of [['idle', 1], ['walk', 6]]) for (const d of [6, 5, 7, 0, 4]) for (let f = 0; f < n; f++) queue.push([22, S.gen.look, d, pose, f]); qi = 0; };
  let qi = 0, qz = 0, qn = 0;                               // qn: how many of them are for standing still, which come first
  function warm(ms) { if (qz !== Z) { qz = Z; qi = 0; } const t = performance.now(); if (qi < 60 || A.ground.work(ms * .6, cam.x, cam.y)) {} A.budget(Infinity); while (qi < queue.length && performance.now() - t < ms) A.frame(Z, ...queue[qi++]); }
  const box = (x, y, w, h) => g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w * U)), Math.max(1, Math.round(h * U)));   // sizes in half units of ground
  function dots(x0, y0, x1, y1, col, step, phase) { const D = Math.hypot(x1 - x0, y1 - y0); for (let d = phase || 0; d < D; d += step) { const p = scr(x0 + (x1 - x0) * d / D, y0 + (y1 - y0) * d / D), x = p[0] - X, y = p[1] - Y; g.fillStyle = '#2a1d10'; box(x - 1.5 * U, y - 1 * U, 5, 3.5); g.fillStyle = col; box(x - U * .9, y - U * .5, 3.8, 2); } }
  let X = 0, Y = 0;
  const pic = (c, x, y) => { if (T === 1) return g.drawImage(c, x, y); g.imageSmoothingEnabled = true; g.drawImage(c, x, y, Math.round(c.width * T), Math.round(c.height * T)); g.imageSmoothingEnabled = false; };   // scenery and smoke, brought up to the size of the figures
  const seen = (x, y, m) => x > -m * U && y > -m * U && x < vw + m * U && y < vh + m * 1.6 * U;
  function ring(p, k) { g.beginPath(); g.ellipse(Math.round(p[0] - X) + .5, Math.round(p[1] - Y) + .5, 5.6 * k * U, 3.2 * k * U, 0, 0, 7); g.stroke(); }
  // the light of the hour, and whatever is falling or drifting
  const SKY = { dusk: '#ffd3ae', dawn: '#ffd9c4', grey: '#b9c4cf', rain: '#aab8c6', night: '#93a2cf', mist: '#ccd6d2', gale: '#c6ccd0', snow: '#d3dfee', embers: '#f0d2bf', leaves: '#ffe6bd' };
  function light() {
    if (sky === 'clear') return; g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = SKY[sky]; g.fillRect(0, 0, vw, vh); g.restore();
    const T = calm ? 0 : now, h = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); }, on = (v, m) => ((v % m) + m) % m, w = vw + 80 * U, t = vh + 80 * U, area = Math.min(1.6, vw * vh / U / U / 160000);
    const drift = (n, vx, vy, f) => { for (let i = 0; i < n * area; i++) { const q = .6 + h(i, 3) * .8; f(on(h(i, 1) * w + vx * q * T * U - X, w) - 40 * U, on(h(i, 2) * t + vy * q * T * U - Y, t) - 40 * U, i, q); } };
    if (sky === 'rain') { g.fillStyle = '#dbe8f2'; g.globalAlpha = .34; drift(150, -60, 520, (x, y, i, q) => { for (let e = 0; e < 5; e++) g.fillRect(Math.round(x + e * .5 * U), Math.round(y - e * 3 * U * q), Math.max(1, U * .6), 3 * U * q); }); g.globalAlpha = .5; drift(46, 0, 0, (x, y, i) => { const p = (T * 1.7 + h(i, 5)) % 1; if (p < .3) { g.fillRect(Math.round(x - p * 9 * U), Math.round(y), 2 * U, Math.max(1, U * .6)); g.fillRect(Math.round(x + p * 9 * U), Math.round(y), 2 * U, Math.max(1, U * .6)); } }); }
    if (sky === 'snow') { g.fillStyle = '#ffffff'; g.globalAlpha = .85; drift(130, 14, 44, (x, y, i, q) => { const e = Math.max(1, Math.round(q * 1.5 * U)); g.fillRect(Math.round(x + Math.sin(T * 1.3 + i) * 5 * U), Math.round(y), e, e); }); }
    if (sky === 'leaves') drift(26, 34, 22, (x, y, i) => { g.fillStyle = ['#c8872e', '#a8562a', '#d9b04a'][i % 3]; const e = Math.sin(T * 4 + i * 2); g.fillRect(Math.round(x), Math.round(y + e * 4 * U), Math.max(1, Math.round((1.6 + e) * 1.6 * U)), Math.round(2 * U)); });
    if (sky === 'embers') drift(44, 16, -34, (x, y, i) => { g.globalAlpha = .4 + .6 * Math.abs(Math.sin(T * 3 + i)); g.fillStyle = i % 3 ? '#ff9a3c' : '#ffd98a'; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(1.3 * U)), Math.max(1, Math.round(1.3 * U))); });
    if (sky === 'mist' || sky === 'gale') { g.fillStyle = sky === 'mist' ? '#e4ece8' : '#e8dcc0'; const n = sky === 'mist' ? 11 : 7; for (let i = 0; i < n; i++) { const W = (150 + h(i, 4) * 170) * U, x = on(h(i, 1) * (vw + 2 * W) + (sky === 'mist' ? 7 : 60) * (.6 + h(i, 3)) * T * U - X, vw + 2 * W) - W, y = on(h(i, 2) * (vh + 200 * U) - Y, vh + 200 * U) - 100 * U; for (const [q, a] of [[1, .07], [.74, .08], [.46, .08]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(x, y, W * q, W * .2 * q, 0, 0, 7); g.fill(); } } }
    g.globalAlpha = 1;
  }
  const tip = () => { const o = setup.ground || {}; return { crossing: ' The stream is slow to wade, so hold the bridge.', brook: ' The stream is slow to wade, except at the ford.', gully: ' The stream is slow to wade, except at the ford.', hedges: ' Hedges slow a charge, and are good to stand behind.', walls: ' Stand close behind a wall and half their shots will miss.', farm: ' Walls slow a charge, and are good to stand behind.', palisade: ' They have thrown up a barricade.', barricades: ' The barricades are yours. Stand close behind them.', bogland: ' Bog slows everyone. Let them be the ones to cross it.', tarn: ' Water and bog slow everyone who goes through them.', pools: ' The pools slow everyone who goes through them.', pass: ' The way through is narrow.', ridge: ' Whoever holds the ridge shoots further.', terrace: ' They hold the high ground.', vale: ' There is high ground on both sides.', glade: ' Trees will stop musket balls, theirs and yours.', track: ' The woods are thick on both sides of the road.', boulders: ' There is plenty of rock to hide behind.', steading: ' The ruins will stop musket balls.' }[Sim.layOf(o)] || (Sim.LAND.stream ? (Sim.LAND.stream.over[0].bridge ? ' The stream is slow to wade, so hold the bridge.' : ' The stream is slow to wade, except at the ford.') : Sim.WALLS.length > 1 ? ' Stand close behind a wall and half their shots will miss.' : Sim.WET.length > 1 ? ' Water and bog slow everyone who goes through them.' : Sim.HILLS.some(q => q.h > 22) ? ' Muskets reach further from high ground.' : Sim.WOOD.length > 12 ? ' Trees will stop musket balls, theirs and yours.' : '') || (o.theme === 'city' ? ' The city is at your back.' : ''); };
  function draw() {
    X = left(); Y = topY(); if (shakeT > 0) { X += (R() * 2 | 0) * Math.ceil(U); Y += (R() * 2 | 0) * Math.ceil(U); }
    if (T === 1) { g.imageSmoothingEnabled = false; A.ground.draw(g, Z, X, Y, vw, vh); } else { g.save(); g.scale(T, T); g.imageSmoothingEnabled = true; A.ground.draw(g, B, X / T, Y / T, vw / T, vh / T); g.restore(); g.imageSmoothingEnabled = false; } A.budget(started && !paused ? 7 : 12); g.lineWidth = Math.max(1, U * .6);
    for (const b of fx.blood) { const p = scr(b.x, b.y), c = L.blood[b.g][b.v]; pic(c, Math.round(p[0] - X - c.width * T / 2), Math.round(p[1] - Y - c.height * T / 2)); }
    for (const b of fx.stuck) { const p = scr(b.x, b.y), x = Math.round(p[0] - X), y = Math.round(p[1] - Y); if (!seen(x, y, 20)) continue; g.fillStyle = '#6b4a2c'; for (let i = 0; i < 7; i++) box(x + b.l * i * U * .4, y - i * U, 1, 1); g.fillStyle = '#efe6d2'; box(x + b.l * 3 * U - U, y - 9 * U, 2.5, 3); }
    g.fillStyle = '#241f1040'; for (const b of fx.lie) { const p = scr(b.x, b.y); g.beginPath(); g.ellipse(p[0] - X, p[1] - Y + U, 9 * U, 3.2 * U, 0, 0, 7); g.fill(); }
    for (const b of fx.lie) { const p = scr(b.x, b.y), x = Math.round(p[0] - X), y = Math.round(p[1] - Y); if (seen(x, y, 40)) A.paint(g, A.frame(Z, b.i, b.v, b.dir, 'dead', b.face), x, y); }
    for (const w of S.webs) if (w.k) {
      const p = scr(w.x, w.y), x = p[0] - X, y = p[1] - Y, r = w.r * Z; if (w.k === 'fire') { for (const [c, q, a] of [['#1c1410', 1, .4], ['#e8641e', .86, .3], ['#ffb03a', .55, .34]]) { g.fillStyle = c; g.globalAlpha = a * Math.min(1, w.t); g.beginPath(); g.ellipse(x, y, r * q, r * q * .62, 0, 0, 7); g.fill(); } for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * (.2 + (i * 37 % 10) / 14), h = (5 + 4 * Math.sin(now * 9 + i * 2)) * U * Math.min(1, w.t), fx0 = x + Math.cos(a) * d, fy = y + Math.sin(a) * d * .6; for (const [c, k] of [['#e8641e', 1], ['#ffb03a', .66], ['#fff2b0', .34]]) { g.globalAlpha = .9; g.fillStyle = c; g.beginPath(); g.moveTo(fx0 - 2.6 * U * k, fy); g.quadraticCurveTo(fx0 - U * k, fy - h * k, fx0 + Math.sin(now * 7 + i) * U, fy - h * 1.7 * k); g.quadraticCurveTo(fx0 + 2 * U * k, fy - h * k, fx0 + 2.6 * U * k, fy); g.fill(); } } g.globalAlpha = 1; continue; }
      const l = w.of && w.of.sol.length ? w.of.sol : []; g.lineWidth = Math.max(1, U * .9); for (let i = 0; i < l.length; i++) { const s = l[i], q = scr(s.x, s.y), a = q[0] - X, b = q[1] - Y, m = (s.u.k.size ? 2 : 1) * U; g.globalAlpha = Math.min(1, w.t); for (let j = 0; j < 4; j++) { const e = j * 1.57 + s.seed * 6, cx = a + Math.cos(e) * 8 * m, cy = b + Math.sin(e) * 4.6 * m; g.strokeStyle = j % 2 ? '#17803f' : '#4fd98a'; g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx, cy - 6 * m, a - Math.cos(e) * 5 * m, b - 3 * m, a + Math.sin(now * 2 + j) * 2 * m, b - (7 + j) * m); g.stroke(); } } g.globalAlpha = 1;
    } else {                               // webs lie on the grass, and marks show where something is about to land
      const p = scr(w.x, w.y), x = p[0] - X, y = p[1] - Y, r = w.r * Z; g.strokeStyle = '#eef8f2'; g.globalAlpha = Math.min(.75, w.t / 3); g.lineWidth = Math.max(1, U * .6); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .62); } for (const q of [.3, .55, .8, 1]) for (let i = 0; i <= 9; i++) { const a = i / 9 * 6.283, m = a - 6.283 / 18; if (!i) g.moveTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * .62 * q); else g.quadraticCurveTo(x + Math.cos(m) * r * q * .82, y + Math.sin(m) * r * .62 * q * .82, x + Math.cos(a) * r * q, y + Math.sin(a) * r * .62 * q); } g.stroke(); g.globalAlpha = 1;
    }
    for (const m of S.marks) {
      const p = scr(m.x, m.y), x = p[0] - X, y = p[1] - Y, r = m.r * Z, q = 1 - m.t / m.T, c = { storm: ['#8fe6ff', '#e8fdff'], dive: ['#e0a24a', '#ffe6a8'], web: ['#bff5e2', '#ffffff'], dig: ['#a8763a', '#ffe6a8'], rock: ['#9aa08c', '#f1efe0'], fire: ['#ff7a28', '#ffe08a'] }[m.k], jig = m.k === 'dive' || m.k === 'dig' ? (R() - .5) * 3 * U : 0;
      g.fillStyle = c[0]; g.globalAlpha = .16 + q * .22; g.beginPath(); g.ellipse(x + jig, y, r, r * .66, 0, 0, 7); g.fill(); g.globalAlpha = .95; g.strokeStyle = c[1]; g.lineWidth = Math.max(2, U * 1.4); g.setLineDash([5 * U, 4 * U]); g.lineDashOffset = -now * 26 * U; g.beginPath(); g.ellipse(x + jig, y, r, r * .66, 0, 0, 7); g.stroke(); g.setLineDash([]); g.beginPath(); g.ellipse(x + jig, y, r * q, r * .66 * q, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
    }
    for (const w of fx.wave) { const p = scr(w.x, w.y), q = w.t / .8; g.strokeStyle = w.c || '#fff3c4'; g.globalAlpha = (1 - q) * .8; g.lineWidth = U * 2.4; g.beginPath(); g.ellipse(p[0] - X, p[1] - Y, w.r * Z * q, w.r * Z * q * .66, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
    const u = S.units[sel], mine = u && !u.side && u.sol.length && u.state !== 'gone';
    if (mine && u.state !== 'rout') {                       // reach of the muskets, and marks under the chosen men
      const r = S.reach(u); g.fillStyle = '#fff3c4'; g.globalAlpha = .7;
      for (let a = -1.05; a <= 1.05; a += .045) { const p = scr(u.x + Math.cos(u.f + a) * r, u.y + Math.sin(u.f + a) * r); box(p[0] - X, p[1] - Y, 3.5, 1.5); }
      g.globalAlpha = .9; g.strokeStyle = '#fff3c4'; for (const s of u.sol) ring(scr(s.x, s.y), u.k.size ? 1.9 : 1); g.globalAlpha = 1;
    }
    for (const n of S.units) if (n.k.boss && !(n.under > 0)) for (const s of n.sol) { const p = scr(s.x, s.y); g.fillStyle = '#ffc93c'; g.globalAlpha = .28; g.beginPath(); g.ellipse(p[0] - X, p[1] - Y, 9 * U * (n.k.size ? 2 : 1), 5 * U * (n.k.size ? 2 : 1), 0, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#ffd75e'; g.lineWidth = Math.max(1, U); ring(p, n.k.size ? 2.5 : 1.25); }   // the leader stands in a ring of gold
    if (boss()) { const n = S.gen, p = scr(n.x, n.y); g.fillStyle = '#5fd0d0'; g.globalAlpha = .2; g.beginPath(); g.ellipse(p[0] - X, p[1] - Y, 11 * U, 5.6 * U, 0, 0, 7); g.fill(); g.globalAlpha = .9; g.strokeStyle = '#a8f0ea'; g.lineWidth = Math.max(1, U * .7); ring(p, 1.9); if (mine && leads(u)) { g.globalAlpha = .5; g.setLineDash([4 * U, 5 * U]); g.beginPath(); g.ellipse(p[0] - X, p[1] - Y, (S.gen.fx.reach || 125) * Z, (S.gen.fx.reach || 125) * Z * .8, 0, 0, 7); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; }
    if (rival()) { const p = scr(S.foe.x, S.foe.y); g.fillStyle = '#d8452f'; g.globalAlpha = .22; g.beginPath(); g.ellipse(p[0] - X, p[1] - Y, 11 * U, 5.6 * U, 0, 0, 7); g.fill(); g.globalAlpha = .9; g.strokeStyle = '#ff9a7a'; g.lineWidth = Math.max(1, U * .7); ring(p, 1.9); g.globalAlpha = 1; }
    const list = [], shade = (x, y, w, h) => { const p = scr(x, y); if (!seen(p[0] - X, p[1] - Y, 60)) return; g.beginPath(); g.ellipse(p[0] - X + U, p[1] - Y - .5 * U, w * U, h * U, 0, 0, 7); g.fill(); }; g.fillStyle = '#2a25125c';
    for (const n of S.units) { if (n.state === 'gone' || n.under > 0) continue; for (const s of n.sol) { n.k.fly && n.k.size ? shade(s.x + 1, s.y + 1, 15, 5) : shade(s.x + 1, s.y, n.k.size ? n.k.size * 2.7 : 6, n.k.size ? n.k.size * 1.05 : 2.4); list.push({ y: s.y, s }); } }
    for (const n of S.units) if (n.guns) for (const o of n.guns) { shade(o.x + 1, o.y, 14, 5); list.push({ y: o.y, x: o.x, gun: o, art: n.k.piece || 35, kit: n.k.barrel || 0 }); }
    if (boss()) { shade(S.gen.x + 1, S.gen.y, 11, 4.2); list.push({ y: S.gen.y, s: S.gen }); } if (rival()) { shade(S.foe.x + 1, S.foe.y, 11, 4.2); list.push({ y: S.foe.y, s: S.foe }); }
    for (const t of TREES) shade(t[0] + 7, t[1] + 1, 27, 11); for (const t of Sim.WOOD) shade(t.x + 7, t.y + 1, 27, 11); for (const o of ROCKS) shade(o.x + 4, o.y + 3, o.r * 2.3, o.r * .9);
    const shed = { cottage: [29, 9], ruin: [27, 8], hay: [11, 4], boat: [23, 5], statue: [16, 6], menhir: [7, 3], log: [14, 4], grave: [4, 2], stone: [6, 3], hedge: [7, 3.4], crate: [7, 3.4] }; for (const b of BITS) shade(b.x + 3, b.y, ...shed[b.k]);
    if (mine) { let px = u.x, py = u.y; if (drag && drag.path && drag.u === sel) {} else if (u.state === 'attack' && u.target) { const m = S.mid(u.target); dots(px, py, m[0], m[1], '#ff8a5a', 7, (now * 10) % 7); } else for (const q of u.path) { dots(px, py, q[0], q[1], '#fff3c4', 7); px = q[0]; py = q[1]; } }
    for (const f of fx.fall) list.push({ y: f.y, f });
    ROCKS.forEach((o, i) => list.push({ y: o.y + 2, c: L.rocks[i], x: o.x }));
    { const Q = BITS.length && A.stuff(B); for (const b of BITS) list.push({ y: b.y + (b.r > 12 ? 5 : 1), c: Q[b.k][b.v % Q[b.k].length], x: b.x, big: 1, see: b.r > 20 && S.units.some(u => u.sol.some(s => Math.abs(s.x - b.x) < 26 && s.y < b.y && s.y > b.y - 40)) }); }
    for (const t of TREES) list.push({ y: t[1], c: L.trees[t[2]], x: t[0] }); for (const t of Sim.WOOD) list.push({ y: t.y, c: L.trees[t.k], x: t.x, see: S.units.some(u => u.sol.some(s => Math.abs(s.x - t.x) < 24 && s.y < t.y && s.y > t.y - 46)) }); for (const q of PROPS) list.push({ y: q.y, prop: q.c[B], x: q.x });
    for (const n of S.units) if (n.sol.length && n.state !== 'gone' && n.state !== 'rout' && !n.k.boss && !n.k.few) { let b = n.sol[0]; for (const s of n.sol) if (Math.abs(s.slot - n.k.files * 1.5) < Math.abs(b.slot - n.k.files * 1.5)) b = s; list.push({ y: b.y - .1, flag: !n.side ? n.art > 65 ? Sim.race.flag || 110 + (n.kit.dye || 0) : 40 + n.art : n.k.beast ? 13 : n.flag || (S.units.find(o => o.side && o.flag) || n).flag || (n.art < 80 ? n.art : (Sim.PEOPLES[Sim.CLAN[n.kind]] || {}).flag || { zik: 3, sea: 11 }[Sim.CLAN[n.kind]]), x: b.x }); }
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      const q = o.s || o.f || o, p = scr(q.x, q.y), x = Math.round(p[0] - X), y = Math.round(p[1] - Y); if (o.prop) { if (x + o.prop.width * T > 0 && x - o.prop.width * T < vw && y + 90 * U > 0 && y - o.prop.height * T < vh) pic(o.prop, x - Math.round(o.prop.ax * T), y - Math.round(o.prop.ay * T)); continue; } if (!seen(x, y, 100)) continue;
      if (o.s) { const u = o.s.u, gh = u.k && u.k.ghost, lift = gh && u.k.fly ? Math.round((5 + Math.sin(now * 2.4 + o.s.seed * 9) * 2) * U) : 0; if (gh) g.globalAlpha = .66 + .14 * Math.sin(now * 3 + o.s.seed * 20); A.paint(g, sprite(o.s), x, y - lift); if (gh) g.globalAlpha = 1; }
      else if (o.gun) A.paint(g, A.frame(Z, o.art, o.kit, A.dir8(o.gun.d), S.t - o.gun.fired < .3 ? 'fire' : 'walk', S.t - o.gun.fired < .3 ? 0 : Math.floor(o.gun.roll / 1.2) % 6), x, y);
      else if (o.f) { const f = o.f, k = Math.min(1, f.t / .34) * Z; A.paint(g, f.t < .32 ? A.frame(Z, f.i, f.v, f.dir, 'fall', f.face * 2 + (f.t < .13 ? 0 : 1)) : A.frame(Z, f.i, f.v, f.dir, 'dead', f.face), Math.round(x + Math.cos(f.a) * k * 2), Math.round(y + Math.sin(f.a) * k * 1.5)); }
      else if (o.c) { if (o.see) g.globalAlpha = .5; pic(o.c, x - Math.round(o.c.ax * T), y - Math.round(o.c.ay * T)); g.globalAlpha = 1; }
      else { const c = A.flag(B, o.flag, (Math.floor(now * 9.5) + o.flag * 5) % 12); if (c) pic(c, x - Math.round(2 * U) - Math.round(c.ax * T), y - Math.round(2 * U) - Math.round(c.ay * T)); }
    }
    light();
    for (const n of S.units) if (n.k.steam && n.sol.length && n.state !== 'gone' && !(n.under > 0)) for (const s of n.sol) {   // the gauge: a copper ring that empties, and glows when the valves are open
      const p = scr(s.x, s.y), x = p[0] - X, y = p[1] - Y, q = (n.steam === undefined ? 100 : n.steam) / 100; if (!seen(x, y, 30)) continue; g.lineWidth = Math.max(1, U); g.globalAlpha = .5; g.strokeStyle = '#1b1410'; g.beginPath(); g.ellipse(x, y, 10 * U, 5 * U, 0, 0, 7); g.stroke(); g.globalAlpha = .95; g.strokeStyle = n.blast > 0 ? '#fff0c0' : q > .25 ? '#e08a52' : '#ff4a2a'; if (q > .01) { g.beginPath(); g.ellipse(x, y, 10 * U, 5 * U, 0, Math.PI / 2, Math.PI / 2 + q * Math.PI * 2); g.stroke(); } g.globalAlpha = 1;
    }
    for (const n of S.units) if (n.still > 0 && n.state !== 'gone') {   // told to be still: a gold ring round the feet, and a gold band over the eyes
      const a = Math.min(1, n.still); g.lineWidth = Math.max(1, U * .8); for (const s of n.sol) { const p = scr(s.x, s.y), x = p[0] - X, y = p[1] - Y, m = n.k.size ? 1.7 : 1, q = 1 + .12 * Math.sin(now * 3 + s.seed * 6); if (!seen(x, y, 30)) continue; g.globalAlpha = a * .85; g.strokeStyle = '#ffd75e'; g.beginPath(); g.ellipse(x, y, 6.4 * U * m * q, 3 * U * m * q, 0, 0, 7); g.stroke(); g.globalAlpha = a * (.6 + .4 * Math.sin(now * 5 + s.seed * 9)); g.fillStyle = '#fff1b4'; const h = (n.k.saddle ? 33 : n.k.size ? 30 : 23) * U; g.fillRect(Math.round(x - U), Math.round(y - h - U * 2), Math.ceil(2 * U), Math.ceil(2 * U)); g.fillRect(Math.round(x - 3 * U), Math.round(y - h - U * .5), Math.ceil(6 * U), Math.max(1, Math.round(U * .7))); } g.globalAlpha = 1;
    }
    for (const n of S.units) if (n.ward > 0 && n.state !== 'gone' && n.sol.length) {   // a ward: a low dome of orange light over the company
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const s of n.sol) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); } const p = scr((x0 + x1) / 2, (y0 + y1) / 2), x = p[0] - X, y = p[1] - Y, w = ((x1 - x0) / 2 + 13) * Z, h = ((y1 - y0) / 2 + 9) * Z, up = 22 * Z, a = Math.min(1, n.ward / 1.5) * (.8 + .2 * Math.sin(now * 5));
      const f = g.createLinearGradient(0, y - up, 0, y + h); f.addColorStop(0, '#ffc36a55'); f.addColorStop(.6, '#f08a2c1c'); f.addColorStop(1, '#f08a2c3c'); g.globalAlpha = a; g.fillStyle = f; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI); g.ellipse(x, y, w, h + up * .7, 0, Math.PI, 6.2832); g.fill(); g.strokeStyle = '#ffcf86'; g.lineWidth = Math.max(1, U * .8); g.stroke(); g.globalAlpha = a * .5; for (const q of [-.5, 0, .5]) { g.beginPath(); g.ellipse(x + w * q * .4, y, w * Math.abs(q || .001) * 1.2, h + up * .7, 0, Math.PI, 6.2832); g.stroke(); } g.globalAlpha = 1;
    }
    for (const b of fx.glow) { const p = scr(b.x, b.y), x = p[0] - X, y = p[1] - Y, q = b.t / b.T; if (b.k === 'ward') { g.globalAlpha = q; g.strokeStyle = '#ffe0a8'; g.lineWidth = Math.max(1, U); g.beginPath(); g.arc(x, y - 9 * U, (9 - q * 4) * U, 0, 7); g.stroke(); } else { const r = b.r * Z * (1.1 - q * .3); for (const [c, w, a] of [['#ffb45c', 1, .22], ['#ffe0a0', .62, .3], ['#ffffff', .3, .5]]) { g.globalAlpha = a * q; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * w, r * w * .64, 0, 0, 7); g.fill(); g.fillRect(x - r * w * .32, y - r * 5, r * w * .64, r * 5); } } g.globalAlpha = 1; }
    for (const b of fx.beam) { const p = scr(b.x0, b.y0), e = scr(b.x1, b.y1), q = b.t / b.T, n = 26, mx = (p[0] + e[0]) / 2, my = (p[1] + e[1]) / 2 - Math.hypot(e[0] - p[0], e[1] - p[1]) * .3; for (let i = 0; i < n; i++) { const t = i / n * (1.5 - q), k = 1 - t; if (t > 1) break; g.globalAlpha = q * (.4 + t * .6); g.fillStyle = b.c[i % 3]; box(k * k * p[0] + 2 * k * t * mx + t * t * e[0] - X + Math.sin(i * 1.7 + now * 20) * 3 * U, k * k * (p[1] - 26 * U) + 2 * k * t * my + t * t * e[1] - Y + Math.cos(i * 2.3) * 3 * U, 2.6, 2.6); } g.globalAlpha = 1; }
    for (const b of S.shots) {                              // balls streak, arrows arc
      const t = 1 - b.t / b.T, x = b.x0 + (b.x1 - b.x0) * t, y = b.y0 + (b.y1 - b.y0) * t, z0 = height(b.x0, b.y0) + 8, z1 = height(b.x1, b.y1) + 5, z = z0 + (z1 - z0) * t;
      if (b.shell) { const D = Math.hypot(b.x1 - b.x0, b.y1 - b.y0), at = q => [(b.x0 + (b.x1 - b.x0) * q) * Z - X, (b.y0 + (b.y1 - b.y0) * q - z0 - (z1 - z0) * q - Math.sin(q * Math.PI) * D * (b.high ? .62 : b.flat ? .05 : b.stone || b.hand ? .4 : .26)) * Z - Y]; g.fillStyle = '#2a251266'; g.beginPath(); g.ellipse(x * Z - X, (y - height(x, y)) * Z - Y, 4 * U, 1.8 * U, 0, 0, 7); g.fill(); for (let i = b.stone ? 0 : 7; i > 0; i--) { const p = at(Math.max(0, t - i * .018)); g.globalAlpha = .5 - i * .06; g.fillStyle = '#efe9da'; box(p[0] - U, p[1] - U, 3, 3); } g.globalAlpha = 1; const p = at(t); g.fillStyle = b.stone ? '#565a4c' : b.oil ? '#8a5a24' : '#17130f'; g.beginPath(); g.arc(p[0], p[1], (b.stone ? 5 : b.high ? 3.4 : b.hand ? 2 : 2.6) * U, 0, 7); g.fill(); g.fillStyle = b.stone ? '#8f957f' : '#ffb03a'; box(p[0] - U * (b.stone ? 2 : .4), p[1] - 3 * U, b.stone ? 4 : 1.6, b.stone ? 3 : 1.6); }
      else if (b.star || b.spin) {
        const D = Math.hypot(b.x1 - b.x0, b.y1 - b.y0), at = q => [(b.x0 + (b.x1 - b.x0) * q) * Z - X, (b.y0 + (b.y1 - b.y0) * q - z0 - (z1 - z0) * q - Math.sin(q * Math.PI) * D * .22) * Z - Y];
        if (b.star) { for (let i = 9; i >= 0; i--) { const p = at(Math.max(0, t - i * .02)), w = i ? 4.4 - i * .4 : 5; g.globalAlpha = i ? .7 - i * .06 : 1; g.fillStyle = b.star === 2 ? (i > 4 ? (b.x0 * 7 & 1 ? '#17a35a' : '#dc7420') : i ? (b.x0 * 7 & 1 ? '#8ff7b8' : '#ffc36a') : '#ffffff') : i > 4 ? '#3f8fd8' : i ? '#8fdcff' : '#ffffff'; box(p[0] - w * U / 4, p[1] - w * U / 4, w / 1.4, w / 1.4); } g.globalAlpha = 1; }
        else { const p = at(t), a = S.t * 19 + b.x0, c = Math.cos(a), n = Math.sin(a); g.fillStyle = '#6b4a2c'; for (let i = -4; i < 5; i++) box(p[0] + c * i * U * .7, p[1] + n * i * U * .7, 1.1, 1.1); g.fillStyle = '#e6ebf0'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i % 2; j++) box(p[0] + c * (2 + j) * U * .7 - n * i * U * .6, p[1] + n * (2 + j) * U * .7 + c * i * U * .6, 1, 1); }
      } else if (b.arrow) { const D = Math.hypot(b.x1 - b.x0, b.y1 - b.y0), lift = Math.sin(t * Math.PI) * D * .28, dz = Math.cos(t * Math.PI) * D * .28 * Math.PI / D, ax = Math.cos(b.a), ay = Math.sin(b.a) - dz, l = Math.hypot(ax, ay), n = 13 * U; for (let i = 0; i < n; i++) { const e = i / n; g.fillStyle = e < .28 ? '#efe6d2' : e > .84 ? '#eef3f8' : '#4a3019'; box(x * Z + ax / l * i - X, (y - z - lift) * Z + ay / l * i - Y, e < .24 ? 2 : 1, 1); } }
      else for (let i = 0; i < 20 * U; i++) { const e = i / 20 / U; g.fillStyle = e < .25 ? '#fffbe6' : e < .6 ? '#ffe08a' : '#e8a94a'; const w = e < .25 ? 1.5 : e < .6 ? 1 : .5; box(x * Z - Math.cos(b.a) * i - X, (y - z) * Z - Math.sin(b.a) * i - Y, w, w); }
    }
    for (const f of fx.flash) {
      const z = height(f.x, f.y) + 8.4, x = Math.round(f.x * Z - X), y = Math.round((f.y - z) * Z - Y), c = Math.cos(f.a), s = Math.sin(f.a) * .85;
      g.fillStyle = '#ffd15c'; for (const [w, a] of [[19, .1], [13, .14], [8, .2]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(x, y + 12 * U, w * U, w * .8 * U, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
      for (let i = 0; i < 16 * U; i++) { const e = i / 16 / U, w = (e < .12 ? 3 : e < .45 ? 5 : e < .62 ? 3.4 : e < .85 ? 2 : 1) * (.8 + R() * .4); g.fillStyle = e < .38 ? '#fffdf0' : e < .62 ? '#ffe45e' : '#ff9a2e'; box(x + c * i - w * U / 2, y + s * i - w * U / 2, w, w); }
      g.fillStyle = '#ffd15c'; for (const q of [-1, 1]) for (let i = 2 * U; i < 7 * U; i++) box(x + c * 3 * U - s * q * i, y + s * 3 * U + c * q * i, .6, .6);
    }
    for (const b of fx.bolt) { const p = scr(b.x, b.y), x0 = p[0] - X, y0 = p[1] - Y; g.globalAlpha = Math.min(1, b.t * 6); for (const [c, w] of [['#5fd8ff', 5], ['#f4feff', 2]]) { g.strokeStyle = c; g.lineWidth = w * U; g.beginPath(); g.moveTo(x0, y0); for (let i = 1; i < 14; i++) g.lineTo(x0 + Math.sin(b.s + i * 7.3) * 9 * U + i * 2 * U, y0 - i * 20 * U); g.stroke(); } g.fillStyle = '#c8f6ff'; g.globalAlpha *= .3; g.beginPath(); g.ellipse(x0, y0, 34 * Z, 22 * Z, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    for (const b of fx.bits) { const p = scr(b.x, b.y); g.fillStyle = b.c; box(p[0] - X, p[1] - b.z * Z - Y, b.w * .8, b.w * .8); }
    for (const p of fx.puff) { const q = p.t / p.life, r = Math.min(15, Math.max(0, Math.floor((p.r + q * p.grow) * 1.9 - 2))), c = L.smoke[r][p.v], s = scr(p.x, p.y); g.globalAlpha = p.a * (q < .15 ? 1 : Math.pow(1 - q, 1.1)) * .8; pic(c, Math.round(s[0] - X - c.width * T / 2), Math.round(s[1] - p.z * Z - Y - c.height * T / 2)); }
    g.globalAlpha = 1;
    if (drag && drag.path) {                                // the order being drawn
      let p = [S.units[drag.u].x, S.units[drag.u].y]; if (drag.foe) { const m = S.mid(drag.foe); dots(p[0], p[1], m[0], m[1], '#ff8a5a', 6); g.strokeStyle = '#ff6a3a'; g.lineWidth = Math.max(1, U); for (const s of drag.foe.sol) ring(scr(s.x, s.y)); }
      else { for (const q of drag.path) { dots(p[0], p[1], q[0], q[1], '#fff', 6); p = q; } const q = scr(p[0], p[1]), a = q[0] - X, b = q[1] - Y; g.fillStyle = '#2a1d10'; box(a - 12 * U, b - 2 * U, 24, 4); box(a - 2 * U, b - 10 * U, 4, 20); g.fillStyle = '#fff'; box(a - 11 * U, b - U, 22, 2); box(a - U, b - 9 * U, 2, 18); }
    }
    const m = 15 * dpr / K; for (const n of S.units) if (n.side && n.sol.length && n.state !== 'gone' && n.state !== 'rout') {   // where unseen enemies are
      const e = S.mid(n), x = e[0] * Z - X, y = e[1] * Z - Y; if (x > 0 && x < vw && y > 0 && y < vh) continue;
      const a = Math.max(m, Math.min(vw - m, x)), b = Math.max(m, Math.min(vh - m, y)), t = Math.atan2(y - b, x - a); g.save(); g.translate(a, b); g.rotate(t); for (const [col, k] of [['#2a1d10', 11], ['#d8452f', 7.5]]) { const v = k * dpr / K; g.fillStyle = col; g.beginPath(); g.moveTo(v, 0); g.lineTo(-v * .7, -v); g.lineTo(-v * .7, v); g.fill(); } g.restore();
    }
  }

  // ---- panels and buttons
  // One card, for the chosen unit. Tapping it goes to the next one.
  function look(i) { sel = i; follow = true; audio(); const u = S.units[i], x = u.x * Z - left(), y = u.y * Z - topY(); if (x < 20 || y < 20 || x > vw - 20 || y > vh - 100) { cam.x = u.x; cam.y = u.y - 40; pin(); } hud(); }
  const next = () => { for (let k = 1; k <= OURS; k++) { const i = (sel + k) % OURS; if (S.units[i].state !== 'gone' || k === OURS) return look(i); } };
  let shown = -1;
  function cards() {
    $('cards').innerHTML = ''; shown = -1; const b = document.createElement('button'); b.className = 'card on'; b.id = 'card'; const c = document.createElement('canvas'); c.width = c.height = 44;
    b.append(c, document.createElement('b'), document.createElement('span')); b.onclick = next; $('cards').append(b);
  }
  // a head and shoulders for a card, from the largest drawing
  const POLES = { 113: 114, 117: 114, 124: 114, 36: 40, 38: 43, 39: 43, 45: 43, 85: 86, 106: 107 };   // whoever carries something longer than a man is measured against somebody who does not
  function portrait(c, art, suit, v) { if (art === 67 && (suit >> 8 & 3) === 2) suit -= 512; if (art === 51 || art === 64 || art === 65 || art === 69 || art === 91 || art > 144 && art < 148 || art === 125 || art === 121 || art === 122 || art === 123) { A.budget(Infinity); const f = A.frame(8, art, 4 * (suit || 0) + (v || 0), 1, 'idle', 0), k = Math.min(84 / f.w, 84 / f.h) * (art === 91 || art === 123 ? 1.5 : 1); c.canvas.width = c.canvas.height = 88; c.imageSmoothingEnabled = true; return c.drawImage(f.c, f.x, f.y, f.w, f.h, 44 - f.w * k / 2, 46 - f.h * k / 2, f.w * k, f.h * k); } A.budget(Infinity); const f = A.frame(16, art, 4 * (suit || 0) + (v || 0), 1, 'idle', 0), b = A.frame(16, art, (v || 0) + 4 * ((suit || 0) & ~2097151), 1, 'idle', 0), horse = art === 67 || art === 6 || art === 22 || art === 23; c.canvas.width = c.canvas.height = 88; c.imageSmoothingEnabled = false; c.drawImage(f.c, f.x, f.y, f.w, f.h, 42 - f.ox - (horse ? 6 : 0), (horse ? 6 : 4) - f.oy + ((POLES[art] ? A.frame(16, POLES[art], 1, 1, 'idle', 0) : b).oy + ({ 124: 32, 117: 26 }[art] || 0)), f.w, f.h); }
  const mood = u => u.state === 'gone' ? (u.fled ? 'gone' : 'all down') : u.state === 'rout' ? 'running' : u.contact ? u.caught > 1 ? 'hit from behind' : u.caught ? 'hit from the side' : 'fighting' : u.morale > 66 ? 'steady' : u.morale > 40 ? 'wavering' : 'shaken';
  function hud() {
    { const u = S.units[sel], b = $('card'), t = u.state === 'gone' ? mood(u) : (u.k.tank ? 'hull ' + Math.ceil(u.sol[0].hp / u.k.hp * 100) + '%' + (u.contact ? ', fighting' : '') : u.sol.length + (u.k.cast ? ' mages, ' : u.kind === 'brutes' ? Sim.race.i ? ' strong, ' : u.sol.length > 1 ? ' trolls, ' : ' troll, ' : u.k.dead || u.k.few ? ' strong, ' : ' men, ') + mood(u)) + (u.k.steam && u.state !== 'gone' && u.state !== 'rout' ? ', steam ' + Math.round(u.steam === undefined ? 100 : u.steam) + '%' + (u.filling ? ' and filling' : '') : '') + (leads(u) ? ', with ' + S.gen.name : u.state === 'rout' || u.state === 'gone' ? '' : (q => q ? '. ' + q[0] : '')(Sim.strengths(u.k0 || u.k)[0]));
      if (shown !== sel) { shown = sel; const c = b.firstChild.getContext('2d'); portrait(c, u.art, worn(u)); b.children[1].textContent = u.name; b.setAttribute('aria-label', u.name + ', go to the next unit'); }
      b.classList.toggle('bad', u.state === 'rout' || u.morale < 40 || u.state === 'gone'); if (b.lastChild.textContent !== t) b.lastChild.textContent = t; }
    { const b = S.units.find(u => u.k.boss), e = $('boss'); e.hidden = !b; if (b) { const h = b.sol[0] ? b.sol[0].hp / b.k.hp : 0; e.firstElementChild.textContent = b.name; e.querySelector('i i').style.width = h * 100 + '%'; e.classList.toggle('down', !h); } }
    const u = S.units[sel], dead = u.state === 'gone' || u.state === 'rout' || !!S.over; const put = (id, t, off, on) => { const b = $(id); if (b.textContent !== t) b.textContent = t; b.disabled = !!off; b.classList.toggle('on', !!on); }, cast = !!u.k.cast; $('aHalt').disabled = dead; $('aHold').hidden = $('aVol').hidden = !!u.k.own && !u.k.range;
    for (const [id, c] of [['aHold', 'ward'], ['aVol', 'bind'], ['aCharge', 'light']]) $(id).classList.toggle('lodge-' + c, cast);
    if (cast) { const n = Math.floor(u.charge === undefined ? 2 : u.charge), t = '\u25C6'.repeat(n) + '\u25C7'.repeat(3 - n); put('aHold', 'Ward', dead || !n); put('aVol', 'Bind', dead || !n); put('aCharge', 'Light', dead || !n); const c = $('card').lastChild; if (u.state !== 'gone') { const q = t + ' ' + u.sol.length + ' mages, ' + mood(u); if (c.textContent !== q) c.textContent = q; } }
    else { put('aHold', !u.k.range ? 'Hold' : u.hold ? 'Fire at will' : 'Hold fire', dead || !u.k.range, u.hold); put('aVol', 'Volley', dead || !u.hold || !u.aimAt || !u.k.range); put('aCharge', u.k.tank ? 'Ram' : 'Charge', dead); } { const g = boss(), b = $('aRally'), t = g && g.cry > 0 ? 'Rally ' + Math.ceil(g.cry) : 'Rally'; b.hidden = !leads(u); b.disabled = !g || g.cry > 0 || !!S.over; if (b.textContent !== t) b.textContent = t; }
    // what a whole people can do: the drum and the horn, or the raising of the fallen
    { const w = Sim.race.order, b = S.beats[0], horns = S.units.some(u => !u.side && u.k.horn && u.state !== 'gone'), calls = S.units.some(u => !u.side && u.k.power === 'raise' && u.state !== 'gone'), ride = w === 'lances' && S.units.some(u => !u.side && u.k.noble && u.k.shock && u.state !== 'gone'), any = w === 'horn' ? !!b || horns : w === 'lances' ? ride : w === 'still' ? S.units.some(u => !u.side && u.k.wills && u.state !== 'gone') : w === 'steam' ? S.units.some(u => !u.side && (u.k.steam || u.k.digs) && u.state !== 'gone') : w === 'raise' && calls; $('folk').hidden = !any; if (any) { $('aBeat').hidden = !(w === 'horn' && b); if (w === 'steam') { const m = digger(); $('aBeat').hidden = !m; if (m) { const t = Math.ceil((m.dug || 0) - S.t), down = m.under > 0; put('aBeat', down ? 'Digging' : 'Go under' + (t > 0 ? ' ' + t : ''), !!S.over || down || t > 0 || m.contact > 0 || m.state === 'rout'); } } if (b) put('aBeat', b.quick ? 'Slow the drum' : 'Quicken the drum', !!S.over || S.t < b.next, b.quick); $('aCall').hidden = w === 'horn' && !horns || w === 'steam' && !S.units.some(u => !u.side && u.k.steam && u.state !== 'gone'); const left = Math.ceil((w === 'raise' ? S.calls : S.horns[0]) - S.t), c = w === 'raise' && left <= 0 && S.woken <= 40 ? S.order.callers() : 0, n = c ? c[1].length : 0, hush = w === 'still' && left <= 0 && S.order.subject(cur() && cur().target); put('aCall', w === 'steam' ? 'Full steam' + (left > 0 ? ' ' + left : '') : w === 'still' ? 'Be still' + (left > 0 ? ' ' + left : '') : w === 'lances' ? 'Lances down' + (left > 0 ? ' ' + left : '') : w === 'horn' ? 'Sound the horn' + (left > 0 ? ' ' + left : '') : left > 0 ? 'Raise the fallen ' + left : n >= 4 ? 'Raise ' + n + ' of the fallen' : 'Raise the fallen', !!S.over || left > 0 || (w === 'raise' && n < 4) || (w === 'still' && !hush) || (w === 'steam' && !S.order.suits().some(u => u.steam > 12))); } }
  }
  function setPause(p) { paused = p; $('pp').setAttribute('d', p ? 'M5 3l12 7-12 7z' : 'M4 3h4v14H4zM12 3h4v14h-4z'); $('bPause').setAttribute('aria-label', p ? 'Resume' : 'Pause'); $('bPause').classList.toggle('on', p); }
  function begin() { audio(); $('panel').hidden = true; started = true; if (form) form.on = 1; setPause(false); horn(); }
  // ---- before the first order both sides come onto the field: Cathair in column, which opens out into line, and the enemy as their own people do it. Only a picture. The battle waits until it is over
  let form = null;
  function muster() {
    const l = [], ease = t => t * t * (3 - 2 * t), folk = u => (window.World && World.FOLK[u.kind]) || '';
    for (const u of S.units) u.sol.forEach((s, i) => {
      const x = s.x, y = s.y, r = s.seed, q = i / Math.max(1, u.sol.length - 1), o = { s, x, y, d: s.d, T: 2.9, wait: 0, run: 0 }; l.push(o);
      if (!u.side) {                                        // four abreast up the field, then every file steps off to its place in the line
        const n = u.k.saddle ? 3 : u.k.guns ? 2 : 4, back = Math.floor(i / n), gap = u.k.saddle ? 16 : u.k.guns ? 15 : 8.4, cx = u.x + (i % n - (n - 1) / 2) * (u.k.saddle ? 10 : 6.4), cy = y + 6 - (u.k.saddle ? 0 : 3) + back * 1.5; o.x0 = cx; o.y0 = u.y + 78 + back * gap; o.mx = cx; o.my = u.y + 10 + back * gap; o.turn = .5; o.T = 3.5; return;
      }
      const f = folk(u), side = (r - .5) * 2; o.x0 = x; o.y0 = y - 70;
      if (f === 'Zikhari') { o.x0 = x + side * 90; o.y0 = y - 60 - ((r * 7) % 1) * 110; o.wait = (r * 13 % 1) * .7; o.T = 1.7 + (r * 5 % 1) * .9; o.run = 1; }          // pouring in from everywhere at once
      else if (f === 'Bandits') { o.x0 = u.x + side * 16; o.y0 = u.y - 40 - i * 5.4; o.T = 2 + q * 1.4; o.run = q > .6 ? 1 : 0; }                                       // straggling up the road, the last ones running
      else if (f === 'The dead') { o.x0 = x + side * 10; o.y0 = y - 34 - (r * 9 % 1) * 22; o.T = 3.5; o.lurch = 1 + r; }                                              // a slow line that sways as it comes
      else if (f === 'Bonestackers') { const row = Math.floor(Math.sqrt(i)), c = i - row * row; o.x0 = u.x + (c - row) * 6.6; o.y0 = u.y - 48 - row * 8; o.mx = o.x0; o.my = u.y - 6 - row * 8; o.turn = .55; o.T = 3.2; }   // a wedge, which spreads into the wall
      else if (f === 'Beasts') { const w = i % 2 ? 1 : -1; o.x0 = x + w * (60 + r * 80); o.y0 = y - 50 - (r * 11 % 1) * 70; o.wait = (r * 3 % 1) * .6; o.T = 1.9 + r * .8; o.run = 1; }   // loping in from both sides
    });
    const guns = []; for (const u of S.units) if (u.guns) { const n = u.guns.length, c = Math.cos(u.f), q = Math.sin(u.f); u.guns.forEach((o, i) => { const a = (i - (n - 1) / 2) * u.k.gx * 2; guns.push({ o, x: u.x - q * a + c * 9, y: u.y + c * a + q * 9, x0: u.x, y0: u.y + 84 + i * 30 }); }); }
    const gen = S.gen && { x: S.gen.x, y: S.gen.y, d: S.gen.d }, foe1 = S.foe && { y: S.foe.y, d: S.foe.d }; let t = 0; return { l, on: 0, fast: 1,
      go(dt) {
        t += dt * this.fast; let left = 0; for (const o of l) {
          const s = o.s, k = Math.max(0, Math.min(1, (t - o.wait) / o.T)), px = s.x, py = s.y; if (k < 1) left = 1; else { if (s.st !== 'idle') { s.x = o.x; s.y = o.y; s.d = o.d; s.st = 'idle'; } continue; }
          let x, y; if (o.turn) { if (k < o.turn) { const q = k / o.turn; x = o.x0 + (o.mx - o.x0) * q; y = o.y0 + (o.my - o.y0) * q; } else { const q = ease((k - o.turn) / (1 - o.turn)); x = o.mx + (o.x - o.mx) * q; y = o.my + (o.y - o.my) * q; } } else { const q = 1 - (1 - k) ** 1.5; x = o.x0 + (o.x - o.x0) * q; y = o.y0 + (o.y - o.y0) * q; if (o.lurch) x += Math.sin(t * 3 * o.lurch + o.x) * 2 * (1 - k); }
          s.x = x; s.y = y; s.t += dt * this.fast; const dx = x - px, dy = y - py; s.st = o.run ? 'run' : 'walk'; s.pace = 1.1; if (dx * dx + dy * dy > .01) s.d = Math.atan2(dy, dx);
        }
        for (const q of guns) { const k = Math.min(1, t / 3.4), a = Math.min(1, k / .6), b = Math.max(0, (k - .6) / .4), y = q.y0 + (q.y - q.y0) * a, x = q.x0 + (q.x - q.x0) * ease(b); q.o.roll += Math.hypot(x - q.o.x, y - q.o.y); q.o.x = x; q.o.y = y; q.o.d = b > .02 && b < .9 && Math.abs(q.x - q.x0) > 9 ? Math.sign(q.x - q.x0) > 0 ? -.4 : Math.PI + .4 : -Math.PI / 2; }
        if (foe1) { const k = Math.min(1, t / 3.3); S.foe.y = foe1.y - 96 * (1 - k); S.foe.st = k < 1 ? 'walk' : 'idle'; S.foe.t += dt; S.foe.d = foe1.d; } if (gen) { const k = Math.min(1, t / 3.3); S.gen.y = gen.y + 96 * (1 - k); S.gen.st = k < 1 ? 'walk' : 'idle'; S.gen.t += dt; S.gen.d = gen.d; }
        return !left;
      } };
  }
  const foe = () => World.FOLK[S.units[OURS].kind];
  function intro() {
    $('box').innerHTML = '<h1>' + foe() + ' from the north</h1><p>' + (setup.sides ? 'Your army holds the south field. They are coming down on it.' + tip() : 'Skye Company and the Lockband hold the south field. Three Zikhari bands are coming down on them.') + '</p><ul><li><b>Tap a company</b> to choose it, and <b>drag from it</b> to march it along that path.</li><li><b>Drag onto the enemy</b>, or tap them, to attack.</li><li><b>Hold fire</b>, then <b>Volley</b> when they are close.</li><li>' + (S.units.some(u => u.k.boss) ? '<b>' + S.units.find(u => u.k.boss).name + '</b> leads from the ring of gold. The others lose heart if their leader falls.</li><li><b>Watch the ground.</b> A ring shows where a boss will strike, so move out of it.' : '<b>Take the hill</b> for longer reach.') + ' Rocks stop musket balls.</li>' + (S.foe ? '<li><b>' + S.foe.name + '</b> rides in the red ring and steadies everyone near. Wound their captain and the rest lose heart.</li>' : '') + (S.units.some(u => u.k.cast) ? '<li><b>Ward</b> shields one of your companies, <b>Bind</b> roots an enemy to the ground, and <b>Light</b> breaks nerves and undoes the dead. The mages choose the target, and cast by themselves if you leave them.</li>' : '') + (S.gen ? '<li><b>' + S.gen.name + '</b> leads ' + Names.the(S.gen.with.name) + ' and steadies every company nearby. Choose that company to <b>Rally</b> the line.</li>' : '') + '<li><b>Pinch or scroll</b> to see the whole field.</li></ul><button class="pri" id="go">Begin</button>';
    $('panel').hidden = false; $('go').onclick = begin;
  }
  function result() {
    if (setup.done) { const S0 = S; close(); return setup.done(S0); }   // a campaign has its own report, with everything in it
    const w = S.over === 'win', rows = S.units.map(u => '<tr><td>' + u.name + '</td><td>' + (u.n0 - u.lost) + '</td><td>' + u.lost + '</td><td>' + u.kills + '</td></tr>').join('');
    $('box').innerHTML = '<h1>' + (w ? 'The field is yours' : 'The field is lost') + '</h1><p>' + (w ? 'The enemy are down or running north.' : 'The enemy hold the ground.') + '</p><table><tr><th>Unit</th><th>Left</th><th>Down</th><th>Kills</th></tr>' + rows + '</table>' + (S.gen ? '<p>' + S.gen.name + (S.gen.down ? ' was wounded.' : ' is unhurt.') + (S.foe ? ' ' + S.foe.name + (S.foe.down ? ', their captain, was wounded.' : ', their captain, got away.') : '') + '</p>' : '') + '<button class="pri" id="go">' + (setup.done ? 'Back to the map' : 'Fight again') + '</button>';
    $('panel').hidden = false; $('go').onclick = () => { if (setup.done) { const S0 = S; close(); return setup.done(S0); } A.tidy(18); reset(); cards(); hud(); home(); $('panel').hidden = true; setPause(false); };
  }
  const cur = () => S.units[sel];
  const cast = w => { if (!S.order.spell(cur(), w)) say(w === 'ward' ? 'Nobody near enough to ward' : 'No enemy near enough'); hud(); };
  $('aHold').onclick = () => { if (cur().k.cast) return cast('ward'); S.order.hold(cur(), !cur().hold); hud(); };
  const digger = () => { const u = S.units[sel]; return u && !u.side && u.k.digs && u.state !== 'gone' ? u : S.units.find(u => !u.side && u.k.digs && u.state !== 'gone' && u.state !== 'rout' && !(u.under > 0)) || S.units.find(u => !u.side && u.k.digs && u.state !== 'gone'); };
  $('aBeat').onclick = () => { if (Sim.race.order === 'steam') { const m = digger(), t = m && S.order.dig(m, (cur() || {}).target || m.target); if (t) say(m.name + ' goes under, and will come up behind ' + Names.the(t.name)); return hud(); } S.order.beat(!S.beats[0].quick); hud(); };
  $('aCall').onclick = () => { if (Sim.race.order === 'horn') S.order.horn(); else if (Sim.race.order === 'lances') { const u = cur(); S.order.lances(u && u.k.noble && u.target); } else if (Sim.race.order === 'still') { const u = cur(); S.order.still(u && u.target); } else if (Sim.race.order === 'steam') S.order.steam(); else if (S.order.raise()) say('The fallen get up again'); hud(); };
  $('aRally').onclick = () => { S.order.rally(); hud(); };
  $('aVol').onclick = () => cur().k.cast ? cast('bind') : S.order.volley(cur());
  $('aCharge').onclick = () => cur().k.cast ? cast('light') : S.order.charge(cur());
  $('aHalt').onclick = () => S.order.halt(cur());
  $('bPause').onclick = () => { if (started && !S.over) setPause(!paused); };
  // giving up: say what it costs first, then end it
  function surrender(was) {
    if (!started || S.over) return; setPause(true); drag = null;
    $('box').innerHTML = '<h1>Give up the field?</h1><p>' + (setup.terms ? setup.terms(S) : 'The enemy will hold the ground.') + '</p><div class="row"><button id="yes">Surrender</button><button class="pri" id="no">Fight on</button></div>';
    $('panel').hidden = false; $('no').onclick = () => { $('panel').hidden = true; setPause(was); };
    $('yes').onclick = () => { S.over = 'loss'; S.gave = 1; if (setup.done) { const S0 = S; close(); setup.done(S0); } else { ended = 100; result(); } };
  }
  $('bMenu').onclick = () => { if ($('panel').hidden) Battle.menu(); };
  $('bIn').onclick = () => nudge(1.42); $('bOut').onclick = () => nudge(1 / 1.42);
  Prefs.watch(o => { loud = o.sound; mute = !o.sound; if (!mute && ac === null && active) audio(); });
  addEventListener('keydown', e => { if (!active) return; if (e.target.tagName === 'BUTTON' && e.key === ' ') return; const k = e.key.toLowerCase(); if (!$('panel').hidden) return; if (k === ' ') { $('bPause').click(); e.preventDefault(); } else if (+k >= 1 && +k <= OURS) look(+k - 1); else if (k === 'h') $('aHold').click(); else if (k === 'v') $('aVol').click(); else if (k === 'r') { if (!$('aRally').hidden) $('aRally').click(); } else if (k === 'c') $('aCharge').click(); else if (k === 'b') $('aBeat').click(); else if (k === 'g') $('aCall').click(); else if (k === '+' || k === '=') $('bIn').click(); else if (k === '-') $('bOut').click(); });

  // ---- touch and mouse
  function pick(p, side, slack) { let b = null, bd = slack; for (const u of S.units) if (u.side === side && u.state !== 'gone') for (const s of u.sol) { const d = Math.hypot(s.x - p[0], s.y - 5 - p[1]); if (d < bd) { bd = d; b = u; } } if (!side && boss() && Math.hypot(S.gen.x - p[0], S.gen.y - 9 - p[1]) < bd) b = S.gen.with; return b; }
  const slack = t => Math.max(11, (t === 'mouse' ? 12 : 24) * dpr / zoom);
  cvs.addEventListener('pointerdown', e => { if (form) form.fast = 4;   // a tap hurries them along
   
    audio(); if (S.over || !started) return; try { cvs.setPointerCapture(e.pointerId); } catch (x) {}
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: zoom, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; glide = 0; follow = false; drag = null; return; }
    const p = world(e.clientX, e.clientY), u = pick(p, 0, slack(e.pointerType));
    drag = { sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, u: u && u.state !== 'rout' && !e.button ? u.id : -1, pan: e.button, moved: false, path: null, foe: null, type: e.pointerType };
    if (u && !e.button) { sel = u.id; hud(); }
  });   // with a mouse, the other buttons only ever move the view
  cvs.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()]; const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; cam.x -= (x - pinch.x) * dpr / zoom; cam.y -= (y - pinch.y) * dpr / zoom; pinch.x = x; pinch.y = y; zoomTo(pinch.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, x, y); return; }
    if (!drag) return; const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy; if (!drag.moved && Math.hypot(dx, dy) < 9) return; drag.moved = true;
    if (drag.u >= 0) { const p = world(e.clientX, e.clientY); drag.path = drag.path || []; const l = drag.path[drag.path.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 9) drag.path.push(p); drag.foe = pick(p, 1, slack(drag.type)); }
    else { follow = false; cam.x = drag.cx - dx * dpr / zoom; cam.y = drag.cy - dy * dpr / zoom; pin(); }
  });
  function up(e) {
    ptr.delete(e.pointerId); if (pinch) { if (!ptr.size) pinch = null; drag = null; return; } if (!drag) return;
    const d = drag, p = world(e.clientX, e.clientY), u = cur(); drag = null; if (e.type === 'pointercancel' || d.pan) return; if (d.u >= 0 ? d.path : !d.moved) follow = true;
    if (d.u >= 0) { if (d.moved && d.path) { if (d.foe) S.order.attack(S.units[d.u], d.foe); else S.order.march(S.units[d.u], d.path.concat([p])); } }
    else if (!d.moved) { const f = pick(p, 1, slack(d.type)); if (f) S.order.attack(u, f); else S.order.march(u, [p]); }
  }
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
  cvs.addEventListener('wheel', e => { e.preventDefault(); glide = 0; zoomTo(zoom * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .0028), e.clientX, e.clientY); }, { passive: false });
  document.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('resize', () => { if (!active) return; size(true); if (!started) home(); });
  document.addEventListener('visibilitychange', () => { if (active && document.hidden && started && !S.over) setPause(true); });

  // ---- clock
  let last = 0, hudT = 0;
  function advance(dt) {
    now += dt; if (sayT > 0 && (sayT -= dt) <= 0) $('say').classList.remove('show'); if (shakeT > 0) shakeT -= dt;
    if (glide) { const n = zoom + (glide - zoom) * Math.min(1, dt * 11); if (Math.abs(glide / n - 1) < .012) { zoomTo(glide); glide = 0; } else zoomTo(n); }
    if (form && form.on && form.go(dt)) form = null;
    if (!paused && !form) { track(dt); const q = dt * Prefs.get('pace'); acc += q; while (acc > 1 / 30) { acc -= 1 / 30; S.step(1 / 30); events(); } fxStep(q); if (S.over && (ended += dt) > 2.2 && ended < 99) { ended = 100; result(); } }
    if ((hudT -= dt) <= 0) { hudT = .2; hud(); }
  }
  function frame(t) { if (!active) return; requestAnimationFrame(frame); const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; if (window.__manual) return; try { warm(started && !paused ? 4 : 9); advance(dt); if (!active) return; draw(); A.prune(Z, 22); } catch (e) { window.Trouble(e); } }
  // Everything a battle needs before it can be seen, a small step at a time. The map runs these steps while the player is reading the odds, so that Fight has nothing to wait for
  let prep = null;
  function* stage(o) {
    const land = o.ground, key = JSON.stringify(land || 0) + (land && land.stamp === 'city' ? Sim.race.id : ''); if (key !== laid) {   // lay out the ground they are standing on
      laid = 0; PROPS.length = 0; const M = o.art, add = (c, x, y, w, up) => PROPS.push({ c, x, y, w, up }); if (land && M) {
        if (land.peaks) {                                    // high ground: tumbled rock along one edge of the field, thickest at the foot of the slope
          let q = land.seed % 9973 + 7; const rn = () => (q = q * 16807 % 2147483647) / 2147483647, at = [], n1 = land.peaks === 'n'; for (let i = 0; i < 1600 && at.length < 46; i++) { const u = rn(), big = 6 + rn() * rn() * 26, x = n1 ? 660 + rn() * 780 : land.peaks === 'w' ? 60 + (1 - u * u) * 520 : Sim.W - 60 - (1 - u * u) * 520, y = n1 ? 58 + rn() * 70 : 90 + rn() * (Sim.H - 170); if (n1 && Math.abs(x - 1040) < 200 || at.some(p => Math.hypot(p[0] - x, (p[1] - y) * 1.6) < (p[2] + big) * (rn() < .5 ? .8 : 2.4))) continue; at.push([x, y, big]); }
          for (const [i, [x, y, r]] of at.entries()) { const k = Math.max(6, Math.round(r / 4) * 4), v = i % 5; add(prop('crag' + k + '_' + v, () => A.crag(k, v)), x, y, r * 1.6, r); if (i % 4 === 3) yield; } yield; }
        if (land.stamp && land.stamp !== 'city') { add(prop(land.stamp + (land.hold || '') + (land.who || '') + (land.lost || ''), () => A.prop(M.place(land.stamp, land.hold, land.lost))), 1040, 158, 170, 150); yield; } if (land.stamp === 'city') {
          add(prop('city' + Sim.race.id + JSON.stringify(land.built), () => A.prop(M.place('city', land.built))), 988, Sim.race.i ? 1282 : 1236, 190, 250); yield; let n = 0;   // Cathair as it stands today, and the streets outside the gates
          for (const y of [250, 400, 550, 700, 850, 1040]) for (const x of [520, 1560, 290, 1790]) { const i = ++n + (y / 50 | 0); add(prop('street' + Sim.race.id + i % 3, () => A.prop(M.street(i))), x, y, 130, 140); yield; }
        } if (land.ship) add(prop('keel', () => A.prop(M.keel(1, 0))), 900, 112, 60, 60);
      } yield* A.scene(land); yield* plant(land); laid = key; }
    A.tidy(18); yield; setup = o; reset(); line(); form = o.done && !calm ? muster() : null; if (form) form.go(0); yield;
    const map = document.body.classList.contains('map'); document.body.classList.remove('map'); cards(); hud(); size(true); home(); document.body.classList.toggle('map', map);   // the buttons are measured, then put away again
  }
  const gather = ms => { const t = performance.now(); while (sorting && !prep && performance.now() - t < ms) if (sorting.next().done) sorting = null; };
  const drop = () => { if (!prep) return; prep = null; laid = 0; A.ground.free(); PROPS.length = 0; };
  function ready(o) { if (active) return; drop(); started = false; prep = { o, it: stage(o), step: 0 }; }
  // carry on for ms, and say whether the opening view can be shown
  function tend(ms) {
    if (!prep) return true; const t = performance.now();
    while (!prep.step && performance.now() - t < ms) if (prep.it.next().done) prep.step = 1;
    if (!prep.step) return false; const seen = () => A.ground.ready(cam.x - vw / 2 / Z, cam.y - vh / 2 / Z, cam.x + vw / 2 / Z, cam.y + vh / 2 / Z), tall = Math.max(.5, Math.min(2.5, vh / vw)); if (qz !== Z) { qz = Z; qi = 0; }
    while (performance.now() - t < ms) { if (seen() && qi < queue.length) { A.budget(Infinity); A.frame(Z, ...queue[qi++]); } else if (A.ground.work(4, cam.x, cam.y, tall)) break; }
    return seen() && qi >= Math.min(queue.length, qn);
  }
  function open(o) {
    if (!prep || prep.o !== o) ready(o); while (!prep.step) if (prep.it.next().done) prep.step = 1; prep = null;   // whatever is not finished is finished now
    active = true; started = false; glide = 0; ptr.clear(); pinch = null; $('say').classList.remove('show');
    size(true); hud(); home(); setPause(true); if (setup.done && !setup.teach) { warm(form ? 12 : 60); begin(); } else intro(); last = performance.now(); draw(); requestAnimationFrame(frame);
  }
  function close() { active = false; laid = 0; A.ground.free(); PROPS.length = 0; paused = true; $('panel').hidden = true; $('say').classList.remove('show'); }
  window.Battle = { portrait, open, close, ready, tend, drop, gather, get prep() { return prep && (prep.step ? 'dressing' : 'laying'); }, get on() { return active; }, art: A, sound: { audio, burst, tone, horn, get mute() { return mute; }, set mute(m) { Prefs.set('sound', m ? 0 : 1); } }, menu() {}, surrender, get paused() { return paused; }, pause: p => { if (started && !S.over) setPause(p); }, get canYield() { return started && !S.over; } };
  window.battle = { get S() { return S; }, get sel() { return sel; }, advance, draw, art: A, get view() { return { K, Z, zoom, dpr, vw, vh }; }, get cam() { return cam; }, zoomTo, warm, world };
}

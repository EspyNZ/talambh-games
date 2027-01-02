/* Battle rules only: no drawing in here, so battles can be simulated without a screen. */
(function (root) {
  const W = 2080, H = 1150;                                 // size of the ground; a soldier stands about 17 units tall
  const FIELD = { x0: 680, x1: 1400, y0: 170, y1: 990 };    // where units may go
  const HILL = { x: 1120, y: 465, rx: 104, ry: 72, h: 34 };
  const ROCKS = [{ x: 945, y: 477, r: 13 }, { x: 1228, y: 565, r: 11 }, { x: 962, y: 491, r: 7 }];
  const SOLID = [{ x: 951, y: 482, r: 19 }, { x: 1228, y: 565, r: 11 }];   // the pair counts as one block, so nobody gets wedged between them

  const HILLS = [HILL], WOOD = [], COVER = [...ROCKS];       // trees on the field, and everything that stops a musket ball
  const THINGS = [], WALLS = [], ROADS = [], WET = [], CROPS = [], LAND = { stream: null };   // stones and houses; walls to crouch behind; roads; pools and bog; tilled ground; a stream from side to side
  const curve = (x0, x1, bend) => { const l = []; for (let y = -20; y <= 980; y += 40) l.push([x0 + (x1 - x0) * Math.max(0, Math.min(1, (y - 130) / 700)) + Math.sin(y * .0085) * bend, y]); return l; };
  const pick = (l, seed) => l[seed % l.length];
  // the shapes a field can take. Each kind of country has several, and a few places on the map always have their own
  const LAYS = {
    grass: ['farm', 'crossing', 'ridge', 'hedges', 'knolls', 'meadow'], moor: ['walls', 'tarn', 'ridge', 'vale', 'knolls'], forest: ['glade', 'track', 'brook', 'scattered'], rock: ['pass', 'boulders', 'terrace', 'gully'],
    shore: ['dunes', 'pools', 'boats'], grave: ['circle', 'mounds', 'bogland'], burnt: ['steading', 'fields'], city: ['barricades', 'gardens', 'square'],
    desert: ['boulders', 'dunes', 'ridge'], swamp: ['bogland', 'tarn', 'brook'], snow: ['knolls', 'ridge', 'vale'], waste: ['boulders', 'ridge', 'mounds']
  };
  const OWN = { caves: 'boulders', barrows: 'mounds', stones: 'circle', ruin: 'steading', den: 'glade', timber: 'track', camp: 'boats', wreck: 'boats', whale: 'pools', light: 'dunes', toll: 'crossing', ford: 'crossing', gully: 'gully', stockade: 'palisade' };
  // what turns up in each kind of country, and how likely, when a field is made up on the spot. span: things that run right across it; bag: what fills the rest
  const WILD = {
    grass: { span: { stream: 3, ridge: 2, hedges: 3, wall: 2, none: 3 }, bag: { knoll: 4, copse: 4, field: 4, farm: 2, rocks: 2, pool: 1, yard: 2, hay: 1 }, n: [4, 7] }, moor: { span: { stream: 2, ridge: 3, wall: 4, none: 3 }, bag: { knoll: 5, rocks: 5, bog: 3, pool: 2, fold: 2, copse: 1, stones: 1 }, n: [4, 7] },
    forest: { span: { stream: 3, ridge: 1, none: 4 }, bag: { copse: 9, knoll: 2, rocks: 2, logs: 3, pool: 1, farm: 1 }, n: [7, 10] }, rock: { span: { stream: 2, ridge: 3, crags: 3, none: 2 }, bag: { rocks: 9, knoll: 5, pool: 1, copse: 1 }, n: [5, 8] },
    shore: { span: { none: 3, ridge: 1 }, bag: { dune: 6, tide: 4, rocks: 3, boat: 2, logs: 2, copse: 1 }, n: [4, 7] }, grave: { span: { stream: 1, wall: 2, none: 4 }, bag: { graves: 5, barrow: 4, stones: 3, bog: 3, copse: 2 }, n: [4, 7] },
    burnt: { span: { wall: 3, none: 2 }, bag: { ruin: 4, scorched: 3, copse: 2, rocks: 2, yard: 2 }, n: [4, 6] }, city: { span: { none: 1 }, bag: { crates: 5, green: 3, trees: 2 }, n: [3, 5] },
    desert: { span: { ridge: 3, crags: 1, none: 4 }, bag: { dune: 7, rocks: 4, knoll: 1, copse: 1 }, n: [4, 7] }, swamp: { span: { stream: 3, none: 3 }, bag: { bog: 7, pool: 3, copse: 4, logs: 3, knoll: 1, rocks: 1 }, n: [7, 10] },
    snow: { span: { stream: 2, ridge: 3, crags: 1, none: 3 }, bag: { knoll: 4, rocks: 4, copse: 4, logs: 2, pool: 1 }, n: [5, 8] }, waste: { span: { ridge: 2, crags: 2, wall: 1, none: 3 }, bag: { rocks: 5, knoll: 4, ruin: 1, copse: 3, stones: 1 }, n: [5, 8] }
  };
  const layOf = o => o.lay || OWN[o.stamp] || pick(LAYS[o.theme] || LAYS.grass, Math.floor((o.seed || 1) / 7));

  // the grounds below were drawn for a field 630 deep. It is 820 now, so that there is room to manoeuvre, and everything on it is spread out to match
  const DEEP = 1.3, deep = y => FIELD.y0 + (y - FIELD.y0) * DEEP;
  function scene(o) {
    lay1(o); const done = new Set(); for (const l of [HILLS, ROCKS, WOOD, THINGS, SOLID, COVER, WET, CROPS]) for (const q of l) if (!done.has(q)) { done.add(q); q.y = deep(q.y); if (q.ry) q.ry *= 1.15; if (l === CROPS) q.h *= DEEP; }
    for (const w of WALLS) { w.y0 = deep(w.y0); w.y1 = deep(w.y1); } if (LAND.stream) LAND.stream.y = deep(LAND.stream.y); for (let i = 0; i < ROADS.length; i++) ROADS[i] = ROADS[i].map(([x, y]) => [x, deep(y)]);
  }
  // lays out the ground for one battle. o: { theme, lay, sea, river, road, stamp, seed }. With nothing given it is the first field again
  function lay1(o) {
    const set = (a, b) => { a.length = 0; a.push(...b); }; FIELD.x0 = 680; FIELD.x1 = 1400; for (const l of [WOOD, THINGS, WALLS, WET, CROPS]) l.length = 0; LAND.stream = null; set(HILLS, [HILL]);
    if (!o) { Object.assign(HILL, { x: 1120, y: 465, rx: 104, ry: 72, h: 34 }); set(ROCKS, [{ x: 945, y: 477, r: 13 }, { x: 1228, y: 565, r: 11 }, { x: 962, y: 491, r: 7 }]); set(SOLID, [{ x: 951, y: 482, r: 19 }, { x: 1228, y: 565, r: 11 }]); set(COVER, ROCKS); set(ROADS, [curve(1038, 1038, 58).map(([x, y]) => [x - 16 * Math.exp(-(((y - 465) / 95) ** 2)), y])]); return; }
    let r = (o.seed || 1) % 2147483646 + 1; const rn = () => (r = r * 16807 % 2147483647) / 2147483647; rn(); if (o.sea === 'w' || o.river === 'w') FIELD.x0 = 735; if (o.sea === 'e' || o.river === 'e') FIELD.x1 = 1345;
    const m = rn() < .5 ? -1 : 1, X = x => 1040 + (x - 1040) * m, j = n => (rn() - .5) * 2 * n, lay = layOf(o), hills = [], rocks = [];
    const hill = (x, y, rx, ry, h, a) => hills.push({ x: X(x) + j(18), y: y + j(12), rx, ry, h, a: (a || 0) * m }), rock = (x, y, q) => rocks.push({ x: X(x) + j(5), y: y + j(5), r: q }), wood = (x, y, k) => WOOD.push({ x: X(x), y, r: 4, k: k || rn() * 6 | 0 }), thing = (k, x, y, q, v) => THINGS.push({ k, x: X(x), y, r: q, v: v === undefined ? rn() * 4 | 0 : v });
    const wall = (k, ...p) => { for (let i = 1; i < p.length; i++) WALLS.push({ k, x0: X(p[i - 1][0]), y0: p[i - 1][1], x1: X(p[i][0]), y1: p[i][1] }); }, wet = (k, x, y, rx, ry) => WET.push({ k, x: X(x), y, rx, ry }), crop = (k, x, y, w, h) => CROPS.push({ k, x: X(x), y, w, h });
    const stream = (y, w, bridge, ford) => { LAND.stream = { y, w, ph: rn() * 6, over: [...(bridge ? [{ x: X(bridge), w: 13, bridge: 1 }] : []), ...(ford ? [{ x: X(ford), w: 34 }] : [])] }; };
    const free = (x, y, gap) => x > FIELD.x0 + 12 && x < FIELD.x1 - 12 && Math.abs(y - brook(x)) > 34 && [...rocks, ...WOOD, ...THINGS].every(p => Math.hypot(p.x - x, p.y - y) > gap + (p.r || 0) * .6) && WET.every(p => Math.hypot((p.x - x) / (p.rx + 12), (p.y - y) / (p.ry + 12)) > 1);
    const strew = (n, gap, f, ok, y0, y1) => { for (let i = 0, k = 0; i < n * 14 && k < n; i++) { const x = FIELD.x0 + 20 + rn() * (FIELD.x1 - FIELD.x0 - 40), y = (y0 || 305) + rn() * ((y1 || 625) - (y0 || 305)); if (free(x, y, gap) && (!ok || ok(X(x), y))) { f(X(x), y); k++; } } };
    let way = null; const ns = (a, b, bend) => [curve(X(a), X(b), bend * m)];
    ({
      farm() { thing('cottage', 885, 430, 25); thing('hay', 945, 455, 8); thing('hay', 835, 480, 8); crop('wheat', 1205, 440, 190, 120); wall('stone', [1105, 375], [1105, 505], [1190, 505]); wall('stone', [1230, 505], [1306, 505], [1306, 430]); wall('stone', [800, 520], [940, 520]); wood(925, 395); wood(850, 385); way = ns(1040, 1010, 40); },
      crossing() { stream(468, 30, 1010, 1240); way = ns(1040, 990, 0).map(l => l.map(([x, y]) => [y > 380 && y < 560 ? X(1010) : x + (X(1010) - x) * Math.exp(-(((y - 470) / 130) ** 2)), y])); strew(7, 40, wood, (x, y) => Math.abs(x - 1010) > 70 && Math.abs(y - 468) < 95); for (const x of [890, 1130, 1330]) rock(x, 500, 7); },
      ridge() { hill(1040, 450, 285, 66, 30, .16); strew(5, 60, (x, y) => rock(x, y, 7 + rn() * 6), (x, y) => Math.abs(y - 450) > 80); strew(3, 60, wood, (x, y) => y > 540 || y < 360); way = ns(1040, 760, 30); },
      hedges() { wall('hedge', [715, 375], [920, 385]); wall('hedge', [1000, 380], [1215, 370], [1215, 300]); wall('hedge', [850, 560], [1070, 570]); wall('hedge', [1150, 565], [1370, 555]); wall('hedge', [850, 560], [850, 470]); crop('plough', 1110, 325, 190, 80); crop('wheat', 960, 512, 200, 86); wood(1215, 392); wood(836, 455); wood(1160, 548); way = ns(960, 1110, 10); },
      knolls() { hill(850, 385, 92, 62, 24); hill(1205, 455, 110, 74, 34); hill(985, 575, 84, 50, 17); strew(4, 60, (x, y) => rock(x, y, 7 + rn() * 5), clear); strew(4, 60, wood, clear); way = ns(1040, 1090, 60); },
      meadow() { wet('pool', 1200, 420, 78, 42); thing('hay', 900, 520, 8); thing('hay', 945, 545, 8); thing('hay', 880, 565, 8); wood(1090, 520, 3); hill(870, 385, 90, 58, 20); wall('stone', [990, 590], [1180, 600]); crop('wheat', 905, 545, 150, 90); },
      walls() { wall('stone', [690, 505], [900, 490], [990, 498]); wall('stone', [1060, 500], [1240, 512], [1395, 500]); const c = []; for (let i = 0; i <= 10; i++) { const a = .9 + i / 10 * 5; c.push([1215 + Math.sin(a) * 46, 385 + Math.cos(a) * 34]); } wall('stone', ...c); strew(5, 60, (x, y) => rock(x, y, 6 + rn() * 7), (x, y) => Math.abs(y - 500) > 40); way = ns(1040, 1025, 20); },
      tarn() { wet('pool', 1000, 455, 100, 50); wet('bog', 1215, 395, 88, 46); wet('bog', 820, 560, 76, 38); hill(1250, 545, 86, 56, 22); strew(5, 50, (x, y) => rock(x, y, 6 + rn() * 7), clear); },
      vale() { hill(765, 455, 125, 185, 44); hill(1325, 435, 120, 190, 40); strew(5, 60, (x, y) => rock(x, y, 7 + rn() * 6), clear); way = ns(1040, 1075, 34); },
      glade() { strew(56, 27, wood, (x, y) => Math.hypot((x - 1040) / 190, (y - 455) / 95) > 1 && Math.abs(x - 1040) > 40, 300, 650); thing('log', 1105, 470, 7); thing('log', 960, 430, 7); },
      track() { strew(50, 28, wood, x => Math.abs(x - 1040) > 92, 290, 640); thing('log', 1075, 420, 7); thing('log', 1000, 545, 7); thing('log', 1050, 340, 7); way = ns(1040, 1040, 26); },
      brook() { stream(455, 20, 0, 1090); strew(26, 34, wood, (x, y) => Math.abs(x - 1090) > 60); strew(4, 40, (x, y) => rock(x, y, 6 + rn() * 5)); },
      scattered() { strew(17, 52, wood); strew(3, 60, (x, y) => rock(x, y, 7 + rn() * 7)); hill(1150, 470, 96, 62, 24); },
      pass() { hill(730, 440, 150, 150, 50); hill(1350, 460, 150, 150, 50); for (const [x, y, q] of [[880, 395, 17], [905, 430, 12], [890, 470, 19], [868, 515, 14], [1192, 400, 14], [1172, 440, 18], [1190, 482, 13], [1205, 520, 17]]) rock(x, y, q); strew(3, 60, (x, y) => rock(x, y, 6 + rn() * 5), x => Math.abs(x - 1040) < 110); way = ns(1040, 1030, 20); },
      boulders() { strew(17, 48, (x, y) => rock(x, y, 7 + rn() * rn() * 15)); hill(1180, 560, 90, 54, 20); },
      terrace() { hill(1040, 345, 330, 92, 40); strew(8, 60, (x, y) => rock(x, y, 8 + rn() * 9), (x, y) => y > 455); way = ns(1040, 960, 30); },
      gully() { stream(440, 26, 0, 960); strew(11, 46, (x, y) => rock(x, y, 7 + rn() * 9), (x, y) => Math.abs(x - 960) > 60); hill(1230, 560, 110, 60, 28); },
      dunes() { hill(830, 380, 100, 36, 15, .3); hill(1010, 440, 120, 38, 17, .25); hill(1230, 395, 110, 36, 15, .3); hill(870, 540, 110, 36, 14, .2); hill(1160, 560, 120, 40, 17, .3); strew(3, 60, (x, y) => rock(x, y, 6 + rn() * 5), clear); },
      pools() { wet('tide', 930, 400, 86, 34); wet('tide', 1165, 465, 100, 40); wet('tide', 920, 560, 74, 30); wet('tide', 1240, 350, 52, 22); strew(7, 36, (x, y) => rock(x, y, 6 + rn() * 6)); },
      boats() { thing('boat', 900, 420, 15); thing('boat', 1180, 395, 15); thing('boat', 1085, 545, 15); thing('log', 985, 480, 7); thing('log', 1240, 520, 7); wall('crate', [990, 385], [1080, 380]); hill(860, 555, 100, 40, 15, .2); strew(3, 50, (x, y) => rock(x, y, 6 + rn() * 5), clear); },
      circle() { for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + .2; if (i !== 4) thing('menhir', 1040 + Math.cos(a) * 128, 455 + Math.sin(a) * 78, 6); } thing('menhir', 1040, 455, 7, 1); strew(8, 34, (x, y) => thing('grave', x, y, 4), (x, y) => Math.hypot((x - 1040) / 165, (y - 455) / 112) > 1); way = ns(900, 760, 20); },
      mounds() { hill(860, 400, 76, 50, 26); hill(1030, 470, 82, 54, 30); hill(1215, 405, 76, 50, 26); hill(920, 575, 68, 42, 20); hill(1175, 570, 70, 44, 22); strew(12, 28, (x, y) => thing('grave', x, y, 4), clear); strew(3, 60, (x, y) => thing('menhir', x, y, 6), clear); },
      bogland() { wet('bog', 880, 410, 92, 44); wet('bog', 1130, 470, 110, 48); wet('bog', 900, 570, 80, 36); wet('pool', 1290, 390, 50, 28); strew(9, 40, (x, y) => wood(x, y, 9 + (rn() * 3 | 0))); strew(6, 40, (x, y) => thing('grave', x, y, 4)); },
      steading() { thing('ruin', 890, 405, 25); thing('ruin', 1175, 385, 25); thing('ruin', 1060, 530, 25); wall('stone', [935, 470], [1010, 475]); wall('stone', [1150, 480], [1290, 470]); wall('stone', [800, 540], [930, 550]); strew(5, 44, (x, y) => wood(x, y, 9 + (rn() * 3 | 0))); way = ns(1040, 1000, 40); },
      fields() { crop('burnt', 890, 420, 210, 110); crop('burnt', 1190, 470, 220, 130); wall('stone', [785, 485], [990, 485]); wall('stone', [1080, 400], [1300, 395]); wall('stone', [1080, 545], [1210, 550]); strew(6, 50, (x, y) => wood(x, y, 9 + (rn() * 3 | 0)), (x, y) => Math.abs(y - 485) > 24); },
      barricades() { wall('crate', [760, 600], [900, 592]); wall('crate', [960, 585], [1100, 585]); wall('crate', [1170, 592], [1320, 600]); wall('crate', [900, 400], [1000, 392]); wall('crate', [1110, 396], [1200, 404]); },
      gardens() { crop('lawn', 860, 440, 200, 130); crop('lawn', 1220, 440, 200, 130); for (const x of [860, 1220]) { wall('hedge', [x - 100, 508], [x + 100, 508]); wall('hedge', [x - 100, 374], [x - 30, 374]); wall('hedge', [x + 30, 374], [x + 100, 374]); wood(x - 40, 440, 12); wood(x + 45, 430, 13); } way = ns(1040, 1040, 0); },
      square() { thing('statue', 1040, 440, 15); wall('crate', [900, 560], [985, 552]); wall('crate', [1100, 552], [1190, 562]); for (const [x, y] of [[840, 380], [1240, 380], [840, 520], [1240, 520]]) wood(x, y, 12); },
      palisade() { wall('crate', [800, 345], [960, 352]); wall('crate', [1110, 352], [1290, 344]); hill(1180, 520, 96, 60, 24); thing('log', 960, 480, 7); thing('hay', 900, 400, 8); strew(5, 60, wood, (x, y) => y > 420 && clear(x, y)); way = ns(1040, 1000, 34); }
    }[lay] || (() => {}))();
    if (lay === 'wild') {
      const T = WILD[o.theme] || WILD.grass, draw = b => { let t = 0; for (const k in b) t += b[k]; t *= rn(); for (const k in b) if ((t -= b[k]) <= 0) return k; return Object.keys(b)[0]; }, cells = [], span = draw(T.span), skew = j(26); let line = 0;
      const gap = [900 + rn() * 90, 1080 + rn() * 90], dead = o.theme === 'grave' || o.theme === 'burnt', bush = (x, y) => wood(x, y, dead ? 9 + (rn() * 3 | 0) : 0);
      if (span === 'stream') { line = 430 + rn() * 90; const b = 930 + rn() * 220; stream(line, 18 + rn() * 14, rn() < .6 || o.road ? b : 0, b > 1040 ? 780 + rn() * 100 : 1200 + rn() * 100); const c = LAND.stream.over[0].x; way = [curve(1040, 1040 + j(160), 0).map(([x, y]) => [x + (c - x) * Math.exp(-(((y - line) / 110) ** 2)), y])]; if (!LAND.stream.over[0].bridge) way = null; }
      if (span === 'ridge') { line = 400 + rn() * 110; hill(1040 + j(120), line, 190 + rn() * 110, 52 + rn() * 18, 24 + rn() * 14, j(.22)); }
      if (span === 'wall' || span === 'hedges') { line = 440 + rn() * 90; const k = span === 'wall' ? 'stone' : 'hedge'; wall(k, [700, line + skew], [gap[0] - 40, line + j(8)]); wall(k, [gap[0] + 30, line + j(8)], [gap[1], line - skew * .4]); wall(k, [gap[1] + 66, line - skew * .4], [1385, line - skew]); if (rn() < .5) wall(k, [gap[1], line - skew * .4], [gap[1] + 8, line - 78]); }
      if (span === 'crags') { const w = 95 + rn() * 80, c = 1040 + j(110), y = 400 + rn() * 110; for (const q of [-1, 1]) { hill(c + q * (w + 200), y, 150, 110 + rn() * 40, 44); for (let i = 0; i < 4; i++) rock(c + q * (w + rn() * 26), y - 60 + i * 42, 12 + rn() * 8); } }
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) { const x = 760 + a * 140, y = 350 + b * 115; if (line && Math.abs(y - line) < 52) continue; cells.push([x + j(26), y + j(16)]); }
      for (let i = cells.length; i--;) { const k = rn() * (i + 1) | 0;[cells[i], cells[k]] = [cells[k], cells[i]]; }
      const n = Math.min(cells.length, T.n[0] + rn() * (T.n[1] - T.n[0] + 1) | 0), used = {}; for (let i = 0; i < n; i++) {
        const [x, y] = cells[i]; let k = draw(T.bag); if (used[k] && used[k] > 1 && k !== 'copse' && k !== 'rocks') k = draw(T.bag); if (['farm', 'pool', 'field', 'boat', 'fold', 'stones'].includes(k) && used[k]) k = Object.keys(T.bag)[0]; used[k] = (used[k] || 0) + 1;
        if (span === 'ridge' && ['field', 'farm', 'pool', 'bog', 'ruin', 'green', 'scorched'].includes(k) && Math.abs(y - line) < 105) k = 'rocks';
        const ring = (c, x0, y0, rx, ry, m) => { for (let q = 0; q < c; q++) { const e = q / c * 6.283 + rn() * .5; m(x0 + Math.cos(e) * rx, y0 + Math.sin(e) * ry); } }, near0 = (c, rx, ry, g, m) => { for (let q = 0, t = 0; t < c * 8 && q < c; t++) { const a = x + j(rx), b = y + j(ry); if (free(X(a), b, g)) { m(a, b); q++; } } };
        ({
          knoll() { hill(x, y, 70 + rn() * 45, 46 + rn() * 24, 16 + rn() * 20); }, dune() { hill(x, y, 80 + rn() * 40, 28 + rn() * 12, 12 + rn() * 6, .15 + rn() * .2); }, barrow() { hill(x, y, 58 + rn() * 18, 40 + rn() * 12, 20 + rn() * 8); near0(3, 90, 60, 24, (a, b) => thing('grave', a, b, 4)); },
          rocks() { near0(2 + rn() * 3 | 0, 50, 34, 30, (a, b) => rock(a, b, 6 + rn() * rn() * 15)); }, copse() { near0(3 + rn() * (o.theme === 'forest' ? 7 : 4) | 0, 66, 48, 25, bush); }, trees() { wood(x - 34, y, 12); wood(x + 34, y, 13); }, logs() { near0(2, 50, 34, 30, (a, b) => thing('log', a, b, 7)); }, hay() { near0(3, 36, 26, 24, (a, b) => thing('hay', a, b, 8)); },
          pool() { wet('pool', x, y, 52 + rn() * 42, 26 + rn() * 18); }, tide() { wet('tide', x, y, 50 + rn() * 44, 20 + rn() * 14); }, bog() { wet('bog', x, y, 56 + rn() * 40, 28 + rn() * 18); },
          field() { const w = 110 + rn() * 80, h = 66 + rn() * 40, t = rn() < .5 ? 'stone' : 'hedge'; crop(rn() < .7 ? 'wheat' : 'plough', x, y, w, h); if (rn() < .8) wall(t, [x - w / 2, y + h / 2 + 4], [x + w / 2 - (rn() < .5 ? 40 : 0), y + h / 2 + 4]); if (rn() < .6) wall(t, [x - w / 2 - 3, y - h / 2], [x - w / 2 - 3, y + h / 2]); },
          scorched() { const w = 120 + rn() * 80, h = 70 + rn() * 40; crop('burnt', x, y, w, h); if (rn() < .6) wall('stone', [x - w / 2, y + h / 2 + 4], [x + w / 4, y + h / 2 + 4]); }, green() { crop('lawn', x, y, 130, 84); wall('hedge', [x - 65, y + 46], [x + 65, y + 46]); wood(x, y, 12); },
          farm() { thing('cottage', x, y, 25); thing('hay', x + 48, y + 18, 8); wall('stone', [x - 60, y + 36], [x + 30, y + 38]); wood(x - 44, y - 16); }, ruin() { thing('ruin', x, y, 25); if (rn() < .6) wall('stone', [x + 34, y + 16], [x + 90, y + 14]); }, yard() { const t = o.theme === 'burnt' || rn() < .5 ? 'stone' : 'hedge'; wall(t, [x - 56, y + 20], [x + 40, y + 22], [x + 42, y - 34]); },
          fold() { const c = []; for (let q = 0; q <= 9; q++) { const e = .9 + q / 9 * 5; c.push([x + Math.sin(e) * 42, y + Math.cos(e) * 30]); } wall('stone', ...c); }, stones() { ring(6 + rn() * 3 | 0, x, y, 54, 36, (a, b) => thing('menhir', a, b, 6)); }, graves() { near0(5, 62, 44, 22, (a, b) => thing('grave', a, b, 4)); },
          boat() { thing('boat', x, y, 15); }, crates() { const w = 40 + rn() * 34; wall('crate', [x - w, y + j(8)], [x + w, y + j(8)]); }
        })[k]();
      }
      if (o.theme === 'forest') { const cx = X(1040) + j(180), cy = 440 + j(60), rx = 110 + rn() * 90; strew(26 + rn() * 26 | 0, 28, wood, (x, y) => Math.hypot((X(x) - cx) / rx, (y - cy) / 78) > 1 && Math.abs(X(x) - cx) > 36, 295, 650); }
      if (!way && o.road && !LAND.stream) way = rn() < .3 && span !== 'ridge' ? [Array.from({ length: 54 }, (q, i) => [i * 40 - 20, 640 + Math.sin(i * .5) * 12])] : [curve(1040 + j(150), 1040 + j(260), j(66))];
      // nothing solid is left standing in the water, and nothing blocks a bridge
      const wetAt = (x, y) => Math.abs(y - brook(x)) < 24 || WET.some(p => Math.hypot((p.x - x) / p.rx, (p.y - y) / p.ry) < 1.1), bar = (x, y) => LAND.stream && LAND.stream.over.some(b => Math.abs(b.x - x) < b.w + 26 && Math.abs(y - brook(b.x)) < 70); for (const l of [rocks, WOOD, THINGS]) for (let i = l.length; i--;) if (wetAt(l[i].x, l[i].y) || bar(l[i].x, l[i].y) || (l !== rocks && CROPS.some(p => p.k !== 'lawn' && Math.abs(p.x - l[i].x) < p.w / 2 && Math.abs(p.y - l[i].y) < p.h / 2))) l.splice(i, 1);
      if (way) {                                            // the road goes round nobody: whatever stood in it is cleared, and walls have a gap there
        const off = (x, y) => { let d = 1e9; for (const l of way) for (let i = 1; i < l.length; i++) { const p = l[i - 1], q = l[i], ex = q[0] - p[0], ey = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey))); d = Math.min(d, Math.hypot(p[0] + ex * t - x, p[1] + ey * t - y)); } return d; };
        for (const l of [rocks, WOOD, THINGS]) for (let i = l.length; i--;) if (off(l[i].x, l[i].y) < 13 + l[i].r) l.splice(i, 1); for (let i = WET.length; i--;) if (off(WET[i].x, WET[i].y) < WET[i].rx * .8 + 12) WET.splice(i, 1); for (let i = CROPS.length; i--;) if (off(CROPS[i].x, CROPS[i].y) < CROPS[i].w * .5) CROPS.splice(i, 1);
        for (const w of WALLS.splice(0)) { const n = Math.max(2, Math.ceil(Math.hypot(w.x1 - w.x0, w.y1 - w.y0) / 8)), at = t => [w.x0 + (w.x1 - w.x0) * t, w.y0 + (w.y1 - w.y0) * t]; let from = -1; for (let i = 0; i <= n + 1; i++) { const ok = i <= n && off(...at(i / n)) > 17; if (ok && from < 0) from = i; if (!ok && from >= 0) { if (i - 1 - from > 1) { const a = at(from / n), b = at((i - 1) / n); WALLS.push({ k: w.k, x0: a[0], y0: a[1], x1: b[0], y1: b[1] }); } from = -1; } } }
      }
      for (let i = WET.length; i--;) if (hills.some(q => Math.hypot((WET[i].x - q.x) / (q.rx + WET[i].rx * .8), (WET[i].y - q.y) / (q.ry + WET[i].ry)) < 1)) WET.splice(i, 1);
      for (let i = WALLS.length; i--;) { const w = WALLS[i]; if ([0, .25, .5, .75, 1].some(t => wetAt(w.x0 + (w.x1 - w.x0) * t, w.y0 + (w.y1 - w.y0) * t) || bar(w.x0 + (w.x1 - w.x0) * t, w.y0 + (w.y1 - w.y0) * t))) WALLS.splice(i, 1); }
    }
    function clear(x, y) { return hills.every(q => Math.hypot((X(x) - q.x) / q.rx, (y - q.y) / q.ry) > 1.15); }
    for (let i = rocks.length; i--;) if (rocks[i].x < FIELD.x0 - 30 || rocks[i].x > FIELD.x1 + 30) rocks.splice(i, 1);
    set(ROCKS, rocks); set(HILLS, hills); set(ROADS, way && (o.road || LAND.stream || lay === 'track' || lay === 'wild') ? way : o.road && !LAND.stream ? [curve(1040, 1040 + j(230), j(60))] : []); if (o.road && ['meadow', 'ridge', 'hedges'].includes(lay)) set(ROADS, [Array.from({ length: 54 }, (q, i) => [i * 40 - 20, (lay === 'ridge' ? 600 : 625) + Math.sin(i * .5) * 12])]);   // some roads run across the field
    set(SOLID, [...ROCKS, ...WOOD, ...THINGS]); set(COVER, SOLID);
  }
  const brook = x => LAND.stream ? LAND.stream.y + Math.sin(x * .012 + LAND.stream.ph) * 13 + Math.sin(x * .031 + LAND.stream.ph * 2) * 4 : -1e4;
  const nigh = (w, x, y) => { const dx = w.x1 - w.x0, dy = w.y1 - w.y0, t = Math.max(0, Math.min(1, ((x - w.x0) * dx + (y - w.y0) * dy) / (dx * dx + dy * dy))); return Math.hypot(w.x0 + dx * t - x, w.y0 + dy * t - y); };
  // how fast anyone can go here: water, bog and walls all hold people up
  function going(x, y) {
    const q = LAND.stream; if (q && Math.abs(y - brook(x)) < q.w / 2 && !q.over.some(b => Math.abs(b.x - x) < b.w)) return .42;
    for (const p of WET) if (((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < .9) return p.k === 'bog' ? .5 : .4; for (const w of WALLS) if (nigh(w, x, y) < 4) return .3; return 1;
  }
  // somebody close behind a wall is hard to hit
  function behind(x0, y0, x1, y1) {
    for (const w of WALLS) { const ax = w.x1 - w.x0, ay = w.y1 - w.y0, dx = x1 - x0, dy = y1 - y0, c = dx * ay - dy * ax; if (Math.abs(c) < 1e-6) continue; const t = ((w.x0 - x0) * ay - (w.y0 - y0) * ax) / c, u = ((w.x0 - x0) * dy - (w.y0 - y0) * dx) / c, L = Math.hypot(dx, dy); if (t > 0 && t < 1 && u > -.02 && u < 1.02 && (1 - t) * L < 30 && t * L > 18) return true; } return false;
  }

  const KINDS = {
    // ours. label: what to call it; full: men in a whole company; worth: how much one soldier counts for when weighing up a fight
    // the four sorts of recruit. They turn up with knives and tunics, and everything else comes out of KIT below. Artillery at least brings its old guns
    foot: { side: 0, art: 66, label: 'Infantry', full: 30, worth: .72, files: 15, gx: 6.6, gy: 9.6, walk: 13, run: 24, melee: 0.1, morale: 88, loose: 1 },
    riders: { side: 0, art: 67, label: 'Riders', full: 18, worth: 1.75, files: 9, gx: 11.6, gy: 19, walk: 23, run: 46, melee: 0.11, morale: 92, loose: 1, size: 4, hp: 2, shock: 1.4, saddle: 1 },
    guns: { side: 0, art: 68, label: 'Gunners', full: 12, worth: 2.9, files: 6, gx: 15, gy: 10, walk: 9, run: 16, range: 235, reload: 12.5, acc: [0.6, 0.6], melee: 0.09, morale: 84, loose: 1, guns: 1, spread: 19, barrel: 8 },
    brutes: { side: 0, art: 69, label: 'Trolls', full: 4, worth: 19, few: 1, regen: 9, hp: 7, save: .1, files: 4, gx: 23, gy: 21, walk: 11, run: 22, melee: 0.34, cleave: 1, shock: 1.2, morale: 190, loose: 3, size: 6.2 },
    // how companies used to come, all in one piece. Saved games turn them into the above
    guard: { side: 0, art: 5, label: 'Guards', full: 24, worth: 2.8, guard: .08, files: 12, gx: 8.4, gy: 10.6, walk: 14, run: 24, range: 142, reload: 4.6, acc: [0.45, 0.17], melee: 0.19, morale: 115, loose: 2.5 },
    // the late arms of the city. mortars throw high and cannot shoot at anything close; the steam tank is one machine that takes a great many hits
    mortar: { side: 0, art: 49, piece: 50, label: 'Siege mortars', full: 8, worth: 9, files: 4, gx: 16, gy: 10, walk: 7, run: 13, range: 390, near: 125, reload: 15, burst: [28, .42], acc: [0.6, 0.6], melee: 0.09, morale: 96, loose: 1, guns: 1, high: 1, spread: 21 },
    tank: { side: 0, art: 51, label: 'Steam tank', full: 1, worth: 140, files: 4, gx: 10, gy: 10, walk: 12, run: 21, range: 210, reload: 8.5, burst: [18, .42], acc: [0.6, 0.6], melee: 0.5, cleave: 2, dread: 1.6, save: .68, guard: .45, hp: 26, few: 1, morale: 999, loose: 0, size: 9, tank: 1 },
    // Lodge Illuminato: the mages, and the Porters who stand between them and everybody else
    mages: { side: 0, art: 52, label: 'Lodge mages', full: 12, worth: 5.2, files: 6, gx: 10.4, gy: 11, walk: 12, run: 22, range: 122, reload: 7.5, acc: [0.5, 0.3], arrow: 1, star: 2, melee: 0.09, morale: 98, loose: 1.5, cast: 235 },
    porters: { side: 0, art: 53, label: 'Lodge Porters', full: 20, worth: 3, files: 10, gx: 8.8, gy: 10, walk: 13, run: 25, melee: 0.35, save: .36, guard: .26, morale: 128, loose: 1.2, minds: 1 },
    // the Zikhari
    hooks: { side: 1, art: 2, label: 'Zikhari hooks', ai: 'wait', worth: 1, files: 10, gx: 8.4, gy: 9, walk: 10, run: 20, melee: 0.165, morale: 78, loose: 3 },
    spears: { side: 1, art: 3, label: 'Zikhari spears', ai: 'flank', worth: 1, files: 10, gx: 8.4, gy: 9, walk: 11, run: 19, melee: 0.185, morale: 78, loose: 3 },
    bows: { side: 1, art: 4, label: 'Zikhari bows', ai: 'shoot', arrow: 1, worth: .8, files: 14, gx: 7.8, gy: 9, walk: 10, run: 18, range: 100, reload: 6.5, acc: [0.2, 0.07], melee: 0.08, morale: 62, loose: 3 },
    // bandits: quick to come, quick to go
    cutters: { side: 1, art: 7, label: 'Bandit cutters', ai: 'rush', worth: .95, files: 11, gx: 8.6, gy: 9, walk: 12, run: 22, melee: 0.165, morale: 66, loose: 3 },
    xbows: { side: 1, art: 8, label: 'Bandit crossbows', ai: 'shoot', arrow: 1, worth: 1.1, files: 14, gx: 7.8, gy: 9, walk: 10, run: 19, range: 104, reload: 11.5, acc: [0.32, 0.1], melee: 0.08, morale: 60, loose: 2 },
    // the dead: slow, hard to put down with ball, and they never run
    risen: { side: 1, art: 9, label: 'Risen spears', ai: 'rush', dead: 1, save: .26, guard: .08, worth: 1.4, files: 11, gx: 8, gy: 9, walk: 8, run: 13, melee: 0.15, morale: 100, loose: 1.5 },
    wights: { side: 1, art: 10, label: 'Barrow guard', ai: 'rush', dead: 1, save: .44, guard: .24, worth: 2.6, files: 10, gx: 9, gy: 10, walk: 7.5, run: 13, melee: 0.31, morale: 100, loose: 2 },
    // bonestackers: a shield wall, and axemen who come round it
    shields: { side: 1, art: 11, label: 'Bonestacker shields', ai: 'rush', save: .3, worth: 1.6, files: 12, gx: 7.2, gy: 8.2, walk: 10, run: 18, melee: 0.21, morale: 100, loose: .6 },
    axes: { side: 1, art: 12, label: 'Bonestacker axes', ai: 'flank', worth: 1.5, files: 10, gx: 10, gy: 10.4, walk: 12, run: 24, melee: 0.32, morale: 95, loose: 3 },
    // beasts
    wolves: { side: 1, art: 13, label: 'Wolves', ai: 'flank', beast: 1, worth: .85, files: 10, gx: 10.6, gy: 11, walk: 18, run: 38, melee: 0.21, morale: 68, loose: 5, size: 3 },
    prowlers: { side: 1, art: 14, label: 'Prowlers', ai: 'rush', beast: 1, worth: 9, files: 4, gx: 26, gy: 26, walk: 13, run: 30, melee: 0.5, cleave: 2, morale: 150, loose: 4, size: 7.5, hp: 8, few: 1 },
    // and the ones who turn up as a war goes on. each: what the scouts say about meeting them
    broodlings: { side: 1, art: 32, label: 'Broodlings', ai: 'flank', beast: 1, tiny: 1, worth: .5, files: 12, gx: 7, gy: 7.4, walk: 15, run: 34, melee: 0.1, morale: 60, loose: 3, size: 2.2 },
    stargazers: { side: 1, art: 33, label: 'Sky-readers', ai: 'shoot', arrow: 1, star: 1, dread: 2.6, worth: 1.3, files: 12, gx: 8.4, gy: 9.4, walk: 10, run: 18, range: 116, reload: 9, acc: [0.26, 0.12], melee: 0.08, morale: 70, loose: 3 },
    highwaymen: { side: 1, art: 23, label: 'Highwaymen', ai: 'rush', worth: 2.2, files: 8, gx: 11.6, gy: 19, walk: 22, run: 42, range: 50, reload: 13, acc: [0.36, 0.14], melee: 0.15, morale: 76, loose: 2, size: 4, hp: 2, shock: 1.4, saddle: 1 },
    turncoats: { side: 1, art: 24, label: 'Turncoats', ai: 'shoot', worth: 1.25, files: 12, gx: 6.8, gy: 9.8, walk: 11, run: 20, range: 118, reload: 11, acc: [0.42, 0.16], melee: 0.12, morale: 74, loose: 1 },
    burning: { side: 1, art: 25, label: 'Burning Dead', ai: 'rush', dead: 1, fire: 1, dread: 1.1, save: .1, worth: 1.75, files: 9, gx: 9.4, gy: 10, walk: 12, run: 22, melee: 0.21, morale: 100, loose: 3 },
    bloodguard: { side: 1, art: 26, label: 'Blood Guard', ai: 'rush', dead: 1, save: .45, guard: .22, worth: 2.7, files: 8, gx: 9.4, gy: 10, walk: 8, run: 14, melee: 0.3, morale: 100, loose: .6 },
    nerackha: { side: 1, art: 27, label: 'Nerackha', ai: 'flank', dead: 1, fly: 1, few: 1, dread: 5, worth: 8, hp: 5, save: .15, files: 4, gx: 24, gy: 20, walk: 22, run: 42, melee: 0.45, cleave: 2, morale: 999, loose: 4, size: 5.5 },
    barezarks: { side: 1, art: 28, label: 'Crow Barezarks', ai: 'rush', mad: 1, worth: 1.9, files: 9, gx: 9.4, gy: 10, walk: 14, run: 28, melee: 0.36, morale: 400, loose: 3.4 },
    throwers: { side: 1, art: 29, label: 'Axe throwers', ai: 'shoot', arrow: 1, spin: 1, worth: 1.4, files: 11, gx: 8.4, gy: 9.4, walk: 12, run: 22, range: 64, reload: 6.4, acc: [0.44, 0.24], melee: 0.17, morale: 84, loose: 2 },
    treemen: { side: 1, art: 30, label: 'Treemen', ai: 'rush', beast: 1, few: 1, bark: 1, worth: 11, hp: 14, save: .42, guard: .1, files: 4, gx: 24, gy: 22, walk: 8, run: 13, melee: 0.55, cleave: 3, morale: 999, loose: 3, size: 7 },
    vipers: { side: 1, art: 31, label: 'Branch serpents', ai: 'flank', beast: 1, venom: 1, worth: 1.3, files: 9, gx: 10.6, gy: 11, walk: 15, run: 27, melee: 0.25, morale: 74, loose: 4, size: 3 },
    // the houses of the Highlands: a wall of spears and crossbows, with armoured riders held back for the moment it matters
    bills: { side: 1, art: 36, label: 'House spears', ai: 'rush', guard: .12, save: .12, worth: 1.4, files: 11, gx: 7.6, gy: 8.8, walk: 10, run: 18, melee: 0.23, morale: 92, loose: .8 },
    arbalests: { side: 1, art: 37, label: 'House crossbows', ai: 'shoot', arrow: 1, save: .06, worth: 1.3, files: 12, gx: 7.8, gy: 9, walk: 10, run: 18, range: 112, reload: 10.5, acc: [0.38, 0.13], melee: 0.16, morale: 84, loose: 1.2 },
    mailriders: { side: 1, art: 38, label: 'Mail riders', ai: 'rush', save: .1, guard: .1, worth: 3.6, files: 8, gx: 11.6, gy: 19, walk: 24, run: 46, melee: 0.24, morale: 92, loose: 1.6, size: 4, hp: 2, shock: 1.6, saddle: 1 },
    knights: { side: 1, art: 39, label: 'Highland knights', ai: 'rush', save: .3, guard: .16, worth: 4.6, files: 9, gx: 12, gy: 20, walk: 19, run: 44, melee: 0.3, morale: 125, loose: .8, size: 4.4, hp: 2, shock: 2.2, saddle: 1 },
    footknights: { side: 1, art: 40, label: 'Knights on foot', ai: 'rush', save: .28, guard: .24, worth: 2.35, files: 8, gx: 9.4, gy: 10, walk: 9, run: 16, melee: 0.36, morale: 125, loose: .8 },
    ogres: { side: 1, art: 41, label: 'Oath ogres', ai: 'rush', few: 1, worth: 20, hp: 8, save: .2, files: 4, gx: 22, gy: 20, walk: 9, run: 18, melee: 0.5, cleave: 3, morale: 180, loose: 3, size: 6 },
    // the second telling of each people. under: they dig; bomb and oil: what they throw; ghost: walks through anything; regen: wounds close
    diggers: { side: 1, art: 54, label: 'Zikhari diggers', ai: 'rush', worth: 1.35, files: 9, gx: 8.4, gy: 9, walk: 10, run: 20, melee: 0.2, morale: 84, loose: 3 },
    powder: { side: 1, art: 55, label: 'Powder thieves', ai: 'shoot', arrow: 1, bomb: 1, burst: [13, .3], worth: 1.5, files: 10, gx: 10, gy: 11, walk: 13, run: 27, range: 66, reload: 10, acc: [0.6, 0.6], melee: 0.1, morale: 66, loose: 4 },
    gast: { side: 1, art: 56, label: 'Gast', ai: 'rush', dead: 1, ghost: 1, save: .4, dread: 2.2, worth: 2.2, files: 9, gx: 9.6, gy: 10, walk: 10, run: 15, melee: 0.24, morale: 100, loose: 3 },
    banshees: { side: 1, art: 57, label: 'Banshees', ai: 'rush', dead: 1, fly: 1, ghost: 1, wail: 1, save: .56, guard: .5, worth: 3.6, files: 5, gx: 13, gy: 12, walk: 15, run: 26, melee: 0.14, morale: 100, loose: 4 },
    urks: { side: 1, art: 58, label: 'House Urks', ai: 'rush', drum: 1, save: .3, guard: .14, worth: 2.2, files: 10, gx: 8.4, gy: 9.2, walk: 10, run: 18, melee: 0.27, morale: 135, loose: .4 },
    warmage: { side: 1, art: 59, label: 'A house war-mage', ai: 'shoot', few: 1, hp: 5, save: .2, worth: 26, files: 4, gx: 10, gy: 10, walk: 11, run: 22, melee: 0.3, morale: 160, loose: 0, power: 'storm', first: 13, every: 13, cry: 'The war-mage calls lightning. Move out of the ring!' },
    wyverns: { side: 1, art: 60, label: 'Wyverns', ai: 'flank', fly: 1, few: 1, beast: 1, dread: 3, worth: 13.5, hp: 5, save: .1, files: 4, gx: 24, gy: 20, walk: 22, run: 46, melee: 0.48, cleave: 2, morale: 190, loose: 4, size: 5.5 },
    lanterners: { side: 1, art: 61, label: 'Lamp-oil men', ai: 'shoot', arrow: 1, oil: 1, worth: 2, files: 10, gx: 9.6, gy: 10, walk: 11, run: 21, range: 74, reload: 13, acc: [0.6, 0.6], melee: 0.14, morale: 82, loose: 2.4 },
    direwolves: { side: 1, art: 62, label: 'Dire wolves', ai: 'flank', beast: 1, few: 1, worth: 7.4, files: 5, gx: 20, gy: 20, walk: 19, run: 42, melee: 0.44, cleave: 1, hp: 4, morale: 150, loose: 5, size: 5 },
    mist: { side: 1, art: 63, label: 'Mist serpents', ai: 'flank', beast: 1, ghost: 1, venom: 1, save: .42, worth: 1.45, files: 8, gx: 11, gy: 11, walk: 14, run: 25, melee: 0.24, morale: 78, loose: 4, size: 3 },
    trolls: { side: 1, art: 64, label: 'Trolls', ai: 'rush', few: 1, regen: 6, worth: 30, hp: 8, save: .16, files: 4, gx: 23, gy: 21, walk: 9, run: 17, melee: 0.52, cleave: 2, morale: 190, loose: 3, size: 6.2, power: 'rock', first: 8, every: 9 },
    // ---- the wider world. Each people below comes in ranks: whoever is spent first, whoever holds, and whoever is kept back. See host() for how they use them
    // step: they keep to the beat of the Damket; master: holds up the dead; drink: how often a kill closes one of their own wounds; wade: at home in water
    // pin: whoever they have hold of can hardly walk away; hunt: goes for the shooters; ghost: iron passes through, and magic does not
    // chill: arrows that slow; brace: a charge breaks on them; second: they wait behind the line until it is joined; first: they go ahead of everybody
    cliffhands: { side: 1, art: 82, label: 'Zikhari cliffhands', ai: 'flank', worth: 1.25, files: 9, gx: 8.8, gy: 9.4, walk: 14, run: 28, melee: 0.23, morale: 82, loose: 3.4 },
    drakes: { side: 1, art: 84, label: 'Sand drake riders', ai: 'flank', save: .16, worth: 2.7, files: 8, gx: 12, gy: 18, walk: 19, run: 38, melee: 0.23, morale: 88, loose: 2.6, size: 4, hp: 2, shock: 1.3, saddle: 1 },
    murkhounds: { side: 1, art: 118, label: 'Murkhound riders', ai: 'flank', worth: 2, files: 9, gx: 11, gy: 17, walk: 21, run: 45, melee: 0.2, morale: 78, loose: 3.4, size: 3.8, hp: 2, shock: 1.3, saddle: 1 },
    pitspiders: { side: 1, art: 119, label: 'Pit spiders', ai: 'flank', beast: 1, venom: 1, worth: 2, files: 7, gx: 14, gy: 14, walk: 15, run: 32, melee: 0.27, dread: .8, hp: 2, morale: 90, loose: 5, size: 3.8 },
    talriders: { side: 1, art: 120, label: 'T\u00e1l-riders', ai: 'rush', arrow: 1, worth: 1.7, files: 9, gx: 11.6, gy: 18, walk: 24, run: 48, range: 54, reload: 7.5, acc: [0.42, 0.2], melee: 0.17, morale: 84, loose: 3, size: 4, hp: 2, shock: 1.1, saddle: 1 },
    frostbows: { side: 1, art: 80, label: 'Frost archers', ai: 'shoot', arrow: 1, chill: 1, worth: 1.35, files: 13, gx: 7.8, gy: 9, walk: 11, run: 20, range: 116, reload: 7.6, acc: [0.3, 0.11], melee: 0.13, morale: 86, loose: 2 },
    harpooners: { side: 1, art: 81, label: 'Harpooners', ai: 'shoot', arrow: 1, chill: 1, save: .16, worth: 1.75, files: 10, gx: 9, gy: 10, walk: 12, run: 22, range: 52, reload: 9, acc: [0.56, 0.34], melee: 0.22, brace: .3, morale: 92, loose: 2 },
    levy: { side: 1, common: 1, art: 85, label: 'Toitonne levy', ai: 'rush', first: 1, brace: .35, worth: .62, files: 14, gx: 6.8, gy: 8.6, walk: 9, run: 16, melee: 0.17, morale: 76, loose: 1.6 },
    levybows: { side: 1, common: 1, art: 86, label: 'Levy bowmen', ai: 'shoot', arrow: 1, worth: 1, files: 15, gx: 7.4, gy: 9, walk: 10, run: 18, range: 122, reload: 7, acc: [0.2, 0.07], melee: 0.08, morale: 58, loose: 2.4 },
    redaxes: { side: 1, art: 87, label: 'Blood Branch', ai: 'rush', mad: 1, save: .1, guard: .2, worth: 1.9, files: 9, gx: 9.4, gy: 10, walk: 13, run: 26, melee: 0.33, morale: 150, loose: 2.2 },
    wardsworn: { side: 1, noble: 1, art: 88, label: 'Ward-Sworn', ai: 'rush', second: 1, save: .3, guard: .26, worth: 2.4, files: 8, gx: 9.6, gy: 10, walk: 11, run: 21, melee: 0.36, morale: 120, loose: 1 },
    redorder: { side: 1, noble: 1, art: 89, label: 'The Red Order', ai: 'rush', second: 1, save: .46, guard: .2, worth: 2, files: 9, gx: 9, gy: 9.8, walk: 8, run: 15, melee: 0.29, morale: 130, loose: .6 },
    ironroot: { side: 1, noble: 1, art: 90, label: 'Iron Root', ai: 'rush', save: .5, guard: .16, worth: 5.6, files: 8, gx: 12.4, gy: 20, walk: 17, run: 41, melee: 0.28, morale: 135, loose: .6, size: 4.6, hp: 2, shock: 2.6, saddle: 1 },
    pegasus: { side: 1, art: 123, label: 'Pegasus knights', ai: 'rush', fly: 1, noble: 1, save: .36, guard: .16, worth: 7.4, files: 6, gx: 19, gy: 22, walk: 24, run: 52, melee: 0.3, morale: 135, loose: 1.4, size: 5, hp: 3, shock: 2.3, saddle: 1 },
    keepers: { side: 1, art: 124, label: 'Keepers', ai: 'shoot', wills: 1, few: 1, hp: 4, save: .3, guard: .2, worth: 13, files: 4, gx: 13, gy: 12, walk: 10, run: 20, melee: 0.24, morale: 170, loose: .8, power: 'still', first: 15, every: 5 },
    wardens: { side: 1, art: 125, label: 'Stone wardens', ai: 'rush', few: 1, save: .4, guard: .16, worth: 21, hp: 8, files: 4, gx: 22, gy: 20, walk: 8, run: 15, melee: 0.46, cleave: 2, morale: 999, loose: 1, size: 5.6 },
    // the Druimhir. steam: works at full strength until the boiler is empty. spray: scalds whoever is in front, and fills the boilers of the suits beside it. calm: nobody near them loses heart easily. digs: goes under and comes up behind
    holdshields: { side: 1, art: 140, label: 'Hold shields', ai: 'rush', hold: 1, save: .45, guard: .24, brace: .35, worth: 1.9, files: 11, gx: 7.6, gy: 8.6, walk: 8, run: 14, melee: 0.26, morale: 150, loose: .2 },
    holdbows: { side: 1, art: 141, label: 'Garrison crossbows', ai: 'shoot', arrow: 1, save: .2, guard: .1, worth: 1.9, files: 12, gx: 8, gy: 9, walk: 8.5, run: 15, range: 122, reload: 11.5, acc: [0.54, 0.24], melee: 0.16, morale: 112, loose: .6 },
    sturmhammers: { side: 1, art: 142, label: 'Sturmhammers', ai: 'rush', save: .34, guard: .16, worth: 2.5, files: 9, gx: 9.4, gy: 9.6, walk: 8, run: 15, melee: 0.35, dread: .5, morale: 135, loose: .8 },
    miners: { side: 1, art: 143, label: 'Miners', ai: 'rush', digs: 1, worth: 1.25, files: 10, gx: 8.8, gy: 9.4, walk: 9, run: 18, melee: 0.3, morale: 98, loose: 2 },
    stonepriests: { side: 1, art: 144, label: 'Stone priests', ai: 'rush', calm: 1, few: 1, hp: 6, save: .3, guard: .2, worth: 9, files: 4, gx: 12, gy: 11, walk: 8, run: 15, melee: 0.24, morale: 999, loose: 1 },
    steamsuits: { side: 1, art: 145, label: 'Dampfkleid', ai: 'rush', steam: 1, few: 1, hp: 5, save: .5, guard: .3, worth: 11, files: 4, gx: 18, gy: 17, walk: 8, run: 14, melee: 0.52, cleave: 2, dread: 1, morale: 240, loose: 1, size: 4.6 },
    kettles: { side: 1, art: 146, label: 'Kettles', ai: 'shoot', spray: 1, wheels: 1, few: 1, hp: 6, save: .3, guard: .1, worth: 9, files: 4, gx: 28, gy: 40, walk: 8, run: 13, range: 64, reload: 6.5, acc: [0, 0], melee: 0.16, morale: 150, loose: 1, size: 5.6 },
    marines: { side: 1, art: 92, label: 'Ibossum marines', ai: 'rush', hold: 1, save: .34, guard: .12, brace: .4, worth: 1.45, files: 12, gx: 7.6, gy: 9, walk: 10, run: 19, melee: 0.23, morale: 108, loose: .4 },
    blackco: { side: 1, art: 93, label: 'The Black Company', ai: 'rush', hold: 1, save: .2, brace: .7, worth: 1.4, files: 12, gx: 6.8, gy: 8.6, walk: 10, run: 18, melee: 0.25, morale: 112, loose: .3 },
    whiteco: { side: 1, art: 94, label: 'The White Company', ai: 'shoot', arrow: 1, save: .14, worth: 1.8, files: 13, gx: 7.6, gy: 9, walk: 10, run: 19, range: 126, reload: 9.6, acc: [0.44, 0.17], melee: 0.14, morale: 94, loose: .8 },
    palazzo: { side: 1, art: 95, label: 'Palazzo\u2019s Company', ai: 'flank', worth: 1.8, files: 10, gx: 9.4, gy: 10.2, walk: 13, run: 24, melee: 0.33, morale: 96, loose: 2.6 },
    bankguards: { side: 1, art: 96, label: 'Bank Guards', ai: 'rush', second: 1, save: .42, guard: .2, brace: .3, worth: 2.1, files: 9, gx: 8.6, gy: 9.8, walk: 10, run: 18, melee: 0.32, morale: 135, loose: .3 },
    stagknights: { side: 1, art: 97, label: 'Stag Knights', ai: 'rush', save: .42, guard: .12, worth: 5, files: 9, gx: 12, gy: 20, walk: 20, run: 45, melee: 0.27, morale: 128, loose: .8, size: 4.4, hp: 2, shock: 2.4, saddle: 1 },
    drowned: { side: 1, art: 99, label: 'The Drowned Levy', ai: 'rush', first: 1, dead: 1, wade: 1, pin: 1, save: .16, dread: .5, worth: 1.15, files: 12, gx: 7.8, gy: 8.8, walk: 7, run: 13, melee: 0.15, morale: 100, loose: 3 },
    werewolves: { side: 1, art: 100, label: 'Werewolves', ai: 'flank', few: 1, dread: 2.4, regen: 7, worth: 12, files: 5, gx: 17, gy: 17, walk: 18, run: 40, melee: 0.46, cleave: 1, hp: 5, morale: 170, loose: 4, size: 4.4 },
    nightmares: { side: 1, art: 101, label: 'Blood Knights', ai: 'rush', dead: 1, master: 1, drink: .4, dread: 1.8, save: .4, guard: .14, worth: 6.2, files: 8, gx: 12.4, gy: 20, walk: 20, run: 46, melee: 0.29, morale: 100, loose: .8, size: 4.4, hp: 2, shock: 2.2, saddle: 1 },
    gravehounds: { side: 1, art: 122, label: 'Grave hounds', ai: 'flank', dead: 1, beast: 1, hunt: 1, worth: 1.05, files: 8, gx: 10.6, gy: 12, walk: 20, run: 45, melee: 0.21, morale: 100, loose: 5, size: 3.4 },
    necromancers: { side: 1, art: 102, label: 'Necromancers', ai: 'shoot', master: 1, few: 1, hp: 4, save: .1, worth: 14, files: 4, gx: 12, gy: 11, walk: 10, run: 20, melee: 0.2, morale: 120, loose: 1, power: 'raise', first: 20, every: 16, cry: 'The necromancers call the fallen back to their feet' },
    vyrmaws: { side: 1, art: 103, label: 'Vyrmaws', ai: 'flank', dead: 1, leap: 1, fly: 1, few: 1, beast: 1, dread: 3.4, worth: 17, hp: 6, save: .14, files: 3, gx: 30, gy: 26, walk: 22, run: 46, melee: 0.52, cleave: 2, morale: 190, loose: 4, size: 6 },
    ketari: { side: 1, art: 105, label: 'Ketari runners', ai: 'shoot', step: 1, first: 1, arrow: 1, worth: 1.2, files: 11, gx: 9, gy: 10, walk: 16, run: 32, range: 66, reload: 6.8, acc: [0.4, 0.2], melee: 0.14, morale: 84, loose: 3.6 },
    urket: { side: 1, art: 106, label: 'Urket pikes', ai: 'rush', step: 1, hold: 1, save: .2, brace: .65, worth: 1.7, files: 13, gx: 6.8, gy: 8.6, walk: 9, run: 16, melee: 0.24, morale: 124, loose: .3 },
    shardamur: { side: 1, art: 107, label: 'Shar-Damur', ai: 'rush', step: 1, save: .5, guard: .3, worth: 2.7, files: 10, gx: 9.4, gy: 10, walk: 8, run: 14, melee: 0.26, morale: 145, loose: .2, size: 2.8 },
    naru: { side: 1, art: 108, label: 'Naru-Zhazra', ai: 'rush', step: 1, horn: 1, save: .16, worth: 2.1, files: 9, gx: 9.8, gy: 10.4, walk: 13, run: 29, melee: 0.42, dread: .8, morale: 400, loose: 3.4, size: 2.6 },
    wagons: { side: 1, art: 121, label: 'War wagons', ai: 'rush', step: 1, arrow: 1, few: 1, wheels: 1, saddle: 1, save: .3, worth: 9, hp: 6, files: 4, gx: 25, gy: 40, walk: 21, run: 44, range: 66, reload: 5, acc: [0.6, 0.35], melee: 0.42, cleave: 2, dread: 1.2, shock: 3, morale: 150, loose: 1.5, size: 7 },
    damket: { side: 1, art: 109, label: 'Keepers of the Damket', ai: 'rush', step: 1, second: 1, drum: 1, save: .3, worth: 2, files: 8, gx: 10, gy: 10.4, walk: 9, run: 16, melee: 0.25, morale: 150, loose: .6 },
    nodekeepers: { side: 1, art: 110, label: 'Node-Keepers', ai: 'shoot', step: 1, few: 1, hp: 4, save: .2, worth: 13, files: 4, gx: 12, gy: 11, walk: 10, run: 19, melee: 0.22, morale: 150, loose: 1, power: 'web', first: 12, every: 14, reachy: 260, cry: 'Node-Keepers wake the clay. It takes hold of ' },
    // wills: they hold somebody else's will. bound: the ones whose will is held
    thralls: { side: 1, bound: 1, art: 112, label: 'Thralls', ai: 'rush', first: 1, worth: .5, files: 13, gx: 7.8, gy: 8.8, walk: 10, run: 20, melee: 0.165, morale: 64, loose: 3.6 },
    elfspears: { side: 1, art: 113, label: 'White spears', ai: 'rush', hold: 1, save: .42, guard: .24, brace: .5, worth: 2.1, files: 11, gx: 8, gy: 9.4, walk: 11, run: 21, melee: 0.29, morale: 140, loose: .1 },
    elfbows: { side: 1, art: 114, label: 'Morning bows', ai: 'shoot', arrow: 1, save: .1, worth: 2.9, files: 12, gx: 8, gy: 9.4, walk: 13, run: 25, range: 150, reload: 7.4, acc: [0.46, 0.2], melee: 0.17, morale: 118, loose: .8 },
    bladedancers: { side: 1, art: 115, label: 'Blade-dancers', ai: 'flank', save: .18, guard: .36, worth: 2.8, files: 8, gx: 10, gy: 10.6, walk: 16, run: 33, melee: 0.4, cleave: 0, morale: 130, loose: 2.4 },
    stagriders: { side: 1, art: 116, label: 'White stags', ai: 'rush', save: .3, guard: .2, worth: 5.4, files: 8, gx: 12, gy: 19, walk: 23, run: 50, melee: 0.28, morale: 130, loose: 1, size: 4.2, hp: 2, shock: 2.2, saddle: 1 },
    // our own captains ride with a company and have no place in the lists. See S.gen
    // those who hold the strongholds. One each: hp is how many hits they take, cleave how many a blow can reach, power what they do every so often
    baron: { side: 1, art: 16, label: 'The Robber Baron', ai: 'rush', boss: 1, few: 1, worth: 20, hp: 10, save: 0.4, guard: .25, files: 4, gx: 10, gy: 10, walk: 9, run: 17, melee: 0.6, cleave: 2, morale: 999, loose: 0, power: 'rally', first: 16, every: 12 },
    knut: { side: 1, art: 17, label: 'Knut Stormrider', ai: 'rush', boss: 1, few: 1, worth: 105, hp: 9, save: 0.25, guard: .1, files: 4, gx: 10, gy: 10, walk: 10, run: 22, melee: 0.62, cleave: 2, morale: 999, loose: 0, power: 'storm', first: 12, every: 10 },
    hag: { side: 1, art: 18, label: 'The Death Hag', ai: 'rush', behind: 1, boss: 1, few: 1, worth: 45, hp: 7, save: 0.15, files: 4, gx: 10, gy: 10, walk: 11, run: 14, melee: 0.5, cleave: 2, morale: 999, loose: 0, power: 'raise', first: 22, every: 13 },
    webmother: { side: 1, art: 19, label: 'The Web Mother', ai: 'rush', boss: 1, few: 1, beast: 1, worth: 75, hp: 18, save: 0.2, guard: .1, files: 4, gx: 10, gy: 10, walk: 14, run: 25, melee: 0.6, cleave: 3, morale: 999, loose: 0, size: 10, power: 'web', first: 9, every: 11 },
    serpent: { side: 1, art: 20, label: 'The Cave Serpent', ai: 'rush', boss: 1, few: 1, beast: 1, worth: 75, hp: 15, save: 0.25, guard: .15, files: 4, gx: 10, gy: 10, walk: 13, run: 24, melee: 0.62, cleave: 3, morale: 999, loose: 0, size: 10, power: 'dive', first: 14, every: 15 },
    horned: { side: 1, art: 21, label: 'The Horned One', ai: 'rush', boss: 1, few: 1, beast: 1, worth: 110, hp: 19, save: 0.15, files: 4, gx: 10, gy: 10, walk: 12, run: 30, melee: 0.62, cleave: 3, morale: 999, loose: 0, size: 9, power: 'roar', first: 10, every: 12 },
    grandfather: { side: 1, art: 65, label: 'Grandfather Lintel', ai: 'rush', boss: 1, few: 1, regen: 4, worth: 150, hp: 19, save: 0.25, guard: .1, files: 4, gx: 10, gy: 10, walk: 9, run: 19, melee: 0.62, cleave: 3, morale: 999, loose: 0, size: 8.4, power: 'quake', first: 11, every: 12 },
    // the leaders of the wider world
    runward: { side: 1, art: 83, label: 'The Runward', ai: 'rush', boss: 1, few: 1, worth: 24, hp: 10, save: 0.3, guard: .22, files: 4, gx: 10, gy: 10, walk: 12, run: 24, melee: 0.58, cleave: 2, morale: 999, loose: 0, power: 'web', first: 10, every: 12, cry: 'Runward\u2019s ropes come down on ' },
    aldric: { side: 1, art: 91, label: 'Aldric of Karmouth', ai: 'rush', noble: 1, saddle: 1, boss: 1, few: 1, worth: 60, hp: 13, save: 0.46, guard: .26, files: 4, gx: 10, gy: 10, walk: 14, run: 30, melee: 0.64, cleave: 3, morale: 999, loose: 0, size: 5, power: 'rally', first: 13, every: 11, cry: 'Aldric lifts his sword and the levies turn round' },
    blackmaster: { side: 1, art: 98, label: 'The Blackmaster', ai: 'rush', behind: 1, boss: 1, few: 1, worth: 55, hp: 9, save: 0.34, guard: .34, files: 4, gx: 10, gy: 10, walk: 11, run: 21, melee: 0.62, cleave: 2, morale: 999, loose: 0, power: 'volley', first: 12, every: 13, cry: 'Blackmaster calls the volley!' },
    cael: { side: 1, art: 104, label: 'Lord Cael Ferrathorn', ai: 'rush', master: 1, boss: 1, few: 1, dread: 1.6, worth: 80, hp: 12, save: 0.36, guard: .3, files: 4, gx: 10, gy: 10, walk: 11, run: 24, melee: 0.66, cleave: 3, morale: 999, loose: 0, power: 'feast', first: 12, every: 10, cry: 'Lord Cael drinks, and his wounds close' },
    hildrun: { side: 1, art: 147, label: 'Oberstein Hildrun', ai: 'rush', boss: 1, few: 1, worth: 78, hp: 18, save: 0.46, guard: .26, files: 4, gx: 10, gy: 10, walk: 8, run: 15, melee: 0.62, cleave: 3, morale: 999, loose: 0, size: 5, power: 'quake', first: 14, every: 15, cry: 'Hildrun\u2019s hammer comes down. Nobody can keep their feet' },
    sharru: { side: 1, art: 111, label: 'Sharru of Urakhet', ai: 'rush', boss: 1, few: 1, worth: 75, hp: 16, save: 0.42, guard: .24, files: 4, gx: 10, gy: 10, walk: 9, run: 18, melee: 0.64, cleave: 3, morale: 999, loose: 0, size: 3.4, power: 'roar', first: 15, every: 13, cry: 'Sharru sounds the great horn' },
    fireprince: { side: 1, art: 117, label: 'The Prince of Fire', ai: 'rush', boss: 1, few: 1, worth: 85, hp: 9, save: 0.3, guard: .26, files: 4, gx: 10, gy: 10, walk: 12, run: 26, melee: 0.66, cleave: 3, morale: 999, loose: 0, power: 'fire', first: 14, every: 16, cry: 'Fire falls out of a clear sky. Move!' },
    // Cathair itself, for whoever plays against it: the same people and the same bronze guns, seen from the other end.
    // The city's name has a mark in it that nobody sees, because everywhere else the word stands for the player's own city
    dockers: { side: 1, art: 0, label: 'Dock companies', ai: 'shoot', worth: 1.2, files: 12, gx: 6.8, gy: 9.8, walk: 12, run: 22, range: 112, reload: 11.5, acc: [0.4, 0.15], melee: 0.13, morale: 80, loose: 1 },
    lockband: { side: 1, art: 1, label: 'Lock companies', ai: 'shoot', worth: 1.6, files: 12, gx: 6.8, gy: 9.8, walk: 12, run: 21, range: 128, reload: 9.5, acc: [0.46, 0.18], melee: 0.12, morale: 90, loose: .8 },
    cityguard: { side: 1, art: 5, label: 'Cath\u200cair Guards', ai: 'shoot', worth: 2.8, guard: .1, save: .1, files: 10, gx: 8.4, gy: 10.6, walk: 13, run: 23, range: 138, reload: 6.4, acc: [0.46, 0.18], melee: 0.2, morale: 120, loose: 1.6 },
    cityriders: { side: 1, art: 6, label: 'Cath\u200cair riders', ai: 'flank', worth: 2.6, files: 8, gx: 11.6, gy: 19, walk: 23, run: 47, melee: 0.19, morale: 100, loose: 1, size: 4, hp: 2, shock: 1.7, saddle: 1 },
    karl: { side: 1, art: 47, label: 'Karl Morrow', ai: 'rush', behind: 1, boss: 1, few: 1, worth: 50, hp: 11, save: 0.3, guard: .28, files: 4, gx: 10, gy: 10, walk: 12, run: 24, melee: 0.6, cleave: 2, morale: 999, loose: 0, power: 'volley', first: 12, every: 13, cry: 'Karl Morrow shouts one word, and every lock in the line goes off together' },
    // the lieutenants of the last lord, and the lord
    murdoch: { side: 1, art: 42, label: 'Murdoch mac Lachlainn', ai: 'rush', boss: 1, few: 1, worth: 18, hp: 9, save: 0.42, guard: .22, files: 4, gx: 10, gy: 10, walk: 10, run: 20, melee: 0.6, cleave: 2, morale: 999, loose: 0, power: 'rally', first: 14, every: 12, cry: 'Murdoch curses his men back into line' },
    sorcha: { side: 1, art: 43, label: 'Sorcha n\u00ed Fhearghail', ai: 'rush', boss: 1, few: 1, worth: 18, hp: 8, save: 0.25, guard: .2, files: 4, gx: 10, gy: 10, walk: 20, run: 40, melee: 0.55, cleave: 2, morale: 999, loose: 0, size: 4.4, saddle: 1, power: 'rally', first: 12, every: 11, cry: 'Sorcha rides down the line and her people turn round' },
    domhnall: { side: 1, art: 44, label: 'Domhnall mac Ailpein', ai: 'rush', boss: 1, few: 1, worth: 22, hp: 11, save: 0.4, guard: .2, files: 4, gx: 10, gy: 10, walk: 9, run: 17, melee: 0.62, cleave: 2, morale: 999, loose: 0, power: 'rally', first: 16, every: 13, cry: 'Domhnall calls on the oath' },
    eachann: { side: 1, art: 45, label: 'Eachann mac Rath', ai: 'rush', boss: 1, few: 1, worth: 26, hp: 11, save: 0.42, guard: .15, files: 4, gx: 10, gy: 10, walk: 18, run: 42, melee: 0.62, cleave: 2, morale: 999, loose: 0, size: 4.6, saddle: 1, power: 'rally', first: 12, every: 12, cry: 'Eachann lifts his lance and the riders close up' },
    torcall: { side: 1, art: 46, label: 'Torcall mac Donnchadh', ai: 'rush', boss: 1, few: 1, worth: 34, hp: 15, save: 0.45, guard: .28, files: 4, gx: 10, gy: 10, walk: 9, run: 18, melee: 0.66, cleave: 3, morale: 999, loose: 0, power: 'rally', first: 14, every: 11, cry: 'Torcall calls each man by his father\u2019s name' }
  };
  // ---- what a company can be given. A company has one thing from each slot, or whatever `bare` says when there is nothing.
  // for: who can carry it. cost: for a whole company of infantry, or for each sort of company in `price`. as: what other companies call it. two: it takes both hands. needs: it is no use without that.
  // w: how much more a company with it is worth in a fight. fx: what it does to a company's numbers
  const SLOTS = {
    piece: { name: 'Guns', bare: 'Old bronze guns' }, shot: { name: 'Shells', bare: 'Plain shell' }, lock: { name: 'Locks', bare: 'No locks' }, arm: { name: 'Hand weapons', bare: 'Knives' }, off: { name: 'Shields', bare: 'No shields' }, rank: { name: 'Experience', bare: 'New recruits' }, gear: { name: 'Made for them', bare: 'As they come' }, squad: { name: 'Squad weapon', bare: 'None' },
    head: { name: 'Headgear', bare: 'Cloth caps' }, body: { name: 'Armour', bare: 'None' }, coat: { name: 'Clothes', bare: 'Tunics' }, feet: { name: 'On the march', bare: 'Own shoes', as: { riders: ['Horses', 'Farm horses'], guns: ['Gun teams', 'Pushed by hand'] } }, pack: { name: 'Packs', bare: 'None' }, extra: { name: 'With the company', bare: 'Nobody' }
  };
  const SORTS = ['foot', 'riders', 'guns', 'brutes'], all4 = SORTS, over = (k, v) => { k.save = 1 - (1 - (k.save || 0)) * (1 - v); }, ward = (k, v) => { k.guard = 1 - (1 - (k.guard || 0)) * (1 - v); };
  const holes = (k, p) => { if (!race.i) k.pierce = p; };   // only Cathair has locks. The bows of other peoples go by the same names in here
  const musket = k => { k.range = 125; k.reload = 9.5; k.acc = [.36, .11]; holes(k, .55); k.melee = Math.max(k.melee, .15); k.walk -= 2; k.run -= 3; k.loose = 0; k.gx = 6.2; k.steady = 1; }, pistol = (k, kind) => { k.range = 58; k.reload = kind === 'riders' ? 13 : 11; k.acc = [.42, .18]; holes(k, .5); };
  const KIT = {
    pistol: { slot: 'lock', name: 'Pistols', for: ['foot', 'riders'], w: .3, does: 'Short reach, but they leave a hand free for a sword or a shield.', cost: { gold: 15, iron: 5 }, price: { riders: { gold: 20, iron: 5 } }, fx: pistol },
    musket: { slot: 'lock', name: 'Muskets', for: ['foot'], two: 1, w: .72, does: 'The city\u2019s own lock. Steady in a line, best in one volley up close, and armour only half stops the ball.', cost: { gold: 20, iron: 10 }, fx: musket },
    quick: { slot: 'lock', name: 'Quicklocks', for: ['foot', 'riders'], as: { riders: 'Quicklock pistols' }, two: 1, w: 1, does: 'Muskets that reload a quarter faster.', tells: { riders: 'Pistols that reload a quarter faster.' }, cost: { gold: 40, iron: 25 }, price: { riders: { gold: 45, iron: 20 } }, fx(k, kind) { if (kind === 'riders') pistol(k, kind); else musket(k); k.reload *= .74; } },
    long: { slot: 'lock', name: 'Long locks', for: ['foot'], two: 1, w: 1.05, does: 'Rifled barrels that hit from half as far again, and go through plate as if it were cloth. Slow to load.', cost: { gold: 60, wood: 5, iron: 30 }, fx(k) { musket(k); k.range = 185; k.acc = [.47, .22]; holes(k, .85); k.reload = 12; k.loose = 2; k.gx = 8; } },
    repeat: { slot: 'lock', name: 'Repeaters', for: ['foot'], two: 1, w: 1.75, does: 'Five shots before they load again. The lock the Guards carry. Lighter balls, so armour stops more of them.', cost: { gold: 85, iron: 30 }, build: ['barracks', 1], fx(k) { musket(k); k.range = 142; k.acc = [.42, .16]; holes(k, .35); k.reload = 5.6; k.loose = 2.5; k.gx = 8.4; k.gy = 10.6; k.files = 14; k.walk += 2; k.run += 2; k.steady = 0; } },
    carbine: { slot: 'lock', name: 'Carbines', for: ['riders'], w: .35, does: 'Short muskets for the saddle. They reach nearly twice as far as pistols.', cost: { gold: 45, iron: 15 }, fx(k) { k.range = 102; k.reload = 11; k.acc = [.42, .16]; holes(k, .5); } },
    cannon: { slot: 'lock', name: 'Shoulder cannons', for: ['brutes'], w: .55, does: 'A field gun with a strap on it. They fire from a standstill and club with it afterwards.', cost: { gold: 160, wood: 10, iron: 70 }, build: ['arsenal', 1], fx(k) { k.range = 195; k.reload = 12; k.acc = [.8, .8]; k.lob = [16, .32]; k.shock = 0; } },
    bayonet: { slot: 'arm', name: 'Bayonets', for: ['foot'], needs: 'two', w: .16, does: 'Half as deadly again hand to hand. They fit any lock that takes two hands.', cost: { gold: 20, iron: 15 }, fx(k) { k.melee = .225; k.spike = 1.25; } },
    sword: { slot: 'arm', name: 'Swords', for: ['foot', 'riders', 'guns'], as: { riders: 'Sabres' }, w: .3, does: 'Quick steel for close work. It cuts down anybody without armour, and the locks stay loaded.', tells: { riders: 'A proper edge for the charge.', guns: 'So that a raid on the guns is not the end of them.' }, cost: { gold: 35, iron: 20 }, price: { riders: { gold: 15, iron: 5 }, guns: { gold: 15, iron: 10 } }, fx(k, kind) { if (kind === 'riders') { k.melee = .17; k.shock = 1.7; } else { k.melee = kind === 'guns' ? .2 : .25; if (kind === 'foot') k.cut = 1.3; } } },
    pike: { slot: 'arm', name: 'Pikes', for: ['foot'], two: 1, w: .55, does: 'Four paces of ash. A charge that runs onto them is stopped dead, and riders come off worst.', cost: { gold: 20, wood: 15, iron: 5 }, fx(k) { k.melee = .24; k.spike = 1.7; k.brace = .55; k.gx = 6.2; k.loose = .5; } },
    lance: { slot: 'arm', name: 'Lances', for: ['riders'], w: .38, does: 'Nothing hits harder on the way in. Clumsy once they have stopped.', cost: { gold: 25, wood: 15, iron: 5 }, fx(k) { k.melee = .15; k.shock = 3.1; } },
    maul: { slot: 'arm', name: 'Tree clubs', for: ['brutes'], two: 1, w: .4, does: 'Most of a tree. It hits everybody in front of them.', cost: { gold: 35, wood: 35 }, fx(k) { k.melee = .5; k.cleave = 2; k.crush = .7; } },
    axe: { slot: 'arm', name: 'Great axes', for: ['brutes'], two: 1, w: .7, does: 'Made at the Shaft out of boiler plate. Three at a swing.', cost: { gold: 70, wood: 10, iron: 50 }, fx(k) { k.melee = .58; k.cleave = 3; k.crush = .85; } },
    shield: { slot: 'off', name: 'Shields', for: ['foot', 'brutes'], as: { brutes: 'Barn doors' }, w: .28, does: 'Stop about one blow or shot in four from the front, and very little from behind. They need a free hand.', cost: { gold: 20, wood: 20, iron: 5 }, price: { brutes: { gold: 20, wood: 40, iron: 10 } }, fx(k) { over(k, .03); ward(k, .03); k.front = .21; k.walk *= .96; } },
    mg: { slot: 'squad', name: 'Machine lock', for: ['foot'], needs: 'two', w: .32, does: 'One gun for the company. Long bursts that kill and frighten. It only fires when they stand still.', cost: { gold: 155, wood: 10, iron: 60 }, fx(k) { k.mg = 1; } },
    bombs: { slot: 'squad', name: 'Hand bombs', for: ['foot', 'brutes'], as: { brutes: 'Powder kegs' }, w: .25, does: 'Thrown a few at a time at anybody who gets close.', cost: { gold: 50, iron: 25 }, fx(k, kind) { k.toss = kind === 'brutes' ? { n: 2, every: 9, reach: 70, burst: [17, .34] } : { n: 4, every: 8.5, reach: 52, burst: [12, .3] }; } },
    helmet: { slot: 'head', name: 'Helmets', for: all4, w: .09, does: 'Turns a few shots and blades.', cost: { gold: 20, iron: 15 }, fx(k) { over(k, .07); ward(k, .07); } },
    tall: { slot: 'head', name: 'Bearskins', for: ['foot'], w: .08, does: 'No use at all, except that nobody wearing one likes to run away.', cost: { gold: 30 }, fx(k) { k.morale += 16; k.nerve = .85; } },
    padded: { slot: 'body', name: 'Padded coats', for: ['foot', 'riders', 'guns'], w: .1, does: 'Layers of old sailcloth. Cheap, and better than nothing.', cost: { gold: 15 }, fx(k) { over(k, .1); ward(k, .05); } },
    armour: { slot: 'body', name: 'Breastplates', for: all4, w: .22, does: 'Stop about one shot in four and some blades. A little slower on their feet.', cost: { gold: 55, iron: 35 }, price: { riders: { gold: 40, iron: 20 }, guns: { gold: 40, iron: 20 }, brutes: { gold: 70, iron: 50 } }, fx(k, kind) { over(k, kind === 'riders' ? .15 : .26); ward(k, .14); k.walk *= kind === 'riders' ? .98 : .94; } },
    plate: { slot: 'body', name: 'Full plate', for: ['foot', 'riders', 'brutes'], w: .5, does: 'Steel from neck to knee. Very hard to hurt, and slow.', cost: { gold: 130, iron: 90 }, price: { riders: { gold: 100, iron: 65 }, brutes: { gold: 150, iron: 110 } }, fx(k, kind) { over(k, kind === 'riders' ? .28 : .42); ward(k, .3); k.walk *= .84; k.run *= .86; } },
    uniform: { slot: 'coat', name: 'Uniforms', for: all4, w: .12, does: 'Soldiers who look like soldiers hold their nerve. Pick any colours, and change them for nothing.', cost: { gold: 15 }, fx(k) { k.morale += 12; } },
    boots: { slot: 'feet', name: 'Marching boots', for: ['foot', 'riders', 'guns', 'porters', 'mages'], as: { riders: 'Good horses', guns: 'Horse teams' }, w: .04, does: 'A good deal faster in battle.', cost: { gold: 20, wood: 5 }, price: { riders: { gold: 40 }, guns: { gold: 35, wood: 5 } }, fx(k) { k.walk *= 1.22; k.run *= 1.12; } },
    barding: { slot: 'feet', name: 'Horse armour', for: ['riders'], w: .3, does: 'Horses take one more wound before they fall. A little slower.', cost: { gold: 70, iron: 45 }, fx(k) { k.hp += 1; k.walk *= .92; k.run *= .94; } },
    pack: { slot: 'pack', name: 'Backpacks', for: ['foot', 'riders', 'guns', 'brutes', 'porters', 'mages'], as: { riders: 'Saddlebags', guns: 'Supply cart' }, w: 0, does: 'The army crosses the map faster for each company that has them, and they mend half as fast again in camp.', cost: { gold: 20, wood: 5 } },
    colours: { slot: 'extra', name: 'Colours and drums', for: ['foot', 'riders', 'brutes'], as: { riders: 'Standard and bugles', brutes: 'A very large drum' }, w: .1, does: 'They are much harder to frighten, and quicker to steady.', cost: { gold: 30, wood: 5 }, fx(k) { k.morale += 8; k.nerve = (k.nerve || 1) * .72; } },
    surgeon: { slot: 'extra', name: 'A surgeon', for: all4, w: 0, does: 'After a battle you win, seven in ten of the fallen are only wounded. Without one it is four.', cost: { gold: 40 } },
    field: { slot: 'piece', name: 'Field guns', for: ['guns'], w: .58, does: 'Proper bronze on proper wheels, with a shield for the crew. Further, faster and straighter.', cost: { gold: 100, wood: 10, iron: 30 }, fx(k) { k.range = 290; k.reload = 10; k.spread = 15; k.barrel = 0; k.walk -= 1; k.run -= 1; } },
    rifled: { slot: 'piece', name: 'Rifled guns', for: ['guns'], w: 1.05, does: 'Steel barrels. They reach a fifth further again, and the shells land closer to the mark.', cost: { gold: 220, wood: 10, iron: 90 }, fx(k) { k.range = 348; k.reload = 9; k.spread = 9; k.barrel = 4; k.walk -= 1; k.run -= 1; } },
    mortar: { slot: 'piece', name: 'Siege mortars', for: ['guns'], w: 1.1, does: 'Two fat barrels that throw over anything, from right across the field. Useless up close.', cost: { gold: 140, wood: 20, iron: 60 }, build: ['arsenal', 2], fx(k) { Object.assign(k, { piece: 50, barrel: 0, range: 390, near: 125, reload: 15, burst: [28, .42], high: 1, spread: 21, team: 6, gx: 11, walk: 7, run: 13 }); } },
    grape: { slot: 'shot', name: 'Grapeshot', for: ['guns'], w: .1, does: 'Tins of musket balls. Twice as deadly to anybody who gets close to the guns. No use in a mortar.', cost: { gold: 40, iron: 20 }, clash: 'mortar', fx(k) { k.grape = 1; } },
    fused: { slot: 'shot', name: 'Fused shells', for: ['guns'], w: .25, does: 'They burst wider, and just above the ground.', cost: { gold: 70, iron: 35 }, fx(k) { const [r, p] = k.burst || [17, .3]; k.burst = [r * 1.18, p * 1.15]; } }
  };
  // training. Each step of the barracks teaches one of these, and nobody can be taught it until that building stands
  KIT.drilled = { slot: 'rank', name: 'Drilled', for: [], w: .14, does: 'They know their left from their right. They hit a little harder, and take more frightening.', cost: { gold: 30 }, price: {}, build: ['barracks', 1], taught: 1, fx(k) { k.melee *= 1.08; k.morale += 7; if (k.acc) k.acc = k.acc.map(a => a * 1.06); } };
  KIT.veteran = { slot: 'rank', name: 'Veterans', for: [], w: .3, does: '', cost: { gold: 60 }, price: {}, build: ['barracks', 2], taught: 1, fx(k) { k.melee *= 1.18; over(k, .1); ward(k, .06); k.morale += 14; if (k.acc) k.acc = k.acc.map(a => a * 1.12); } };
  KIT.elite = { slot: 'rank', name: 'Guards', for: [], w: .48, does: 'The best there are. They hit far harder, take far more killing, and hardly ever run.', cost: { gold: 130 }, price: {}, build: ['barracks', 3], taught: 1, fx(k) { k.melee *= 1.3; over(k, .16); ward(k, .1); k.morale += 22; if (k.acc) k.acc = k.acc.map(a => a * 1.2); } };
  for (const [k, g] of [['foot', 1], ['riders', 1.6], ['guns', 1.6], ['brutes', 2.2], ['porters', 2], ['mages', 2.4]]) for (const [id, n] of [['drilled', 25], ['veteran', 60], ['elite', 120]]) { KIT[id].for.push(k); KIT[id].price[k] = { gold: Math.round(n * g / 5) * 5, iron: id === 'elite' ? 15 : id === 'veteran' ? 5 : 0 }; }
  for (const id in KIT) KIT[id].id = id;
  // the colours a uniform can be. Later on each people can bring colours of its own: add them here, and their looks in art.js
  const DYES = [null, { name: 'Skye blue', c: '#30437a' }, { name: 'Lockband motley', c: '#b35428' }, { name: 'Guard grey', c: '#6f869c' }, { name: 'Scarlet', c: '#ab342b' }, { name: 'Forest green', c: '#477349' }, { name: 'Cathair teal', c: '#1f7f86' }, { name: 'Night black', c: '#322f38' }];
  // who the player leads. Every people uses the same things under names of its own: see races.js. As in fitted and suit below, nothing else in the rules asks
  const RACES = root.Races, HOME_DYES = DYES.slice(); let race = RACES ? RACES.of() : { i: 0 }; const own = (l, id, kind) => race.i ? RACES.pick(l[id], kind) : 0;
  function as(id) { race = RACES ? RACES.of(id) : race; (race.dyes || []).forEach((q, i) => { DYES[i + 1] = { name: q[0], c: q[1] }; }); if (!race.i) HOME_DYES.forEach((q, i) => { DYES[i] = q; }); KINDS.brutes.label = race.brutes || 'Trolls'; ranks(); return race; }
  // what each level of training is called, and where it is taught, is different for every people
  const RANKED = ['drilled', 'veteran', 'elite'], EFFECT = ['They hit a little harder, and are harder to frighten.', 'They hit a fifth harder, and are harder to put down.', 'They hit far harder, take far more killing, and hardly ever run.'];
  function ranks() { const l = root.Definitions && root.Definitions.RANKS[race.i ? race.id : 'cath']; if (l) l.forEach((q, i) => { Object.assign(KIT[RANKED[i]], { name: q[0], does: q[1] + ' ' + EFFECT[i], build: [q[2], q[3]] }); }); }
  ranks();
  const HOMELY = { plate: ['Lined greatcoats', 'Strips of steel sewn inside a long wool coat. Very hard to hurt, and slow.'], barding: ['Padded horse cloths', 'Quilted wool down to the horse\u2019s knees. It takes one more wound before it falls. A little slower.'] };   // what Cathair calls the two that the other peoples make out of plate
  const call = (id, kind) => own(race.kit, id, kind) || (!race.i && HOMELY[id] ? HOMELY[id][0] : 0) || (KIT[id].as || {})[kind] || KIT[id].name, tells = (id, kind) => own(race.tells, id, kind) || (!race.i && HOMELY[id] ? HOMELY[id][1] : 0) || (KIT[id].tells || {})[kind] || KIT[id].does, slotOf = (s, kind) => { const q = SLOTS[s], a = own(race.slots, s, kind) || (q.as || {})[kind]; return a ? { name: a[0], bare: a[1] } : q; };
  const worn = kit => Object.keys(KIT).filter(id => kit && kit[id]), inSlot = (kit, slot) => worn(kit).find(id => KIT[id].slot === slot) || null, choices = (kind, slot) => Object.keys(KIT).filter(id => KIT[id].slot === slot && KIT[id].for.includes(kind) && !(race.without || []).includes(id)), slots = kind => Object.keys(SLOTS).filter(s => choices(kind, s).length);
  const twoLock = kit => { const l = inSlot(kit, 'lock'); return !!l && !!KIT[l].two; };
  // what stops two things being carried together. Of any pair, the one that was just picked stays
  function clashes(kit, id, kind) {
    const k = KIT[id], out = [], lock = inSlot(kit, 'lock'), arm = inSlot(kit, 'arm'), big = kind === 'foot'; for (const o of worn(kit)) {
      const q = KIT[o]; if (o === id) continue; if (q.slot === k.slot || k.clash === o || q.clash === id) { out.push(o); continue; }
      if (kind === 'riders') continue; const pair = (a, b) => (k.slot === a && q.slot === b) || (k.slot === b && q.slot === a); if (pair('off', 'lock') && (k.two || q.two || k.lob || !big)) out.push(o); else if (pair('off', 'arm') && (k.two || q.two || id === 'bayonet' || o === 'bayonet')) out.push(o); else if (big && pair('lock', 'arm') && k.two && q.two) out.push(o); else if (q.needs === 'two' && k.slot === 'lock' && !k.two) out.push(o);
    } return out;
  }
  // the kit with one thing more, or with one slot emptied. lost: what had to be put down for it. why: what is missing, when it cannot be carried at all
  function wear(kit, id, kind) { const k = KIT[id]; if (k.needs === 'two' && !twoLock(kit)) return { kit, lost: [], why: 'They need muskets, or another lock that takes two hands.' }; const lost = clashes(kit, id, kind), o = { ...kit, [id]: 1 }; for (const q of lost) delete o[q]; if (id === 'uniform' && !o.dye) o.dye = 6; const t = tidy(o); return { kit: t, lost: worn(kit).filter(q => !t[q] && KIT[q].slot !== k.slot) }; }
  function shed(kit, slot) { const o = { ...kit }, id = inSlot(kit, slot); if (id) delete o[id]; const t = tidy(o); return { kit: t, lost: worn(o).filter(q => !t[q]) }; }
  function tidy(kit) { const o = { ...kit }; if (!twoLock(o)) for (const id of worn(o)) if (KIT[id].needs === 'two') delete o[id]; if (!o.uniform) delete o.dye; return o; }
  // how the drawings are told what to put on somebody: a number with a place in it for each thing that shows. See human, rider and warrior in art.js
  const LOCKS = { pistol: 1, musket: 2, quick: 2, long: 3, repeat: 4, carbine: 5, cannon: 6 }, ARMS = { sword: 1, pike: 2, lance: 2, maul: 3, axe: 2 };
  function suit(kind, kit, gun) {
    const q = kit || {}; if ((KINDS[kind] || {}).own) return q.veteran ? 1 : 0; let v = (q.armour || q.plate ? 1 : 0) + (q.bayonet ? 2 : 0) + (gun ? 4 : 0) + (q.pack ? 8 : 0) + (q.quick ? 16 : 0); if (!SORTS.includes(kind)) return (q.armour ? 1 : 0) + (q.bayonet ? 2 : 0) + (gun ? 4 : 0) + (q.boots || q.pack ? 8 : 0) + (q.quick ? 16 : 0);
    let l = 0, a = 0; for (const id in LOCKS) if (q[id]) l = LOCKS[id]; if (kind === 'riders' && q.quick) l = 1; for (const id in ARMS) if (q[id]) a = ARMS[id]; return race.i * 2097152 + v + l * 32 + a * 256 + (q.shield ? 1024 : 0) + (q.helmet ? 2048 : q.tall ? 4096 : 0) + (q.uniform ? q.dye || 6 : 0) * 8192 + (q.boots ? 65536 : 0) + (q.padded ? 131072 : 0) + (q.plate ? 262144 : 0) + (q.barding ? 524288 : 0) + (q.bombs ? 1048576 : 0);
  }
  const CLAN = { hooks: 'zik', spears: 'zik', bows: 'zik', cutters: 'bandit', xbows: 'bandit', risen: 'dead', wights: 'dead', shields: 'sea', axes: 'sea', wolves: 'beast', prowlers: 'beast', broodlings: 'zik', stargazers: 'zik', highwaymen: 'bandit', turncoats: 'bandit', burning: 'dead', bloodguard: 'dead', nerackha: 'dead', barezarks: 'sea', throwers: 'sea', treemen: 'beast', vipers: 'beast', bills: 'house', arbalests: 'house', mailriders: 'house', knights: 'house', footknights: 'house', ogres: 'house', diggers: 'zik', powder: 'bandit', gast: 'dead', banshees: 'dead', urks: 'house', warmage: 'house', wyverns: 'sea', lanterners: 'sea', direwolves: 'beast', mist: 'beast', trolls: 'troll', cliffhands: 'zik', drakes: 'zik', murkhounds: 'zik', pitspiders: 'zik', talriders: 'sea', frostbows: 'sea', harpooners: 'sea' };
  // the peoples a generated map can be given. common and strong: who fills their bands, early and late. share: how many of a kind equal one ordinary cutter.
  // folk: what they are called in the world. host, flag, line, seats, seat, taken: how the map shows what they hold
  const PEOPLES = {
    cath: { name: 'Cath\u200cair', low: 'Cath\u200cair', home: 1, face: 1, about: 'A harbour city of dockers, smiths and weavers that threw out its lords, and then kept the guns.', ways: 'They stand in a line and shoot, and their riders look for your bowmen. Close the distance quickly, or bring shields. They are ordinary people up close.', folk: 'Cath\u200cair', common: ['lockband', 'dockers', 'cityriders'], strong: ['cityguard', 'cityriders', 'lockband'], boss: 'karl', theme: 'castle', host: 'Free city of Cath\u200cair', flag: 15, line: '#2b8f96', seats: ['stockade'], taken: ['Lock companies from Cath\u200cair hold the gate, and have painted a white shag on it.', 'Cath\u200cair freed it from its lord, and has not left.'] },
    zik: { name: 'Zikhari', folk: 'Zikhari', common: ['hooks', 'spears', 'bows', 'cliffhands', 'murkhounds'], strong: ['pitspiders', 'stargazers', 'diggers', 'drakes', 'murkhounds'], boss: 'runward', theme: 'cave' },
    sea: { name: 'Bonestackers', folk: 'Bonestackers', common: ['shields', 'axes', 'throwers', 'talriders'], strong: ['barezarks', 'frostbows', 'talriders', 'harpooners', 'shields'], boss: 'knut', theme: 'coast' },
    toit: { name: 'Toitonnes', low: 'Toitonnes', face: 91, about: 'A whole country on the march in red. Most of them are farmers with a long pike. The rest are knights, and the reason the farmers do not go home.', ways: 'The levies come first to tire you out, and the knights walk through them. The farmers stand while they can see a knight, so break the knights and they will run.', folk: 'Toitonnes', common: ['levy', 'levybows', 'redaxes'], strong: ['wardsworn', 'redorder', 'ironroot', 'pegasus', 'levy'], boss: 'aldric', theme: 'castle', host: 'Aldric\u2019s Red Order', flag: 130, line: '#d8443a', seats: ['stockade', 'den'], seat: { name: 'Karmouth-in-the-Field', about: 'A ditch, a palisade and a chapel with a red tree painted on the door. Ten thousand poor men sleep around it.' }, taken: ['The Red Tree is painted on every door.', 'The young men have been marched off with the levy.'] },
    ibo: { name: 'Ibossum', low: 'the companies of Ibossum', face: 98, about: 'A trading city that has never raised an army, because it can afford other people\u2019s. Every company is paid on the last day of the month.', ways: 'They stop out of reach behind pikes and let their crossbows work. Go to them, or bring guns. Riders break on the pikes.', folk: 'Ibossum', common: ['marines', 'whiteco', 'palazzo'], strong: ['blackco', 'bankguards', 'stagknights', 'whiteco'], boss: 'blackmaster', theme: 'castle', host: 'Blackmaster\u2019s companies', flag: 131, line: '#e8963c', seats: ['stockade', 'den'], seat: { name: 'Paymaster\u2019s Camp', about: 'Straight streets of tents, a strongroom on wheels, and a clerk who writes down everything.' }, taken: ['A clerk from Ibossum has put a price on everything in it.', 'Company tents stand in the market, in very straight rows.'] },
    vamp: { name: 'The Sanguine Concord', low: 'Concord', face: 104, about: 'An old family with excellent manners and no reflections. The drowned walk in front, and the family rides behind.', ways: 'The drowned hold you in place while hounds and Blood Knights go for whoever is held. The dead only stand while a necromancer or somebody of the blood is left, so go for those.', folk: 'The Concord', common: ['drowned', 'risen', 'gravehounds', 'necromancers'], strong: ['wights', 'nightmares', 'banshees', 'necromancers', 'vyrmaws', 'bloodguard', 'werewolves'], boss: 'cael', theme: 'crypt', host: 'Lord Cael\u2019s court', flag: 132, line: '#c03050', seats: ['barrows'], seat: { name: 'Ferrathorn', about: 'A tall black house with every window lit and nobody\u2019s shadow in them.' }, taken: ['The shutters stay closed all day.', 'Nobody has been seen here since the lamps were put out.'] },
    ur: { name: 'The Ur', low: 'Ur', face: 111, about: 'The people of the first city, come up the river to see what was built on top of it. Grey skin, dark iron and yellow cloth, and one drum for all of them.', ways: 'They march to a drum. While it is slow they are hard to move, and when it quickens they hit hard and leave their backs open. Break the drum and they lose the beat. Three blasts of a horn mean the Naru-Zhazra.', folk: 'The Ur', common: ['ketari', 'urket', 'damket'], strong: ['shardamur', 'naru', 'wagons', 'nodekeepers', 'urket'], boss: 'sharru', theme: 'camp', host: 'Sharru\u2019s people', flag: 133, line: '#d8a24a', seats: ['den', 'stockade'], seat: { name: 'New Urakhet', about: 'Mud-brick walls the colour of the ground, and a drum that has not stopped in nine days.' }, taken: ['The walls have been plastered with river clay.', 'Drums sound in the square from dusk to dawn.'] },
    elf: { name: 'The Eternals', low: 'Eternals', face: 117, about: 'They ruled everybody for three thousand years, left, and have come back to ask why the house is in such a state. Everything about them shines. Their servants wear gold over their eyes.', ways: 'Thralls come first, and cannot run while a Keeper is watching. Bring the Keepers down and every thrall goes home. Their bows reach further than your muskets, so close with them quickly.', folk: 'The Eternals', common: ['thralls', 'elfbows', 'elfspears'], strong: ['elfspears', 'keepers', 'bladedancers', 'stagriders', 'wardens', 'elfbows'], boss: 'fireprince', theme: 'grove', host: 'Prince of Fire\u2019s household', flag: 134, line: '#58c4d0', seats: ['den', 'barrows'], seat: { name: 'Unending Court', about: 'White towers that were not here last week. It is always early morning inside.' }, taken: ['Everybody in it wears a gold collar.', 'The clocks have stopped, and the trees are in blossom.'] },
    drui: { name: 'Druimhir', low: 'Druimhir', face: 145, about: 'The people of the mountain holds. They are short, broad and very patient, and they found out what steam can do forty years ago. They have told nobody.', ways: 'They come at a walk behind their shields, and they do not run away. The steam suits in front hit like a small cart, until the boilers are empty. So make them march, make them wait, and break the kettles that fill them up. Watch the ground behind you for miners.', folk: 'Druimhir', common: ['holdshields', 'holdbows', 'miners'], strong: ['sturmhammers', 'steamsuits', 'holdshields', 'kettles', 'stonepriests'], boss: 'hildrun', theme: 'mine', host: 'Hildrun\u2019s holds', flag: 135, line: '#7fae74', seats: ['mines', 'stockade'], seat: { name: 'Grautal Claim', about: 'A stone gate in the hillside, a chimney, and a notice that says whose rock this is. The notice is four pages long.' }, taken: ['Somebody is digging under it, day and night.', 'A copper pipe comes up in the square, and steam comes out of it.'] }
  };
  // ---- what sets one soldier apart from another. Numbers alone make everybody a little better or a little worse; these decide who is good against whom
  // pierce: how much of any armour their shot ignores; crush: the same for a heavy blade; spike: how much better they are against riders and anything big; cut: how much better against people in no armour
  // front: how much more their shield stops from ahead; bone: nothing there to pierce, and arrows go straight through
  const EDGE = {
    pierce: { holdbows: .6, turncoats: .5, whiteco: .5, arbalests: .5, xbows: .4, harpooners: .55, throwers: .35, ketari: .4, talriders: .35, wagons: .6 },
    crush: { sturmhammers: .7, steamsuits: .85, hildrun: .85, miners: .35, axes: .65, redaxes: .65, footknights: .65, wardsworn: .5, palazzo: .55, naru: .6, urks: .4, ogres: .8, trolls: .8, treemen: .8, wardens: .8 },
    spike: { spears: 1.4, risen: 1.4, bills: 1.5, levy: 1.6, urket: 1.7, blackco: 1.7, marines: 1.4, elfspears: 1.5, bankguards: 1.4 },
    cut: { cutters: 1.25, cliffhands: 1.35, bladedancers: 1.45, barezarks: 1.3, werewolves: 1.3, gravehounds: 1.3, direwolves: 1.3 },
    front: { holdshields: .22, shields: .22, marines: .18, elfspears: .2, shardamur: .18 },
    bone: { risen: 1, drowned: 1, burning: 1, gast: 1, banshees: 1, nerackha: 1, mist: 1, vyrmaws: 1, gravehounds: 1 }
  };
  for (const e in EDGE) for (const id in EDGE[e]) { const k = KINDS[id]; k[e] = EDGE[e][id]; if (e === 'front') { k.save = Math.round(Math.max(.06, (k.save || 0) - k.front) * 100) / 100; k.guard = Math.round(Math.max(.04, (k.guard || 0) - k.front * .75) * 100) / 100; } }
  const BLOWS = 2;                                          // how long a fight at close quarters takes: twice the time between blows, and twice as long before it wears anybody down
  // How deadly everything is. Two lines that meet face to face can hold one another for a long time, which leaves time to get somebody round the side. A company that is hit from there does not last
  const HARM = { arc: [.42, .9, 2], boss: .7, shock: [.7, 1.3, 1.9], shot: .88, wear: .7, nerve: [0, .5, 1.6] };
  const bulky = k => !!k.saddle || (k.size || 0) >= 3.8, armour = k => k.bone ? 0 : k.save || 0;
  // the same in words, the most telling first: [a few words, a sentence]
  function strengths(k) {
    const l = [], add = (a, b) => l.push([a, b]);
    if (k.steam) add('Runs on steam', 'Terribly strong until the boiler is empty, and then slow and weak. A kettle beside them fills it up again.'); if (k.spray) add('Scalds', 'Armour is no help against steam. It also fills the boilers of steam suits close by.');
    if (k.calm) add('Steadies others', 'Nobody near them loses heart easily.'); if (k.digs) add('Digs under', 'They can go down and come up behind the enemy.');
    if (k.pierce) add('Pierces armour', k.pierce >= .75 ? 'Armour hardly helps against them.' : 'Armour is only about half as good against them.');
    if (k.crush) add('Breaks armour', 'Heavy blows. Armour and shields do much less against them up close.');
    if (k.brace >= .3) add('Stops a charge', 'Riders who charge them from the front are thrown back.'); if (k.spike) add('Good against riders', 'Long points. They hit riders and big creatures much harder.');
    if (k.cut) add('Cuts down the unarmoured', 'Quick blades. Deadly against anybody without armour.');
    if (k.shock >= 2) add('Heavy charge', 'Most of the harm they do is in the first moment.'); if (k.front) add('Shield wall', 'Very hard to hurt from the front. Go round them.');
    if (k.chill) add('Slows', 'Whoever they hit can hardly walk for a moment.'); if (k.dread >= 1) add('Frightening', 'Fighting them is bad for the nerves.');
    if (k.fly) add('Flies', 'They go over the line and come down where they like.'); if (k.bone) add('Little to hit', 'Arrows and shot mostly go straight through. Use blades or magic.');
    if (armour(k) >= .3) add('Heavy armour', 'Arrows glance off. Bring locks, crossbows or great axes.'); if (k.guard >= .3) add('Turns blades aside', 'Hard to beat up close. Shoot them.');
    if (k.range >= 145 && !k.guns) add('Long reach', 'They start shooting before most can answer.');
    return l;
  }
  // things made for one kind of company alone, for the peoples who have companies of their own, and for the steam tank. Each is worked out by research
  // edge: hits harder. hide: harder to put down. shot: throws or shoots further and faster. charge: a harder charge
  const MADE = { edge: k => { k.melee *= 1.22; }, hide: k => { over(k, .14); ward(k, .06); if (k.hp > 1) k.hp = Math.ceil(k.hp * 1.35); }, shot: k => { k.range *= 1.15; k.reload *= .8; }, charge: k => { k.shock *= 1.3; k.run *= 1.1; } }, SAYS = { edge: 'They hit a fifth harder.', hide: 'They are harder to put down.', shot: 'They shoot further, and load a fifth faster.', charge: 'Their charge hits nearly a third harder, and they come in faster.' };
  const GEAR = {
    boiler: ['hide', 'Boiler plate', 'tank'], wavy: ['edge', 'Waved blades', 'redaxes'], temper: ['hide', 'Tempered plate', 'wardsworn redorder'], longlance: ['charge', 'Long lances', 'ironroot'], harness: ['hide', 'Winged harness', 'pegasus'],
    silk: ['hide', 'Grave silk', 'necromancers'], kingplate: ['hide', 'Kings\u2019 plate', 'wights'], fireshoe: ['charge', 'Fire shoes', 'nightmares'], stitched: ['hide', 'Stitched wings', 'vyrmaws'], veil: ['hide', 'Mourning veils', 'banshees'],
    drumguard: ['hide', 'Drum guards', 'damket'], sickle: ['edge', 'Red sickles', 'naru'], onager: ['shot', 'Twin onagers', 'wagons'], gateshield: ['hide', 'Gate shields', 'shardamur'], clayskin: ['hide', 'Clay skins', 'nodekeepers'],
    dawn: ['shot', 'Dawn strings', 'elfbows'], paired: ['edge', 'Paired blades', 'bladedancers'], tines: ['charge', 'Silver tines', 'stagriders'], seams: ['hide', 'Gold seams', 'wardens'],
    weighted: ['edge', 'Weighted heads', 'sturmhammers'], riveted: ['hide', 'Riveted boilers', 'kettles'], piston: ['edge', 'Long pistons', 'steamsuits'], steelpick: ['edge', 'Steel picks', 'miners'], stonecoat: ['hide', 'Stone coats', 'stonepriests']
  };
  const TOLD = root.Definitions || { PARTS: {}, RANKS: {} }; for (const id in TOLD.PARTS) GEAR[id] = TOLD.PARTS[id];   // more of them, from lore.js
  for (const id in GEAR) { const [sort, name, who] = GEAR[id]; KIT[id] = { id, slot: 'gear', name, for: who.split(' ').map(k => k === 'tank' ? k : 'own' + k), w: .2, does: SAYS[sort], cost: { gold: 60, iron: 15 }, price: { tank: { gold: 150, iron: 70 } }, fx: MADE[sort] }; }
  for (const p in PEOPLES) { const q = PEOPLES[p]; q.id = p; q.share = {}; for (const k of [...q.common, ...q.strong]) { q.share[k] = Math.round(100 / KINDS[k].worth) / 100; if (!CLAN[k]) CLAN[k] = p; } }
  // a people with companies of its own: each is one of the KINDS above, brought over to this side under the name `own` and its kind, and can be trained and given packs
  KIT.surgeon.for = [...KIT.surgeon.for];
  if (RACES) for (const r of Object.values(RACES.LIST)) for (const id in r.own || {}) {
    const o = r.own[id], k = 'own' + id; KINDS[k] = { ...KINDS[id], side: 0, own: id, label: o.name, full: o.full }; KIT.pack.for.push(k); for (const [id, m] of [['drilled', .45], ['veteran', 1], ['elite', 2.1]]) { KIT[id].for.push(k); KIT[id].price[k] = { gold: Math.max(15, Math.round(o.cost.gold * .11 * m) * 5), iron: id === 'drilled' ? 0 : 5 + Math.round((o.cost.iron || 0) * .1 * m) * 5 }; } if (!KINDS[id].dead) KIT.surgeon.for.push(k); for (const g in GEAR) if (GEAR[g][2].split(' ').includes(id)) KIT[g].price[k] = { gold: Math.round(o.cost.gold * .06) * 5, iron: 5 + Math.round((o.cost.iron || 0) * .06) * 5 };
    for (const s of ['tells', 'kit', 'slots']) r[s] = { ...r[s] }; r.slots.rank = ['Experience', r.rank[2]];
  }
  function fitted(kind, kit) {                              // a company's numbers with its kit counted in
    const k = { ...KINDS[kind] }; if (kit) for (const id in KIT) if (kit[id] && KIT[id].fx && KIT[id].for.includes(kind)) KIT[id].fx(k, kind); if (kit && kit.hungry) k.morale *= .85; if (race.i && k.side === 0 && !k.own) { if (k.guns) { k.barrel = 4 * (race.i * 4 + (k.piece ? 3 : k.barrel === 8 ? 0 : k.barrel === 4 ? 2 : 1)); k.piece = 70; } else if (k.range && !k.lob && !k.cast && !k.tank) { k.arrow = 1; if (race.id === 'sea' && k.range < 60) k.spin = 1; } } return k;
  }
  const merit = kit => { let v = 1; for (const id in KIT) if (kit && kit[id]) v *= 1 + KIT[id].w; return v; };   // how much better the kit makes them

  function height(x, y) {
    let top = 0; for (const q of HILLS) {
      if (!q.h) continue; let dx = x - q.x, dy = y - q.y; if (q.a) { const c = Math.cos(q.a), n = Math.sin(q.a), e = dx * c + dy * n; dy = dy * c - dx * n; dx = e; }
      const d = Math.hypot(dx / q.rx, dy / q.ry); if (d >= 1) continue; const t = Math.min(1, (1 - d) / 0.5); top = Math.max(top, q.h * t * t * (3 - 2 * t));   // flat top, sloping sides
    } return top;
  }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // who fights when nobody says otherwise: the first battle
  const FIRST = {
    ours: [{ name: 'Skye Company', n: 30, kit: { musket: 1, uniform: 1, dye: 1 } }, { name: 'Lockband', n: 30, kit: { musket: 1, uniform: 1, dye: 2 } }],
    foes: [{ kind: 'hooks', n: 30, x: 1030, y: 236 }, { kind: 'spears', n: 30, x: 892, y: 226 }, { kind: 'bows', n: 30, x: 1176, y: 230 }]
  };

  function create(seed, sides) {
    const { ours, foes: theirs, general, rival } = sides || FIRST;
    let r = (seed || 1) >>> 0;
    const rnd = () => { r = (r + 0x6D2B79F5) >>> 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const S = { t: 0, units: [], ev: [], shots: [], over: null, marks: [], webs: [], dead: [], raised: 0, woken: 0, beats: [null, null], horns: [0, 0], lords: [0, 0], wills: [0, 0], held: [0, 0], calls: 0 };

    const man = (u, i, x, y, f) => ({ u, i, x, y, d: f, st: 'idle', t: rnd() * 9, load: 0, aim: -1, cd: rnd(), jx: (rnd() - .5) * u.k.loose * 2, jy: (rnd() - .5) * u.k.loose * 2, slot: i, seed: rnd(), hp: u.k.hp || 1, dead: false, foe: null, mv: 0, fd: 999, rush: 0, mg: 0, flash: undefined, belt: 0, beat: 0, pace: 1 });   // every soldier has the same fields from the start, which the browser runs much faster
    function addUnit(kind, name, x, y, f, n, art, kit) {
      const k = fitted(kind, kit);
      const u = { id: S.units.length, kind, art, k, side: k.side, name, kit: kit || {}, x, y, f, path: [], target: null, state: 'idle', morale: k.morale, hold: false, volley: 0, sol: [], n0: n, kills: 0, lost: 0, fled: 0, contact: 0, think: rnd(), plan: 0 };
      for (let i = 0; i < n; i++) u.sol.push(man(u, i, x, y, f));
      if (k.guns) u.guns = Array.from({ length: Math.ceil(n / (k.team || 4)) }, (q, i) => ({ x, y, d: f, load: 2 + i * 1.6, fired: -9, roll: 0 })); S.units.push(u);
      for (const s of u.sol) { const p = slotPos(u, s); s.x = p[0]; s.y = p[1]; }
      return u;
    }
    function slotPos(u, s) {
      const k = u.k, n = u.sol.length, files = Math.min(k.files, Math.max(4, n)), rank = Math.floor(s.slot / files);
      const inRank = Math.min(files, n - rank * files), file = s.slot % files - (inRank - 1) / 2;
      const c = Math.cos(u.f), q = Math.sin(u.f), lx = file * k.gx + s.jx, ly = rank * k.gy + s.jy, w = u.open > 0 ? (file < 0 ? -1 : 1) * 24 : 0;
      return [u.x - q * (lx + w) - c * ly, u.y + c * (lx + w) - q * ly];
    }
    // hand out places so that nobody has to walk through the whole unit
    function dress(u) {
      const c = Math.cos(u.f), q = Math.sin(u.f), files = Math.min(u.k.files, Math.max(4, u.sol.length));
      const a = u.sol.map(s => ({ s, fw: (s.x - u.x) * c + (s.y - u.y) * q, la: -(s.x - u.x) * q + (s.y - u.y) * c })).sort((p, o) => o.fw - p.fw);
      for (let i = 0; i < a.length; i += files) a.slice(i, i + files).sort((p, o) => p.la - o.la).forEach((e, j) => { e.s.slot = i + j; });
      u.df = u.f;
    }
    const mid = u => { if (u.midT === S.t && u.midN === u.sol.length) return u.midP; const p = middle(u); u.midT = S.t; u.midN = u.sol.length; u.midP = p; return p; };
    const middle = u => { let x = 0, y = 0; for (const s of u.sol) { x += s.x; y += s.y; } const n = u.sol.length || 1; return [x / n, y / n]; };
    const troops = () => live(0);
    const live = side => S.units.filter(u => u.side === side && u.sol.length && u.state !== 'gone' && !(u.under > 0));
    const foes = u => live(1 - u.side);
    function nearest(u, steady) {
      let b = null, bd = 1e9; const [x, y] = mid(u);
      for (const e of u.side ? troops() : foes(u)) { if (steady && e.state === 'rout') continue; const m = mid(e), d = Math.hypot(m[0] - x, m[1] - y); if (d < bd) { bd = d; b = e; } }
      return b && { u: b, d: bd, m: mid(b) };
    }
    // a captain on either side. fx: what they do for the companies near them, and for some things the whole field. See lever() in captains.js
    const PLAIN = { reach: 125, nerve: .72, load: 1, blade: 1.1, guard: 0, beast: 0, siege: 0, tough: 1 }, OLD = { steady: { nerve: .55 }, drill: { load: 1.2 } };
    function captain(o, h, side) { return { name: o.name, gift: o.gift, fx: o.fx || { ...PLAIN, ...OLD[o.gift] }, look: o.look, side, with: h, x: h.x, y: h.y + (side ? -1 : 1) * (Math.ceil(h.sol.length / h.k.files) * h.k.gy + 6), d: h.f, st: 'idle', t: 0, seed: (o.look + .5) / 4, cry: side ? 12 : 0, down: 0, mv: 0, slot: 0, u: { side, art: o.art || 22, name: o.name, kit: {}, k: { art: o.art || 22 }, climb: 0 } }; }
    const by = (u, r) => { const g = u.side ? S.foe : S.gen; if (!g || g.down) return null; if (g.with === u) return g; const m = mid(u); return Math.hypot(g.x - m[0], g.y - m[1]) < (g.fx.reach || 125) * r ? g : null; };
    const lords = u => { const a = mid(u); return S.units.some(o => o.side === u.side && o.k.noble && o.sol.length && o.state !== 'rout' && o.state !== 'gone' && (b => Math.hypot(a[0] - b[0], a[1] - b[1]) < 150)(mid(o))); };   // a farmer stands for as long as a knight is there to see it
    // what a great relic does in a battle. rule(id): 1 or 2 while the captain who carries it is on the field, or 0. Only the player's captains have them. See captains.js
    const rule = id => S.gen && !S.gen.down && S.gen.fx.rule && S.gen.fx.rule[id] || 0, firm = u => u.last || (!u.side && !u.wild && rule('colours') > 0 && (S.gen.with === u || (rule('colours') > 1 && !!by(u, 1))));
    const near1 = by; function shake(u, n) { if (u.k.boss || (n > 0 && firm(u))) return; let q0; if (n > 0 && u.k.bound && S.wills[u.side]) n *= .16; if (n > 0 && u.k.common) n *= lords(u) ? .62 : 1.12; if (n > 0 && u.k.nerve) n *= u.k.nerve; if (n > 0 && u.calm) n *= .5; if (u.led) n *= .75; if (n > 0 && (q0 = by(u, 1))) n *= q0.fx.nerve; if (n > 0 && u.ward > 0) n *= .4; if (n > 0 && u.side && !u.k.drum && !u.k.step && live(1).some(o => { if (!o.k.drum) return false; const a = mid(o), b = mid(u); return Math.hypot(a[0] - b[0], a[1] - b[1]) < 140; })) n *= .72; u.morale = Math.max(0, u.morale - n); }

    // where a blow comes from, by the way the whole company is facing. 0: in front, 1: the side, 2: behind
    const arc = (u, t) => { const a = mid(u), b = mid(t), q = Math.abs(wrap(Math.atan2(a[1] - b[1], a[0] - b[0]) - t.f)); return q < 1.25 ? 0 : q < 2.2 ? 1 : 2; }, harm = (u, t) => t.k.boss || t.k.tank ? HARM.boss : HARM.arc[arc(u, t)];
    // hammer and anvil: a company that is held in front and struck from another side loses heart quickly. One that is only struck from another side turns round, and that takes a while
    function pressed() {
      for (const t of S.units) {
        t.caught = 0; if (!(t.contact > 2) || !t.sol.length || t.state === 'rout' || t.k.boss || t.k.tank) continue; const by = new Map(); for (const s of t.sol) if (s.foe && s.fd < 12) by.set(s.foe.u, (by.get(s.foe.u) || 0) + 1);
        let held = 0, worst = 0, from = null; for (const [e, n] of by) { if (n < 2 && !e.k.few && !e.k.boss) continue; const a = arc(e, t); if (!a) held = 1; if (a > worst) { worst = a; from = e; } } if (!worst) continue;
        t.caught = worst; shake(t, HARM.nerve[worst] * (held ? 1 : .5)); if (!held) { const a = mid(from), b = mid(t), d = wrap(Math.atan2(a[1] - b[1], a[0] - b[0]) - t.f); t.f = wrap(t.f + clamp(d, -.17, .17)); }
        if (S.t > (t.nabbed || 0) && (held || worst > 1)) { t.nabbed = S.t + 25; S.ev.push({ k: 'caught', unit: t, held, by: from }); }
      }
    }
    const edge = (a, b) => (a.spike && bulky(b) ? a.spike : 1) * (a.cut && (b.guard || 0) + armour(b) * .5 < .16 ? a.cut : 1);
    // the Hag's bell. The first company to break or to be wiped out gets some of its dead back, and this time nothing frightens them
    function toll(u, x, y) {
      const q = S.gen && S.gen.fx.rule && S.gen.fx.rule.bell; if (!q || S.rung || u.side || u.wild || u.k.tank || u.k.guns || u.k.few || u.lost < 6) return false; const n = Math.min(u.lost, q > 1 ? 14 : 8), k = u.sol.length; x = clamp(x, FIELD.x0, FIELD.x1); y = clamp(y, FIELD.y0, FIELD.y1);
      S.rung = 1; u.lost -= n; u.last = 1; u.morale = u.k.morale; u.path = []; u.state = 'idle'; if (!k) { u.x = x; u.y = y; u.contact = 0; } for (let i = 0; i < n; i++) { const o = man(u, k + i, x + (i % 5 - 2) * 9, y + (i / 5 | 0) * 9, u.f); u.sol.push(o); S.ev.push({ k: 'rise', x: o.x, y: o.y }); }
      u.midT = -1; S.ev.push({ k: 'bell', unit: u, x, y }); return true;
    }
    function kill(s, by, how, from) {
      if (s.dead) return; if (s.u.ward > 0 && how !== 'crumble' && rnd() < .55) { S.ev.push({ k: 'warded', x: s.x, y: s.y }); return; }
      let sv = 0; if (how !== 'crumble') {
        const t = s.u.k, b = by ? by.k : t, shot = how === 'ball' || how === 'arrow', ahead = Math.abs(wrap(from + Math.PI - (s.u.contact && how === 'blade' ? s.u.f : s.d))) < 1.05 ? t.front || 0 : 0;
        if (how === 'blade') { sv = (t.guard || 0) + (t.boss ? 0 : armour(t) * .28) + ahead; if (b.crush && !t.ghost) sv *= 1 - b.crush; }
        else if (how === 'steam') sv = (t.save || 0) * .2;
        else { sv = (t.save || 0) + ahead + (s.u.wall && shot && Math.abs(wrap(from + Math.PI - s.u.f)) < .8 ? .18 : 0); if (t.ghost && (b.star || b.cast)) sv *= .2; else if (shot && !t.bone && b.pierce) sv *= 1 - b.pierce; else if (how === 'arrow' && !b.star) sv *= 1.22; }   // a shield wall is best met from the side, and bows are wasted on plate
        sv = Math.min(.82, sv);
      }
      if (how !== 'crumble') { const c = near1(s.u, 1); if (c && c.fx.guard && rnd() < c.fx.guard) { S.ev.push({ k: 'clash', x: s.x, y: s.y }); return; } }
      if (how === 'ball' && s.u.k.tiny && rnd() < .3) return;                          // small and quick
      if (sv && rnd() < sv) { S.ev.push({ k: 'clash', x: s.x, y: s.y }); return; }   // a shield stops it, or it goes between the ribs
      if (by && !by.side && s.u.side && s.hp > 1) s.hp = Math.max(1, s.hp - rule('pick'));
      if (--s.hp > 0) { S.ev.push({ k: 'clash', x: s.x, y: s.y }); shake(s.u, 1.5); return; }
      s.dead = true; const u = s.u;
      u.sol.splice(u.sol.indexOf(s), 1); u.lost++; if (by) by.kills++;
      if (by && how === 'blade' && !by.side && S.gen && S.gen.with === by && rule('cup') && !by.k.few) { by.cup = (by.cup || 0) + 1; if (by.cup >= 3 - rule('cup') && by.lost > 0 && by.sol.length) { by.cup = 0; by.lost--; const m = mid(by); by.sol.push(man(by, by.sol.length, m[0], m[1], by.f)); S.ev.push({ k: 'rise', x: m[0], y: m[1] }); } }
      shake(u, u.k.dead ? 0 : (u.side ? 4 : 4.4) * Math.min(3, 30 / Math.max(12, u.n0)));
      S.ev.push({ k: 'die', x: s.x, y: s.y, d: s.d, unit: u, how, seed: s.seed, slot: s.slot, a: from, mg: s.mg }); if (!u.k.beast && !u.k.boss && !u.k.fly && how !== 'crumble') S.dead.push([s.x, s.y]);
      for (const c of [S.gen, S.foe]) if (c && c.with === u && !c.down && rnd() < 1 / (3 * (u.sol.length + 2) * c.fx.tough)) wounded(c, from);   // the thinner the company, the more likely the next shot finds the captain
      if (!u.sol.length && how !== 'crumble' && toll(u, s.x, s.y)) return;
      if (u.k.bomb && how === 'ball' && rnd() < .3) { S.ev.push({ k: 'burst', x: s.x, y: s.y, small: 1 }); for (const e of S.units) if (e.state !== 'gone') for (const o of e.sol.slice()) if (Math.hypot(o.x - s.x, o.y - s.y) < 13 && rnd() < .3) kill(o, by, 'bolt', Math.atan2(o.y - s.y, o.x - s.x)); }   // a thief with a sack of powder is a poor neighbour
      if (u.k.power && !u.sol.length) S.marks = S.marks.filter(m => m.by !== u);
      if (u.k.boss) {                                       // the rest lose heart, and the dead come apart
        S.ev.push({ k: 'slain', unit: u }); S.marks = S.marks.filter(m => m.by !== u);
        if (u.leads) { u.leads.led = null; u.leads = null; }
        for (const f of live(u.side)) if (f !== u) { shake(f, 34); if (f.k.dead) for (const o of f.sol.slice()) if (rnd() < .5) kill(o, by, 'crumble', rnd() * 6.3); }
      }
      for (const o of u.sol) if (o.slot === s.slot + Math.min(u.k.files, u.sol.length + 1)) { o.slot = s.slot; break; }   // the man behind steps up
      u.sol.slice().sort((a, b) => a.slot - b.slot).forEach((o, i) => { if (!u.contact) o.slot = i; });
    }

    function segRock(x0, y0, x1, y1) {
      const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
      for (const o of COVER) {
        const t = clamp(((o.x - x0) * dx + (o.y - y0) * dy) / L, 0, 1), d = Math.hypot(x0 + dx * t - o.x, y0 + dy * t - o.y);
        if (d < o.r - 1 && Math.hypot(o.x - x0, o.y - y0) > o.r + 12) return o;
      }
      return null;
    }
    function lane(s, x1, y1) {                              // never fire through friends
      const dx = x1 - s.x, dy = y1 - s.y, L = dx * dx + dy * dy;
      for (const f of live(s.u.side)) if (f !== s.u) for (const o of f.sol) {
        const t = ((o.x - s.x) * dx + (o.y - s.y) * dy) / L;
        if (t > 0.03 && t < 0.97 && Math.abs((o.x - s.x) * dy - (o.y - s.y) * dx) / Math.sqrt(L) < 4) return false;
      }
      return true;
    }
    const reach = u => u.k.range * (height(...mid(u)) > 12 ? 1.2 : 1);
    function shoot(s, tu) {
      const u = s.u, c = (tu.led ? tu.sol.concat(tu.led.under > 0 ? [] : tu.led.sol) : tu.sol).map(o => [Math.hypot(o.x - s.x, o.y - s.y) + rnd() * 30, o]).sort((a, b) => a[0] - b[0]);
      if (!c.length) return false;
      const o = c[Math.floor(rnd() * Math.min(7, c.length))][1], d = Math.hypot(o.x - s.x, o.y - s.y), R = reach(u);
      if (d > R + 14 || !lane(s, o.x, o.y)) return false;
      const up = height(s.x, s.y) - height(o.x, o.y);
      let p = u.k.acc[0] + (u.k.acc[1] - u.k.acc[0]) * clamp(d / R, 0, 1) + (up > 8 ? .08 : up < -8 ? -.05 : 0) + (u.volley > 0 ? .05 : 0); p *= HARM.shot; if (!u.side) p *= storm; if (s.mg) p *= .55;
      const rock = segRock(s.x, s.y, o.x, o.y), arrow = !!u.k.arrow;
      const sure = !u.side && u.sure > 0 && rule('lock'); if (rock) p = 0; else if (sure) { p = 1; u.sure--; } else if (behind(s.x, s.y, o.x, o.y)) p *= arrow ? .75 : .5;
      const hit = rnd() < p, a = Math.atan2(o.y - s.y, o.x - s.x);
      let tx = o.x, ty = o.y;
      if (rock) { const q = Math.max(0, Math.hypot(rock.x - s.x, rock.y - s.y) - rock.r); tx = s.x + Math.cos(a) * q; ty = s.y + Math.sin(a) * q; }
      else if (!hit) { const m = d + 6 + rnd() * 34, e = a + (rnd() - .5) * .16; tx = s.x + Math.cos(e) * m; ty = s.y + Math.sin(e) * m; }
      const T = arrow ? .35 + d / 150 : d / 620;
      s.d = a; if (u.k.bomb || u.k.oil) { if (live(u.side).some(f => f.sol.some(q => q !== s && Math.hypot(q.x - o.x, q.y - o.y) < 16))) return false; u.thrown = (u.thrown || 0) + 1; const e = rnd() * 6.283, w = rnd() * 13; S.shots.push({ shell: 1, hand: 1, oil: u.k.oil, t: .55 + d / 110, T: .55 + d / 110, x0: s.x, y0: s.y, x1: o.x + Math.cos(e) * w, y1: o.y + Math.sin(e) * w, o: null, by: u, a }); S.ev.push({ k: 'loose', x: s.x, y: s.y, a, unit: u }); return true; }
      if (u.k.lob) { if (live(u.side).some(f => f.sol.some(q => q !== s && Math.hypot(q.x - o.x, q.y - o.y) < 27))) return false; const e = rnd() * 6.283, w = Math.sqrt(rnd()) * 13 * (.5 + d / R * .5), F = .25 + d / 420; S.shots.push({ shell: 1, flat: 1, burst: u.k.lob, t: F, T: F, x0: s.x + Math.cos(a) * 9, y0: s.y + Math.sin(a) * 9, x1: o.x + Math.cos(e) * w, y1: o.y + Math.sin(e) * w, o: null, by: u, a }); S.ev.push({ k: 'boom', x: s.x + Math.cos(a) * 8, y: s.y + Math.sin(a) * 8, a }); return true; }
      S.shots.push({ star: u.k.star, spin: u.k.spin, t: T, T, x0: s.x, y0: s.y, x1: tx, y1: ty, o: hit ? o : null, by: u, arrow, rock: !!rock, a });
      S.ev.push({ k: arrow ? 'loose' : 'fire', x: s.x, y: s.y, a, unit: u });
      return true;
    }

    // a battery. Four gunners work each gun. Shells go over the heads of friends and burst where they land, and anything that gets close is met with canister
    function battery(u, aimAt, marching, dt) {
      const k = u.k, n = Math.min(u.guns.length, Math.ceil(u.sol.length / (k.team || 4))), c = Math.cos(u.f), q = Math.sin(u.f), R = reach(u);
      u.guns.forEach((o, i) => {
        o.manned = i < n; if (!o.manned) return; const l = (i - (n - 1) / 2) * k.gx * 2, x = u.x - q * l + c * 9, y = u.y + c * l + q * 9, dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy), m = Math.min(d, k.run * 1.5 * dt);
        if (S.t < .1) { o.x = x; o.y = y; } else if (d > .5) { o.x += dx / d * m; o.y += dy / d * m; } if (d > 3) { o.roll += m; o.d = marching ? Math.atan2(dy, dx) : u.f; } if (marching || u.contact || d > 4) { o.load = Math.max(o.load, 2.5); return; } o.d = u.f;
        if ((o.load -= dt) > 0 || !aimAt || (u.hold && u.volley <= 0)) return; const t = aimAt.sol[rnd() * aimAt.sol.length | 0]; if (!t) return; const far = Math.hypot(t.x - o.x, t.y - o.y), a = Math.atan2(t.y - o.y, t.x - o.x), ours = live(u.side); o.d = a;
        if (far < 92 && !k.high) {
          if (ours.some(f => f !== u && f.sol.some(s => { const e = Math.hypot(s.x - o.x, s.y - o.y); return e < far && Math.abs(wrap(Math.atan2(s.y - o.y, s.x - o.x) - a)) < .22; }))) { o.load = .5; return; }
          let left = k.grape ? 13 : 7; for (const e of foes(u)) for (const s of e.sol.slice()) { const g = Math.hypot(s.x - o.x, s.y - o.y); if (left && g < 104 && Math.abs(wrap(Math.atan2(s.y - o.y, s.x - o.x) - a)) < .26 && rnd() < .62) { left--; if (rnd() < .38) kill(s, u, 'ball', a); shake(e, 1.4); } }
          S.ev.push({ k: 'boom', x: o.x, y: o.y, a, can: 1, quiet: k.piece === 70 });
        } else {
          const e = rnd() * 6.283, r = Math.sqrt(rnd()) * k.spread * (.6 + far / R * .6), x1 = t.x + Math.cos(e) * r + Math.cos(aimAt.f) * (aimAt.moving ? 9 : 0), y1 = t.y + Math.sin(e) * r + Math.sin(aimAt.f) * (aimAt.moving ? 9 : 0), T = k.high ? 1.5 + far / 230 : .7 + far / 260; if (ours.some(f => f.sol.some(s => Math.hypot(s.x - x1, s.y - y1) < (k.high ? 40 : 27)))) { o.load = .7; return; }   // never into a fight their own side is in
          S.shots.push({ shell: 1, high: k.high, t: T, T, x0: o.x, y0: o.y, x1, y1, o: null, by: u, a }); S.ev.push({ k: 'boom', x: o.x, y: o.y, a, quiet: k.piece === 70 });
        }
        o.load = k.reload * (.88 + rnd() * .24) / ((by(u, 1) || { fx: PLAIN }).fx.load); o.fired = S.t;
      });
    }
    function toss(u, dt) {                                  // hand bombs: a few at a time, and never where a friend would get one
      const q = u.k.toss; if (u.state === 'rout' || (u.fuse = (u.fuse === undefined ? 1 : u.fuse) - dt) > 0) return; let n = 0; for (const s of u.sol) {
        if (n >= q.n || !s.foe || s.fd < 17 || s.fd > q.reach) continue; const o = s.foe; if (live(u.side).some(f => f.sol.some(p => Math.hypot(p.x - o.x, p.y - o.y) < q.burst[0] + 4))) continue; const e = rnd() * 6.283, w = rnd() * 8, d = Math.hypot(o.x - s.x, o.y - s.y), T = .55 + d / 110, a = Math.atan2(o.y - s.y, o.x - s.x);
        S.shots.push({ shell: 1, hand: 1, burst: q.burst, t: T, T, x0: s.x, y0: s.y, x1: o.x + Math.cos(e) * w, y1: o.y + Math.sin(e) * w, o: null, by: u, a }); S.ev.push({ k: 'loose', x: s.x, y: s.y, a, unit: u }); s.d = a; n++;
      } u.fuse = n ? q.every * (.85 + rnd() * .3) : .35;
    }
    function land(b) {
      if (b.oil) { S.webs.push({ k: 'fire', x: b.x1, y: b.y1, r: 15, t: 7 }); S.ev.push({ k: 'blaze', x: b.x1, y: b.y1 }); for (const e of live(1 - b.by.side)) if (e.sol.some(s => Math.hypot(s.x - b.x1, s.y - b.y1) < 17)) shake(e, 2); return; }
      const [r, p] = b.burst || b.by.k.burst || [17, .3]; S.ev.push({ k: 'burst', x: b.x1, y: b.y1, big: r > 24, small: r < 14 }); for (const e of live(1 - b.by.side)) { const l = e.sol.filter(s => Math.hypot(s.x - b.x1, s.y - b.y1) < r + (e.k.size || 0)); if (!l.length) continue; shake(e, r < 14 ? 1.6 : 5); for (const s of l) for (let i = b.by.k.bomb && e.k.tank ? 5 : 1; i--;) if (s.hp !== 0 && rnd() < p * .75) kill(s, b.by, 'ball', Math.atan2(s.y - b.y1, s.x - b.x1)); }   // satchels are what stop a tank
    }
    // the steam tank: one gun in the nose. It fires on the move, only slower, and sweeps the ground in front with canister when anybody is close
    function engine(u, marching, dt) {
      const s = u.sol[0], k = u.k; u.load = (u.load === undefined ? 3 : u.load) - dt; if (!s || u.load > 0 || (u.hold && u.volley <= 0)) return; const R = reach(u), at = e => { const m = mid(e), d = Math.hypot(m[0] - s.x, m[1] - s.y); return { e, m, d, a: Math.atan2(m[1] - s.y, m[0] - s.x) }; };
      const l = foes(u).map(at).filter(e => e.d < R && Math.abs(wrap(e.a - s.d)) < (marching ? .9 : 1.5)).sort((a, b) => a.d - (a.e === u.target ? 60 : 0) - b.d + (b.e === u.target ? 60 : 0)), t = l[0]; if (!t) return;
      const ours = live(0); if (t.d < 84) {
        if (ours.some(f => f !== u && f.sol.some(o => { const e = Math.hypot(o.x - s.x, o.y - s.y); return e < 70 && Math.abs(wrap(Math.atan2(o.y - s.y, o.x - s.x) - t.a)) < .3; }))) { u.load = .6; return; }
        let left = 6; for (const e of foes(u)) for (const o of e.sol.slice()) { const g = Math.hypot(o.x - s.x, o.y - s.y); if (left && g < 98 && Math.abs(wrap(Math.atan2(o.y - s.y, o.x - s.x) - t.a)) < .36 && rnd() < .7) { left--; if (rnd() < .38) kill(o, u, 'ball', t.a); shake(e, 1.4); } }
        S.ev.push({ k: 'boom', x: s.x + Math.cos(t.a) * 10, y: s.y + Math.sin(t.a) * 10, a: t.a, can: 1 }); u.load = 7;
      } else {
        const o = t.e.sol[rnd() * t.e.sol.length | 0], e = rnd() * 6.283, w = rnd() * 12, x1 = o.x + Math.cos(e) * w, y1 = o.y + Math.sin(e) * w; if (ours.some(f => f.sol.some(q => Math.hypot(q.x - x1, q.y - y1) < 28))) { u.load = .7; return; }
        const T = .25 + t.d / 420; S.shots.push({ shell: 1, flat: 1, t: T, T, x0: s.x + Math.cos(t.a) * 14, y0: s.y + Math.sin(t.a) * 14, x1, y1, o: null, by: u, a: t.a }); S.ev.push({ k: 'boom', x: s.x + Math.cos(t.a) * 10, y: s.y + Math.sin(t.a) * 10, a: t.a }); u.load = k.reload * (marching ? 1.7 : 1) * (.9 + rnd() * .2);
      } s.flash = S.t; if (!marching) s.d = t.a;
    }
    // what the Lodge can do. Three charges at most, and one comes back every seven seconds
    function spell(u, what, quiet) {
      if (!(u.charge >= 1) || u.state === 'rout' || !u.sol.length) return false; const [x, y] = mid(u), R = u.k.cast, reachOf = l => l.map(o => { const m = mid(o); return { o, m, d: Math.hypot(m[0] - x, m[1] - y) }; }).filter(e => e.d < R); let t = null;
      if (what === 'ward') { const l = reachOf(live(0)).filter(e => e.o.state !== 'rout' && !(e.o.ward > 2) && !e.o.k.tank); for (const e of l) { const n = nearest(e.o, true); e.v = (e.o.contact > 1 ? 100 : 0) + (n ? Math.max(0, 90 - n.d) : 0) + (100 - Math.min(100, e.o.morale)) * .8 + (e.o === u ? -30 : 0); } l.sort((a, b) => b.v - a.v); t = l[0]; if (!t || (quiet && t.v < 60)) return false; t.o.ward = 9; t.o.morale = Math.min(t.o.k.morale, t.o.morale + 14); }
      else if (what === 'bind') { const l = reachOf(live(1)).filter(e => e.o.state !== 'rout' && !(e.o.stuck > 1.5)); for (const e of l) e.v = (e.o.k.shock ? 70 : 0) + (e.o.k.few ? 35 : 0) + (e.o.state === 'charge' ? 45 : 0) + (e.o.contact ? -40 : 0) + Math.min(24, e.o.sol.length) - e.d * .15; l.sort((a, b) => b.v - a.v); t = l[0]; if (!t || (quiet && t.v < 30)) return false; t.o.stuck = 6; t.o.under = 0; S.webs.push({ k: 'vine', x: t.m[0], y: t.m[1], r: 38, t: 6, of: t.o }); shake(t.o, 6); }
      else { const l = reachOf(live(1)).filter(e => e.o.state !== 'rout'); for (const e of l) e.v = (e.o.k.dead ? 60 : 0) + (e.o.k.boss ? 20 : 0) + e.o.sol.length * 1.5 + (e.o.k.dead ? 0 : (100 - Math.min(100, e.o.morale)) * .5) - e.d * .1; l.sort((a, b) => b.v - a.v); t = l[0]; if (!t) return false; shake(t.o, 21); const p = t.o.k.dead ? .27 : .12; let n = 0; for (const o of t.o.sol.slice()) if (rnd() < p * (t.o.k.few ? 2.4 : 1) && n++ < 9) kill(o, u, t.o.k.dead && !t.o.k.few ? 'crumble' : 'bolt', Math.atan2(o.y - y, o.x - x)); }
      u.charge--; u.waited = 0; u.spells = (u.spells || 0) + 1; for (const s of u.sol) if (s.st !== 'melee') s.flash = S.t; S.ev.push({ k: 'spell', what, x: t.m[0], y: t.m[1], x0: x, y0: y, unit: u, to: t.o, auto: quiet }); return true;
    }

    const aimed = s => rnd() < .12 && shoot(s, s.foe.u);
    function moveTo(s, x, y, v, dt) {
      if (s.u.stuck > 0) v *= .3;
      let dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy);
      if (d < 1.1) { s.mv = 0; return true; }
      if (s.u.climb > 0) v *= .6; else if (!s.u.k.fly && !s.u.k.ghost) for (const o of SOLID) {                              // go round, never into, a rock
        const ox = o.x - s.x, oy = o.y - s.y, od = Math.hypot(ox, oy);
        if (od < o.r + 7 && d > 12 && ox * dx + oy * dy > .2 * od * d) { const k = -oy * dx + ox * dy >= 0 ? d / od : -d / od; dx = (-oy - ox * .12 * Math.sign(k)) * k; dy = (ox - oy * .12 * Math.sign(k)) * k; d = Math.hypot(dx, dy); break; }
      }
      const up = height(s.x + dx / d * 4, s.y + dy / d * 4) - height(s.x, s.y);
      const m = Math.min(d, v * dt * (up > .4 && !s.u.k.fly ? .72 : 1) * (s.u.k.fly || s.u.k.ghost || s.u.k.wade ? 1 : going(s.x, s.y) * (s.u.k.dead && LAND.stream && going(s.x, s.y) < .45 ? .6 : 1)));   // the dead do not like running water
      s.x += dx / d * m; s.y += dy / d * m; s.mv = v;
      if (d > 2.5) s.d = Math.atan2(dy, dx);
      return false;
    }

    // ---- the beat. While the Damket sounds, everybody who marches to it keeps one pace. Slow: they are hard to move. Quick: they hit hard and arrive early, and anybody who gets round behind them does great harm. No drum, no beat
    const drums = side => live(side).some(u => u.k.drum && u.k.step && u.state !== 'rout');
    function tune(u) {
      const k = u.k0 || (u.k0 = u.k), b = k.step ? S.beats[u.side] : null, o = { ...k }; if (b) { if (b.quick) { o.walk *= 1.3; o.run *= 1.22; o.melee *= 1.26; o.brace = (k.brace || 0) * .4; o.save = (k.save || 0) * .7; o.bare = 1; } else { o.walk *= .92; o.run *= .88; over(o, .13); ward(o, .12); if (k.brace) o.brace = Math.min(.85, k.brace + .15); o.nerve = (k.nerve || 1) * .6; } }
      if (u.still > 0) { o.walk = o.run = .01; o.melee *= .1; o.guard = 0; o.range = 0; o.toss = 0; o.shock = 0; o.brace = 0; }
      if (k.steam && u.steam <= 0) { o.walk *= .55; o.run *= .5; o.melee *= .32; o.cleave = 0; o.guard = (k.guard || 0) * .4; o.dread = 0; o.cold = 1; } else if (u.blast > 0) { o.walk *= 1.35; o.run *= 1.5; o.melee *= 1.4; o.cleave = 3; o.dread = 2; }
      if (u.rage > 0) { o.run *= 1.2; o.melee *= 1.25; o.dread = (k.dread || 0) + 1; if (k.noble && k.shock) o.shock = k.shock * 1.35; } u.k = o;
    }
    const tuned = side => { for (const u of S.units) if (u.side === side && u.k.step) tune(u); };
    function beat(side, quick) { const b = S.beats[side]; if (!b || b.quick === quick || S.t < b.next) return false; b.quick = quick; b.next = S.t + 5; tuned(side); S.ev.push({ k: 'beat', side, quick }); return true; }
    // three blasts: the pikes step apart, and the Naru-Zhazra go through the gap
    function horn(side) {
      const l = live(side).filter(u => u.state !== 'rout'), red = l.filter(u => u.k.horn); if (!red.length || S.t < S.horns[side]) return false; S.horns[side] = S.t + 40; for (const u of l) if (u.k.hold && u.k.step && !u.contact) u.open = 8;
      for (const u of red) { u.rage = 12; u.morale = u.k.morale; tune(u); const n = nearest(u, true) || nearest(u); if (n && !side) { if (!u.target || !u.target.sol.length) u.target = n.u; order.charge(u); } const [x, y] = mid(u); S.ev.push({ k: 'roar', x, y, r: 90 }); } S.ev.push({ k: 'horn', side }); return true;
    }
    // every knight on a horse lowers a lance at once, and they all go for the same company
    const riders = side => live(side).filter(u => u.k.noble && u.k.shock && u.state !== 'rout');
    function lances(side, to) {
      const l = riders(side); if (!l.length || S.t < S.horns[side]) return false; S.horns[side] = S.t + 40; const c = mid(l[0]), foes = live(1 - side).filter(o => o.state !== 'rout'), open = foes.filter(o => !o.k.brace), t = to && to.sol.length ? to : (open.length ? open : foes).slice().sort((a, b) => far(mid(a), c) - (a.contact > 2 ? 90 : 0) - far(mid(b), c) + (b.contact > 2 ? 90 : 0))[0]; if (!t) return false;
      for (const u of l) { u.rage = 14; tune(u); if (!side && !(u.contact > 2)) { u.target = t; order.charge(u); } const [x, y] = mid(u); S.ev.push({ k: 'roar', x, y, r: 80 }); } S.ev.push({ k: 'lances', side, to: t }); return true;
    }
    // a Keeper says the word, and a whole company forgets what it was doing. It stands there with its arms at its sides until the word wears off
    const wills = side => live(side).filter(u => u.k.wills && u.state !== 'rout'), deaf = o => o.k.boss || o.k.tank || o.k.guns || o.state === 'rout' || o.still > 0 || o.k.wills;
    function subject(side, to) {
      const w = wills(side).filter(u => !(u.contact > 3)); if (!w.length) return null; const l = live(1 - side).filter(o => !deaf(o)).map(o => { const m = mid(o), d = Math.min(...w.map(u => far(mid(u), m))), n = nearest(o, true); return { o, m, d, v: (o.k.shock ? 30 : 0) + (o.state === 'charge' ? 25 : 0) + (o.contact > 2 ? 45 : 0) + (o.k.range && !o.contact ? 18 : 0) + Math.min(30, o.sol.length * (o.k.worth || 1) * .7) - (n ? n.d * .12 : 30) }; }).filter(e => e.d < 300); return l.find(e => e.o === to) || l.sort((a, b) => b.v - a.v)[0] || null;
    }
    function still(side, to) {
      if (S.t < S.horns[side]) return false; const t = subject(side, to); if (!t) return false; S.horns[side] = S.t + 36; const o = t.o; o.still = side ? 7 : 9; o.stuck = o.still; tune(o); if (!o.side) o.path = []; for (const u of wills(side)) for (const s of u.sol) s.flash = S.t;
      const w = wills(side).sort((a, b) => far(mid(a), t.m) - far(mid(b), t.m))[0], p = mid(w); S.ev.push({ k: 'still', side, to: o, x: t.m[0], y: t.m[1], x0: p[0], y0: p[1] }); return true;
    }
    // ---- steam. A boiler lasts for as long as nobody asks too much of it. Marching uses a little, fighting a good deal, and full steam a great deal. Beside a kettle it fills up again
    const suits = side => live(side).filter(u => u.k.steam && u.state !== 'rout');
    function fire(u, dt) {
      if (u.steam === undefined) u.steam = 100; if (S.over) return; const was = u.steam, p = mid(u), full = !(u.contact > 1) && live(u.side).some(o => o.k.spray && o.state !== 'rout' && far(mid(o), p) < 72);
      if (u.blast > 0 && (u.blast -= dt) <= 0) { u.blast = 0; tune(u); } u.steam = clamp(u.steam + dt * ((full ? 5 : 0) - (u.blast > 0 ? 2.6 : 0) - (u.contact ? 1 : u.moving ? .4 : .05)), 0, 100); u.filling = full && u.steam < 99;
      if (was > 25 && u.steam <= 25 && !u.warned) { u.warned = 1; S.ev.push({ k: 'tactic', unit: u, say: u.side ? 'Their steam suits are running low. Keep them busy' : u.name + ' is running low on steam. Bring them back to a kettle' }); } if (u.steam > 60) u.warned = 0;
      if (was > 0 && u.steam <= 0) { u.blast = 0; tune(u); S.ev.push({ k: 'tactic', unit: u, say: u.side ? 'The boilers are empty! They can hardly lift their hammers' : u.name + ' has no steam left. They can hardly move' }); } if (u.k.cold && u.steam > 15) tune(u);
    }
    function blast(side) {
      const l = suits(side).filter(u => u.steam > 12 && !(u.blast > 0)); if (!l.length || S.t < S.horns[side]) return false; S.horns[side] = S.t + 22; for (const u of l) { u.blast = 10; tune(u); const [x, y] = mid(u); S.ev.push({ k: 'hiss', x, y, n: 22 }); } S.ev.push({ k: 'steam', side }); return true;
    }
    function scald(u, dt) {                                 // the snout of a kettle: a cloud over whoever is close in front, and never over a friend
      for (const s of u.sol) {
        if ((s.load -= dt) > 0 || !s.foe || s.fd > u.k.range - 8 || u.state === 'rout' || u.moving || (u.hold && u.volley <= 0)) continue; const a = Math.atan2(s.foe.y - s.y, s.foe.x - s.x), R = u.k.range, into = (o, w) => Math.hypot(o.x - s.x, o.y - s.y) < R && Math.abs(wrap(Math.atan2(o.y - s.y, o.x - s.x) - a)) < w;
        if (live(u.side).some(f => f !== u && f.sol.some(o => into(o, .24)))) { s.load = .6; continue; } let left = 9; for (const e of foes(u)) { let n = 0; for (const o of e.sol.slice()) if (left && into(o, .36)) { left--; n++; if (rnd() < .5) kill(o, u, 'steam', a); } if (n) shake(e, 5); }
        s.d = a; s.flash = S.t; s.load = u.k.reload * (.85 + rnd() * .3); S.ev.push({ k: 'scald', x: s.x, y: s.y, a });
      }
    }
    // miners go down where they stand and come up behind somebody's back. The guns first, then the bows
    const prize = (u, to) => to && to.sol.length && to.state !== 'gone' ? to : live(1 - u.side).filter(o => o.state !== 'rout' && !o.k.fly).sort((a, b) => (b.k.guns ? 2 : b.k.range ? 1 : 0) - (a.k.guns ? 2 : a.k.range ? 1 : 0) || far(mid(a), mid(u)) - far(mid(b), mid(u)))[0];
    function dig(u, to) {
      if (!u.k.digs || u.state === 'rout' || u.contact || u.under > 0 || S.t < (u.dug || 0) || S.over) return false; const t = prize(u, to); if (!t) return false; const e = mid(t), [x, y] = mid(u), p = [clamp(e[0] - Math.cos(t.f) * 56, FIELD.x0 + 20, FIELD.x1 - 20), clamp(e[1] - Math.sin(t.f) * 56, FIELD.y0 + 6, FIELD.y1 - 6)], T = 4 + far(p, [x, y]) / 90;
      u.dug = u.side ? 1e9 : S.t + 40; u.under = 60; u.path = []; u.target = null; u.state = 'idle'; u.prey = t; S.ev.push({ k: 'dig', x, y }); S.marks.push({ k: 'dig', x: p[0], y: p[1], r: 34, t: T, T, by: u }); return t;
    }
    // the fallen of either side get up again. They fill the gaps in the nearest company of the dead first, and whoever is left over makes a company of their own until the day is done
    const fallen = (u, R) => { const [x, y] = mid(u); return S.dead.filter(p => Math.hypot(p[0] - x, p[1] - y) < R).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y)).slice(0, 10); };
    function wake(u, l) {
      const side = u.side, kind = side ? 'risen' : 'ownrisen'; S.dead = S.dead.filter(p => !l.includes(p)); if (side) S.raised += l.length; else S.woken += l.length; for (const p of l) S.ev.push({ k: 'rise', x: p[0], y: p[1] }); let left = l.slice();
      if (!side) for (const o of live(0).filter(o => o.k.dead && !o.k.few && !o.k.saddle && !o.wild && o.lost > 0).sort((a, b) => Math.hypot(mid(a)[0] - l[0][0], mid(a)[1] - l[0][1]) - Math.hypot(mid(b)[0] - l[0][0], mid(b)[1] - l[0][1]))) while (left.length && o.lost > 0) { const p = left.shift(); o.sol.push(man(o, o.sol.length, p[0], p[1], o.f)); o.lost--; o.midT = -1; }
      if (left.length > 3) { let x = 0, y = 0; for (const p of left) { x += p[0]; y += p[1]; } const w = addUnit(kind, 'Newly risen', x / left.length, y / left.length, side ? Math.PI / 2 : -Math.PI / 2, left.length, KINDS[kind].art); w.sol.forEach((o, i) => { o.x = left[i][0]; o.y = left[i][1]; }); dress(w); w.think = 1.5; w.wild = side ? 0 : 1; }
    }
    const callers = () => live(0).filter(u => u.k.power === 'raise' && u.state !== 'rout' && !(u.contact > 2)).map(u => [u, fallen(u, 260)]).sort((a, b) => b[1].length - a[1].length)[0];
    // the dead stand for as long as there is somebody to hold them up. When the last of those is gone, they come apart a few at a time
    function holding(side) {
      const l = live(side), c = side ? S.foe : S.gen, up = l.some(u => u.k.master && u.state !== 'rout') || (c && !c.down && c.blood); if (up) { S.held[side] = 1; return; } if (!S.held[side]) return; const d = l.filter(u => u.k.dead && !u.k.master); if (!d.length) return;
      if (S.held[side] === 1) { S.held[side] = 2; S.ev.push({ k: 'tactic', unit: d[0], say: side ? 'Their masters are gone. The dead are coming apart!' : 'Nobody is left to hold your dead up. They are coming apart!' }); } for (const u of d) for (const s of u.sol.slice()) if (rnd() < .022) kill(s, null, 'crumble', 0);
    }

    function rout(u) {
      if (u.state === 'rout' || (u.sol.length && toll(u, ...mid(u)))) return;
      u.state = 'rout'; u.path = []; u.target = null; S.ev.push({ k: 'rout', unit: u });
      for (const f of live(u.side)) if (f !== u) shake(f, 9);
    }

    // a boss marches with a company of his own, in front of it or just behind, and takes over another when it breaks
    const fit = h => h && h.sol.length && h.state !== 'rout' && h.state !== 'gone';
    function company(u) {
      if (fit(u.leads)) return u.leads; const was = u.leads, [x, y] = mid(u); if (was) was.led = null; u.leads = null; let bd = 1e9;
      for (const o of S.units) if (o.side === u.side && !o.k.boss && fit(o)) { const m = mid(o), d = Math.hypot(m[0] - x, m[1] - y) + (o.k.ai === 'shoot' ? 400 : 0) - (was ? 0 : o.sol.length * 40); if (d < bd) { bd = d; u.leads = o; } }
      if (u.leads) { u.leads.led = u; if (was) { u.leads.morale = Math.min(u.leads.k.morale, u.leads.morale + 20); S.ev.push({ k: 'leads', unit: u, of: u.leads }); } }
      return u.leads;
    }
    const post = (u, h) => { const d = (u.k.behind ? -(Math.ceil(h.sol.length / h.k.files) * h.k.gy + 8) : 9 + (u.k.size || 0) * 1.3); return [clamp(h.x + Math.cos(h.f) * d, FIELD.x0, FIELD.x1), clamp(h.y + Math.sin(h.f) * d, FIELD.y0, FIELD.y1)]; };

    // the way to somewhere: over the bridge or the ford if it is not far off, or else through the water
    function via(u, to) {
      const q = LAND.stream; if (!q) return to; const a = u.y - brook(u.x), b = to[1] - brook(to[0]); if (a * b > 0 && Math.abs(a) > q.w) return to; if (a * b > 0) return to;
      let c = null, bd = 150; for (const o of q.over) { const d = Math.abs(o.x - u.x); if (d < bd) { bd = d; c = o; } } if (!c) return to; const by = brook(c.x), s = Math.sign(a); return Math.abs(u.x - c.x) > 16 && Math.abs(u.y - by) > q.w * .7 ? [c.x, by + s * (q.w / 2 + 22)] : [c.x, by - s * (q.w / 2 + 26)];
    }
    // the captain rides close behind the middle of the company. If the company is lost, another takes the captain in
    function rally(g, wait) {                               // the captain calls out: the shaken steady, and the running turn round
      if (!g || g.down || g.cry > 0) return false; g.cry = wait; g.cried = S.t; S.ev.push({ k: 'roar', x: g.x, y: g.y, r: 170 }, { k: 'cry', unit: g });
      for (const o of S.units) if (o.side === g.side && !o.k.boss && o.sol.length && o.state !== 'gone') { const m = mid(o); if (Math.hypot(m[0] - g.x, m[1] - g.y) > (g.side ? 120 : 190)) continue; o.morale = Math.min(o.k.morale, Math.max(o.morale, 40) + 30); if (o.state === 'rout') { o.x = m[0]; o.y = clamp(m[1], FIELD.y0 + (g.side ? 12 : 0), FIELD.y1 - (g.side ? 0 : 12)); o.f = g.side ? Math.PI / 2 : -Math.PI / 2; o.state = 'idle'; dress(o); } } return true;
    }
    function wounded(g, from) { g.down = 1; S.ev.push({ k: 'die', x: g.x, y: g.y, d: g.d, unit: g.u, how: 'ball', seed: g.seed, slot: 0, a: from || 0 }, { k: 'wounded', unit: g }); for (const f of live(g.side)) shake(f, f === g.with ? 16 : 9); }
    function ride(g, dt) {
      if (!g || g.down) return; if (g.side && !(g.cry > 0) && live(1).some(u => (u.state === 'rout' || u.morale < 30) && Math.hypot(mid(u)[0] - g.x, mid(u)[1] - g.y) < 120)) rally(g, 1e9); g.t += dt; g.cry = Math.max(0, g.cry - dt);
      if (!g.with.sol.length || g.with.state === 'gone' || g.with.state === 'rout') { const o = live(g.side).filter(u => u.state !== 'rout' && !u.k.boss).sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0]; if (o) { g.with = o; if (!g.side) S.ev.push({ k: 'joins', unit: g, of: o }); } } const h = g.with; if (!h.sol.length) return;
      const c = Math.cos(h.f), q = Math.sin(h.f), close = h.contact > 0 || h.state === 'charge' || h.state === 'rout', m = mid(h), back = close ? 20 : Math.ceil(h.sol.length / h.k.files) * h.k.gy + 6;
      const x = clamp((close ? m[0] : h.x) - c * back, FIELD.x0, FIELD.x1), y = clamp((close ? m[1] : h.y) - q * back, FIELD.y0, FIELD.y1), d = Math.hypot(x - g.x, y - g.y);
      if (d > (g.st === 'idle' ? 6 : 2)) { moveTo(g, x, y, Math.max(d > 34 ? 46 : 26, h.state === 'charge' ? h.k.run * 1.1 : 0), dt); g.st = d > 34 ? 'run' : 'walk'; } else { g.st = g.cried && S.t - g.cried < 1.4 ? 'cheer' : 'idle'; g.d = h.f; }
    }
    function foePlan(u, dt) {
      if (u.k.boss) {
        const h = company(u), n = h && nearest(u);
        if (h && n) { const near = n.d < 48 || (u.contact && !u.k.behind); if (near || (!u.k.behind && (h.contact || h.state === 'charge'))) { u.state = 'charge'; u.target = near ? n.u : (h.target && h.target.sol.length ? h.target : n.u); u.path = []; } else { u.state = 'move'; u.target = null; u.path = [post(u, h)]; } return; }
      }
      u.think -= dt; if (u.think > 0) return; u.think = .7 + rnd() * .5;
      const n = nearest(u, true) || nearest(u); if (!n) return;
      const [x, y] = mid(u);
      const c = CLAN[u.kind], m = minds[c] || (minds[c] = { go: 0, at: 0 }); if (u.slip > 0) return; u.haste = 0;
      if (S.t > 115 || !TACTICS[c] || !troops().some(o => o.state !== 'rout')) return u.k.ai === 'shoot' && u.k.range ? bows(u, n) : close(u, n.u);      // no more cleverness: they just come on
      TACTICS[c](u, n, m, x, y);
    }

    // ---- how each people fights. Every plan is called out when it starts and has a time limit, so there is an answer to it and it always ends
    const minds = {}, tell = (u, say) => S.ev.push({ k: 'tactic', unit: u, say }), band = (c, kind) => S.units.filter(o => CLAN[o.kind] === c && (!kind || o.kind === kind) && o.sol.length && fit(o)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const go = (u, p, haste) => { u.path = [via(u, [clamp(p[0], FIELD.x0 + 12, FIELD.x1 - 12), clamp(p[1], FIELD.y0 + 8, FIELD.y1 - 8)])]; u.state = 'move'; u.target = null; u.haste = haste ? 1 : 0; }, stand = u => { u.path = []; u.state = 'idle'; u.target = null; }, hit = (u, t) => { u.state = 'charge'; u.target = t; u.path = []; };
    const close = (u, t) => { const m = mid(t); if (far(m, mid(u)) < (u.k.beast ? 110 : 82)) hit(u, t); else go(u, m); }, hurt = l => { let a = 0, b = 0; for (const o of l) { a += o.lost; b += o.n0; } return b ? a / b : 0; };
    const slip = (u, p, t) => { go(u, p, 1); u.slip = t; u.slips = (u.slips || 0) + 1; };
    const ready = () => troops().filter(o => o.state !== 'rout'), alone = (o, l) => { let d = 260; for (const f of l) if (f !== o) d = Math.min(d, far(mid(f), mid(o))); return d; }, empty = o => o.k.range && !o.k.guns && o.sol.length ? o.sol.filter(s => s.load > 1.5).length / o.sol.length : 0;
    // the company worth going for: near, on its own, thinned, shaken, or with its muskets empty
    const prey = (x, y, reachy) => { let b = null, bv = 1e9; const l = ready(); for (const o of l) { const d = far(mid(o), [x, y]); if (d > reachy) continue; const v = d - alone(o, l) * .5 + o.sol.length * 3 + o.morale * .4 - empty(o) * 60; if (v < bv) { bv = v; b = o; } } return b; };
    function bows(u, n) {
      if (n.d < 34) return hit(u, n.u); const [x, y] = mid(u);
      if (n.d > reach(u) * .9) { const a = Math.atan2(y - n.m[1], x - n.m[0]); const d = Math.min(84, reach(u) * .8); go(u, [n.m[0] + Math.cos(a) * d, n.m[1] + Math.sin(a) * d]); } else stand(u);
    }
    const TACTICS = {
      // Zikhari: hooks jeer out of range while the spears creep round both ends. Then the horns go and they all come at once
      zik(u, n, m, x, y) {
        const spears = band('zik', 'spears'), all = band('zik').filter(o => o.kind !== 'broodlings');
        if (!m.go && ((spears.length && spears.every(o => o.plan)) || (!spears.length && S.t > 30) || S.t > 66 || hurt(all.filter(o => o.kind !== 'bows')) > .12 || all.some(o => o.contact))) { m.go = 1; if (all.length > 1) tell(u, 'Zikhari horns sound. They all come at once!'); }
        if (u.k.ai === 'shoot') return bows(u, n); if (u.kind === 'broodlings') { if (!m.told) { m.told = 1; tell(u, 'Spiderlings are pouring out of the ground'); } return close(u, prey(x, y, 900) || n.u); }   // they never wait for anybody
        if (u.kind === 'diggers') {                             // down one hole and up another, behind somebody's back
          if (!u.dug) { if (S.t < 7 + (u.id % 3) * 4) return n.d < 58 ? hit(u, n.u) : stand(u); const t = prey(x, y, 900) || n.u, e = mid(t), p = [clamp(e[0] - Math.cos(t.f) * 58, FIELD.x0 + 20, FIELD.x1 - 20), clamp(e[1] - Math.sin(t.f) * 58, FIELD.y0 + 20, FIELD.y1 - 6)]; u.dug = 1; u.under = 30; u.contact = 0; u.path = []; u.state = 'idle'; S.ev.push({ k: 'dig', x, y }); S.marks.push({ k: 'dig', x: p[0], y: p[1], r: 34, t: 5, T: 5, by: u }); tell(u, 'The diggers go under. The ground stirs behind ' + who(t)); return; }
          return close(u, n.u);
        }
        if (n.d < 58) return hit(u, n.u); if (m.go) return close(u, u.kind === 'spears' && u.wide ? ready().reduce((b, o) => !b || (mid(o)[0] - mid(b)[0]) * u.wide > 0 ? o : b, null) || n.u : n.u);
        if (u.kind === 'hooks') return n.d > 172 ? go(u, n.m) : stand(u);
        if (!u.wide) u.wide = spears.length > 1 ? (spears.slice().sort((a, b) => mid(a)[0] - mid(b)[0]).indexOf(u) < spears.length / 2 ? -1 : 1) : x < n.m[0] ? -1 : 1;
        const end = ready().reduce((b, o) => !b || (mid(o)[0] - mid(b)[0]) * u.wide > 0 ? o : b, null), e = mid(end), px = clamp(e[0] + u.wide * 140, FIELD.x0 + 25, FIELD.x1 - 25);
        if (Math.hypot(px - x, e[1] - 6 - y) < 38) { u.plan = 1; return stand(u); } go(u, [px, y < e[1] - 150 ? Math.min(e[1] - 6, y + 90) : e[1] - 6]);
      },
      // bandits: crossbows shoot and scamper, cutters lurk until somebody is alone or has just fired, and run off again if it goes badly
      bandit(u, n, m, x, y) {
        const away = (d, t) => { const a = Math.atan2(y - n.m[1], x - n.m[0]); slip(u, [x + Math.cos(a) * d, y + Math.sin(a) * d], t); };
        if (u.kind === 'highwaymen') {                          // they ride wide, empty their pistols into somebody's side and are gone again
          if (u.contact > 1 && u.sol.length > 4 && (u.slips || 0) < 3 && S.t - (u.hit || (u.hit = S.t)) > 5) { u.hit = 0; u.wide = 0; if (!m.rode) { m.rode = 1; tell(u, 'The highwaymen wheel away to come again'); } return away(190, 5); }
          const t = u.target && u.target.sol.length ? u.target : prey(x, y, 900) || n.u; if (n.d < 60) return hit(u, n.u); const e = mid(t), w = u.wide || (u.wide = x < e[0] ? -1 : 1), p = [clamp(e[0] + w * 130, FIELD.x0 + 20, FIELD.x1 - 20), e[1] - 10]; if (u.plan || far(p, [x, y]) < 46 || S.t > 70) { u.plan = 1; return hit(u, t); } return go(u, p, 1);
        }
        if (u.kind === 'powder') { if (!m.fuse && n.d < 190) { m.fuse = 1; tell(u, 'Powder thieves. Shoot them before they throw!'); } if (u.thrown > u.sol.length * .55 && !u.contact && (u.slips || 0) < 5) { u.thrown = 0; return away(80, 4); } bows(u, n); u.haste = u.state === 'move' ? 1 : 0; return; }
        if (u.k.ai === 'shoot') { if (u.kind === 'xbows' && n.d < 66 && !u.contact && (u.slips || 0) < 3 && y > FIELD.y0 + 50) { if (!m.told) { m.told = 1; tell(u, 'The crossbows fall back to shoot again'); } return away(95, 4); } return bows(u, n); }
        if (u.contact > 2 && !u.slips && u.sol.length < u.n0 * .62 && u.sol.length > 7 && !u.led) { tell(u, 'The cutters break off. They will be back'); m.go = 0; m.at = S.t + 9; return away(150, 5.5); }
        if (n.d < 62) return hit(u, n.u);
        if (!m.go && S.t > m.at) { const l = ready(), t = prey(x, y, 215); if (S.t > 58 || hurt(band('bandit', 'cutters')) > .3 || (t && (empty(t) > .55 || alone(t, l) > 165 || t.contact || t.state === 'charge' || far(mid(t), [x, y]) < 120))) { m.go = 1; m.t = t || n.u; tell(u, 'The cutters rush ' + who(m.t)); } }
        if (m.go) { if (!m.t || !m.t.sol.length || m.t.state === 'rout') m.t = n.u; return close(u, m.t); }
        return n.d > 178 ? go(u, n.m) : stand(u);
      },
      // the dead: each band walks at a company of its own and pins it, and the wights come round to the back of whoever is held
      dead(u, n, m, x, y) {
        const l = ready(), risen = band('dead', 'risen');
        if (u.k.wail) { const t = l.slice().sort((a, b) => a.morale - b.morale || b.sol.length - a.sol.length)[0] || n.u, e = mid(t), d = far(e, [x, y]); if (S.t < 8) return stand(u); if (n.d < 40 && u.contact > 1) return hit(u, n.u); if (d > 104) { const a = Math.atan2(y - e[1], x - e[0]); return go(u, [e[0] + Math.cos(a) * 88, e[1] + Math.sin(a) * 88]); } return stand(u); }
        if (n.d < 48) return hit(u, n.u);
        if (u.k.ghost) { if (!m.gast && S.t > 9) { m.gast = 1; tell(u, 'Gast walk through wall and water alike'); } return close(u, l.filter(o => o.k.range).sort((a, b) => far(mid(a), [x, y]) - far(mid(b), [x, y]))[0] || n.u); }
        if (u.kind === 'burning') { if (S.t < 14) return stand(u); if (!m.lit) { m.lit = 1; tell(u, 'Burning Dead come at a run. Shoot them before they arrive!'); } return hit(u, n.u); }
        if (u.k.fly) { if (S.t < 20) return stand(u); const g = l.filter(o => o.k.range).sort((a, b) => a.contact - b.contact || a.morale - b.morale)[0] || n.u; if (!m.air) { m.air = 1; tell(u, 'Nerackha are in the air, over ' + who(g)); } return hit(u, g); }
        if (u.kind === 'wights' && risen.length) {
          const held = l.filter(o => o.contact > 2).sort((a, b) => far(mid(a), [x, y]) - far(mid(b), [x, y]))[0];
          if (held && !m.go) { m.go = 1; tell(u, 'The wights go round behind ' + who(held)); }
          if (held) { const h = mid(held), w = u.wide || (u.wide = x < h[0] ? -1 : 1), p = [h[0] + w * 88, h[1] + 34]; if (u.plan || far(p, [x, y]) < 34 || S.t > 95) { u.plan = 1; return hit(u, held); } return go(u, p, 1); }
          let cx = 0, cy = 0; for (const o of risen) { const q = mid(o); cx += q[0]; cy += q[1]; } if (S.t < 80) return go(u, [x * .6 + cx / risen.length * .4, cy / risen.length - 62]);
        }
        const own = band('dead').filter(o => o.kind === 'risen' || o.kind === 'bloodguard').sort((a, b) => mid(a)[0] - mid(b)[0]), i = own.indexOf(u), row = l.slice().sort((a, b) => mid(a)[0] - mid(b)[0]), t = i < 0 || own.length < 2 ? n.u : row[Math.min(row.length - 1, Math.floor((i + .5) * row.length / own.length))]; close(u, t);
      },
      // bonestackers: the shields walk up abreast with the axes behind them, and when the wall breaks into a run the axes burst round its ends
      sea(u, n, m, x, y) {
        if (u.k.fly) { if (S.t < 12) return stand(u); if (u.contact && S.t - (u.hit || (u.hit = S.t)) > 6 && (u.slips || 0) < 4) { u.hit = 0; const a = Math.atan2(y - n.m[1], x - n.m[0]); return slip(u, [x + Math.cos(a) * 150, y + Math.sin(a) * 150], 5); } const g = ready().filter(o => o.k.range).sort((a, b) => (b.k.guns || 0) - (a.k.guns || 0) || a.sol.length - b.sol.length)[0] || n.u; if (!m.air) { m.air = 1; tell(u, 'Wyverns! They are stooping on ' + who(g)); } return hit(u, g); }
        if (u.k.saddle) {                                       // light riders: out to the side, a shower of javelins, and away before anybody can answer
          if (u.contact > 1 && u.sol.length > 4 && (u.slips || 0) < 5 && S.t - (u.hit || (u.hit = S.t)) > 3.5) { u.hit = 0; u.plan = 0; const a = Math.atan2(y - n.m[1], x - n.m[0]); if (!m.tal) { m.tal = 1; tell(u, 'T\u00e1l-riders are away again. Do not chase them'); } return slip(u, [x + Math.cos(a) * 150, y + Math.sin(a) * 150], 4); }
          const t = u.target && u.target.sol.length ? u.target : ready().filter(o => !o.k.brace).sort((a, b) => empty(b) - empty(a) || far(mid(a), [x, y]) - far(mid(b), [x, y]))[0] || n.u, e = mid(t), w = u.wide || (u.wide = x < e[0] ? -1 : 1), p = [clamp(e[0] + w * 46, FIELD.x0 + 20, FIELD.x1 - 20), e[1] - 8]; if (S.t < 9) return stand(u); if (n.d < 30 || S.t > 80) return hit(u, n.u);
          if (far(p, [x, y]) < 24 || far(e, [x, y]) < 48) { u.since = u.since || S.t; if (S.t - u.since > 10 || empty(t) > .5) { u.since = 0; return hit(u, t); } return stand(u); } return go(u, p, 1);
        }
        if (u.k.oil && !m.oil && n.d < 200) { m.oil = 1; tell(u, 'Lamp oil and torches. Walk out of the fire'); }
        if (u.k.ai === 'shoot') return bows(u, n); if (u.k.mad) { if (S.t < 8) return stand(u); if (!m.mad) { m.mad = 1; tell(u, 'Barezarks will not wait for the wall'); } return close(u, n.u); }
        const wall = band('sea', 'shields'), all = band('sea').filter(o => o.kind === 'shields' || o.kind === 'axes'); if (!wall.length) { if (n.d < 60 || u.plan) return close(u, n.u); const w = u.wide || (u.wide = x < n.m[0] ? -1 : 1), p = [clamp(n.m[0] + w * 125, FIELD.x0 + 25, FIELD.x1 - 25), n.m[1] - 8]; if (far(p, [x, y]) < 38 || S.t > 80) u.plan = 1; return go(u, p); }
        let cx = 0, cy = 0; for (const o of wall) { const q = mid(o); cx += q[0]; cy += q[1]; } cx /= wall.length; cy /= wall.length; let t = null, td = 1e9; for (const o of ready()) { const d = far(mid(o), [cx, cy]); if (d < td) { td = d; t = o; } } if (!t) t = n.u;
        if (!m.go && (td < 88 || n.d < 56 || all.some(o => o.contact > 1) || S.t > 85)) { m.go = 1; for (const o of all) o.think = Math.min(o.think, .1); tell(wall[0], wall.length > 1 || all.length > wall.length ? 'The shield wall breaks into a run!' : 'The shields break into a run!'); }
        const a = Math.atan2(mid(t)[1] - cy, mid(t)[0] - cx), c = Math.cos(a), q = Math.sin(a), side = o => { const p = mid(o); return -(p[0] - cx) * q + (p[1] - cy) * c; }, at = (f, l) => [cx + c * f - q * l, cy + q * f + c * l];
        if (u.kind === 'shields') { u.wall = m.go ? 0 : 1; if (m.go) return close(u, n.u); const row = wall.slice().sort((o, p) => side(o) - side(p)), i = row.indexOf(u) - (row.length - 1) / 2, ahead = (x - cx) * c + (y - cy) * q; return go(u, at(ahead > 16 ? 10 : 46, i * 94)); }
        const axes = all.filter(o => o.kind === 'axes').sort((o, p) => side(o) - side(p)), k = axes.indexOf(u) - (axes.length - 1) / 2; if (!m.go) { if (!m.told && td < 260) { m.told = 1; tell(wall[0], 'A shield wall. Shoot it from the side, or meet it with a charge'); } return go(u, at(-46, k * 90)); }
        if (n.d < 60 || u.plan) { u.plan = 1; return close(u, n.u); } const w = u.wide || (u.wide = k ? Math.sign(k) : side(u) < 0 ? -1 : 1), p = at(70, w * (wall.length * 47 + 66)); if (far(p, [x, y]) < 40 || S.t - (m.ran || (m.ran = S.t)) > 11) u.plan = 1; go(u, p, 1);
      },
      // the houses: spears and knights on foot walk up in one line and crossbows shoot past them. The riders wait behind until a company is
      // held or has just fired, go into it, and wheel away to come again
      house(u, n, m, x, y) {
        if (u.k.power) { const f = band('house').filter(o => !o.k.few && !o.k.saddle); if (n.d < 40) return hit(u, n.u); if (n.d < 130) return go(u, [x + (x - n.m[0]) * .6, y + (y - n.m[1]) * .6], 1); const h = f.sort((a, b) => far(mid(a), [x, y]) - far(mid(b), [x, y]))[0]; if (!h) return n.d > 240 ? go(u, n.m) : stand(u); const q = mid(h), p = [q[0], q[1] - 70]; return far(p, [x, y]) > 20 ? go(u, p) : stand(u); }
        if (u.k.drum && !m.drum && S.t > 5) { m.drum = 1; tell(u, 'War-drums. Urks do not shake, and nobody near them does'); }
        if (u.k.ai === 'shoot') return bows(u, n); const foot = band('house').filter(o => !o.k.saddle && o.k.ai !== 'shoot'), l = ready();
        if (u.k.saddle) {
          if (u.contact > 1 && u.sol.length > 4 && (u.slips || 0) < 2 && S.t - (u.hit || (u.hit = S.t)) > (u.kind === 'knights' ? 7 : 5)) { u.hit = 0; const a = Math.atan2(y - n.m[1], x - n.m[0]); if (!m.rode) { m.rode = 1; tell(u, 'The riders wheel away. They will come again'); } return slip(u, [x + Math.cos(a) * 180, y + Math.sin(a) * 180], 5); }
          if (n.d < 52) return hit(u, n.u); const t = l.slice().sort((a, b) => (b.contact > 2) - (a.contact > 2) || empty(b) - empty(a))[0] || n.u, now = t.contact > 2 || empty(t) > .5 || S.t > 48 || !foot.length && S.t > 14 || (u.slips || 0) > 0;
          if (now) { if (!m.lance) { m.lance = 1; tell(u, (u.kind === 'knights' ? 'The knights lower their lances at ' : 'The riders come in at ') + who(t) + '. Hold your fire until they are close!'); } return hit(u, t); }
          const w = u.wide || (u.wide = x < n.m[0] ? -1 : 1); return n.d > 235 ? go(u, [n.m[0] + w * 120, y + 60]) : stand(u);
        }
        if (n.d < 60 || u.contact) return hit(u, n.u); let slow = 1e9; for (const o of foot) slow = Math.min(slow, mid(o)[1]); if (y > slow + 34 && S.t < 60) return stand(u);   // whoever gets ahead waits for the line
        if (!m.line && S.t > 7) { m.line = 1; tell(u, 'The house comes on in one line'); } const row = foot.slice().sort((a, b) => mid(a)[0] - mid(b)[0]), mine = l.slice().sort((a, b) => mid(a)[0] - mid(b)[0]), t = mine[Math.min(mine.length - 1, Math.floor((row.indexOf(u) + .5) * mine.length / row.length))] || n.u; close(u, t);
      },
      // beasts: the pack circles out of musket reach, picks the weakest, bites, and peels away to circle again
      beast(u, n, m, x, y) {
        if (u.k.bark) { if (!m.tree && S.t > 6) { m.tree = 1; tell(u, 'The trees are walking'); } return close(u, n.u); } const pack = band('beast').filter(o => !o.k.bark && (!o.k.few || o.kind === 'direwolves')); if (!pack.length) return close(u, n.u); const l = ready(); if (!l.length) return close(u, n.u);
        let cx = 0, cy = 0, R = 0; for (const o of l) { const q = mid(o); cx += q[0]; cy += q[1]; } cx /= l.length; cy /= l.length; for (const o of l) R = Math.max(R, far(mid(o), [cx, cy]));
        if (!m.at) m.at = 1e9; if (m.at > 1e8 && n.d < 215) m.at = S.t + 8;
        if (!m.go && (S.t > m.at || S.t > 60)) { m.go = 1; m.since = S.t; m.t = prey(cx, cy - 60, 900); tell(u, 'The pack goes for ' + who(m.t)); }
        if (!m.go && n.d < (!u.k.few ? 70 : 100)) return hit(u, n.u);
        if (m.go) {
          if (u.kind === 'wolves' && u.contact > 1 && !u.led && !u.slips && S.t - m.since > 10 && u.sol.length < u.n0 * .66 && u.sol.length > 7) { const a = Math.atan2(y - cy, x - cx); if (!m.told) { m.told = 1; tell(u, 'The wolves peel away to circle again'); } u.back = S.t + 9; return slip(u, [x + Math.cos(a) * 170, y + Math.sin(a) * 170], 4.5); }
          if (!(u.back > S.t)) { if (!m.t || !m.t.sol.length || m.t.state === 'rout') m.t = prey(x, y, 900) || n.u; return close(u, n.d < 40 ? n.u : m.t); }
        }
        if (u.kind === 'prowlers') return n.d > 190 ? go(u, n.m) : stand(u);
        if (!u.wide) u.wide = pack.indexOf(u) % 2 ? 1 : -1; const a = Math.atan2(y - cy, x - cx) + u.wide * .5, d = R + 168, p = [clamp(cx + Math.cos(a) * d, FIELD.x0 + 12, FIELD.x1 - 12), clamp(cy + Math.sin(a) * d, FIELD.y0 + 8, FIELD.y1 - 8)]; if (l.some(o => far(mid(o), p) < 140)) { u.wide *= -1; return n.d < 140 ? go(u, [x + (x - n.m[0]) * .5, y + (y - n.m[1]) * .5], 1) : stand(u); } go(u, p, n.d < 150);   // turns back where the edge of the field would press it into range
      }
    };
    // trolls: slow, sure of themselves, and in no hurry. They throw what is lying about until somebody is near enough to hit
    TACTICS.troll = (u, n, m) => { if (!m.told && S.t > 5) { m.told = 1; tell(u, 'Trolls. Their wounds close, so put them down one at a time'); } if (n.d < 95) return hit(u, n.u); go(u, n.m); };
    // The wider world fights in ranks. Riders wait out wide until somebody is held or has just fired; the second rank stands behind the first until it is
    // joined; and what makes each people itself is in the few lines of `o`. says: what is called out when each part begins
    const host = (c, o) => (u, n, m, x, y) => {
      const k = u.k, l = ready(), all = band(c), foot = all.filter(q => !q.k.saddle && !q.k.fly && !q.k.power && q.k.ai !== 'shoot'), van = foot.filter(q => !q.k.second && !q.k.horn && !q.k.mad && q.k.ai !== 'flank'), joined = all.some(q => q.contact > 1);
      if (!m.line && S.t > 6) { m.line = 1; if (o.says.line) tell(u, o.says.line); }
      if (k.power) {                                          // keepers and callers stay well behind somebody
        if (n.d < 40) return hit(u, n.u); if (n.d < 120) return go(u, [x + (x - n.m[0]) * .6, y + (y - n.m[1]) * .6], 1); const h = (van.length ? van : foot).slice().sort((a, b) => far(mid(a), [x, y]) - far(mid(b), [x, y]))[0]; if (!h) return S.t > 45 ? close(u, n.u) : n.d > 230 ? go(u, n.m) : stand(u); const q = mid(h), p = [q[0], q[1] - 62]; return far(p, [x, y]) > 20 ? go(u, p) : stand(u);
      }
      if (k.fly) {
        if (S.t < 16) return stand(u); if (u.contact && S.t - (u.hit || (u.hit = S.t)) > 6 && (u.slips || 0) < 4) { u.hit = 0; const a = Math.atan2(y - n.m[1], x - n.m[0]); return slip(u, [x + Math.cos(a) * 150, y + Math.sin(a) * 150], 5); }
        const g = l.filter(q => q.k.range).sort((a, b) => (b.k.guns || 0) - (a.k.guns || 0) || a.sol.length - b.sol.length)[0] || n.u; if (!m.air) { m.air = 1; tell(u, o.says.air + who(g)); } return hit(u, g);
      }
      if (k.ai === 'shoot') {                                 // runners throw and skip back; everybody else shoots over the line
        if (k.first && n.d < 50 && !u.contact && (u.slips || 0) < 5 && y > FIELD.y0 + 50) { if (!m.skip) { m.skip = 1; tell(u, o.says.skip); } const a = Math.atan2(y - n.m[1], x - n.m[0]); return slip(u, [x + Math.cos(a) * 80, y + Math.sin(a) * 80], 2.6); }
        return bows(u, n);
      }
      if (k.saddle) {
        if (u.contact > 1 && u.sol.length > 4 && (u.slips || 0) < 2 && S.t - (u.hit || (u.hit = S.t)) > 6) { u.hit = 0; const a = Math.atan2(y - n.m[1], x - n.m[0]); if (!m.rode) { m.rode = 1; tell(u, 'The riders wheel away. They will come again'); } return slip(u, [x + Math.cos(a) * 180, y + Math.sin(a) * 180], 5); }
        if (n.d < 52) return hit(u, n.u); const open = l.filter(q => !q.k.brace), t = (open.length ? open : l).slice().sort((a, b) => (b.contact > 2) - (a.contact > 2) || empty(b) - empty(a))[0] || n.u, turned = Math.cos(t.f - Math.atan2(y - mid(t)[1], x - mid(t)[0])) < .2, now = o.stalk && foot.length && S.t < 62 && !u.slips ? t.contact > 2 && (turned || S.t - (u.since || (u.since = S.t)) > 9) : t.contact > 2 || empty(t) > .5 || S.t > 48 || !foot.length && S.t > 14 || u.slips > 0;   // they have more sense than to ride at pikes
        if (now) { if (!m.lance) { m.lance = 1; tell(u, o.says.ride + who(t) + '. Pikes will stop them!'); } return hit(u, t); }
        const w = u.wide || (u.wide = x < n.m[0] ? -1 : 1); if (o.stalk && joined) { const e = mid(t), p = [clamp(e[0] + w * 120, FIELD.x0 + 20, FIELD.x1 - 20), e[1] + 40]; return far(p, [x, y]) > 26 ? go(u, p, 1) : stand(u); } return n.d > 235 ? go(u, [n.m[0] + w * 130, y + 60]) : stand(u);   // the ones who stalk wait for a back to be turned
      }
      if (k.mad || k.horn) {                                  // the ones who cannot be held for long
        if (!m.mad && (S.t > (k.horn ? 34 : 9) || k.horn && joined || !van.length)) { m.mad = 1; tell(u, o.says.mad); }
        if (m.mad) return n.d < 150 ? hit(u, n.u) : go(u, n.m, 1);
      }
      if (n.d < 58 || u.contact) return hit(u, n.u);
      if (k.ai === 'flank') {                                 // round the end of the line, then in
        if (!u.wide) u.wide = x < n.m[0] ? -1 : 1; const prey = k.hunt && l.filter(q => q.k.range).sort((a, b) => far(mid(a), [x, y]) - far(mid(b), [x, y]))[0], e = prey || l.reduce((b, q) => !b || (mid(q)[0] - mid(b)[0]) * u.wide > 0 ? q : b, null) || n.u, q = mid(e), p = [clamp(q[0] + u.wide * 125, FIELD.x0 + 25, FIELD.x1 - 25), q[1] - 6];
        if (!u.plan && (far(p, [x, y]) < 42 || S.t > 62 || joined && n.d < 130)) { u.plan = 1; if (!m.wide) { m.wide = 1; tell(u, o.says.flank + who(e)); } } return u.plan ? hit(u, e.sol.length ? e : n.u) : go(u, [p[0], y < q[1] - 150 ? Math.min(p[1], y + 90) : p[1]], n.d < 170);
      }
      let ahead = -1e9; for (const q of van) ahead = Math.max(ahead, mid(q)[1]);
      if (k.second || k.mad || k.horn) {                      // wait behind the rest until it has begun
        if (van.length && !m.join) { if (joined && hurt(van) > .18 || S.t > 72) { m.join = 1; tell(u, o.says.join); } else { const f = van.slice().sort((a, b) => Math.abs(mid(a)[0] - x) - Math.abs(mid(b)[0] - x))[0], q = mid(f), p = [q[0] * .7 + x * .3, q[1] - 48]; return far(p, [x, y]) > 16 ? go(u, p) : stand(u); } }
      } else if (k.first === undefined && van.some(q => q.k.first) && ahead - y < 40 && S.t < 40) return stand(u);      // the expendable go first
      if (k.hold && !k.first && !joined && S.t < (o.patience || 0) && hurt(all) < .16) { if (n.d < 122) { if (!m.held) { m.held = 1; tell(u, o.says.hold); } u.wall = 1; return stand(u); } } else u.wall = 0;    // let the bows do the work first
      const row = foot.filter(q => !q.k.second && !q.k.horn && q.k.ai !== 'flank').sort((a, b) => mid(a)[0] - mid(b)[0]), i = row.indexOf(u), mine = l.slice().sort((a, b) => mid(a)[0] - mid(b)[0]);
      if (o.ring && row.length > 2 && !u.plan && (i === 0 || i === row.length - 1) && S.t < 60) { const w = i ? 1 : -1, e = mid(w > 0 ? mine[mine.length - 1] : mine[0]), p = [clamp(e[0] + w * 84, FIELD.x0 + 20, FIELD.x1 - 20), e[1] + 6]; if (far(p, [x, y]) > 34) return go(u, p); u.plan = 1; }   // the ends of the line walk past and close in
      close(u, i < 0 ? n.u : mine[Math.min(mine.length - 1, Math.floor((i + .5) * mine.length / row.length))] || n.u);
    };
    const march = host('toit', { says: { line: 'The levies come on like a tide. The iron is behind them', ride: 'Iron Root lower their lances at ', mad: 'Blood Branch will not wait for the others. Shoot them as they come', join: 'The levies were only the door. The knights walk through it', flank: 'They come round on ', air: 'Pegasus knights are in the air, over ', skip: '' } });
    TACTICS.toit = (u, n, m, x, y) => { const was = m.lance; march(u, n, m, x, y); if (m.lance && !was) lances(1); };
    TACTICS.ibo = host('ibo', { patience: 46, says: { line: 'The companies of Ibossum dress their lines', hold: 'They stop behind their shields and let the crossbows work. Go and move them', ride: 'Stag Knights are coming at ', join: 'The Bank commits its guards', flank: 'Palazzo\u2019s men have got round to ', mad: '', air: '', skip: '' } });
    TACTICS.vamp = host('vamp', { stalk: 1, ring: 1, says: { line: 'Wet footsteps. The dead walk out of the mist, and they will not run. Find whoever holds them up', ride: 'Blood Knights ride at ', flank: 'Werewolves! They are on ', air: 'A Vyrmaw drops out of the dark, over ', join: 'Concord comes forward', mad: '', skip: '' } });
    const pace = host('ur', { patience: 26, says: { line: 'Drums. Ur come on in step', hold: 'The Wall of Clay stops and waits for the horn', skip: 'Ketari throw and run back. Do not chase them', mad: 'Three blasts of the horn. Naru-Zhazra are loose!', join: 'The drums come up behind the line', ride: 'War wagons! They are rolling at ', flank: '', air: '' } });
    // the whole host changes pace together: slow until the pikes are at work, then the horn and the quick beat
    TACTICS.ur = (u, n, m, x, y) => { const was = m.mad; if (!m.fast && S.beats[1] && (hurt(band('ur')) > .12 || S.t > 34 || band('ur').some(o => o.contact > 4))) { m.fast = 1; beat(1, 1); tell(u, 'The drum quickens. They hit harder now, so get round behind them!'); } pace(u, n, m, x, y); if (m.mad && !was) horn(1); };
    TACTICS.elf = host('elf', { patience: 40, says: { line: 'Eternals drive their thralls ahead of them', hold: 'Eternals stand and watch while their bows work', ride: 'White stags are coming at ', flank: 'Blade-dancers have come round on ', join: 'Eternals come forward', mad: '', air: '', skip: '' } });
    const wall = host('drui', { patience: 34, says: { line: 'Druimhir lock their shields and come on at a walk', hold: 'They stop, shield to shield, and let their crossbows work', join: 'Sturmhammers come up through the line', ride: '', flank: '', mad: '', air: '', skip: '' } });
    // the priests and the kettles keep close behind somebody, the miners go under early, and the boilers are opened once the suits have somebody to hit
    TACTICS.drui = (u, n, m, x, y) => {
      if (u.k.digs && !u.dug && S.t > 7 + (u.id % 3) * 4 && n.d > 60) { const t = dig(u); if (t) { tell(u, 'Miners go under. The ground stirs behind ' + who(t)); return; } } if (u.k.digs && u.dug) return close(u, n.u);
      if (u.k.calm || u.k.spray && n.d > 74) { if (n.d < 40) return hit(u, n.u); const l = band('drui').filter(o => !o.k.calm && !o.k.spray && o.k.ai !== 'shoot' && !o.k.digs), h = l.sort((a, b) => far(mid(a), [x, y]) - (u.k.spray && a.k.steam ? 160 : 0) - far(mid(b), [x, y]) + (u.k.spray && b.k.steam ? 160 : 0))[0]; if (!h) return close(u, n.u); const q = mid(h), p = [q[0] + (u.k.spray ? 34 : 0), q[1] - (u.k.spray ? 34 : 58)]; return far(p, [x, y]) > 18 ? go(u, p) : stand(u); } if (u.k.spray) return bows(u, n);
      if (u.k.steam && u.contact > 1 && blast(1)) tell(u, 'They open the valves. The suits come on at full steam!'); wall(u, n, m, x, y);
    };
    const who = u => u.name ? root.Names.the(u.name) : 'your men';

    // ---- what the bosses do. Most of it is announced by a mark on the ground, so a company can be moved out of the way
    function power(u, dt) {
      const k = u.k, s = u.sol[0]; if (!s || u.state === 'gone') return; if (u.pw === undefined) u.pw = k.first;
      if (u.under > 0) { u.under -= dt; return; } if ((u.pw -= dt) > 0 || S.over) return;
      if (!u.side && (k.power === 'raise' || k.power === 'still' || u.contact)) return;   // ours raise the fallen when they are told to
      const near = live(1 - u.side).filter(o => o.state !== 'rout').map(o => { const m = mid(o); return { o, m, d: Math.hypot(m[0] - s.x, m[1] - s.y) }; }).sort((a, b) => a.d - b.d), pick = r => { const l = near.filter(e => e.d < r).slice(0, 3); return l[rnd() * l.length | 0]; };
      if (k.power === 'still') { u.pw = still(1) ? k.every : 1.5; return; } u.pw = k.every; const mark = (kind, e, r, t) => S.marks.push({ k: kind, x: e.m[0] + (rnd() - .5) * 24, y: e.m[1], r, t, T: t, by: u }), tell = say => S.ev.push({ k: 'power', unit: u, say });
      if (k.power === 'storm') { const e = pick(460); if (!e) { u.pw = 3; return; } mark('storm', e, k.boss ? 32 : 25, 2.6); tell(k.cry || 'Knut calls the storm. Move!'); }
      else if (k.power === 'web') { const e = pick(k.reachy || 230); if (!e) { u.pw = 2; return; } mark('web', e, 40, 1.5); tell(k.cry ? k.cry + who(e.o) : 'The Web Mother spits her web'); }
      else if (k.power === 'dive') { const e = pick(360); if (!e) { u.pw = 2; return; } u.under = 2.6; u.contact = 0; mark('dive', e, 28, 2.6); S.ev.push({ k: 'dig', x: s.x, y: s.y }); tell('The Serpent goes under. Move!'); }
      else if (k.power === 'roar') { const l = near.filter(e => e.d < 170); if (!l.length) { u.pw = 2; return; } for (const e of l) shake(e.o, 17); S.ev.push({ k: 'roar', x: s.x, y: s.y, r: 170 }); tell(k.cry || 'The Horned One roars'); }
      else if (k.power === 'rock') { const l = near.filter(e => e.d < 190 && e.d > 45), e = l[rnd() * Math.min(2, l.length) | 0]; if (!e || u.contact > 1) { u.pw = 2; return; } mark('rock', e, 17, 1.9); S.shots.push({ shell: 1, stone: 1, t: 1.9, T: 1.9, x0: s.x, y0: s.y, x1: S.marks[S.marks.length - 1].x, y1: S.marks[S.marks.length - 1].y, o: null, by: u, a: 0 }); s.st = 'melee'; s.t = 0; }
      else if (k.power === 'quake') { const l = near.filter(e => e.d < 135); if (!l.length) { u.pw = 2; return; } for (const e of l) { shake(e.o, 11); e.o.stuck = Math.max(e.o.stuck || 0, 3); } S.ev.push({ k: 'roar', x: s.x, y: s.y, r: 135 }, { k: 'dig', x: s.x, y: s.y, up: 1 }); tell(k.cry || 'Grandfather Lintel strikes the ground. Nobody can keep their feet'); }
      else if (k.power === 'fire') { const l = near.filter(e => e.d < 380).slice(0, 1); if (!l.length) { u.pw = 2; return; } for (const e of l) mark('fire', e, 23, 2.6); tell(k.cry); }
      else if (k.power === 'feast') { const l = near.filter(e => e.d < 70), e = l[0]; if (!e || s.hp > k.hp - 2) { u.pw = 2; return; } let c = 0; for (const o of e.o.sol.slice().sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)).slice(0, 5)) if (rnd() < .5) { kill(o, u, 'blade', Math.atan2(o.y - s.y, o.x - s.x)); c++; } if (c) { s.hp = Math.min(k.hp, s.hp + 2); shake(e.o, 8); tell(k.cry); } }
      else if (k.power === 'volley') { const l = live(1).filter(o => o.k.range && o.state !== 'rout' && near.some(e => { const m = mid(o); return Math.hypot(e.m[0] - m[0], e.m[1] - m[1]) < o.k.range; })); if (!l.length) { u.pw = 3; return; } for (const o of l) for (const q of o.sol) q.load = Math.min(q.load, rnd() * .5); tell(k.cry); }
      else if (k.power === 'rally') { let any = 0; for (const o of S.units) if (o !== u && o.side && o.sol.length && o.state !== 'gone') { const m = mid(o); if (Math.hypot(m[0] - s.x, m[1] - s.y) > 330) continue; if (o.state === 'rout') { any = 1; o.x = m[0]; o.y = clamp(m[1], FIELD.y0, FIELD.y1); o.state = 'idle'; dress(o); } else if (o.morale < 50) any = 1; o.morale = Math.max(o.morale, Math.min(o.k.morale, 62)); } if (!any) { u.pw = 3; return; } S.ev.push({ k: 'roar', x: s.x, y: s.y, r: 120 }); tell(k.cry || 'The Baron rallies his men'); }
      else if (k.power === 'raise') { const l = S.dead.filter(p => Math.hypot(p[0] - s.x, p[1] - s.y) < 420).sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.y) - Math.hypot(b[0] - s.x, b[1] - s.y)).slice(0, 10); if (l.length < 6 || S.raised > 30) { u.pw = 4; return; } wake(u, l); tell(k.cry || 'The Hag raises the fallen'); }
    }
    function strike(m) {                                    // a mark comes due
      const u = m.by, hit = p => { for (const o of live(1 - u.side)) { const l = o.sol.filter(s => Math.hypot(s.x - m.x, s.y - m.y) < m.r); if (!l.length) continue; shake(o, 8); for (const s of l) if (rnd() < p) kill(s, u, 'bolt', Math.atan2(s.y - m.y, s.x - m.x)); } };
      if (m.k === 'rock') { S.ev.push({ k: 'burst', x: m.x, y: m.y, small: 1 }); hit(.4); }
      else if (m.k === 'dig') { if (!u.sol.length) return; u.under = 0; u.x = m.x; u.y = m.y; const n = nearest(u); if (n) u.f = Math.atan2(n.m[1] - m.y, n.m[0] - m.x); for (const o of u.sol) { const p = slotPos(u, o); o.x = p[0]; o.y = p[1]; } dress(u); u.think = 0; S.ev.push({ k: 'dig', x: m.x, y: m.y, up: 1 }); if (u.k.digs && !u.side && u.prey) { u.target = u.prey.sol.length ? u.prey : null; order.charge(u); } }
      else if (m.k === 'fire') { S.webs.push({ k: 'fire', x: m.x, y: m.y, r: 16, t: 3 }); S.ev.push({ k: 'blaze', x: m.x, y: m.y }, { k: 'burst', x: m.x, y: m.y }); hit(.14); }
      else if (m.k === 'storm') { S.ev.push({ k: 'bolt', x: m.x, y: m.y }); hit(.36); }
      else if (m.k === 'web') { S.webs.push({ x: m.x, y: m.y, r: m.r, t: 8 }); S.ev.push({ k: 'web', x: m.x, y: m.y }); for (const o of live(1 - u.side)) if (o.sol.some(s => Math.hypot(s.x - m.x, s.y - m.y) < m.r)) o.stuck = 7; }
      else if (m.k === 'dive' && u.sol.length) { u.under = 0; const s = u.sol[0]; u.x = s.x = m.x; u.y = s.y = m.y; u.path = []; u.state = 'idle'; u.think = 0; S.ev.push({ k: 'dig', x: m.x, y: m.y, up: 1 }); hit(.3); }
    }

    const size = s => s.u.k.size || 2.3;
    function step(dt) {
      S.t += dt;
      if (S.t > (S.look || 0)) { S.look = S.t + .5; pressed(); for (const q of [0, 1]) { if (S.beats[q] && !drums(q)) { S.beats[q] = null; tuned(q); for (const o of live(q)) if (o.k.step) shake(o, 16); const o = live(q).find(o => o.k.step); if (o) S.ev.push({ k: 'tactic', unit: o, say: q ? 'The Damket is broken and the drum has stopped. Ur have lost the beat!' : 'The drum has stopped. Your army has lost the beat' }); } holding(q); { const c = live(q).filter(o => o.k.calm && o.state !== 'rout').map(mid); for (const o of live(q)) o.calm = c.length && !o.k.calm && c.some(p => far(p, mid(o)) < 135) ? 1 : 0; } for (const o of live(q)) if (o.contact) for (const s of o.sol) if (s.foe && !s.foe.dead && s.foe.u.k.pin && Math.hypot(s.x - s.foe.x, s.y - s.foe.y) < 20) { o.stuck = Math.max(o.stuck || 0, .7); break; } }
        for (const q of [0, 1]) { const n = live(q).filter(u => u.k.noble && u.state !== 'rout').length, was = S.lords[q]; S.lords[q] = n; if (n >= was) continue; const l = live(q).filter(u => u.k.common && u.state !== 'rout'); for (const o of l) shake(o, n ? 10 : 24); if (l.length) S.ev.push({ k: 'tactic', unit: l[0], say: (q ? 'Their farmers have' : 'The levy has') + (n ? ' seen knights go down' : ' seen the last of the knights go down') + ', and ' + (q ? 'they are' : 'it is') + ' losing heart' }); }
        for (const q of [0, 1]) { const n = wills(q).length, was = S.wills[q]; S.wills[q] = n; if (n || !was) continue; const l = live(q).filter(u => u.k.bound && u.state !== 'rout'); if (!l.length) continue; for (const o of l) { o.morale = 0; } S.ev.push({ k: 'tactic', unit: l[0], say: q ? 'Their last Keeper is down. The thralls take off their blindfolds and go home!' : 'Your last Keeper is gone. The thralls take off their blindfolds and walk away' }); }
        for (const u of live(0)) if (u.wild && !u.contact && u.state !== 'charge') { u.target = null; order.charge(u); } }
      for (const u of S.units.slice()) { if (u.open > 0) u.open -= dt; if (u.rage > 0 && (u.rage -= dt) <= 0) tune(u); if (u.still > 0) { for (const s of u.sol) s.load = Math.max(s.load || 0, 1.2); if (u.state === 'rout' || (u.still -= dt) <= 0) { u.still = 0; u.stuck = 0; tune(u); } } if (u.k.steam && u.sol.length && u.state !== 'gone') fire(u, dt); if (u.stuck > 0) u.stuck -= dt; if (u.slip > 0) u.slip -= dt; if (u.k.power) power(u, dt); if (u.ward > 0) u.ward -= dt;
        if (u.k.regen && u.state !== 'gone' && (u.heal = (u.heal || 0) + dt) > u.k.regen) { u.heal = 0; for (const s of u.sol) if (s.hp < u.k.hp) s.hp++; }
        if (u.k.wail && u.sol.length && !(u.under > 0) && S.t > 9 && (u.cry = (u.cry === undefined ? 1 + u.id % 3 : u.cry) - dt) <= 0) { const [x, y] = mid(u), l = live(1 - u.side).filter(o => { const m = mid(o); return o.state !== 'rout' && Math.hypot(m[0] - x, m[1] - y) < 128; }); if (l.length) { u.cry = 11; for (const o of l) shake(o, 5 + u.sol.length); S.ev.push({ k: 'wail', x, y, r: 128, unit: u }); } else u.cry = 1; }
        if (u.k.cast && u.sol.length && u.state !== 'rout') { u.charge = Math.min(3, (u.charge === undefined ? 2 : u.charge) + dt / 7); u.waited = u.charge > 2.95 ? (u.waited || 0) + dt : 0; if (u.waited > 4 && !S.over && !(u.hold)) { if (!(spell(u, 'ward', 1) || spell(u, 'bind', 1) || spell(u, 'light', 1))) u.waited = 2.5; } }
        if (u.k.minds && !u.side && u.state === 'idle' && !u.contact) { const [x, y] = mid(u); for (const o of S.units) if (o.k.cast && o.sol.length && o.state !== 'gone') { const n = nearest(o, true), m = mid(o); if (n && n.d < 62 && Math.hypot(m[0] - x, m[1] - y) < 170) { u.target = n.u; order.charge(u); break; } } }
      } { const due = S.marks.filter(m => (m.t -= dt) <= 0); S.marks = S.marks.filter(m => m.t > 0); due.forEach(strike); } for (const w of S.webs) { w.t -= dt; if (w.k === 'fire') for (const u of S.units) if (!u.k.fire && !u.k.oil && u.state !== 'gone' && !(u.under > 0)) for (const o of u.sol.slice()) if (Math.hypot(o.x - w.x, (o.y - w.y) * 1.4) < w.r && rnd() < dt * (u.side ? .03 : .075)) { kill(o, null, 'bolt', rnd() * 6.3); shake(u, 1); } } S.webs = S.webs.filter(w => w.t > 0);
      const all = [], camp = [[], []]; for (const u of S.units) if (u.state !== 'gone' && !(u.under > 0)) for (const s of u.sol) { all.push(s); camp[u.side].push(s); }
      // who is in arm's reach of whom
      for (const u of S.units) u.contact = 0; const spot = camp.map(l => { const p = new Float64Array(l.length * 2); for (let i = 0; i < l.length; i++) { p[i * 2] = l[i].x; p[i * 2 + 1] = l[i].y; } return p; });
      for (let q = 0; q < 2; q++) { const l = camp[q], f = camp[1 - q], P = spot[q], F = spot[1 - q]; for (let i = 0; i < l.length; i++) {
        const s = l[i], x = P[i * 2], y = P[i * 2 + 1]; let b = -1, bd = 1e9; for (let j = 0; j < F.length; j += 2) { const dx = F[j] - x, dy = F[j + 1] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = j; } }
        const o = b < 0 ? null : f[b >> 1]; s.foe = o; s.fd = Math.sqrt(bd) - (o ? size(s) + size(o) - 4.6 : 0); if (s.fd < 12) s.u.contact++;
      } }
      for (const u of S.units) {
        if (u.state === 'gone' || u.under > 0) continue;
        if (!u.sol.length) { u.state = 'gone'; continue; }
        const k = u.k;
        if (u.volley > 0 && (u.volley -= dt) <= 0 && u.free) u.hold = u.free = false;   // after a volley they go back to firing at will
        if (!u.contact && u.state !== 'rout') u.morale = Math.min(k.morale, u.morale + 1.1 * dt);
        if (u.contact) shake(u, dt * (u.side ? .5 : .35) / BLOWS * HARM.wear);
        if (u.state !== 'rout' && (u.morale < 22 || u.sol.length < (u.k.few ? 1 : Math.min(7, u.n0 * .34))) && !firm(u) && !u.k.dead && !u.k.boss) rout(u);
        if (u.state === 'rout') {
          const home = u.side ? -40 : H + 40;
          for (const s of u.sol.slice()) {
            moveTo(s, s.x + (s.seed - .5) * 30, home, k.run * (.9 + s.seed * .3), dt); s.st = 'run';
            if (u.side ? s.y < -8 : s.y > H + 22) { u.sol.splice(u.sol.indexOf(s), 1); u.fled++; }
          }
          u.morale += dt * 2.6;
          const n = nearest(u, true);
          if (u.sol.length >= Math.min(7, u.n0 * .34) && u.morale > 42 && (!n || n.d > 105) && !u.side) {
            const m = mid(u); u.x = m[0]; u.y = clamp(m[1], FIELD.y0, FIELD.y1 - 12); u.f = -Math.PI / 2; u.state = 'idle'; dress(u); S.ev.push({ k: 'rally', unit: u });
          }
          continue;
        }
        if (u.side) { foePlan(u, dt); }
        if (u.target && (!u.target.sol.length || u.target.state === 'gone')) { u.target = null; if (u.state === 'charge') u.state = 'idle'; }

        // the unit's own marker moves, and the soldiers keep their places around it
        const far = nearest(u), pace = far && far.d > 190 ? 1.65 : 1;   // quick march until the enemy is near
        let want = null, go = null, v = k.walk * pace;
        if (u.state === 'charge') {
          const n = u.target ? { m: mid(u.target) } : nearest(u);
          if (n) { go = n.m; v = k.run; } else u.state = 'idle';
        } else if (u.state === 'attack' && u.target) {
          const m = mid(u.target), d = Math.hypot(m[0] - u.x, m[1] - u.y);
          if (d > reach(u) * .82) go = m; else want = Math.atan2(m[1] - u.y, m[0] - u.x);
        } else if (u.path.length) go = u.path[0];
        if (u.leads && u.state === 'move' && go) { const d = Math.hypot(go[0] - u.x, go[1] - u.y); v = d > 16 ? k.run * 1.25 : d > 5 ? u.leads.k.walk * pace * 1.3 : u.leads.k.walk * pace; }   // keeps step with the company
        if (u.haste && u.state === 'move') v = k.run * (k.beast ? .8 : 1);
        if (u.stuck > 0) v *= .3; const marching = !!go && !(u.contact > 2 && u.state !== 'move' && !u.k.few);
        if (marching) {
          const dx = go[0] - u.x, dy = go[1] - u.y, d = Math.hypot(dx, dy);
          if (d < 3) { if (u.state === 'charge') {} else { u.path.shift(); if (!u.path.length && u.state === 'move') u.state = 'idle'; } }
          else {
            want = Math.atan2(dy, dx);
            let lag = 0; for (const s of u.sol) { const p = slotPos(u, s); lag += Math.hypot(p[0] - s.x, p[1] - s.y); } lag /= u.sol.length;
            const off = Math.abs(wrap(want - u.f)), up = height(u.x + dx / d * 5, u.y + dy / d * 5) - height(u.x, u.y);
            const m = Math.min(d, v * dt * (off > 1 ? .25 : 1) * (lag > 14 ? .35 : 1) * (up > .4 && !k.fly ? .72 : 1) * (k.fly || k.ghost ? 1 : Math.max(.5, going(u.x, u.y))));
            u.x += dx / d * m; u.y += dy / d * m;
            if (!(u.climb > 0) && !u.k.fly && !k.ghost) for (const o of SOLID) { const ex = u.x - o.x, ey = u.y - o.y, ed = Math.hypot(ex, ey) || 1; if (ed < o.r + 6) { u.x = o.x + ex / ed * (o.r + 6) - ey / ed * .5; u.y = o.y + ey / ed * (o.r + 6) + ex / ed * .5; } }
          }
        } else if (!u.contact && want === null) {
          const n = nearest(u, true) || nearest(u);
          if (n && k.range && n.d < reach(u) * 1.7) want = Math.atan2(n.m[1] - u.y, n.m[0] - u.x);
        }
        if (want !== null && !u.contact && (marching || !k.range || Math.abs(wrap(want - u.f)) > .3 || u.wheel)) { const d = wrap(want - u.f), w = (marching ? 2.2 : 3.4) * dt; u.wheel = Math.abs(d) > .08; u.f = wrap(u.f + clamp(d, -w, w)); if (Math.abs(wrap(u.f - (u.df ?? u.f))) > .8 || u.df === undefined) dress(u); }
        u.x = clamp(u.x, FIELD.x0, FIELD.x1); u.y = clamp(u.y, FIELD.y0, FIELD.y1);
        u.moving = marching;
        // wedged among the boulders: after two seconds without headway they climb over
        if (u.climb > 0) u.climb -= dt; if (marching && !u.contact && !(u.stuck > 0)) { const m = mid(u); if ((u.tried = (u.tried || 0) + dt) > 2) { if (u.was && Math.hypot(m[0] - u.was[0], m[1] - u.was[1]) < 6 && Math.hypot(go[0] - m[0], go[1] - m[1]) > 24) u.climb = 5; u.tried = 0; u.was = m; } } else { u.tried = 0; u.was = null; }

        // choose what to shoot at
        let aimAt = null;
        if (k.range && !marching && !u.contact) {
          const R = reach(u), c = foes(u).filter(e => !fit(e.leads) || e === u.target).map(e => { const m = mid(e); return [Math.hypot(m[0] - u.x, m[1] - u.y) + (e.state === 'rout' ? 60 : 0) - (e === u.target ? 50 : 0) + Math.max(0, Math.abs(wrap(Math.atan2(m[1] - u.y, m[0] - u.x) - u.f)) - .5) * 28 + (e.k.few && !e.k.boss ? 14 : 0), e, m]; }).filter(e => { const d = Math.hypot(e[2][0] - u.x, e[2][1] - u.y); return d < R && d > (k.near || 0); }).sort((a, b) => a[0] - b[0]);
          if (c.length) aimAt = c[0][1];
        }
        u.aimAt = aimAt; if (k.guns) battery(u, aimAt, marching, dt); if (k.tank) engine(u, marching, dt); if (k.spray) scald(u, dt); if (k.toss) toss(u, dt);
        if (k.mg && !u.sol.some(s => s.mg)) { const s = u.sol[u.sol.length >> 1]; s.mg = 1; s.load = Math.max(s.load, u.manned ? 3 : 0); u.manned = 1; }   // somebody always picks the gun up
        const dash = u.state === 'charge' && k.shock, loose = u.contact > 0 || (u.state === 'charge' && nearest(u) && nearest(u).d < 48);
        const aimed0 = aimAt && mid(aimAt), span = aimAt ? reach(u) + 4 : 0;
        for (const s of u.sol) {
          s.t += dt; s.cd -= dt; if (k.saddle && s.load > 0 && (marching || s.st === 'run')) s.load -= dt * .5; if (dash && s.st === 'run') s.rush = Math.min(1, (s.rush || 0) + dt);
          if (dash && k.range && !(s.load > 0) && s.foe && s.fd < 40 && s.fd > 9 && aimed(s)) { s.load = k.reload; s.flash = S.t; }   // pistols go off on the way in
          if (s.rush && s.foe && s.fd < 9.6) { const hit = s.rush > .5; s.rush = 0; if (hit && s.foe.u.k.brace && Math.abs(wrap(s.foe.d - s.d)) > 1.6 && rnd() < s.foe.u.k.brace) { s.cd = 1.4 * BLOWS; s.st = 'melee'; s.t = 0; const o = s.foe; S.ev.push({ k: 'clash', x: s.x, y: s.y }); shake(u, 2); if (rnd() < .5) kill(s, o.u, 'blade', o.d); continue; } s.cd = (.8 + rnd()) * BLOWS; s.st = 'melee'; s.t = 0; S.ev.push({ k: 'clash', x: s.foe.x, y: s.foe.y }); shake(s.foe.u, hit && !s.foe.u.k.dead ? 1.8 * HARM.shock[arc(u, s.foe.u)] : 0); if (hit && rnd() < k.melee * k.shock * HARM.shock[arc(u, s.foe.u)]) kill(s.foe, u, 'blade', s.d); continue; }
          const flee = u.state === 'move' && (!u.side || u.slip > 0);       // the player may pull a unit out of a fight
          if (s.foe && s.fd < 9.2 && !flee) {                // hand to hand
            s.mv = 0; s.d = Math.atan2(s.foe.y - s.y, s.foe.x - s.x); s.aim = -1;
            if (s.st !== 'melee') { s.st = 'melee'; s.t = 0; }
            if (s.cd <= 0) {
              s.cd = (k.boss ? 1.9 + rnd() * .7 : 2.3 + rnd() * 1.5) * BLOWS; s.t = 0;
              const up = height(s.x, s.y) - height(s.foe.x, s.foe.y), behind = Math.abs(wrap(s.foe.d - s.d)) < (s.foe.u.k.bare ? 1.7 : 1.2);
              const c0 = by(u, .9), p = (c0 ? c0.fx.blade : 1) * (u.side ? 1 : storm) * k.melee * harm(u, s.foe.u) * (u.state === 'charge' && u.contact < 13 ? 1.45 : 1) * (behind ? s.foe.u.k.bare ? 1.6 : 1.25 : 1) * (up > 2 ? 1.25 : 1) * (u.led ? 1.1 : 1);
              S.ev.push({ k: 'clash', x: (s.x + s.foe.x) / 2, y: (s.y + s.foe.y) / 2 });
              if (k.dread && k.cleave) shake(s.foe.u, k.dread); if (k.cleave) { for (const o of foes(u).flatMap(e => e.sol).filter(o => Math.hypot(o.x - s.x, o.y - s.y) < size(s) + 16).slice(0, k.cleave)) if (rnd() < p * edge(k, o.u.k)) kill(o, u, 'blade', Math.atan2(o.y - s.y, o.x - s.x)); }
              else if (rnd() < p * edge(k, s.foe.u.k)) { kill(s.foe, u, 'blade', s.d); if (k.drink && rnd() < k.drink) { const w = u.sol.find(o => o.hp < k.hp); if (w) w.hp++; } if (behind) shake(s.foe.u, 1.5); if (k.dread) shake(s.foe.u, k.dread); if (k.venom) s.foe.u.stuck = Math.max(s.foe.u.stuck || 0, .8); }
            }
            continue;
          }
          if (loose && !flee && s.foe && s.fd < 75) { s.st = 'run'; s.aim = -1; moveTo(s, s.foe.x, s.foe.y, k.run * (.85 + s.seed * .3), dt); continue; }
          const now = aimAt && !marching && k.range && !k.guns && !k.tank && !k.spray && !(s.load > 0) && !(u.hold && u.volley <= 0) && Math.hypot(aimed0[0] - s.x, aimed0[1] - s.y) < span;   // anybody loaded turns on the spot and fires, and finds their place in the line afterwards
          if (!now && !marching && !k.spray && s.load > 0 && aimAt) s.load -= dt * .85;
          const p = slotPos(u, s), there = now || moveTo(s, p[0], p[1], (u.state === 'charge' ? k.run : k.walk * (aimAt && !marching ? 1.6 : pace)) * 1.35, dt);
          if (!there) { s.st = u.state === 'charge' ? 'run' : 'walk'; s.pace = pace; s.aim = -1; continue; }
          if (Math.abs(wrap(s.d - u.f)) > .1 && s.aim < 0) s.d = u.f;
          if (marching) { s.st = 'walk'; s.pace = pace; continue; }
          if (!k.range || k.tank || k.spray) { s.st = 'idle'; continue; }
          if (k.guns) { s.st = aimAt && s.slot % 3 < 2 ? 'reload' : 'idle'; continue; }
          if (s.mg) {                                       // the machine lock: a dozen rounds, then a fresh drum
            if (s.load > 0) { s.load -= dt; s.st = 'aim'; continue; } if (!aimAt || (u.hold && u.volley <= 0)) { s.st = 'aim'; s.d = u.f; s.belt = 0; continue; }
            const m = mid(aimAt); s.st = 'aim'; s.d = Math.atan2(m[1] - s.y, m[0] - s.x); s.beat = (s.beat || 0) - dt; if (s.beat > 0) continue; s.beat = .13;
            if (shoot(s, aimAt)) { shake(aimAt, .45); s.flash = S.t; } if ((s.belt = (s.belt || 0) + 1) >= 12) { s.belt = 0; s.load = 4.2; } continue;
          }
          if (s.load > 0) { s.load -= dt * ((by(u, 1) || { fx: PLAIN }).fx.load); s.st = 'reload'; continue; }
          if (!aimAt || (u.hold && u.volley <= 0)) { s.st = aimAt ? 'ready' : 'idle'; s.aim = -1; continue; }
          if (s.aim < 0) { s.aim = u.volley > 0 ? .25 + rnd() * .16 : .7 + rnd() * .9; s.t = 0; }
          s.st = 'aim'; const m = mid(aimAt); s.d = Math.atan2(m[1] - s.y, m[0] - s.x);
          s.aim -= dt;
          if (s.aim <= 0) { s.aim = -1; if (shoot(s, aimAt)) { s.load = k.reload * (.82 + rnd() * .4); s.flash = S.t; } else s.aim = .5; }
        }
        if (u.contact === 0 && u.wasContact) { const m = mid(u); u.x = m[0]; u.y = m[1]; dress(u); if (u.state === 'charge' && !u.side) { u.state = 'idle'; u.target = null; } }
        u.wasContact = u.contact > 0;
      }
      // elbow room, and nobody walks through a rock
      const N = all.length, X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N); for (let i = 0; i < N; i++) { X[i] = all[i].x; Y[i] = all[i].y; Z[i] = size(all[i]); }
      for (let i = 0; i < N; i++) {
        const a = all[i]; if (a.dead) continue;
        for (let j = i + 1; j < N; j++) {
          const dx = X[j] - X[i]; if (dx > 27 || dx < -27) continue; const dy = Y[j] - Y[i]; if (dy > 27 || dy < -27) continue;
          const b = all[j], d2 = dx * dx + dy * dy, m = (Z[i] + Z[j]) * (a.u.side === b.u.side ? 1 : 1.34);
          if (d2 < m * m && !b.dead) { const d = Math.sqrt(d2) || .1, p = (m - d) * .25; X[i] -= dx / d * p; Y[i] -= dy / d * p; X[j] += dx / d * p; Y[j] += dy / d * p; }
        } a.x = X[i]; a.y = Y[i];
        if (!(a.u.climb > 0) && !a.u.k.fly && !a.u.k.ghost) for (const o of SOLID) { const dx = a.x - o.x, dy = a.y - o.y, d = Math.hypot(dx, dy) || 1, m = o.r + 3; if (d < m) { a.x = o.x + dx / d * m; a.y = o.y + dy / d * m; } }
      }
      ride(S.gen, dt); ride(S.foe, dt);
      for (const b of S.shots) {
        b.t -= dt; if (b.t > 0) continue;
        if (b.stone) { } else if (b.shell) land(b); else if (b.o && !b.o.dead && !(b.o.u.under > 0)) { kill(b.o, b.by, b.arrow ? 'arrow' : 'ball', b.a); if (b.by.k.dread) shake(b.o.u, b.by.k.dread); if (b.by.k.chill) b.o.u.stuck = Math.max(b.o.u.stuck || 0, .9); if (b.star) S.ev.push({ k: 'star', x: b.x1, y: b.y1 }); if (b.by.hold || S.t - (b.by.salvo || -9) < 2) shake(b.o.u, 1); }
        else S.ev.push({ k: b.rock ? 'chip' : b.arrow ? 'stick' : 'dust', x: b.x1, y: b.y1, a: b.a });
      }
      S.shots = S.shots.filter(b => b.t > 0);
      for (const u of S.units) if (!u.sol.length) u.state = 'gone';
      const a = live(0).length, th = S.units.filter(u => u.side && u.sol.length && u.state !== 'gone'), b = th.filter(u => u.state !== 'rout').length;
      S.clear = b ? 0 : (S.clear || 0) + dt;                // won once every band has been running for a while
      if (!S.over) { if (!b && (S.clear > 3 || !th.length)) S.over = 'win'; else if (!a && !S.units.some(u => !u.side && u.under > 0 && u.sol.length)) S.over = 'loss'; }
    }

    // orders from the player
    const order = {
      rally() { return rally(S.gen, 40); },
      march(u, path) { if (u.state === 'rout' || !path.length) return; u.path = path.map(p => [clamp(p[0], FIELD.x0, FIELD.x1), clamp(p[1], FIELD.y0, FIELD.y1)]); u.target = null; u.state = 'move'; if (u.contact) { const m = mid(u); u.x = m[0]; u.y = m[1]; } },
      attack(u, t) { if (u.state === 'rout') return; if (u.k.shock || !u.k.range) { u.target = t; return order.charge(u); } u.path = []; u.target = t; u.state = 'attack'; },
      charge(u) { if (u.state === 'rout') return; const n = nearest(u); if (!n) return; if (!u.target) u.target = n.u; u.path = []; u.state = 'charge'; if (!u.charged || S.t - u.charged > 4) S.ev.push({ k: 'charge', unit: u }); u.charged = S.t; },
      halt(u) { if (u.state === 'rout') return; u.path = []; u.target = null; u.state = 'idle'; },
      hold(u, on) { u.hold = on; },
      spell(u, what) { return spell(u, what); },
      beat(quick) { return beat(0, quick ? 1 : 0); },
      horn() { return horn(0); },
      lances(to) { return lances(0, to); },
      still(to) { return still(0, to); },
      subject(to) { return subject(0, to); },
      steam() { return blast(0); },
      suits() { return suits(0); },
      dig(u, to) { return dig(u, to); },
      riders() { return riders(0); },
      raise() { if (S.t < S.calls || S.woken > 40) return false; const c = callers(); if (!c || c[1].length < 4) return false; S.calls = S.t + 22; for (const s of c[0].sol) s.flash = S.t; wake(c[0], c[1]); return true; },
      callers,
      own() { if (S.t > 12) this.raise(); { const t = S.t < S.horns[0] ? null : subject(0); if (t && (t.o.contact > 2 || t.v > 40)) still(0); } if (riders(0).some(u => { const n = nearest(u, true); return n && n.d < 150; }) || S.t > 50) this.lances(); const l = live(0), rear = o => o.k.power || o.k.calm || o.k.spray; if (suits(0).some(u => u.contact > 1)) blast(0); if (S.t > 9) for (const u of l) if (u.k.digs && u.state !== 'charge') dig(u); for (const u of l) if (rear(u) && !u.contact && (u.state === 'idle' || u.state === 'move')) { const [x, y] = mid(u), f = l.filter(o => !rear(o) && !o.k.drum && !o.k.fly && !o.k.saddle && o.state !== 'rout').map(mid).sort((a, b) => far(a, [x, y]) - far(b, [x, y]))[0]; if (f && far(f, [x, y]) > (u.k.spray ? 74 : 130)) order.march(u, [[f[0], f[1] + (u.k.spray ? 44 : 74)]]); } const on = l.some(u => u.contact > 4), near = l.some(u => { const n = u.k.step && nearest(u, true); return n && n.d < 95; }); if (S.beats[0] && (on || S.t > 40)) this.beat(1); if (on || near || S.t > 46) this.horn(); },   // what a captain does without being asked
      volley(u, keep) { u.volley = .9; u.free = !keep; u.salvo = S.t; }
    };

    // steam tanks stand out in front, the companies make the line, and the guns, mortars and mages set up behind it, where the line can cover them
    const row = o => KINDS[o.kind || 'foot'].tank ? 0 : KINDS[o.kind || 'foot'].guns || KINDS[o.kind || 'foot'].power || KINDS[o.kind || 'foot'].drum || KINDS[o.kind || 'foot'].calm || KINDS[o.kind || 'foot'].spray || o.kind === 'mages' ? 2 : 1, ranks = [0, 1, 2].map(r => ours.filter(o => row(o) === r)), ahead = ranks[1].length ? 0 : 1;
    const spot = o => { const r = row(o), l = ranks[r], n = ranks[1].length, x = 1034 + (l.indexOf(o) - (l.length - 1) / 2) * (r ? 112 : 124) + (!ahead && r !== 1 && l.length % 2 === n % 2 ? r ? 0 : 56 : 0); return [x, [852, 912, ahead ? 920 : o.kind === 'mages' ? 954 : o.kind === 'mortar' || (o.kit && o.kit.mortar) ? 990 : 978][r]]; };
    ours.forEach(o => addUnit(o.kind || 'foot', o.name, ...spot(o), -Math.PI / 2, o.n, o.art === undefined ? KINDS[o.kind || 'foot'].art : o.art, o.kit || (o.quick ? { quick: 1 } : null)).flag = o.flag);
    if (general) S.gen = captain(general, S.units[general.with] || S.units[0], 0); const storm = 1 + .06 * (S.gen ? S.gen.fx.siege : 0);
    const line = theirs.filter(o => !KINDS[o.kind].boss); theirs.forEach(o => { const i = line.indexOf(o); addUnit(o.kind, KINDS[o.kind].label, o.x || (i < 0 ? 1034 : 1034 + (i - (line.length - 1) / 2) * Math.min(142, 640 / line.length)), o.y || (i < 0 ? 196 : 240), Math.PI / 2, o.n, KINDS[o.kind].art).flag = o.flag; });
    if (rival) S.foe = captain(rival, S.units[ours.length + rival.with] || S.units[ours.length], 1);
    for (const u of S.units) {                              // a captain who knows beasts, and the defenders of a place that is being stormed
      const c = u.side ? S.foe : S.gen, b = c && c.fx.beast; if (b && (u.k.shock || ['riders', 'brutes'].includes(u.kind))) u.k = { ...u.k, melee: u.k.melee * (1 + .1 * b), run: u.k.run * (1 + .05 * b) }; if (u.side && !u.k.boss && S.gen) u.morale *= 1 - .1 * Math.min(6, S.gen.fx.siege);
    }
    if (rule('hours')) { const q = rule('hours') > 1 ? .67 : .8; S.ev.push({ k: 'hush' }); for (const u of S.units) if (u.side) u.k = { ...u.k, walk: u.k.walk * q, run: u.k.run * q, ...(u.k.reload ? { reload: u.k.reload / q } : {}) }; } if (rule('colours')) S.gen.with.k = { ...S.gen.with.k, melee: S.gen.with.k.melee * 1.35 }; if (rule('horn')) for (const u of S.units) if (u.side && !u.k.boss) { u.k = { ...u.k, morale: u.k.morale * (rule('horn') > 1 ? .67 : .8) }; u.morale *= rule('horn') > 1 ? .67 : .8; }
    if (rule('lock')) { const shoots = u => u && !u.side && u.k.range && !u.k.guns && !u.k.tank && !u.k.spray, l = S.units.filter(shoots).sort((a, b) => b.sol.length - a.sol.length), u = shoots(S.gen.with) ? S.gen.with : l[0]; if (u) u.sure = u.sol.length * rule('lock'); }
    S.units.forEach(dress); for (const q of [0, 1]) if (drums(q)) { S.beats[q] = { quick: 0, next: 0 }; tuned(q); } if (S.gen) S.gen.blood = race.id === 'vamp'; if (S.foe) S.foe.blood = S.units.some(u => u.side && u.k.dead && CLAN[u.kind] === 'vamp');
    for (const u of S.units) if (u.k.boss) { const h = company(u); if (h) { const p = post(u, h); u.x = u.sol[0].x = p[0]; u.y = u.sol[0].y = p[1]; } }
    return Object.assign(S, { step, order, mid, live, reach });
  }
  for (const k in KINDS) KINDS[k].label = root.Names.bare(KINDS[k].label);
  root.Sim = { as, get race() { return race; }, PEOPLES, CLAN, create, scene, layOf, LAYS, WOOD, HILLS, THINGS, WALLS, ROADS, WET, CROPS, LAND, brook, going, height, W, H, FIELD, HILL, ROCKS, KINDS, KIT, SLOTS, SORTS, DYES, call, tells, slotOf, worn, inSlot, choices, slots, clashes, wear, shed, suit, merit, fitted, strengths };
})(typeof window === 'undefined' ? globalThis : window);

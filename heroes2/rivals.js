/* What the rivals of a quick game are up to. Each people is one player: it lives off the places it holds, saves up soldiers, and spends them one army at a time
   on whatever suits it best. It takes free towns, falls on a neighbour, marches on you, or stays at home to guard its own. Only rules live here, and nothing is drawn.
   world.js makes one of these for every new quick game and lends it what it needs. The Highlands, and quick games begun before this, never come here.
   Everything that has to be remembered is plain data in S.minds: { next: when somebody may march on the player again, r: { folk: { purse, at: when it will next think, n: armies so far, last: when it last thought, had: places it thinks of as its own } } }.
   A purse is counted in shares: an army of size 10 costs 10, and whatever comes home again is paid back. */
(function (root) {
  // how each people plays. first: the day it starts to look round. grow: how fast it saves. most: its largest army. bold: how much stronger than the enemy it wants to be before it fights.
  // free, feud, press: how much it wants free towns, a neighbour's places and yours. reach: how far from its own land it will go. likes: which trades it is after. leave: soldiers it posts in what it takes
  // guard: how near you come before it turns on you. siege: the day it will first think of your city, if at all. coast: only places by the sea. hires: how much fight is left in deserters once they have been offered wages
  const PLAIN = { first: 6, grow: 1, most: 21, bold: 1.2, free: 1, feud: .7, press: 1, reach: 1900, likes: {}, leave: 6, guard: 480, siege: 48, pace: .5 };
  const STYLE = {
    cath: { first: 5, grow: 1.15, most: 24, bold: 1.25, free: 1.2, feud: .9, likes: { mine: 1.4, town: 1.2 }, leave: 8, siege: 46, pace: .5 },             // frees whatever is near, and stays
    zik: { first: 5, grow: 1.15, most: 17, bold: 1, likes: { mine: 1.9 }, leave: 5, pace: .56 },                                  // many small armies, never far from a mine
    sea: { first: 7, coast: 1, bold: 1.15, likes: { town: 1.4 }, press: 1.35, feud: .5, reach: 2600, pace: .54 },                  // up and down the shore
    toit: { first: 7, grow: 1.2, most: 26, bold: 1.1, press: 1.2, leave: 8, pace: .42, siege: 40 },                               // slow, and there are a great many of them
    ibo: { first: 4, grow: 1.05, bold: 1.45, free: 1.7, hires: .5, likes: { town: 1.6 }, press: .75, feud: .5, leave: 7, siege: 58 },          // pays deserters to open the gate, and only fights when it is sure
    vamp: { first: 6, grow: 1.1, bold: 1.15, feud: 1.2, press: 1.1, guard: 700, pace: .58, most: 19 },                                        // goes for whoever has been hurt
    ur: { first: 5, grow: 1.1, free: 1.3, feud: .5, press: .8, reach: 1400, leave: 11, bold: 1.35, siege: 54, most: 24, pace: .45 },   // takes what lies next to it, and walls it in
    elf: { first: 10, grow: .95, reach: 1300, feud: .8, press: .9, guard: 760, bold: 1.3, leave: 8, siege: 44, most: 25 },          // keeps everybody out of its own land, and takes its time about the rest
    drui: { first: 8, grow: 1, most: 22, bold: 1.35, free: 1.1, feud: .6, press: .8, reach: 1500, likes: { mine: 2.4, town: .8 }, leave: 13, guard: 420, siege: 56, pace: .42 },   // wants whatever is under the ground, and nobody has ever moved them out of a place they had decided to hold
    robbers: { first: 5, grow: 1.15, bold: 1.5, most: 13, free: .8, press: 1.4, feud: .6, leave: 5, siege: 0, pace: .6 },                       // whatever is rich and badly guarded
    dead: { first: 9, bold: .85, pace: .4, most: 20, leave: 6, guard: 380 },                                                       // never counts the odds
    beasts: { first: 8, likes: { forest: 2, mine: .2, town: .2 }, reach: 1200, bold: 1, most: 14, press: .7, siege: 0, guard: 560 },   // wants the woods back
    house: { first: 9, grow: 1.1, most: 24, bold: 1.25, free: .8, feud: .9, press: 1.1, reach: 1700, leave: 7, siege: 46 }          // five castles that march for one another
  };
  const TROOPS = {                                          // the ones who are not in Sim.PEOPLES
    robbers: { common: ['cutters', 'xbows', 'turncoats'], strong: ['highwaymen', 'powder', 'turncoats'] }, dead: { common: ['risen', 'wights'], strong: ['burning', 'gast', 'bloodguard', 'banshees'] },
    beasts: { common: ['wolves', 'mist'], strong: ['direwolves', 'vipers', 'treemen'] }, house: { common: ['bills', 'arbalests'], strong: ['footknights', 'mailriders', 'knights', 'urks'] }
  };
  const BY = { Bandits: 'robbers', 'The dead': 'dead', Beasts: 'beasts', Gallogaich: 'house', Zikhari: 'zik', Bonestackers: 'sea' }, LOOK = 5, CAMP = 1.62;   // CAMP: the shares in an army of size 1, over all its companies

  function Rivals(X) {
    const { S, DAY, SITES, HEART, EMPTY, GUESTS, PEOPLES, city, guards, gap, go, bandOf, drop, men, worth, heads, isBoss, crew, rnd, word, jot, inn, sees, the, follow, swell, siteOf, roused, atHome, camped, land } = X;
    const M = S.minds, day = () => S.t / DAY, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), call = p => p.low ? p.low.replace(/^./, c => c.toUpperCase()) : root.Names.bare(p.name);
    // everybody who is playing. seats: the strongholds they set out with
    const all = {}; for (const id in HEART) { if (id === 'gully' || EMPTY[id]) continue; const f = HEART[id], s = siteOf(id), who = s.city || GUESTS[id] || BY[f]; if (!STYLE[who] || who === 'robbers' || who === 'beasts') continue; (all[f] = all[f] || { f, who, seats: [], way: { ...PLAIN, ...STYLE[who] }, troops: PEOPLES[who] || TROOPS[who] }).seats.push(s); }
    for (const b of S.bands) if (b.march && !b.at && !all[b.march]) drop(b);   // robbers and beasts used to raise armies of their own
    const list = Object.values(all), title = R => R.who === 'house' ? 'Five houses' : R.who === 'robbers' ? 'Robbers' : PEOPLES[R.who] ? call(PEOPLES[R.who]) : root.Names.bare(R.f), are = R => title(R) === 'Concord' ? 'has' : 'have', low = R => title(R).replace(/^The /, 'the ');
    list.forEach((R, i) => { if (!M.r[R.f]) M.r[R.f] = { purse: 9, at: R.way.first * DAY + i * 23 + rnd() * 40, n: 0, had: {} }; });
    const mine = R => M.r[R.f], seats = R => R.seats.filter(s => !S.own[s.id] && guards(s.id) && !X.beaten(s.id)), ownerOf = b => b.host && HEART[b.host] ? all[HEART[b.host]] : null;
    const whose = s => { const b = guards(s.id); if (!b || b.host === 'wild') return null; return ownerOf(b) || all[HEART[X.heart(s.id)]] || null; };
    const places = R => SITES.filter(s => s.trade && !HEART[s.id] && whose(s) === R), prize = SITES.filter(s => s.trade && s !== city && !HEART[s.id] && !s.calm && s.type !== 'ford'), shore = {}, wet = s => shore[s.id] === undefined ? shore[s.id] = land().at(land().sea, s.x, s.y) < 190 : shore[s.id];
    const size = us => us.reduce((n, u) => n + (isBoss(u.kind) ? 0 : u.n / heads(u.kind)), 0) / CAMP, top = (R, held) => Math.min(R.way.most * (1 + day() / 260), 8 + day() * .22 + held * .6), force = b => worth(b.units) * (b.chief ? 1.12 : 1), near = (l, p) => l.reduce((a, s) => !a || gap(s, p) < gap(a, p) ? s : a, null);
    const out = R => S.bands.find(b => b.march === R.f && !b.at && !b.dead), strikes = () => S.bands.filter(b => b.march && b.raid && !b.at && !b.dead).length, bothers = s => inn() > 0 && (sees(s.x, s.y) || SITES.some(q => S.own[q.id] && gap(q, s) < 800));
    const news = (text, s, horn) => { if (bothers(s)) word(text, horn, { at: s }); else if (inn() > 0) jot(text, s, 0); };   // what they do to each other is only told where it matters to the player

    // two sorts of common soldier and one or two better ones, a little different every time
    function levy(R, n, z) {
      const p = R.troops, at = (l, i) => l[i % l.length], c = at(p.common, n), d = at(p.common, n + 1), o = [[c, .8], [d, .5]], k = p.strong.filter(q => q !== c && q !== d); o.push([at(k, n), .32]); if (z > 12) { o[0][1] = .62; o[1][1] = .42; o.push([at(k, n + 1), .26]); }
      return o.filter(([q], i) => q && o.findIndex(v => v[0] === q) === i).map(([kind, part]) => ({ kind, n: crew(kind, z * part) }));
    }
    const strength = (R, z) => worth(levy(R, mine(R).n, z));   // what an army of this size would be worth

    // ---- where to go next. Every place is weighed by what it earns, how far off it is, who holds it, and whether the fight can be won
    function choose(R, held) {
      const w = R.way, m = mine(R), most = Math.min(m.purse, top(R, held.length)), base = [...seats(R), ...held], d0 = day(), may = S.t > M.next && strikes() < (d0 > 60 ? 2 : 1); let best = null, bs = 0; const full = strength(R, most), eager = clamp(m.purse / top(R, held.length) - .9, 0, .6), bold = Math.max(Math.min(w.bold, .95), w.bold - eager), reach = w.reach * (1 + d0 / 120);   // with soldiers sitting idle it dares more, and goes further
      const weigh = (s, v, foe, kind) => { if (foe * bold > full) return; v *= .85 + rnd() * .3; if (v > bs) { bs = v; best = { s, foe, kind, bold }; } }, ours = roused();
      for (const s of prize) {
        if (w.coast && !wet(s)) continue; const o = whose(s); if (o === R) continue; const d = gap(near(base, s), s); if (d > reach) continue; const t = s.trade, v = (t.gold + (t.wood || 0) * .25 + (t.iron || 0) * .5) / 14 * (w.likes[t.sort] || 1) / (1 + d / 600) * (m.had[s.id] ? 1.6 : 1), b = guards(s.id);
        if (S.own[s.id]) { if (!may || d0 < 14) continue; const a = ours.filter(a => gap(a, s) < 420).reduce((n, a) => n + worth(a.units), 0); weigh(s, v * w.press * Math.min(1.5, .5 + d0 / 50), a, 'you'); }
        else if (o) { if (d0 > 12 && b) weigh(s, v * w.feud, worth(b.units) * 1.15, 'feud'); } else weigh(s, v * w.free * (b ? 1 : 1.2), b ? worth(b.units) * 1.1 * (w.hires || 1) : 0, 'free');
      }
      // Cathair itself, once they are strong and only while it looks weaker than they are
      if (may && w.siege && d0 > w.siege && m.purse >= top(R, held.length) * .85 && S.won + d0 / 60 > 1) { const foe = worth([...S.home, ...camped().flatMap(a => a.units)]), d = gap(near(base, city), city); if (full > foe * .8) weigh(city, w.press * 1.5 / (1 + d / 2600), foe * .7 / bold, 'city'); }
      return best;
    }
    function march(R, to) {
      const w = R.way, m = mine(R), s = to.s, from = near(seats(R), s), held = places(R).length, lim = Math.min(m.purse, top(R, held)); let z = to.kind === 'city' || to.kind === 'you' ? lim : Math.min(lim, 7.5); while (z < lim && strength(R, z) < to.foe * to.bold * 1.1) z += 1; z = Math.min(z, lim);
      const you = to.kind === 'you' || to.kind === 'city', q = bandOf('m', { x: from.x, y: from.y + 28, march: R.f, from: from.id, pace: w.pace, units: levy(R, m.n, z), ...(you ? { raid: 1, to: s.id } : { goal: s.id }) }); go(q, s.x, s.y + 24); if (!q.path.length) { drop(q); return; }
      m.purse -= z; m.n++; const led = PEOPLES[R.who] || R.who === 'house' ? follow(q, from.id, PEOPLES[R.who] ? R.who : undefined) : '';
      if (you) { M.next = S.t + Math.max(120, 270 - day() * 1.3); const text = title(R) + ' ' + are(R) + ' sent an army out of ' + the(from) + (led ? ' under ' + led : '') + '. It is marching on ' + the(s); word(text, 1, { at: q, b: q, dim: s === city ? 'A large army is marching on ' + the(city) + '. Bring your soldiers home' : 'A large army is on the march' }); }
      else if (to.kind === 'feud' && inn() > 1) news(title(R) + ' ' + are(R) + ' sent an army against ' + low(whose(s)) + ' at ' + the(s), s, 0);
    }

    // ---- a fight between two of them. Nobody watches it, so it is settled by weight, with some luck, and the winner pays for it as well
    function brawl(a, b, wall) {
      const A = force(a) * (.8 + rnd() * .4), B = force(b) * wall * (.8 + rnd() * .4), won = A > B, [w, l] = won ? [a, b] : [b, a], cost = clamp((won ? B / A : A / B) ** 1.4 * .7, .08, .7); w.units.forEach(u => { if (!isBoss(u.kind)) u.n = Math.max(1, Math.round(u.n * (1 - cost))); });
      const fell = Math.round(men(l.units) * .7 + men(w.units) * cost); if (fell > 8) { S.graves.push({ x: b.x, y: b.y, n: fell, t: S.t }); if (S.graves.length > 8) S.graves.shift(); } drop(l); return won;
    }
    // some stay to hold what was taken, and the others go home
    function post(R, b, s) {
      const seat = near(seats(R), s) || R.seats[0], z = size(b.units), stay = Math.min(1, R.way.leave / (z || 1)), rest = b.units.map(u => ({ ...u, n: Math.floor(u.n * (1 - stay)) })).filter(u => u.n >= (heads(u.kind) < .4 ? 1 : 4)), more = size(rest) > 2.5; mine(R).had[s.id] = 1;
      b.units = b.units.map(u => { const g = more && rest.find(q => q.kind === u.kind); return { ...u, n: u.n - (g ? g.n : 0) }; }).filter(u => u.n > 0); const chief = b.chief; Object.assign(b, { at: s.id, x: s.x, y: s.y + 26, host: seat.id, path: [], raid: 0, home: 0, goal: null, chief: null });
      if (more) { const q = bandOf('m', { x: s.x, y: s.y + 40, march: R.f, from: seat.id, pace: R.way.pace, home: 1, units: rest, ...(chief ? { chief } : {}) }); go(q, seat.x, seat.y + 28); if (!q.path.length) { mine(R).purse += size(q.units); drop(q); } }
    }
    const taken = (b, s) => { const R = all[b.march]; if (R) post(R, b, s); };   // they have taken a place from the player

    const back = (R, b) => { const s = near(seats(R), b); if (!s) return drop(b); b.raid = 0; b.goal = b.to = null; b.hunt = 0; b.home = 1; b.from = s.id; go(b, s.x, s.y + 28); if (!b.path.length && gap(b, s) > 60) drop(b); };
    // ---- an army on the road looks round every second or so
    function lead(R, b) {
      const w = R.way, m = mine(R); if (S.t < (b.look || 0)) return; b.look = S.t + 1.1; if (!seats(R).length) return drop(b);
      const foe = S.bands.find(q => q !== b && q.march && q.march !== b.march && !q.at && !q.dead && gap(q, b) < 70 && !b.shy && !(b.home && q.home)); if (foe && day() > 12 && all[foe.march]) { const won = brawl(b, foe, 1), at = { x: b.x, y: b.y }; news(title(won ? R : all[foe.march]) + ' ' + are(won ? R : all[foe.march]) + ' beaten an army of ' + low(won ? all[foe.march] : R), at, 0); if (!won) return; if (size(b.units) < 5) return back(R, b); }
      const a = roused().filter(a => !atHome(a)).sort((p, q) => gap(p, b) - gap(q, b))[0], d = a ? gap(a, b) : 1e9, odds = a ? force(b) / (worth(a.units) || 1) : 9, base = [...seats(R), ...places(R)], close = a ? gap(near(base, a), a) : 1e9;
      if (a && !b.shy && d < 330 && odds >= w.bold && (close < w.guard || b.hunt || d < 200) && close < w.guard + 500) { b.hunt = 1; b.pace = w.pace * 1.45; go(b, a.x, a.y); return; }   // somebody it can beat, close to its own land
      if (b.hunt) { b.hunt = 0; b.pace = w.pace; const s = b.to || b.goal ? siteOf(b.to || b.goal) : null; if (s) go(b, s.x, s.y + 24); else return back(R, b); }
      if (!b.home && a && d < 300 && odds < .62 && w.bold > 1 && !(b.raid && b.to === 'cathair')) { b.pace = w.pace * 1.35; if (b.raid && sees(b.x, b.y)) word('An army of ' + low(R) + ' has seen you coming and turned back', 0, { at: b }); return back(R, b); }   // too strong for it
      const seat = !b.home && a && near(seats(R), a); if (seat && gap(seat, a) < 460 && gap(b, seat) < 1500) { b.pace = w.pace * 1.35; return back(R, b); }   // its own walls come first
      if (b.path.length) return;
      if (b.home) { m.purse += size(b.units); if (a && gap(near(seats(R), b), a) < 700) stiffen(R, b); return drop(b); }
      if (b.goal) {
        const s = siteOf(b.goal), o = whose(s), g = guards(s.id); if (S.own[s.id] || o === R || gap(b, s) > 90) return back(R, b);
        if (g) { const was = o ? low(o) : 'deserters'; if (!brawl(b, g, o ? 1.15 : w.hires || 1)) { news((o ? title(o) + ' ' + are(o) : 'Deserters have') + ' thrown back ' + low(R) + ' at ' + the(s), s, 0); return; } news(title(R) + ' ' + are(R) + ' taken ' + the(s) + ' from ' + was, s, 0); } else news(title(R) + ' ' + are(R) + ' moved into ' + the(s), s, 0);
        post(R, b, s);
      } else if (!b.raid) back(R, b);
    }
    // soldiers who came home to a threatened stronghold go up on its walls
    function stiffen(R, b) { const s = near(seats(R), b), g = s && guards(s.id), m = mine(R); if (!g) return; const z = Math.min(5, m.purse); const us = g.units.filter(u => !isBoss(u.kind)); if (z < 1 || !us.length) return; m.purse -= z; const u = us.reduce((a, q) => q.n / heads(q.kind) < a.n / heads(a.kind) ? q : a); u.n = Math.max(u.n, Math.min(crew(u.kind, 26), u.n + Math.round(z * heads(u.kind)))); }

    // ---- one of them at a time stops to think, so that however many there are it never comes down to a single moment
    function tick() {
      let turn = null; for (const R of list) { const b = out(R); if (b) lead(R, b); const m = mine(R); if (S.t >= m.at && (!turn || m.at < mine(turn).at)) turn = R; } if (!turn) return;
      const R = turn, m = mine(R), w = R.way, home = seats(R); m.at = S.t + LOOK + rnd() * 3; if (!home.length) { m.at = S.t + 200; return; } const held = places(R), gone = (S.t - (m.last || S.t)) / DAY; m.last = S.t;
      m.purse = Math.min(w.most * 1.7, m.purse + gone * w.grow * (.42 + .11 * home.length / R.seats.length + .1 * Math.min(8, held.length)));
      for (const s of held) m.had[s.id] = 1; const a = roused().filter(a => !atHome(a) && home.some(s => gap(a, s) < 560))[0]; if (a) { stiffen(R, a); return; }   // you are at the gates, so nobody leaves
      if (out(R)) return; const lim = top(R, held.length); if (m.purse < Math.min(7.5, lim)) return; const to = choose(R, held); if (to) return march(R, to);
      if (m.purse > lim * 1.15) { const s = [...home, ...held][rnd() * (home.length + held.length) | 0], g = guards(s.id), u = g && g.units.filter(u => !isBoss(u.kind))[0]; if (u) { m.purse -= 1.5; swell(s.id, HEART[s.id] ? 24 : 9 + day() * .08, 2); } }   // nothing worth doing, so it digs in
    }
    const beaten = b => { const R = all[b.march]; if (!R) return; M.next = Math.max(M.next, S.t + 150); mine(R).at = Math.max(mine(R).at, S.t + DAY * 3); };
    // for the page of enemies: what one of them is doing, as far as anybody in the city has heard. The tavern hears of places first, and of armies later
    const tell = ids => { const R = list.find(R => R.seats.some(s => ids.includes(s.id))); if (!R || !inn() || !seats(R).length) return ''; const n = places(R).length, b = inn() > 1 && out(R), to = b && siteOf(b.to || b.goal || ''); return (n ? 'They also hold ' + n + (n > 1 ? ' smaller places.' : ' smaller place.') : 'They hold nothing else.') + (!b ? '' : b.home ? ' Their army is going home.' : to ? ' Their army is marching on ' + the(to) + '.' : ''); };
    return { tick, taken, beaten, tell, list, places, whose };
  }
  root.Rivals = Object.assign(Rivals, { STYLE, start: () => ({ next: 360, r: {} }) });
})(typeof window === 'undefined' ? globalThis : window);

/* Rivals: what each of them is like, what you know about it, what you plan to do, and what the feud does off the track. */
const Rivals = (() => {
  const wk = s => s.week + s.season * 100, F = id => People.first(id), D = People.D;
  /* The truth about each person. crack: how they can be beaten. style: how they come at you. The player only ever sees notes on this. */
  const TRUE = {
    marcus: ['bait', 'lunge'], rico: ['nerves', 'tow'], jade: ['inside', 'patient'], mika: ['brakes', 'patient'], rae: ['late', 'lunge'], eli: ['nerves', 'patient'], sol: ['brakes', 'tow'],
    tasha: ['late', 'lunge'], leon: ['nerves', 'patient'], dez: ['late', 'lunge'], ingrid: ['inside', 'patient'], mateo: ['bait', 'tow'], sunny: ['brakes', 'patient'], priya: ['inside', 'tow'], amara: ['bait', 'lunge'], theo: ['nerves', 'patient'], kezia: ['inside', 'patient'], rafi: ['late', 'tow'], gil: ['brakes', 'patient'], marnie: ['nerves', 'patient']
  };
  const CRACK = { nerves: 'Gets nervous when a car sits right behind', bait: 'Reacts to every fake', late: 'Burns the tyres and fades at the end', brakes: 'Brakes too early for hairpins', inside: 'Always guards the inside, never the outside' };
  const STYLE = { lunge: 'Dives late into hairpins', tow: 'Uses the tow and passes on straights', patient: 'Waits, then passes in the bends' };
  const DO = { stick: ['Stick to them', 'Follow close and wait for a mistake.', 'Wrong: you ruin your tyres.'], bluff: ['Fake a move', 'Show the inside, then go the other way.', 'Wrong: you lose half a second.'], wait: ['Wait for the last three laps', 'Save tyres behind them, then go.', 'Wrong: you waited for nothing.'], dive: ['Brake later than them', 'Go down the inside of a hairpin.', 'Wrong: you lock up, or hit them.'], outside: ['Go round the outside', 'In a fast bend, where they are not looking.', 'Wrong: you run wide.'] };
  const GUARD = { cutback: ['Let them dive, then cut back', 'They go too deep. You turn under them.'], away: ['Save battery and pull away', 'No tow, no pass.'], shut: ['Shut the inside early', 'Nowhere left to be patient.'] };
  /* Signature moves. need: trust before they will try it for you. weeks: races with you first. */
  const SIGS = {
    tasha: { name: 'Static', kind: 'strike', way: 'switch', p: .88, need: 50, heat: 6, txt: 'Lights off, like her masked midnight races. The car ahead cannot see her coming.', cost: 'Adds 6 heat', say: 'Lights off. You never saw this, Marlowe.' },
    leon: { name: 'Red Light', kind: 'trap', slow: .3, need: 58, txt: 'He brakes early on purpose. Whoever is behind him sails past the corner.', cost: 'He loses a third of a second', say: 'Red light. They never stop for it.' },
    dez: { name: 'No Doors', kind: 'strike', way: 'dive', p: .84, wing: .5, need: 40, weeks: 1, txt: 'Goes for a gap that is not there yet.', cost: 'One in two, it breaks the wing', say: 'There is room. There is ROOM.' },
    ingrid: { name: 'Two Titles', kind: 'shield', secs: 80, wear: 10, need: 45, txt: 'Nobody gets by her for nearly three laps.', cost: '10% of the tyres', say: 'I have done this for twenty years. Watch.' },
    mateo: { name: 'Showtime', kind: 'flow', secs: 75, eng: -14, need: 45, txt: 'Two and a half laps on the limit, for the cameras.', cost: '14% of the engine', say: 'Tell them to film this.' },
    sunny: { name: 'Kind Hands', kind: 'heal', wear: -20, slow: 1, need: 45, txt: 'She nurses a fifth of the tyre life back.', cost: 'One second', say: 'Come on, old girl. Easy now.' },
    priya: { name: 'Two Years Waiting', kind: 'strike', way: 'outside', p: .86, bat: -45, need: 48, weeks: 1, txt: 'Everything she saved up, in one corner.', cost: 'Half the battery', say: 'I have waited long enough.' },
    amara: { name: 'The Banned One', kind: 'strike', way: 'dive', p: .92, pen: .5, need: 45, weeks: 2, txt: 'The move that got her thrown out of karts.', cost: 'Stewards may add 3 seconds', say: 'They banned this one. Oops.' },
    theo: { name: 'Simulator', kind: 'flow', secs: 80, calm: -12, need: 45, weeks: 2, txt: 'He has driven these laps ten thousand times, at night.', cost: 'It drains his nerve', say: 'I know this lap. I know this lap.' },
    kezia: { name: 'By Ear', kind: 'heal', eng: 25, brk: 25, wear: -6, slow: .9, need: 45, weeks: 2, txt: 'She hears what is wrong and drives round it.', cost: 'Most of a second', say: 'Hear that? I can fix that.' },
    rafi: { name: 'Nine Minutes', kind: 'flow', secs: 75, wear: 9, need: 45, weeks: 2, txt: 'He drives like the noodles are getting cold.', cost: '9% of the tyres', say: 'Order is late! Moving!' },
    marcus: { name: 'The Wall', kind: 'strike', way: 'dive', p: .8, pen: .35, txt: 'Leans on you until you move.' }, rico: { name: 'Camera Flash', kind: 'strike', way: 'outside', p: .78, txt: 'Round the outside, in front of the grandstand.' }, jade: { name: 'Metronome', kind: 'flow', secs: 80, txt: 'Three laps, all the same, all faster than yours.' }, mika: { name: 'Cold Front', kind: 'shield', secs: 80, txt: 'Goes quiet, and nobody gets by.' }, rae: { name: 'Battering Ram', kind: 'strike', p: .7, wing: .5, pen: .6, txt: 'Does not brake. Hopes you do.' }
  };
  const BIG = 3; // a small rival only finds a signature move once it is personal
  const idAt = (G, code) => People.T(G).grid[code] || Object.keys(Story.CODE).find(id => Story.CODE[id] === code) || '', codeOf = (G, id) => ['LYL', 'VAN', 'KIM', 'VOS', 'HAL', 'DUM', 'PRY'].find(c => idAt(G, c) === id);
  const grid = G => ['LYL', 'VAN', 'KIM', 'VOS', 'HAL', 'DUM', 'PRY'].map(c => [c, idAt(G, c)]).filter(x => x[1]), nm = id => (D[id] ? D[id].n : Story.name(id)), first = id => (D[id] ? F(id) : Story.first(id));
  const feud = (G, a, b) => G.st.riv[Story.pk(a, b)] || 0, setFeud = (G, a, b, d) => { const k = Story.pk(a, b); G.st.riv[k] = Math.max(0, Math.min(5, (G.st.riv[k] || 0) + d)); return G.st.riv[k]; };
  const truth = id => TRUE[id] || ['nerves', 'patient'];
  /* ---------- Your notes ---------- */
  // n: 0 nothing, 1 one source, 2 two sources agree, 3 you saw it yourself.
  function file(G, id) {
    const s = G.st, B = s.files = s.files || {}; if (!B[id]) B[id] = { crack: { g: '', n: 0, no: [] }, style: { g: '', n: 0, no: [] }, sig: 0 };
    const f = B[id]; if (People.T(G).ex[id] && f.crack.n < 3) { [f.crack.g, f.style.g] = truth(id); f.crack.n = f.style.n = 3; f.sig = 1; }
    if (id === 'marcus' && !f.met) { f.met = 1; if (!f.style.n) { f.style.g = 'lunge'; f.style.n = 1; } } return f;
  }
  const SURE = ['Nothing yet', 'One source. Could be wrong', 'Two sources agree', 'You saw it yourself'];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function note(f, k, right, odds, all) {
    const q = f[k]; if (q.n >= 3) return ''; const said = Math.random() < odds ? right : pick(all.filter(x => x !== right && !q.no.includes(x)));
    if (!q.g) { q.g = said; q.n = 1; return 'new'; } if (q.g === said) { q.n = Math.max(q.n, 2); return 'same'; } q.g = said; q.n = 1; return 'diff';
  }
  const FEE = 4, trips = G => { const s = G.st; if (!s.spy || s.spy[0] !== wk(s)) s.spy = [wk(s), 0]; return s.spy; };
  function scout(G, id) {
    const t = trips(G), f = file(G, id); if (t[1] >= 2 || G.cash < FEE) return null; t[1]++; G.cash -= FEE; const [c, y] = truth(id), odds = f.crack.n ? .92 : .76, a = note(f, 'crack', c, odds, Object.keys(CRACK)), b = note(f, 'style', y, odds, Object.keys(STYLE)); f.sig = 1;
    return a === 'diff' || b === 'diff' ? `The new report on ${first(id)} does not match the old one. Somebody is wrong.` : a === 'same' ? `A second report on ${first(id)} says the same. Better.` : `One report on ${first(id)}. One person's word.`;
  }
  /* ---------- Plans ---------- */
  const plans = G => (G.st.plans = (G.st.plans || []).filter(p => codeOf(G, p.on)));
  const MAX = 3;
  const slim = (g, lock) => { const o = { lock: lock ? 1 : 0 }; for (const k of ['name', 'kind', 'p', 'secs', 'wear', 'eng', 'brk', 'bat', 'calm', 'slow', 'wing', 'pen', 'way']) if (g[k] !== undefined) o[k] = g[k]; return o; };
  function forRace(G) {
    const s = G.st, crack = {}, style = {}, sigs = {}, wise = {}, seats = People.T(G).seat; for (const [c, id] of grid(G)) { [crack[c], style[c]] = truth(id); const g = SIGS[id], hot = Math.max(...Object.values(seats).map(m => feud(G, m, id))); if (g && (D[id] && D[id].pace >= .6 || hot >= BIG || id === 'marcus')) sigs[c] = slim(g); if (file(G, id).sig) wise[c] = 1; }
    
    const LO = Loadout.forRace(G); for (const c in LO.sigs) sigs[c] = slim(LO.sigs[c]);
    const pal = bond(G), tilt = {}; if (s.wound && s.wound[0] === wk(s)) { const c = codeOf(G, s.wound[1]); if (c) tilt[c] = 30; } if (s.stung && s.stung[0] === wk(s)) for (const c in seats) if (seats[c] === s.stung[1]) tilt[c] = 12; { const more = Gossip.tilts(G); for (const c in more) tilt[c] = Math.min(48, (tilt[c] || 0) + more[c]); }
    return { loads: LO.loads, crack, style, sigs, wise, tilt, pal, rparts: parts(G), plans: plans(G).map(p => ({ who: p.who, on: codeOf(G, p.on), when: p.when, do: p.do })) };
  }
  function mySig(G, id) {
    const sig = SIGS[id]; if (!sig || !sig.need) return null; const code = People.seatOf(G, id), tr = code ? Math.round(G.trustD[People.slotOf(code)]) : 0, w = People.T(G).weeks[id] || 0;
    const why = !code ? 'Has to be in one of your cars' : tr < sig.need ? `Needs trust ${sig.need}. It is ${tr}` : w < (sig.weeks || 0) ? `Needs ${sig.weeks - w} more ${sig.weeks - w === 1 ? 'race' : 'races'} with you` : ''; return { sig, ok: !why, why };
  }
  // 1 friends, -1 enemies, 0 neither. Between your own two.
  const bond = G => { const [a, b] = Object.values(People.T(G).seat), v = G.st.bond[Story.pk(a, b)] ?? 2, r = feud(G, a, b); return r >= 3 || v <= 1 ? -1 : v >= 3 ? 1 : 0; };
  /* ---------- Their cars. Same parts and same prices as yours, paid for with what they win. ---------- */
  const COST = { engine: [6, 10, 16], turbo: [8, 13, 20], tyres: [5, 9, 14], gearbox: [6, 10, 15], weight: [4, 7, 11], brakes: [5, 9, 13], cooling: [4, 7, 11] }, CODES = ['LYL', 'VAN', 'KIM', 'VOS', 'HAL', 'DUM', 'PRY'];
  // How each garage spends. It belongs to the team, so it stays when a driver leaves.
  const BUYS = { LYL: 'power', HAL: 'power', KIM: 'track', VOS: 'track', VAN: 'copy', DUM: 'last', PRY: 'cheap' };
  const HABIT = { power: 'Buys speed on straights first, whatever the track', track: 'Buys for the next track', copy: 'Buys what you bought last', last: 'Buys parts that last the race', cheap: 'Buys whatever is cheapest' };
  const EARN = [8, 7, 6, 5, 5, 4, 4, 3, 3];
  function want(G, code, p) {
    const open = Object.keys(COST).filter(k => p[k] < 3), first_ = L => L.filter(k => open.includes(k)).sort((a, b) => p[a] - p[b])[0], h = BUYS[code]; if (!open.length) return '';
    const cheap = [...open].sort((a, b) => COST[a][p[a]] - COST[b][p[b]])[0], fast = () => [...open].sort((a, b) => Sim.partLap({ ...p, [b]: p[b] + 1 }) - Sim.partLap({ ...p, [a]: p[a] + 1 }))[0];
    return h === 'power' ? first_(['engine', 'turbo']) || fast() : h === 'track' ? fast() : h === 'copy' ? (open.includes(G.st.bought) ? G.st.bought : cheap) : h === 'last' ? first_(['tyres', 'cooling', 'brakes']) || fast() : cheap;
  }
  function shop(G, code, c, news) { const k = want(G, code, c.p), cost = k ? COST[k][c.p[k]] : 0; if (!k || c.fund < cost) return; c.fund -= cost; c.p[k]++; c.n = (c.n || 0) + 1; if (news) news.push([code, k, c.p[k]]); }
  // Saves from before this had a hidden speed gain for everybody. It is paid out here as money for parts, once.
  function cars(G) {
    const s = G.st; if (!s.rcars) { s.rcars = {}; s.rnew = []; const back = s.week + (s.season - 1) * (s.races || 8); for (const c of CODES) { const q = s.rcars[c] = { p: { engine: 0, turbo: 0, tyres: 0, gearbox: 0, weight: 0, brakes: 0, cooling: 0 }, fund: 0, n: 0 }; for (let i = 0; i < back; i++) { q.fund += 5; shop(G, c, q); } } } return s.rcars;
  }
  // After a race they bank their prize, and buy one part if they can pay for it.
  function upgrade(G, posBy) { const B = cars(G), news = []; for (const c of CODES) { B[c].fund += EARN[(posBy[c] || 9) - 1] || 3; shop(G, c, B[c], news); } G.st.rnew = news; return news; }
  const parts = G => Object.fromEntries(Object.entries(cars(G)).map(([c, q]) => [c, q.p]));
  /* ---------- The duel of the week ---------- */
  const VOICE = { marcus: 'loud', rico: 'show', jade: 'cold', mika: 'cold', rae: 'loud', eli: 'kind', sol: 'kid', tasha: 'loud', leon: 'kind', dez: 'loud', ingrid: 'cold', mateo: 'show', sunny: 'kind', priya: 'cold', amara: 'kid', theo: 'kid', kezia: 'cold', rafi: 'show', gil: 'kind', marnie: 'kind' };
  const POST = {
    loud: { new: n => [`${n} drives like someone parked a car and left.`, `Somebody tell ${n} the race is on Sunday. All of it.`], won: n => [`Saw ${n} in my mirrors last week. Small. Getting smaller.`], lost: n => [`${n} got lucky. Enjoy the week. That is how long it lasts.`] },
    show: { new: n => [`Me and ${n}. Same corner. Bring a camera.`, `I'd never say ${n} is slow. I'd say it with better lighting.`], won: n => [`Rewatching last week. ${n} is in it. Briefly.`], lost: n => [`${n} won one. Lovely. The sequel is always better.`] },
    cold: { new: n => [`${n} loses three tenths in turn four. Every lap. I did not say anything. I am saying it now.`], won: n => [`Last week: ${n}, behind. The data is public.`], lost: n => [`${n} was faster. By 0.2. I have found 0.3.`] },
    kind: { new: n => [`Good luck to ${n} on Sunday. I mean it. I also mean to win.`], won: n => [`Clean fight with ${n} last week. I'd do it again. Same result, please.`], lost: n => [`${n} beat me fair. I slept fine. I'm lying, I didn't.`] },
    kid: { new: n => [`I'm racing ${n}!!! I had a poster. Sorry. I'm going to pass you.`], won: n => [`I BEAT ${n.toUpperCase()}. My mum screamed. I screamed.`], lost: n => [`${n} got me last week. I watched it eleven times. I know what I did.`] }
  };
  const OWN = { bold: [r => `${r}, you type like you brake. Early.`, r => `Save it for Sunday, ${r}. You'll need something to hold.`], calm: [r => `See you out there, ${r}.`, r => `I read it, ${r}. I'll answer on Sunday.`] };
  const TEAMSAYS = { bait: r => `We made ${r} a sandwich for Sunday. For the long wait behind us.`, class: r => `${r} is a proper racer. We're lucky to have rivals like that. See everyone Sunday.` };
  function duel(G) {
    const s = G.st, d = s.duelW; const seats = Object.values(People.T(G).seat); if (d && d.wk === wk(s) && seats.includes(d.me) && codeOf(G, d.him)) return d;
    let best = null; const any_ = seats.some(m => grid(G).some(([, id]) => Gossip.cause(G, m, id))); for (const me of seats) for (const [, id] of grid(G)) { if (any_ && !Gossip.cause(G, me, id)) continue; const v = feud(G, me, id) * 10 + (Gossip.beats(G, me, id)[0] && Gossip.beats(G, me, id)[0].w >= wk(s) - 1 ? 9 : 0) + (Gossip.why(me, id) ? 4 : 0) + (s.lastDuel && s.lastDuel.him === id && s.lastDuel.me === me ? -14 * (s.lastDuel.run || 1) : 0) + (id === 'marcus' ? 3 : 0) + (D[id] ? D[id].pace * 2 : 0); if (!best || v > best[0]) best = [v, me, id]; }
    const [, me, him] = best, L = s.lastDuel, k = L && L.him === him && L.me === me ? (L.won ? 'lost' : 'won') : 'new', post = pick(POST[VOICE[him] || 'loud'][k](first(me))), early = Gossip.thread(G, me, him);
    return s.duelW = { wk: wk(s), me, him, early, post, said: '', reply: '' };
  }
  const purse = (G, d) => 6 + 3 * feud(G, d.me, d.him);
  const REPLY = {
    bait: ['Wind them up', 'They start the race angry: more mistakes, and more likely to hit you. Brand: drama.'],
    class: ['Be the bigger team', 'The feud cools and the prize shrinks. Brand: clean.'],
    own: [d => `Let ${first(d.me)} answer`, d => `${first(d.me)} loves it and gains fans, but starts the race a little hot. Brand: drama.`],
    none: ['Say nothing', 'No change. No sponsor pays for silence.']
  };
  function answer(G, k) {
    const s = G.st, d = duel(G); if (d.said) return []; d.said = k; const h = first(d.him), out = [], dr = s.drv[d.me]; const push = (who, by, text) => { s.feed.unshift({ id: `duel_${wk(s)}_${by || 'team'}`, who, by, text, mood: '', week: s.week, season: s.season }); s.feed.length = Math.min(s.feed.length, 40); };
    push(nm(d.him), d.him, d.post);
    if (k === 'bait') { d.reply = TEAMSAYS.bait(h); s.wound = [wk(s), d.him]; G.heat = Math.min(100, G.heat + 3); out.push(`Feud with ${h}: ${setFeud(G, d.me, d.him, 1)} of 5`, `${h} will start angry`, brand(G, -1)); push('Marlowe Racing', '', d.reply); }
    if (k === 'class') { d.reply = TEAMSAYS.class(h); out.push(`Feud with ${h}: ${setFeud(G, d.me, d.him, -1)} of 5`, brand(G, 1)); push('Marlowe Racing', '', d.reply); }
    if (k === 'own') { d.reply = pick(OWN[D[d.me].arch === 'bold' ? 'bold' : 'calm'])(h); s.stung = [wk(s), d.me]; if (dr) { dr.mood = Math.min(100, dr.mood + 6); dr.followers += 5; } out.push(`Feud with ${h}: ${setFeud(G, d.me, d.him, 1)} of 5`, `${first(d.me)}'s mood +6`, brand(G, -1)); push(nm(d.me), d.me, d.reply); }
    return out;
  }
  /* ---------- Sponsors. You are paid for standing for something. The middle pays nothing. ---------- */
  const DRAMA = 'Volt Energy', CLEAN = 'Harbour Mutual', bv = G => G.st.brand || 0;
  function brand(G, d) { const s = G.st; s.brand = Math.max(-5, Math.min(5, (s.brand || 0) + d)); return `Brand: ${label(G)}`; }
  const label = G => { const v = bv(G); return v === 0 ? 'nobody knows what you stand for' : `${v < 0 ? 'drama' : 'clean'} ${Math.abs(v)} of 5`; };
  const worth = v => v < 0 ? 4 * -v : 3 * v;
  function settle(G, r, touches) {
    const s = G.st, L = [], d = duel(G), codeMe = People.seatOf(G, d.me), codeHim = codeOf(G, d.him); let won = null;
    if (codeMe && codeHim) {
      const ord = Sim.order(r), a = r.cars.find(c => c.code === codeMe), b = r.cars.find(c => c.code === codeHim), p = purse(G, d); won = !a.out && (b.out || ord.indexOf(a) < ord.indexOf(b)); if (won) { G.cash += p; L.push([`Duel: ${first(d.me)} beats ${first(d.him)}`, `+$${p}k`]); if (s.drv[d.me]) { s.drv[d.me].followers += 6; s.drv[d.me].mood = Math.min(100, s.drv[d.me].mood + 5); } } else { L.push([`Duel: ${first(d.him)} beats ${first(d.me)}`, '$0']); if (s.drv[d.me]) s.drv[d.me].mood = Math.max(0, s.drv[d.me].mood - 4); }
      s.lastDuel = { me: d.me, him: d.him, won: !!won, run: s.lastDuel && s.lastDuel.me === d.me && s.lastDuel.him === d.him ? (s.lastDuel.run || 1) + 1 : 1 }; const T = s.tally = s.tally || {}, k = Story.pk(d.me, d.him); T[k] = T[k] || { me: d.me, w: 0, l: 0 }; T[k][won ? 'w' : 'l']++;
    }
    // Bad blood fades when nobody feeds it.
    { const hot = new Set(touches.map(t => Story.pk(People.T(G).seat[t.by] || idAt(G, t.by), People.T(G).seat[t.on] || idAt(G, t.on)))); hot.add(Story.pk(d.me, d.him)); for (const k in s.riv) if (s.riv[k] > 0 && !hot.has(k) && Math.random() < .5) s.riv[k]--; }
    const mineHit = touches.some(t => Object.keys(People.T(G).seat).includes(t.by)); if (mineHit && bv(G) > 0) { brand(G, -1); L.push([`${CLEAN} saw the contact`, 'Brand -1']); }
    const v = bv(G); if (v) { G.cash += worth(v); L.push([v < 0 ? `${DRAMA} pays for the drama` : `${CLEAN} pays for clean racing`, `+$${worth(v)}k`]); if (v <= -3) { G.heat = Math.min(100, G.heat + 2); } }
    return { lines: L, won, d, mineHit };
  }
  /* ---------- The report, and one question from Nia ---------- */
  function press(G, r, res, touches) {
    const { won, d, mineHit } = res, me = first(d.me), him = first(d.him), hit = touches.find(t => (t.by === codeOf(G, d.him) && t.on === People.seatOf(G, d.me)) || (t.on === codeOf(G, d.him) && t.by === People.seatOf(G, d.me))), pm = r.posBy[People.seatOf(G, d.me)], out = r.cars.find(c => c.code === People.seatOf(G, d.me)).out;
    const head = hit ? `${me} and ${him} touch, and nobody is sorry` : out ? `${me} out. ${him} waves` : won ? pm <= 3 ? `${me} beats ${him}, and makes it look planned` : `${me} wins the only race that mattered to her`.replace('to her', `to ${{ she: 'her', he: 'him', they: 'them' }[D[d.me].p]}`) : `${him} answers ${me} the short way`;
    const body = `${hit ? 'The two cars met in the middle of a corner built for one.' : won ? `P${pm} for ${me}, with ${him} behind. The grandstand had picked a side by lap three.` : out ? `${me} watched the end from the wall. ${him} finished.` : `P${pm} for ${me}. ${him} was ahead when it counted.`} ${bv(G) < -1 ? 'Marlowe Racing is the team people tune in to argue about.' : bv(G) > 1 ? 'Marlowe Racing is becoming the team you would lend your car to.' : 'What Marlowe Racing wants to be, nobody can say yet.'}`;
    const talk_ = Gossip.rattled(G).find(x => x.id === d.him) || Gossip.rattled(G)[0], b0 = Gossip.beats(G, d.me, d.him)[1]; const extra = talk_ ? ` Nobody would discuss the story going round about ${first(talk_.id)}.` : b0 ? ` This one goes back: ${b0.t}` : ''; const q = hit ? `You saw the contact. Whose fault was it?` : won ? `${me} beat ${him}. Is this personal now?` : `${him} beat ${me} today. What went wrong?`;
    const a = [
      ['up', hit ? '"Two people, one corner. I\'d take half of that."' : won ? `"${him} is good. That's why it felt good."` : `"${him} was better today. Write that down."`, 'Feud cools. Brand: clean.'],
      ['on', hit ? `"Ask ${him}. ${{ she: 'She', he: 'He', they: 'They' }[(D[d.him] || {}).p] || 'He'} was the one not looking."` : won ? `"It was always personal."` : `"Ask me again next week. Ask ${him} too."`, 'Feud grows. Brand: drama.'],
      ['me', won ? `"Ask ${me}. I just stood there."` : `"That one's on me. My call, not ${me}'s."`, `${me} trusts you more. No sponsor cares.`]
    ]; return { head, body: body + extra, q, a };
  }
  function say(G, k, d) {
    const s = G.st, out = []; if (k === 'up') out.push(`Feud with ${first(d.him)}: ${setFeud(G, d.me, d.him, -1)} of 5`, brand(G, 1)); if (k === 'on') { out.push(`Feud with ${first(d.him)}: ${setFeud(G, d.me, d.him, 1)} of 5`, brand(G, -1)); if (s.drv[d.me]) s.drv[d.me].loyalty = Math.min(100, s.drv[d.me].loyalty + 3); }
    if (k === 'me') { const c = People.seatOf(G, d.me); if (c) G.trustD[People.slotOf(c)] = Math.min(100, G.trustD[People.slotOf(c)] + 6); if (s.drv[d.me]) s.drv[d.me].mood = Math.min(100, s.drv[d.me].mood + 4); out.push(`${first(d.me)}'s trust +6`); } return out;
  }
  // What the race taught you: plans that were tried, and people you spent time near.
  function learn(G, r, near) {
    const out = []; for (const p of r.plans || []) {
      const id = idAt(G, p.on), f = file(G, id), k = p.when === 'up' ? 'crack' : 'style', ok = p.won || p.st === 2 || (p.when === 'back' && p.n && p.hit), used = p.won || p.st >= 2 || (p.when === 'back' && p.n), val = (p.when === 'up' ? Sim.PLANS : Sim.GUARDS)[p.do], fits = truth(id)[p.when === 'up' ? 0 : 1] === val, luck = !!used && !!ok !== fits;
      if (used && fits) { f[k].g = val; f[k].n = 3; } else if (used) { if (!f[k].no.includes(val)) f[k].no.push(val); if (f[k].g === val) { f[k].g = ''; f[k].n = 0; } } out.push({ p, id, used: !!used, ok: !!ok, luck });
    }
    for (const c in near) if (near[c] > 22) { const id = idAt(G, c), f = file(G, id); if (f.style.n < 3) { const t = truth(id)[1]; if (f.style.g === t) f.style.n = 3; else { f.style.g = t; f.style.n = 2; } } } return out;
  }
  /* What they say to each other out there. */
  const CHAT = {
    loud: { by: n => [`Move over, ${n}. Grown-ups are racing.`, `Bye, ${n}.`], lost: n => [`Fine. FINE. Come here, ${n}.`], held: n => [`Not today, ${n}. Not here.`], hit: () => ['You want some? There is more.'], near: n => [`I can see you, ${n}. I can smell the brakes.`], err: () => ['That was the road. The road did that.'] },
    show: { by: n => [`Smile, ${n}. That was the front page.`], lost: n => [`Very nice, ${n}. Do it when they're filming.`], held: n => [`Lovely try, ${n}. Take a bow.`], hit: () => ['Careful! This paint is new.'], near: n => [`Closer, ${n}. My good side is the back.`], err: () => ['Cut that bit out.'] },
    cold: { by: n => [`You braked four metres early, ${n}.`], lost: n => [`Noted, ${n}.`], held: n => [`No, ${n}.`], hit: () => ['Unnecessary.'], near: n => [`Point four behind. You will not hold that, ${n}.`], err: () => ['One mistake. You will not get another.'] },
    kind: { by: n => [`Sorry, ${n}. Well. Not that sorry.`], lost: n => [`Good move, ${n}. I hated it.`], held: n => [`I'm staying here if it's all the same, ${n}.`], hit: () => ['Are you all right? ...Good. What was THAT?'], near: n => [`You're very close, ${n}. It's making me chatty.`], err: () => ['Oh dear. Oh no.'] },
    kid: { by: n => [`I PASSED ${n.toUpperCase()}!`], lost: n => [`Can I have that back, ${n}?`], held: n => [`Nope! Nope nope nope, ${n}!`], hit: () => ['We hit! Did we hit? We hit!'], near: n => [`Please don't pass me, ${n}. I'm on television.`], err: () => ['I meant to do that. I did NOT mean to do that.'] }
  };
  const chat = (id, k, n) => pick(CHAT[VOICE[id] || 'loud'][k](n));
  const rel = G => { const s = G.st, b = bond(G); return b > 0 ? 'Your two drivers are friends. Helping each other costs less and works better, and they will not attack each other.' : b < 0 ? 'Your two drivers do not get on. They race each other hard, will not help, and hate giving way.' : 'Your two drivers are polite. Nothing more.'; };
  return { cars, parts, upgrade, HABIT, BUYS, TRUE, CRACK, STYLE, DO, GUARD, SIGS, SURE, REPLY, FEE, MAX, DRAMA, CLEAN, idAt, codeOf, grid, nm, first, feud, file, scout, trips, plans, forRace, mySig, bond, rel, setFeud, duel, purse, answer, brand, bv, label, worth, settle, press, say, learn, chat };
})();

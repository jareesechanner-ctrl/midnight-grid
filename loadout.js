/* Race plans: two moves and one special for each driver, one race-day part for each car, what you have heard, and what the rivals have picked. */
const Loadout = (() => {
  const wk = s => s.week + s.season * 100, T = G => People.T(G), D = People.D, first = id => Rivals.first(id), pick = a => a[Math.floor(Math.random() * a.length)];
  /* need: the moment it works in. */
  const MV = {
    bluff: { n: 'Bluff', g: 'craft', need: 'Get closer', when: 'Close behind a car', txt: 'Fake to the inside. Hotheads fall for it, careful drivers rarely do.', cost: 'Wrong: 0.2s' },
    tow: { n: 'Slingshot', g: 'craft', need: 'On a straight', when: 'On a straight, close behind', txt: 'Sit in their air, then pull out late.', cost: 'A quarter of the battery' },
    lean: { n: 'Lean on them', g: 'craft', need: 'In a bend', when: 'In a bend, right behind', txt: 'Push them wide. Bumpers on their car ruin it.', cost: 'Wrong: a third of a second, sometimes a real crash. Stewards may look' },
    slide: { n: 'Slide it in', g: 'hands', need: 'Wait', when: 'Any bend', txt: 'Throw it into the next bend.', cost: '4% of the tyres. Rough hands spin it' },
    brake: { n: 'Brake late', g: 'hands', need: 'Get closer', when: 'Before a hairpin or cobbles', txt: 'Go down the inside. Works on people who brake early.', cost: 'Wrong: a third of a second and the tyres' },
    cutback: { n: 'Switch back', g: 'head', need: 'Needs a chaser', when: 'Someone right behind', txt: 'If they pass in the next lap, you go straight back past.', cost: 'A little time, even if they never try' },
    door: { n: 'Close the door', g: 'head', need: 'Needs a chaser', when: 'Someone right behind', txt: 'Very hard to pass for about half a lap.', cost: '2% of the tyres' },
    outside: { n: 'Round the outside', g: 'hands', need: 'In a fast bend', when: 'In a fast bend, close behind', txt: 'The long way round, on better grip. Best when your tyres are newer than theirs.', cost: 'Wrong: you run wide' },
    park: { n: 'Block pass', g: 'craft', need: 'In a slow corner', when: 'In a slow corner, close behind', txt: 'Dive inside, then park on their line so they cannot come back.', cost: 'Wrong: you lock up. Mirrors on their car spoil it' },
    draft: { n: 'Steal their air', g: 'craft', need: 'On a straight', when: 'On a straight, beside a rival', txt: 'Run right by their back wheel. It slows them and pulls you along. Works in front or behind.', cost: '1% of the tyres' },
    diamond: { n: 'Wide in, fast out', g: 'hands', need: 'In a bend', when: 'Any bend', txt: 'Go in wide, cut across, and come out faster than everyone.', cost: 'A tenth on the way in' },
    wet: { n: 'Wet line', g: 'head', need: 'When it rains', when: 'Only in the rain', txt: 'Leave the shiny line and find grip where nobody drives.', cost: 'Wrong: you slide' },
    train: { n: 'Push together', g: 'head', need: 'Find team-mate', when: 'On a straight, team-mate close', txt: 'Your two cars run nose to tail, and both go faster.', cost: 'Both engines run hotter' },
    help: { n: 'Help', g: 'head', need: 'Find team-mate', when: 'Team-mate close', txt: 'Give your own time to your team-mate.', cost: 'Your time' }
  };
  const GROUP = { craft: 'Racing others', hands: 'Car control', head: 'Nerve' };
  const ORDER = { bold: { craft: ['lean', 'tow', 'park', 'draft', 'bluff'], hands: ['slide', 'brake', 'outside', 'diamond'], head: ['cutback', 'door', 'train', 'wet', 'help'] }, calm: { craft: ['draft', 'bluff', 'tow', 'park', 'lean'], hands: ['diamond', 'outside', 'brake', 'slide'], head: ['door', 'train', 'help', 'wet', 'cutback'] } };
  // Two moves that set each other up. The second one gets better odds if it comes within a lap of the first.
  const COMBO = { 'bluff+brake': ['Sell it, send it', 'Fake them out, then go down the inside.'], 'bluff+park': ['Fool them, then park', 'Fake one side, then take the corner and keep it.'], 'diamond+tow': ['Fly out', 'Fast out of the bend, straight into their air.'], 'draft+outside': ['Thief', 'Take their air, then take the long way round.'], 'lean+tow': ['Shove and go', 'Push them wide, then pull out and leave.'], 'door+cutback': ['Come in, get out', 'Block until they force it, then go back past.'], 'train+tow': ['Two against one', 'Your team-mate pushes you up, then you pull out.'], 'slide+draft': ['Sideways thief', 'Slide up beside them, then steal their air.'] };
  const comboOf = (a, b) => COMBO[`${a}+${b}`] ? `${a}+${b}` : COMBO[`${b}+${a}`] ? `${b}+${a}` : '', goes = k => Object.keys(COMBO).filter(x => x.split('+').includes(k)).map(x => x.split('+').find(y => y !== k));
  // How much of this week's lap a move can be used on.
  const WHERE = { tow: ['speed'], draft: ['speed'], train: ['speed'], lean: ['tight', 'sweep', 'cobble', 'canal'], brake: ['tight', 'cobble'], park: ['tight', 'cobble'], outside: ['sweep', 'canal'] }, suits = k => WHERE[k] ? Math.round(WHERE[k].reduce((n, t) => n + (share()[t] || 0), 0) * 100) : -1;
  // Specials anyone can earn. The first needs nothing.
  const SP = {
    tank: { name: 'Empty the tank', kind: 'flow', secs: 45, eng: -12, wear: 6, txt: 'A lap and a half, flat out.', cost: '12% of the engine, 6% of the tyres', say: 'Everything. Now.' },
    ambush: { g: 'craft', name: 'Ambush', kind: 'strike', way: 'switch', p: .68, bat: -25, txt: 'One big move on the car ahead.', cost: 'A quarter of the battery', say: 'Now. Going now.' },
    wind: { g: 'hands', name: 'Second wind', kind: 'heal', wear: -15, slow: .8, txt: 'Nurses 15% of the tyres back.', cost: 'Most of a second', say: 'Bringing them back.' },
    ice: { g: 'head', name: 'Ice cold', kind: 'shield', secs: 50, wear: 6, txt: 'Hard to pass for more than a lap.', cost: '6% of the tyres', say: 'Nobody is coming through.' }
  };
  const PT = {
    bump: { n: 'Reinforced bumpers', c: 3, txt: 'A hit costs less than half as much and never breaks the wing.', cost: 'Heavy in bends' },
    mirr: { n: 'Wide mirrors', c: 2, txt: 'Fakes and late dives on you mostly fail.', cost: 'Drags on straights' },
    duct: { n: 'Brake cooling', c: 3, txt: 'Brakes last, and Brake late works more often.', cost: 'Drags on straights' },
    flap: { n: 'Thin rear wing', c: 3, txt: 'Quicker on straights.', cost: 'Slower in bends' },
    spring: { n: 'Cobble springs', c: 3, txt: 'Much quicker on cobbles.', cost: 'Slower on straights' },
    rain: { n: 'Rain channels', c: 2, txt: 'Half a second a lap quicker in the rain, on any tyre.', cost: 'A little slower in the dry' }
  };
  /* ---------- What a driver can do, and how fast they learn ---------- */
  const power = id => { const k = D[id].sk; return { craft: (k.craft + k.aggro) / 2, hands: (k.corner + k.brake + k.smooth) / 3, head: (k.focus + k.aware) / 2 }; };
  const rank = id => { const p = power(id); return Object.keys(p).sort((a, b) => p[b] - p[a]); };
  const took = (G, id) => { const t = T(G); t.tr = t.tr || {}; return t.tr[id] = t.tr[id] || { craft: 0, hands: 0, head: 0 }; };
  const each = (id, g) => Math.max(1, [1, 2, 3][rank(id).indexOf(g)] - (D[id].quick ? 1 : 0)), start = (id, g) => [3, 2, 1][rank(id).indexOf(g)];
  function line(G, id, g) { const L = ORDER[D[id].arch === 'bold' ? 'bold' : 'calm'][g], sp = Object.keys(SP).find(k => SP[k].g === g), all = [...L, sp], n = took(G, id)[g], e = each(id, g), at = start(id, g) + Math.floor(n / e); return { all, at: Math.min(all.length, at), next: all[at] || '', left: e - n % e }; }
  const known = (G, id) => Object.keys(GROUP).flatMap(g => { const q = line(G, id, g); return q.all.slice(0, q.at).filter(k => MV[k]); });
  const specials = (G, id) => { const m = Rivals.mySig(G, id), L = []; if (m) L.push({ k: 'sig', sig: m.sig, ok: m.ok, why: m.why }); L.push({ k: 'tank', sig: SP.tank, ok: true, why: '' }); for (const g in GROUP) { const q = line(G, id, g), k = q.all.at(-1); if (q.at >= q.all.length) L.push({ k, sig: SP[k], ok: true, why: '' }); } return L; };
  const focus = (G, id) => T(G).focus[id] || rank(id).find(g => line(G, id, g).next) || 'head';
  /* After every race, everyone who drives for you gets one week of the training you picked. */
  function train(G) {
    const t = T(G), out = [], seats = Object.values(t.seat), teach = id => seats.some(x => x !== id && D[x].mentor);
    for (const id of new Set([...seats, ...t.young])) {
      const g = focus(G, id), was = line(G, id, g); if (!was.next) continue; took(G, id)[g] += teach(id) && D[id].young ? 2 : 1; const now = line(G, id, g);
      if (!D[id].young) { const w = t.grew[id] = t.grew[id] || { sk: {}, pace: 0 }; for (const k of { craft: ['craft'], hands: ['corner', 'brake'], head: ['focus', 'aware'] }[g]) w.sk[k] = Math.min(.1, (w.sk[k] || 0) + .012); }
      if (now.at > was.at) { const k = was.next; out.push(`${first(id)} has learned ${MV[k] ? MV[k].n : `a special, ${SP[k].name}`}.`); }
    }
    return out;
  }
  /* ---------- Your pick, kept until you change it ---------- */
  function mine(G, id) {
    const B = G.st.load = G.st.load || {}, L = B[id] = B[id] || { mv: [], sp: '' }, K = known(G, id), S_ = specials(G, id); L.mv = L.mv.filter((k, i, a) => K.includes(k) && a.indexOf(k) === i).slice(0, 2);
    if (!L.mv.length) { const x = Object.keys(COMBO).find(x => x.split('+').every(k => K.includes(k))); if (x) L.mv = x.split('+'); } for (const k of K) if (L.mv.length < 2) { if (!L.mv.includes(k)) L.mv.push(k); } if (!S_.some(x => x.k === L.sp && x.ok)) L.sp = S_.find(x => x.ok).k; return L;
  }
  const spec = (G, id) => specials(G, id).find(x => x.k === mine(G, id).sp);
  /* ---------- What the rivals plan, and what people say about it ---------- */
  const HAB = { rae: ['lean', 'park'], marcus: ['park', 'brake'], rico: ['outside', 'bluff'], jade: ['cutback', 'diamond'], mika: ['door', 'draft'], eli: ['door', 'diamond'], sol: ['tow', 'draft'], tasha: ['lean', 'tow'], leon: ['door', 'diamond'], dez: ['brake', 'park'], amara: ['lean', 'brake'], mateo: ['outside', 'bluff'], rafi: ['tow', 'draft'] };
  const hab = id => HAB[id] || { lunge: ['brake', 'lean'], tow: ['tow', 'bluff'], patient: ['door', 'cutback'] }[(Rivals.TRUE[id] || ['', 'patient'])[1]];
  const SAYS = { lean: '{n} means to hit people. Not by accident.', brake: '{n} will brake late and dive at every hairpin.', tow: '{n} plans to sit behind and pass on the straights.', bluff: '{n} has been practising fakes all week.', door: '{n} plans to block all day.', cutback: '{n} wants you to pass first, then go back past.', park: '{n} will dive inside and then sit on your line.', outside: '{n} fancies going round the outside in the fast bends.', draft: '{n} plans to run beside people and steal their air.', diamond: '{n} is working on corner exits. Watch the straights.' };
  const ANSWER = { lean: 'bump', brake: 'mirr', bluff: 'mirr', park: 'mirr' }, WHAT = { lean: 'hit people', brake: 'dive late', tow: 'pass on the straights', bluff: 'fake moves', door: 'block', cutback: 'switch back', park: 'dive in and block', outside: 'go round the outside', draft: 'steal air on the straights', diamond: 'come out of bends faster' };
  const VOICE = { nia: 'Nia, the reporter', tea: 'The tea lady', mech: 'A rival mechanic' };
  const share = () => { let last = 0; const o = {}, L = Sim.SECTIONS, a = L[L.length - 1].end - 1; last = a; for (const q of L) { o[q.type] = (o[q.type] || 0) + q.end - last; last = q.end; } return o; };
  function week(G) {
    const s = G.st, now = s.rp; s.ears = s.ears || Object.fromEntries(Object.keys(VOICE).sort(() => Math.random() - .5).map((k, i) => [k, { p: [.9, .65, .4][i], n: 0, ok: 0 }])); if (now && now.w === wk(s)) return now;
    const sh = share(), fit = (sh.speed || 0) > .34 ? 'tow' : (sh.tight || 0) + (sh.cobble || 0) > .36 ? 'brake' : '', P = s.rp = { w: wk(s), plan: {}, alt: {}, part: {}, roll: {}, why: {}, talk: [], told: '', kit: { REI: '', BRO: '' } }, U = s.used || {}, top = Object.entries(U).sort((a, b) => b[1] - a[1])[0];
    const flat = Object.keys(PT).filter(k => ['flap', 'spring', 'duct'].includes(k)).sort((a, b) => Sim.kitLap(b) - Sim.kitLap(a));
    for (const [, id] of Rivals.grid(G)) {
      const [a, b] = hab(id), pool = [a, a, a, b, ...(fit ? [fit] : []), pick(Object.keys(SAYS))]; const m = P.plan[id] = pick(pool); P.alt[id] = [a, b, 'tow', 'door'].find(k => k !== m && !['lean', 'brake', 'bluff', 'park'].includes(k)) || 'tow'; P.roll[id] = Math.random();
      // They read you too: whatever you used most last race is what they get ready for.
      const seen = top && top[1] >= 2 && Math.random() < .5 ? { lean: 'bump', bluff: 'mirr', brake: 'mirr', park: 'mirr' }[top[0]] : ''; P.part[id] = seen || (Math.random() < .6 ? Sim.kitLap(flat[0]) > .01 ? flat[0] : pick(['', 'duct', 'rain']) : ''); if (seen) P.why[id] = top[0];
    }
    const ids = Rivals.grid(G).map(x => x[1]), him = Rivals.duel(G).him, rest = ids.filter(x => x !== him).sort((a, b) => (P.plan[b] === 'lean' ? 1 : 0) - (P.plan[a] === 'lean' ? 1 : 0) + Math.random() - .5).slice(0, 2), who = [him, ...rest].filter(x => P.plan[x]), src = Object.keys(VOICE).sort(() => Math.random() - .5);
    who.forEach((id, i) => { const v = src[i], real = Math.random() < s.ears[v].p; P.talk.push({ id, v, say: real ? P.plan[id] : pick(Object.keys(SAYS).filter(k => k !== P.plan[id])) }); }); return P;
  }
  const record = (G, v) => { const e = G.st.ears[v]; return e.n ? `Right ${e.ok} of ${e.n} so far` : 'No record yet'; };
  // Planting your own story: say you have fitted something. Works less each time you are caught lying.
  const belief = G => Math.max(.15, .8 - .25 * (G.st.lies || 0));
  const moved = (G, id) => { const P = week(G), m = P.plan[id]; return !!P.told && ANSWER[m] === P.told && P.roll[id] < belief(G); };
  const now = (G, id) => moved(G, id) ? week(G).alt[id] : week(G).plan[id];
  function forRace(G) {
    const P = week(G), loads = {}, sigs = {}, seat = T(G).seat; for (const [c, id] of Rivals.grid(G)) { const m = now(G, id), b = hab(id).find(k => k !== m); loads[c] = { mv: [m, b], part: P.part[id], main: m }; }
    for (const c in seat) { const L = mine(G, seat[c]); loads[c] = { mv: [...L.mv], part: P.kit[c] || '' }; sigs[c] = spec(G, seat[c]).sig; } return { loads, sigs };
  }
  const bill = G => Object.values(week(G).kit).reduce((n, k) => n + (k ? PT[k].c : 0), 0);
  /* ---------- After the race ---------- */
  function settle(G, r) {
    const P = week(G), s = G.st, t = T(G), cost = bill(G), rows = [], U = {}; G.cash -= cost;
    for (const code of ['REI', 'BRO']) {
      const id = t.seat[code], k = P.kit[code], c = r.cars.find(x => x.code === code), L = (r.tl || {})[code] || {}, n = first(id), laps = Math.max(1, Math.round(Math.min(c.s, Sim.LAPS))), net = k ? -Sim.kitLap(k) * laps : 0; let a = '', ok = 0;
      const hits = c.hits || 0, sec = x => `${Math.abs(x).toFixed(1)}s`;
      if (k === 'bump') { ok = c.sv > net ? 1 : -1; a = hits ? `Hit ${hits === 1 ? 'once' : `${hits} times`}. Bumpers saved ${sec(c.sv)} and cost ${sec(net)}.` : `Nobody hit ${n}. The bumpers cost ${sec(net)} for nothing.`; }
      else if (k === 'mirr') { const m = c.mir || 0; ok = m ? 1 : -1; a = m ? `The mirrors spoiled ${m} ${m === 1 ? 'move' : 'moves'} on ${n}, for ${sec(net)}.` : `Nobody faked or dived at ${n}. The mirrors cost ${sec(net)} for nothing.`; }
      else if (k === 'rain') { ok = c.wetS > net ? 1 : -1; a = c.wetS ? `It rained. The channels gained ${sec(c.wetS)} and cost ${sec(net)} in the dry.` : `It stayed dry. The channels cost ${sec(net)}.`; }
      else if (k === 'duct') { const b = L.brake || [0, 0]; ok = b[1] ? 1 : net > .3 ? -1 : 0; a = b[0] ? `Brake late worked ${b[1]} of ${b[0]} with the cooling on. It cost ${sec(net)}.` : `The brake cooling cost ${sec(net)}, and ${n} never braked late.`; }
      else if (k) { ok = net < 0 ? 1 : -1; a = `${PT[k].n}: about ${sec(net)} ${net < 0 ? 'gained' : 'lost'} over the race on this track.`; }
      else { a = hits ? `No race-day part. ${n} was hit ${hits === 1 ? 'once' : `${hits} times`}, and bumpers would have helped.` : 'No race-day part, and nothing punished you for it.'; ok = hits > 1 ? -1 : 0; }
      const mv = Object.entries(L).filter(([k]) => MV[k]).map(([k, x]) => { U[k] = (U[k] || 0) + x[0]; return `${MV[k].n} ${k === 'help' ? `used ${x[0]}` : `worked ${x[1]} of ${x[0]}`}`; });
      rows.push({ n, ok, a, m: mv.length ? `${mv.join(', ')}.` : `${n} never used either move.` });
    }
    const talk = P.talk.map(x => { const e = s.ears[x.v], right = x.say === P.plan[x.id]; e.n++; if (right) e.ok++; return { ...x, right, plan: P.plan[x.id], moved: moved(G, x.id), rec: record(G, x.v) }; });
    const turned = Object.keys(P.plan).filter(id => moved(G, id)), lie = P.told && !Object.values(P.kit).includes(P.told); let told = '';
    if (P.told) told = `You said you had ${PT[P.told].n.toLowerCase()}. ${turned.length ? `${turned.map(first).join(', ').replace(/, ([^,]*)$/, ' and $1')} believed it and changed plan.` : 'Nobody changed plan because of it.'}${lie ? ' It was a lie, and they looked at your cars. They will believe you less next time.' : ''}`;
    s.lies = lie ? (s.lies || 0) + 1 : Math.max(0, (s.lies || 0) - .5); s.used = U; const ready = Object.entries(P.why).map(([id, k]) => `${first(id)} fitted ${PT[P.part[id]].n.toLowerCase()}, because your cars kept using ${MV[k].n} last race.`).slice(0, 2);
    return { cost, rows, talk, told, ready, learn: train(G) };
  }
  return { MV, COMBO, comboOf, goes, suits, GROUP, SP, PT, SAYS, WHAT, VOICE, ANSWER, rank, line, known, specials, focus, mine, spec, week, record, belief, forRace, bill, settle, each };
})();

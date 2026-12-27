// Midnight Grid: all game rules, no drawing. Runs in the browser (window.Sim) and in Node (tests).
(function (root) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Random state lives on the object, so a race can be cloned and replayed.
  function rnd(o) {
    o.seed = (o.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(o.seed ^ (o.seed >>> 15), 1 | o.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const gauss = o => Math.sqrt(-2 * Math.log(rnd(o) + 1e-9)) * Math.cos(6.2832 * rnd(o));

  /* ---------- Drag race ---------- */
  const DRAG = {
    length: 402,
    tops: [19, 31, 43, 55, 67, 82],
    pull: [11, 8.2, 6.2, 4.8, 3.8, 3],
    launchLo: 0.58, launchHi: 0.78, shiftLo: 0.82, shiftHi: 0.995,
    nitroTime: 2.4,
    // Throttle control: past the first gear the tyres only take so much. Over the line they spin.
    grip: [0.5, 0.64, 0.8, 0.96, 1.06, 1.16], rise: 1.6, fall: 2.8
  };
  const dragCar = (power, o = {}) => ({ x: 0, v: 0, gear: 0, rpm: 0, t: 0, power, launched: false, q: 1, shiftT: 0, boostT: 0, nitroT: 0, nitro: 1, done: false, thr: 0, spin: false, gripK: o.grip || 1, shiftK: o.shift || 1, nitroK: o.nitro || 1, auto: !!o.auto });
  // How much throttle the tyres take in this gear. Nitro asks more of them.
  const gripOf = c => DRAG.grip[c.gear] * c.gripK * (c.nitroT > 0 ? 0.9 : 1);
  // Better tyres widen the good part of the rev band at the start. A turbo narrows it.
  const launchBand = c => { const w = (c.gripK - 1) * 0.35; return [DRAG.launchLo - w, DRAG.launchHi + w]; };
  function launch(c, revs) {
    const [lo, hi] = launchBand(c); c.launched = true; c.t = 0;
    c.q = revs < lo ? 0.6 : revs > hi ? 0.66 : 1.06;
    return c.q > 1 ? 'Perfect launch' : revs < lo ? 'Bogged down' : 'Wheelspin';
  }
  function shift(c) {
    if (!c.launched || c.done || c.shiftT > 0 || c.gear >= 5) return null;
    const r = c.rpm;
    c.gear++; c.shiftT = 0.16 * c.shiftK;
    if (r >= DRAG.shiftLo && r <= DRAG.shiftHi) { c.boostT = 0.6; return 'Perfect shift'; }
    return r < DRAG.shiftLo ? 'Early shift' : 'Late shift';
  }
  function nitro(c) {
    if (!c.launched || c.done || !c.nitro) return null;
    c.nitro = 0; c.nitroT = DRAG.nitroTime * (0.85 + 0.15 * c.nitroK); c.nitroGood = c.gear >= 2;
    return c.nitroGood ? 'Nitro' : 'Nitro too low: spinning';
  }
  function stepDrag(c, dt, gas = true) {
    if (!c.launched || c.done) return;
    c.t += dt;
    c.thr = clamp(c.thr + (gas ? DRAG.rise : -DRAG.fall) * dt, 0, 1);
    const lim = gripOf(c); c.spin = c.thr > lim + 0.02;
    c.rpm = c.v / DRAG.tops[c.gear];
    let a = 0;
    if (c.shiftT > 0) c.shiftT -= dt;
    else if (c.rpm < 1) a = DRAG.pull[c.gear] * c.power * (0.6 + 0.4 * clamp(c.rpm / 0.8, 0, 1));
    if (c.t < 1.2) a *= c.q;
    // The player's gas is automatic. Rivals still work theirs, which is part of how good they are.
    if (c.auto) { c.spin = false; if (c.gear < 2) a *= 1 + (c.gripK - 1) * 0.5; }
    else a *= c.spin ? 0.64 : 0.3 + 0.7 * Math.min(1, c.thr / Math.min(1, lim));
    if (c.boostT > 0) { a *= 1.12; c.boostT -= dt; }
    if (c.nitroT > 0) { a *= c.nitroGood ? 1.4 + 0.1 * c.nitroK : 1.08; c.nitroT -= dt; }
    c.v += a * dt; c.x += c.v * dt;
    c.rpm = c.v / DRAG.tops[c.gear];
    if (c.x >= DRAG.length) c.done = true;
  }
  const JUNO_POWER = 1.0, MY_POWER = 1.0;
  // A bot's plan: reaction time, launch revs and the revs it will shift at.
  const dragPlan = (o, skill) => ({
    react: clamp(0.3 - skill * 0.08 + gauss(o) * 0.06, 0.1, 0.9),
    revs: 0.68 + gauss(o) * (0.16 - skill * 0.1),
    at: [0, 1, 2, 3, 4].map(() => clamp(0.92 + gauss(o) * (0.12 - skill * 0.08), 0.6, 1)),
    nitroGear: 2,
    feather: clamp(0.97 - (1 - skill) * 0.14 + gauss(o) * 0.05, 0.7, 1.04)
  });
  // Returns whether the bot is on the gas.
  function driveBot(c, plan, sinceGreen) {
    if (!c.launched) { if (sinceGreen >= plan.react) launch(c, plan.revs); return true; }
    if (c.gear < 5 && c.rpm >= Math.min(plan.at[c.gear], 0.995)) shift(c);
    if (c.nitro && c.gear >= plan.nitroGear && c.shiftT <= 0) nitro(c);
    return c.thr < Math.min(1, gripOf(c)) * (plan.feather || 1);
  }
  function botTime(o, power, skill, gear) {
    const c = dragCar(power, gear), p = dragPlan(o, skill);
    let t = 0;
    while (!c.done && t < 40) { t += 1 / 60; const g = driveBot(c, p, t); stepDrag(c, 1 / 60, g); }
    return t;
  }
  const JUNO_SKILL = 0.55;
  // Chance that a total time (reaction included) beats Juno.
  function oddsAgainstJuno(time, power = JUNO_POWER, skill = JUNO_SKILL) {
    const o = { seed: 77 }; let w = 0;
    for (let i = 0; i < 300; i++) if (botTime(o, power, skill) > time + gauss(o) * 0.25) w++;
    return w / 300;
  }

  /* ---------- Circuit race ---------- */
  // Feel for a wet road, -1 to 1, by car. Set when the drivers are.
  const WET = {};
  // Set per circuit. Every timing below is written against the length, never against ten laps.
  let LAPS = 10; const setLaps = n => { LAPS = n; }, LF = () => LAPS / 10; const BASE = 30, PIT = 6, PIT_SC = 5;
  // The lap in sections. end is the share of lap time gone, dist the share of the road. The last one wraps back to the first.
  const SECTIONS = [
    { name: 'Harbor Straight', type: 'speed', end: 0.0876, dist: 0.1170 },
    { name: 'Dock Hairpins', type: 'tight', end: 0.3624, dist: 0.3429 },
    { name: 'Tower Bends', type: 'sweep', end: 0.4731, dist: 0.4566 },
    { name: 'Neon Mile', type: 'speed', end: 0.6007, dist: 0.6271 },
    { name: 'Old Town', type: 'cobble', end: 0.8069, dist: 0.7859 },
    { name: 'The Canal', type: 'canal', end: 0.9494, dist: 0.9324 }
  ];
  // room: how easy a pass is. wear: tyre wear. rain: how much worse dry tyres are here in the wet. trait: what a car needs.
  const SECT = {
    speed: { room: 2, pass: 0.12, wear: 0.6, rain: 0.6, trait: 'power' }, tight: { room: 0, pass: -0.1, wear: 1, rain: 1, trait: 'grip' },
    sweep: { room: 1, pass: 0, wear: 1.15, rain: 1, trait: 'grip' }, cobble: { room: 0, pass: -0.08, wear: 1.6, rain: 1, trait: '' }, canal: { room: 1, pass: 0, wear: 1, rain: 2.2, trait: 'grip' }
  };
  // Looked up on every step of every replay, so it is a table and not a search.
  const CUT = 2000, LOOK = new Array(CUT);
  function setSections(list) {
    SECTIONS.length = 0; for (const q of list) SECTIONS.push({ ...q, fx: SECT[q.type] });
    for (let i = 0; i < CUT; i++) LOOK[i] = SECTIONS.find(q => (i + 0.5) / CUT < q.end) || SECTIONS[0];
  }
  setSections(SECTIONS.map(q => ({ ...q })));
  const sectionAt = s => LOOK[Math.min(CUT - 1, Math.floor((s - Math.floor(s)) * CUT))];
  // Power counts on the straights, grip in the corners. Over a whole lap they roughly cancel out.
  const TRAIT = { LYL: [1, -0.5], VAN: [-1, 0.5], KIM: [0.6, -0.3], VOS: [-0.6, 0.3], HAL: [1, -0.5], DUM: [-1, 0.5], PRY: [0.4, -0.2], REI: [1, -0.45], BRO: [-0.9, 0.5] };
  const suits = (c, q) => { const t = q.fx.trait; return t === '' ? 0 : t === 'power' ? TRAIT[c.code][0] : TRAIT[c.code][1]; };
  const DRIVERS = {
    teo: { id: 'teo', name: 'Leon Brooks', code: 'BRO', pace: 0.52, wear: 0.88, trust: 62, own: 'hold',
      lean: { push: -5, attack: -20, hold: 20, save: 25, block: 15, pit: 20 } },
    juno: { id: 'juno', name: 'Tasha Reid', code: 'REI', pace: 0.7, wear: 1.18, trust: 42, own: 'push',
      lean: { push: 35, attack: 40, hold: -10, save: -20, block: 8, pit: -4 } }
  };
  const FIELD = [
    ['LYL', 'Marcus Lyle', 0.86, '#e9e4d4'], ['VAN', 'Rico Vance', 0.76, '#5fb0a6'], ['KIM', 'Jade Kim', 0.68, '#e8b9a0'],
    ['VOS', 'Mika Voss', 0.56, '#7e93c9'], ['HAL', 'Rae Hale', 0.46, '#b7c46a'], ['DUM', 'Eli Dumont', 0.36, '#c98bb0'], ['PRY', 'Sol Pryce', 0.26, '#8d8f8a']
  ];
  const COMP = { S: -0.4, M: 0, W: 0.2 }, WEAR = { S: 13, M: 9, W: 8 };
  const MODE = { push: -0.9, hold: 0, save: 0.45, attack: -0.5, block: 0.2 }, MWEAR = { push: 1.6, hold: 1, save: 0.45, attack: 1.7, block: 1.1 };

  /* Two team cars. One is in focus (me): r.driver, r.trust and the rest describe that seat. The other seat waits in r.seats. */
  const TEAM = ['REI', 'BRO'], SIM = { REI: 'juno', BRO: 'teo' };
  // Seats are fixed; people are not. cast() puts a person in one of your cars, castRival() in one of theirs.
  const LEAN = { bold: DRIVERS.juno.lean, calm: DRIVERS.teo.lean }, TAG = {}, EXES = new Set(), OWN = Object.fromEntries(FIELD.map(f => [f[0], [f[1], f[2]]]));
  const TRICK = { juno: { slide: 22, bluff: 5, help: -22, tow: 14, brake: 20, lean: 22, cutback: 8, door: -4, outside: 8, park: 18, draft: 10, diamond: 4, wet: 6, train: 2 }, teo: { slide: -18, bluff: 15, help: 18, tow: 10, brake: 4, lean: -22, cutback: 14, door: 18, outside: 4, park: -8, draft: 6, diamond: 16, wet: 8, train: 16 } }, FIX = { REI: -38, BRO: -14 }, HOOK = { REI: 0, BRO: 1 }, RECK = { REI: 55, BRO: 30 };
  function cast(code, p) {
    const id = SIM[code], bold = p.arch === 'bold'; DRIVERS[id] = { id, name: p.name, code, pace: p.pace, wear: p.wear, trust: p.trust, own: bold ? 'push' : 'hold', lean: LEAN[p.arch] };
    FIT[id] = bold ? FIT0.juno : FIT0.teo; LIKES[id] = bold ? { wing: 'low', ride: 'stiff' } : { wing: 'high', ride: 'soft' }; TRICK[id] = bold ? { slide: 22, bluff: 5, help: -22, tow: 14, brake: 20, lean: 22, cutback: 8, door: -4, outside: 8, park: 18, draft: 10, diamond: 4, wet: 6, train: 2 } : { slide: -18, bluff: 15, help: 18, tow: 10, brake: 4, lean: -22, cutback: 14, door: 18, outside: 4, park: -8, draft: 6, diamond: 16, wet: 8, train: 16 };
    SKILL[code] = { ...p.sk }; TRAIT[code] = p.fit; FIX[code] = p.fix; HOOK[code] = p.hook ? 1 : 0; RECK[code] = p.reck; TAG[code] = p.tag;
  }
  function castRival(code, p) { const f = FIELD.find(x => x[0] === code); if (!p) { [f[1], f[2]] = OWN[code]; SKILL[code] = { ...SKILL0[code] }; TRAIT[code] = TRAIT0[code]; delete TAG[code]; EXES.delete(code); return; } f[1] = p.name; f[2] = OWN[code][1] * 0.5 + p.pace * 0.5; SKILL[code] = { ...p.sk }; TRAIT[code] = p.fit; TAG[code] = p.tag; if (p.ex) EXES.add(code); else EXES.delete(code); }
  const TRAIT0 = { ...TRAIT };
  const SEAT = ['driver', 'trust', 'override', 'evals', 'lock', 'mood', 'moodEnd', 'moment', 'momentEnd', 'talkAt', 'talks', 'callAt', 'callN', 'stats', 'refused'];
  function focus(r, code) {
    if (!r.seats[code] || r.cur === code) return;
    const old = r.seats[r.cur], now = r.seats[code]; for (const k of SEAT) { old[k] = r[k]; r[k] = now[k]; }
    r.cur = code; for (const c of r.cars) c.me = c.code === code;
  }
  function as(r, code, fn) { const was = r.cur; focus(r, code); const v = fn(); focus(r, was); return v; }
  const seatOf = (r, c) => c.code === r.cur ? r : r.seats[c.code];
  const mateOf = (r, c) => c.mine ? r.cars.find(k => k.mine && k !== c) : null;

  /* Setup: free, chosen per race. Every setting gives something and costs something, in seconds on each kind of road. */
  const SETUP = {
    wing: { low: { fit: { speed: -0.45, tight: 0.2, sweep: 0.45, cobble: 0.1, canal: 0.2 } }, mid: {}, high: { fit: { speed: 0.45, tight: -0.2, sweep: -0.45, cobble: -0.05, canal: -0.25 } } },
    ride: { soft: { fit: { cobble: -0.4, sweep: 0.25, canal: -0.05 }, wear: 0.9 }, mid: {}, stiff: { fit: { sweep: -0.3, cobble: 0.45, speed: -0.06 }, wear: 1.1 } },
    ducts: { open: { fit: { speed: 0.16 }, temp: -7 }, mid: {}, closed: { fit: { speed: -0.14, tight: -0.05, sweep: -0.05, cobble: -0.05, canal: -0.05 }, temp: 7 } }
  };
  // What each driver likes under them. A car that suits them is worth time, and one that fights them costs more.
  const LIKES = { juno: { wing: 'low', ride: 'stiff' }, teo: { wing: 'high', ride: 'soft' } }, STOCK = { wing: 'mid', ride: 'mid', ducts: 'mid' };
  const comfort = (d, set) => Object.entries(LIKES[d]).reduce((t, [k, v]) => t + (set[k] === v ? -0.09 : set[k] === 'mid' ? 0 : 0.14), 0);
  /* Parts: bought once, kept. Per level. */
  const PART = {
    engine: { fit: { speed: -0.2, tight: -0.05, sweep: -0.05, cobble: -0.05, canal: -0.05 }, temp: 1.5 }, turbo: { fit: { speed: -0.32 }, temp: 3 }, tyres: { wear: 0.92 },
    gearbox: { fit: { tight: -0.2 } }, weight: { fit: { sweep: -0.12, tight: -0.1, cobble: -0.08 }, brk: 0.95 }, brakes: { fit: { tight: -0.08 }, brk: 0.82, pass: 0.03 }, cooling: { temp: -3 }, nitro: {}
  };
  function build(d, set, parts) {
    const o = { fit: { speed: 0, tight: 0, sweep: 0, cobble: 0, canal: 0 }, wear: DRIVERS[d].wear, temp: 0, brk: 1, pass: 0 };
    const add = p => { for (const k in p.fit || {}) o.fit[k] += p.fit[k]; o.wear *= p.wear || 1; o.temp += p.temp || 0; o.brk *= p.brk || 1; o.pass += p.pass || 0; };
    for (const k in SETUP) add(SETUP[k][(set || STOCK)[k]] || {});
    for (const k in PART) for (let n = 0; n < ((parts || {})[k] || 0); n++) add(PART[k]);
    o.comfort = comfort(d, set || STOCK); return o;
  }
  // Parts alone, on nobody's car in particular.
  function bolt(parts) {
    const o = { fit: { speed: 0, tight: 0, sweep: 0, cobble: 0, canal: 0 }, wear: 1, temp: 0, brk: 1, pass: 0 };
    for (const k in PART) for (let n = 0; n < ((parts || {})[k] || 0); n++) { const p = PART[k]; for (const q in p.fit || {}) o.fit[q] += p.fit[q]; o.wear *= p.wear || 1; o.temp += p.temp || 0; o.brk *= p.brk || 1; o.pass += p.pass || 0; } return o;
  }
  /* One-race parts, seconds on each kind of road. */
  const KIT = { bump: { fit: { sweep: 0.24, tight: 0.24 } }, mirr: { fit: { speed: 0.06 } }, duct: { fit: { speed: 0.08 }, brk: 0.75 }, flap: { fit: { speed: -0.3, sweep: 0.16, tight: 0.12, canal: 0.1 } }, spring: { fit: { cobble: -0.5, speed: 0.08, sweep: 0.05 } }, rain: { fit: { speed: 0.05, sweep: 0.05, tight: 0.05, cobble: 0.05, canal: 0.05 } } };
  const kitLap = k => { const f = (KIT[k] || {}).fit || {}; let last = SECTIONS[SECTIONS.length - 1].end - 1, t = 0; for (const q of SECTIONS) { t -= (q.end - last) * (f[q.type] || 0); last = q.end; } return t; };
  // Seconds a lap those parts are worth on the track that is loaded now.
  const partLap = parts => { const f = bolt(parts).fit; let last = SECTIONS[SECTIONS.length - 1].end - 1, t = 0; for (const q of SECTIONS) { t -= (q.end - last) * f[q.type]; last = q.end; } return t; };
  // One practice lap: time on each kind of road, tyre wear, and where the temperature settles.
  function practiceLap(d, set, parts) {
    const o = build(d, set, parts), code = DRIVERS[d].code, by = {}; let last = SECTIONS[SECTIONS.length - 1].end - 1, lap = 0, wear = 0;
    for (const q of SECTIONS) {
      const share = q.end - last; last = q.end;
      const t = share * (BASE * (1 - 0.03 * suits({ code }, q)) - DRIVERS[d].pace + o.fit[q.type] + o.comfort);
      lap += t; wear += share * WEAR.M * o.wear * q.fx.wear; const b = by[q.type] = by[q.type] || { t: 0, share: 0 }; b.t += t; b.share += share;
    }
    return { lap, wear, by, push: HEAT.push + o.temp, hold: HEAT.hold + o.temp, comfort: o.comfort };
  }
  // Rank every setup for this driver on this track: lap time, tyre time, and heat you can't use.
  function rankSetups(d, parts) {
    const all = [];
    for (const wing in SETUP.wing) for (const ride in SETUP.ride) for (const ducts in SETUP.ducts) {
      const set = { wing, ride, ducts }, p = practiceLap(d, set, parts);
      all.push({ set, cost: p.lap + 0.028 * p.wear + Math.max(0, p.push - 115) * 0.03 + Math.max(0, p.hold - 110) * 0.1 });
    }
    return all.sort((a, b) => a.cost - b.cost);
  }

  // One fixed shape for every car, so replays run at full speed.
  class Car { constructor(o) { this.code = o.code; this.line = o.line || 'mid'; this.al = o.al ?? -1; this.ia = o.ia || 0; this.atk = o.atk || 0; this.sig = o.sig || 0; this.guard = o.guard || 0; this.flow = o.flow || 0; this.fail = o.fail || 0; this.how = o.how || ''; this.pen = o.pen || 0; this.inv = o.inv || 0; this.invOn = o.invOn || ''; this.invBad = o.invBad || 0; this.so = o.so || 0; this.vs = o.vs || ''; this.mv = o.mv || 0; this.look = o.look || 0; this.lookP = o.lookP || 0; this.lookOn = o.lookOn || ''; this.arm = o.arm || 0; this.kit = o.kit || null; this.mq = o.mq || ''; this.mqT = o.mqT || 0; this.sq = o.sq || 0; this.sharp = o.sharp || 0; this.dia = o.dia || 0; this.dq = o.dq || 0; this.arX = o.arX || 0; this.cbx = o.cbx || ''; this.ck = o.ck || ''; this.cs = o.cs || 0; this.cmb = o.cmb || ''; this.mvOn = o.mvOn || ''; this.mvK = o.mvK || ''; this.mvS = o.mvS || 0; this.kp = o.kp || ''; this.arb = o.arb || 0; this.cb = o.cb || 0; this.swq = o.swq || null; this.swd = o.swd || 0; this.sv = o.sv || 0; this.hits = o.hits || 0; this.mir = o.mir || 0; this.wetS = o.wetS || 0; this.main = o.main || ''; this.help = o.help || 0; this.fool = o.fool || 0; this.calm = o.calm ?? 72; this.kq = o.kq ?? -1; this.kk = o.kk || null; this.margin = o.margin || 'normal'; this.bat = o.bat ?? 60; this.boost = o.boost || 0; this.lost = o.lost || 0; this.sx = o.sx || 0; this.sa = o.sa || 0; this.sb = o.sb || 0; this.red = o.red || 0; this.sk = o.sk || SKILL[o.code]; this.passOn = o.passOn || ''; this.tow = o.tow || 0; this.late = o.late || 0; this.edge = o.edge || 0; this.defAt = o.defAt || 0; this.qn = o.qn || 0; this.act = o.act || ''; this.actT = o.actT || 0; this.actD = o.actD || 1; this.actOn = o.actOn || ''; this.gu = o.gu ?? 99; this.gb = o.gb ?? 99; this.laps = o.laps || []; this.lx = o.lx || 0; this.lf = o.lf || 0; this.name = o.name; this.pace = o.pace; this.color = o.color; this.me = o.me; this.mine = o.mine; this.s = o.s; this.v = o.v; this.tyre = o.tyre; this.wear = o.wear; this.wearK = o.wearK; this.mode = o.mode; this.modeEnd = o.modeEnd; this.temp = o.temp; this.brk = o.brk; this.eng = o.eng; this.wing = o.wing; this.out = o.out; this.noise = o.noise; this.lap = o.lap; this.pit = o.pit; this.pitT = o.pitT; this.pass = o.pass; this.cool = o.cool; this.fin = o.fin; this.nerve = o.nerve; this.duel = o.duel; this.slip = o.slip; this.check = o.check; this.found = o.found; this.fit = o.fit; this.heatK = o.heatK; this.brkK = o.brkK; this.passK = o.passK; this.risk = o.risk; this.hold = o.hold; } }
  function createRace({ seed, lead = 'juno', cars = {}, forecast, riv, deal = true, step: rise = 0, read = '', heat = 20, crew = null, plans = [], crack = {}, style = {}, sigs = {}, wise = {}, tilt = {}, pal = 0, duel = null, rparts = {}, loads = {} }) {
    const r = { crew: crew || { slip: .26, bat: 1, heat: 0, wing: 3, eng: 1, pit: 0, stack: 1, botch: 0, loose: 0 }, riv: riv ? { ...riv } : {}, read, seed, t: 0, rain: false, rainRolled: false, forecast, sc: 0, asked: {}, ask: null, ev: [], over: false };
    // Nobody knows when. The radar only gives a window, and some races never see a safety car.
    r.rainLap = (2.4 + rnd(r) * 5.2) * LF(); const lo = r.rainLap - rnd(r) * 1.8 - 0.3; r.window = [Math.max(2, Math.floor(lo) + 1), Math.min(LAPS - 1, Math.floor(lo + 2.6) + 1)];
    r.dryLap = rnd(r) < 0.45 ? r.rainLap + (2 + rnd(r) * 2.5) * LF() : 99;
    r.scAt = rnd(r) < 0.62 ? (1.8 + rnd(r) * 6.4) * LF() : 99; r.dealAt = deal && rnd(r) < 0.55 ? (6.3 + rnd(r) * 2.4) * LF() : 99;
    // Dirty business, drawn apart from the rest: Crane's staged crash, and a rival who means it.
    { const h = n => { const x = Math.sin(seed * 0.0137 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; r.stageAt = h(1) < 0.45 ? (2.2 + h(2) * 3.4) * LF() : 99; r.hitAt = h(3) < 0.4 ? (1.8 + h(4) * 5.5) * LF() : 99; r.heat = heat; }
    const mk = (code, name, pace, color) => new Car({ fit: null, heatK: 0, brkK: 1, passK: 0, risk: 0, hold: 0, code, name, pace, color, me: false, mine: false, s: 0, v: 0, tyre: 'M', wear: 0, wearK: 1, mode: 'hold', modeEnd: 0, temp: 92, brk: 100, eng: 100, wing: false, out: '', noise: 0, lap: 0, pit: null, pitT: 0, pass: 0, cool: 1, fin: 0, nerve: rnd(r), duel: false, slip: 0, check: 0, found: '' });
    r.cars = FIELD.map(f => { const c = mk(f[0], f[1], f[2] + rise - 0.12, f[3]), b = bolt(rparts[f[0]]); return Object.assign(c, { fit: b.fit, wearK: b.wear, heatK: b.temp, brkK: b.brk, passK: b.pass }); }); r.seats = {};
    for (const [code, at] of [['REI', 3], ['BRO', 5]]) {
      const d = DRIVERS[SIM[code]], o = cars[code] || {}, b = build(d.id, o.setup, o.parts), st = { loyalty: 60, mood: 60, recklessness: RECK[code], ambition: 50, ...o.stats };
      const c = mk(code, d.name, d.pace + (o.pace || 0) - b.comfort + (st.mood - 60) * 0.004, '#f0432b');
      Object.assign(c, { mine: true, fit: b.fit, wearK: b.wear, heatK: b.temp + r.crew.heat, eng: rnd({ seed: seed + (code === 'REI' ? 5 : 9) }) < r.crew.loose ? 78 : 100, brkK: b.brk, passK: b.pass + (st.recklessness - 45) * 0.002, risk: st.recklessness / 100, sk: skillOf(code, st), calm: clamp(52 + (st.mood - 40) * 0.6, 30, 88) });
      r.cars.splice(at, 0, c); r.seats[code] = { driver: d.id, trust: o.trust == null ? d.trust : o.trust, override: 1, evals: [], lock: {}, stats: st, refused: 0 };
    }
    // Race-day parts and the moves each driver brought.
    r.tl = {}; for (const c of r.cars) { const L = loads[c.code] || {}; c.kit = L.mv || (c.mine ? ['bluff', 'slide', 'help'] : ['bluff', 'slide']); c.main = L.main || ''; c.kp = L.part || ''; const p = KIT[c.kp]; if (p) { for (const k in p.fit) c.fit[k] = (c.fit[k] || 0) + p.fit[k]; c.brkK *= p.brk || 1; } }
    r.plans = plans.map(p => ({ ...p, st: 0, t: 0, n: 0, by: '' })); r.crack = crack; r.style = style; r.sigs = sigs; r.wise = wise; r.pal = pal;
    // The promoters sell the duel, so the two of them start nose to tail. If they drift apart, the rival comes looking, once.
    if (duel) { const h = r.cars.findIndex(c => c.code === duel[1]); if (h >= 0) { const [x] = r.cars.splice(h, 1); r.cars.splice(r.cars.findIndex(c => c.code === duel[0]), 0, x); r.duel = { me: duel[0], him: duel[1], st: 0, at: 0 }; } }
    r.cars.forEach((c, i) => { c.s = -0.0075 * i; if (tilt[c.code]) c.calm = clamp(c.calm - tilt[c.code], 24, 100); });
    r.cur = lead === 'teo' ? 'BRO' : 'REI'; for (const k of SEAT) r[k] = r.seats[r.cur][k]; r.cars.forEach(c => { c.me = c.code === r.cur; });
    return r;
  }
  // Luck is keyed to the car and the moment. Two choices replayed on the same seed then meet the same luck, and the difference is the choice.
  const luck = (r, c, salt) => { let h = Math.imul(r.seed ^ (c.code.charCodeAt(0) * 7919 + c.code.charCodeAt(2) * 104729), 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2d); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const spot = (c, salt) => Math.floor(c.s * 6) * 8 + salt;
  const meOf = r => r.cars.find(c => c.me), mineOf = r => r.cars.filter(c => c.mine);
  // Nearly sorted already, so a small insertion sort on plain numbers beats a general one.
  const rankOf = c => c.out ? -1e6 + c.s : c.fin ? 1e6 - c.fin : c.s;
  const order = r => { const a = r.cars.slice(), v = a.map(rankOf); for (let i = 1; i < a.length; i++) { const x = a[i], y = v[i]; let j = i - 1; while (j >= 0 && v[j] < y) { a[j + 1] = a[j]; v[j + 1] = v[j]; j--; } a[j + 1] = x; v[j + 1] = y; } return a; };
  const posOf = (r, c) => order(r).indexOf(c) + 1;
  /* The car itself. Temperature is a level: hard driving fills it, easy driving drains it. Running hot damages the engine. */
  const HEAT = { push: 116, attack: 119, block: 108, hold: 100, save: 86 }, BRAKE = { push: 8, attack: 10, block: 8, hold: 5, save: 2 }, HOT = 112;
  // Tyres fade gently, then fall off a cliff past 72% worn.
  const CLIFF = 72, tyreCost = w => 0.0003 * w * w + (w > CLIFF ? 0.0036 * (w - CLIFF) ** 2 : 0);
  // How close to the wall they drive. The edge is quicker until it isn't.
  const MARGIN = { safe: 0.12, normal: 0, edge: -0.22 }, SLIP = { safe: 0.15, normal: 1, edge: 2.6 };
  /* The line through a corner. Early: easier to pass going in, slower coming out. Late: the other way round, and it pays on the next straight. */
  const LINES = { early: [-0.14, 0.4], mid: [0, 0], late: [0.14, -0.4] };
  // How two lines meet when one car tries to pass another.
  const meet = (c, f, straight) => straight ? { late: 0.2, early: -0.14, mid: 0 }[c.line] + { late: -0.14, early: 0.1, mid: 0 }[f.line] : { early: 0.08, late: -0.05, mid: 0 }[c.line] + { early: -0.06, late: 0.04, mid: 0 }[f.line];
  // Composure moves with the race. Frustrated drivers get bolder and worse. Settled ones sharpen up.
  const cool = (c, d) => { c.calm = clamp(c.calm + d, 0, 100); };
  function skNow(c) {
    const q = Math.round(c.calm / 10); if (c.kq !== q) { const t = Math.max(0, 5 - q) / 5, z = Math.max(0, q - 8) / 2, k = c.sk; c.kq = q; c.kk = t || z ? { ...k, aggro: clamp(k.aggro + 0.35 * t, 0, 1), brake: clamp(k.brake - 0.22 * t + 0.06 * z, 0, 1), aware: clamp(k.aware - 0.2 * t, 0, 1), focus: clamp(k.focus - 0.35 * t + 0.1 * z, 0, 0.98), craft: clamp(k.craft - 0.1 * t + 0.1 * z, 0, 1) } : k; }
    return c.kk;
  }
  // Mistakes climb steeply once the head goes, and pushing makes it worse. Backing off gets most of it back.
  function hot(c) { const h = Math.max(0, 42 - c.calm) / 42; return 1 + h * (c.mode === 'push' || c.mode === 'attack' ? 9 : c.margin === 'safe' ? 1 : 3.5); }
  const head = c => c.calm < 22 ? 'Seeing red' : c.calm < 42 ? 'Frustrated' : c.calm > 84 ? 'In the zone' : 'Composed';
  // The battery: one charge, for attack or defence, not both.
  const BOOST = 40, boost = c => { if (c.bat < BOOST || c.boost > 0 || c.out || c.fin || c.pitT > 0) return false; c.bat -= BOOST; c.boost = 6; return true; };
  // Where you'd come out if you stopped now.
  function rejoin(r, c) { const loss = (r.sc ? PIT_SC : PIT) + (c.mine ? r.crew.pit : 0) + (c.wing ? (c.mine ? r.crew.wing : 3) : 0), s = c.s - loss / BASE, o = r.cars.filter(k => k !== c && !k.out && !k.fin), up = o.filter(k => k.s > s).sort((a, b) => a.s - b.s)[0], back = o.filter(k => k.s <= s).sort((a, b) => b.s - a.s)[0]; return { s, pos: o.filter(k => k.s > s).length + r.cars.filter(k => k.fin).length + 1, up: up && up.code, gap: up ? (up.s - s) * BASE : 99, back: back ? (s - back.s) * BASE : 99 }; }
  const carLoss = c => (c.wing ? 0.7 : 0) + Math.max(0, 90 - c.eng) * 0.05 + Math.max(0, 40 - c.brk) * 0.05;
  function wearCar(r, c) {
    const d = c.v * r.dt, q = sectionAt(c.s);
    const target = r.sc ? 80 : (c.heatK || 0) + HEAT[c.mode] + (c.duel ? 3 : 0) + (q.type === 'speed' ? 2 : 0);
    c.temp += (target - c.temp) * Math.min(1, d * 0.9);
    c.brk = Math.max(0, c.brk - (r.sc ? 1 : BRAKE[c.mode] / LF() * (q.type === 'tight' ? 1.5 : 1)) * (c.brkK || 1) * d);
    if (c.temp > HOT) c.eng = Math.max(0, c.eng - (c.temp - HOT) * 7 * d * (c.mine && r.crew ? r.crew.eng : 1));
  }
  function retire(r, c, why) { c.out = why; c.v = 0; c.pass = 0; c.duel = false; r.ev.push({ k: 'out', code: c.code, why, me: c.mine }); }
  function lapTime(r, c) {
    const q = sectionAt(c.s), k = q.fx; let t = BASE * (1 - 0.03 * suits(c, q)) - c.pace + COMP[c.tyre] + tyreCost(c.wear) + MARGIN[c.margin] + LINES[c.line][q.type === 'speed' ? 1 : 0] + MODE[c.mode] + c.noise + carLoss(c) + (c.fit ? c.fit[q.type] : 0);
    if (c.mine) t += { fire: -0.12, calm: 0.06 }[mood(r, c)] || 0;
    if (r.rain && c.kp === 'rain') t -= 0.55; if (r.rain) t += (c.tyre !== 'W' ? 7 * k.rain : 0) - 0.55 * (WET[c.code] || 0);
    if (!r.rain && c.tyre === 'W') t += 1.8;
    return t;
  }
  // Radio talk. The driver is in a state, and the same words land differently depending on it.
  const TALK_GAP = 0.8, FIT0 = {
    juno: { lost: { calm: -4, fire: 5, praise: -3 }, hit: { calm: 4, fire: -3, praise: -2 }, won: { calm: -2, fire: 2, praise: 5 } },
    teo: { lost: { calm: 5, fire: -4, praise: 1 }, hit: { calm: 5, fire: -5, praise: 1 }, won: { calm: 1, fire: -2, praise: 5 } }
  }, FIT = { ...FIT0 };
  const mood = (r, c = meOf(r)) => { const q = seatOf(r, c); return q.mood && c.s < q.moodEnd ? q.mood : ''; };
  const moment = r => r.moment && meOf(r).s < r.momentEnd ? r.moment : '';
  const feel = (r, k, c = meOf(r)) => { const q = seatOf(r, c); q.moment = k; q.momentEnd = c.s + 0.7; };
  const talkWait = r => Math.max(0, (r.talkAt === undefined ? -9 : r.talkAt) + TALK_GAP - meOf(r).s);
  function talk(r, kind) {
    const me = meOf(r); if (me.fin || me.out || r.over || talkWait(r) > 0) return null;
    const m = moment(r), past = r.talks || []; let d = m ? FIT[r.driver][m][kind] : kind === 'praise' ? -1 : 0;
    // Saying the same thing twice running only works if it is exactly what they need.
    const again = past.length > 0 && past[past.length - 1].kind === kind && d < 4; if (again) d = Math.min(d, 0) - 2;
    cool(me, kind === 'calm' ? (d < -1 ? 5 : 18) : kind === 'fire' ? (d > 1 ? 4 : -10) : d > 1 ? 8 : 0); r.talkAt = me.s; r.trust = clamp(r.trust + d, 0, 100); r.moment = ''; if (kind !== 'praise') { r.mood = d < -1 ? '' : kind; r.moodEnd = me.s + 1.2; }
    (r.talks = r.talks || []).push({ kind, m, d }); return { d, m, again };
  }
  // With enough bad blood, a driver stops hearing you when that one rival is close.
  function foeNear(r, c) {
    if (!c || !c.mine || r.sc || c.s < 0.35) return null; let b = null; for (const f of r.cars) { if (f.mine || f.out || f.fin || f.pitT > 0) continue; const g = Math.max(r.riv[c.code + f.code] || 0, r.riv[f.code + c.code] || 0); if (g >= 3 && Math.abs(f.s - c.s) * BASE < 0.9 && (!b || g > b.g)) b = { code: f.code, g }; } return b;
  }
  const NUDGE = { fire: { push: 12, attack: 12, hold: -8, save: -14, block: 0, pit: -8 }, calm: { push: -8, attack: -10, hold: 10, save: 14, block: 4, pit: 10 } };
  // Everything that moves a driver's answer, in points. The percent on the button is the sum, and a refusal names the biggest reason against.
  function votes(r, call) {
    const k = call.startsWith('pit') ? 'pit' : call, n = NUDGE[mood(r)], st = r.stats, me = meOf(r), go = ['push', 'attack', 'edge', 'slide', 'brake', 'lean', 'tow', 'outside', 'park', 'draft'].includes(k), slow = ['save', 'hold', 'safe', 'block', 'door'].includes(k), bold = go ? 1 : k === 'save' || k === 'block' || k === 'safe' ? -1 : k === 'swap' ? -2 : 0;
    const seeing = foeNear(r, me), blind = seeing ? (['save', 'hold', 'pit', 'swap', 'safe', 'normal'].includes(k) ? -5 : ['push', 'attack', 'edge', 'block', 'slide', 'bluff'].includes(k) ? 5 : 0) * (seeing.g - 2) : 0;
    return { trust: r.trust - 60, foe: blind, friend: k === 'swap' ? r.pal * 18 : 0, lean: (DRIVERS[r.driver].lean[k] || 0) + (TRICK[r.driver][k] || 0), mood: n ? n[k] || 0 : 0, loyal: (st.loyalty - 60) * 0.3, pride: bold * (st.ambition - 50) * 0.25 + (k === 'edge' || k === 'safe' ? bold * (st.recklessness - 45) * 0.5 : 0), angry: bold * Math.max(0, 45 - me.calm) * 0.7,
      tyres: (go ? -1 : slow || k === 'pit' ? 0.5 : 0) * Math.max(0, me.wear - 58) * 0.7 - (k === 'pit' && me.wear < 25 && !r.rain && !r.sc && !me.wing ? 18 : 0), engine: (go ? -1 : slow ? 0.6 : 0) * Math.max(0, me.temp - 107) * 2, rain: r.rain && go ? 14 * (WET[me.code] || 0) : 0, base: 60 + (k === 'normal' || k === 'mid' ? 15 : 0) + (k in LINES ? 10 : 0) };
  }
  const obeyChance = (r, call) => Math.round(clamp(Object.values(votes(r, call)).reduce((a, b) => a + b, 0), 8, 97));
  function whyNo(r, call) { const v = votes(r, call); delete v.base; const [k, x] = Object.entries(v).sort((a, b) => a[1] - b[1])[0]; return x > -4 ? { k: 'luck' } : { k, foe: k === 'foe' ? foeNear(r, meOf(r)).code : '', fresh: k === 'tyres' && call.startsWith('pit') }; }

  /* Three racing skills. Each costs something first and pays later, if it was the right moment.
     bluff: show the inside so the car ahead spends its defence. slide: throw it at the next corner, tyres pay. help: give your own time to your team-mate. */
  const MOVES = { bluff: 1, slide: 1, help: 1, tow: 1, brake: 1, lean: 1, cutback: 1, door: 1, outside: 1, park: 1, draft: 1, diamond: 1, wet: 1, train: 1 }, CORNER = { tight: 1, sweep: 1, cobble: 1, canal: 1 };
  const mcount = (r, c, k, ok) => { if (r.auto) return; const t = r.tl[c.code] = r.tl[c.code] || {}, x = t[k] = t[k] || [0, 0]; x[0]++; if (ok) x[1]++; }, tell = (r, c, k, on, ok) => { mcount(r, c, k, ok); if (!r.auto) r.ev.push({ k: 'mv', m: k, by: c.code, on: on ? on.code : '', ok, combo: c.cmb, sharp: c.sharp, mine: c.mine || !!(on && on.mine) }); setup(c, k, ok); };
  // First move, then the one it sets up, within a lap.
  const COMBO = { 'bluff+brake': 1, 'bluff+park': 1, 'diamond+tow': 1, 'draft+outside': 1, 'lean+tow': 1, 'door+cutback': 1, 'train+tow': 1, 'slide+draft': 1 }, setup = (c, k, ok) => { c.ck = ok ? k : ''; c.cs = c.s + 1; };
  const linked = (c, k) => c.cs > c.s && !!COMBO[`${c.ck}+${k}`];
  const extra = (c, k) => { const q = `${c.ck}+${k}`; c.cmb = c.cs > c.s && COMBO[q] ? q : ''; if (c.cmb) c.cs = 0; return (c.sharp ? 0.1 : 0) + (c.cmb ? 0.18 : 0); };
  // Asked for early: the driver holds it until the moment comes, for a lap or so.
  const canWait = (r, c, k) => { if (!k || c.fin || c.out || r.sc || (c.mv > c.s && !linked(c, k)) || (c.kit && !c.kit.includes(k))) return false; if (k === 'wet') return r.rain; if (k === 'help' || k === 'train') { const m = mateOf(r, c); return r.pal >= 0 && !!m && !m.fin && !m.out; } return true; };
  const ahead = (r, c) => { const o = order(r).filter(k => !k.fin && !k.out && k.pitT <= 0); return o[o.indexOf(c) - 1]; };
  // The closest rival on the road, in front or behind.
  const near_ = (r, c) => { const a = ahead(r, c), b = nextBehind(r, c), L = [c.gu < 0.55 && a, c.gb < 0.55 && b].filter(x => x && !(c.mine && x.mine)); return L.sort((x, y) => Math.abs(x.s - c.s) - Math.abs(y.s - c.s))[0]; };
  function moveReady(r, c, k) {
    if (r.sc || !live(c) || c.pitT > 0 || (c.mv > c.s && !linked(c, k)) || c.s < 0.15 || (c.kit && !c.kit.includes(k))) return false; const f_ = ['tow', 'brake', 'lean', 'outside', 'park'].includes(k) ? ahead(r, c) : null, free = f_ && !(c.mine && f_.mine) && !c.passOn && !f_.passOn && !c.slip && !f_.slip;
    if (k === 'tow') return !!free && sectionAt(c.s).type === 'speed' && c.gu < 0.75 && c.bat >= 25; if (k === 'brake') return !!free && !c.arb && c.gu < 0.75; if (k === 'lean') return !!free && !!CORNER[sectionAt(c.s).type] && c.gu < 0.45; if (k === 'cutback') return !(c.cb > c.s) && c.gb < 0.9; if (k === 'door') return !(c.guard > 0) && c.gb < 0.9;
    { const q = sectionAt(c.s).type; if (k === 'outside') return !!free && (q === 'sweep' || q === 'canal') && c.gu < 0.6; if (k === 'park') return !!free && (q === 'tight' || q === 'cobble') && c.gu < 0.55; if (k === 'diamond') return !!CORNER[q] && !c.dia && !c.passOn; if (k === 'wet') return !!r.rain && !c.passOn; if (k === 'draft') return q === 'speed' && !c.passOn && (c.gu < 0.55 || c.gb < 0.55) && !!near_(r, c); }
    if (k === 'train') { const m = mateOf(r, c); return r.pal >= 0 && !!m && live(m) && m.pitT <= 0 && Math.abs(m.s - c.s) * BASE < 1.2 && sectionAt(c.s).type === 'speed'; }
    if (k === 'bluff') return c.gu < 0.7 && !c.passOn && !!ahead(r, c); if (k === 'slide') return !c.arm;
    if (r.pal < 0) return false; const m = mateOf(r, c); return !!m && live(m) && m.pitT <= 0 && Math.abs(m.s - c.s) * BASE < 4 && !c.passOn;
  }
  function move(r, c, k) {
    const x_ = extra(c, k), wait_ = (n = 1.3) => { c.mv = c.s + n; }, show = (a, f, t = 2.4) => { c.act = a; c.actT = c.actD = t; c.actOn = f ? f.code : ''; };
    if (k === 'outside' || k === 'park') {
      const f = ahead(r, c), K = skNow(c), D = skNow(f), out = k === 'outside', p = clamp((out ? 0.44 + (f.wear - c.wear) * 0.009 + (K.corner - D.corner) * 0.6 : 0.42 + (K.brake - D.brake) * 0.5 + (K.aggro - 0.5) * 0.3 - (f.kp === 'mirr' ? 0.3 : 0)) + x_ - (f.guard > 0 ? 0.25 : 0), 0.08, 0.9), ok = luck(r, c, spot(c, out ? 79 : 82)) < p; wait_(1.4);
      if (ok) { go_(r, c, f, out ? 'outside' : 'dive'); if (!out) { c.guard = Math.max(c.guard, 16); c.brk = Math.max(0, c.brk - 5); f.slip -= secs(0.2); } } else { err(r, c, out ? 'wide' : 'lock', 0.32); c.wear = Math.min(100, c.wear + 2); if (!out && f.kp === 'mirr') f.mir++; } tell(r, c, k, f, ok); return;
    }
    if (k === 'draft') { const f = near_(r, c), ok = !(f.guard > 0); wait_(); f.slip -= secs(ok ? 0.2 + x_ * 0.6 : 0.06); c.slip += secs(0.03); c.wear = Math.min(100, c.wear + 1); if (f.s > c.s) { c.edge = Math.max(c.edge, 0.2 + x_); c.tow = 1.5; c.cool = 0; } show('draft', f); tell(r, c, k, f, ok); return; }
    if (k === 'diamond') { c.dia = c.s + 0.6; c.dq = sectionAt(c.s).end; c.slip -= secs(0.12); c.wear = Math.min(100, c.wear + 1); wait_(); show('diamond', null, 3); return; }
    if (k === 'wet') { const ok = luck(r, c, spot(c, 83)) < 0.45 + skNow(c).aware * 0.45 + x_; wait_(1); if (ok) { c.slip += secs(0.7); c.edge = Math.max(c.edge, 0.3); show('wet', null, 3); } else err(r, c, 'snap', 0.4); tell(r, c, k, null, ok); return; }
    if (k === 'train') { const m = mateOf(r, c); for (const q of [c, m]) { q.boost = Math.max(q.boost, 3); q.bat = Math.max(0, q.bat - 8); q.tow = Math.max(q.tow, 2); q.edge = Math.max(q.edge, 0.3); } c.temp += 3; m.temp += 3; wait_(1.5); const b = m.s < c.s ? m : c; b.act = 'train'; b.actT = b.actD = 3.2; b.actOn = (b === c ? m : c).code; tell(r, c, k, m, true); return; }
    if (k === 'tow') { const f = ahead(r, c); c.bat -= 25; c.boost = Math.max(c.boost, c.cmb ? 4.4 : 3.2); c.tow = 2; c.cool = 0; c.edge = Math.max(c.edge, 0.2 + x_); show('slip', f, 3); c.mv = c.s + 1.1; c.mvOn = f.code; c.mvK = 'tow'; c.mvS = c.s + 0.5; return; }
    if (k === 'brake') { c.arb = c.s + 0.7; c.arX = x_; c.mv = c.s + 1.4; return; }
    if (k === 'cutback') { c.cbx = c.cmb; c.cb = c.s + 1.2; c.mv = c.s + 1.2; c.slip -= secs(0.05); mcount(r, c, 'cutback', false); return; }
    if (k === 'door') { c.guard = Math.max(c.guard, 17); c.wear = Math.min(100, c.wear + 2); c.mv = c.s + 1.5; show('cover', nextBehind(r, c)); tell(r, c, 'door', nextBehind(r, c), true); return; }
    if (k === 'lean') {
      const f = ahead(r, c), K = skNow(c), p = clamp(0.58 + (K.aggro - 0.5) * 0.4 + (c.kp === 'bump' ? 0.12 : 0) - (f.kp === 'bump' ? 0.32 : 0) + x_, 0.08, 0.9), ok = luck(r, c, spot(c, 75)) < p; c.mv = c.s + 1.4; const hurt = f.kp === 'bump' ? 0.25 : 0.8;
      if (ok) { f.slip -= secs(hurt); f.act = 'wide'; f.actT = f.actD = 2.2; f.actOn = c.code; c.act = 'bump'; c.actT = c.actD = 2; c.actOn = f.code; c.edge = 0.8; c.tow = 2.4; c.cool = 0; c.boost = Math.max(c.boost, 1.6); cool(f, -10); if (f.mine) feel(r, 'hit', f); f.hits++; if (f.kp === 'bump') f.sv += 0.55; const g = f.code + c.code; r.riv[g] = Math.min(5, (r.riv[g] || 0) + 1); if (!c.inv && luck(r, c, spot(c, 76)) < 0.07) { c.inv = c.s + 0.3; c.invOn = f.code; c.invBad = 1; } }
      else if (luck(r, c, spot(c, 78)) < 0.2) touch(r, c, f, 2);
      else { err(r, c, 'lock', c.kp === 'bump' ? 0.15 : 0.35); f.slip -= secs(hurt * 0.4); if (f.kp === 'bump') f.sv += 0.2; f.hits++; } tell(r, c, 'lean', f, ok); return;
    }
    if (k === 'slide') { c.arm = c.s + 0.6; c.mv = c.s + 0.9; return; }
    if (k === 'help') { mcount(r, c, 'help', true); c.help = 9; c.mv = c.s + 1; if (!r.auto) { const m = mateOf(r, c); r.ev.push({ k: 'help', by: c.code, on: m.code, tow: m.s < c.s }); } return; }
    const f = ahead(r, c); if (!f) return; const K = skNow(f), buys = luck(r, c, spot(c, 71)) < clamp(1 - 0.72 * K.aware + (f.calm < 40 ? 0.25 : 0) + (K.aggro - 0.6) * 0.3 + x_, 0.08, 0.95) * (f.kp === 'mirr' ? 0.12 : 1); if (f.kp === 'mirr' && !buys) f.mir++; mcount(r, c, 'bluff', buys);
    c.mv = c.s + 0.7; c.slip -= secs(buys ? 0.05 : 0.22); act(r, c, f, 'dummy', buys ? 'cover' : '', 2.4); if (buys) { f.fool = r.t + 9; f.slip -= secs(0.45); f.cool = Math.max(f.cool, 3); c.edge = 0.5; c.tow = 1.6; c.cool = Math.min(c.cool, 1); }
    if (!r.auto) r.ev.push({ k: 'bluff', by: c.code, on: f.code, ok: buys, sharp: c.sharp, mine: c.mine || f.mine }); setup(c, 'bluff', buys);
  }
  /* ---------- Plans made before the race ----------
     Each plan is a bet on what somebody is like. Right about them, and it opens the door. Wrong, and you pay what the move costs.
     stick: follow closely until they crack. bluff: show them a fake. wait: save tyres, go late. dive: late on the brakes. outside: round the other way. */
  const PLANS = { stick: 'nerves', bluff: 'bait', wait: 'late', dive: 'brakes', outside: 'inside' }, GUARDS = { cutback: 'lunge', away: 'tow', shut: 'patient' };
  const planFor = (r, c, o, when) => { for (const p of r.plans || []) if (p.st < 2 && p.on === o.code && p.when === when && (!p.who || p.who === c.code) && (!p.by || p.by === c.code || (when === 'up' && r.t - (p.at || 0) > 8))) return p; return null; };
  // Worked once: they have seen it, so after a lap it can be tried one more time at about half the odds. Failed: it is finished.
  function ended(r, p, c, f, ok) { if (ok) p.won = 1; if (ok && !p.again && p.do !== 'wait') { p.again = 1; p.st = 0; p.t = 0; p.rest = c.s + 1; } else p.st = ok || p.again ? 2 : 3; if (p.again && !ok) p.st = 2; if (ok) { cool(c, 14); cool(f, -22); c.flow = Math.max(c.flow, 34); } if (!r.auto) r.ev.push({ k: 'plan', st: ok ? 'ok' : 'no', by: c.code, on: f.code, do: p.do, when: p.when }); }
  function go_(r, c, f, kind) { c.pass = 10; c.fail = 0; c.late = 0; c.passOn = f.code; f.how = ''; f.cool = 5; c.cool = 4; c.tow = 0; act(r, c, f, kind, 'beaten', 10); }
  // Returns true while the plan is telling the driver not to try anything else.
  function runPlan(r, c, f, gap, q, dt) {
    const p = planFor(r, c, f, 'up'); if (!p || c.slip || f.slip || c.s < 0.3 || (p.rest || 0) > c.s) return false; const hit = (r.crack || {})[f.code] === PLANS[p.do], roll = n => luck(r, c, spot(c, 80 + n)) / (p.again && n < 4 ? 0.5 : 1);
    if (p.by !== c.code) { p.by = c.code; p.t = 0; } p.at = r.t; if (!p.st) { p.st = 1; p.by = c.code; if (!r.auto) r.ev.push({ k: 'plan', st: 'on', by: c.code, on: f.code, do: p.do, when: 'up' }); } p.t += dt;
    if (p.do === 'stick') { if (gap > 0.4) c.v = Math.max(c.v, f.v * 1.004); c.wear = Math.min(100, c.wear + dt * 0.05); if (hit) cool(f, -dt * 1.5); if (p.t > (p.again ? 18 : 9) && (hit || roll(1) < 0.02)) { err(r, f, q.type === 'tight' ? 'lock' : 'wide', 1.3); c.edge = 0.4; c.cool = 0; ended(r, p, c, f, true); } else if (p.t > 24) { c.wear = Math.min(100, c.wear + 10); c.slip -= secs(0.6); ended(r, p, c, f, false); } return true; }
    if (p.do === 'bluff') { if (gap > 0.65) return false; const ok = roll(2) < (hit ? 0.93 : 0.14); c.slip -= secs(ok ? 0.05 : 0.45); act(r, c, f, 'dummy', ok ? 'cover' : '', 2.4); if (ok) { f.fool = r.t + 12; f.slip -= secs(0.6); f.cool = Math.max(f.cool, 3); c.edge = 0.8; c.tow = 2; c.cool = Math.min(c.cool, 0.5); } ended(r, p, c, f, ok); return true; }
    if (p.do === 'wait') { if (c.s < LAPS - 3) { c.wear = Math.max(0, c.wear - dt * 0.05); return true; } const ok = hit; if (ok) { f.wear = Math.min(100, f.wear + 20); c.edge = 0.6; c.tow = 2; c.cool = 0; c.bat = Math.max(c.bat, BOOST); } ended(r, p, c, f, ok); return false; }
    const want = p.do === 'dive' ? q.type === 'tight' || q.type === 'cobble' : q.type === 'sweep' || q.type === 'canal'; if (p.t > 26) return false; if (!want || gap > 0.55 || f.passOn) return gap < 0.8;
    const ok = roll(3) < (hit ? 0.86 : 0.2); if (ok) go_(r, c, f, p.do === 'dive' ? 'dive' : 'outside'); else { err(r, c, p.do === 'dive' ? 'lock' : 'wide', 0.9); c.wear = Math.min(100, c.wear + 5); if (p.do === 'dive' && roll(4) < 0.2) touch(r, c, f, 1); } ended(r, p, c, f, ok); return true;
  }
  /* ---------- Signature moves: one each, once a race ----------
     strike: take the place ahead. trap: let the one behind overshoot. flow: a run of perfect laps. heal: nurse the car. shield: nobody gets by for a while. */
  const nextBehind = (r, c) => { const o = order(r).filter(k => !k.fin && !k.out && k.pitT <= 0); return o[o.indexOf(c) + 1]; };
  function sigReady(r, c) {
    const s = (r.sigs || {})[c.code]; if (!s || s.lock || c.sig || r.sc || r.call || !live(c) || c.passOn || c.s < 0.5) return false;
    if (s.kind === 'strike') { const f = ahead(r, c); return !!f && !(c.mine && f.mine) && !f.slip && !f.passOn && c.gu < 0.8; } if (s.kind === 'trap') { const b = nextBehind(r, c); return !!b && !(c.mine && b.mine) && c.gb < 0.6; } if (s.kind === 'shield') return c.gb < 1.2; return true;
  }
  function sig(r, c) {
    if (!sigReady(r, c)) return false; const s = r.sigs[c.code], o = s.kind === 'strike' ? ahead(r, c) : s.kind === 'trap' || s.kind === 'shield' ? nextBehind(r, c) : null; c.sig = 1; let ok = true;
    if (s.kind === 'strike') {
      // Knowing it is coming is worth half of it.
      const p = clamp(s.p * (o.mine && (r.wise || {})[c.code] ? 0.45 : 1) * (o.guard > 0 ? 0.3 : 1), 0.05, 0.96); ok = rnd(r) < p;
      if (ok) { const near = Math.max(0, o.s - c.s); c.slip = near + secs(1.7); c.pass = 9; c.passOn = o.code; c.fail = 0; c.cool = 4; o.passOn = ''; o.slip = -secs(0.4); o.cool = 5; o.how = ''; act(r, c, o, s.way || wayBy(c.s), 'beaten', 3.4); } else err(r, c, 'lock', 1);
    } else if (s.kind === 'trap') { err(r, o, 'wide', 1.5); o.cool = 6; } else if (s.kind === 'flow') c.flow = s.secs; else if (s.kind === 'shield') c.guard = s.secs;
    c.wear = clamp(c.wear + (s.wear || 0), 0, 100); c.eng = clamp(c.eng + (s.eng || 0), 1, 100); c.brk = clamp(c.brk + (s.brk || 0), 0, 100); c.bat = clamp(c.bat + (s.bat || 0), 0, 100); if (s.calm) cool(c, s.calm); if (s.slow) c.slip -= secs(s.slow);
    if (s.wing && rnd(r) < s.wing) c.wing = true; if (s.pen && ok && !c.inv && o) { c.inv = c.s + 0.3; c.invOn = o.code; c.invBad = rnd(r) < s.pen ? 1 : 0; }
    if (!r.auto) r.ev.push({ k: 'sig', by: c.code, on: o ? o.code : '', ok, name: s.name, kind: s.kind, mine: c.mine, hits: !!(o && o.mine) }); return true;
  }
  function apply(r, c, call) {
    if (call in MOVES) { if (moveReady(r, c, call)) { c.mq = ''; c.sharp = 1; move(r, c, call); } else { c.mq = call; c.mqT = c.s + 1.25; } return; }
    if (call.startsWith('pit')) { c.pit = call[3]; return; }
    if (call === 'swap') { const m = mateOf(r, c); if (m) { const g = c.s - m.s; if (g > 0) { c.slip = -(g * 0.6 + secs(0.35)); m.slip = g * 0.6 + secs(0.35); m.pass = 9; m.passOn = c.code; m.fail = 0; c.cool = m.cool = 6; } } return; }
    if (call in MARGIN) { c.margin = call; return; } if (call in LINES) { c.line = call; return; }
    c.mode = call; c.modeEnd = call === 'attack' || call === 'block' ? c.s + 1.5 : 0;
  }
  const canSwap = r => { const me = meOf(r), m = mateOf(r, me); return !!m && !r.sc && live(me) && live(m) && me.s > m.s && (me.s - m.s) * BASE < 2; };
  // The player's call. Returns what the driver did with it.
  function command(r, call, override, sure) {
    const me = meOf(r);
    if (me.fin || me.out || r.over) return { ok: false, why: 'over' };
    if (call === 'swap' && !canSwap(r)) return { ok: false, why: 'swap' };
    if (call in MOVES && !moveReady(r, me, call) && !canWait(r, me, call)) return { ok: false, why: 'move' };
    if (override && r.override) r.override = 0; else override = false;
    if (!override && !sure) {
      if ((r.lock[call] || -1) > me.s) return { ok: false, why: 'locked' };
      if (rnd(r) * 100 > obeyChance(r, call)) {
        const because = whyNo(r, call); r.lock[call] = me.s + 0.7; r.refused = (r.refused || 0) + 1;
        if (!call.startsWith('pit') && call !== 'swap' && !(call in MOVES) && !(call in LINES)) apply(r, me, DRIVERS[r.driver].own);
        return { ok: false, why: 'refused', because };
      }
    }
    apply(r, me, call); if (call === 'swap' || call in MOVES) return { ok: true, override, wait: me.mq === call };
    r.evals.push({ at: me.s + (call.startsWith('pit') ? 3 : 1.5), pos: posOf(r, me), call, override });
    if (r.evals.length > 4) r.evals.shift();
    return { ok: true, override };
  }
  function settle(r, me) {
    r.evals = r.evals.filter(e => {
      if (me.s < e.at && !me.fin && !me.out) return true;
      const p = posOf(r, me), d = e.pos - p;
      const k = d > 0 ? (e.override ? 15 : 4) : d < 0 ? (e.override ? -18 : -4) : (e.override ? 3 : 1);
      r.trust = clamp(r.trust + k, 0, 100);
      if (e.override || Math.abs(k) > 1) r.ev.push({ k: 'trust', d: k, override: e.override, code: me.code });
      return false;
    });
  }
  /* Timed calls. The driver asks, the facts set the odds, and the player has seconds to answer.
     Every fact shown feeds p, the chance that the bold answer works. */
  const CALL_GAP = 1.2, secs = x => x / BASE, pick = (r, a) => a[Math.floor(rnd(r) * a.length)];
  const CALLS = {
    gap: { max: 1, bold: 'go', safe: 'wait', from: 0.7, end: 1.1 },
    defend: { max: 1, bold: 'cover', safe: 'yield', from: 1.2, end: 1.1 },
    sensor: { max: 1, bold: 'stay', safe: 'box', from: 2.2, end: 2.6 },
    restart: { max: 1, bold: 'jump', safe: 'hold', from: 0, end: 1 },
    lunge: { max: 1, bold: 'go', safe: 'wait', from: 0, end: 0.4, last: 0.85 }
  };
  const live = c => c && !c.fin && !c.out && c.pitT <= 0 && !c.pit && !c.slip;
  // "3 of the last 4 tries": four goes at that driver's real habit, so the numbers teach you who they are.
  const tally = (r, p) => { let n = 0; for (let i = 0; i < 4; i++) if (rnd(r) < p) n++; return n; };
  function openCall(r, id, him) {
    const me = meOf(r), ord = order(r), i = ord.indexOf(me), back = ord[i + 1], k = { id, code: me.code, him: him ? him.code : '', facts: {} }, f = k.facts, sec = sectionAt(me.s), room = () => rnd(r) < 0.65 ? SECT[sec.type].room : Math.floor(rnd(r) * 3);
    f.at = sec.name;
    if (id === 'gap' || id === 'lunge') {
      f.run = 2 + Math.floor(rnd(r) * 13); f.room = room(); f.shut = tally(r, 0.15 + 0.75 * (him.sk.aware * 0.6 + him.sk.brake * 0.4)); f.mine = Math.round(me.wear); f.theirs = Math.round(him.wear);
      f.behind = back ? +((me.s - back.s) * BASE).toFixed(1) : null;
      k.p = 0.08 + f.run / 14 * 0.32 + f.room * 0.15 + (4 - f.shut) / 4 * 0.25 + clamp((f.theirs - f.mine) / 100, -0.2, 0.2) * 0.6;
    } else if (id === 'defend') {
      f.run = 2 + Math.floor(rnd(r) * 13); f.corner = room(); f.tries = tally(r, him.sk.craft * 0.75); f.mine = Math.round(me.wear); f.theirs = Math.round(him.wear);
      k.p = 1 - f.run / 14 * 0.42 - f.corner * 0.14 - f.tries / 4 * 0.2 + clamp((f.theirs - f.mine) / 100, -0.2, 0.2) * 0.5;
    } else if (id === 'sensor') {
      f.wrong = 1 + Math.floor(rnd(r) * 8); f.feel = Math.floor(rnd(r) * 3); f.temp = Math.floor(rnd(r) * 2); f.left = +(LAPS - me.s).toFixed(1); f.mine = Math.round(me.wear);
      // Start from how often the sensor is right, then let each clue move it.
      const o = (10 - f.wrong) / f.wrong * [0.3, 1.4, 5][f.feel] * [0.5, 2][f.temp]; k.p = 1 - o / (1 + o);
    } else {
      f.cold = Math.floor(rnd(r) * 3); f.slept = tally(r, 1 - him.sk.focus); f.line = pick(r, [40, 70, 100, 130, 160]);
      k.p = 0.1 + f.cold * 0.17 + f.slept / 4 * 0.28 + (160 - f.line) / 120 * 0.28;
    }
    if (id !== 'sensor') k.p += (me.passK || 0) * 0.6;
    k.p = clamp(k.p, 0.05, 0.95); r.call = k; r.callN = r.callN || {}; r.callN[id] = (r.callN[id] || 0) + 1;
    r.stopAt = ord[0].s; r.nCalls = (r.nCalls || 0) + 1; k.snap = null; k.snap = clone(r); r.ev.push({ k: 'call', id });
  }
  function seekCall(r) {
    const me = meOf(r); if (r.call || !live(me) || me.pass > 0 || me.passOn) return;
    // Meeting the rival is always worth asking about, whatever else has already been asked.
    if (r.duel && r.duel.st === 2 && !r.duel.asked && me.code === r.duel.me && !r.sc && me.s < LAPS - 1.1) { const h = r.cars.find(c => c.code === r.duel.him), g = (h.s - me.s) * BASE; if (me.s - r.duel.at > 1.5) r.duel.asked = 1; else if (live(h) && h.pass <= 0 && Math.abs(g) < 1.1 && order(r).some((c, i, o) => c === me && (o[i - 1] === h || o[i + 1] === h))) { r.duel.asked = 1; openCall(r, g > 0 ? 'gap' : 'defend', h); r.call.duel = 1; return; } }
    if ((r.nCalls || 0) >= (r.maxCalls ?? 99)) return;
    const ord = order(r), i = ord.indexOf(me), up = ord[i - 1], back = ord[i + 1], gap = up ? (up.s - me.s) * BASE : 99, rear = back ? (me.s - back.s) * BASE : 99;
    const can = id => me.s >= (CALLS[id].last ? LAPS - CALLS[id].last : CALLS[id].from) && me.s <= LAPS - CALLS[id].end && ((r.callN || {})[id] || 0) < CALLS[id].max;
    if (r.stopGap && ord[0].s - (r.stopAt || 0) < Math.min(0.9, r.stopGap)) return; if (r.sc) { if (ord[0].s >= r.scAt + 1.12 && can('restart') && live(up) && !up.mine && gap < 1.2) openCall(r, 'restart', up); return; }
    if (can('lunge') && live(up) && !up.mine && gap < 1.5) return openCall(r, 'lunge', up);
    if (me.s < (r.callAt === undefined ? 0 : r.callAt + CALL_GAP) || (me.s > r.rainLap - 1.1 && !r.rainRolled) ) return;
    if (ord[0].s - (r.stopAt || 0) < (r.stopGap || 0.6)) return; const list = [];
    if (can('gap') && live(up) && !up.mine && gap < 1.1 && up.pass <= 0) list.push(['gap', up]);
    if (can('defend') && live(back) && !back.mine && rear < 1 && back.pass <= 0) list.push(['defend', back]);
    if (can('sensor') && !(r.rain && me.tyre !== 'W') && !(!r.rain && me.tyre === 'W') && rnd(r) < 0.02) list.push(['sensor', null]);
    if (list.length) { const c = pick(r, list); openCall(r, c[0], c[1]); }
  }
  // Answer the open call. No answer means the driver does what comes naturally.
  function choose(r, ans) {
    const k = r.call; if (!k) return null; focus(r, k.code); const me = meOf(r), him = r.cars.find(c => c.code === k.him), def = CALLS[k.id], late = !ans;
    if (late) ans = DRIVERS[r.driver].own === 'push' ? def.bold : def.safe;
    const bold = ans === def.bold, win = bold && rnd(r) < k.p, near = him ? Math.abs(him.s - me.s) : 0;
    if (k.id === 'gap' || k.id === 'lunge' || k.id === 'restart') {
      if (win) { me.slip = near + secs(2.2); me.pass = 9; him.passOn = ''; me.passOn = him.code; me.fail = 0; me.cool = 4; him.slip = -secs(0.5); him.cool = 5; act(r, me, him, wayBy(me.s), 'beaten', 3.4); feel(r, 'won'); }
      else if (bold) { act(r, me, him, 'lock', 'cover', 2.4); me.slip = -secs(k.id === 'restart' ? 2.6 : 2.3); if (k.id !== 'restart') { me.wear = Math.min(100, me.wear + 8); if (rnd(r) < (me.risk || 0) * 0.5) me.wing = true; } feel(r, 'hit'); }
    } else if (k.id === 'defend') {
      if (win) { him.slip = -secs(3); me.slip = secs(1.8); him.cool = 5; me.cool = 3; act(r, him, me, 'dummy', 'cover', 3.2); feel(r, 'won'); }
      else { him.slip = near + secs(bold ? 0.8 : 0.9); him.pass = 9; me.passOn = ''; him.passOn = me.code; him.fail = 0; act(r, him, me, wayBy(him.s), bold ? 'cover' : 'beaten', 3); him.cool = 4; me.cool = 3; me.slip = -secs(bold ? 2.2 : 0.8); if (bold) feel(r, 'lost'); }
    } else if (!bold) { me.check = 5; me.found = rnd(r) < k.p ? 'fine' : 'bad'; me.pit = r.rain ? 'W' : LAPS - me.s > 4.5 ? 'M' : 'S'; }
    else if (!win) { me.slip = -secs(8); me.wear = Math.min(100, me.wear + 20); feel(r, 'hit'); }
    const d = win ? 5 : bold && !late ? -4 : 0; r.trust = clamp(r.trust + d, 0, 100); r.call = null; r.callAt = me.s;
    const found = k.id === 'sensor' && !bold ? me.found : '', res = { k: 'answer', code: k.code, id: k.id, him: k.him, ans, bold, win, late, d }; r.ev.push(res);
    (r.callLog = r.callLog || []).push({ id: k.id, code: k.code, him: k.him, ans, bold, win, late, p: k.p, facts: k.facts, snap: k.snap, found }); return res;
  }
  // Replays run without the player: play to the flag and return one car's place.
  function playOut(c, code) { c.auto = true; while (!c.over) step(c, 0.25); const k = c.cars.find(x => x.code === code); return k.out ? 9 : posOf(c, k); }
  const fresh = (r, i) => { const c = clone(r); c.seed = (i + 1) * 7919; c.ev = []; const at = Math.max(...c.cars.map(k => k.s)), dice = { seed: c.seed + 77 };
    // The replays don't know what's coming either: anything still hidden is drawn again.
    if (!c.rainRolled && r.ask !== 'rain') c.rainLap = Math.max(at + 0.1, c.window[0] - 1 + rnd(dice) * (c.window[1] - c.window[0] + 1));
    if (c.rain || !c.rainRolled) c.dryLap = rnd(dice) < 0.45 ? Math.max(at, c.rainLap) + 0.5 + rnd(dice) * 3.5 : 99;
    if (!c.sc && !c.scDone) c.scAt = rnd(dice) < 0.62 * Math.max(0, 8.2 - at) / 6.4 ? at + 0.1 + rnd(dice) * Math.max(0.1, 8.2 - at) : 99; for (const q in c.seats) c.seats[q].evals = []; c.evals = []; return c; };
  // What a timed call is worth: the finish if the bold answer works, if it fails, and if you play safe.
  const stats = d => { const m = d.reduce((a, b) => a + b, 0) / d.length; return { m, se: Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length / Math.max(1, d.length - 1)) }; };
  function callValue(snap, n = 60) {
    const def = CALLS[snap.call.id], code = snap.call.code, p = snap.call.p, W = [], L = [], H = [];
    for (let i = 0; i < n; i++) for (const [out, ans, q] of [[W, def.bold, 1], [L, def.bold, 0], [H, def.safe, null]]) { const c = fresh(snap, i); if (q != null) c.call.p = q; choose(c, ans); out.push(playOut(c, code)); }
    const win = stats(W).m, lose = stats(L).m, safe = stats(H).m, d = stats(H.map((h, i) => h - p * W[i] - (1 - p) * L[i]));
    return { win, lose, safe, bold: p * win + (1 - p) * lose, edge: d.m, se: d.se, need: lose - win < 0.25 ? null : clamp((lose - safe) / (lose - win), 0, 1) };
  }
  // Average finish if one car is told to do something for the next two laps.
  function tryOut(r, code, call, n = 30, from = 0) {
    const t = []; for (let i = from; i < from + n; i++) { const c = fresh(r, i), k = c.cars.find(x => x.code === code); apply(c, k, call); if (!call.startsWith('pit') && !(call in MARGIN) && !(call in LINES)) { k.modeEnd = 0; k.hold = k.s + 2; } t.push(playOut(c, code)); }
    return t;
  }
  /* Who each driver is, 0 to 1. Speed is a separate number (pace). These decide how they race.
     corner: how close to the ideal line. brake: how late, how cleanly. smooth: getting the power down. aggro: willingness to lunge.
     craft: making a pass stick. aware: leaving room and shutting doors in time. focus: how rarely they err. */
  const SKILL = {
    LYL: { corner: 0.8, brake: 0.72, smooth: 0.6, aggro: 0.95, craft: 0.85, aware: 0.5, focus: 0.75 },
    VAN: { corner: 0.78, brake: 0.62, smooth: 0.55, aggro: 0.75, craft: 0.8, aware: 0.6, focus: 0.5 },
    KIM: { corner: 0.9, brake: 0.88, smooth: 0.92, aggro: 0.35, craft: 0.65, aware: 0.9, focus: 0.95 },
    VOS: { corner: 0.7, brake: 0.7, smooth: 0.65, aggro: 0.5, craft: 0.6, aware: 0.7, focus: 0.7 },
    HAL: { corner: 0.6, brake: 0.42, smooth: 0.4, aggro: 0.88, craft: 0.45, aware: 0.35, focus: 0.45 },
    DUM: { corner: 0.6, brake: 0.65, smooth: 0.65, aggro: 0.35, craft: 0.45, aware: 0.65, focus: 0.65 },
    PRY: { corner: 0.45, brake: 0.4, smooth: 0.35, aggro: 0.65, craft: 0.35, aware: 0.35, focus: 0.35 },
    REI: { corner: 0.8, brake: 0.7, smooth: 0.55, aggro: 0.75, craft: 0.8, aware: 0.6, focus: 0.6 },
    BRO: { corner: 0.7, brake: 0.85, smooth: 0.85, aggro: 0.3, craft: 0.5, aware: 0.9, focus: 0.85 }
  };
  const SKILL0 = JSON.parse(JSON.stringify(SKILL));
  // Your two change with how you treat them: recklessness feeds aggression, a good mood sharpens focus.
  const skillOf = (code, st) => { const k = { ...SKILL[code] }; if (st) { k.aggro = clamp(k.aggro + (st.recklessness - RECK[code]) * 0.008, 0.05, 1); k.focus = clamp(k.focus + (st.mood - 60) * 0.004, 0.1, 0.98); } return k; };
  // A mistake: which kind, and the time it costs.
  function err(r, c, kind, cost) { cool(c, -9); if (c.margin === 'edge') cost *= 1.5; c.slip -= secs(cost); c.act = kind; c.actT = c.actD = 2.2; c.actOn = ''; if (!r.auto) r.ev.push({ k: 'err', kind, code: c.code, cost }); }
  // Every corner is a small test of focus. Pushing, worn tyres, rain and a car in the mirrors make it harder.
  function slipUp(r, c, q, K) {
    if (q.type === 'speed' || c.passOn || c.slip) return; const m = c.mine ? { calm: 0.5, fire: 1.35 }[mood(r, c)] || 1 : 1;
    const p = (1 - K.focus) * 0.034 * ({ push: 1.6, attack: 1.7, save: 0.4 }[c.mode] || 1) * (c.gb < 0.4 ? 1.6 : 1) * (r.rain ? (c.tyre === 'W' ? 1.3 : 2.6) * (1 - 0.55 * (WET[c.code] || 0)) : 1) * (c.wear > 70 ? 1.6 : 1) * m * SLIP[c.margin] * hot(c);
    if (luck(r, c, Math.floor(c.s * 1000) * 8 + 3) >= p) return;
    if (q.type === 'tight') err(r, c, 'lock', 0.2 + 0.5 * (1 - K.brake)); else if (q.type === 'sweep') err(r, c, 'wide', 0.2 + 0.5 * (1 - K.corner)); else err(r, c, 'snap', 0.2 + 0.5 * (1 - K.smooth));
  }
  // A move the eye can follow: who, on whom, what kind, for how long.
  function act(r, c, f, kind, back, secs_) {
    c.act = kind; c.actT = c.actD = secs_ || 2.8; c.actOn = f.code; if (back) { f.act = back; f.actT = f.actD = secs_ || 2.8; f.actOn = c.code; }
    if (!r.auto) r.ev.push({ k: 'move', kind: back === 'cover' ? 'cover' : kind, by: c.code, on: f.code });
  }
  /* How the car in front answers an attack. Skill, mood, history and orders all vote.
     cover: shut the inside early. hold: stay alongside and make them earn it. cut: let them overshoot, then turn back under. yield: not worth it, let them go. */
  function defend(r, f, c, q, faster, grudge) {
    const K = skNow(f), angry = clamp((45 - f.calm) / 45, 0, 1), left = LAPS - f.s, j = n => 0.34 * luck(r, f, spot(f, 40 + n)), tight = q.type === 'tight' || q.type === 'cobble';
    let cover = 0.25 + 0.5 * K.aware + 0.06 * grudge + j(1), hold = 0.7 * K.aggro + 0.2 * K.craft + 0.1 * grudge + 0.45 * angry + (left < 2 ? 0.2 : 0) + j(2), cut = (tight ? 0.38 : 0) + 0.55 * K.craft * K.brake + (skNow(c).aggro > 0.75 ? 0.2 : 0) - 0.3 * angry + j(3), go = 0.62 * (1 - K.aggro) + (f.wear > 58 ? 0.3 : 0) + (faster > 0.8 ? 0.35 : 0) - 0.15 * grudge - 0.5 * angry - (left < 2 ? 0.4 : 0) + j(4);
    if (f.mode === 'block') { cover += 0.7; go -= 0.6; } if (f.mode === 'save') go += 0.25; if (f.mode === 'push') hold += 0.2; if (f.margin === 'safe') { go += 0.35; hold -= 0.4; } if (f.margin === 'edge') { hold += 0.45; go -= 0.4; }
    // Lyle studies you. If you usually attack, he is already covering.
    if (c.mine && r.read === 'attack' && (f.code === 'LYL' || EXES.has(f.code))) cover += 0.8;
    const m = Math.max(cover, hold, cut, go); return m === cover ? 'cover' : m === hold ? 'hold' : m === cut ? 'cut' : 'yield';
  }
  /* Crashing on purpose. A driver only agrees if the relationship can carry it: trust and loyalty first, then nerve.
     Tasha has one rule about fixing races. Leon already owes Crane's people. */
  const will = (r, code) => { const s = seatOf(r, r.cars.find(c => c.code === code)), t = code === r.cur ? r.trust : s.trust, st = s.stats; return Math.round(clamp(t * 0.6 + st.loyalty * 0.35 + (st.recklessness - 40) * 0.35 + (FIX[code] + (HOOK[code] ? 17 : -16) * (st.deep || 0)), 2, 92)); };
  const seen = r => clamp(0.24 + (r.heat || 0) / 260, 0.2, 0.6);
  function safety(r) { r.sc = 1; r.scAt = order(r)[0].s; r.scDone = false; r.scOwn = 1; delete r.asked.sc; if (!r.auto) r.ev.push({ k: 'sc', own: 1 }); }
  // Leon owes them more each time. Twice in, Crane can skip you and call him directly.
  const hookCode = () => TEAM.find(k => HOOK[k]), hooked = r => { const k = hookCode(); return !!k && (seatOf(r, r.cars.find(c => c.code === k)).stats.deep || 0) >= 2; };
  function stage(r, code, sure, solo) {
    const c = r.cars.find(k => k.code === code), w = will(r, code), ok = sure || rnd(r) * 100 < w; r.staged = { who: code, ok, caught: false, solo: !!solo };
    if (!ok) { as(r, code, () => { r.trust = clamp(r.trust - 12, 0, 100); }); cool(c, -14); if (!r.auto) r.ev.push({ k: 'staged', code, ok: false }); return ok; }
    c.slip -= secs(4); c.wear = Math.min(100, c.wear + 10); if (rnd(r) < 0.3) c.wing = true; c.act = 'snap'; c.actT = c.actD = 2.6; c.actOn = ''; c.look = c.s + 0.8; c.lookP = seen(r); safety(r);
    if (!r.auto) r.ev.push({ k: 'staged', code, ok: true, solo: !!solo }); return ok;
  }
  // Say no to Crane and he may use his own driver instead.
  function refuse(r) { if (rnd(r) < 0.45) { r.hitAt = Math.min(r.hitAt, order(r)[0].s + 0.5); r.sent = 1; } }
  /* A rival who aims at you. Car control, awareness and racecraft decide whether your driver gets out of the way. */
  const DODGE = { '': 0, room: 0.16, let: 0.3, turn: -0.14 };
  const control = (r, c) => { const K = skNow(c); return clamp(0.12 + 0.3 * K.craft + 0.26 * K.aware + 0.18 * K.corner + (c.calm - 60) * 0.003 + (c.margin === 'safe' ? 0.08 : c.margin === 'edge' ? -0.08 : 0) - (c.wear > 65 ? 0.08 : 0) - (r.rain && c.tyre !== 'W' ? 0.15 : 0), 0.08, 0.88); };
  const dodge = (r, code, o) => clamp(control(r, r.cars.find(c => c.code === code)) + DODGE[o], 0.05, 0.95);
  function dive(r, o = '') {
    const a = r.cars.find(c => c.code === r.aim.by), c = r.cars.find(k => k.code === r.aim.on), p = dodge(r, c.code, o); r.aim = null; if (!live(a) || !live(c) || a.pitT > 0 || c.pitT > 0) return;
    if (o === 'room') c.slip -= secs(0.5); if (o === 'let') c.slip -= secs(1); a.passOn = c.passOn = ''; a.pass = c.pass = 0; a.cool = c.cool = 6; const ok = rnd(r) < p, k = c.code + a.code; r.riv[k] = Math.min(5, (r.riv[k] || 0) + 2); a.look = a.s + 0.7; a.lookOn = c.code;
    if (ok) { act(r, c, a, 'dodge', 'snap', 2.8); a.slip -= secs(o === 'turn' ? 8 : 3.5); a.lookP = 0.3; cool(c, 8); }
    else { act(r, a, c, 'lock', 'snap', 2.8); c.slip -= secs(o === 'turn' ? 6 : o === 'let' ? 2.5 : 4.5); a.slip -= secs(2); c.wear = Math.min(100, c.wear + 12); if (rnd(r) < 0.55) c.wing = true; a.lookP = 0.6; cool(c, -20); if (order(r)[0].s < LAPS - 1.4) safety(r); }
    if (!r.auto) r.ev.push({ k: 'dive', ok, by: a.code, on: c.code, o, p });
  }
  // Average finish for each answer, replayed from that moment.
  function shady(snap, id, v, n = 50) {
    const out = []; for (let i = 0; i < n; i++) { const c = fresh(snap, i); c.ask = null; c.auto = true; const on = id === 'aim' ? c.aim.on : ''; if (id === 'aim') dive(c, v); else if (v) stage(c, v, true); while (!c.over) step(c, 0.25); const f = k => c.cars.find(x => x.code === k).out ? 9 : c.posBy[k]; out.push(id === 'aim' ? f(on) : (f('REI') + f('BRO')) / 2); } return out;
  }
  // Contact has a cost for both, and sometimes a culprit. The obvious ones get looked at.
  function touch(r, by, on, bad, at) {
    cool(by, by.calm < 35 ? -3 : -9); cool(on, on.calm < 35 ? -5 : -12); { const B = x => x.kp === 'bump' ? 0.4 : 1; by.slip -= secs(1.1 * B(by)); on.slip -= secs(0.7 * B(on)); by.hits++; on.hits++; if (by.kp === 'bump') by.sv += 0.66 + (luck(r, by, spot(by, 60)) < 0.4 ? 1.4 : 0); if (on.kp === 'bump') on.sv += 0.42 + (luck(r, on, spot(on, 61)) < 0.16 ? 1.4 : 0); } by.wear = Math.min(100, by.wear + 7); on.wear = Math.min(100, on.wear + 4);
    if (by.kp !== 'bump' && luck(r, by, spot(by, 60)) < 0.4) by.wing = true; if (on.kp !== 'bump' && luck(r, on, spot(on, 61)) < 0.16) on.wing = true;
    by.passOn = on.passOn = ''; by.pass = 0; by.fail = 0; by.cool = 9; on.cool = 5; by.act = 'lock'; by.actT = by.actD = 2; by.actOn = on.code; on.act = 'snap'; on.actT = on.actD = 2; on.actOn = '';
    const k = on.code + by.code, g = r.riv[k] = Math.min(5, (r.riv[k] || 0) + 1); if (!by.inv) { by.inv = by.s + 0.3; by.invOn = on.code; by.invBad = bad; by.al = at ? at.al : -1; by.ia = at ? at.ia : 0; by.atk = at ? at.atk : 0; }
    if (by.mine || on.mine) feel(r, 'hit', by.mine ? by : on);
    if (!r.auto) r.ev.push({ k: 'touch', grudge: g, by: by.code, on: on.code, mine: by.mine || on.mine, bad });
  }
  const wayBy = s => ({ speed: 'slip', tight: 'dive', sweep: 'outside', cobble: 'dive', canal: 'switch' }[sectionAt(s).type]);
  function aiThink(r, c) {
    // Rivals spend their charge when it can win or save a place, and take more risk late on.
    if (c.bat >= BOOST && !r.sc && c.s > 0.3) { const a = c.sk.aggro; if ((c.gu < 0.4 && c.tow > 0.7 && sectionAt(c.s).type === 'speed' && c.bat > 85 - a * 45) || (c.gb < 0.25 && c.bat > 75) || (c.s > LAPS - 0.8 && c.gu < 0.9)) boost(c); }
    if (!c.mine && !c.sig && c.s > 1.5 && r.sigs && r.sigs[c.code] && luck(r, c, spot(c, 90)) < 0.16 && sigReady(r, c)) sig(r, c);
    if (!c.mine) c.margin = LAPS - c.s < 2 && c.gu < 1.5 && c.sk.aggro > 0.6 ? 'edge' : c.gu > 4 && c.gb > 4 ? 'safe' : 'normal';
    // Rivals pick a line too. Hotheads turn in early, tidy drivers wait for the exit, and anyone alert shuts the inside when chased.
    if (!c.mine) { const K = c.sk; c.line = c.gb < 0.45 && c.gb < c.gu ? K.aware > 0.6 ? 'early' : 'mid' : c.gu < 0.7 ? K.aggro > 0.7 ? 'early' : K.corner >= 0.7 ? 'late' : 'mid' : 'mid'; }
    if (c.pit) return;
    if (c.hold) { if (c.s < c.hold && !(r.rain && c.tyre !== 'W')) { if (c.stay !== 1 && c.wear > 86 && LAPS - c.s > 2 && !r.rain) c.pit = 'S'; return; } c.hold = 0; }
    const left = LAPS - c.s;
    if (r.rain && c.tyre !== 'W') { if (c.nerve < 0.85 || r.t - r.rainAt > 19) c.pit = 'W'; return; }
    if (!r.rain && c.tyre === 'W') { if (r.rainRolled) c.pit = 'S'; return; }
    if (r.sc && !r.rain && c.wear > 48 + c.nerve * 22 && left > 1.5) { c.pit = 'S'; return; }
    if (!r.rain && c.wear > 74 && left > 2) c.pit = 'S';
    c.mode = c.temp > 108 || c.brk < 30 ? 'save' : left < 2.5 && c.wear < 70 ? 'push' : c.wear > 62 && left > 2 ? 'save' : 'hold';
    // Wheel to wheel: go for the car ahead if the tyres and engine allow, or cover the inside from the car behind.
    if (!c.mine && !r.sc && c.mv <= c.s && c.s > 0.4 && c.kit) for (let n = 0; n < c.kit.length; n++) { const k = c.kit[n]; if (k !== 'help' && luck(r, c, spot(c, 73 + n * 4)) < (k === c.main ? 0.2 : 0.07) && (!['slide', 'diamond', 'wet'].includes(k) || c.gu < 0.7) && k !== 'train' && !(['door', 'cutback'].includes(k) && c.gb > 0.5) && moveReady(r, c, k)) { move(r, c, k); break; } }
    if (!r.sc && c.mode !== 'save' && c.s > 0.12) { const b = skNow(c).aggro, open = sectionAt(c.s).fx.pass >= 0; if (open && c.cool < 0.8 && c.gu < 0.2 + b * 0.25 && (c.calm < 35 || c.wear < 45 + b * 15) && c.temp < 103 + b * 3) c.mode = 'attack'; else if (open && c.gb < 0.12 + c.sk.aware * 0.28) c.mode = 'block'; }
  }

  // A car length and a bit, in laps. Base chance that a move sticks. Seconds for a penalty, added at the flag.
  const ROOM = 0.1 / BASE, PASS = 0.24, PENALTY = 3;
  const dirt = q => q.type === 'tight' || q.type === 'cobble' || q.type === 'sweep';
  function passOdds(r, c, f, o = {}) {
    const C = { mode: c.mode, line: c.line, margin: c.margin, boost: c.boost, ...o.c }, D_ = { mode: f.mode, line: f.line, boost: f.boost, ...o.f }, q = sectionAt(c.s), K = skNow(c), D = skNow(f), swap = (x, v, fn) => { const was = { mode: x.mode, line: x.line, margin: x.margin }; Object.assign(x, { mode: v.mode, line: v.line, margin: v.margin || x.margin }); const y = fn(); Object.assign(x, was); return y; };
    const faster = swap(c, C, () => swap(f, D_, () => lapTime(r, f) - lapTime(r, c))), wall = -(0.06 + 0.1 * D.aware + (D_.mode === 'block' ? 0.14 : 0));
    return clamp(PASS + meet(C, D_, q.type === 'speed') + faster * 0.24 + (C.mode === 'attack' ? 0.24 : 0) + wall + q.fx.pass + (c.passK || 0) + (K.craft - 0.6) * 0.3 - (D.brake - 0.65) * 0.15 + c.edge + (C.boost > 0 ? 0.3 : 0) - (D_.boost > 0 ? 0.25 : 0) + (C.margin === 'edge' ? 0.07 : C.margin === 'safe' ? -0.1 : 0), 0.03, 0.92);
  }
  function step(r, dt) {
    if (r.over || r.ask) return; if (r.aim) dive(r, '');
    r.t += dt; r.dt = dt;
    const ord = order(r), run = ord.filter(c => !c.fin && !c.out), lead = ord[0], me = meOf(r);
    if (!r.call && !r.rainRolled && lead.s >= r.rainLap) {
      r.rainRolled = true;
      if (luck(r, r.cars[0], 9e6) * 100 < r.forecast) { r.rain = true; r.rainAt = r.t; }
      r.ev.push({ k: r.rain ? 'rain' : 'dry' });
    }
    if (r.rain && lead.s >= r.dryLap) { r.rain = false; r.dried = true; r.ev.push({ k: 'dryup' }); }
    if (!r.call && !r.sc && !r.scDone && lead.s >= r.scAt) { r.sc = 1; r.ev.push({ k: 'sc' }); }
    if (!r.call && r.sc && lead.s >= r.scAt + 1.25) { r.sc = 0; r.scDone = true; r.ev.push({ k: 'green' }); }
    // Big calls stop the clock until the player answers.
    if (!r.auto && !r.call) {
      const ask = (id, when) => { if (!r.asked[id] && when) { r.asked[id] = true; r.ask = id; r.stopAt = lead.s; } };
      ask('rain', lead.s >= r.rainLap - 0.75 && !r.rainRolled);
      if (!r.ask) ask('sc', r.sc && lead.s >= r.scAt + (r.scOwn ? 0.09 : 0.04) && lead.s < LAPS - 1);
      if (!r.ask && !r.sc && !r.asked.stage && lead.s < LAPS * 0.7 && lead.s >= r.stageAt && hooked(r) && mineOf(r).every(c => live(c) && c.pitT <= 0)) { r.asked.stage = true; if (luck(r, r.cars[0], 7e6) < 0.5) { stage(r, hookCode(), true, true); return; } r.asked.stage = false; }
      if (!r.ask && !r.sc && lead.s < LAPS * 0.7 && mineOf(r).every(c => live(c) && c.pitT <= 0) && Math.max(...TEAM.map(k => will(r, k))) >= 20) ask('stage', lead.s >= r.stageAt);
      if (!r.ask && !r.sc && !r.aim && lead.s >= r.hitAt && lead.s < LAPS - 1) {
        const near = run.filter(a => !a.mine && a.pitT <= 0 && (r.sent ? a.code === 'LYL' : a.code === 'LYL' || a.code === 'HAL' || mineOf(r).some(c => (r.riv[c.code + a.code] || 0) >= 3))).map(a => [a, mineOf(r).find(c => live(c) && c.pitT <= 0 && !c.slip && Math.abs(c.s - a.s) * BASE < (r.sent ? 1.4 : 0.7))]).find(x => x[1]);
        if (near) { r.aim = { by: near[0].code, on: near[1].code }; r.hitAt = 99; r.sent = 0; r.ask = 'aim'; }
      }
      if (!r.ask) ask('rook', lead.s >= r.dealAt && !r.sc && !r.asked.stage);
      if (r.ask) return;
      for (const c of mineOf(r)) if (!r.call && live(c) && lead.s < LAPS) { if (c.me) seekCall(r); else { const was = r.cur; focus(r, c.code); seekCall(r); if (!r.call) focus(r, was); } }
    }
    for (const c of run) {
      if (c.modeEnd && c.s > c.modeEnd) { c.mode = c.mine && DRIVERS[seatOf(r, c).driver].own === 'push' && seatOf(r, c).trust < 35 ? 'push' : 'hold'; c.modeEnd = 0; }
      if (!c.mine || r.auto) aiThink(r, c);
      if (c.pitT > 0) { c.pitT -= dt; c.v = 0; continue; }
      c.v = 1 / lapTime(r, c);
    }
    if (r.duel && r.duel.st < 2 && !r.sc && lead.s > 3) {
      const q = r.duel, a = r.cars.find(c => c.code === q.me), b = r.cars.find(c => c.code === q.him), g = (b.s - a.s) * BASE;
      if (a.out || b.out || a.fin || b.fin || lead.s > LAPS - 0.8) q.st = 3;
      else if (a.pitT <= 0 && b.pitT <= 0) {
        if (Math.abs(g) < 0.9) { q.st = 2; q.at = a.s; r.ev.push({ k: 'meet', by: q.him, on: q.me, ahead: g > 0 }); }
        else if (lead.s > 3.3 && Math.abs(g) < 12) { if (!q.st) { q.st = 1; q.at = b.s; r.ev.push({ k: 'hunt', by: q.him, on: q.me, ahead: g > 0, gap: Math.abs(g) }); } b.v *= g > 0 ? 0.9 : 1.04; if (b.s - q.at > 5) q.st = 3; }
      }
    }
    // Helping: a tow for a team-mate behind, or a slow car in everyone's way when the team-mate is ahead.
    for (const c of run) if (c.help > 0) { c.help -= dt; const m = mateOf(r, c); if (!m || !live(m) || m.pitT > 0 || r.sc) { c.help = 0; continue; } if (m.s < c.s) { c.v *= r.pal > 0 ? 0.994 : 0.985; if ((c.s - m.s) * BASE < 1.6) { m.v *= 1.035; m.edge = Math.max(m.edge, r.pal > 0 ? 0.3 : 0.12); } } else c.v *= r.pal > 0 ? 0.989 : 0.982; }
    for (const c of run) if (c.mine && !r.sc && !r.call) {
      if (c.mq) { if (c.mqT < c.s || !canWait(r, c, c.mq)) { if (!r.auto) r.ev.push({ k: 'mqx', by: c.code, m: c.mq }); c.mq = ''; } else if (moveReady(r, c, c.mq)) { const k = c.mq; c.mq = ''; c.sharp = 0; move(r, c, k); } }
      if (c.sq) { if (c.sq < c.s || c.sig) { if (!c.sig && !r.auto) r.ev.push({ k: 'mqx', by: c.code, m: 'sig' }); c.sq = 0; } else if (sigReady(r, c)) { c.sq = 0; sig(r, c); } }
    }
    for (const c of run) { c.gu = c.gb = 99; if (c.actT > 0 && (c.actT -= dt) <= 0) c.act = ''; }
    /* Wheel to wheel. One state at a time per car: racing line, attack, defend, side by side, saving a mistake. */
    for (let i = 0; i < run.length; i++) {
      const c = run[i];
      if (c.pitT > 0) { c.passOn = ''; c.pass = 0; c.tow = 0; continue; }
      c.cool -= dt; c.pass -= dt; c.duel = false;
      const q = sectionAt(c.s), K = skNow(c);
      c.bat = Math.min(100, c.bat + dt * (c.mode === 'save' ? 0.75 : c.mode === 'push' || c.mode === 'attack' ? 0.3 : 0.5) * (c.mine ? r.crew.bat : 1)); if (c.boost > 0) { c.boost -= dt; c.v *= 1.055; } if (c.flow > 0) { c.flow -= dt; c.v *= 1.022; } if (c.guard > 0) c.guard -= dt;
      if (!r.sc) { if (c.gu < 0.5) cool(c, -dt * 0.6 * c.sk.aggro); else cool(c, dt * (c.calm < 30 ? 0.45 : c.calm < 70 ? 0.24 : 0.06)); }
      if (c.arm && c.arm < c.s) c.arm = 0;
      if (c.arm && c.qn !== q.end && (dirt(q)) && !r.sc) {
        c.arm = 0; c.wear = Math.min(100, c.wear + 4); const bad = luck(r, c, spot(c, 72)) < 0.06 + 0.42 * (1 - K.smooth) + (r.rain ? 0.15 : 0);
        if (bad) err(r, c, 'snap', 0.5); else { c.slip += secs(0.36); c.act = 'slide'; c.actT = c.actD = 2.6; c.actOn = ''; c.edge = Math.max(c.edge, 0.55); c.tow = Math.max(c.tow, 1.5); c.cool = Math.min(c.cool, 0.4); }
        mcount(r, c, 'slide', !bad); if (!r.auto) r.ev.push({ k: 'slide', by: c.code, ok: !bad, mine: c.mine }); setup(c, 'slide', !bad);
      }
      if (c.arb && (c.arb < c.s || r.sc)) c.arb = 0;
      if (c.arb && c.qn !== q.end && (q.type === 'tight' || q.type === 'cobble')) {
        const f = ahead(r, c); if (f && !(c.mine && f.mine) && (f.s - c.s) * BASE < 0.95 && !c.passOn && !f.passOn) {
          c.arb = 0; const D = skNow(f), p = clamp(0.46 + (K.brake - D.brake) * 0.8 + ((r.crack || {})[f.code] === 'brakes' ? 0.2 : 0) + (c.kp === 'duct' ? 0.15 : 0) - (f.kp === 'mirr' ? 0.4 : 0) - (f.guard > 0 ? 0.25 : 0) + (c.arX || 0), 0.08, 0.9), ok = luck(r, c, spot(c, 77)) < p; c.brk = Math.max(0, c.brk - 5);
          if (ok) go_(r, c, f, 'dive'); else { err(r, c, 'lock', 0.3); c.wear = Math.min(100, c.wear + 2); if (f.kp === 'mirr') f.mir++; } tell(r, c, 'brake', f, ok);
        }
      }
      if (c.mvK && c.s > c.mvS) { const f = r.cars.find(x => x.code === c.mvOn), ok = !!f && c.s > f.s; if (c.mvK === 'cutback') { if (ok && !r.auto) { r.tl[c.code].cutback[1]++; r.ev.push({ k: 'mv', m: 'cutback', by: c.code, on: f.code, ok, combo: c.cmb, mine: c.mine || f.mine }); } } else tell(r, c, c.mvK, f, ok); c.mvK = ''; }
      if (c.dia && q.end !== c.dq) { c.dia = 0; if (!r.sc) { c.boost = Math.max(c.boost, 2.8); c.tow = Math.max(c.tow, 1.6); c.edge = Math.max(c.edge, 0.3 + (c.sharp ? 0.08 : 0)); c.cool = Math.min(c.cool, 0.4); tell(r, c, 'diamond', null, true); } }
      if (c.qn !== q.end) { c.qn = q.end; if (!r.sc && c.s > 0.15 && !r.call) slipUp(r, c, q, K); }
      // A pass counts when the car is really ahead, not when it starts.
      if (c.passOn) {
        const t = r.cars.find(k => k.code === c.passOn), gone = !t || t.out || t.fin || t.pitT > 0 || r.sc;
        if (gone) { c.passOn = ''; c.pass = 0; c.fail = 0; c.act = ''; }
        else if (c.s > t.s + 0.15 / BASE) {
          const h = t.how; c.passOn = ''; c.pass = 0; c.act = t.act = ''; t.how = ''; t.cool = 2.5; c.cool = 3; cool(c, 12); cool(t, h === 'yield' ? -3 : -14 * (0.4 + t.sk.aggro)); if (h === 'cut') { t.edge = 0.3; t.tow = 1.5; t.cool = 0.5; }
          if (t.cb > t.s) { t.cmb = t.cbx || ''; if (t.cmb) t.slip += secs(0.1); t.cb = 0; t.edge = 0.6; t.tow = 2.5; t.cool = 0; t.boost = Math.max(t.boost, 3); c.slip -= secs(0.5); t.mvK = 'cutback'; t.mvOn = c.code; t.mvS = t.s + 0.6; }
          if (c.mine && !t.mine) feel(r, 'won', c); if (t.mine && !c.mine) feel(r, 'lost', t);
          if (!r.auto && (c.mine || t.mine)) r.ev.push({ k: 'pass', by: c.code, on: t.code, mine: c.mine, team: c.mine && t.mine });
          // In early means slow out: the car just passed gets a run at them on the way out.
          if (c.line === 'early' && t.line !== 'early' && sectionAt(c.s).type !== 'speed') { t.edge = Math.max(t.edge, 0.2); t.tow = Math.max(t.tow, 1.2); t.cool = Math.min(t.cool, 0.8); }
          // Braked too late to get there: runs wide, and the car just passed gets a run underneath.
          if (c.late) { c.late = 0; err(r, c, 'wide', 0.2 + 0.4 * (1 - K.brake)); t.edge = 0.35; t.tow = 2; t.cool = 0.6; }
        } else if (c.pass <= 0) { const f_ = c.fail; c.passOn = ''; c.fail = 0; c.act = t.act = ''; t.how = ''; c.cool = 4; cool(c, -5); cool(t, 5); if (!r.auto && (c.mine || t.mine)) r.ev.push({ k: 'held', by: t.code, on: c.code, mine: t.mine, f: f_ }); }
      }
      let f = null;
      for (let j = i - 1; j >= 0; j--) if (run[j].pitT <= 0) { f = run[j]; break; }
      if (r.sc) {
        const gap = f ? (f.s - c.s) * BASE : 0;
        c.v = !f ? 1 / 46 : gap > 0.45 ? 1 / 34 : Math.min(f.v, 1 / 46); c.tow = 0;
        continue;
      }
      if (!f) { c.tow = 0; continue; }
      const gap = (f.s - c.s) * BASE, D = skNow(f); c.gu = gap; f.gb = gap;
      if (c.passOn === f.code) {
        c.duel = f.duel = true; f.v *= f.how === 'yield' ? 0.985 : 0.994;
        // A failed move still happens: alongside, wheel to wheel, then out of road and back in line.
        if (c.fail) c.v = c.pass > 1.5 ? (gap > 0.03 ? Math.max(c.v, f.v) * 1.05 : f.v) : f.v * 0.93; else c.v = Math.max(c.v, f.v) * (f.how === 'yield' ? 1.075 : f.how === 'hold' ? 1.045 : 1.055);
        continue;
      }
      if (gap >= 0.5) { c.tow = Math.max(0, c.tow - dt); continue; }
      c.duel = f.duel = gap < 0.42;
      const own = c.v, faster = lapTime(r, f) - lapTime(r, c), straight = q.type === 'speed';
      // The tow helps on a straight. In corners the car ahead's dirty air costs grip, less so for a tidy driver.
      c.v = Math.min(own * (straight ? 1.008 : 1 - 0.006 * (1.4 - K.corner)), f.v * (gap < 0.3 ? 0.985 : 1)); if (!r.auto) c.lost += dt * Math.max(0, 1 - c.v / own); c.tow += dt * (straight ? 1.4 : 1);
      if (c.mine && !f.mine && !r.call && runPlan(r, c, f, gap, q, dt)) continue;
      if (c.mine && f.mine && r.pal > 0 && c.mode !== 'attack') continue;
      // Straights and big braking zones are for passing. Elsewhere only a big speed gap, an order, or a hothead tries it.
      const go = c.mode === 'attack', zone = q.fx.pass >= 0 || go || faster > 0.9 || (q.type === 'tight' && K.aggro > 0.7);
      if (r.call || c.slip || f.slip || f.passOn || c.cool > 0 || c.s < 0.12 || !zone || faster < -0.6 || c.tow < (go ? 0.6 : 1.3 - K.aggro * 0.6)) continue;
      c.cool = 4; c.tow = 0;
      const grudge = Math.max(r.riv[c.code + f.code] || 0, r.riv[f.code + c.code] || 0), how = defend(r, f, c, q, faster, grudge), dive = q.type === 'tight' || q.type === 'cobble', hot = K.aggro * (1 - K.brake);
      // One defensive move per stretch of road counts in full. After that they have shown their hand.
      const key = Math.floor(f.s) * 10 + q.end, again = f.fool > r.t ? 0.2 : f.defAt === key ? 0.5 : 1; if (how !== 'yield') f.defAt = key;
      const wall = how === 'cover' ? -(0.05 + 0.15 * D.aware + (f.mode === 'block' ? 0.2 : 0)) * again : how === 'hold' ? -(0.06 + 0.14 * D.craft) * again : how === 'cut' ? -0.05 : 0.35;
      // Rivals have a favourite way by. If you planned for it, it stops working. If you planned for the wrong one, it works better.
      let plus = 0, cutK = c.guard ? 1 : 1; const st_ = (r.style || {})[c.code], mine_ = f.mine && !c.mine; if (mine_ && ((st_ === 'lunge' && dive) || (st_ === 'tow' && straight) || (st_ === 'patient' && !dive && !straight))) plus = 0.1;
      if (f.guard > 0) cutK = 0.15; if (mine_) { const g = planFor(r, f, c, 'back'); if (g) { const right = GUARDS[g.do] === st_; g.by = f.code; g.n++; if (right) { cutK = Math.min(cutK, 0.15); plus = 0; if (g.n === 1) { f.flow = Math.max(f.flow, 22); cool(c, -14); } } else plus += 0.12; if (g.n === 1 && !r.auto) r.ev.push({ k: 'plan', st: right ? 'ok' : 'no', by: f.code, on: c.code, do: g.do, when: 'back' }); if (g.n >= 4) g.st = right ? 2 : 3; else g.hit = right; } }
      const p = cutK * clamp(plus - (f.kp === 'mirr' && dive ? 0.1 : 0) + PASS + meet(c, f, straight) + faster * 0.24 + (go ? 0.24 : 0) + wall + q.fx.pass + (c.passK || 0) + (K.craft - 0.6) * 0.3 - (D.brake - 0.65) * 0.15 + c.edge + (c.boost > 0 ? 0.3 : 0) - (f.boost > 0 ? 0.25 : 0) + (c.margin === 'edge' ? 0.07 : c.margin === 'safe' ? -0.1 : 0) + ((c.code === 'LYL' || EXES.has(c.code)) && f.mine && r.read === 'patient' ? 0.15 : 0) + ((f.code === 'LYL' || EXES.has(f.code)) && c.mine && r.read === 'block' ? 0.12 : 0), how === 'yield' ? 0.6 : 0.03, 0.92); c.edge = 0;
      f.how = how; f.cool = Math.max(f.cool, 2); if (!r.auto) r.ev.push({ k: 'def', how, by: f.code, on: c.code, mine: c.mine || f.mine, angry: f.calm < 35, grudge });
      // Two stubborn drivers and one piece of road. Anger, bad blood and the edge setting all make contact likelier.
      const mad = Math.max(0, 40 - Math.min(c.calm, f.calm)) / 40, clash = (how === 'hold' ? 0.045 : how === 'cover' && go ? 0.04 : 0.004) * (1 + 1.6 * mad + 0.3 * grudge) * (c.margin === 'edge' ? 1.35 : c.margin === 'safe' ? 0.25 : 1) * (f.margin === 'edge' ? 1.25 : f.margin === 'safe' ? 0.4 : 1) * (c.mine ? 0.7 + c.risk : 1) * (c.mine && f.mine && r.pal < 0 ? 2.2 : 1);
      if (luck(r, c, spot(c, 5)) < clash) { const mine = how === 'hold' && f.calm < c.calm ? f : c, other = mine === c ? f : c; act(r, c, f, 'lock', '', 2);
        // On a straight, the one who moved is to blame. In a corner, whoever is ahead at the exit owns the road, and the other one has to back out.
        if (straight) touch(r, mine, other, mine.calm < 35 || mine.margin === 'edge' || grudge >= 3 ? 1 : 0);
        else { const al = clamp(0.44 + faster * 0.12 + c.edge * 0.3 + (c.boost > 0 ? 0.12 : 0) + { early: 0.1, mid: 0, late: -0.08 }[c.line] - { early: 0.06, mid: 0, late: -0.05 }[f.line] + (K.brake - D.brake) * 0.3 + (luck(r, c, spot(c, 9)) - 0.5) * 0.6, 0.05, 0.95), bad = al < 0.5 ? c : f; touch(r, bad, bad === c ? f : c, Math.abs(al - 0.5) > 0.18 ? 2 : 3, { al, ia: dive ? 1 : 2, atk: bad === c ? 1 : 0 }); }
        continue; }
      const back = { cover: 'cover', hold: 'hold', cut: 'wait', yield: 'yield' }[how];
      if (luck(r, c, spot(c, 4)) < p) { c.pass = how === 'hold' ? 12 : 10; c.fail = 0; c.passOn = f.code; f.cool = 5; c.late = how !== 'yield' && luck(r, c, spot(c, 7)) < hot * (dive ? 1.1 : 0.4) ? 1 : 0; act(r, c, f, wayBy(c.s), back, 10); }
      else if (dive && luck(r, c, spot(c, 7)) < hot * 0.8) { f.how = ''; err(r, c, 'lock', 0.25 + 0.4 * (1 - K.brake)); }
      else { c.pass = 4.2; c.fail = 1; c.passOn = f.code; f.cool = 4; act(r, c, f, wayBy(c.s), back, 4.2); }
    }
    for (const c of run) c.so = c.s;
    for (const c of run) {
      if (c.pitT > 0) continue;
      c.s += c.v * dt;
      if (c.s > 0) wearCar(r, c); if (r.rain && c.kp === 'rain') c.wetS += 0.55 * c.v * dt;
      if (c.slip) { const d = Math.min(Math.abs(c.slip), c.v * dt * (c.slip > 0 ? 0.5 : Math.abs(c.slip) > 0.1 ? 0.42 : 0.3)); c.s += Math.sign(c.slip) * d; c.slip -= Math.sign(c.slip) * d; if (Math.abs(c.slip) < 1e-7) c.slip = 0; }
      // Nobody gains a place without a duel. A car in trouble is passed too, but the other driver has to go round it.
      for (const f of run) {
        if (f === c) break; if (f.pitT > 0 || f.fin || f.out || f.so < c.so || c.passOn === f.code) continue;
        if (c.s > f.s - ROOM) {
          if (!r.sc && !c.passOn && !f.passOn && f.slip < -secs(0.3) && c.cool < 3.4) { c.passOn = f.code; c.pass = 8; c.fail = 0; f.how = ''; act(r, c, f, 'round', '', 8); continue; }
          c.s = Math.max(c.so + c.v * dt * 0.35, Math.min(c.s, f.s - ROOM)); if (c.s >= f.s) c.s = Math.max(c.so, f.s - 1e-5);
        }
      }
      if (c.s > 0) c.wear = Math.min(100, c.wear + WEAR[c.tyre] * c.wearK * (c.mine && { fire: 1.2, calm: 0.85 }[mood(r, c)] || 1) * sectionAt(c.s).fx.wear * (r.sc ? 0.3 : MWEAR[c.mode]) * c.v * dt);
      // Three timed sectors a lap, so you can see where the time goes.
      if (!r.auto) { const fr = c.s - Math.floor(c.s); if (c.s > 0 && c.sx === 0 && fr >= SECTIONS[1].end && fr < 0.9) { c.sa = r.t; c.sx = 1; } else if (c.sx === 1 && fr >= SECTIONS[3].end) { c.sb = r.t; c.sx = 2; } }
      // Crashing on purpose is the one thing the stewards throw you out for.
      if (c.look && c.s >= c.look) { const p = c.lookP, bad = luck(r, c, Math.floor(c.look * 50) * 8 + 6) < p; c.look = 0; if (bad) { c.out = 'Disqualified'; c.v = 0; c.pass = 0; c.passOn = ''; c.duel = false; if (r.staged && r.staged.who === c.code) r.staged.caught = true; } if (!r.auto) r.ev.push({ k: 'dsq', code: c.code, bad, mine: c.mine, on: c.lookOn }); if (bad) continue; }
      // The stewards take a third of a lap to decide.
      if (c.inv && c.s >= c.inv) { const bad = luck(r, c, Math.floor(c.inv * 50) * 8 + 5) < [0.12, 0.7, 0.86, 0.1][c.invBad]; c.inv = 0; if (bad) { c.pen += PENALTY; cool(c, -10); } if (!r.auto) r.ev.push({ k: 'steward', by: c.code, on: c.invOn, pen: bad ? PENALTY : 0, al: c.al, ia: c.ia, atk: c.atk, due: c.invBad === 2, mine: c.mine || r.cars.some(x => x.mine && x.code === c.invOn) }); }
      if (!r.auto && c.mine) { if (c.calm < 20 && !c.red) { c.red = 1; if ((c.mode === 'save' || c.mode === 'hold') && c.temp < HOT) { c.mode = 'push'; c.modeEnd = c.s + 1; } r.ev.push({ k: 'red', code: c.code }); } else if (c.calm > 42) c.red = 0; }
      if (!r.auto) c.lf |= (r.sc ? 1 : 0) | (r.rain ? 2 : 0) | (c.slip < -0.003 ? 8 : 0) | (c.slip > 0.003 ? 16 : 0) | (c.s < 1 ? 32 : 0);
      const lap = Math.floor(c.s);
      if (lap > c.lap) {
        // Flags: 1 safety car, 2 rain, 4 pit stop, 8 lost time to a mistake. A flagged lap says nothing about pace.
        if (!r.auto && lap >= 1) { const at = r.t - (c.s - lap) / c.v; c.laps.push({ n: lap, t: at - c.lx, at, pos: ord.indexOf(c) + 1, tyre: c.tyre, wear: Math.round(c.wear), mode: c.mode, f: c.lf, sec: c.sx === 2 ? [c.sa - c.lx, c.sb - c.sa, at - c.sb] : null, lost: c.lost }); c.lost = 0; c.sx = 0; c.lx = at; c.lf = c.pit ? 4 : 0; }
        c.lap = lap; c.noise = Math.sqrt(-2 * Math.log(luck(r, c, lap * 1000 + 1) + 1e-9)) * Math.cos(6.2832 * luck(r, c, lap * 1000 + 2)) * 0.22 * (1.45 - 0.7 * c.sk.focus);
        if (c.mine && c.eng <= 0) { retire(r, c, 'Engine'); continue; }
        if (!c.mine && lap > 1 && lap < LAPS && luck(r, c, lap * 1000 + 3) < 0.008 / LF()) { retire(r, c, pick(r, ['Engine', 'Gearbox', 'Brakes', 'Hydraulics'])); continue; }
        if (c.s >= LAPS) { c.fin = r.t - (c.s - LAPS) / c.v + c.pen; continue; }
        if (c.pit) {
          const rush = r.rain && r.t - r.rainAt < BASE ? 1.5 : 0;
          // One crew. If the other car is on the jacks, this one waits behind it.
          const mate = mateOf(r, c), queue = mate && mate.pitT > 0 ? mate.pitT : 0;
          { const w = c.mine ? r.crew : null, slow = w && w.botch && luck(r, c, lap * 1000 + 77) < w.botch ? 2.5 : 0; c.pitT = (r.sc ? PIT_SC : PIT) + rush + queue * (w ? w.stack : 1) + (c.check || 0) + (w ? w.pit : 0) + slow; if (slow && !r.auto) r.ev.push({ k: 'botch', code: c.code }); } if (c.swq) { c.kit = c.kit.map(k => k === c.swq[0] ? c.swq[1] : k); if (!r.auto) r.ev.push({ k: 'swapd', code: c.code, to: c.swq[1] }); c.swq = null; c.swd = 1; } c.check = 0; c.tyre = c.pit; c.pit = null; if (c.wing) { c.wing = false; c.pitT += c.mine ? r.crew.wing : 3; } c.temp = Math.min(c.temp, 100); c.wear = 0; cool(c, 8); c.s = lap + 1e-4;
          if (c.mine) r.ev.push({ k: 'pit', code: c.code, queue, tyre: c.tyre, sc: !!r.sc, rush, found: c.found }); c.found = '';
        }
      }
    }
    const ours = r.cars.filter(c => c.mine);
    if (!r.auto) for (const c of ours) if (seatOf(r, c).evals.length) as(r, c.code, () => settle(r, c));
    if (ours.every(c => c.fin || c.out)) {
      r.over = true; r.posBy = {}; const eta = r.cars.map(k => k.out ? 1e6 - k.s : k.fin || r.t + (LAPS - k.s) * BASE * 1.02 + k.pen); for (const c of ours) { const mine = eta[r.cars.indexOf(c)]; r.posBy[c.code] = 1 + eta.filter(t => t < mine).length; }
      r.pos = Math.min(...ours.map(c => r.posBy[c.code])); r.beatRook = posOf(r, r.cars.find(c => c.code === 'LYL')) > r.pos;
    }
  }
  // Logs hold earlier snapshots, so they stay out of copies.
  const clone = r => { const { callLog, cars, ...rest } = r, c = JSON.parse(JSON.stringify(rest)); c.cars = cars.map(k => { const n = new Car(k); if (n.fit) n.fit = { ...n.fit }; if (n.kit) n.kit = [...n.kit]; return n; }); return c; };
  // Average finish of both cars for one team answer to a big call. plan: { REI: 'pitW', BRO: '' }
  function outlook(r, plan, n = 40) {
    const out = [], on = TEAM.filter(k => { const c = r.cars.find(x => x.code === k); return !c.out && !c.fin; });
    for (let i = 0; i < n; i++) {
      const c = fresh(r, i); c.ask = null; let t = 0;
      for (const k of on) { const car = c.cars.find(x => x.code === k); if (plan[k]) apply(c, car, plan[k]); else car.nerve = r.ask === 'sc' ? 9 : 0; }
      c.auto = true; while (!c.over) step(c, 0.25); for (const k of on) t += c.cars.find(x => x.code === k).out ? 9 : c.posBy[k]; out.push(t / on.length);
    }
    return out;
  }

  /* ---------- Money, heat and the boardroom ---------- */
  const START = { cash: 30, debt: 40, heat: 20, stake: 38 };
  const PRIZE = [100, 70, 50, 35, 25, 15, 10, 5, 0], SWING = [-8, -5, -3, 0, 2, 4, 6, 8, 9], SWING_S = [-5, -3, -1, 0, 1, 2, 3, 4, 5], RUN = 24;
  const BETS = {
    cash: { heat: 15, need: 0, win: { cash: 30 }, lose: { cash: -30 } },
    part: { heat: 20, need: 0.5, win: { pace: 0.15 }, lose: { pace: -0.15 } },
    car: { heat: 35, need: 0.62, win: { pace: 0.25, trust: 15 }, lose: { pace: -0.3, stake: 4 } }
  };
  // The bigger the debt, the bigger the slice Crane takes after every race.
  const interest = d => d <= 0 ? 0 : 1 + Math.floor(d / 120);
  function settleRace(g, r, deal) {
    const lines = [], add = (t, v) => lines.push([t, v]);
    const home = Object.keys(r.posBy).filter(k => !(r.cars.find(c => c.code === k) || {}).out).map(k => r.posBy[k]).sort((a, b) => a - b);
    if (home.length) { const prize = PRIZE[home[0] - 1]; add('Prize for P' + home[0], '+$' + prize + 'k'); g.cash += prize; } else add('No prize: neither car finished', '$0');
    if (home.length > 1) { const extra = Math.round(PRIZE[home[1] - 1] / 4); if (extra) { add('Second car, P' + home[1], '+$' + extra + 'k'); g.cash += extra; } } else if (home.length) add('Second car did not finish', '$0');
    if (g.heat < 50) { g.cash += 20; add('Sponsor bonus', '+$20k'); } else add('Sponsor bonus withheld: too much heat', '$0');
    if (deal) {
      if (!r.beatRook) { add('Crane clears your debt', '-$' + g.debt + 'k'); g.debt = 0; g.fixed = true; }
      else { g.stake += 5; add('You broke the deal with Crane', '+5% to Crane'); }
    }
    if (g.season) { const w = g.wages == null ? 16 : g.wages; g.cash -= RUN + w; add('Running costs', '-$' + RUN + 'k'); add('Wages', '-$' + w + 'k'); }
    const pay = Math.min(g.season ? Math.max(0, g.cash - 20) : g.cash, g.debt); g.cash -= pay; g.debt -= pay;
    if (pay) add('Paid towards the debt', '-$' + pay + 'k');
    const sw = (g.season ? SWING_S : SWING)[r.pos - 1]; g.stake += sw;
    add(home.length ? 'Board reacts to P' + r.pos : 'Board reacts to no finish', (sw > 0 ? '+' : '') + sw + '% to Crane');
    if (g.season) { if (g.debt > 0) { const i = interest(g.debt); g.stake += i; add(i > 1 ? 'Crane charges more on a bigger debt' : 'Crane charges interest on the debt', `+${i}% to Crane`); } }
    else if (g.debt > 0) { const d = Math.ceil(g.debt / 10); g.stake += d; add('Crane buys your unpaid debt', '+' + d + '% to Crane'); }
    return lines;
  }
  root.Sim = { clamp, rnd, gauss, DRAG, dragCar, launchBand, launch, shift, nitro, stepDrag, dragPlan, driveBot, botTime, oddsAgainstJuno, JUNO_POWER, JUNO_SKILL, MY_POWER,
    get LAPS() { return LAPS; }, setLaps, WET, passOdds, whyNo, SLIP, COMP, hot, CLIFFS: CLIFF, BASE, PIT, WEAR, MWEAR, MODE, HOT, HEAT, BRAKE, SECTIONS, SECT, PLANS, GUARDS, sig, sigReady, foeNear, interest, setSections, gripOf, RUN, sectionAt, suits, DRIVERS, createRace, meOf, mineOf, mateOf, focus, as, TEAM, SIM, SETUP, STOCK, PART, LIKES, KIT, kitLap, build, bolt, partLap, practiceLap, rankSetups, canSwap, live, tyreCost, CLIFF, MARGIN, LINES, BOOST, boost, rejoin, head, skNow, moveReady, canWait, linked, COMBO, MOVES, cast, castRival, TAG, HOOK, hooked, will, seen, stage, refuse, dive, dodge, shady, stats, SKILL, skillOf, aiThink, callValue, tryOut, order, posOf, lapTime, obeyChance, talk, talkWait, mood, moment, command, step, clone, outlook, CALLS, choose, START, PRIZE, BETS, settleRace };
  if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : globalThis);

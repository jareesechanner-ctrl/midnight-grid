/* The traffic run: Harbour Road at 2am, you against one rival, with other people's cars in the way and the police behind.
   Pure rules, no drawing. x is distance down the road, z is across it. You drive on the left, so lanes 0 to 2 are yours and 3 and 4 come at you. */
(function (root) {
  const LANE = 3.6, zOf = i => (i - 2) * LANE, LEN = 2700, FORK = 1200, MERGE = 2112, CUT = 96, NEED = .34;
  const KIND = { car: [4.4, 1.9, 21], taxi: [4.4, 1.9, 23], pickup: [4.6, 1.95, 20], van: [5.2, 2.1, 19], truck: [8.2, 2.4, 16], bus: [10.5, 2.5, 16] };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = T => { T.s = (T.s + 0x6D2B79F5) | 0; let t = Math.imul(T.s ^ (T.s >>> 15), 1 | T.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // What your parts do out here. Every one of them counts for something.
  const tune = (p = {}) => ({ top: 43 * (1 + .012 * (p.engine || 0) + .02 * (p.turbo || 0)), acc: 15 * (1 + .05 * (p.engine || 0) + .08 * (p.gearbox || 0) + .05 * (p.weight || 0)), steer: 13 * (1 + .07 * (p.tyres || 0) + .04 * (p.weight || 0)), brk: 30 * (1 + .12 * (p.brakes || 0)), kick: 1.3 + .04 * (p.nitro || 0) });
  // How each of them drives in traffic. wrong: how much they mind the wrong side. shove: how often they lean on you.
  const WHO = { marcus: { top: 42.9, react: .25, err: .15, wrong: .75, shove: 1, road: .35 }, rico: { top: 42.1, react: .26, err: .18, wrong: .1, shove: 0, road: 0 }, jade: { top: 41.3, react: .2, err: .08, wrong: 1.2, shove: 0, road: 1 } };
  const racer = (o, lane, x) => ({ len: 4.4, w: 1.9, x, z: zOf(lane), lane, was: lane, v: 0, n: .35, nT: 0, inv: 0, hits: 0, lost: 0, think: 0, brake: false, hot: null, hotT: 0, near: 0, wrongT: 0, brakeT: 0, road: '', done: 0, chain: 0, chainT: 0, ...o });
  // How many cars the police send. They always come if you are known; if you are not, sometimes nobody calls it in.
  const units = heat => heat >= 65 ? 3 : heat >= 35 ? 2 : 1, odds = heat => clamp(.55 + heat * .012, 0, 1);
  function create({ seed = 1, parts = {}, opp = 'marcus', heat = 0, practice = false }) {
    const T = { s: seed | 0, t: 0, ev: [], cars: [], cops: [], far: [60, 74, 90, 130, 165], zone: 'coast', practice, heat, opp, over: false, bust: 0, busted: false, copAt: 0, sent: 0, downs: 0, shook: 0, block: null, shove: 0, shift: 0 };
    T.me = racer({ ...tune(parts), me: 1 }, 1, 0); T.op = practice ? null : racer({ ...tune(), ...WHO[opp], op: 1 }, 2, 3);
    T.copAt = !practice && rnd(T) < odds(heat) ? 15 + rnd(T) * 5 : 0; T.sent = T.copAt ? units(heat) : 0; return T;
  }
  const open_ = zone => zone === 'docks' ? [1, 2, 3] : [0, 1, 2, 3, 4], oncoming = (zone, l) => zone === 'coast' && l > 2;
  const both = T => T.op && !T.op.done && (T.op.road === T.me.road);
  /* ---------- Other people's cars ---------- */
  function spawn(T) {
    const lead = Math.max(T.me.x, both(T) ? Math.min(T.op.x, T.me.x + 150) : 0) + 190, prog = clamp(T.me.x / LEN, 0, 1);
    for (const l of open_(T.zone)) while (T.far[l] < lead) {
      const on = oncoming(T.zone, l), x = T.far[l], r = rnd(T), k = T.zone === 'docks' ? (r < .5 ? 'truck' : r < .8 ? 'van' : 'pickup') : r < .4 ? 'car' : r < .58 ? 'taxi' : r < .74 ? 'pickup' : r < .86 ? 'van' : r < .94 ? 'bus' : 'truck', [len, w, v] = KIND[k];
      const gap = T.zone === 'bridge' ? 82 : T.zone === 'docks' ? 72 : on ? 105 - 20 * prog : 80 - 20 * prog; T.far[l] = x + len + gap * (.6 + .8 * rnd(T));
      // Always leave a way through: never the last open lane of your side at the same spot.
      if (!on) { const side = open_(T.zone).filter(q => !oncoming(T.zone, q) && q !== l), shut = side.filter(q => T.cars.some(c => c.lane === q && Math.abs(c.x - x) < 19 + (c.len + len) / 2)).length; if (shut >= side.length - (T.zone === 'bridge' ? 1 : 0)) { T.far[l] = x + 17; continue; } }
      if (x > T.gap0 && x < T.gap1) continue;
      if (T.block && Math.abs(x - T.block.x) < 45) continue;
      T.cars.push({ x, lane: l, z: zOf(l), v: on ? -13 : v + (l === 0 ? -2 : l) + rnd(T) * 1.5, k, len, w, c: Math.floor(rnd(T) * 6), sig: 0, sigT: 0, turner: !on && T.zone !== 'docks' && rnd(T) < .15, spin: 0, wreck: 0, yaw: 0 });
    }
  }
  function flow(T, dt) {
    const L = T.cars, back = Math.min(T.me.x, ...T.cops.map(c => c.x)) - 45;
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i]; if (c.x < back || c.x > Math.max(T.me.x, both(T) ? T.op.x : 0) + 330) { L.splice(i, 1); continue; }
      if (c.wreck) { c.v *= Math.exp(-dt * 1.8); c.yaw += c.spin * dt; c.spin *= Math.exp(-dt * 2); c.x += c.v * dt; c.z += (c.z > 0 ? 1 : -1) * Math.min(3, Math.abs(c.v) * .12) * dt; continue; }
      if (c.v > 0) { let near = 1e9, q = null; for (const o of L) if (o !== c && o.lane === c.lane && o.x > c.x && o.x - c.x < near) { near = o.x - c.x; q = o; } const want = q && near < (c.len + q.len) / 2 + 9 ? Math.min(c.v, q.v) : c.v; c.x += want * dt; } else c.x += c.v * dt;
      // Some of them change lanes. They always signal first.
      if (c.turner && !c.sigT) { const d = c.x - T.me.x; if (d > 26 && d < 62) { const to = c.lane + (rnd(T) < .5 ? -1 : 1); if (to >= 0 && to <= 2 && !L.some(o => o !== c && o.lane === to && Math.abs(o.x - c.x) < 14)) { c.sig = to - c.lane; c.sigT = .01; } else c.turner = false; } }
      if (c.sigT) { c.sigT += dt; if (c.sigT > 1.15 && c.sig) { const to = c.lane + c.sig, busy = [T.me, T.op].some(o => o && Math.abs(o.x - c.x) < 8 && Math.abs(o.z - zOf(to)) < 2); if (!busy) { c.lane = to; c.sig = 0; } } if (c.sigT > 3) { c.sigT = 0; c.turner = false; } }
      const dz = zOf(c.lane) - c.z; c.z += clamp(dz, -4.5 * dt, 4.5 * dt); c.yaw = clamp(dz, -1, 1) * .16;
    }
  }
  /* ---------- Driving ---------- */
  function steer(T, c, d) { const L = open_(c.me || c.op || c.cop ? (c.road === '' ? 'coast' : T.zone) : T.zone), to = clamp(c.lane + d, L[0], L[L.length - 1]); if (to === c.lane) return false; c.was = c.lane; c.lane = to; return true; }
  function boost(T, c) { if (c.n < NEED || c.nT > 0) return false; c.n -= NEED; c.nT = 1.7; T.ev.push({ k: 'nitro', me: !!c.me }); return true; }
  function move(T, c, dt) {
    const want = c.brake ? 16 : c.top * (c.nT > 0 ? c.kick || 1.3 : 1); c.nT = Math.max(0, c.nT - dt); c.inv = Math.max(0, c.inv - dt); c.hotT = Math.max(0, c.hotT - dt); if ((c.chainT -= dt) < 0) c.chain = 0;
    c.v += c.v < want ? c.acc * (c.nT > 0 ? 1.7 : 1) * clamp(1.25 - c.v / want, .1, 1) * dt : -Math.min(c.v - want, (c.brake ? c.brk : 12) * dt); c.x += c.v * dt;
    const dz = zOf(c.lane) - c.z, k = c.steer * clamp(.35 + c.v / 50, .4, 1.15) * dt; c.z += clamp(dz, -k, k); c.yaw = clamp(dz, -2, 2) * .11; const slow = Math.max(0, 1 - c.v / c.top) * dt; if (T.t > 3) { c.lost += slow; if (c.brake) c.brakeT += slow; else if (c.hitAt && T.t - c.hitAt < 4) c.hitLost = (c.hitLost || 0) + slow; }
    if (oncoming(T.zone, c.lane) && Math.abs(dz) < 1 && T.zone === 'coast') { c.n = Math.min(1, c.n + .085 * dt); c.wrongT += dt; }
  }
  // The way ahead in one lane: seconds until you reach something.
  function clear(T, c, l) {
    let best = 9; const z = zOf(l);
    for (const q of T.cars) { if (q.wreck && !c.cop) continue; if (Math.abs(q.z - z) > 1.95 && !(q.sig && zOf(q.lane + q.sig) === z)) continue; const d = q.x - c.x, g = d - (q.len + c.len) / 2; if (d < -1) { if (g > -(q.len + c.len) - 1 && l !== c.lane && d > -(q.len + c.len) / 2 - .6) return -1; continue; } if (g < .8 && l !== c.lane) return -1; const t = Math.max(0, g) / Math.max(4, c.v - (q.wreck ? q.v : q.v)); if (t < best) best = t; }
    if (T.block && T.block.x > c.x && T.block.lanes.includes(l)) best = Math.min(best, (T.block.x - c.x - 4) / Math.max(8, c.v)); return best;
  }
  // The same thinking for your rival and for the police: look down each lane, weigh it, go one lane at a time.
  function think(T, c, dt, o) {
    if ((c.think -= dt) > 0) return; c.think = o.react * (.8 + rnd(T) * .5); if (rnd(T) < o.err) { c.think += .22; return; }
    const L = open_(T.zone), here = clear(T, c, c.lane); let best = c.lane, top = -9;
    for (const l of L) { const t = clear(T, c, l); if (t < 0) continue; const next = Math.max(...[l - 1, l + 1].filter(q => L.includes(q)).map(q => clear(T, c, q)), 0); let s = Math.min(t, 2.6) + .2 * Math.min(next, 2.6) - (t < .9 ? 1 : 0) - .22 * Math.abs(l - c.lane) - (oncoming(T.zone, l) ? o.wrong : 0) - (o.aim != null ? .5 * Math.abs(l - o.aim) : 0); if (s > top) { top = s; best = l; } }
    c.brake = false; if (best !== c.lane) { const d = Math.sign(best - c.lane); if (clear(T, c, c.lane + d) > .28) steer(T, c, d); else if (here < .8) c.brake = true; } else if (here < .8) c.brake = true;
    if (!c.cop && here > 1.5 && c.n >= NEED + (o.save || 0)) boost(T, c);
  }
  /* ---------- Contact ---------- */
  function hit(T, c, q) {
    const head = q.v < 0, dz = Math.abs(c.z - q.z), dx = q.x - c.x, before = c.v;
    if (c.cop) { c.wreck = 1; c.spin = (rnd(T) - .5) * 9; q.wreck = 1; q.v = Math.max(q.v, c.v * .5); q.spin = (rnd(T) - .5) * 7; T.downs++; T.ev.push({ k: 'copdown', x: c.x, z: c.z }); return; }
    // Turned into the side of somebody: you bounce back. Drove into the back of them: that is the expensive one.
    if (dz > 1.25 && Math.abs(zOf(c.lane) - c.z) > .3 && Math.abs(dx) < (c.len + q.len) / 2 - .5) { const l = c.lane; c.lane = c.was; c.was = l; c.v *= .84; c.inv = .3; c.n = Math.max(0, c.n - .06); c.scrape = (c.scrape || 0) + 1; T.ev.push({ k: 'scrape', me: !!c.me, x: c.x, z: (c.z + q.z) / 2 }); return; }
    c.hitAt = T.t; c.hits++; c.v = head ? 5 : Math.max(9, q.v * .62); c.nT = 0; c.n = Math.max(0, c.n - .12); c.inv = 1.15; c.chain = 0; q.wreck = 1; q.v = head ? -before * .1 : before * .8; q.spin = (rnd(T) - .5) * 8; q.z += c.z > q.z ? -.8 : .8; T.ev.push({ k: 'hit', me: !!c.me, head, x: c.x + 2, z: c.z });
  }
  function touch(T, c) {
    for (const q of T.cars) {
      const dx = q.x - c.x, dz = Math.abs(q.z - c.z), in_ = Math.abs(dx) < (c.len + q.len) / 2 - .15, tight = dz < (c.w + q.w) / 2 * .92;
      if (q.wreck && !c.cop) continue; if (in_ && tight && !(c.inv > 0)) { hit(T, c, q); q['p' + (c.me ? 1 : 2)] = 1; if (c.wreck) return; continue; }
      if (c.cop) continue; if (tight && dx > 0 && dx < 13 + (q.v < 0 ? 12 : 0)) { c.hot = q; c.hotT = .85; }
      const key = 'p' + (c.me ? 1 : 2); if (!q[key] && dx < -(c.len + q.len) / 2 + 1.5) { q[key] = 1; if (c.inv > 0 || q.wreck) continue; const close = dz < 2.75 || (c.hot === q && c.hotT > 0); if (close && c.v - q.v > 9) { c.near++; c.chain++; c.chainT = 3.2; const g = .13 + Math.min(4, c.chain) * .025; c.n = Math.min(1, c.n + g); T.ev.push({ k: 'near', me: !!c.me, n: c.chain, x: q.x, z: (q.z + c.z) / 2, head: q.v < 0 }); } }
    }
    const B = T.block; if (B && !(c.inv > 0) && Math.abs(B.x - c.x) < 3.2 && B.lanes.some(l => Math.abs(zOf(l) - c.z) < 2.3)) { if (c.cop) { c.wreck = 1; T.downs++; T.ev.push({ k: 'copdown', x: c.x, z: c.z }); return; } c.hitAt = T.t; c.hits++; c.v = 7; c.inv = 1.3; c.nT = 0; B.lanes = B.lanes.filter(l => Math.abs(zOf(l) - c.z) >= 2.3); T.ev.push({ k: 'hit', me: !!c.me, block: 1, x: c.x + 2, z: c.z }); }
  }
  // You and your rival, side by side.
  function lean(T, dt) {
    const a = T.me, b = T.op; if (!both(T)) return; T.shove = Math.max(0, T.shove - dt); const dx = b.x - a.x, near = Math.abs(dx) < 4.6;
    if (near && Math.abs(a.z - b.z) < 1.95) { const bump = c => { const l = c.lane; if (zOf(l) !== c.z && c.was !== l) { c.lane = c.was; c.was = l; } }; const mover = Math.abs(zOf(a.lane) - a.z) > Math.abs(zOf(b.lane) - b.z) ? a : b, other = mover === a ? b : a; if (Math.abs(dx) > 3.4) { const back = dx > 0 ? a : b, front = back === a ? b : a; if (back.v > front.v) { back.v = front.v * .97; if (T.t - (T.bumpT || 0) > .8) { T.bumpT = T.t; T.ev.push({ k: 'bump', x: (a.x + b.x) / 2, z: a.z }); } } }
      else { if (mover.shove && T.push) { const d = Math.sign(other.z - mover.z) || 1, to = other.lane + d; if (open_(T.zone).includes(to) && clear(T, other, to) > .35) { other.was = other.lane; other.lane = to; } other.v *= .9; other.n = Math.max(0, other.n - .1); T.push = 0; T.ev.push({ k: 'shoved', me: !!other.me, x: a.x, z: (a.z + b.z) / 2 }); } else { bump(mover); mover.v *= .95; if (T.t - (T.bumpT || 0) > .8) { T.bumpT = T.t; T.ev.push({ k: 'bump', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }); } } } }
    // Marcus looks across before he leans on you. That is your half second.
    if (b.shove && !T.shove && !T.eye && Math.abs(dx) < 3.6 && Math.abs(a.lane - b.lane) === 1 && T.t > 6 && rnd(T) < dt * 1.3) { T.eye = .65; T.ev.push({ k: 'eye' }); }
    if (T.eye) { T.eye -= dt; if (T.eye <= 0) { T.eye = 0; T.shove = 7; if (Math.abs(b.x - a.x) < 4.2 && Math.abs(a.lane - b.lane) === 1) { T.push = 1; b.was = b.lane; b.lane = a.lane; b.think = .5; setTimeout_(T); } } }
  }
  const setTimeout_ = T => { T.pushT = T.t + .6; };
  /* ---------- The police ---------- */
  function police(T, dt) {
    const me = T.me; if (T.copAt && T.t > T.copAt && T.sent > 0) { T.sent--; T.copAt = T.sent ? T.t + 6 : 0; T.cops.push(racer({ cop: 1, top: 47, acc: 17, steer: 13, brk: 30, v: me.v, x: me.x - 34, react: .28, err: .15, away: 0, road: me.road }, clamp(me.lane, 0, 2), me.x - 34)); T.ev.push({ k: 'cop', n: T.cops.length }); }
    let close = 0; for (let i = T.cops.length - 1; i >= 0; i--) {
      const c = T.cops[i]; if (c.wreck) { c.v *= Math.exp(-dt * 2); c.x += c.v * dt; c.yaw += c.spin * dt; c.spin *= Math.exp(-dt * 2); if (c.x < me.x - 60) T.cops.splice(i, 1); continue; }
      // They go for whoever is nearest. That does not have to be you.
      const op = both(T) && !T.op.busted ? T.op : null, q = op && Math.abs(op.x - c.x) + 4 < Math.abs(me.x - c.x) ? op : me, d = q.x - c.x; c.on = q.me ? 'me' : 'op';
      think(T, c, dt, { react: c.react, err: c.err, wrong: .5, aim: q.lane }); if (d > 6) c.top = 47 + clamp((d - 20) * .06, 0, 2.5); else if (d > -7) c.top = Math.max(14, q.v + (d > 0 ? 3 : -3)); else c.top = Math.max(12, q.v - 9);
      move(T, c, dt); touch(T, c); if (c.wreck) continue;
      if (Math.abs(c.z - q.z) < 1.9 && Math.abs(d) < 4.5) { const back = d > 0 ? c : q, front = d > 0 ? q : c; if (back.v > front.v) { const dv = back.v - front.v; back.v = front.v - 1.5; if (dv > 3 && !(c.ram > T.t)) { c.ram = T.t + 1.3; q.v *= back === q ? .8 : .9; q.lost += 0; T.ev.push({ k: 'ram', me: !!q.me, x: (c.x + q.x) / 2, z: q.z, front: back === q }); } } }
      c.away = d > 58 ? c.away + dt : 0; if (c.away > 1.2 || d > 150) { T.cops.splice(i, 1); T.shook++; T.ev.push({ k: 'lost' }); continue; }
      if (q === me && Math.abs(d) < 11) close++; if (q === op && Math.abs(d) < 9 && op.v < 27) { T.opB = (T.opB || 0) + dt * .5; if (T.opB > 1) { op.busted = true; op.done = 1e3; T.ev.push({ k: 'opbust' }); T.cops.splice(i, 1); } }
    }
    T.bust = clamp(T.bust + (close && me.v < 26 ? .32 + .12 * (close - 1) : -.4) * dt, 0, 1); if (T.bust >= 1) { T.busted = T.over = true; T.ev.push({ k: 'busted' }); }
  }
  /* ---------- The fork. Left goes through the docks, right goes over the bridge. ---------- */
  function fork(T) {
    const me = T.me, op = T.op; T.zone = me.road = me.lane <= 1 ? 'docks' : 'bridge'; T.cars = []; T.far = [0, 1, 2, 3, 4].map(i => me.x + 75 + i * 13); const L = open_(T.zone); me.lane = clamp(me.lane, L[0], L[L.length - 1]); me.was = me.lane;
    // The docks gate is narrow. A police car that is not right behind you misses it.
    if (T.zone === 'docks') T.cops = T.cops.filter(c => { const miss = me.x - c.x > 20 && rnd(T) < .75; if (miss) { T.shook++; T.ev.push({ k: 'missed' }); } return !miss; }); for (const c of T.cops) { c.road = me.road; c.lane = clamp(c.lane, L[0], L[L.length - 1]); }
    if (T.zone === 'bridge' && (T.cops.length || T.heat >= 35) && !T.practice) { const gap = Math.floor(rnd(T) * 4); T.block = { x: me.x + 480, lanes: [0, 1, 2, 3, 4].filter(l => l !== gap && l !== gap + 1), gap }; }
    T.ev.push({ k: 'road', to: T.zone });
  }
  function merge(T) { const docks = T.zone === 'docks'; T.zone = 'coast'; if (docks) { T.me.x += CUT; T.cops.forEach(c => { c.x += CUT; }); T.shift += CUT; } T.cars = []; T.block = null; T.far = [0, 1, 2, 3, 4].map(i => T.me.x + 70 + i * 13); T.me.road = ''; T.cops.forEach(c => { c.road = ''; }); T.ev.push({ k: 'merge' }); }
  function rival(T, dt) {
    const o = T.op; if (!o || o.done) return; if (!o.road && o.x >= FORK && o.x < MERGE - CUT) { o.road = rnd(T) < (T.cops.length ? .5 : 0) + o.road0 ? 'docks' : 'bridge'; T.ev.push({ k: 'oproad', to: o.road }); }
    if (o.road && o.road !== T.me.road) { const f = o.road === 'docks' ? .93 : .97; o.v += (o.top * f - o.v) * Math.min(1, dt * 1.5); o.x += o.v * dt; o.n = Math.min(1, o.n + .05 * dt); }
    else { const gap = T.me.x - o.x; think(T, o, dt, { react: o.react, err: o.err, wrong: o.wrong, save: 0 }); const t0 = o.top; o.top *= 1 + clamp(gap / 60, -1, 1) * .03; move(T, o, dt); o.top = t0; touch(T, o); }
    if (o.road && o.x >= MERGE - (o.road === 'docks' ? CUT : 0)) { if (o.road === 'docks') o.x += CUT; o.road = ''; o.past = 1; const L = 2; o.lane = o.was = L; o.z = zOf(L); }
    if (o.x >= LEN) { o.done = T.t; T.ev.push({ k: 'opdone' }); }
  }
  function step(T, dt) {
    if (T.over) return; T.t += dt; const me = T.me; move(T, me, dt); if (T.push && T.t > T.pushT) T.push = 0;
    if (T.zone === 'coast' && !T.forked && me.x >= FORK) { T.forked = 1; fork(T); } else if (T.zone !== 'coast' && me.x >= MERGE - (T.zone === 'docks' ? CUT : 0)) merge(T);
    if (T.t - (T.recT || 0) > .05) { T.recT = T.t; const R_ = T.rec = T.rec || []; R_.push({ t: T.t, me: { ...me, hot: null }, op: T.op && { ...T.op, hot: null }, cars: T.cars.filter(q => q.x > me.x - 20 && q.x < me.x + 130).map(q => ({ ...q })), cops: T.cops.map(q => ({ ...q, hot: null })), block: T.block, zone: T.zone, shift: T.shift, open: open_(T.zone).map(l => [l, Math.abs(l - me.lane) < 2 ? clear(T, me, l) : -1]) }); if (R_.length > 28) R_.shift(); }
    const h0 = me.hits; spawn(T); flow(T, dt); touch(T, me);
    if (me.hits > h0) keep(T); rival(T, dt); lean(T, dt); police(T, dt);
    if (me.x >= LEN && !me.done) { me.done = T.t; T.over = true; T.ev.push({ k: 'done' }); }
  }
  // Keep the crash that was easiest to avoid: the one where another lane was open for longest, about a second before.
  function keep(T) {
    const R_ = T.rec || [], at = R_[Math.max(0, R_.length - 20)]; if (!at || R_.length < 8 || T.zone !== at.zone) return; const o = at.open.filter(x => x[1] > 0 && x[0] !== T.me.lane).sort((a, b) => b[1] - a[1])[0], w = o ? Math.min(9, o[1]) : 0; T.crashN = (T.crashN || 0) + 1; if (T.crash && T.crash.w >= w) return;
    T.crash = { n: T.crashN, w, lane: w > 1.3 ? o[0] : -1, from: at.me.lane, to: T.me.lane, frames: R_.slice(-20).concat([{ ...R_[R_.length - 1], me: { ...T.me, hot: null }, cars: T.cars.filter(q => q.x > T.me.x - 20 && q.x < T.me.x + 130).map(q => ({ ...q })) }]) };
  }
  // Where the rival would finish, if you are first. Seconds.
  const theirs = T => !T.op ? 0 : T.op.busted ? T.t + 60 : T.op.done || T.t + (LEN - T.op.x) / 41;
  // One bot for you, used for odds and for testing.
  const auto = (T, dt, o) => think(T, T.me, dt, { react: .26, err: .16, wrong: .8, ...o });
  for (const k in WHO) { WHO[k].road0 = WHO[k].road; delete WHO[k].road; }
  root.Run = { create, step, steer, boost, auto, theirs, tune, units, odds, zOf, clear, open: open_, oncoming, LANE, LEN, FORK, MERGE, CUT, NEED, KIND, WHO };
  if (typeof module !== 'undefined') module.exports = root.Run;
})(typeof window !== 'undefined' ? window : globalThis);

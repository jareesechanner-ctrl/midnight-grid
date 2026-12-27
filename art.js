// Scenes: cameras, moving things, particles, driver tags and portraits. The renderer is gl.js, the models are models.js.
const Art = (() => {
  const M = Models, { Mesh, place, spin } = GL, mix = (a, b, t) => a + (b - a) * t, ease = (dt, k) => 1 - Math.exp(-dt * k), I = place(0, 0, 0), rnd = (a, b) => a + Math.random() * (b - a);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cityW = null, pierW = null, dyn = null, clock = 0;
  const bits = []; // particles
  const norm = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
  function puff(o) { if (bits.length < 260) bits.push({ vx: 0, vy: 0, vz: 0, life: 1, t: 0, size: .3, grow: 0, col: '#d6e2dc', m: 5, ...o }); }
  let inky = false; // ink scenes draw smoke as round puffs
  function particles(dt) {
    dyn.clear();
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i]; p.t += dt; if (p.t >= p.life) { bits.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y = Math.max(.02, p.y + p.vy * dt); p.z += p.vz * dt; const k = p.t / p.life, s = p.size + p.grow * k; if (inky && p.m === 5) { const e = Math.min(.95, s * .8) * (k > .6 ? (1 - k) / .4 : 1), c = p.col === '#5a6470' ? '#8d949a' : '#ebe8df'; dyn.cone(p.x, p.y, p.z, e * .34, e * .5, e * .3, c, 8).cone(p.x, p.y + e * .3, p.z, e * .5, e * .46, e * .28, c, 8).cone(p.x, p.y + e * .58, p.z, e * .46, e * .16, e * .26, c, 8); continue; } dyn.box(p.x, p.y, p.z, p.len || s, s, s, p.col, p.m === 5 ? 5 + Math.max(.05, .7 * (1 - k)) : p.m);
    }
  }
  const css = (cam, f, x, y, z) => { const v = cam.vp, X = v[0] * x + v[4] * y + v[8] * z + v[12], Y = v[1] * x + v[5] * y + v[9] * z + v[13]; return [(X * .5 + .5) * f.w * f.px, (.5 - Y * .5) * f.h * f.px]; };

  /* ---------- Street circuit ---------- */
  const COLORS = { LYL: ['#efe9d8', '#c42b1c'], VAN: ['#2dd4bf', '#14323a'], KIM: ['#f8c832', '#1d2b52'], VOS: ['#3553e0', '#f4eedf'], HAL: ['#5fae26', '#1f3a2a'], DUM: ['#9a3fd0', '#f8c832'], PRY: ['#9aa7b5', '#d9682a'], BRO: ['#ff8fc7', '#1b2027'], REI: ['#fd573f', '#1b2027'] };
  // Our two race cars. Paint is also the car's colour on the board, the map and the panels.
  const GRID = { REI: { num: 7, livery: 'plain', parts: {} }, BRO: { num: 5, livery: 'plain', parts: {} } }, ours = k => M.formula(COLORS[k][0], COLORS[k][1], GRID[k].num, GRID[k]);
  let bay = null, turn = -.42;
  function setGrid(k, o) {
    const s = JSON.stringify(o); if (GRID[k].sig === s) return; GRID[k] = { ...o, sig: s }; COLORS[k][0] = o.paint; COLORS[k][1] = o.trim;
    if (cityW) { cityW.cars[k].free(); cityW.cars[k] = ours(k).upload(); } if (bay) { bay[k].free(); bay[k] = ours(k).upload(); }
  }
  const NUM = { LYL: 11, VAN: 12, KIM: 13, VOS: 14, HAL: 15, DUM: 16, PRY: 17 }, RP = {};
  function setRivals(all) { for (const k in all) { const s = JSON.stringify(all[k]); if (RP[k] && RP[k].sig === s) continue; RP[k] = { ...all[k] }; Object.defineProperty(RP[k], 'sig', { value: s }); if (cityW) { cityW.cars[k].free(); cityW.cars[k] = M.formula(COLORS[k][0], COLORS[k][1], NUM[k], { parts: RP[k] }).upload(); } } }
  const spinBay = d => { turn += d; };
  function loadBay() {
    if (bay) return; for (const k in M.tyres) if (M.tyres[k].a) M.tyres[k].upload();
    bay = { room: Tuner.yard(), REI: ours('REI').upload(), BRO: ours('BRO').upload() };
  }
  // The street car stands in the same bay as the race cars, with nobody in front of it.
  function streetCar() { const s = JSON.stringify(myCar); if (bay.ssig === s) return bay.street; if (bay.street) bay.street.free(); bay.ssig = s; return bay.street = M.coupe({ ...myCar, wheels: 1 }).upload(); }
  function showcase(host, k, dt) {
    loadBay(); const st = k === 'street'; clock += dt; if (!calm) turn += dt * .16; const f = GL.fit(host, 0, 2), asp = f.w / f.h, hh = Math.max(11, 9.6 / asp), m = place(0, .06, 0, turn, st ? 3 : .92), room = place(0, 0, 0, 0, 3);
    GL.draw({ cam: GL.camera(0, 1.7 - hh * .6, 0, .38, .46, hh * asp, hh, 90), items: [[bay.room, room], ...(st ? [[streetCar(), m]] : [[bay[k], m], [M.tyres.M, m]])], points: [], spots: [], at: [0, 0, -4], shade: 34, ink: 1, shd: [.36, .33, .37], fog: [.84, .77, .65], sunDir: norm([-.52, .74, .5]), sunCol: [1, 1, 1], amb: [1, 1, 1], gnd: [1, 1, 1], wet: 0, tex: 3, refl: [0, 0, 0, 1], edge: .13, t: clock });
  }
  function loadCity() {
    if (cityW) return; cityW = M.city(); dyn = dyn || new Mesh(); cityW.cars = {}; for (const k in COLORS) cityW.cars[k] = GRID[k] ? ours(k).upload() : M.formula(COLORS[k][0], COLORS[k][1], NUM[k], { parts: RP[k] }).upload();
    for (const k in M.tyres) if (M.tyres[k].a) M.tyres[k].upload(); cityW.wreck = M.formula('#c9ced6', '#3a414c', 99).upload(); cityW.safety = M.coupe({ c: '#e9e4d6', stripe: '#fd573f', wheels: 1 }).upload();
    const r = M.seeded(3), b = new Mesh(); for (const [x, z] of [[4.4, 5], [4.4, -5], [-4.8, 5.2], [-4.8, -5.2], [6, 5.4], [-6.4, 5.4], [9.5, 0], [-9.6, 1]]) M.person(b, x, z, 2.9, r, 0, '#fd573f'); b.box(9.5, 3, 1.4, .3, .3, 4, '#d8d2c2').box(9.5, 2, 3.6, .4, 2.4, 2.4, '#44e2cd', 1); cityW.crew = b.upload();
  }
  const MID = [585, 165];
  const cam = { x: MID[0], z: MID[1], hh: 450 };
  const setTrack = id => { if (id === M.track) return; M.setTrack(id); if (cityW) for (const m of [cityW.mesh, ...Object.values(cityW.cars), cityW.wreck, cityW.safety, cityW.crew]) m.free(); cityW = null; };
  const resetCam = () => { cam.x = MID[0]; cam.z = MID[1]; cam.hh = 450; bits.length = 0; };
  function nightCity(o) {
    const near = o.hh < 120, pts = cityW.lights.length > 50 ? [...cityW.lights].sort((a, b) => Math.hypot(a[0] - o.x, a[2] - o.z) - Math.hypot(b[0] - o.x, b[2] - o.z)).slice(0, 50) : [...cityW.lights];
    return { points: [...(o.extra || []), ...pts], at: [o.x, 0, o.z], shade: near ? 150 : 980, soft: o.soft, lazy: !near, sunDir: norm([-.55, .72, .42]), sunCol: o.rain ? [.1, .14, .24] : [.36, .4, .62], amb: o.rain ? [.2, .24, .37] : [.38, .38, .58], gnd: o.rain ? [.15, .13, .24] : [.26, .2, .34], wet: o.rain ? 1 : .42, tex: near ? .9 : .45, rain: o.rain, refl: [.09, .11, .2, 1], edge: near ? 1.9 : 9, t: clock };
  }
  // Like place(), with the nose dipping under brakes and the body leaning out of the corner.
  function lean(x, y, z, turn, s, tilt, roll) { const C = Math.cos(turn), S = Math.sin(turn), c = Math.cos(tilt), t = Math.sin(tilt), R = Math.cos(roll), Q = Math.sin(roll), Y = [-C * t, c, -S * t], Z = [-S, 0, C]; return new Float32Array([C * c * s, t * s, S * c * s, 0, ...Y.map((v, i) => (v * R + Z[i] * Q) * s), 0, ...Z.map((v, i) => (v * R - Y[i] * Q) * s), 0, x, y, z, 1]); }
  const SPIN = -1, roadK = s => { const a = M.at(s), b = M.at(s + .002); return Math.hypot(b[0] - a[0], b[1] - a[1]) / (.002 * M.LEN); };
  // Where a car wants to be across the road: the racing line, unless it is in a fight.
  function lane(r, k) {
    // A precise driver hugs the ideal line lap after lap. A sloppy one misses the apex and wanders.
    const c_ = k.sk.corner, line = M.lineAt(k.s) * (.5 + .5 * c_) + (k.nerve - .5) * 1.4 + Math.sin(k.s * 74 + k.nerve * 9) * (1 - c_) * 3.4 + (k.calm < 35 && !k.act ? Math.sin(clock * 3.1 + k.nerve * 6) * 1.7 : 0); if (r.sc) return (k.nerve - .5) * 3 + Math.sin(k.s * 90 + k.nerve * 9) * 2.4;
    const f = k.actOn && r.cars.find(c => c.code === k.actOn), near = M.turnAt(k.s, 40) + M.turnAt(k.s) * 1.5, side = Math.abs(near) > .06 ? Math.sign(near) : k.nerve > .5 ? 1 : -1, p = 1 - k.actT / k.actD;
    if (!k._in || !k.act) k._in = side; const s = f && f._in && (k.act === 'cover' || k.act === 'beaten') ? f._in : k._in;
    switch (k.act) {
      case 'slip': return f && k.gu > .24 ? f._side : -s * 6.2;
      case 'bump': return f ? f._side + (p < .5 ? Math.sign(-s) * 1.6 : 0) : line; // nose into their rear corner
      case 'draft': return f && f._side !== undefined ? f._side + (f._side > 0 ? -3.7 : 3.7) : line; // beside the back wheel
      case 'train': return f && f._side !== undefined ? f._side : line;
      case 'diamond': return p < .42 ? -s * 8.4 : p < .74 ? s * 6.6 : -s * 6; // wide in, across, wide out
      case 'wet': return -s * 8.2;
      case 'dive': return s * 7;
      case 'outside': return -s * 7;
      case 'switch': return k.gu > .15 ? -s * 6.5 : s * 6.5;
      case 'dummy': return p < .35 ? s * 6 : p < .7 ? -s * 6 : line;
      case 'look': return p < .5 ? s * 5.5 : line;
      case 'cover': return p < .75 ? s * 5.4 : line;
      case 'beaten': return f && (f.act === 'outside' || f.act === 'slip') ? s * 3.4 : -s * 3.4; // holds their own lane, leaves a car's width
      case 'hold': return -s * 4.6 + (k.calm < 35 ? Math.sin(clock * 5 + k.nerve * 6) * .9 : 0); // stays alongside; an angry one leans on you
      case 'yield': return (f && f._side > 0 ? -1 : 1) * 8.4; // moves right off the line and opens the door
      case 'wait': return p < .45 ? -s * 6 : s * 5; // goes wide on purpose, then turns back underneath
      case 'dodge': return p < .62 ? -s * 8.8 : line; // jumps out of the way
      case 'slide': return p < .4 ? s * 2 : s * 7.2; // sideways to the apex, smoke off the rears
      case 'round': return f && f._side > 0 ? -7 : 7; // steers round a car in trouble
      case 'lock': return p < .6 ? (f ? s * 7.4 : -s * 6.4) : line;
      case 'wide': return p < .65 ? -s * 8.6 : line;
      case 'snap': return line - s * 2.5 * (1 - p);
    }
    // Close behind, tuck into the tow on a straight and shape up for the next corner.
    if (k.gu < .45) { const o = Sim.order(r), a = o[o.indexOf(k) - 1]; if (a && a._side !== undefined) return Math.abs(M.turnAt(k.s)) < .12 ? a._side + Math.sin(clock * 1.7 + k.nerve * 6) * 1.6 : line + Math.sin(clock * 2.1 + k.nerve * 6) * 1.2; }
    return line;
  }
  /* Solid cars. Positions are drawn a car length or a car width apart, never in between.
     To get past, a car has to move over first, and it is held behind until there is room. */
  const LONG = 16.4, WIDE = 7.5, EDGE = 9.6;
  function space(r, dt) {
    const run = Sim.order(r).filter(k => !k.fin && !k.out && !k._box); let prev = null;
    for (const k of run) {
      k._k = M.LEN * roadK(k.s); let to = 0;
      if (prev && k.s > .06) { const d = (prev.s - k.s) * k._k; if (d < 90) to = Math.min(95, d - Math.max(k.passOn === prev.code ? 0 : LONG, d * d / 90) + prev._packT); }
      k._packT = to; k._pack = mix(k._pack || 0, to, ease(dt, 3)); prev = k;
    }
    // True distance along the road between two cars as drawn, so tight corners count properly.
    const pos = k => M.at(k.s, k._side, k._pack), along = (f, k) => { const p = pos(f), q = pos(k), C = Math.cos(p[2]) + Math.cos(q[2]), S = Math.sin(p[2]) + Math.sin(q[2]), n = Math.hypot(C, S) || 1; return ((p[0] - q[0]) * C + (p[1] - q[1]) * S) / n; };
    for (let it = 0; it < 5; it++) for (let i = 0; i < run.length; i++) for (let j = i + 1; j < Math.min(run.length, i + 5); j++) {
      const f = run[i], k = run[j]; if ((f.s - k.s) * M.LEN > 60) break; const d = along(f, k), ad = Math.abs(d); if (ad >= LONG) continue;
      let g = k._side - f._side; const need = WIDE - Math.abs(g); if (need <= 0) continue;
      const duel = k.passOn === f.code || f.passOn === k.code, back = d > 0 ? k : f, deep = LONG - ad > 6;
      if (duel || deep) {
        const dir = g > .05 ? 1 : g < -.05 ? -1 : k.nerve > f.nerve ? 1 : -1, push = Math.min(need, deep ? 1.6 : dt * 6); let a = Math.max(-EDGE, Math.min(EDGE, k._side + dir * push / 2)), b = Math.max(-EDGE, Math.min(EDGE, f._side - dir * push / 2));
        const rest = push - (Math.abs(a - k._side) + Math.abs(b - f._side)); if (rest > 0) { if (Math.abs(a) >= EDGE) b = Math.max(-EDGE, Math.min(EDGE, b - dir * rest)); else a = Math.max(-EDGE, Math.min(EDGE, a + dir * rest)); }
        k._side = a; f._side = b;
      }
      if (!deep && Math.abs(k._side - f._side) < WIDE - .1) back._pack -= LONG - ad; else if (deep && WIDE - Math.abs(k._side - f._side) > .4) back._pack -= Math.min(LONG - ad, dt * 12);
    }
  }
  function circuit(host, r, o) {
    inky = false;     loadCity(); clock += o.dt; const f = GL.fit(host, 0), asp = f.w / f.h, me = Sim.meOf(r), close = o.close, where = {};
    for (const k of r.cars) {
      const fr = k.s - Math.floor(k.s), boxing = k.pitT > 0 || (k.pit && fr > .972) || (k.boxed > r.t); if (k.pitT > 0) k.boxed = r.t + 1.4;
      const want = boxing ? -26.5 : k.s < .05 ? (r.cars.indexOf(k) % 2 ? 5 : -5) : lane(r, k), was = k._side; k._side = was === undefined ? want : mix(was, want, ease(o.dt * (o.rate || 1), k.act ? 4.2 : 2.6)); if (was !== undefined && o.dt > 0) k._yaw = mix(k._yaw || 0, Math.max(-.3, Math.min(.3, (k._side - was) / o.dt / (o.rate || 1) * .022)), ease(o.dt, 9)); k._adv = mix(k._adv || 0, k.pitT > 0 && k.mine ? 44 : 0, ease(o.dt * (o.rate || 1), k.pitT > 0 ? 3 : 1.2)); k._box = boxing; }
    space(r, o.dt * (o.rate || 1));
    for (const k of r.cars) { if (k._box || k.fin || k.out) k._pack = mix(k._pack || 0, 0, ease(o.dt, 3)); where[k.code] = M.at(k.s, k._side, (k._adv || 0) + (k._pack || 0)); }
    const cr = o.crash, hit = cr && Math.min(1, cr.t / .75), wp = cr && M.at(cr.s - .011 * (1 - hit), mix(-3, 13, hit * hit)), mp = close && o.focus === 'crash' && cr ? wp : where[o.focus] || where[me.code], hh = close ? Math.max(39, 30 / asp) : Math.max(415, 760 / asp), tx = close ? mp[0] + Math.cos(mp[2]) * 13 : MID[0], tz = close ? mp[1] + Math.sin(mp[2]) * 13 : MID[1], e = ease(o.dt, close ? 7 : 3.5);
    cam.hh = Math.exp(mix(Math.log(cam.hh), Math.log(hh), ease(o.dt, 3.6))); cam.x = mix(cam.x, tx, e); cam.z = mix(cam.z, tz, e);
    const film = o.film && where[o.film.a] ? o.film : null, near = !!film || cam.hh < 120, dots = !film && cam.hh > 175, sc = film ? 1 : Math.min(3, Math.max(1, cam.hh / 88)), items = [[cityW.mesh, I]], spots = [], extra = [], beams = [];
    for (const k of r.cars) {
      if ((k.fin || k.out) && k !== me) continue; const [x, z, a] = where[k.code], C = Math.cos(a), S = Math.sin(a), acc = near && !k._box ? roadK(k.s + .004) - roadK(k.s - .001) : 0, pit_ = Math.max(-.07, Math.min(.035, acc * .32)) * (k.act === 'dive' || k.act === 'lock' ? 1.6 : 1), mt = lean(x, .1 + Math.abs(pit_) * 4, z, a + (k._yaw || 0) + (k._box ? 0 : -M.turnAt(k.s) * (k.mode === 'push' || k.mode === 'attack' ? .16 : .07)) * SPIN + (k.act === 'lock' ? Math.sin(k.actT * 7) * .16 : k.act === 'snap' ? Math.sin(k.actT * 8) * .42 * k.actT / k.actD : k.act === 'slide' ? Math.sin(Math.min(1, (1 - k.actT / k.actD) * 1.3) * Math.PI) * .62 * (k._in || 1) : 0), sc, pit_, k._box ? 0 : -M.turnAt(k.s) * .1);
      if (dots) { extra.push([x, 5, z, k === me ? 95 : 62, COLORS[k.code][0], k === me ? 2.4 : 1.5]); continue; }
      items.push([cityW.cars[k.code], mt], [M.tyres[k.tyre], mt]);
      if (k.pitT > 0) items.push([cityW.crew, place(x, .1, z, a, 1)]); else spots.push([x + C * 6, 1.6, z + S * 6, near ? r.rain ? 74 : 62 : 110, C, S, 1.8, .2]);
      // Rain: beams you can see in the air, and red tail lights in the spray.
      if (near && r.rain && !k._box) { extra.push([x - C * 9, 1.5, z - S * 9, 17, '#ff2010', 3.4]); beams.push(['b', x - C * 7.6 - S * 2, z - S * 7.6 + C * 2], ['b', x - C * 7.6 + S * 2, z - S * 7.6 - C * 2]); for (const [L, w, d] of [[26, 5, 5.2], [46, 9, 5.12]]) beams.push([[x + C * 7 - S * 1.6, 1.3, z + S * 7 + C * 1.6], [x + C * 7 + S * 1.6, 1.3, z + S * 7 - C * 1.6], [x + C * L + S * w, .7, z + S * L - C * w], [x + C * L - S * w, .7, z + S * L + C * w], d]); }
      if (k === me) extra.push([x, 1.4, z, near ? 17 : 60, COLORS[me.code][0], near ? 1.5 : 2.2]);
      if (near && !calm && k.pitT <= 0 && Math.hypot(x - cam.x, z - cam.z) < 110 && o.dt > 0) {
        if (r.rain) for (let i = 0; i < 3; i++) puff({ x: x - C * 9 + rnd(-2, 2), y: .5, z: z - S * 8 + rnd(-2, 2), vx: -C * 20 + rnd(-3, 3), vy: rnd(1, 5), vz: -S * 20 + rnd(-3, 3), life: rnd(.35, .75), size: .5, grow: 2.3, col: i ? '#8fa3b5' : '#a85a55', m: 5 });
        // Braking lights, locked wheels into a lunge, dirt off the kerb, and sparks when a car runs in the tow.
        const brake = !k._box && Math.abs(M.turnAt(k.s, 26)) > .28 && Math.abs(M.turnAt(k.s)) < .3, rear = k.act === 'snap' && k.actT > .8, late = k.act === 'dive' || k.act === 'lock' || k.act === 'dummy';
        if (brake) extra.push([x - C * 6, 1.6, z - S * 6, 9, '#ff2a1a', 2.2]);
        if ((brake && late) || (k.act === 'lock' && k.actT > .9)) for (const w of [-2.6, 2.6]) puff({ x: x + C * 3 - S * w, y: .4, z: z + S * 3 + C * w, vx: rnd(-2, 2), vy: rnd(1, 4), vz: rnd(-2, 2), life: rnd(.4, .8), size: .7, grow: 2.6, col: '#dfe6ea' });
        if (k.act === 'slide' || k.act === 'diamond' && k.actT > 1.6 || k.act === 'bump' && k.actT > 1.2) for (const w of [-2.6, 2.6]) for (let i = 0; i < 2; i++) puff({ x: x - C * 5 - S * w, y: .4, z: z - S * 5 + C * w, vx: rnd(-6, 6), vy: rnd(2, 7), vz: rnd(-6, 6), life: rnd(.6, 1.3), size: 1, grow: 4, col: '#e6ecef' });
        if (k.boost > 0) for (let i = 0; i < 3; i++) puff({ x: x - C * 7.6, y: 1.3, z: z - S * 7.6, vx: -C * rnd(26, 60) + rnd(-4, 4), vy: rnd(-1, 3), vz: -S * rnd(26, 60) + rnd(-4, 4), life: rnd(.08, .22), size: rnd(.5, 1.1), col: i ? '#5fd8ff' : '#f2fbff', m: 1 });
        if (rear) for (const w of [-2.6, 2.6]) puff({ x: x - C * 5 - S * w, y: .4, z: z - S * 5 + C * w, vx: rnd(-3, 3), vy: rnd(1, 5), vz: rnd(-3, 3), life: rnd(.5, .9), size: .8, grow: 2.8, col: '#dfe6ea' });
        if (Math.abs(k._side) > 6.4 && !k._box && Math.random() < .5) puff({ x: x - C * 5, y: .3, z: z - S * 5, vx: rnd(-4, 4), vy: rnd(2, 6), vz: rnd(-4, 4), life: .5, size: .5, grow: 1.8, col: '#8d7a5c' });
        if (k.gu < .45 && Math.abs(M.turnAt(k.s)) < .12 && !k._box) puff({ x: x + C * rnd(4, 12) + rnd(-3, 3), y: rnd(1, 4), z: z + S * rnd(4, 12) + rnd(-3, 3), vx: -C * 60, vy: 0, vz: -S * 60, life: .18, size: .16, col: '#cfeaf2', m: 1 });
        // The floor hits the road at full speed and throws sparks
        if (!k._box && !r.rain && Math.abs(M.turnAt(k.s)) < .1 && Sim.sectionAt(k.s).type === 'speed' && Math.sin(k.s * 160 + k.nerve * 40) > .55) for (let i = 0; i < 5; i++) puff({ x: x - C * 7 + rnd(-.6, .6), y: .3, z: z - S * 7 + rnd(-.6, .6), vx: -C * rnd(30, 70) + rnd(-9, 9), vy: rnd(1, 13), vz: -S * rnd(30, 70) + rnd(-9, 9), life: rnd(.12, .36), size: rnd(.2, .42), col: i % 3 ? '#ffb040' : '#fff0c0', m: 1 });
        if (k.slip < -.003) puff({ x: x - C * 6 + rnd(-1, 1), y: 1, z: z - S * 6 + rnd(-1, 1), vx: rnd(-3, 3), vy: rnd(4, 9), vz: rnd(-3, 3), life: rnd(.5, 1), size: .8, grow: 2.4, col: '#aab3bd' });
        if ((k.pass > 0 || k.mode === 'attack') && Math.random() < .6) puff({ x: x - C * 7, y: .3, z: z - S * 7, vx: -C * 46 + rnd(-14, 14), vy: rnd(4, 16), vz: -S * 46 + rnd(-14, 14), life: .34, size: .42, col: '#ffc45a', m: 1 });
      }
    }
    if (cr) {
      const turn = wp[2] + hit * 2.5 + (cr.t > .75 ? Math.min(.35, (cr.t - .75) * .6) : 0); if (!dots) items.push([cityW.wreck, place(wp[0], .1, wp[1], turn, sc)], [M.tyres.M, place(wp[0], .1, wp[1], turn, sc)]);
      extra.push([wp[0], 5, wp[1], near ? 34 : 60, Math.sin(clock * 10) > 0 ? '#ffb020' : '#ff4a2a', near ? 1.6 : 2.4]); cr.t += o.dt;
      if (near && !calm && o.dt > 0) {
        if (cr.t < 1.15) for (let i = 0; i < 5; i++) puff({ x: wp[0], y: .6, z: wp[1], vx: rnd(-26, 26), vy: rnd(4, 26), vz: rnd(-26, 26), life: rnd(.25, .6), size: .4, col: i % 2 ? '#ffc45a' : '#ff7a3a', m: 1 });
        if (cr.t > .1) puff({ x: wp[0] + rnd(-3, 3), y: 1.5, z: wp[1] + rnd(-3, 3), vx: rnd(-2, 2), vy: rnd(5, 10), vz: rnd(-2, 2), life: rnd(1, 1.9), size: 1.2, grow: 3.4, col: '#8a93a0' });
      }
    }
    if (r.sc && !dots) { const lead = Sim.order(r)[0], p = M.at(lead.s + .013, 0); items.push([cityW.safety, place(p[0], .1, p[1], p[2], 2.8 * Math.min(sc, 1.6))]); extra.push([p[0], 6, p[1], 60, Math.sin(clock * 12) > 0 ? '#ffb020' : '#7a4a10', 2.4]); }
    particles(o.dt); for (const b of beams) if (b[0] === 'b') dyn.box(b[1], 1.5, b[2], 1.1, .9, 1.1, '#ff3a24', 1); else dyn.quad(b[0], b[1], b[2], b[3], '#fff2c4', b[4]); if (r.sc && !dots) { const p = M.at(Sim.order(r)[0].s + .013, 0); dyn.box(p[0], 3.9, p[1], 2, .8, 2, '#ffb020', 1); } items.push([dyn.upload(true), I]);
    let c = GL.camera(cam.x, 3, cam.z, M.YAW, M.PITCH, cam.hh * asp, cam.hh, 2400, cam.hh * 2 / f.h), vx = cam.x, vz = cam.z, vh = cam.hh;
    // The film camera: down at bumper height, framing both cars, creeping in, shaking with the speed.
    if (film) {
      const A = where[film.a], B = where[film.b] || A, far = Math.hypot(A[0] - B[0], A[1] - B[1]), u = Math.min(1, film.t / film.dur), w = Math.PI / 2 - A[2]; film._w = film._w === undefined ? w : film._w + Math.atan2(Math.sin(w - film._w), Math.cos(w - film._w)) * ease(o.dt, 5);
      const want = Math.max(asp > 1.2 ? 14.5 : 19, (Math.min(far, 60) * .55 + 17) / Math.max(1, asp * .9)) * 1.18; film._h = film._h === undefined ? want : mix(film._h, want, ease(o.dt, 4)); const sh = o.dt > 0 ? (film.hit || 0) * .7 : 0, to = far > 60 ? 0 : .5; film._q = film._q === undefined ? to : mix(film._q, to, ease(o.dt, 3)); film._x = A[0] + (B[0] - A[0]) * film._q * (far > 60 ? 60 / far : 1); film._z = A[1] + (B[1] - A[1]) * film._q * (far > 60 ? 60 / far : 1); if (film.hit) film.hit = Math.max(0, film.hit - o.dt * 1.6);
      vx = film._x; vz = film._z; vh = film._h; c = GL.camera(vx + rnd(-sh, sh), 2.6 + rnd(-sh, sh), vz + rnd(-sh, sh), film._w + film.yaw + film.pan * u, film.pitch, vh * asp, vh, 700, 0, 420); film.cut = [vx, vz, Math.sin(film._w + film.yaw), Math.cos(film._w + film.yaw)];
    }
    GL.draw({ ...nightCity({ x: vx, z: vz, hh: film ? 60 : cam.hh, rain: r.rain, extra, soft: true }), cam: { ...c, span: near ? 190 : 1200 }, items, spots, cut: film && film.cut, sky: !!film, pan: film ? film._w * 160 : 0 });
    tags(host, r, where, c, f, near, sc, dots, wp, film);
  }
  const SCOL = { speed: '#44e2cd', tight: '#ff8d7a', sweep: '#c9a7ff', cobble: '#e0a15a', canal: '#62b6ff' };
  const dark = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 120; };
  // What each driver is doing, in a word, over the car. Fights first, then mood.
  const SAYS = { cover: 'Shuts the door', hold: 'Holding on', yield: 'Lets them go', wait: 'Waits to cut back', dive: 'Dives inside', slip: 'In the tow', outside: 'Round the outside', switch: 'Cuts under', round: 'Goes round', lock: 'Locks up', wide: 'Runs wide', snap: 'Slides', slide: 'Slides it in', dummy: 'Fakes a move', dodge: 'Gets out of the way' };
  const saying = (r, k) => { if (k._mv && k._mv.t > performance.now()) return k._mv.n; if (k.act && k.actT > 0 && SAYS[k.act]) return k.fail && k.pass < 1.5 ? 'No room' : SAYS[k.act]; if (r.aim && r.aim.by === k.code) return 'Aiming, not racing'; if (k.look) return 'Under review'; if (k.help > 0) return 'Helping the team'; if (k.inv) return 'Under review'; const o = Sim.order(r), i = o.indexOf(k), f = o[i - 1]; if (f && k.gu < .5) { const g = (r.riv[k.code + f.code] || 0); if (g >= 2) return 'Wants revenge'; if (k.calm < 35) return 'Losing patience'; } return k.calm < 22 ? 'Seeing red' : ''; };
  function tags(host, r, where, c, f, near, sc, dots, wp, o_) {
    const box = host.querySelector('.tags'); if (!box) return; const ord = Sim.order(r); box.classList.toggle('far', dots);
    if (!box._t) { box._t = {}; for (const k of r.cars) { const d = document.createElement('div'); d.className = 'tag' + (k.mine ? ' mine' : ''); d.style.setProperty('--c', COLORS[k.code][0]); d.style.setProperty('--on', dark(COLORS[k.code][0]) ? '#0b1017' : '#fff'); d.innerHTML = `<b></b><i style="background:${COLORS[k.code][0]}"></i><span>${Sim.TAG[k.code] || k.code}</span><em></em>`; box.append(d); box._t[k.code] = d; } }
    ord.forEach((k, i) => { const d = box._t[k.code], [x, z] = where[k.code], p = css(c, f, x, dots ? 1 : near ? 8 : 9 * sc, z), off = k.fin || k.out || p[0] < 20 || p[0] > f.W - 20 || p[1] < 24 || p[1] > f.H; d.hidden = !!off || !!(o_ && k.code !== o_.a && k.code !== o_.b); if (d.hidden) return; d.firstChild.textContent = i + 1; { const w = o_ && o_.n ? o_.n[k.code] : Sim.TAG[k.code] || k.code, q = d.children[2]; if (q.textContent !== w) q.textContent = w; } { const w = dots || o_ ? '' : saying(r, k), hot = k.calm < 35, e = d.lastChild; if (e.textContent !== w) e.textContent = w; d.classList.toggle('hot', hot); d.classList.toggle('mvd', !!w && !!k._mv && k._mv.n === w); } { const st = ['lock', 'wide', 'snap'].includes(k.act) ? 'err' : k.passOn ? 'att' : k.act === 'cover' || (k.mode === 'block' && k.gb < .45) ? 'def' : k.mode === 'attack' && k.gu < .5 ? 'att' : ''; if (d.dataset.st !== st) d.dataset.st = st; } d.style.transform = `translate(${Math.round(p[0])}px,${Math.round(p[1])}px) translate(-50%,${dots ? '-50%' : '-100%'})`; d.style.zIndex = k.me ? 9 : 8 - i; });
    if (!box._s) { box._s = Sim.SECTIONS.map((q, i) => { const d = document.createElement('div'), a = i ? Sim.SECTIONS[i - 1].dist : Sim.SECTIONS.at(-1).dist - 1; d.className = 'sect'; d.textContent = q.name; d.style.setProperty('--c', SCOL[q.type]); d._p = M.atD((a + q.dist) / 2 + [0, .01, 0, 0, 0, 0][i], 0); box.append(d); return d; }); }
    box._s.forEach((d, i) => { d.hidden = !dots; if (dots) { const p = css(c, f, d._p[0], 0, d._p[1]), dy = [40, 0, -48, -46, 0, 0][i], dx = [120, -20, 40, -190, 40, 62][i]; d.style.transform = `translate(${Math.round(p[0] + dx)}px,${Math.round(p[1] + dy)}px) translate(-50%,-50%)`; } });
    if (!box._w) { box._w = document.createElement('div'); box._w.className = 'crash'; box._w.textContent = '!'; box.append(box._w); } box._w.hidden = !wp || !dots; if (wp && dots) { const p = css(c, f, wp[0], 1, wp[1]); box._w.style.transform = `translate(${Math.round(p[0])}px,${Math.round(p[1])}px) translate(-50%,-50%)`; }
  }
  // The city as a story map, with character pins that follow their places.
  function map(host, now, dt) {
    loadCity(); dyn = dyn || new Mesh(); clock += dt; const f = GL.fit(host, 0), asp = f.w / f.h, hh = Math.min(900, Math.max(455, 800 / asp)), x = 600 + Math.sin(now * .11) * 26, z = 330 + Math.cos(now * .09) * 14, items = [[cityW.mesh, I]], extra = [], spots = [];
    ['LYL', 'VAN', 'KIM', 'VOS', 'HAL', 'BRO'].forEach((k, i) => { const p = M.at(now * .035 - i * .02 - (i === 5 ? .3 : 0)), m = place(p[0], .1, p[1], p[2], 3.6); items.push([cityW.cars[k], m], [M.tyres.M, m]); spots.push([p[0], 2, p[1], 120, Math.cos(p[2]), Math.sin(p[2]), 3, .2]); });
    const c = GL.camera(x, 0, z, M.YAW, M.PITCH, hh * asp, hh, 2600, hh * 2 / f.h); GL.draw({ ...nightCity({ x, z, hh, extra }), cam: { ...c, span: 1300 }, items, spots });
    host.querySelectorAll('.pin').forEach(p => { const [X, Y] = css(c, f, +p.dataset.x, +p.dataset.y, +p.dataset.z); p.style.transform = `translate(${Math.round(Math.max(52, Math.min(f.W - 52, X)))}px,${Math.round(Y)}px) translate(-50%,-100%)`; });
  }

  /* ---------- Pier 9 drag strip ---------- */
  const ZM = 1.75, ZO = -1.85;
  function loadPier() {
    if (pierW) return; dyn = dyn || new Mesh(); pierW = { road: [0, 1, 2].map(M.pier), shore: M.shore(), spare: M.coupe({ c: '#8a7f70', lower: '#4a3a30' }).upload() }; setCar(myCar); setOpp(oppCar);
  }
  // The player's street car and tonight's opponent, rebuilt whenever the garage changes them.
  let myCar = { c: '#fd573f', hood: '#1b1e25', num: '05', lower: '#1b1e25', stripe: '#f4eedf', rim: '#e8c25a', glow: '#ff3f7a' }, oppCar = { c: '#2f9c86', lower: '#17443e', fast: 1, wing: 1, stripe: '#f4eedf', rim: '#e8ecec', glow: '#44e2cd' };
  function setCar(o) { myCar = { ...myCar, ...o }; if (!pierW) return; pierW.me = M.coupe(myCar).upload(); pierW.rimMe = M.rim(myCar.rim || '#c9d0d4').upload(); }
  function setOpp(o) { oppCar = { ...oppCar, ...o }; if (!pierW) return; pierW.op = M.coupe(oppCar).upload(); pierW.rimOp = M.rim(oppCar.rim || '#e8ecec').upload(); }
  const dc = { x: 0, hh: 3.9, kick: 0 };
  // d: { me, op, lights, revs, now, cheer }. o: { meet, cx, hh } for the parked story view.
  function strip(host, d, o = {}) {
    inky = true;     loadPier(); const dt = d.dt || .016; clock += dt; const f = GL.fit(host, 0, 1.5), asp = f.w / f.h, me = d.me, op = d.op, go = me.launched && !me.done;
    const gap = S => Math.max(-7, Math.min(7, S)), want = o.meet ? o.cx : me.x + 1.4 + Math.min(2.6, me.v * .05) + gap((op.x - me.x) * .32), base = o.hh || 3.9, hh = Math.max(base, 3.6 / asp) + (go ? Math.min(.75, me.v * .012) : 0);
    dc.x = Math.abs(want - dc.x) > 30 ? want : mix(dc.x, want, ease(dt, 9)); dc.hh = Math.abs(hh - dc.hh) > 3 ? hh : mix(dc.hh, hh, ease(dt, 3)); dc.kick = Math.max(0, dc.kick - dt * 2.4); if (me.nitroT > 0) dc.kick = Math.max(dc.kick, .35); if (d.punch) { dc.kick = Math.max(dc.kick, d.punch); d.punch = 0; }
    const shake = calm ? 0 : dc.kick * .11, cx = dc.x + rnd(-shake, shake), cy = (o.meet ? .95 : 1.95) + rnd(-shake, shake), items = [], points = [], spots = [], at = Math.round(dc.x / M.CH);
    for (let i = at - 1; i <= at + 1; i++) { items.push([pierW.road[((i % 3) + 3) % 3], place(i * M.CH, 0, 0)]); for (const q of [-12, 12]) points.push([i * M.CH + q, 4.6, -3.2, 11, '#ffcf8a', 1.25]); points.push([i * M.CH + 1, 3.6, -9.6, 10, ['#ff4fa0', '#ffb45a', '#44e2cd'][((i % 3) + 3) % 3], 1.3]); }
    items.push([pierW.shore, place(dc.x * .93 + 6, 0, 0)]);
    const auto = (c, z, body, rim, glow, revs) => {
      const lean = c.launched && c.shiftT <= 0 && !c.done ? Math.max(0, .05 - c.t * .012) + (c.nitroT > 0 ? .03 : 0) : revs > .6 ? Math.sin(clock * 60) * .004 : 0, a = c.x / .34; items.push([body, place(c.x, .02 + lean * .8, z, 0, 1, lean)]); for (const x of [-1.3, 1.32]) for (const s of [-1, 1]) items.push([rim, spin(c.x + x, .35, z + s * .77, x < 0 && c.launched && c.t < .9 && c.q < 1 ? clock * 70 : a)]);
      spots.push([c.x + 2, .6, z - .5, 13, 1, 0, .3, .1], [c.x + 2, .6, z + .5, 13, 1, 0, .3, .1]); points.push([c.x + .9, .12, z, 2.3, glow, 2.3], [c.x - .9, .12, z, 2.3, glow, 2.3], [c.x - 2.7, .6, z, 1.7, '#ff2a1a', 1]);
      const burn = c.launched ? c.t < (c.q < 1 ? 1.5 : .7) || c.spin : revs > .8; if (burn && !calm) for (let i = 0; i < 3; i++) puff({ x: c.x - 1.4 + rnd(-.2, .1), y: .1, z: z + (i % 2 ? .8 : -.8) + rnd(-.15, .15), vx: rnd(-2.6, -.4), vy: rnd(.3, 1.2), vz: rnd(-.4, .4), life: rnd(.6, 1.2), size: .14, grow: .75, col: i ? '#cfd8dc' : '#8b98a4' });
      if (c.nitroT > 0) { points.push([c.x - 2.6, .4, z, 4.4, '#5fd8ff', 2.8]); for (let i = 0; i < 5; i++) puff({ x: c.x - 2.2, y: .26, z: z + .43 + rnd(-.05, .05), vx: c.v * .55 - rnd(1, 7), vy: rnd(-.2, .4), life: rnd(.08, .2), size: .17, grow: -.12, col: ['#eafcff', '#68d4f3', '#3f7bff'][i % 3], m: 1 }); }
      if (c.shiftT > .1 && !calm) for (let i = 0; i < 3; i++) puff({ x: c.x - 2.2, y: .26, z: z + .43, vx: c.v * .8 - rnd(1, 4), vy: rnd(0, .6), life: .16, size: .15, col: '#ffb045', m: 1 });
    };
    auto(op, ZO, pierW.op, pierW.rimOp, oppCar.glow || '#44e2cd', o.meet ? 0 : d.lights > 0 ? .7 : 0); auto(me, ZM, pierW.me, pierW.rimMe, myCar.glow || '#ff3f7a', o.meet ? 0 : d.revs);
    if (go && me.v > 26 && !calm) for (let i = 0; i < 2; i++) puff({ x: dc.x + 9 + rnd(0, 4), y: rnd(.3, 4.4), z: rnd(2.4, 5), vx: -me.v * .35, life: .34, size: .02, len: rnd(.7, 2.2), col: i ? '#7fe8dc' : '#ffe2b0', m: 1 });
    particles(dt); const Z = -.05, B = (x, y, z, w, h, q, c, m) => dyn.box(x, y, z, w, h, q, c, m);
    if (dc.x < 40) { const X = 3.4; B(2.45, .005, 0, .14, .02, 7.4, '#f4eedf'); B(X, 0, Z, .1, 1.1, .1, '#30353d'); B(X, 1.05, Z, .3, 1.5, .2, '#0d1015'); ['#ffb020', '#ffb020', '#ffb020', '#3cf08a'].forEach((c, i) => { const lit = i < 3 ? d.lights > i && d.lights < 4 : d.lights === 4; B(X, 2.24 - i * .34, Z + .12, .2, .2, .04, lit ? c : '#2b323c', lit ? 1 : 0); }); if (d.lights) points.push([X, 1.6, 1, 4, d.lights === 4 ? '#3cf08a' : '#ffb020', 2]); }
    const E = Sim.DRAG.length + 2.3; if (Math.abs(E - dc.x) < 30) { for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) B(E + j * .4, .006, -3.8 + i * .4, .4, .02, .4, (i + j) % 2 ? '#f4eedf' : '#14181f'); for (const z of [-4.2]) B(E, 0, z, .24, 5.4, .24, '#30353d'); B(E + 2.4, 4.1, -4.2, 5, 1.2, .24, '#10141b'); dyn.text('FINISH', E + .5, 4.4, -4.05, .16, '#fd573f'); points.push([E + 2, 4, -2.8, 9, '#fd573f', 1.8]); }
    items.push([dyn.upload(true), I]); const R = 90, c = GL.camera(cx, cy, 0, .3, .125, dc.hh * asp, dc.hh, R);
    GL.draw({ cam: c, items, points, spots, at: [dc.x, 0, -3], shade: 17, ink: 2, shd: [.42, .36, .54], sunDir: norm([-.45, .62, .5]), sunCol: [.78, .7, .84], amb: [.42, .36, .56], gnd: [.36, .22, .34], wet: .95, tex: 15, refl: [.34, .16, .26, 1], edge: .05, sky: true, pan: dc.x * .5, t: clock, cheer: d.cheer ? .16 : .035, flash: d.flash || 0 }); d.flash = Math.max(0, (d.flash || 0) - dt * 2);
  }
  const idle = (x, on) => ({ ...Sim.dragCar(1), x, launched: false, done: !on });
  const meetD = { me: idle(-1.6), op: idle(1.7), lights: 0, revs: 0, cheer: false };
let gas = null, deck = null;
  const meet = (host, now, dt) => {
    loadPier(); const up = /\bdeck\b/.test(host.parentNode.className), lot = up ? deck || (deck = Tuner.carpark()) : gas || (gas = Tuner.station()); clock += dt; const f = GL.fit(host, 0, 2), asp = f.w / f.h, side = asp > 1.1 && host.clientWidth > 1000 && !!host.parentNode.querySelector('.dlg.menu'), hh = side ? up ? 6.6 : 5.2 : Math.max(up ? 5.1 : 3.9, 5 / asp), sway = calm ? 0 : Math.sin(now * .12) * .05, wide = asp > 1.1, items = [[lot, I]];
    for (const [x, z, t, body, rm] of [[-2.2, 1.3, .1, pierW.op, pierW.rimOp], [2.72, 1.1, -.12, pierW.me, pierW.rimMe]]) { items.push([body, place(x, .02, z, t)]); for (const q of [-1.3, 1.32]) for (const s of [-1, 1]) { const C = Math.cos(t), Q = Math.sin(t); items.push([rm, spin(x + q * C - s * .78 * Q, .365, z + s * .78 * C + q * Q, -.4)]); } }
    GL.draw({ cam: GL.camera((wide ? .3 : 0) + (side ? hh * asp * .42 : 0), up && wide ? 1.9 : side ? .9 : 1.3 - hh * (wide ? .12 : .3), -.6, .34 + sway, .5, hh * asp, hh, 60), items, points: [], spots: [], at: [0, 0, -2], shade: 13, ink: 1, shd: up ? [.38, .4, .44] : [.34, .34, .48], fog: [.35, .4, .48], sunDir: norm([.42, .8, .42]), sunCol: [.96, .97, 1.02], amb: [1, 1, 1], gnd: [1, 1, 1], wet: 0, tex: 3, refl: [0, 0, 0, 1], edge: .045, t: clock });
  };

  /* ---------- The traffic run ---------- */
  let rw = null; const cz = { z: 0, k: 0, fov: .92, up: 0, sh: 0 };
  function loadRoad() {
    if (rw) return; dyn = dyn || new Mesh(); const P = ['#c9ced6', '#7a3f9a', '#2f7fb8', '#3a3f4a', '#d98a10', '#8c1f2e'], B = ['kite', 'brick', 'halo', 'swallow', 'brick', 'kite'];
    rw = { seg: { coast: [0, 1].map(v => M.street('coast', v)), docks: [0, 1].map(v => M.street('docks', v)), bridge: [0, 1].map(v => M.street('bridge', v)) }, gate: M.gate(), cop: M.patrol(), car: P.map((c, i) => M.coupe({ c, wheels: 1, body: B[i], wing: 0 }).upload()), taxi: [M.coupe({ c: '#ffc53a', lower: '#14181f', wheels: 1, body: 'brick', wing: 0, livery: 'line' }).upload()], pickup: ['#a5401e', '#2f6b84', '#d8d2c2'].map(c => M.lorry('pickup', c)), van: ['#e4e0d4', '#345c86', '#4a7a5a'].map(c => M.lorry('van', c)), truck: ['#c9b78f', '#7a3226'].map(c => M.lorry('truck', c)), bus: ['#2f8a58', '#c42b1c'].map(c => M.lorry('bus', c)) };
  }
  // o: { dt, above, jolt }. Behind the car by default; above looks down on the road.
  function road(host, T, o) {
    inky = true;     loadRoad(); loadPier(); const dt = o.dt, me = T.me, op = T.op, f = GL.fit(host, 0, 1.5), asp = f.w / f.h; clock += dt; if (o.jolt) { cz.k = Math.max(cz.k, o.jolt); o.jolt = 0; } if (o.first) { bits.length = 0; cz.z = me.z; cz.k = 0; cz.up = o.above ? 1 : 0; cz.sh = 0; o.first = 0; } if (T.shift !== cz.sh) { cz.sh = T.shift; bits.length = 0; }
    cz.k = Math.max(0, cz.k - dt * 2.2); cz.z = mix(cz.z, me.z, ease(dt, 5)); cz.up = mix(cz.up, o.above ? 1 : 0, ease(dt, 4)); cz.fov = mix(cz.fov, me.nT > 0 && !calm ? 1.12 : .92, ease(dt, 4));
    const u = cz.up, sk = calm ? 0 : cz.k * .3, wide = Math.max(1, 1.02 / asp), X = me.x, dist = mix(11.5, 7, u) * (1 + (wide - 1) * .8), hi = mix(6.6, 27, u) * (1 + (wide - 1) * .75), zc = cz.z * mix(.72, .45, u), eye = [X - dist + rnd(-sk, sk), hi + rnd(-sk, sk), zc + rnd(-sk, sk)], cam = GL.chase(eye, [X + mix(17, 11, u), 0, zc * .96], cz.fov * mix(1, .95, u), asp, 1, 230), items = [], points = [], spots = [], dyn2 = [];
    const S = M.SEG, at = Math.floor(X / S), R_ = Run, end = T.zone === 'docks' ? R_.MERGE - R_.CUT : R_.MERGE, zoneAt = i => { const x = i * S; if (x < R_.FORK) return 'coast'; if (!T.forked) return ''; if (T.zone === 'coast' || x >= end) return 'coast'; return T.zone; };
    for (let i = at - 1; i <= at + 4; i++) { const z = zoneAt(i); if (!z || (T.forked && X >= R_.FORK && x_(i) < R_.FORK && X - x_(i) > S)) continue; items.push([rw.seg[z][((i % 2) + 2) % 2], place(i * S, 0, 0)]); const x = i * S; if (i < at + 4) { if (z === 'coast') points.push([x + 6, 6.2, -7, 15, '#ffcf8a', 1.2], [x + 30, 6.2, 7, 15, '#ffcf8a', 1.2], [x + 20, 3.4, -11, 10, i % 2 ? '#ff5b8f' : '#4fe6c6', 1.2]); else if (z === 'docks') points.push([x + 12, 8, 5, 17, '#ffb45a', 1.4], [x + 36, 8, 5, 17, '#ffb45a', 1.4]); else points.push([x + 14, 6.2, -7, 16, '#ffd9a0', 1.2], [x + 38, 6.2, 7, 16, '#ffd9a0', 1.2]); } }
    function x_(i) { return i * S; }
    if (!T.forked && R_.FORK - X < 235) items.push([rw.gate, place(R_.FORK, 0, 0)]);
    if (o.lane >= 0) for (let i = 0; i < 26; i++) dyn2.push([X - 6 + i * 4 - (X % 4), R_.zOf(o.lane)]);
    const beams = (c, d = 1) => spots.push([c.x + d * 2, .7, c.z - .5, 26, d, 0, .3, .12], [c.x + d * 2, .7, c.z + .5, 26, d, 0, .3, .12]);
    for (const q of T.cars) { if (q.x - X > 225 || q.x - X < -30) continue; const set = rw[q.k], m = set[q.c % set.length]; items.push([m, place(q.x, .02, q.z, (q.v < 0 && !q.wreck ? Math.PI : 0) - q.yaw * -1, 1)]); if (q.v < 0 && q.x - X < 90 && points.length < 34) points.push([q.x - 4, .7, q.z, 6, '#fff2cc', 1]); }
    dyn.clear(); particles(dt); const B = (x, y, z, w, h, d, c, m = 1) => dyn.box(x, y, z, w, h, d, c, m);
    for (const [x, z] of dyn2) B(x, .05, z, 2.6, .05, 2.4, '#4fe6c6'); if (dyn2.length) points.push([X + 14, 1.5, R_.zOf(o.lane), 12, '#4fe6c6', 2]);
    for (const q of T.cars) if (q.sig && Math.floor(clock * 6) % 2 && q.x - X < 90) { const z = q.z + q.sig * q.w * .45; B(q.x - q.len / 2 - .06, .7, z, .16, .34, .4, '#ffb020'); B(q.x + q.len / 2, .7, z, .16, .34, .4, '#ffb020'); points.push([q.x - q.len / 2 - .6, .8, z, 3, '#ffb020', 1.6]); }
    const flame = (c, col) => { for (let i = 0; i < 4; i++) puff({ x: c.x - 2.3, y: .34, z: c.z + (i % 2 ? .45 : -.45), vx: c.v * .6 - rnd(1, 8), vy: rnd(-.1, .4), life: rnd(.08, .2), size: .26, grow: -.14, col: ['#eafcff', '#68d4f3', '#3f7bff', '#ff7a3a'][i], m: 1 }); points.push([c.x - 3, .5, c.z, 6, col, 2.4]); };
    const car = (c, mesh, glow, rim, rm) => { if (!mesh) return; const blink = c.inv > 0 && Math.floor(clock * 14) % 2 && !calm; if (!blink || !c.me) items.push([mesh, place(c.x, .02, c.z, c.yaw || 0, 1, c.nT > 0 ? .02 : 0)]); if (!blink || !c.me) for (const x of [-1.3, 1.32]) for (const s of [-1, 1]) { const C = Math.cos(c.yaw || 0), Q = Math.sin(c.yaw || 0); items.push([rm, spin(c.x + x * C - s * .77 * Q, .35, c.z + s * .77 * C + x * Q, c.x / .34)]); } points.push([c.x, .15, c.z, 3.4, glow, 2]); if (c.brake) { points.push([c.x - 2.8, .7, c.z, 4, '#ff2a1a', 2]); } if (c.nT > 0) flame(c, '#5fd8ff'); };
    beams(me); car(me, pierW.me, myCar.glow || '#ff3f7a', 0, pierW.rimMe); const same = op && !op.busted && op.road === me.road; if (same && Math.abs(op.x - X) < 210) { beams(op); car(op, pierW.op, oppCar.glow || '#44e2cd', 0, pierW.rimOp); { const y = 2.7 + Math.sin(clock * 5) * .15, q = op.x + u * 4.2; if (op.x > X + 1) dyn.cone(q, y, op.z, .02, .4, .6, '#ffc53a', 4, 1); } }
    for (const c of T.cops) { if (c.x - X > 150 || c.x - X < -40) continue; items.push([rw.cop, place(c.x, .02, c.z, c.yaw || 0)]); const ph = Math.floor(clock * 7) % 2; if (!c.wreck) { B(c.x - .2, 1.58, c.z - .38, .36, .18, .5, ph ? '#ff2a2a' : '#4a1a1a'); B(c.x - .2, 1.58, c.z + .38, .36, .18, .5, ph ? '#1a2a4a' : '#3f8cff'); points.push([c.x, 2.4, c.z, 13, ph ? '#ff2a2a' : '#3f7bff', 2.4]); if (c.x < X + 40) beams(c); } else if (!calm) puff({ x: c.x, y: 1, z: c.z, vy: 2, life: 1.2, size: .5, grow: 1.6, col: '#5a6470' }); }
    if (T.block) { const k = T.block, ph = Math.floor(clock * 7) % 2; for (const l of k.lanes) { const z = R_.zOf(l); items.push([rw.cop, place(k.x, .02, z, Math.PI / 2)]); B(k.x, 1.58, z, .4, .2, 1, ph ? '#ff2a2a' : '#3f8cff'); } points.push([k.x - 3, 3, R_.zOf(k.lanes[0]), 20, ph ? '#ff2a2a' : '#3f7bff', 2.6]); const g = R_.zOf(k.gap + .5); for (let i = 0; i < 4; i++) B(k.x - 12 - i * 9, .05, g, 3, .06, 1.2, '#4fe6c6'); }
    if (R_.LEN - X < 225) { const E = R_.LEN; for (let i = 0; i < 18; i++) for (let j = 0; j < 3; j++) B(E + j * 1, .03, -8.7 + i * 1.02, 1, .03, 1.02, (i + j) % 2 ? '#f4eedf' : '#14181f', 0); for (const s of [-1, 1]) B(E, 0, s * 9.8, .5, 9, .5, '#30353d', 0); B(E, 7, 0, .5, 2.6, 20, '#10141b', 0); for (let i = 0; i < 20; i++) for (const y of [6.8, 9.6]) B(E - .3, y, -9.5 + i, .2, .3, 1, i % 2 ? '#ffc53a' : '#ff5b3e'); points.push([E - 3, 6, 0, 18, '#ffc53a', 2]); if (!o.sign) { o.sign = new Mesh(); const t = new Mesh().text('FINISH', -4.2, 0, 0, .36, '#fff1d6', 1); o.sign.add(t, 0, 0, 0, Math.PI / 2); } dyn.add(o.sign, E - .32, 7.35, 0); }
    // Speed: streaks of light close to the car.
    if (me.v > 34 && !calm) for (let i = 0; i < (me.nT > 0 ? 3 : 1); i++) puff({ x: X + rnd(16, 40), y: rnd(.3, 4), z: cz.z + (Math.random() < .5 ? -1 : 1) * rnd(5, 9), vx: -8, life: .4, size: .04, len: rnd(1.4, 3.6), col: i ? '#7fe8dc' : '#ffe2b0', m: 1 });
    if (me.hitAt && T.t - me.hitAt < .9 && !calm) puff({ x: X + 2, y: .8, z: me.z, vx: me.v * .5, vy: rnd(1, 3), vz: rnd(-2, 2), life: .7, size: .3, grow: 1.2, col: '#8b98a4' });
    items.push([dyn.upload(true), I]); const hits = [[X - 20, 0, 0], [X, 0, 0]];
    GL.draw({ cam, items, points: points.sort((a, b) => Math.abs(a[0] - X - 12) - Math.abs(b[0] - X - 12)).slice(0, 26), spots: spots.slice(0, 10), at: [X + 22, 0, 0], shade: 46, ink: 2, shd: [.4, .35, .52], sunDir: norm([-.5, .7, .42]), sunCol: [.74, .66, .82], amb: [.4, .36, .56], gnd: [.32, .22, .34], wet: .85, tex: 5, refl: [.34, .16, .26, 1], edge: .06, sky: true, pan: cz.z * 1.5, t: clock, cheer: .05, flash: 0, fog: [.36, .17, .35], fogFrom: 95, fogEnd: 205 });
    o.at = (x, y, z) => { const v = cam.vp, w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [(v[0] * x + v[4] * y + v[8] * z + v[12]) / w * .5 + .5, .5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * .5, w]; };
    o.px = z => { const v = cam.vp, x = X - 2, W = v[3] * x + v[7] * .5 + v[11] * z + v[15]; return clamp01((v[0] * x + v[4] * .5 + v[8] * z + v[12]) / W * .5 + .5); };
  }
  const clamp01 = v => Math.max(.03, Math.min(.97, v)), spark = (x, z, big) => { if (!calm) for (let i = 0; i < (big ? 26 : 10); i++) puff({ x, y: rnd(.4, 1.2), z, vx: rnd(12, 40), vy: rnd(0, 6), vz: rnd(-7, 7), life: rnd(.2, .6), size: .12, len: rnd(.2, .7), col: i % 3 ? '#ffb045' : '#fff1d6', m: 1 }); };

  /* ---------- Minimap ---------- */
  function mini(cv, r, gh) {
    const P = M.pts; if (mini.for !== P) { let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const p of P) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); e = Math.min(e, p[1]); f = Math.max(f, p[1]); } mini.for = P; mini.box = [a, b, e, f]; }
    const [bx0, bx1, bz0, bz1] = mini.box, c = cv.getContext('2d'), k = Math.min((cv.width - 20) / (bx1 - bx0), (cv.height - 18) / (bz1 - bz0)), X = p => (p[0] - bx0) * k + 10, Y = p => (p[1] - bz0) * k + 9; c.clearRect(0, 0, cv.width, cv.height); c.lineJoin = 'round'; c.beginPath(); M.pts.forEach((p, i) => { if (i) c.lineTo(X(p), Y(p)); else c.moveTo(X(p), Y(p)); }); c.closePath(); c.lineWidth = 9; c.strokeStyle = '#090e15'; c.stroke(); c.lineWidth = 5; if (r.sc) { c.strokeStyle = '#f59e0b'; c.stroke(); } else for (let i = 0; i < M.pts.length; i++) { const p = M.pts[i], q = M.pts[(i + 1) % M.pts.length]; c.beginPath(); c.moveTo(X(p), Y(p)); c.lineTo(X(q), Y(q)); c.strokeStyle = SCOL[M.secOf(i).type]; c.stroke(); }
    // Hollow ring: where your selected car would rejoin if it stopped now
    if (gh) { const p = M.at(gh.s); c.beginPath(); c.arc(X(p), Y(p), 9, 0, 7); c.lineWidth = 3; c.strokeStyle = '#fff'; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]); }
    for (const q of [...Sim.order(r)].reverse()) { if (q.out) continue; const p = M.at(q.s); c.beginPath(); c.arc(X(p), Y(p), q.mine ? 8 : 5, 0, 7); c.fillStyle = COLORS[q.code][0]; c.fill(); c.lineWidth = 2; c.strokeStyle = '#090e15'; c.stroke(); }
  }

  /* ---------- Pixel portraits. Everyone is built from their own parts: head shape, hair, hat, glasses, beard, clothes, background ---------- */
  const PW = 60, PH = 64, made = {};
  const SK = { a: ['#f6d3b4', '#d6a07e', '#94654e'], b: ['#eebc90', '#c78a5e', '#85543a'], c: ['#d9a06c', '#ad7343', '#6f452a'], d: ['#b87a4b', '#8a5531', '#56321e'], e: ['#8f5733', '#673a20', '#3f2214'], f: ['#6b3f27', '#4a2917', '#2c170d'] };
  const HR = { k: ['#3b3442', '#211c29', '#100d15'], n: ['#6b4327', '#472a17', '#28170c'], g: ['#e6e3dc', '#b3b0ab', '#7b7978'], s: ['#8b8f98', '#62656d', '#3d4047'], y: ['#f0cf74', '#c2963f', '#7d5c24'], r: ['#d9663a', '#a6421f', '#632411'], w: ['#fbfaf4', '#d4d2cb', '#9a9893'], t: ['#5fe6d2', '#2fae9d', '#18685f'], p: ['#ff8fc4', '#d94f93', '#8a2a5b'], b: ['#6fa8ff', '#3a6fd0', '#203f80'] };
  // s skin, h [hair, colour], f [half width, half height, jaw], e eyes, b brows, m mouth, c [clothes, main, second], g [background dark, light, pattern], r rim light, x extras, sh shoulders
  const CASTS = {
    tasha: { s: 'c', h: ['braids', 'k', '#44e2cd'], f: [12, 17, 'nar'], e: 'cat', b: 'up', m: 'smirk', c: ['suit', '#e9e4d6', '#ff4fa0'], g: ['#471a3c', '#a03a55', 'diag'], r: '#ff4fa0', x: ['nosering', 'hoop'] },
    leon: { s: 'a', h: ['side', 'n'], f: [13, 17, 'sq'], e: 'soft', b: 'flat', m: 'flat', c: ['suit', '#fd573f', '#f4eedf'], g: ['#1d2f55', '#3f6488', 'plain'], r: '#ffb45a', x: ['beard:n'] },
    pops: { s: 'e', h: ['thin', 'g'], f: [13, 17, 'rnd'], e: 'soft', b: 'bushy', m: 'smile', c: ['overall', '#2f6f86', '#ece4d2'], g: ['#0f3a44', '#1f6b6e', 'tools'], r: '#44e2cd', x: ['tash:g', 'headset', 'lines'] },
    silas: { s: 'a', h: ['slick', 's'], f: [11, 19, 'nar'], e: 'narrow', b: 'low', m: 'thin', c: ['tie', '#23262e', '#b8321f'], g: ['#23141c', '#5d1f22', 'blinds'], r: '#fd573f', x: ['cheek', 'lines'] },
    kai: { s: 'd', h: ['locs', 'k'], f: [13, 17, 'sq'], e: 'norm', b: 'flat', m: 'flat', c: ['jacket', '#30353d', '#fd573f'], g: ['#1b2531', '#3b5a78', 'city'], r: '#68d4f3', x: ['stubble'] },
    desmond: { s: 'd', h: ['none', 'g'], f: [13, 17, 'sq'], e: 'soft', b: 'flat', m: 'grin', c: ['coat', '#7a5a34', '#ece4d2'], g: ['#3a2a14', '#8a6428', 'halo'], r: '#f8c832', x: ['fedora:#4a3a24', 'goatee:g', 'lines'] },
    marcus: { s: 'b', h: ['mohawk', 'r'], f: [15, 16, 'sq'], e: 'hard', b: 'low', m: 'sneer', c: ['suit', '#b3261a', '#14181f'], g: ['#2a0d10', '#8a1f1a', 'diag'], r: '#ff6a4a', x: ['scar', 'neck'], sh: 31 },
    helena: { s: 'a', h: ['bob', 'y'], f: [11, 18, 'nar'], e: 'narrow', b: 'up', m: 'thin', c: ['blazer', '#d9dee6', '#1b1e25'], g: ['#22303f', '#8aa4bb', 'blinds'], r: '#e9f4ff', x: ['lips:#a8323a', 'pearl'], sh: 23 },
    rico: { s: 'c', h: ['quiff', 'p'], f: [12, 17, 'nar'], e: 'none', b: 'up', m: 'grin', c: ['suit', '#2dd4bf', '#f4eedf'], g: ['#143f4a', '#ff4fa0', 'halo'], r: '#44e2cd', x: ['shades:#ff4fa0', 'stud'] },
    benny: { s: 'a', h: ['none', 'g'], f: [16, 16, 'rnd'], e: 'soft', b: 'bushy', m: 'smile', c: ['cardigan', '#a5772f', '#ece4d2'], g: ['#3a2a14', '#7a5a24', 'plain'], r: '#f8c832', x: ['flatcap:#6b5a3f', 'fullbeard:w', 'glasses:round'], sh: 30 },
    jade: { s: 'b', h: ['fringe', 'k'], f: [12, 16, 'rnd'], e: 'mono', b: 'flat', m: 'flat', c: ['suit', '#f8c832', '#1d2b52'], g: ['#12233f', '#2a5a8a', 'grid'], r: '#f8c832', x: ['glasses:square'], sh: 23 },
    nia: { s: 'e', h: ['afro', 'k'], f: [12, 17, 'nar'], e: 'cat', b: 'up', m: 'smirk', c: ['trench', '#c79a5e', '#2b2015'], g: ['#2a1f45', '#6a4fa0', 'city'], r: '#c79aff', x: ['hoop', 'lips:#c43d4e', 'press'], sh: 24 },
    evelyn: { s: 'e', h: ['updo', 's'], f: [12, 18, 'nar'], e: 'tired', b: 'flat', m: 'thin', c: ['blazer', '#33405e', '#f4eedf'], g: ['#141c2c', '#3a4c70', 'flag'], r: '#b9c8ea', x: ['pearls', 'lines', 'pin'], sh: 24 },
    simone: { s: 'f', h: ['crop', 'k'], f: [12, 17, 'nar'], e: 'norm', b: 'one', m: 'smirk', c: ['turtle', '#7d2f4a', '#7d2f4a'], g: ['#25303a', '#5d7382', 'blinds'], r: '#ff9ac4', x: ['glasses:cat', 'lanyard'], sh: 23 },
    jordan: { s: 'e', h: ['fade', 'k'], f: [12, 17, 'nar'], e: 'norm', b: 'flat', m: 'grin', c: ['suit', '#8b95a2', '#e9e4d6'], g: ['#1c2128', '#59626f', 'scan'], r: '#e9e4d6', x: ['old'] },
    dez: { s: 'f', h: ['fade', 'k'], f: [13, 17, 'sq'], e: 'norm', b: 'one', m: 'grin', c: ['hoodie', '#6a3fa0', '#f8c832'], g: ['#1a1030', '#4a2a7a', 'city'], r: '#f8c832', x: ['gold', 'cut', 'chain'], sh: 29 },
    ingrid: { s: 'a', h: ['pony', 'w'], f: [12, 18, 'sq'], e: 'narrow', b: 'flat', m: 'thin', c: ['suit', '#1d4f7a', '#f4eedf'], g: ['#16324a', '#6fa8c8', 'plain'], r: '#bfe6ff', x: ['scar2', 'lines'] },
    mateo: { s: 'c', h: ['wavy', 'n'], f: [12, 17, 'sq'], e: 'norm', b: 'one', m: 'grin', c: ['open', '#f4eedf', '#c79a4e'], g: ['#4a2010', '#d9782a', 'halo'], r: '#ffb45a', x: ['stubble', 'chain'] },
    sunny: { s: 'e', h: ['wrap', '#f8a51c'], f: [13, 16, 'rnd'], e: 'happy', b: 'flat', m: 'grin', c: ['overall', '#d9622a', '#ece4d2'], g: ['#5a3a08', '#e0a020', 'sun'], r: '#ffe08a', x: ['stud', 'gap'] },
    gil: { s: 'b', h: ['none', 'n'], f: [14, 16, 'rnd'], e: 'tired', b: 'flat', m: 'flat', c: ['vest', '#5d6b4a', '#c5cdb0'], g: ['#26301f', '#56694a', 'plain'], r: '#a3d63a', x: ['cap:#8a2f22', 'tash:n'], sh: 29 },
    marnie: { s: 'b', h: ['mum', 'r'], f: [14, 16, 'rnd'], e: 'soft', b: 'flat', m: 'smile', c: ['vest', '#8a4a5a', '#e8d6c0'], g: ['#33202a', '#7a4a58', 'plain'], r: '#ffc0a0', x: ['freckles', 'capup:#8a2f22'], sh: 27 },
    priya: { s: 'd', h: ['longside', 'k'], f: [12, 17, 'nar'], e: 'cat', b: 'flat', m: 'flat', c: ['suit', '#1d2b52', '#f8c832'], g: ['#3a1030', '#8a2a5a', 'grid'], r: '#ff9a5a', x: ['nosestud'], sh: 23 },
    amara: { s: 'f', h: ['puffs', 'k'], f: [12, 15, 'rnd'], e: 'wide', b: 'up', m: 'grin', c: ['suit', '#a3d63a', '#14181f'], g: ['#1c3510', '#5a9a2a', 'diag'], r: '#d6ff7a', x: ['plaster'], sh: 22 },
    theo: { s: 'a', h: ['mop', 'y'], f: [11, 17, 'nar'], e: 'tired', b: 'flat', m: 'flat', c: ['tee', '#4a5a8a', '#c5d0f0'], g: ['#101a30', '#2a4a80', 'grid'], r: '#8ab8ff', x: ['glasses:round', 'headphones'], sh: 22 },
    kezia: { s: 'd', h: ['bunup', 'n'], f: [12, 16, 'rnd'], e: 'norm', b: 'flat', m: 'flat', c: ['overall', '#5a6675', '#f2c14b'], g: ['#2f2410', '#7a6030', 'tools'], r: '#f2c14b', x: ['oil', 'bandana:#c5392a'], sh: 23 },
    rafi: { s: 'c', h: ['curly', 'k'], f: [12, 16, 'nar'], e: 'happy', b: 'up', m: 'grin', c: ['jacket', '#e8742a', '#f4eedf'], g: ['#0f3030', '#2a8a7a', 'city'], r: '#ff9a4a', x: ['capback:#2a8a7a'], sh: 24 },
    mika: { s: 'a', h: ['under', 'w'], f: [11, 17, 'nar'], e: 'narrow', b: 'up', m: 'thin', c: ['suit', '#6d82e8', '#f4eedf'], g: ['#1a1f45', '#4a58b0', 'plain'], r: '#aab8ff', x: ['earcuffs'], sh: 23 },
    rae: { s: 'b', h: ['buzz', 'y'], f: [14, 16, 'sq'], e: 'hard', b: 'low', m: 'sneer', c: ['tank', '#a3d63a', '#14181f'], g: ['#20300c', '#4a6a1a', 'diag'], r: '#a3d63a', x: ['blackeye', 'neck', 'plaster2'], sh: 30 },
    eli: { s: 'd', h: ['receding', 's'], f: [12, 18, 'nar'], e: 'tired', b: 'flat', m: 'thin', c: ['suit', '#c070e8', '#f4eedf'], g: ['#2a1a3a', '#6a4a8a', 'plain'], r: '#d9a8ff', x: ['beard:s', 'lines'] },
    sol: { s: 'b', h: ['mullet', 'n'], f: [12, 16, 'rnd'], e: 'wide', b: 'up', m: 'open', c: ['suit', '#8d9aa8', '#fd573f'], g: ['#20303a', '#4a7080', 'halo'], r: '#ffd0a0', x: ['freckles', 'visor:#fd573f'], sh: 23 },
    lena: { s: 'f', h: ['shorttwist', 'k'], f: [12, 17, 'nar'], e: 'norm', b: 'up', m: 'smile', c: ['lab', '#f4eedf', '#2f9c86'], g: ['#0d3530', '#2f8a7a', 'grid'], r: '#7fe8dc', x: ['glasses:big', 'pens'], sh: 24 },
    idris: { s: 'e', h: ['bald', 'k'], f: [13, 18, 'sq'], e: 'narrow', b: 'flat', m: 'flat', c: ['polo', '#4a1f22', '#8b95a2'], g: ['#1c1418', '#4a2a30', 'blinds'], r: '#fd573f', x: ['fullbeard:s', 'earpiece'], sh: 29 },
    bea: { s: 'a', h: ['wild', 'w'], f: [13, 16, 'rnd'], e: 'happy', b: 'bushy', m: 'smile', c: ['cardigan', '#7a4a8a', '#ece4d2'], g: ['#30203a', '#6a4a7a', 'tools'], r: '#e6b8ff', x: ['goggles', 'lines'], sh: 25 },
    tunde: { s: 'f', h: ['hightop', 'k'], f: [13, 17, 'nar'], e: 'norm', b: 'one', m: 'smirk', c: ['jacket', '#1f6b5c', '#f8c832'], g: ['#1f5a44', '#4aa87a', 'halo'], r: '#b8ffd8', x: ['pick', 'goatee:k'], sh: 26 },
    maggie: { s: 'b', h: ['pigtail', 's'], f: [14, 17, 'sq'], e: 'hard', b: 'bushy', m: 'flat', c: ['overall', '#4a5a3a', '#b8432f'], g: ['#33200f', '#8a4a1f', 'tools'], r: '#ff9a5a', x: ['bandana:#b8432f', 'oil', 'lines'], sh: 30 },
    colt: { s: 'a', h: ['mop', 'r'], f: [11, 16, 'rnd'], e: 'wide', b: 'up', m: 'grin', c: ['shirt', '#3f6fd8', '#f4eedf'], g: ['#12305a', '#3a78c0', 'plain'], r: '#8ac0ff', x: ['freckles', 'capup:#f4eedf', 'pens'], sh: 23 },
    rosa: { s: 'c', h: ['tightbun', 'k'], f: [12, 17, 'sq'], e: 'hard', b: 'up', m: 'thin', c: ['suit', '#14181f', '#fd573f'], g: ['#3a1210', '#9a2f22', 'diag'], r: '#ff6a4a', x: ['headset', 'whistle', 'lips:#b83a34'], sh: 24 },
    sam: { s: 'd', h: ['none', 'k'], f: [17, 17, 'rnd'], e: 'happy', b: 'bushy', m: 'smile', c: ['tank', '#d8d2c2', '#2b6f86'], g: ['#0f2a3a', '#2b6f86', 'plain'], r: '#8ad8ff', x: ['beanie:#c42b1c', 'fullbeard:k', 'tattoo'], sh: 34 },
    fen: { twins: 1, s: 'a', h: ['mop', 'n'], f: [9, 13, 'nar'], e: 'wide', b: 'flat', m: 'flat', c: ['shirt', '#2f9c86', '#f4eedf'], g: ['#123d35', '#2f8a78', 'grid'], r: '#7fe8dc', x: [], sh: 17 }
  };
  const NICK = { pops: 'pops', dot: 'pops', juno: 'tasha', teo: 'leon', rook: 'silas', jk: 'jade' };
  // Somebody the story has not described yet still gets their own mix, always the same one.
  function castOf(id) {
    id = NICK[id] || id; if (CASTS[id]) return CASTS[id]; const h = [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), p = (a, k) => a[Math.floor(h / (k * k + 1)) % a.length];
    return { s: p(['a', 'b', 'c', 'd', 'e', 'f'], 1), h: [p(['side', 'afro', 'buzz', 'bob', 'curly', 'pony', 'fade', 'locs', 'crop', 'wavy'], 3), p(['k', 'n', 'y', 'r', 's'], 5)], f: [p([11, 12, 13, 14], 2), p([16, 17, 18], 4), p(['nar', 'sq', 'rnd'], 6)], e: p(['norm', 'soft', 'narrow', 'wide'], 7), b: p(['flat', 'up', 'low'], 8), m: p(['flat', 'smile', 'smirk', 'thin'], 9), c: [p(['hoodie', 'jacket', 'shirt', 'blazer'], 10), p(['#3f6fd8', '#b8321f', '#2f9c86', '#c79a4e', '#6a3f78'], 11), '#f4eedf'], g: [...p([['#0f3a44', '#1f6b6e'], ['#471a3c', '#a03a55'], ['#1d2f55', '#3f6488'], ['#3a2a14', '#7a5a24']], 12), 'plain'], r: p(['#44e2cd', '#ff4fa0', '#ffb45a', '#f8c832', '#68d4f3'], 13), x: h % 3 ? [] : ['glasses:round'] };
  }
  const ALIAS = {};
  function face(id, name) {
    id = ALIAS[id] || id; if (!made[id]) {
      const w = castOf(id), cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; const g = cv.getContext('2d'), px = Array(PW * PH).fill(null), K = '#0d0b10', set = (x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < PW && y < PH) px[y * PW + x] = c; }, on = (x, y) => px[Math.floor(y) * PW + Math.floor(x)];
      const bay = (x, y) => [0, 2, 3, 1][(x & 1) + (y & 1) * 2] / 4 - .4, tone = (a, v, x, y) => a[v + bay(x, y) * .22 > .62 ? 0 : v + bay(x, y) * .22 > .3 ? 1 : 2];
      const mix = (c, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join(''), three = c => [c, mix(c, .7), mix(c, .44)];
      const ell = (cx, cy, rx, ry, a, cut) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v > 1 || (cut && !cut(x, y))) continue; set(x, y, Array.isArray(a) ? tone(a, .62 - u * .55 - v * .28, x, y) : a); } };
      const rect = (x, y, W, H, a) => { for (let j = Math.floor(y); j < y + H; j++) for (let i = Math.floor(x); i < x + W; i++) set(i, j, Array.isArray(a) ? tone(a, .85 - (i - x) / W * .8, i, j) : a); };
      const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) set(x0 + (x1 - x0) * i / n + .01, y0 + (y1 - y0) * i / n + .01, c); };
      const draw = (X, oy, w) => {
        const S = SK[w.s], [style, hc, streak] = w.h, H = HR[hc] || (hc && hc[0] === '#' ? three(hc) : HR.k), [rx, ry, jaw] = w.f, sh = w.sh || 27, Y = 27 + oy, top = Y - ry, L = X - rx, R = X + rx, X_ = {}; for (const q of w.x) { const [a, b] = q.split(':'); X_[a] = b || 1; } const has = k => k in X_, [ck, c1, c2] = w.c, C = three(c1), D = three(c2);
        const hat = has('cap') || has('capup') || has('capback') || has('beanie') || has('flatcap') || has('fedora');
        /* hair behind the head */
        if (style === 'braids') { ell(X, Y - 2, rx + 5, ry + 2, H); rect(L - 4, Y, 7, 22, H); rect(R - 3, Y, 7, 20, H); }
        if (style === 'locs') { ell(X, Y - 5, rx + 4, ry - 2, H); for (let i = 0; i < 7; i++) { const x = i < 4 ? L - 5 + i * 2.6 : R - 4 + (i - 4) * 3; rect(x, Y - 4, 2, 23 + (i % 3) * 2, H); } }
        if (style === 'afro') { ell(X, Y - 7, rx + 10, ry + 1, H); for (let i = 0; i < 26; i++) { const t = i / 26 * 6.28; ell(X + Math.cos(t) * (rx + 9), Y - 7 + Math.sin(t) * ry, 2, 2, H); } }
        if (style === 'bob') { ell(X, Y - 4, rx + 4, ry - 1, H); rect(L - 4, Y - 4, 7, 17, H); rect(R - 2, Y - 4, 7, 17, H); }
        if (style === 'fringe') { ell(X, Y - 4, rx + 4, ry - 1, H); rect(L - 4, Y - 4, 8, 24, H); rect(R - 3, Y - 4, 8, 24, H); }
        if (style === 'longside') { ell(X, Y - 4, rx + 3, ry - 1, H); rect(L - 5, Y - 4, 10, 33, H); rect(R - 2, Y - 4, 5, 12, H); }
        if (style === 'pony') { ell(R + 3, Y - 8, 5, 6, H); rect(R + 2, Y - 6, 6, 26, H); }
        if (style === 'pigtail') { rect(L - 4, Y + 2, 5, 24, H); rect(R, Y + 2, 5, 24, H); rect(L - 4, Y + 20, 5, 2, '#b8432f'); rect(R, Y + 20, 5, 2, '#b8432f'); }
        if (style === 'puffs') { ell(L - 1, top + 3, 9, 9, H); ell(R + 1, top + 3, 9, 9, H); }
        if (style === 'wild') { ell(X, Y - 5, rx + 7, ry - 1, H); for (let i = 0; i < 22; i++) { const t = 2.6 + i / 22 * 4.2; line(X + Math.cos(t) * rx, Y - 5 + Math.sin(t) * ry * .8, X + Math.cos(t) * (rx + 7 + i * 7 % 5), Y - 5 + Math.sin(t) * (ry + i * 5 % 4), H[i % 2]); } }
        if (style === 'mum') { ell(X, Y - 3, rx + 5, ry - 1, H); ell(L - 2, Y + 8, 5, 6, H); ell(R + 2, Y + 8, 5, 6, H); }
        if (style === 'mullet') { rect(L - 2, Y, 5, 19, H); rect(R - 2, Y, 5, 19, H); }
        if (style === 'updo') { ell(X, top - 1, 9, 7, H); }
        if (style === 'bunup' || style === 'tightbun') ell(X + (style === 'bunup' ? 5 : 0), top - 2, style === 'bunup' ? 7 : 5, style === 'bunup' ? 6 : 5, H);
        /* body */
        const by = 66 + oy * .4; ell(X, by, sh, 17, C); rect(X - (has('neck') ? 9 : 6), Y + 12, has('neck') ? 18 : 12, 12, [S[1], S[2], S[2]]);
        const chest = Math.floor(by - 14);
        if (ck === 'suit') { rect(X - 9, chest - 1, 18, 3, D); for (let y = chest + 2; y < PH; y++) set(X, y, mix(c1, .3)); for (let y = chest + 2; y < PH; y++) { for (let k = 0; k < 3; k++) { if (on(X - sh * .62 + k, y)) set(X - sh * .62 + k, y, c2); if (on(X + sh * .62 - k, y)) set(X + sh * .62 - k, y, mix(c2, .7)); } } rect(X + 6, chest + 5, 6, 3, mix(c2, .9)); }
        if (ck === 'tie' || ck === 'blazer') { for (let y = 0; y < 15; y++) for (let x = -7 + (y >> 1); x <= 7 - (y >> 1); x++) set(X + x, chest - 1 + y, ck === 'tie' ? '#f4eedf' : c2); if (ck === 'tie') rect(X - 1, chest, 3, 15, c2); line(X - 8, chest - 1, X - 1, chest + 13, mix(c1, .4)); line(X + 8, chest - 1, X + 1, chest + 13, mix(c1, .3)); }
        if (ck === 'overall') { ell(X, by, sh, 17, D); rect(X - 11, chest + 4, 22, 14, C); rect(X - 13, chest - 1, 4, 12, C); rect(X + 9, chest - 1, 4, 12, C); set(X - 11, chest + 5, '#f8c832'); set(X + 10, chest + 5, '#f8c832'); }
        if (ck === 'jacket' || ck === 'coat' || ck === 'trench') { for (let y = 0; y < 15; y++) for (let x = -5; x <= 5; x++) set(X + x, chest + y, tone(D, .6 - x * .05, X + x, y)); rect(X - 12, chest - 3, 7, 7, C); rect(X + 5, chest - 3, 7, 7, C); line(X - 6, chest + 3, X - 6, PH, mix(c1, .35)); line(X + 6, chest + 3, X + 6, PH, mix(c1, .3)); if (ck === 'trench') { set(X - 9, chest + 8, c2); set(X + 9, chest + 8, c2); } }
        if (ck === 'cardigan' || ck === 'vest' || ck === 'lab') { for (let y = 0; y < 17; y++) for (let x = -8 + (y >> 2); x <= 8 - (y >> 2); x++) set(X + x, chest - 1 + y, tone(D, .6 - x * .05, X + x, y)); for (let y = 0; y < 14; y += 4) set(X, chest + 2 + y, mix(c2, .4)); }
        if (ck === 'hoodie') { ell(X, chest + 1, 15, 6, C); ell(X, chest, 9, 4, [S[1], S[2], S[2]]); line(X - 5, chest + 4, X - 5, chest + 12, c2); line(X + 5, chest + 4, X + 5, chest + 11, c2); }
        if (ck === 'turtle') rect(X - 8, Y + 16, 16, 7, C);
        if (ck === 'open') { for (let y = 0; y < 13; y++) for (let x = -6 + (y >> 1); x <= 6 - (y >> 1); x++) set(X + x, chest - 1 + y, S[1]); rect(X - 12, chest - 3, 6, 5, C); rect(X + 6, chest - 3, 6, 5, C); }
        if (ck === 'tank') { rect(X - sh, chest + 2, 60, 1, null); ell(X, by, sh, 17, [S[0], S[1], S[2]]); rect(X - 11, chest + 2, 22, 16, C); rect(X - 11, chest - 2, 4, 6, C); rect(X + 7, chest - 2, 4, 6, C); }
        if (ck === 'shirt' || ck === 'polo') { rect(X - 9, chest - 2, 7, 5, D); rect(X + 2, chest - 2, 7, 5, D); for (let y = 4; y < 14; y += 4) set(X, chest + y, c2); }
        if (ck === 'tee') { ell(X, chest, 8, 4, [S[1], S[2], S[2]]); rect(X - 7, chest + 7, 14, 1, c2); rect(X - 4, chest + 9, 9, 1, c2); }
        /* head */
        ell(L - .5, Y + 2, 2.4, 4, S[1]); ell(R + .5, Y + 2, 2.4, 4, S[2]); ell(X, Y, rx, ry, S);
        if (jaw === 'sq') { rect(L + 2, Y + 5, rx * 2 - 4, ry - 6, [S[0], S[1], S[2]]); ell(X, Y + ry - 5, rx - 2, 6, S); } else if (jaw === 'rnd') ell(X, Y + ry * .45, rx - .3, ry * .58, S); else ell(X, Y + ry - 6, rx * .62, 6, S);
        const ey = Y + 1, sp = rx > 13 ? 6 : rx < 10 ? 4 : 5.5, dk = '#1a1016', bw = w.s === 'f' || w.s === 'e' ? HR.k[2] : (H[2] || K);
        /* eyes */
        for (const s of [-1, 1]) {
          const e = Math.round(X + s * sp) - 2, E = w.e; if (E !== 'none') {
            if (E === 'happy') { line(e, ey + 1, e + 2, ey - 1, dk); line(e + 2, ey - 1, e + 4, ey + 1, dk); }
            else { const hh = E === 'wide' ? 4 : E === 'narrow' || E === 'mono' ? 1 : 2; rect(e - 1, ey - 1, 6, hh + 2, S[2]); rect(e, ey, 4, hh, '#f7f1e2'); rect(e + (s < 0 ? 1 : 1), ey, 2, hh, dk); if (E === 'wide') set(e + 1, ey, '#fff'); rect(e - 1, ey - 1, 6, 1, dk); if (E === 'cat') { set(e + (s < 0 ? -2 : 5), ey - 2, dk); set(e + (s < 0 ? -1 : 4), ey - 1, dk); } if (E === 'soft' || E === 'tired') set(e + (s < 0 ? -1 : 4), ey + 1, dk); if (E === 'tired') rect(e, ey + 3, 4, 1, S[2]); if (E === 'mono') { set(e + (s < 0 ? -1 : 4), ey, dk); } }
          }
          const y = ey - 5 - (w.b === 'one' && s > 0 ? 2 : 0), B = w.b === 'bushy' ? (H === HR.g || H === HR.w || H === HR.s ? H[0] : bw) : bw; if (w.b === 'low') { line(e - 1, y + (s < 0 ? 0 : 3), e + 5, y + (s < 0 ? 3 : 0), B); line(e - 1, y + (s < 0 ? 1 : 4), e + 5, y + (s < 0 ? 4 : 1), B); } else if (w.b === 'up') { line(e - 1, y + (s < 0 ? 0 : 1), e + 5, y + (s < 0 ? 1 : 0), B); } else if (w.b === 'bushy') rect(e - 1, y, 6, 3, B); else rect(e - 1, y + 1, 6, w.sh && w.sh < 25 ? 1 : 2, B);
        }
        /* nose and mouth */
        const nw = 'def'.includes(w.s) ? 5 : 3; rect(X, ey, 1.5, 6, S[1]); rect(X - Math.floor(nw / 2), ey + 6, nw, 2, S[2]); const my = ey + 11, mo = '#4a1a1c', lp = X_.lips || '';
        const M = w.m; if (M === 'flat') rect(X - 4, my, 8, 1, mo); if (M === 'thin') { rect(X - 3, my, 6, 1, mo); rect(X - 2, my + 1, 4, 1, S[2]); } if (M === 'smile') { rect(X - 4, my, 8, 1, mo); set(X - 5, my - 1, mo); set(X + 4, my - 1, mo); } if (M === 'smirk') { rect(X - 4, my, 7, 1, mo); set(X + 3, my - 1, mo); set(X + 4, my - 2, mo); } if (M === 'sneer') { line(X - 4, my + 1, X + 4, my - 1, mo); rect(X + 1, my, 3, 1, '#f7f1e2'); } if (M === 'grin') { rect(X - 5, my - 1, 10, 4, mo); rect(X - 4, my - 1, 8, 2, '#fbf6ea'); set(X - 6, my - 2, mo); set(X + 5, my - 2, mo); } if (M === 'open') { ell(X, my + 1, 3, 2.4, mo); rect(X - 2, my, 4, 1, '#fbf6ea'); }
        if (lp) { rect(X - 4, my, 8, 1, mix(lp, .55)); rect(X - 3, my - 1, 6, 1, lp); rect(X - 3, my + 1, 6, 1, lp); }
        if (has('gap')) set(X, my - 1, mo); if (has('gold')) rect(X + 1, my - 1, 2, 2, '#f8c832');
        if (has('lines')) { line(X - 6, my - 4, X - 7, my, S[2]); line(X + 6, my - 4, X + 7, my, S[2]); rect(X - 5, Y - 8, 10, 1, S[1]); }
        if (has('cheek')) { line(L + 2, ey + 5, L + 5, ey + 10, S[2]); line(R - 3, ey + 5, R - 6, ey + 10, S[2]); }
        if (has('freckles')) for (const q of [[-8, 5], [-6, 6], [-9, 7], [6, 5], [8, 6], [5, 7]]) set(X + q[0], ey + q[1] - 1, '#b8643a');
        if (has('scar')) { line(X + 7, ey - 8, X + 4, ey + 8, '#f7d0c0'); line(X + 8, ey - 8, X + 5, ey + 8, S[2]); } if (has('scar2')) line(L + 3, ey + 6, L + 8, ey + 9, '#fbe6da');
        if (has('blackeye')) { ell(X + sp + .5, ey + 2, 4, 3, null, () => false); for (const q of [[3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [4, 4], [5, 4], [6, 4], [8, 2]]) set(X + q[0], ey + q[1], '#6a3a6a'); }
        if (has('plaster')) { rect(X - 3, ey + 4, 7, 3, '#f7e0b8'); set(X, ey + 5, '#c79a5e'); } if (has('plaster2')) { rect(L + 2, ey + 7, 6, 3, '#f7e0b8'); set(L + 5, ey + 8, '#c79a5e'); }
        if (has('oil')) { rect(R - 6, ey + 6, 4, 2, '#1d1a1a'); rect(R - 7, ey + 8, 2, 1, '#1d1a1a'); rect(X - 7, Y - 9, 4, 1, '#1d1a1a'); }
        /* beards */
        const beard = (H, y0, full) => { for (let y = y0; y < Y + ry + (full ? 6 : 2); y++) for (let x = L - 1; x <= R + 1; x++) { const u = (x - X) / (rx + (full ? .8 : .2)), v = (y - Y - 2) / (ry + (full ? 3 : -.5)); if (u * u + v * v > 1) continue; if (y >= my - 1 && y <= my + 2 && Math.abs(x - X) < 5) continue; if (y < my - 2 && Math.abs(x - X) < rx - 3 - (y - y0) * .8) continue; set(x, y, tone(H, .55 - u * .5, x, y)); } };
        if (has('beard')) beard(HR[X_.beard], ey + 4); if (has('fullbeard')) { beard(HR[X_.fullbeard], ey + 3, 1); rect(X - 5, my - 2, 11, 1, HR[X_.fullbeard][1]); }
        if (has('stubble')) for (let y = my - 2; y < Y + ry - 1; y++) for (let x = L + 2; x < R - 1; x++) if (on(x, y) && (x + y * 2) % 3 === 0 && !(Math.abs(x - X) < 6 && Math.abs(y - my) < 2) && (x - X) ** 2 / (rx * rx) + (y - Y) ** 2 / (ry * ry) < .93) set(x, y, S[2]);
        if (has('goatee')) { const q = HR[X_.goatee]; rect(X - 4, my + 3, 8, 4, q); rect(X - 5, my - 2, 10, 1, q[1]); set(X - 5, my, q[1]); set(X + 4, my, q[1]); rect(X - 5, my + 1, 1, 3, q[1]); rect(X + 4, my + 1, 1, 3, q[2]); }
        if (has('tash')) { const q = HR[X_.tash]; rect(X - 6, my - 3, 12, 3, q); rect(X - 8, my - 2, 3, 3, q); rect(X + 5, my - 2, 3, 3, q); }
        /* hair in front */
        const cap = (h, edge) => ell(X, Y - ry * .5, rx + 1, ry * .62 + h, H, edge || ((x, y) => y < Y - ry * .42));
        const F = { buzz: () => { ell(X, Y - 6, rx + .4, ry - 5, H, (x, y) => y < Y - 8 && ((x + y) % 2 || y < Y - 11)); }, fade: () => { cap(1, (x, y) => y < Y - 9); rect(L, Y - 9, 2, 5, H[2]); rect(R - 1, Y - 9, 2, 5, H[2]); }, bald: () => { rect(X - 6, top + 3, 4, 2, mix(S[0], 1.18)); }, thin: () => { rect(L - 1, Y - 6, 3, 8, H); rect(R - 1, Y - 6, 3, 8, H[2]); ell(L + 1, Y - 6, 3, 4, H); ell(R - 1, Y - 6, 3, 4, H); rect(X - 5, top + 3, 4, 2, mix(S[0], 1.15)); },
          receding: () => { cap(1, (x, y) => y < Y - 13 + Math.abs(x - X) * .1 || (Math.abs(x - X) > rx - 3 && y < Y - 2)); }, slick: () => { cap(2, (x, y) => y < Y - 13 + Math.abs(x - X) * .55 * (Math.abs(x - X) < 9 ? 0 : 1) + (Math.abs(x - X) < 3 ? 3 : 0)); for (let i = -8; i < 9; i += 4) line(X + i, top - 1, X + i * .8, Y - 14, H[2]); rect(L - 1, Y - 9, 2, 8, HR.w[1]); rect(R, Y - 9, 2, 8, HR.w[2]); },
          side: () => { cap(3, (x, y) => y < Y - 9 + (x - X) * .28); rect(L - 1, Y - 10, 3, 8, H); rect(R - 1, Y - 10, 2, 8, H[2]); }, quiff: () => { ell(X + 2, top - 1, rx, 7, H); ell(X - 5, top + 2, rx - 5, 5, H); rect(L - 1, Y - 11, 2, 8, HR.k[1]); rect(R, Y - 11, 2, 8, HR.k[2]); line(X - 6, top + 3, X + 8, top - 5, H[2]); }, mohawk: () => { for (let y = top - 7; y < Y - 8; y++) for (let x = X - 4; x < X + 5; x++) if (y > top - 7 + Math.abs(x - X) * .8) set(x, y, tone(H, .7 - (x - X) * .08, x, y)); ell(X, Y - 6, rx + .3, ry - 5, H, (x, y) => y < Y - 7 && (x * 3 + y) % 4 === 0); },
          braids: () => { cap(3, (x, y) => y < Y - 8 + (X + 3 - x) * .3 || y < Y - 10); for (let y = Y - 13; y < Y + 20; y++) for (let x = L - 3; x < L + 1; x++) if (on(x, y)) set(x, y, y % 5 === 0 ? mix(streak || '#44e2cd', .6) : streak || '#44e2cd'); }, locs: () => { cap(3, (x, y) => y < Y - 9); for (let i = 0; i < 5; i++) rect(L + 1 + i * 5, Y - 13, 2, 5 + (i * 3) % 4, H[i % 2 + 1]); rect(L - 3, Y + 13, 3, 2, '#f8c832'); rect(R + 1, Y + 9, 2, 2, '#f8c832'); }, afro: () => cap(3, (x, y) => y < Y - 10 + Math.abs(x - X) * .15),
          bob: () => { cap(3, (x, y) => y < Y - 9 + (X - 4 - x) * .35 || y < Y - 11); rect(L - 2, Y - 8, 4, 18, H); rect(R - 1, Y - 8, 3, 19, H[1]); }, fringe: () => { cap(3, (x, y) => y < Y - 5); for (let x = L + 1; x < R; x += 3) set(x, Y - 5, H[2]); }, longside: () => { cap(3, (x, y) => y < Y - 8 + (R - 5 - x) * -.1 + Math.max(0, X - x) * .5); rect(L - 2, Y - 6, 4, 20, H); }, pony: () => { cap(2, (x, y) => y < Y - 11 + Math.abs(x - X) * .2); for (let i = -6; i < 9; i += 3) line(X + i, Y - 12, R + 1, Y - 11, H[1]); },
          curly: () => { for (let i = 0; i < 17; i++) { const t = 3.3 + i / 17 * 2.9; ell(X + Math.cos(t) * (rx + 1), Y - 5 + Math.sin(t) * (ry - 3), 3.4, 3.2, H); } for (let i = 0; i < 6; i++) ell(L + 2 + i * 4.5, Y - 10 + i % 2, 2.7, 2.7, H); }, wavy: () => { cap(4, (x, y) => y < Y - 10 + Math.sin(x * .7) * 1.6); ell(L, Y - 6, 3, 9, H); ell(R + 1, Y - 6, 3, 9, H); ell(X + 4, top, 9, 4, H); }, wrap: () => { ell(X, top + 3, rx + 4, 11, H, (x, y) => y < Y - 8); for (let i = 0; i < 5; i++) line(L - 2 + i * 2, Y - 9 - i * 2, R + 2, Y - 12 - i * 2.4, i % 2 ? '#c42b1c' : H[2]); ell(X + 5, top - 6, 6, 5, H); ell(X - 3, top - 5, 5, 4, three('#e0561c')); },
          mum: () => cap(3, (x, y) => y < Y - 9 + (x - X) * -.25), puffs: () => { cap(1, (x, y) => y < Y - 10 + Math.abs(x - X) * .1); line(X, top, X, Y - 9, S[1]); rect(L, top + 7, 3, 2, '#a3d63a'); rect(R - 2, top + 7, 3, 2, '#a3d63a'); }, mop: () => { cap(5, (x, y) => y < Y - 7 + ((x * 7) % 5) * .7); ell(X, top + 1, rx + 2, 6, H); ell(L, Y - 6, 3, 6, H); ell(R, Y - 6, 3, 6, H); }, bunup: () => cap(2, (x, y) => y < Y - 11 + Math.abs(x - X) * .15), tightbun: () => { cap(1, (x, y) => y < Y - 12 + Math.abs(x - X) * .25); }, updo: () => { cap(3, (x, y) => y < Y - 10 + Math.abs(x - X + 2) * .3); rect(L - 1, Y - 8, 2, 8, H); rect(R, Y - 8, 2, 8, H[2]); line(X - 4, Y - 14, X + 6, top - 2, HR.w[0]); },
          crop: () => { cap(2, (x, y) => y < Y - 9 + (x - X) * .2 + (x % 3 ? 0 : 2)); }, under: () => { ell(X - 3, top + 3, rx, 9, H, (x, y) => y < Y - 8 + (X - x) * .5); rect(L - 3, Y - 10, 5, 19, H); rect(R - 2, Y - 11, 3, 8, HR.s[2]); }, mullet: () => cap(3, (x, y) => y < Y - 8 + ((x * 5) % 4) * .6), shorttwist: () => { for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) rect(L + i * 3 - .5, top - 2 + j * 4 + Math.abs(i - 4) * 1.1, 2, 6, H); cap(1, (x, y) => y < Y - 10); }, wild: () => cap(2, (x, y) => y < Y - 11 + ((x * 3) % 5) * .5), hightop: () => { for (let y = top - 4; y < Y - 8; y++) { const q = y < top - 2 ? 3 - (y - top + 4) : 0; rect(L + q + 1 - (y < Y - 14 ? 1 : 0), y, rx * 2 - 2 * q - 1 + (y < Y - 14 ? 1 : 0), 1, H); } rect(L - 1, Y - 8, 2, 8, H[2]); rect(R, Y - 8, 2, 8, H[2]); }, pigtail: () => cap(2, (x, y) => y < Y - 10 + Math.abs(x - X) * .4) };
        if (F[style]) F[style](); if (has('cut')) { rect(R - 5, ey - 6, 2, 3, S[1]); line(R - 6, Y - 12, R - 1, Y - 10, S[1]); }
        /* hats and things worn */
        if (has('cap')) { const q = three(X_.cap); ell(X, Y - 9, rx + 1.5, 11, q, (x, y) => y < Y - 8); rect(L - 3, Y - 9, rx * 2 + 5, 3, [q[1], q[2], q[2]]); rect(X - 3, Y - 16, 7, 4, '#f4eedf'); }
        if (has('capup')) { const q = three(X_.capup); ell(X, Y - 11, rx + 2, 9, q, (x, y) => y < Y - 11); rect(L - 5, Y - 12, rx + 6, 3, [q[1], q[1], q[2]]); }
        if (has('capback')) { const q = three(X_.capback); ell(X, Y - 10, rx + 1.5, 10, q, (x, y) => y < Y - 10); rect(L, Y - 11, rx * 2, 2, q[2]); ell(X, Y - 11, 4, 3, S[1], (x, y) => y < Y - 11); }
        if (has('beanie')) { const q = three(X_.beanie); ell(X, Y - 10, rx + 1.5, 13, q, (x, y) => y < Y - 11); rect(L - 2, Y - 13, rx * 2 + 4, 5, q); for (let x = L - 1; x < R + 2; x += 3) rect(x, Y - 13, 1, 5, q[2]); }
        if (has('flatcap')) { const q = three(X_.flatcap); ell(X - 1, Y - 12, rx + 4, 7, q); rect(L - 5, Y - 10, rx * 2 + 3, 3, [q[1], q[2], q[2]]); for (let i = 0; i < 5; i++) line(L + i * 6, Y - 17, L + i * 6 - 2, Y - 11, q[1]); }
        if (has('fedora')) { const q = three(X_.fedora); rect(X - rx + 1, top - 3, rx * 2 - 2, 11, q); ell(X, top - 2, rx - 2, 4, q); line(X - 4, top - 4, X + 5, top - 4, q[2]); rect(X - rx + 1, Y - 13, rx * 2 - 2, 3, '#b8321f'); ell(X, Y - 9, rx + 9, 3, [q[0], q[1], q[2]]); }
        if (has('bandana')) { const q = three(X_.bandana); rect(L - 1, Y - 12, rx * 2 + 2, 5, q); for (let x = L + 1; x < R; x += 4) set(x, Y - 10, '#f4eedf'); rect(R, Y - 10, 5, 3, q[1]); rect(R + 2, Y - 8, 3, 5, q[2]); }
        if (has('visor')) { const q = three(X_.visor); rect(L - 1, Y - 13, rx * 2 + 2, 4, q); rect(L - 3, Y - 10, rx * 2 + 6, 2, q[2]); }
        if (has('goggles')) { rect(L - 1, Y - 12, rx * 2 + 2, 2, '#4a3426'); for (const s of [-1, 1]) { ell(X + s * 6, Y - 12, 5, 4, '#c79a4e'); ell(X + s * 6, Y - 12, 3.4, 2.7, '#7fe8dc'); set(X + s * 6 - 1, Y - 13, '#fff'); } }
        if (has('glasses')) { const t = X_.glasses, c = t === 'cat' ? '#ff9ac4' : t === 'square' ? '#14181f' : t === 'big' ? '#c42b1c' : t === 'round' ? '#c79a4e' : '#14181f', hh = t === 'big' ? 4.6 : 3.6, ww = t === 'big' ? 5 : 4.4; for (const s of [-1, 1]) { const cx = X + s * (sp + .3), cy = ey + .6; if (t === 'square') { for (let i = -4; i <= 4; i++) { set(cx + i, cy - 3, c); set(cx + i, cy + 3, c); } for (let i = -3; i <= 3; i++) { set(cx - 4, cy + i, c); set(cx + 4, cy + i, c); } } else for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; set(cx + Math.cos(a) * ww, cy + Math.sin(a) * hh, c); } if (t === 'cat') { set(cx + s * 5, cy - 4, c); set(cx + s * 6, cy - 5, c); } set(cx - 2, cy - 2, '#dff6ff'); } rect(X - 1, ey, 2, 1, c); }
        if (has('shades')) { rect(X - rx + 1, ey - 3, rx * 2 - 2, 2, '#14181f'); for (const s of [-1, 1]) { ell(X + s * sp, ey, 5, 4, '#14181f'); line(X + s * sp - 3, ey + 1, X + s * sp + 1, ey - 2, X_.shades); set(X + s * sp - 2, ey + 1, '#ffd0ea'); } }
        if (has('headset') || has('headphones')) { const q = has('headphones') ? '#fd573f' : '#30353d'; for (let a = 0; a < 44; a++) { const t = 3.2 + a / 43 * 2.9; for (const k of [1.5, 2.5]) set(X + Math.cos(t) * (rx + k), Y + Math.sin(t) * (ry + k), q === '#30353d' ? '#14181f' : q); } ell(L - 1.5, Y + 2, 3.6, 5.6, three(q)); ell(R + 1.5, Y + 2, 3.6, 5.6, q === '#30353d' ? '#14181f' : mix(q, .6)); if (has('headset')) { line(L, Y + 7, L + 4, my + 2, '#14181f'); rect(L + 4, my + 1, 3, 2, '#14181f'); set(L - 2, Y + 2, '#44e2cd'); } }
        if (has('hoop')) for (const s of [-1, 1]) for (let i = 0; i < 14; i++) set((s < 0 ? L - 1 : R + 1) + Math.cos(i / 14 * 6.28) * 2.4, Y + 9 + Math.sin(i / 14 * 6.28) * 2.6, '#f8c832');
        if (has('stud') || has('pearl')) { rect(L - 1, Y + 5, 2, 2, has('pearl') ? '#fff' : '#f8c832'); rect(R, Y + 5, 2, 2, has('pearl') ? '#fff' : '#f8c832'); } if (has('nosering')) { set(X - 2, ey + 8, '#e9eef2'); set(X - 1, ey + 9, '#e9eef2'); } if (has('nosestud')) set(X - 2, ey + 6, '#f8c832'); if (has('earcuffs')) for (let i = 0; i < 3; i++) set(R + 2, Y - 1 + i * 2, '#e9eef2'); if (has('earpiece')) { rect(R, Y + 1, 2, 3, '#44e2cd'); line(R + 1, Y + 4, R - 1, Y + 14, '#8b95a2'); }
        if (has('pick')) { rect(R - 4, top - 11, 5, 3, '#fd573f'); for (let i = 0; i < 3; i++) rect(R - 4 + i * 2, top - 8, 1, 4, '#fd573f'); }
        if (has('chain')) for (let i = -6; i < 7; i++) set(X + i, chest + 5 - Math.abs(i) * .7, i % 2 ? '#c2963f' : '#f8d860'); if (has('pearls')) for (let i = -6; i < 7; i += 2) rect(X + i, chest + 2 - Math.abs(i) * .5, 2, 2, i % 4 ? '#fff' : '#d4d2cb'); if (has('pin')) rect(X - 14, chest + 5, 3, 3, '#f8c832'); if (has('press')) { rect(X + 9, chest + 6, 9, 6, '#f4eedf'); rect(X + 11, chest + 8, 5, 1, '#c42b1c'); } if (has('lanyard')) { line(X - 7, chest, X, chest + 9, '#f8c832'); line(X + 7, chest, X, chest + 9, '#f8c832'); rect(X - 3, chest + 9, 6, 6, '#f4eedf'); } if (has('whistle')) { line(X - 5, chest, X, chest + 7, '#c9d0d4'); line(X + 5, chest, X, chest + 7, '#c9d0d4'); rect(X - 1, chest + 7, 4, 3, '#c9d0d4'); } if (has('pens')) { rect(X + 11, chest + 5, 1, 5, '#c42b1c'); rect(X + 13, chest + 5, 1, 5, '#3a6fd0'); } if (has('tattoo')) for (let i = 0; i < 5; i++) { line(X - 23 + i * 2, chest + 6, X - 21 + i * 2, chest + 10, '#2a5a6a'); }
      };
      if (w.twins) { draw(17, 4, { ...w, c: ['shirt', '#d9782a', '#f4eedf'] }); draw(42, 2, { ...w, h: ['mop', 'n'], m: 'smile', x: ['glasses:round'] }); } else draw(29, 0, w);
      /* outline, rim light, background */
      const out = px.slice(); for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x; if (!px[i]) { if ([1, -1].some(q => x + q >= 0 && x + q < PW && px[i + q]) || (y < PH - 1 && px[i + PW])) out[i] = K; } else if (x < PW - 2 && (!px[i + 1] || !px[i + 2])) out[i] = w.r; }
      const [g0, g1, pat] = w.g, g2 = mix(g1, 1.25), P = { plain: () => 0, diag: (x, y) => (x + y) % 18 < 7 ? .35 : -.1, blinds: (x, y) => y % 8 < 4 ? .3 : -.25, halo: (x, y) => (x - 30) ** 2 + (y - 26) ** 2 < 660 ? .55 : -.3, sun: (x, y) => Math.sin(Math.atan2(y - 28, x - 30) * 9) > 0 ? .4 : -.15, grid: (x, y) => x % 9 === 0 || y % 9 === 0 ? .5 : -.25, city: (x, y) => { const h = 12 + (Math.floor(x / 8) * 37 % 26); return y > h ? (x % 4 === 1 && y % 5 === 2 ? 2 : -.6) : .25; }, tools: (x, y) => x % 14 < 2 && y % 22 < 15 || y % 22 < 3 && x % 14 < 5 ? .55 : -.15, flag: (x, y) => x < 14 ? .45 : x > 46 ? .2 : -.25, scan: (x, y) => y % 3 ? 0 : -.6 };
      for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const v = P[pat](x, y), q = y / PH * .6 + .15 + bay(x, y) * .4 + v; let c = out[y * PW + x] || (v === 2 ? '#ffd58a' : q > 1 ? g2 : q > .5 ? g1 : g0); if (w.x.includes('old')) { const l = [1, 3, 5].reduce((t, i) => t + parseInt(c.slice(i, i + 2), 16), 0) / 3 * (y % 3 ? 1 : .8); c = `rgb(${l * 1.02 | 0},${l * 1.04 | 0},${l * 1.1 | 0})`; } g.fillStyle = c; g.fillRect(x, y, 1, 1); }
      made[id] = cv.toDataURL();
    }
    return `<img class="face" src="${made[id]}" width="${PW}" height="${PH}" alt="${name}">`;
  }
  // A corner with nobody near it, for the car that hits the wall.
  function crashSpot(r) { const bend = s => { const a = M.at(s - .012, 0)[2], b = M.at(s + .012, 0)[2]; return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); }; let best = [-1, .4]; for (let s = .12; s < .9; s += .02) { const gap = Math.min(...r.cars.map(k => { const d = Math.abs(k.s - Math.floor(k.s) - s); return Math.min(d, 1 - d); })), v = Math.min(gap, .16) * 4 + Math.min(.6, bend(s)); if (v > best[0]) best = [v, s]; } return best[1]; }
  return { ok: GL.ok, ALIAS, CASTS, crashSpot, face, strip, meet, map, circuit, resetCam, mini, COLORS, SCOL, setTrack, setCar, setOpp, setGrid, setRivals, road, spark, showcase, spinBay };
})();

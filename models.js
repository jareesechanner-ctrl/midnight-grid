// Everything you can see, built from code: race cars, tuner cars, people, the city circuit and Pier 9.
const Models = (() => {
  const { Mesh, col } = GL, seeded = n => { const o = { seed: n }; return () => Sim.rnd(o); }, pick = (r, a) => a[Math.floor(r() * a.length)];
  const dim = (h, k) => { const c = typeof h === 'string' ? col(h) : h; return c.map(v => Math.min(1, v * k)); };
  const SKIN = ['#e2b08e', '#c98a5e', '#8a5636', '#5f3a26', '#f0c8a4'], SHIRT = ['#fd573f', '#44e2cd', '#f2ead8', '#f59e0b', '#5b6fd6', '#c4417a', '#30353d', '#7c8a96'];

  function person(b, x, z, s, r, y = 0, shirt, arms) {
    const c = shirt || pick(r, SHIRT), k = pick(r, SKIN), m = 6 + r() * .9;
    if (s === 1) { const up = arms || r() < .25, q = Tuner.man({ shirt: c, skin: k, jeans: pick(r, ['#2b2f3a', '#33506e', '#3b5a80', '#4a4038']), hair: pick(r, ['#17130f', '#2a1c14', '#4a2f1c']), cap: r() < .22 ? pick(r, ['#fd573f', '#1d1e22', '#ffc53a']) : 0, braids: r() < .25, pose: up ? 'cheer' : pick(r, ['phone', 'fold', '', '']) }); for (let i = 9; i < q.a.length; i += 10) q.a[i] = m; b.add(q, x, y, z, 1.57 + (r() - .5) * 1.1); return; }
    b.box(x, y, z, .3 * s, .8 * s, .24 * s, pick(r, ['#1c2331', '#2b3346', '#3b2f2a']), m).box(x, y + .8 * s, z, .36 * s, .58 * s, .24 * s, c, m).box(x, y + 1.38 * s, z, .1 * s, .08 * s, .1 * s, k, m).box(x, y + 1.44 * s, z, .25 * s, .27 * s, .25 * s, k, m).box(x, y + 1.66 * s, z - .02 * s, .28 * s, .11 * s, .28 * s, pick(r, ['#15100f', '#4a2f1c', '#c79a4e', '#fd573f']), m);
    if (s === 1) for (const q of [-.055, .055]) b.box(x + q, y + 1.56, z + .126, .035, .05, .01, '#17100d', m);
    const up = arms || r() < .25, one = up && r() < .5; for (const q of [-1, 1]) { const u = up && !(one && q > 0); b.box(x + q * .23 * s, y + (u ? 1.3 : .84) * s, z, .09 * s, .52 * s, .11 * s, u ? k : c, m); }
  }
  const lampPost = (b, x, z, h, ax, az, c) => { b.box(x, 0, z, 1, h, 1, '#39434f'); b.box(x + ax * 3, h - .6, z + az * 3, 1 + Math.abs(ax) * 6, .7, 1 + Math.abs(az) * 6, '#39434f'); b.box(x + ax * 6, h - 1.2, z + az * 6, 2.6, .7, 2.6, c, 1); };
  function container(b, x, y, z, w, h, d, c, along) {
    b.box(x, y, z, w, h, d, c); const n = 7; for (let i = 0; i < n; i++) { if (along) b.box(x - w / 2 + (i + .5) * w / n, y + h * .08, z + d / 2, w / n * .4, h * .84, .06 * h, dim(c, .72)); else b.box(x + w / 2, y + h * .08, z - d / 2 + (i + .5) * d / n, .06 * h, h * .84, d / n * .4, dim(c, .72)); }
  }

  /* ---------- Open-wheel race car: 14 units long, nose to +x ---------- */
  function formula(c, c2, num, o = {}) {
    const b = new Mesh(), K = '#12161d';
    b.box(-.6, .45, 0, 9.6, .4, 5, K).hull([[-6.4, .8, .8, 2.1, .4], [-3.4, .8, 1.3, 3.2, .45], [-1.7, .7, 1.5, 3.1, .5], [-1.2, .7, 1.5, 2.2, 1], [1.8, .7, 1.2, 2.1, .85], [6.7, .75, .5, 1.25, .35]], c, 0, 0, dim(c, 1.12));
    for (const s of [-1, 1]) {
      b.hull([[-5, .8, .4, 1.3, .3], [-1.5, .8, 1, 2.1, .8], [.9, .8, 1, 2.1, .85], [1.1, .9, .9, 1.9, .7]], c2, s * 1.75).box(1.05, 1.05, s * 1.8, .25, .8, 1.3, K);
      b.box(-1.4, 2.1, s * 1.7, 2.6, .06, .5, c).box(6.6, .4, s * 3.1, 1.9, 1.1, .2, c2).box(-6.7, 1.4, s * 2.5, 1.7, 2.2, .2, c2);
      b.box(4.3, 1.2, s * 1.6, .3, .2, 2.4, K).box(-4.9, 1.3, s * 1.6, .3, .2, 2.4, K).box(1.6, 2.1, s * 1.25, .5, .4, .5, c);
    }
    b.box(6.9, .45, 0, 1.3, .3, 6.2, c).box(6.1, .85, 0, .7, .22, 6, c2).box(-6.9, 3.2, 0, 1.3, .3, 5, c).box(-6.2, 2.7, 0, .7, .24, 5, c2).box(-6.6, 1, 0, .6, 2.2, .4, K);
    b.box(-.3, 2.1, 0, 2.1, .12, 1.5, K).box(-.5, 2.2, 0, .95, .95, .95, '#f4eedf').box(0, 2.5, 0, .12, .38, .85, '#1f9dbb').box(.9, 2.2, 0, .18, 1, .18, K).box(-.1, 3.1, .62, 2.1, .16, .18, K).box(-.1, 3.1, -.62, 2.1, .16, .18, K);
    // Second wing element, floor edges, shark fin, camera, front wing flaps and a sponsor on the wing
    b.box(-7.3, 3.65, 0, .6, .14, 5, c2).hull([[-5.6, 1.4, .06, 1.7, .06], [-3, 1.6, .06, 2.7, .06], [-1.3, 2, .06, 2.9, .06]], c2).box(-1.2, 2.95, 0, .5, .3, .9, '#f8c832').box(6.6, .8, 0, .5, .12, 6.1, dim(c, 1.2));
    for (const s of [-1, 1]) b.box(-.4, .42, s * 2.65, 7, .16, .3, dim(c2, 1.3)).box(-6.7, 1.7, s * 2.62, 1.2, .3, .06, c).box(3.1, 1.25, s * .75, 1.6, .12, .06, '#f4eedf').box(-.5, 2.35, s * .5, .9, .3, .04, c);
    b.box(-7.4, 1.1, 0, .25, .5, .7, '#ff2a1a', 1); const q = parseInt(c2.slice(1, 3), 16) * .3 + parseInt(c2.slice(3, 5), 16) * .59 + parseInt(c2.slice(5, 7), 16) * .11 > 140 ? '#12161d' : '#f4eedf', N = String(num); // The number, on both sides
    for (const s of [0, 1]) { const t = new Mesh(), w = N.length * 1.02; [...N].forEach((d, i) => t.text(d, (s ? 1.6 : -1.6) - w / 2 + i * 1.02, .98, 2.84, .2, q, 0)); b.add(t, 0, 0, 0, s * Math.PI, 1); }
    // The body's own shape: x, floor, floor width, top, top width. Paint sits just outside it.
    const SH = [[-6.4, .8, .8, 2.1, .4], [-3.4, .8, 1.3, 3.2, .45], [-1.7, .7, 1.5, 3.1, .5], [1.8, .7, 1.2, 2.1, .85], [6.7, .75, .5, 1.25, .35]];
    const shp = x => { const i = Math.max(1, SH.findIndex(q => q[0] >= x)), a = SH[i - 1], z = SH[i], t = (x - a[0]) / (z[0] - a[0]); return a.map((v, j) => v + (z[j] - v) * t); }, top = x => shp(x)[3], wide = x => shp(x)[4];
    const band = (x0, x1, w = 0) => b.hull([x0, x1].map(x => { const q = shp(x); return w ? [x, q[3] - .2, q[4] * w, q[3] + .05, q[4] * w] : [x, q[1], q[2] + .05, q[3] + .05, q[4] + .05]; }), c2);
    if (o.livery === 'stripe') { band(1.85, 6.6, .42); band(-6.3, -3.5, .6); for (const s of [-1, 1]) b.box(-2, 1.35, s * 2.62, 5.4, .34, .36, c); }
    else if (o.livery === 'bands') for (let i = 0; i < 4; i++) { band(2.2 + i * 1.1, 2.7 + i * 1.1); if (i < 3) band(-6.2 + i * 1, -5.7 + i * 1); }
    else if (o.livery === 'split') { band(3.6, 6.68); band(-6.35, -3.5); for (const s of [-1, 1]) b.box(6.9, .78, s * 2, 1.32, .06, 2.1, c2); }
    else if (o.livery === 'check') { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if ((i + (s > 0)) % 2) b.box(2.3 + i * .72, top(2.3 + i * .72) - .02, s * wide(2.3 + i * .72) * .5, .72, .1, wide(2.3 + i * .72), c2); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) b.box(-7.2 + j * .6, 3.5, -2.2 + i * .62, .6, .06, .62, '#f4eedf'); }
    const P = o.parts || {}; // Every part you fit shows on the car, and grows with its level.
    if (P.engine) b.box(-1.15, 2.95, 0, 1.1, .2 + .24 * P.engine, 1, c2).box(-.58, 3.02, 0, .06, .1 + .2 * P.engine, .7, K);
    for (const s of [-1, 1]) {
      if (P.turbo) b.box(.75, 2.05, s * 2.05, 1.1, .2 + .2 * P.turbo, .75, K).box(1.32, 2.14, s * 2.05, .06, .08 + .16 * P.turbo, .55, '#ff5b3e', 1);
      for (let i = 0; i < (P.cooling || 0) * 2; i++) b.box(-.7 - i * .55, 2.08 - i * .06, s * 1.95, .26, .22, 1.1, '#4fe6c6');
      if (P.brakes) b.box(4.3, 1.1, s * 2.05, .5 + .2 * P.brakes, .5 + .16 * P.brakes, .3, '#ffb045', 1);
      if (P.tyres) b.box(6.6, .75, s * 3.23, .5 + .4 * P.tyres, .5, .06, '#ffc53a');
      if (P.weight) b.box(-.4, .6, s * 2.72, 2 * P.weight, .5, .08, '#2b333b').box(-.4, .8, s * 2.78, 2 * P.weight, .08, .04, '#c9d0d4');
    }
    if (P.gearbox) b.box(-7.1, .5, 0, .6 + .25 * P.gearbox, .7, 1.6 + .5 * P.gearbox, '#c9d0d4');
    return b;
  }
  const tyres = {}; for (const [k, c] of [['S', '#ff3b2f'], ['M', '#f8c832'], ['W', '#3f8cff']]) { const b = new Mesh(); for (const s of [-1, 1]) b.wheel(4.3, 1.35, s * 2.9, 1.35, 1.4, '#0b0d11', c, 5, 10).wheel(-4.9, 1.5, s * 2.8, 1.5, 1.8, '#0b0d11', c, 5, 10); tyres[k] = b; }

  /* ---------- Street car: metres, nose to +x ---------- */
  const BODY = { kite: 1, brick: 1, bruiser: 1, swallow: 1, halo: 1 };
  function coupe(o) {
    return Tuner.build(o); // eslint-disable-line
  }
  const rim = c => Tuner.rim(c);

  /* ---------- Circuit path, shared by the 3D world and the minimap ---------- */
  // Each circuit is a loop of control points. All three share the start straight, the pit lane and the docks.
  const TRACKS = {
    harbor: { name: 'Harbor Street', ctrl: [[175, 497], [330, 502], [520, 505], [700, 502], [870, 500], [1020, 490], [1130, 440], [1170, 355], [1110, 290], [1000, 310], [890, 365], [765, 365], [690, 290], [735, 205], [840, 165], [875, 80], [960, 35], [1080, 30], [1175, -35], [1190, -135], [1110, -205], [960, -218], [780, -212], [600, -216], [430, -210], [290, -195], [195, -130], [215, -45], [305, -20], [400, -30], [470, 25], [440, 105], [350, 120], [265, 85], [165, 75], [60, 105], [-25, 180], [-15, 275], [35, 340], [40, 415], [85, 475]] },
    uptown: { name: 'Uptown Loop', ctrl: [[175, 497], [330, 502], [520, 505], [700, 502], [870, 500], [1040, 485], [1180, 420], [1260, 320], [1275, 180], [1235, 40], [1150, -80], [1020, -160], [860, -200], [700, -275], [540, -335], [380, -345], [250, -295], [180, -200], [210, -110], [320, -60], [420, 10], [430, 110], [350, 170], [250, 165], [160, 140], [70, 170], [10, 250], [20, 340], [50, 420], [100, 480]],
      secs: [['Uptown Straight', 'speed', 5], ['East Sweepers', 'sweep', 10], ['Skyline Run', 'speed', 15], ['Hilltop Hairpin', 'tight', 18], ['Market Bends', 'sweep', 23], ['Old Docks', 'cobble', 27]] },
    canal: { name: 'Canal Quarter', ctrl: [[175, 497], [330, 502], [520, 505], [700, 502], [870, 500], [960, 450], [960, 370], [880, 330], [780, 350], [700, 300], [700, 220], [780, 170], [860, 120], [860, 40], [780, -10], [660, 0], [560, 60], [480, 40], [450, -40], [500, -120], [460, -200], [340, -220], [240, -170], [230, -80], [150, -30], [60, -60], [0, 10], [20, 100], [100, 150], [110, 230], [40, 280], [10, 360], [40, 440], [100, 485]],
      secs: [['Canal Straight', 'speed', 5], ['Lock Hairpins', 'tight', 10], ['Bridge Esses', 'sweep', 14], ['Canal Side', 'canal', 19], ['Cathedral Cobbles', 'cobble', 24], ['Basin Turns', 'tight', 30]] },
    airstrip: { name: 'Airfield Run', ctrl: [[175,497],[330,502],[520,505],[700,502],[870,500],[1060,496],[1200,470],[1262,400],[1240,318],[1150,290],[1010,296],[860,300],[700,300],[560,292],[470,240],[470,160],[560,115],[700,110],[850,108],[1010,100],[1150,70],[1215,-10],[1180,-95],[1080,-125],[920,-128],[740,-130],[560,-132],[380,-130],[230,-120],[130,-60],[95,40],[80,150],[60,270],[50,380],[90,465]],
      secs: [["Runway", "speed", 5], ["Hangar Hairpin", "tight", 9], ["Taxiway", "speed", 13], ["Tower Turn", "tight", 16], ["Back Runway", "speed", 27], ["Fuel Depot", "sweep", 32]] },
    quarter: { name: 'Old Quarter', ctrl: [[175,497],[330,502],[520,505],[700,502],[870,500],[985,470],[1010,395],[940,350],[840,365],[740,375],[660,330],[680,255],[770,235],[870,240],[950,195],[930,115],[840,95],[740,120],[640,130],[570,75],[590,0],[670,-45],[660,-125],[570,-160],[470,-130],[420,-55],[440,35],[430,130],[360,190],[270,170],[215,95],[130,80],[60,130],[70,215],[150,265],[160,340],[80,385],[80,460]],
      secs: [["Market Street", "speed", 4], ["Chapel Hairpins", "tight", 12], ["Lantern Row", "cobble", 18], ["Bell Steps", "tight", 24], ["Weaver Bends", "sweep", 30], ["Potter Lane", "cobble", 36]] },
    park: { name: 'Parkland', ctrl: [[175,497],[330,502],[520,505],[700,502],[870,500],[1050,470],[1190,400],[1250,290],[1190,190],[1070,160],[950,190],[840,240],[720,230],[650,150],[700,60],[820,20],[960,10],[1080,-50],[1110,-160],[1020,-250],[870,-270],[720,-220],[590,-170],[450,-190],[320,-250],[190,-230],[120,-130],[160,-20],[260,50],[290,150],[220,240],[110,280],[40,360],[80,460]],
      secs: [["Gate Straight", "speed", 5], ["Lake Sweep", "sweep", 9], ["Boathouse", "tight", 14], ["Long Meadow", "sweep", 22], ["Oak Esses", "sweep", 28], ["Lower Field", "canal", 32]] },
    causeway: { name: 'The Causeway', ctrl: [[175,497],[330,502],[520,505],[700,502],[870,500],[1040,494],[1180,460],[1230,380],[1170,320],[1050,318],[930,250],[950,150],[1060,90],[1190,40],[1240,-60],[1200,-160],[1090,-200],[960,-190],[830,-150],[700,-110],[560,-90],[420,-110],[290,-160],[160,-160],[90,-80],[120,10],[230,50],[350,90],[360,180],[260,230],[130,240],[40,310],[40,410],[95,475]],
      secs: [["Harbor Road", "speed", 5], ["Seawall Hook", "tight", 9], ["Tide Flats", "canal", 14], ["Long Bridge", "speed", 22], ["Marsh Bends", "canal", 28], ["Lighthouse", "sweep", 32]] },
    stadium: { name: 'Stadium Park', ctrl: [[175,497],[330,502],[520,505],[700,502],[870,500],[1010,480],[1100,400],[1060,310],[950,300],[880,370],[770,380],[700,310],[740,220],[850,190],[980,190],[1100,140],[1130,40],[1050,-40],[920,-40],[820,30],[700,60],[590,10],[600,-90],[700,-150],[690,-240],[580,-290],[440,-280],[330,-220],[290,-110],[310,10],[350,120],[330,230],[230,280],[120,270],[40,320],[40,420],[100,480]],
      secs: [["Main Stand", "speed", 4], ["Tunnel Turn", "tight", 8], ["Infield", "tight", 13], ["Floodlight Sweep", "sweep", 19], ["The Bowl", "sweep", 28], ["Gate Cobbles", "cobble", 34]] }
  };
  /* New circuits. Fill cells of a grid outward from the start straight, never closing a hole, and drive round the edge of the shape.
     Then bend the whole thing so it stops looking like a grid. The same seed always gives the same circuit. */
  const PLACES_ = ['Lantern', 'Mercer', 'Saltfish', 'Copper', 'Halfway', 'Nightjar', 'Foundry', 'Chandler', 'Magpie', 'Tollgate', 'Orchard', 'Beacon', 'Cinder', 'Ferry', 'Sable', 'Juniper', 'Kingfisher', 'Ropewalk', 'Mission', 'Glasshouse', 'Sugar', 'Vesper', 'Harrow', 'Pelican', 'Marlin', 'Windward', 'Cutler', 'Brass', 'Mango', 'Parade'], KINDS_ = ['Street', 'Circuit', 'Loop', 'Quarter', 'Heights', 'Mile', 'Row', 'Ring', 'Yard', 'Point'];
  const WORD_ = { speed: ['Straight', 'Mile', 'Run', 'Avenue'], tight: ['Hairpin', 'Corner', 'Hook', 'Steps'], sweep: ['Sweep', 'Bends', 'Esses', 'Curve'], cobble: ['Cobbles', 'Lane', 'Alley'], canal: ['Lock', 'Basin', 'Weir', 'Low Road'] };
  function shape(R) {
    // A loop pinned to the start straight. It grows, keeps its distance from itself and from the edge of town, and so folds into bends and hairpins.
    const GAP = 118 + R() * 16, right = 1040 + R() * 210, top = -90 - R() * 230, goal = 3700 + R() * 950, P = [], pin = [[85, 470], [130, 488], [175, 497], [252, 500], [330, 502], [425, 504], [520, 505], [610, 504], [700, 502], [785, 501], [870, 500]];
    for (const p of pin) P.push([p[0], p[1], 1]);
    // Five ways to lay out a town circuit: a big loop, two kinds of step, a waist in the middle, and a low wide one.
    const kind = Math.floor(R() * 5), mx = 330 + R() * 330, my = 60 + R() * 130, t1 = top + R() * 60, t2 = top + R() * 60, Lx = 25;
    const via = kind === 0 ? [[right, 420], [right, 120], [right - 60, t1], [mx, t2], [Lx + 60, t1], [Lx, 150]] : kind === 1 ? [[right, 430], [right, my], [mx + 130, my], [mx + 100, t1], [Lx + 40, t2], [Lx, 120]] : kind === 2 ? [[right, 420], [right, 100], [right - 40, t1], [mx, t2], [mx - 20, my + 70], [Lx, my + 90]] : kind === 3 ? [[right, 440], [right - 40, my + 90], [right - 260, my], [right - 60, t1], [mx, t2], [Lx + 30, t1], [Lx + 230, my], [Lx, my + 110]] : [[right, 430], [right + 20, 130], [right * .62, my - 90], [mx, my + 90], [mx - 170, my - 130], [Lx, 90]];
    { const C = [[870, 500], ...via, [Lx + 10, 400], [85, 470]]; for (let i = 0; i < C.length - 1; i++) { const u = C[i], v = C[i + 1], n = Math.max(1, Math.round(Math.hypot(u[0] - v[0], u[1] - v[1]) / 44)); for (let k = i ? 0 : 1; k < n; k++) P.push([u[0] + (v[0] - u[0]) * k / n, u[1] + (v[1] - u[1]) * k / n, 0]); } }
    const hot = Array.from({ length: 5 }, () => { const p = P[14 + Math.floor(R() * (P.length - 18))]; return [p[0], p[1], 70 + R() * 90]; }), LMAX = 46;
    let len = 0;
    for (let it = 0; it < 260; it++) {
      const n = P.length, F = P.map(() => [0, 0]);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const k = Math.min(j - i, n - j + i); if (k < 4) continue; const dx = P[i][0] - P[j][0]; if (dx > GAP || dx < -GAP) continue; const dz = P[i][1] - P[j][1], g = k < 7 ? GAP * .62 : GAP, d2 = dx * dx + dz * dz; if (d2 < g * g) { const d = Math.sqrt(d2) || 1; const f = (g - d) / d * .24; F[i][0] += dx * f; F[i][1] += dz * f; F[j][0] -= dx * f; F[j][1] -= dz * f; } }
      len = 0; for (let i = 0; i < n; i++) { const p = P[i], a = P[(i + n - 1) % n], b = P[(i + 1) % n]; len += Math.hypot(p[0] - b[0], p[1] - b[1]); if (p[2]) continue; p[3] = p[0] + Math.max(-9, Math.min(9, F[i][0])) + ((a[0] + b[0]) / 2 - p[0]) * .42; p[4] = p[1] + Math.max(-9, Math.min(9, F[i][1])) + ((a[1] + b[1]) / 2 - p[1]) * .42; p[3] += Math.max(0, 15 - p[3]) * .5 - Math.max(0, p[3] - right) * .5; p[4] += Math.max(0, top - p[4]) * .5 - Math.max(0, p[4] - 470) * .5; }
      for (const p of P) if (!p[2]) { p[0] = p[3]; p[1] = p[4]; }
      if (it < 210 && len < goal) for (let q = 0; q < 4; q++) { const i = 11 + Math.floor(R() * (P.length - 12)), p = P[i]; if (R() < .05 || hot.some(o => Math.hypot(p[0] - o[0], p[1] - o[1]) < o[2])) { const b = P[(i + 1) % P.length]; P.splice(i + 1, 0, [(p[0] + b[0]) / 2 + (R() - .5) * 6, (p[1] + b[1]) / 2 + (R() - .5) * 6, 0]); } }
      for (let i = 10; i < P.length; i++) { const b = P[(i + 1) % P.length], d = Math.hypot(P[i][0] - b[0], P[i][1] - b[1]); if (d > LMAX) { P.splice(i + 1, 0, [(P[i][0] + b[0]) / 2, (P[i][1] + b[1]) / 2, 0]); i++; } }
    }
    // Control points about every 95 m, so the road runs smooth between them.
    const free = [P[10], ...P.slice(11), P[0]]; let L = 0; const cu = [0]; for (let i = 1; i < free.length; i++) cu.push(L += Math.hypot(free[i][0] - free[i - 1][0], free[i][1] - free[i - 1][1])); const m = Math.round(L / 95), out = []; let k = 0; for (let i = 1; i < m; i++) { const d = L * i / m; while (cu[k + 1] < d) k++; const t = (d - cu[k]) / (cu[k + 1] - cu[k]); out.push([free[k][0] + (free[k + 1][0] - free[k][0]) * t, free[k][1] + (free[k + 1][1] - free[k][1]) * t]); }
    return [[175, 497], [330, 502], [520, 505], [700, 502], [870, 500], ...out, [92, 472]];
  }
  const spline = C => { const o = []; C.forEach((b, i) => { const n = C.length, a = C[(i + n - 1) % n], d = C[(i + 1) % n], e = C[(i + 2) % n]; for (let j = 0; j < 12; j++) { const t = j / 12, f = q => .5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t); o.push([f(0), f(1)]); } }); return o; };
  // The numbers a circuit has to pass: length, room between two pieces of road, and no corner tighter than a car can take.
  function survey(C) {
    const p = spline(C), n = p.length, cu = [0]; for (let i = 0; i < n; i++) cu.push(cu[i] + Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1])); const L = cu[n]; let gap2 = 1e12, rad = 1e9; const bendA = [];
    for (let i = 0; i < n; i++) { for (let j = i + 4; j < n; j += 2) { const s = Math.min(cu[j] - cu[i], L - cu[j] + cu[i]); if (s < 150) continue; const ex = p[i][0] - p[j][0], ez = p[i][1] - p[j][1], e2 = ex * ex + ez * ez; if (e2 < gap2) gap2 = e2; } const a = p[(i + n - 3) % n], b = p[i], c = p[(i + 3) % n], A = Math.hypot(b[0] - a[0], b[1] - a[1]), B = Math.hypot(c[0] - b[0], c[1] - b[1]), K = Math.hypot(c[0] - a[0], c[1] - a[1]), T = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, R = T < 1e-6 ? 1e6 : A * B * K / (4 * T); rad = Math.min(rad, R); bendA.push(1 / R); }
    return { L, gap: Math.sqrt(gap2), rad, bendA, cu, minx: Math.min(...p.map(q => q[0])), maxx: Math.max(...p.map(q => q[0])), minz: Math.min(...p.map(q => q[1])), maxz: Math.max(...p.map(q => q[1])) };
  }
  function make(id, avoid = []) {
    if (TRACKS[id]) return id; const seed = parseInt(String(id).slice(1), 36) || 1, R = seeded(seed), pk = a => a[Math.floor(R() * a.length)];
    for (let go = 0; go < 90; go++) {
      const C = shape(R); if (!C || C.length < 24) continue; const q = survey(C); if (q.L < 3500 || q.L > 5000 || q.gap < 92 || q.rad < 33 || q.minz < -380 || q.maxz > 520 || q.minx < -45 || q.maxx > 1300) continue;
      // Six stretches of road after the start straight, each named for how much it bends.
      const n = C.length, secs = []; let first = 5; const last = n - 2, ends = [first]; for (let k = 1; k < 6; k++) ends.push(Math.round(first + (last - first) * k / 5)); if (new Set(ends).size < 6) continue; let used = {};
      const place = pk(PLACES_.filter(x => !avoid.includes(x))); const names = PLACES_.filter(x => x !== place).sort(() => R() - .5);
      // The bendiest stretch is always tight and the straightest is always quick. The ones between are shared out.
      const mean = ends.map((e, k) => { if (!k) return -1; let t = 0; for (let i = ends[k - 1] * 12; i < e * 12; i++) t += q.bendA[i] * (q.cu[i + 1] - q.cu[i]); return t / (q.cu[e * 12] - q.cu[ends[k - 1] * 12]); }), rank = [1, 2, 3, 4, 5].sort((a, b) => mean[b] - mean[a]), deck = pk([['tight', 'tight', 'cobble', 'sweep', 'speed'], ['tight', 'cobble', 'sweep', 'canal', 'speed'], ['tight', 'sweep', 'cobble', 'canal', 'sweep'], ['tight', 'tight', 'canal', 'sweep', 'speed'], ['cobble', 'tight', 'sweep', 'sweep', 'speed'], ['tight', 'canal', 'sweep', 'cobble', 'speed']]), kindOf = { 0: 'speed' }; rank.forEach((k, i) => { kindOf[k] = deck[i]; });
      ends.forEach((e, k) => { const type = kindOf[k]; used[type] = 1; secs.push([`${k ? names[k] : place} ${k ? pk(WORD_[type]) : 'Straight'}`, type, e]); });
      TRACKS[id] = { name: `${place} ${pk(KINDS_)}`, ctrl: C.map(p => p.map(Math.round)), secs, look: pk(['harbor', 'park', 'canal', 'airstrip', 'quarter', 'uptown', 'causeway', 'stadium']), made: go }; return id;
    }
    return 'harbor';
  }
  // One line on what a new circuit asks for, read from its own road.
  function blurb(id) {
    const T = TRACKS[id]; if (!T || !T.secs) return ''; const n = t => T.secs.filter(q => q[1] === t).length, nm = t => (T.secs.find(q => q[1] === t) || [''])[0];
    const v = [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 2, last = T.secs[5][1], main = n('tight') > 1 ? ['Hairpin after hairpin. Brakes and low-speed grip.', 'Stop, turn, go, again. Traction decides it.'][v] : last === 'speed' ? ['A flat-out run home. Get a good exit and you pass on the start straight.', 'It ends fast. Whoever is behind on the last lap has a chance.'][v] : last === 'tight' ? ['A slow corner ends the lap. Late brakers do well.', 'The lap is settled at the last corner. Save your brakes.'][v] : n('sweep') > 1 ? ['Fast bends that load the tyres. Grip wins.', 'It flows. Smooth drivers save tyres here.'][v] : ['A bit of everything. No car is perfect here.', 'Quick, then very slow. Set the car up for the slow part.'][v];
    return `${main}${n('cobble') ? ` ${nm('cobble')} is bumpy.` : ''}${n('canal') ? ` ${nm('canal')} floods first.` : ''}`;
  }
  const put = (id, T) => { TRACKS[id] = T; };
  const HARBOR_SECS = Sim.SECTIONS.map(q => ({ name: q.name, type: q.type, end: q.end, dist: q.dist }));
  // Time spent per metre in each kind of road, from the Harbor Street lap.
  const SLOW = { speed: 0.75, tight: 1.22, sweep: 0.97, cobble: 1.3, canal: 0.97 };
  let pts, N, cum, LEN, START, START_ABS = null, nor, bend, KN, KT, KD, SL, track = 'harbor';
  function build(id) {
    const T = TRACKS[id], CTRL = T.ctrl; track = id; pts = [];
    CTRL.forEach((b, i) => { const n = CTRL.length, a = CTRL[(i + n - 1) % n], d = CTRL[(i + 1) % n], e = CTRL[(i + 2) % n]; for (let j = 0; j < 12; j++) { const t = j / 12, f = q => .5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t); pts.push([f(0), f(1)]); } });
    N = pts.length; cum = [0]; pts.forEach((p, i) => { const q = pts[(i + 1) % N]; cum.push(cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
    LEN = cum[N]; if (START_ABS == null) START_ABS = 0.0583 * LEN; START = START_ABS / LEN;
    nor = pts.map((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    bend = pts.map((p, i) => { const a = nor[(i + N - 2) % N], b = nor[(i + 2) % N]; return a[0] * b[1] - a[1] * b[0]; });
    racing(); if (!T.secs) Sim.setSections(HARBOR_SECS);
    else {
      // Road share comes from the geometry, time share from how slow each kind of road is.
      const dist = T.secs.map(q => ((cum[q[2] * 12] / LEN - START) % 1 + 1) % 1), rest = 1 - dist[dist.length - 1] + dist[0];
      let tot = rest * SLOW[T.secs[0][1]]; for (let i = 1; i < dist.length; i++) tot += (dist[i] - dist[i - 1]) * SLOW[T.secs[i][1]];
      let run = dist[0] * SLOW[T.secs[0][1]]; const list = T.secs.map((q, i) => { if (i) run += (dist[i] - dist[i - 1]) * SLOW[q[1]]; return { name: q[0], type: q[1], dist: dist[i], end: run / tot }; });
      Sim.setSections(list);
    }
    // Race time to road distance: quick through the straights, slow through the hairpins, smooth in between.
    KN = Sim.SECTIONS.map(q => [q.end, q.dist]); KT = []; KD = []; for (let w = -1; w < 2; w++) for (const [t, d] of KN) { KT.push(t + w); KD.push(d + w); }
    SL = KT.map((t, i) => { if (!i || i === KT.length - 1) return 1; const h = KT[i] - KT[i - 1], g = KT[i + 1] - KT[i], a = (KD[i] - KD[i - 1]) / h, b = (KD[i + 1] - KD[i]) / g; return 3 * (h + g) / ((2 * g + h) / a + (g + 2 * h) / b); });
  }
  // A circuit's outline as an SVG path, for the season calendar.
  const outline = id => { const C = TRACKS[id].ctrl, n = C.length, p = []; C.forEach((b, i) => { const a = C[(i + n - 1) % n], d = C[(i + 1) % n], e = C[(i + 2) % n]; for (let j = 0; j < 4; j++) { const t = j / 4; p.push([0, 1].map(q => Math.round(.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t)))); } }); return `M${p.map(q => q.join(' ')).join('L')}Z`; };
  // The racing line: wide in, clip the inside, wide out. A narrow average of the bend minus a wide one gives exactly that shape.
  let rl = [], turn = [];
  function racing() {
    const step = LEN / N, avg = (a, w) => { const m = Math.max(1, Math.round(w / step)); return a.map((_, i) => { let t = 0, u = 0; for (let j = -m; j <= m; j++) { const k = 1 - Math.abs(j) / (m + 1); t += a[(i + j + N * 4) % N] * k; u += k; } return t / u; }); };
    const c = bend.map((b, i) => Math.max(-1, Math.min(1, b * 60 / Math.max(6, Math.hypot(pts[(i + 2) % N][0] - pts[(i + N - 2) % N][0], pts[(i + 2) % N][1] - pts[(i + N - 2) % N][1]))))), a = avg(c, 28), w = avg(c, 130);
    turn = a; rl = a.map((v, i) => Math.max(-6.2, Math.min(6.2, v * 13 - w[i] * 9)));
  }
  const lookup = (a, s, on) => a[idx(s, on)];
  function idx(s, on) { const d = (((road(s) + on / LEN + START) % 1) + 1) % 1 * LEN; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; } return lo; }
  const lineAt = (s, on = 0) => lookup(rl, s, on), turnAt = (s, on = 0) => lookup(turn, s, on);
  build('harbor');
  function road(s) { const f = s - Math.floor(s); let i = 0; while (KT[i + 1] <= f) i++; const h = KT[i + 1] - KT[i], t = (f - KT[i]) / h, u = t * t, v = u * t; return (2 * v - 3 * u + 1) * KD[i] + (v - 2 * u + t) * h * SL[i] + (3 * u - 2 * v) * KD[i + 1] + (v - u) * h * SL[i + 1]; }
  const at = (s, side = 0, on = 0) => atD(road(s) + on / LEN, side);
  const secOf = i => { const d = ((cum[i] / LEN - START) % 1 + 1) % 1; return Sim.SECTIONS.find(q => d < q.dist) || Sim.SECTIONS[0]; };
  function atD(s, side = 0) {
    const d = (((s + START) % 1) + 1) % 1 * LEN; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
    const j = (lo + 1) % N, t = (d - cum[lo]) / (cum[lo + 1] - cum[lo]), nx = nor[lo][0] + (nor[j][0] - nor[lo][0]) * t, nz = nor[lo][1] + (nor[j][1] - nor[lo][1]) * t;
    return [pts[lo][0] + (pts[j][0] - pts[lo][0]) * t + nx * side, pts[lo][1] + (pts[j][1] - pts[lo][1]) * t + nz * side, Math.atan2(-nx, nz)];
  }
  const near = (x, z) => { let m = 1e9; for (const p of pts) m = Math.min(m, Math.hypot(p[0] - x, p[1] - z)); return m; };
  const YAW = .6, PITCH = .7, FADE = [-Math.sin(YAW), -Math.cos(YAW)];

  function city() {
    const b = new Mesh(), r = seeded(21), lights = [], anim = [];
    b.quad([-900, -.1, -1100], [2000, -.1, -1100], [2000, -.1, 566], [-900, -.1, 566], '#28303c').quad([-900, -7, 566], [2000, -7, 566], [2000, -.1, 566], [-900, -.1, 566], '#4a5260').quad([-112, .25, -420], [-64, .25, -420], [-64, .25, 566], [-112, .25, 566], '#0e3a4c', 3).box(-113, 0, 73, 2, 1.6, 986, '#7b8390').box(-63, 0, 73, 2, 1.6, 986, '#7b8390').quad([-900, 0, 566], [2000, 0, 566], [2000, 0, 1700], [-900, 0, 1700], '#0e3a4c', 3).box(968, 0, 565, 2060, 1.4, 2.4, '#7b8390').box(-506, 0, 565, 788, 1.4, 2.4, '#7b8390');
    /* Track, kerbs, walls and fences */
    const Q = (i, l, h, y, c, m) => { const j = (i + 1) % N, p = pts[i], q = pts[j], a = nor[i], z = nor[j]; b.quad([p[0] + a[0] * l, y, p[1] + a[1] * l], [q[0] + z[0] * l, y, q[1] + z[1] * l], [q[0] + z[0] * h, y, q[1] + z[1] * h], [p[0] + a[0] * h, y, p[1] + a[1] * h], c, m); };
    const pitZone = i => pts[i][0] > 300 && pts[i][0] < 735 && pts[i][1] > 455;
    // Each circuit has its own kerbs and its own ground beside them.
    const LOOK = { harbor: ['#d93a26', '#f1ead9', '#4a5361'], uptown: ['#d93a26', '#f2c14b', '#3f6b4a'], canal: ['#2f7fd0', '#f1ead9', '#4a5361'], airstrip: ['#e8742a', '#f1ead9', '#566070'], quarter: ['#f1ead9', '#20262f', '#4a4038'], park: ['#d93a26', '#f2c14b', '#3f7a45'], causeway: ['#17a596', '#f1ead9', '#6f6a52'], stadium: ['#d93a26', '#f2c14b', '#5a3f86'] }[TRACKS[track].look || track], grass = track === 'park' || track === 'uptown';
    const V = (i, o) => [pts[i][0] + nor[i][0] * o, pts[i][1] + nor[i][1] * o], band = (i, o0, o1, w, y, c, m) => { const j = (i + 1) % N, a = V(i, o0 - w), b2 = V(j, o1 - w), d = V(j, o1 + w), e = V(i, o0 + w); b.quad([a[0], y, a[1]], [b2[0], y, b2[1]], [d[0], y, d[1]], [e[0], y, e[1]], c, m); };
    const ads = ['CRANE', 'PIER 9', 'NITRO', 'POPS', 'GRID', 'MARLOWE', 'HARBOR'], adC = ['#c42b1c', '#0f7f74', '#d98a10', '#29406e', '#8a2456'];
    for (let i = 0; i < N; i++) {
      Q(i, -21, 21, 0, '#3b4452'); const ty = secOf(i).type; Q(i, -14, 14, .06, { speed: '#3d4552', tight: '#343b46', sweep: '#414a59', cobble: '#5b4a42', canal: '#33525f' }[ty], 2); if (ty === 'cobble') for (let k = 0; k < 7; k++) Q(i, -13.6 + k * 4, -11.8 + k * 4, .09, (i + k) % 2 ? '#7a6353' : '#4a3b36', 2); if (ty === 'speed' && i % 3 === 0) for (const q of [-9, 8]) Q(i, q, q + 1, .1, '#44e2cd'); { // Rubber laid down on the racing line, darkest where cars brake and turn, with skid marks into the corners
        const j = (i + 1) % N, a = Math.max(-9, Math.min(9, rl[i] * 1.15)), d = Math.max(-9, Math.min(9, rl[j] * 1.15)), hard = Math.abs(turn[i]) > .2; if (ty !== 'cobble') { band(i, a, d, 3.4, .075, '#323a46', 2); band(i, a, d, 1.9, .085, hard ? '#232932' : '#2b323d', 2); }
        if (Math.abs(turn[(i + 5) % N]) > .3 && Math.abs(turn[i]) < .3) for (const w of [-2.6, 2.6]) band(i, a + w, d + w, .5, .1, '#1a1f27', 2); }
      // Ground beyond the kerb: grass, or painted run-off with stripes on the outside of corners
      for (const s of [-1, 1]) { if (s < 0 && pitZone(i)) continue; Q(i, s * 16.4, s * 20, .12, LOOK[2], grass ? 4 : 0); if (!grass && Math.abs(turn[i]) > .16 && turn[i] * s < 0 && i % 2) Q(i, s * 14.4, s * 20, .14, dim(LOOK[2], 1.45)); }
      const curve = Math.abs(bend[i]) > .09, j = (i + 1) % N;
      for (const s of [-1, 1]) {
        if (curve) for (let k = 0; k < 4; k++) { const f = (t, o) => [pts[i][0] + (pts[j][0] - pts[i][0]) * t + (nor[i][0] + (nor[j][0] - nor[i][0]) * t) * o * s, .35, pts[i][1] + (pts[j][1] - pts[i][1]) * t + (nor[i][1] + (nor[j][1] - nor[i][1]) * t) * o * s]; b.quad(f(k / 4, 13.2), f((k + 1) / 4, 13.2), f((k + 1) / 4, 16.4), f(k / 4, 16.4), (k + i * 4) % 4 < 2 ? LOOK[0] : LOOK[1]); } else Q(i, s * 13, s * 13.7, .1, '#e9e4d6');
        if (s < 0 && pitZone(i)) continue;
        const p = pts[i], q = pts[j], a = nor[i], z = nor[j], O = 20 * s, c = Math.floor(i / 3) % 2 ? '#e9e4d6' : dim(LOOK[0], .88), w = (o, y0, y1, k, m) => b.quad([p[0] + a[0] * o, y0, p[1] + a[1] * o], [q[0] + z[0] * o, y0, q[1] + z[1] * o], [q[0] + z[0] * o, y1, q[1] + z[1] * o], [p[0] + a[0] * o, y1, p[1] + a[1] * o], k, m);
        w(O, 0, 2.3, c); w(O + 1.4 * s, 0, 2.3, dim(c, .7)); b.quad([p[0] + a[0] * O, 2.3, p[1] + a[1] * O], [q[0] + z[0] * O, 2.3, q[1] + z[1] * O], [q[0] + z[0] * (O + 1.4 * s), 2.3, q[1] + z[1] * (O + 1.4 * s)], [p[0] + a[0] * (O + 1.4 * s), 2.3, p[1] + a[1] * (O + 1.4 * s)], dim(c, 1.1));
        b.box(p[0] + a[0] * (O + .7 * s), 2.3, p[1] + a[1] * (O + .7 * s), .45, 5.2, .45, '#8b95a2'); w(O + .7 * s, 7.1, 7.4, '#8b95a2'); w(O + .7 * s, 4.8, 5, '#66707e');
        if (curve && bend[i] * s < 0 && i % 2) b.cone(p[0] + a[0] * (O - 2 * s), 0, p[1] + a[1] * (O - 2 * s), 1.6, 1.6, 2.6, i % 4 === 1 ? '#15181e' : '#d8d2c2', 7);
      }
    }
    /* Street lamps, which really light the track */
    for (let i = 0; i < 52; i++) { const s = i % 2 ? 1 : -1, p = atD(i / 52, 23.5 * s); if (s < 0 && p[1] > 440 && p[0] > 290 && p[0] < 745) continue; const c = i % 5 === 4 ? '#44e2cd' : '#ffcf8a', ax = Math.sin(p[2]) * s, az = -Math.cos(p[2]) * s; lampPost(b, p[0], p[1], 21, ax, az, c); lights.push([p[0] + ax * 7, 18, p[1] + az * 7, 88, c, 1.2]); }
    /* Start line, grid boxes and gantry */
    const L = (s, o, y = .13) => { const p = atD(s, o); return [p[0], y, p[1]]; }, u = 1 / LEN;
    for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) b.quad(L(j * 2 * u, -14 + i * 2), L(j * 2 * u + 2 * u, -14 + i * 2), L(j * 2 * u + 2 * u, -12 + i * 2), L(j * 2 * u, -12 + i * 2), (i + j) % 2 ? '#f4eedf' : '#14181f');
    for (let i = 0; i < 8; i++) { const s = road(-.0075 * i) - 1 - 2 * u, o = i % 2 ? 5 : -5; b.quad(L(s + 8 * u, o - 4), L(s + 8.8 * u, o - 4), L(s + 8.8 * u, o + 4), L(s + 8 * u, o + 4), '#e9e4d6'); }
    { const p = atD(4 * u); b.box(p[0], 0, p[1] - 17, 2, 20, 2, '#1b2027').box(p[0], 0, p[1] + 17, 2, 20, 2, '#1b2027').box(p[0], 17, p[1], 3, 6, 36, '#171c23'); for (let i = 0; i < 5; i++) b.box(p[0] + 1.6, 18.6, p[1] - 9 + i * 4.5, .5, 2.4, 2.4, '#ff3322', 1); lights.push([p[0] + 6, 14, p[1], 60, '#ff6a4a', .8]); }
    /* Pit lane, garages, crews */
    b.quad([300, .05, 466], [735, .05, 466], [735, .05, 486], [300, .05, 486], '#4a5361', 2); for (let x = 305; x < 730; x += 12) b.quad([x, .12, 467.4], [x + 7, .12, 467.4], [x + 7, .12, 468.2], [x, .12, 468.2], '#f8c832');
    b.box(516, 0, 487.2, 420, 2.2, 1, '#c42b1c'); for (let k = 0; k < 9; k++) b.text(ads[k % 7], 318 + k * 46, .4, 487.75, .32, '#f4eedf', 0); for (let x = 310; x < 730; x += 14) b.box(x, 2.2, 487.2, .5, 4, .5, '#8b95a2'); b.box(516, 6, 487.2, 420, .4, .4, '#8b95a2');
    const team = ['#e9e4d4', '#2dd4bf', '#f5b73d', '#fd573f', '#6d82e8', '#a3d63a', '#c070e8', '#8d9aa8'];
    b.box(516, 0, 434, 424, 24, 6, '#20262f').box(516, 13, 448, 424, 2, 34, '#d8d3c4').box(516, 24, 446, 430, 2, 40, '#454e5b').box(516, 15, 452, 420, 9, 20, '#142836');
    for (let i = 0; i < 8; i++) {
      const x = 332 + i * 52.6, c = team[i]; b.box(x - 26, 0, 451, 2, 24, 28, '#e4dfd0').box(x, 0, 438, 50, 13, 2, dim(c, .55)).quad([x - 25, .08, 438], [x + 25, .08, 438], [x + 25, .08, 466], [x - 25, .08, 466], '#a5a99f').box(x, 10.8, 465, 50, 2.6, 1, c).text(['LYL', 'VAN', 'KIM', 'REI', 'VOS', 'HAL', 'DUM', 'PRY'][i], x - 5, 11.1, 465.6, .45, '#14181f', 0);
      b.box(x, 12.4, 450, 34, .5, 1.6, '#fff6dc', 1); lights.push([x, 9, 456, 42, '#fff0d0', 1.15]);
      for (let k = 0; k < 6; k++) b.quad([x - 23 + k * 7.8, 16.3, 462.1], [x - 16.6 + k * 7.8, 16.3, 462.1], [x - 16.6 + k * 7.8, 22.6, 462.1], [x - 23 + k * 7.8, 22.6, 462.1], k % 2 ? '#2f6b84' : '#e8c987', k % 2 ? 0 : 1);
      if (i !== 3) b.add(formula(c, dim(c, .55), i + 1), x + 2, .1, 451, Math.PI / 2 * (i % 2 ? 1 : -1), .95); for (const [q, z] of [[-14, 470], [14, 470], [-14, 480], [14, 480]]) b.quad([x + q - 2, .13, z], [x + q + 2, .13, z], [x + q + 2, .13, z + .6], [x + q - 2, .13, z + .6], '#f4eedf');
      for (let k = 0; k < 3; k++) for (let y = 0; y < 3; y++) b.cone(x - 20 + k * 3.6, y * 1.7, 443, 1.6, 1.6, 1.5, '#12151b', 7); b.box(x + 19, 0, 443, 6, 6, 4, dim(c, .8)).box(x + 19, 6, 443, 6, .5, 4, '#cfd4d6');
      for (let k = 0; k < 7; k++) person(b, x - 19 + r() * 38, 456 + r() * 10, 2.9, r, 0, c); for (let k = 0; k < 4; k++) person(b, x - 20 + r() * 40, 458, 2.7, r, 15);
      b.box(x + 4, 0, 489.4, 11, .5, 3, '#30353d').box(x + 4, 5.4, 489, 12, .7, 4.4, c).box(x - 1.4, 0, 487.6, .5, 5.4, .5, '#8b95a2').box(x + 9.4, 0, 487.6, .5, 5.4, .5, '#8b95a2');
    }
    b.box(300, 26, 446, 2, 10, 2, '#8b95a2').box(516, 26, 462, 96, 9, 2, '#14181f'); b.text('MIDNIGHT GRID', 474, 28, 463.2, 1.12, '#fd573f'); lights.push([516, 30, 474, 70, '#fd573f', .7]);
    /* Grandstands: tiers of fans who bounce */
    function stand(x, z, w, rows, c, name) {
      for (let q = -w / 2; q <= w / 2; q += w / 6) for (let k = 0; k <= rows; k += 1) if (near(x + q, z + 3 - k * 4.4) < 26) return;
      for (let k = 0; k < rows; k++) { b.box(x, 0, z - k * 4.4, w, 3 + k * 2.6, 4.4, k % 2 ? '#5b6573' : '#6a7583'); for (let q = -w / 2 + 2.5; q < w / 2 - 1; q += 2.9) if (r() < .86) person(b, x + q + r() * .6, z - k * 4.4 + .4, 2.3, r, 3 + k * 2.6); }
      const back = z - rows * 4.4, h = 3 + rows * 2.6; for (const q of [-1, 1]) b.box(x + q * w * .48, 0, back, 1.4, h + 14, 1.4, '#39434f'); b.box(x, h + 13, back + 7, w + 4, 1.2, 18, c).box(x, h + 7, back - .6, w * .7, 6, 1, '#14181f').text(name, x - name.length * 2.2, h + 7.8, back + .1, .95, '#44e2cd'); lights.push([x, h + 10, back + 12, 70, '#ffe9c0', .9]);
      for (let q = -w / 2; q < w / 2; q += 9) b.box(x + q, 0, z + 3, 8, 2.4, .6, pick(r, adC));
    }
    stand(640, -243, 190, 7, '#c42b1c', 'NEON MILE'); stand(1010, 280, 84, 5, '#0f7f74', 'DOCKSIDE'); stand(355, -58, 110, 5, '#29406e', 'OLD TOWN');
    const kept = [[516, 450, 232, 40], [640, -260, 104, 36], [1010, 268, 50, 26], [355, -70, 62, 26], [-88, 73, 30, 500], [1010, 190, 40, 36]], clash = (x, z, w, d) => kept.some(k => Math.abs(x - k[0]) < k[2] + w / 2 && Math.abs(z - k[1]) < k[3] + d / 2);
    /* City blocks. Towers that would hide the track from the camera are kept low. */
    const wall = ['#5a4a58', '#48586a', '#6b5148', '#3f5560', '#575f70', '#7a5a4a'], neon = ['#fd573f', '#44e2cd', '#ff4fa0', '#f8c832', '#68d4f3'];
    for (let x = -546; x < 1560; x += 54) for (let z = -694; z < 548; z += 52) {
      const w = 34 + r() * 10, d = 32 + r() * 10, X = x + 27, Z = z + 26, t = r(); const gone = near(X, Z); if (gone < 47 || clash(X, Z, w, d)) continue; const far = gone > 190;
      let cap = 150; for (let h = 6; h < 150; h += 6) { const o = h / Math.tan(PITCH); if ([[0, 0], [w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].some(k => near(X + k[0] + FADE[0] * o, Z + k[1] + FADE[1] * o) < 24)) { cap = h - 6; break; } }
      b.box(X, 0, Z, w + 7, .7, d + 7, '#59626f');
      if (t < .2 || cap < 9) {
        b.quad([X - w / 2, .8, Z - d / 2], [X + w / 2, .8, Z - d / 2], [X + w / 2, .8, Z + d / 2], [X - w / 2, .8, Z + d / 2], '#3f6b4a', 4);
        for (let k = 0; k < (far ? 3 : 7); k++) { const p = X + (r() - .5) * w * .85, q = Z + (r() - .5) * d * .85, s = Math.min(1, cap / 13 + .3) * (.8 + r() * .5); b.box(p, .7, q, 1.2 * s, 4 * s, 1.2 * s, '#4a3426'); const g = pick(r, ['#2f6a4c', '#3a7d52', '#275a4a']); b.cone(p, 3 * s, q, 4.6 * s, 2.6 * s, 4.6 * s, g, 7).cone(p, 6.4 * s, q, 3.6 * s, .4, 6 * s, dim(g, 1.2), 7); } for (let k = 0; k < 3; k++) person(b, X + (r() - .5) * w, Z + d / 2 + 1.5, 2.6, r, .7); continue;
      }
      const h = Math.min(cap, t < .45 ? 16 + r() * 16 : 34 + r() * 86), c = pick(r, wall); b.box(X, .7, Z, w, h, d, c, 0, dim(c, .8)).box(X, h + .7, Z, w + 1.4, 1.6, d + 1.4, dim(c, 1.25), 0, dim(c, .62));
      const lit = .2 + r() * .3, tone = pick(r, ['#ffd58a', '#ffe9b8', '#9fe6e0']); for (let y = 7; y < h - 5; y += 7) { for (let k = 0; k < Math.floor(w / 6) - 1; k++) { const p = X - w / 2 + 4 + k * 6, on = r() < lit; if (on || !far) b.quad([p, y, Z + d / 2 + .12], [p + 3.4, y, Z + d / 2 + .12], [p + 3.4, y + 3.8, Z + d / 2 + .12], [p, y + 3.8, Z + d / 2 + .12], on ? tone : '#1b2836', on ? 1 : 0); } for (let k = 0; k < Math.floor(d / 6) - 1; k++) { const p = Z - d / 2 + 4 + k * 6, on = r() < lit; if (on || !far) b.quad([X + w / 2 + .12, y, p], [X + w / 2 + .12, y, p + 3.4], [X + w / 2 + .12, y + 3.8, p + 3.4], [X + w / 2 + .12, y + 3.8, p], on ? tone : '#1b2836', on ? 1 : 0); } }
      b.box(X, .7, Z + d / 2 + 1.4, w * .8, 4.6, 2.6, '#141a22').box(X, 5.2, Z + d / 2 + 2.6, w * .84, .8, 4.6, pick(r, adC)).quad([X - w * .36, 1.4, Z + d / 2 + 2.8], [X + w * .36, 1.4, Z + d / 2 + 2.8], [X + w * .36, 4.6, Z + d / 2 + 2.8], [X - w * .36, 4.6, Z + d / 2 + 2.8], pick(r, ['#ffcf8a', '#7fe8dc', '#ff9ac4']), 1);
      for (let k = 0; k < 3; k++) b.box(X + (r() - .5) * w * .6, h + 1.6, Z + (r() - .5) * d * .6, 4 + r() * 5, 2 + r() * 4, 4 + r() * 4, '#6b7583');
      if (h > 60 && r() < .5) { b.box(X, h + 2, Z, 1, 16, 1, '#8b95a2').box(X, h + 18, Z, 1.6, 1.6, 1.6, '#ff2a1a', 1); } if (r() < .4 && h > 20) { const s = pick(r, ['HOTEL', 'BAR', 'RAMEN', 'CRANE', 'CLUB', '24H', 'DINER']), p = Math.min(1.5, w * .8 / (s.length * 4)), n = pick(r, neon); b.box(X, h - 9, Z + d / 2 + .6, s.length * 4 * p + 2, 5 * p + 2, .8, '#10141b').text(s, X - s.length * 2 * p + p / 2, h - 8, Z + d / 2 + 1.2, p, n); }
      if (r() < .45) { const k = pick(r, ['#c5392a', '#d8d2c2', '#2f6b84', '#f8c832', '#30353d']); b.add(coupe({ c: k, wheels: 1, body: pick(r, ['kite', 'brick', 'bruiser', 'halo']) }), X + (r() - .5) * w * .5, 0, Z + d / 2 + 6.4, r() < .5 ? 0 : Math.PI, 2.7); }
    }
    /* Rook Tower */
    if (near(1010, 190) > 70) { const X = 1010, Z = 190; b.box(X, 0, Z, 74, 3, 66, '#6d7480').box(X, 3, Z, 54, 130, 46, '#2a2f3a').box(X - 6, 133, Z - 4, 36, 40, 32, '#343a47'); for (let y = 9; y < 128; y += 5) { b.quad([X - 25, y, Z + 23.2], [X + 25, y, Z + 23.2], [X + 25, y + 2, Z + 23.2], [X - 25, y + 2, Z + 23.2], y % 3 ? '#4a2430' : '#ff8a6a', y % 3 ? 0 : 1).quad([X + 27.2, y, Z - 21], [X + 27.2, y, Z + 21], [X + 27.2, y + 2, Z + 21], [X + 27.2, y + 2, Z - 21], '#7a3a3a', 1); } b.text('CRANE', X - 26, 112, Z + 24, 2.9, '#fd573f'); lights.push([X, 116, Z + 40, 90, '#fd573f', .8]); }
    /* Docks: containers, cranes, boats, and Pier 9 */
    const box = ['#b5402c', '#2b6f86', '#d98a10', '#3f7d5a', '#8a93a0', '#6a3f78']; for (let x = -250; x < 1250; x += 23) { if (near(x, 548) < 32 || (x > -128 && x < -48)) continue; for (let y = 0; y < (near(x, 548) < 60 ? 1 : 2 + Math.floor(r() * 2)); y++) if (r() < .85) container(b, x, y * 7, 548, 20, 7, 8, pick(r, box), true); }
    for (const x of [-160, 960, 1130]) { for (const p of [-14, 14]) for (const z of [540, 560]) b.box(x + p, 0, z, 2, 62, 2, '#d95a2a'); b.box(x, 60, 550, 34, 3, 24, '#d95a2a').box(x, 63, 580, 5, 4, 110, '#e8703a').box(x, 40, 606, 1, 22, 1, '#222831').box(x, 34, 606, 16, 6, 7, '#2b6f86').box(x, 66, 540, 1.6, 1.6, 1.6, '#ff2a1a', 1); }
    b.box(330, -2, 660, 60, 3, 190, '#4a5260', 0, '#3a4350').box(330, 1, 752, 60, 1.4, 2, '#e9e4d6'); for (let k = 0; k < 6; k++) { container(b, 306, 1, 590 + k * 24, 8, 7, 20, pick(r, box)); b.add(coupe({ c: pick(r, ['#2f9c86', '#fd573f', '#e9e4d6', '#f8c832', '#5b6fd6']), wheels: 1, wing: k % 2 }), 318, 1, 584 + k * 26, .5, 2.7); for (let q = 0; q < 6; q++) person(b, 326 + r() * 26, 584 + k * 24 + r() * 18, 2.7, r, 1); } b.box(330, 1, 748, 1.6, 26, 1.6, '#39434f').box(330, 21, 748, 34, 11, 1.6, '#10141b').text('PIER 9', 319, 23.4, 749, 1, '#44e2cd'); lights.push([330, 22, 730, 100, '#44e2cd', 1.2], [340, 18, 620, 90, '#ffcf8a', 1]);
    for (const [x, z, s] of [[520, 640, 1], [760, 690, 1.4], [120, 640, 1.2], [930, 640, .9]]) { b.hull([[x - 26 * s, 0, 5 * s, 6 * s, 7 * s], [x + 18 * s, 0, 5 * s, 6 * s, 7 * s], [x + 30 * s, 2, .5, 8 * s, 1]], '#b0402e', z).box(x - 14 * s, 6 * s, z, 14 * s, 9 * s, 10 * s, '#e9e4d6').box(x - 14 * s, 11 * s, z, 14.4 * s, 2 * s, 10.4 * s, '#ffe2a0', 1); lights.push([x - 10, 14, z + 8, 50, '#ffcf8a', .8]); }
    return { mesh: b.upload(), lights };
  }

  /* ---------- Pier 9: 48 m pieces of drag strip, in three versions ---------- */
  const CH = 48;
  function pier(v) {
    const b = new Mesh(), r = seeded(60 + v), H = CH / 2;
    b.quad([-H, 0, -4.4], [H, 0, -4.4], [H, 0, 6], [-H, 0, 6], '#343c49', 2).quad([-H, .01, -16], [H, .01, -16], [H, .01, -4.4], [-H, .01, -4.4], '#454d59').quad([-H, 0, 6], [H, 0, 6], [H, 0, 30], [-H, 0, 30], '#343c49', 2);
    for (let x = -H; x < H; x += 6) b.quad([x, .015, -.16], [x + 3, .015, -.16], [x + 3, .015, .02], [x, .015, .02], '#e9e4d6'); b.quad([-H, .015, 3.5], [H, .015, 3.5], [H, .015, 3.62], [-H, .015, 3.62], '#f8c832').quad([-H, .015, -3.8], [H, .015, -3.8], [H, .015, -3.68], [-H, .015, -3.68], '#e9e4d6');
    // Guard rail with sponsor boards
    b.box(0, .42, -4.5, CH, .34, .1, '#c2c8cc').box(0, .52, -4.43, CH, .06, .06, '#7d8790'); for (let x = -H + 1; x < H; x += 3) b.box(x, 0, -4.6, .16, .8, .12, '#7d8790');
    const ads = ['PIER 9', 'NITRO', 'GRANT', 'CRANE']; for (let k = 0; k < 4; k++) { const x = -18 + k * 12; b.box(x, .02, -4.42, 4.6, .4, .05, ['#c42b1c', '#0f7f74', '#d98a10', '#29406e'][(k + v) % 4]).text(ads[(k + v) % 4], x - 1, .09, -4.37, .052, '#f4eedf', 0); }
    // Crowd, parked tuners, containers, lamps
    for (let k = 0; k < 42; k++) person(b, -H + r() * CH, -5.3 - r() * 1.6, 1, r, 0, null, r() < .4);
    const C = ['#e9e4d6', '#f5b73d', '#3f6fd8', '#b5402c', '#7a3f9a', '#3a3f4a', '#2f9c86']; for (let k = 0; k < 6; k++) b.add(coupe({ c: pick(r, C), wheels: 1, body: pick(r, Object.keys(BODY)), wing: Math.floor(r() * 4), stripe: r() < .6 ? pick(r, ['#f4eedf', '#14181f', '#44e2cd', '#fd573f']) : 0, livery: pick(r, ['slash', 'spray', 'fade', 'line']), seed: k + 3, hood: r() < .4 ? '#14181f' : 0, rack: r() < .25, blower: r() < .2, flare: r() < .4 ? '#14181f' : 0 }), -20 + k * 8, 0, -9 - r() * .4, -.5 + r() * .25, 1);
    const box = ['#7a3226', '#234e60', '#8f6018', '#345c46', '#4a3258']; for (let k = 0; k < 7; k++) if (r() < .16) container(b, -H + 3.5 + k * 6.9, 0, -13.4, 6.4, 2.2, 2.2, pick(r, box), true);
    for (const x of [-12, 12]) { b.box(x, 0, -4.9, .14, 5.4, .14, '#39434f').box(x, 5.3, -4.2, .16, .12, 1.6, '#39434f').box(x, 5.16, -3.6, .4, .12, .5, '#ffdca0', 1); }
    if (v === 0) { b.box(0, 0, -11.6, .2, 5.6, .2, '#39434f').box(5, 0, -11.6, .2, 5.6, .2, '#39434f').box(2.5, 4.2, -11.5, 7.4, 1.9, .2, '#10141b').text('PIER 9', -.6, 4.6, -11.36, .27, '#44e2cd'); }
    if (v === 1) { b.box(-4, 0, -11, 5, 2.6, 2.4, '#d8d2c2').box(-4, 2.6, -11, 5.4, .2, 2.8, '#c42b1c').quad([-6, 1.1, -9.76], [-2, 1.1, -9.76], [-2, 2.1, -9.76], [-6, 2.1, -9.76], '#ffcf8a', 1).text('RAMEN', -5.4, 2.95, -10, .15, '#ff4fa0'); }
    if (v === 2) { b.add(truck(), 4, 0, -11.2, 0, 1); }
    return b.upload();
  }
  function truck() { const b = new Mesh(); b.box(-1.6, .7, 0, 5.4, .16, 2, '#4a3a30').box(2.1, .5, 0, 1.7, 1.9, 2, '#e4e0d4').box(2.5, 1.4, 0, 1, .7, 2.04, '#142530').box(2.98, .8, 0, .06, .3, 1.4, '#1f6f66').box(2.98, .6, .7, .08, .16, .3, '#fff2cc', 1); for (const x of [-3.4, 2.1]) for (const s of [-1, 1]) b.wheel(x, .46, s * .9, .46, .3, '#0b0d11', '#c9d0d4', 6); b.add(coupe({ c: '#a5281e', wheels: 1 }), -1.7, .78, 0, Math.PI); return b; }
  // Far shore: a miniature skyline and a suspension bridge that drift slowly behind the strip.
  function shore() {
    const b = new Mesh(), r = seeded(5); b.quad([-200, -1, -34], [200, -1, -34], [200, -1, -16], [-200, -1, -16], '#12303f');
    for (let l = 0; l < 2; l++) for (let x = -90; x < 90; x += .7 + r() * .7) { const w = .6 + r() * .9, h = (.5 + r() * r() * (l ? 1.3 : 2.3)) * (Math.abs(x % 34) < 9 ? 1.5 : .75), z = l ? -20 : -24, c = l ? '#2b2740' : '#5a3654'; b.box(x, -1, z, w, h + 1, 1, c); for (let y = .2; y < h - .3; y += .2) for (let p = -w / 2 + .08; p < w / 2 - .1; p += .18) if (r() < .3) b.quad([x + p, y, z + .52], [x + p + .07, y, z + .52], [x + p + .07, y + .08, z + .52], [x + p, y + .08, z + .52], pick(r, ['#ffcf8a', '#ffe9b8', '#7fe8dc']), 1); }
    for (const x of [-36, 24]) { b.box(x, 0, -18, .22, 3.9, .22, '#8a2f2a').box(x, 3.9, -18, .3, .18, .3, '#ff5a3a', 1); for (let k = -10; k <= 10; k++) { const y = 1.15 + k * k * .025; b.box(x + k * 1.1, 1.1, -18, .05, Math.max(.1, y - 1.1), .05, '#8a4a44'); b.box(x + k * 1.1, y, -18, .09, .07, .07, '#ffd58a', 1); } } b.box(0, .95, -18, 180, .16, .5, '#8a4a44');
    return b.upload();
  }
  /* ---------- Harbour Road, for the traffic run. Pieces are 48 long. The way you drive is +x. ---------- */
  const SEG = 48, facing = (b, str, x, y, z, px, c) => { const t = new Mesh(); t.text(str, -str.length * 2 * px, 0, 0, px, c, 1); b.add(t, x, y, z, Math.PI / 2); };
  function palm(b, x, z, r) { const h = 6 + r() * 2.4, l = (r() - .5) * 1.6; for (let i = 0; i < 6; i++) b.cone(x + l * (i / 6) ** 2, i * h / 6, z, .26 - i * .022, .24 - i * .022, h / 6 + .02, i % 2 ? '#5a4230' : '#6b5038', 6); const X = x + l * .8; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + r(), c = Math.cos(a), s = Math.sin(a), g = i % 2 ? '#1f6b4a' : '#2f8a58'; let p = [X, h, z]; for (let k = 1; k < 4; k++) { const q = [X + c * k * 1.05, h + .5 * k - .3 * k * k, z + s * k * 1.05], w = .42 * (1 - k * .22); b.quad([p[0] - s * .4, p[1], p[2] + c * .4], [p[0] + s * .4, p[1], p[2] - c * .4], [q[0] + s * w, q[1], q[2] - c * w], [q[0] - s * w, q[1], q[2] + c * w], g); p = q; } } }
  function shop(b, x, z, w, d, h, c, r) {
    b.box(x, 0, z, w, h, d, c, 0, dim(c, .7)).box(x, h, z, w + .3, .4, d + .3, dim(c, .6)); const warm = ['#ffcf8a', '#ffe9b8', '#7fe8dc', '#ff9ec4'], F = z + d / 2 + .04, B = x - w / 2 - .04;
    for (let y = 4.2; y < h - 1.4; y += 2.6) { for (let i = 0; i < Math.floor(w / 2.4); i++) { const X = x - w / 2 + 1.3 + i * 2.4, on = r() < .5; b.quad([X - .6, y, F], [X + .6, y, F], [X + .6, y + 1.5, F], [X - .6, y + 1.5, F], on ? pick(r, warm) : '#142530', on ? 1 : 0); } for (let i = 0; i < Math.floor(d / 2.6); i++) { const Z = z - d / 2 + 1.3 + i * 2.6, on = r() < .5; b.quad([B, y, Z - .6], [B, y, Z + .6], [B, y + 1.5, Z + .6], [B, y + 1.5, Z - .6], on ? pick(r, warm) : '#142530', on ? 1 : 0); } }
    const a = pick(r, ['#c42b1c', '#0f7f74', '#d98a10', '#29406e', '#7a3f9a']); b.quad([x - w * .4, .6, F], [x + w * .4, .6, F], [x + w * .4, 2.6, F], [x - w * .4, 2.6, F], pick(r, warm), 1).box(x, 2.8, z + d / 2 + .7, w * .92, .22, 1.5, a); for (let i = 0; i < w; i += 2) b.box(x - w * .46 + i, 2.6, z + d / 2 + 1.42, 1, .24, .06, '#f4eedf');
  }
  const SIGNS = [['PATTY', '#ffc53a'], ['RUM BAR', '#ff5b8f'], ['JERK', '#ff7a3a'], ['CUTS', '#4fe6c6'], ['TYRES', '#ffc53a'], ['DANCE', '#ff5b8f'], ['FISH', '#6cc8ff'], ['HOTEL', '#4fe6c6']];
  function street(zone, v) {
    const b = new Mesh(), r = seeded(90 + v * 7 + (zone === 'docks' ? 300 : zone === 'bridge' ? 600 : 0)), L = SEG, W = zone === 'docks' ? 5.6 : 9.2, flat = (x0, x1, z0, z1, y, c, m) => b.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c, m);
    flat(0, L, -W, W, 0, zone === 'docks' ? '#3d4048' : '#343c49', 2); const dash = z => { for (let x = 1; x < L; x += 8) flat(x, x + 3.4, z - .08, z + .08, .02, '#d9dcd6'); }, line = (z, c) => flat(0, L, z - .08, z + .08, .02, c);
    if (zone === 'docks') { dash(-1.8); dash(1.8); line(-5.3, '#ffc53a'); line(5.3, '#ffc53a'); } else { dash(-5.4); dash(-1.8); dash(5.4); if (zone === 'coast') { line(1.62, '#ffc53a'); line(1.98, '#ffc53a'); } else dash(1.8); line(-8.9, '#e9e4d6'); line(8.9, '#e9e4d6'); }
    const lamp = (x, s, c = '#ffdca0') => { b.box(x, 0, s * (W + 1), .2, 7.4, .2, '#39434f').box(x, 7.3, s * (W - .4), .18, .16, 3, '#39434f').box(x, 7.12, s * (W - 1.6), .7, .18, .9, c, 1); };
    if (zone === 'coast') {
      b.box(L / 2, 0, -11, L, .22, 3.6, '#7d7a72').box(L / 2, .22, -9.3, L, .04, .24, '#b7b1a2').box(L / 2, 0, 11.2, L, .22, 4, '#7d7a72').box(L / 2, .22, 9.3, L, .04, .24, '#b7b1a2'); flat(0, L, -60, -12.8, .02, '#3a3f44');
      let x = 0; while (x < L - 5) { const w = Math.min(L - x, 8 + r() * 7), h = 5.5 + Math.floor(r() * 4) * 2.6; shop(b, x + w / 2, -18.4, w - .8, 11, h, pick(r, ['#8a4a3a', '#3f6b73', '#b08a4a', '#6a4a6e', '#4a6a58', '#a85a48']), r); if (r() < .75) { const q = pick(r, SIGNS); const wd = q[0].length * .72 + .5, zz = -12.7 + wd / 2; b.box(x + .6, 4.3, zz, .25, 1.6, wd, '#10141b'); facing(b, q[0], x + .44, 4.64, zz + .09, .18, q[1]); } x += w; }
      for (let i = 0; i < 5; i++) person(b, 3 + r() * (L - 6), -10.6 - r() * 1.4, 1, r, .22, null, r() < .4);
      flat(0, L, 13.2, 240, -.6, '#0f3040', 3); b.box(L / 2, .2, 13, L, .7, .4, '#c9c0aa'); for (let i = 0; i < 3; i++) palm(b, 5 + i * 16 + r() * 4, 11.6, r); for (let i = 0; i < 2; i++) if (r() < .6) { const X = r() * L, Z = 34 + r() * 60; b.hull([[X - 5, -.6, 1, .6, 1.5], [X + 3, -.6, 1, .6, 1.6], [X + 6, .2, .1, .9, .2]], '#d8d2c2', Z).box(X - 1, .6, Z, 3, 1.6, 2, '#29406e').box(X - 1, 2.2, Z, .3, .3, .3, '#ff5a3a', 1); }
      lamp(6, -1); lamp(30, 1);
    } else if (zone === 'docks') {
      flat(0, L, -60, -W, -.02, '#4a4740'); flat(0, L, W, 60, -.02, '#4a4740'); const C = ['#7a3226', '#234e60', '#8f6018', '#345c46', '#4a3258', '#a34b2a'];
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const n = 1 + Math.floor(r() * 3); for (let k = 0; k < n; k++) container(b, 6 + i * 12, k * 2.9, s * (9 + r() * .5), 11.2, 2.8, 2.8, pick(r, C), true); if (r() < .7) container(b, 6 + i * 12, 0, s * 13.5, 11.2, 2.8 * (1 + Math.floor(r() * 3)), 2.8, pick(r, C), true); }
      for (const x of [12, 36]) { b.box(x, 0, 7, .22, 9, .22, '#39434f').box(x, 9, 6.6, .5, .4, 1.4, '#ffb45a', 1); }
      if (v === 0) { for (const s of [-1, 1]) for (const x of [20, 30]) b.box(x, 0, s * 17, 1, 24, 1, '#c42b1c'); b.box(25, 23, 0, 11, 1.4, 38, '#c42b1c').box(25, 21, 3, 4, 2, 4, '#e9e4d6').box(25, 24.4, 0, .5, .5, .5, '#ff5a3a', 1); }
    } else {
      b.box(L / 2, -1.4, 0, L, 1.38, 21, '#5a4a48'); flat(0, L, -240, -10.6, -9, '#0f3040', 3); flat(0, L, 10.6, 240, -9, '#0f3040', 3);
      for (const s of [-1, 1]) { b.box(L / 2, .5, s * 9.8, L, .16, .2, '#c9d0d4').box(L / 2, 1, s * 9.8, L, .16, .2, '#c9d0d4'); for (let x = 2; x < L; x += 4) b.box(x, 0, s * 9.8, .2, 1.1, .2, '#7d8790'); const y = x => 1.6 + ((v ? x : L - x) / L) ** 2 * 19; for (let x = 0; x < L; x += 4) { const a = y(x), c = y(x + 4); b.quad([x, a, s * 10.2], [x + 4, c, s * 10.2], [x + 4, c + .45, s * 10.2], [x, a + .45, s * 10.2], '#d9573f'); b.box(x, 1, s * 10.2, .1, Math.max(.1, a - 1), .1, '#a8463a'); b.box(x, a + .5, s * 10.2, .34, .34, .34, '#ffd58a', 1); } }
      if (v === 0) { for (const s of [-1, 1]) b.box(1, -9, s * 10.4, 2.2, 32, 2, '#b8402c'); b.box(1, 14, 0, 1.6, 2, 21, '#b8402c').box(1, 20.4, 0, 1.6, 1.8, 21, '#b8402c').box(1, 23, -10.4, .8, .8, .8, '#ff5a3a', 1).box(1, 23, 10.4, .8, .8, .8, '#ff5a3a', 1); }
      lamp(14, -1); lamp(38, 1);
    } return b.upload();
  }
  // The split: one arch to the docks, one to the bridge. You cannot see past it, so nothing changes in front of you.
  function gate() {
    const b = new Mesh(), c = '#5a3f4e'; b.box(0, 7, 0, 3, 7, 74, c).box(0, 0, -23, 3, 7, 27.4, c).box(0, 0, 23, 3, 7, 27.4, c).box(0, 0, -1.8, 3.2, 7, .9, '#ffc53a').box(0, 14, 0, 3.6, .8, 75, '#3a2836');
    const dark = (z0, z1) => b.quad([-1.2, 0, z0], [-1.2, 0, z1], [-1.2, 7, z1], [-1.2, 7, z0], '#07090d', 1); dark(-9.3, -2.2); dark(-1.4, 9.3); b.box(-1.7, 7.5, -5.7, .3, 3, 7.4, '#0f5c55').box(-1.7, 7.5, 3.9, .3, 3, 10.4, '#8f2a1c'); facing(b, 'DOCKS', -1.9, 8, -5.7, .34, '#d8fff6'); facing(b, 'BRIDGE', -1.9, 8, 3.9, .4, '#ffe9c0'); return b.upload();
  }
  function lorry(k, c) {
    const b = new Mesh(), W = '#142530', wh = (xs, r, w) => { for (const x of xs) for (const s of [-1, 1]) b.wheel(x, r, s * w, r, .34, '#0b0d11', '#aab4bb', 6); }, tail = (x, w, y) => { for (const s of [-1, 1]) b.box(x, y, s * w, .08, .28, .34, '#ff2a1a', 1); }, head = (x, w, y) => { for (const s of [-1, 1]) b.box(x, y, s * w, .08, .28, .34, '#fff2cc', 1); };
    if (k === 'bus') { b.box(0, .5, 0, 10.4, 2.7, 2.4, c).box(0, 3.2, 0, 10, .2, 2.1, '#e9e4d6').box(0, 1.1, 0, 10.42, .3, 2.44, '#ffc53a'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(-4.1 + i * 1.6, 1.8, s * 1.21, 1.3, .9, .04, i % 3 ? '#ffe2a8' : W, i % 3 ? 1 : 0); b.box(-5.21, 1.8, 0, .04, .9, 2, W).box(5.21, 1.4, 0, .04, 1.4, 2.1, W).box(-1, 3.4, 0, 3, .24, 1.2, '#c9c0aa'); wh([-3.4, 3.4], .5, 1.06); tail(-5.24, .95, .8); head(5.24, .95, .8); }
    if (k === 'truck') { b.box(-1, .9, 0, 6, 2.6, 2.3, c, 0, dim(c, 1.15)).box(-1, .55, 0, 6.2, .3, 1.8, '#1b2027'); for (let i = 0; i < 6; i++) b.box(-3.6 + i, 1, 0, .12, 2.4, 2.36, dim(c, .8)); b.box(3.1, .5, 0, 1.8, 2.2, 2.2, '#e4e0d4').box(3.75, 1.6, 0, .6, .8, 2.24, W); wh([-3, -1.8, 3], .52, 1); tail(-4.05, .9, .9); head(4.02, .85, .8); }
    if (k === 'van') { b.hull([[-2.6, .4, 1, 2.3, .92], [1.1, .4, 1, 2.3, .92], [2, .4, 1, 1.3, .95], [2.6, .4, .95, 1.1, .9]], c, 0, 0, dim(c, 1.12)).box(-2.62, 1.3, 0, .04, .7, 1.5, W).quad([1.14, 2.2, -.85], [1.14, 2.2, .85], [2.02, 1.36, .9], [2.02, 1.36, -.9], W); for (const s of [-1, 1]) b.box(.2, 1.4, s * .99, 1.6, .55, .04, W); wh([-1.6, 1.6], .4, .84); tail(-2.63, .8, .9); head(2.62, .7, .7); }
    if (k === 'pickup') { b.box(0, .45, 0, 4.6, .55, 1.86, c).box(.35, 1, 0, 1.7, .75, 1.6, W).box(.3, 1.7, 0, 1.4, .12, 1.56, c).box(-1.35, 1, .86, 1.8, .4, .12, c).box(-1.35, 1, -.86, 1.8, .4, .12, c).box(-2.24, 1, 0, .12, .4, 1.8, c).box(-1.3, 1, 0, 1.6, .05, 1.6, '#4a3a30').box(-1.4, 1.05, .2, .8, .5, .8, '#a8794a'); wh([-1.45, 1.4], .42, .82); tail(-2.32, .75, .7); head(2.32, .7, .65); }
    return b.upload();
  }
  function patrol() { const b = coupe({ c: '#f4eedf', lower: '#14181f', hood: '#14181f', body: 'brick', wheels: 1, rim: '#8b98a4', wing: 0 }); b.box(-.2, 1.5, 0, .4, .1, 1.3, '#14181f'); return b.upload(); }
  const setTrack = id => { if (TRACKS[id] && id !== track) build(id); };
  return { make, blurb, put, survey, formula, tyres, coupe, rim, city, pier, shore, street, gate, lorry, patrol, SEG, at, atD, secOf, near, get pts() { return pts; }, get nor() { return nor; }, get LEN() { return LEN; }, get track() { return track; }, TRACKS, setTrack, YAW, PITCH, CH, person, seeded, lineAt, turnAt, outline, BODY };
})();

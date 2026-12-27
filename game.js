// Midnight Grid: story flow, controls and sound. Rules live in sim.js, drawing in art.js.
{
  const S = Sim, $ = s => document.querySelector(s), app = $('#app');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let typer = 0, loop = 0, keys = null, scene = 'title';
  const fresh = () => ({ ...S.START, cash: 60, debt: 90, season: true, pace: 0, bet: null, practice: [], best: 0, odds: null, won: null, junoTrust: 55, trustD: { juno: 55, teo: 62 }, driver: 'juno', decisions: [], forecast: [45, 55, 75, 85][Math.floor(Math.random() * 4)], seed: Math.floor(Math.random() * 1e9), st: Story.fresh(), car: { ...CAR0 }, grid: { juno: { ...GRID0.juno }, teo: { ...GRID0.teo } }, partsBy: { juno: { ...P0 }, teo: { ...P0 } }, setup: { juno: { ...S.STOCK }, teo: { ...S.STOCK } }, runs: 4, laps: { juno: [], teo: [] }, opp: 'marcus', pink: false, pts: {}, ptsName: {}, touches: [], passes: [] });
  const CAR0 = { paint: '#fd573f', stripe: '#f4eedf', hood: '#1b1e25', lower: '#1b1e25', rim: '#e8c25a', glow: '#ff3f7a', wing: 1, fast: 0, num: '05', body: 'kite', livery: 'slash', flare: '#1b1e25', rack: 0, blower: 0 };
  const GRID0 = { juno: { paint: '#fd573f', trim: '#1b2027', livery: 'plain', num: '7' }, teo: { paint: '#ff8fc7', trim: '#1b2027', livery: 'plain', num: '5' } };
  const P0 = { engine: 0, turbo: 0, tyres: 0, gearbox: 0, weight: 0, brakes: 0, cooling: 0, nitro: 0 };
  // Saves from before two cars had one set of parts. Both cars get a copy, so nothing bought is lost.
  const load = s => { const n = { ...fresh(), ...s }; if (s.parts && !s.partsBy) n.partsBy = { juno: { ...P0, ...s.parts }, teo: { ...P0, ...s.parts } }; delete n.parts; n.car = { ...CAR0, ...(s.car || {}) }; if (s.car && !s.car.body) { n.car.body = s.car.fast ? 'swallow' : 'kite'; n.car.livery = 'line'; } n.grid = { juno: { ...GRID0.juno, ...(s.grid || {}).juno }, teo: { ...GRID0.teo, ...(s.grid || {}).teo } }; const nz = Math.max(n.partsBy.juno.nitro || 0, n.partsBy.teo.nitro || 0); n.partsBy.juno.nitro = n.partsBy.teo.nitro = nz; return n; };
  let G = fresh();

  /* ---------- Sound: sound.js makes it, this wires it to the buttons ---------- */
  let muted = false, talking = true;
  const hum = (hz, vol) => Snd.engine(hz, vol), beep = (hz, len, vol) => Snd.tone(hz, len, vol);
  $('#mute').onclick = e => { muted = !muted; e.target.textContent = muted ? 'Sound off' : 'Sound on'; Snd.setMuted(muted); };
  $('#voice').onclick = e => { talking = !talking; e.target.textContent = talking ? 'Voice on' : 'Voice off'; Snd.setVoice(talking); };
  addEventListener('pointerdown', Snd.unlock); addEventListener('keydown', Snd.unlock);

  /* ---------- Scene helpers ---------- */
  const money = n => `$${n}k`;
  function bar() {
    const put = (id, t) => { const e = $(id); if (e.textContent === t) return; const was = e.textContent; e.textContent = t; if (was) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } };
    put('#b-cash', money(G.cash)); put('#b-debt', money(G.debt)); put('#b-heat', `${G.heat}`); put('#b-stake', `${G.stake}%`); $('#m-heat').style.width = `${Math.min(100, G.heat)}%`; $('#m-stake').style.width = `${Math.min(100, G.stake)}%`; $('.mtr.heat').classList.toggle('hot', G.heat >= 50); $('.mtr.crane').classList.toggle('hot', G.stake >= 44);
  }
  // A chequered flag sweeps across when the scene changes. Paper falls when you make the podium.
  const wipe = () => { if (calm) return; const w = $('#wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); };
  const confetti = () => { if (calm) return; const d = document.createElement('div'), C = ['#ff5b3e', '#ffc53a', '#4fe6c6', '#fff1d6', '#ff8fc7']; d.className = 'conf'; d.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${C[i % 5]};animation-delay:${(Math.random() * .9).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.8).toFixed(2)}s;--r:${Math.round(Math.random() * 900 - 450)}deg;--x:${Math.round(Math.random() * 160 - 80)}px"></i>`).join(''); document.body.append(d); setTimeout(() => d.remove(), 5200); };
  const WHO = { dot: ['Pops Grant', 'Chief mechanic'], juno: ['Tasha Reid', 'Lead driver'], teo: ['Leon Brooks', 'Second driver'], rook: ['Silas Crane', 'Owns part of your team'] };
  const whoOf = id => WHO[id] || [Story.name(id), id === 'jade' && G.st && G.st.flags.jade_in ? 'On your pit wall' : id === 'desmond' && G.st && (G.st.season > 2) ? 'Your uncle. Not dead' : Story.role(id)];
  const talk = (id0, words, id = id0 === 'dot' && gone() ? 'jade' : id0) => `<div class="talk ${id}">${Art.face(id, whoOf(id)[0])}<div><p class="name">${whoOf(id)[0]}<span>${whoOf(id)[1]}</span></p><p class="line">${words}</p></div></div>`;
  const fst = code => FN[code] || (S.FIRST || {})[code] || code;
  const opt = (v, t, d, tag = '') => `<button class="opt" data-v="${v}" aria-pressed="false"><strong>${t}${tag ? `<small class="${/^Key/.test(tag) ? 'key' : ''}">${tag}</small>` : ''}</strong><span>${d}</span></button>`;
  const place = (name, sub) => `<section class="scene"><div class="view" id="host"></div><h2 class="place">${name}<span>${sub}</span></h2><div class="dlg" id="dlg"></div></section>`;
  const panel = html => { clearInterval(typer); keys = null; const b = $('#dlg'); b.onclick = null; b.className = 'dlg menu'; b.innerHTML = html; };
  // A conversation. Each beat is [speaker, line, replies]. A reply is [label, beats that follow, what it changes].
  function play(beats, done) {
    const q = [...beats], box = $('#dlg'); let finish = null;
    const sms = ['night', 'after'].includes(document.body.dataset.scene), past = [], bub = (id, t) => `<div class="bb${id === 'dot' ? ' us' : id === 'me' ? ' us me' : ''}">${id === 'me' ? '' : Art.face(id, whoOf(id)[0])}<p>${t}</p></div>`;
    const next = () => {
      clearInterval(typer); const b = q.shift(); if (!b) { done(); return; } const [id, text, replies] = b; box.className = sms ? `dlg sms${id === 'dot' ? ' us' : ''}` : 'dlg';
      box.innerHTML = (sms && past.length ? `<div class="thread">${past.slice(-2).join('')}</div>` : '') + talk(id, '<span></span><span class="unsaid"></span>') + `<div class="turn" hidden>${replies ? replies.map((r, i) => `<button class="reply" data-i="${i}">${r[0]}</button>`).join('') : '<button class="on">Continue</button>'}</div><button class="skip">Skip</button>`;
      const [shown, rest] = box.querySelectorAll('.line span'), turn = box.querySelector('.turn'); let n = 0; box.querySelector('.line').after(turn);
      const put = () => { shown.textContent = text.slice(0, n); rest.textContent = text.slice(n); };
      finish = () => { clearInterval(typer); n = text.length; put(); turn.hidden = false; finish = null; if (sms) past.push(bub(id, text)); if (replies) box.querySelector('.skip').hidden = true; };
      put(); if (calm) finish(); else typer = setInterval(() => { n += 2; if (n >= text.length) finish(); else put(); }, 28);
      box.querySelector('.skip').onclick = e => { e.stopPropagation(); if (replies) { if (finish) finish(); return; } const at = q.findIndex(x => x[2]); if (at < 0) { done(); return; } q.splice(0, at); next(); if (finish) finish(); };
      box.querySelectorAll('.reply').forEach(x => { x.onclick = e => { e.stopPropagation(); const r = replies[x.dataset.i]; if (sms) past.push(bub('me', r[0])); if (r[2]) r[2](); q.unshift(...r[1]); next(); }; });
      box.onclick = () => { if (finish) finish(); else if (!replies) next(); };
      keys = (e, down) => { if (!down || e.repeat || e.target.closest?.('button')) return; const k = e.key; if (k === ' ' || k === 'Enter') box.onclick(); else if (replies && !finish && replies[k - 1]) box.querySelectorAll('.reply')[k - 1].click(); else return; e.preventDefault(); };
    };
    next();
  }
  const pierLoop = cheer => { const host = $('#host'); if (calm) loop = requestAnimationFrame(() => Art.meet(host, 1, .016, false)); else run((dt, t) => Art.meet(host, t, dt, cheer)); };
  const on = (id, f) => { $('#' + id).onclick = f; };
  const paintGrid = () => { for (const d of ['juno', 'teo']) Art.setGrid(CODEOF[d], { ...(G.grid || GRID0)[d], parts: { ...G.partsBy[d], nitro: 0 } }); if (G.st && G.st.season) Art.setRivals(Rivals.parts(G)); };
  // Every scene goes through here: stop the old loop, draw, scroll up.
  function show(name, html) { paintGrid(); cancelAnimationFrame(loop); clearInterval(typer); keys = null; hum(60, 0); Snd.mix(); Snd.hush(); if (scene && scene !== name && ['hub', 'practice', 'race', 'finish', 'garage', 'title'].includes(name)) wipe(); scene = name; document.body.dataset.scene = name; app.innerHTML = html; bar(); scrollTo(0, 0); }
  function run(f) { let last = performance.now(); const tick = t => { const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; loop = requestAnimationFrame(tick); f(dt, t / 1000); }; loop = requestAnimationFrame(tick); }
  function picker(done) { app.querySelectorAll('.opt').forEach(b => { b.onclick = () => { app.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', x === b)); done(b.dataset.v); }; }); }

  /* ---------- Season: title, scenes, the garage hub ---------- */
  const LENGTHS = [6, 8, 12], RACES = () => (G.st && G.st.races) || 8, CLASSIC = ['harbor', 'park', 'canal', 'airstrip', 'quarter', 'uptown', 'causeway', 'stadium'], PTS = [25, 18, 15, 12, 10, 8, 6, 4];
  // In season 3 the voice on the pit wall can change. The advice then comes from the journal Pops left you.
  const gone = () => !!(G.st && G.st.flags.pops_dead), PN = () => gone() ? 'Jade' : 'Pops';
  const T_ = () => People.T(G), sid = d => T_().seat[d === 'juno' ? 'REI' : 'BRO'], simId = p => T_().seat.REI === p ? 'juno' : 'teo';
  const whoIs = d => People.D[sid(d)], bold = d => whoIs(d).arch === 'bold', isT = d => sid(d) === 'tasha', isL = d => sid(d) === 'leon', PR = { she: ['she', 'her', 'her'], he: ['he', 'him', 'his'], they: ['they', 'them', 'their'] }, pr = d => PR[whoIs(d).p];
  // Puts today's people in the cars: their skills, names, faces and voices.
  function castAll() {
    Art.ALIAS.jk = 'jade'; const t = People.init(G); for (const code of ['REI', 'BRO']) { const id = t.seat[code], p = People.D[id], k = People.grown(G, id), slot = People.slotOf(code), v = VOX[p.v];
      S.cast(code, { name: p.n, tag: p.tag, arch: p.arch, pace: k.pace, wear: p.wear, sk: k.sk, fit: p.fit, trust: p.trust, fix: p.fix, hook: p.hook, reck: p.reck }); FN[code] = People.first(id); WHO[slot] = [p.n, G.driver === slot ? 'Lead driver' : 'Second driver']; Art.ALIAS[slot] = id;
      SAY[slot] = v.SAY; BACK[slot] = v.BACK; MOAN[slot] = v.MOAN; AFTER[slot] = v.AFTER; OOPS_[slot] = v.OOPS; LIKE[slot] = p.line || v.LIKE; for (const q in QUICK) QUICK[q][slot] = v.ASK[q]; }
    const away = {}; for (const code in t.grid) { const id = t.grid[code], p = People.D[id]; if (p.home === code) { S.castRival(code, null); continue; } const k = People.grown(G, id); S.castRival(code, { name: p.n, tag: p.tag, pace: k.pace, sk: k.sk, fit: p.fit, ex: !!t.ex[id] }); if (t.ex[id]) away[id] = [code, People.TEAMS[code]]; SCOUT[code] = t.ex[id] ? `Used to drive for you, and knows your habits. ${p.hint}` : p.hint; }
    // One name per person everywhere: first names, and three letters of them on the board.
    { const used = {}; S.FIRST = {}; for (const code of ['REI', 'BRO', ...Rivals.grid(G).map(x => x[0])]) { const n = FN[code] && t.seat[code] ? FN[code] : Rivals.first(Rivals.idAt(G, code)); S.FIRST[code] = n; const u = n.toUpperCase(); let g = u.slice(0, 3); if (used[g]) g = u.slice(0, 2) + u.at(-1); used[g] = 1; S.TAG[code] = g; S.WET[code] = People.WET[FN[code] && t.seat[code] ? t.seat[code] : Rivals.idAt(G, code)] || 0; } }
    Story.seats(t.seat.REI, t.seat.BRO, away); G.wages = People.wages(G); Coach.API.slip = People.crewFx(G).slip;
  }
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ } } };
  const save = () => store.set('mg-season', { ...G, decisions: [] });
  function toast(m, long) { const t = $('#toast'); if (!t || !m) return; t.innerHTML = m; t.hidden = false; clearTimeout(toast.k); toast.k = setTimeout(() => { t.hidden = true; }, long ? 7000 : 4200); }
  /* Every season gets its own circuits: the first race of a new save is always Harbor Street, then new ones, with an old favourite now and then. */
  function maps() {
    const s = G.st, R = RACES(); let m = s.maps;
    if (!m || m.s !== s.season) { const old = !m && !s.races; if (old) s.races = 8; m = s.maps = { s: s.season, ids: old ? [...CLASSIC] : [], T: {} }; }
    for (const id in m.T) if (!Models.TRACKS[id]) Models.put(id, m.T[id]);
    while (m.ids.length < R) {
      const i = m.ids.length, been = s.been = s.been || []; let id = '';
      if (!i && s.season === 1) id = 'harbor'; else if (i % 3 === 2) { let left = CLASSIC.filter(x => !been.includes(x) && !m.ids.includes(x)); if (!left.length) { s.been = []; left = CLASSIC.filter(x => !m.ids.includes(x)); } id = left[Math.floor(Math.random() * left.length)]; }
      if (id) s.been.push(id); else { id = Models.make('g' + Math.floor(1 + Math.random() * 2e9).toString(36), m.ids.map(x => trackName(x).split(' ')[0])); if (m.ids.includes(id)) id = CLASSIC.find(x => !m.ids.includes(x)); else if (!CLASSIC.includes(id)) m.T[id] = Models.TRACKS[id]; }
      m.ids.push(id);
    }
    return m.ids;
  }
  const trackOf = () => maps()[Math.min(G.st.week, RACES() - 1)], trackName = id => Models.TRACKS[id].name;
  const cityLoop = () => { const host = $('#host'); if (calm) loop = requestAnimationFrame(() => Art.map(host, 1, 0)); else run((dt, t) => Art.map(host, t, dt)); };
  const night_ = w => /harbou?r road|midnight|drag|pier|\b2 ?am\b/i.test(w || '');
  // Street cars: the garage sets ours, tonight's opponent sets theirs.
  const QUIP = {
    marcus: { passed: ['Enjoy it. It is short.', 'Your uncle did that once.'], by: ['Move, Marlowe.', 'Too slow.'], near: ['You drive like you want to die.'], cop: ['They are here for you.'], hit: ['Was that a wall or a bus?'] },
    rico: { passed: ['Okay, that was clean.', 'Tell me somebody filmed that.'], by: ['Wave to the camera!', 'Bye bye!'], near: ['You are insane. I love it.'], cop: ['Cops everywhere!'], hit: ['Ouch. Posting that.'] },
    jade: { passed: ['You braked later than me. Noted.', 'Interesting line.'], by: ['Third gear. You were in fourth.', 'Predictable.'], near: ['Forty centimetres. I counted.'], cop: ['Two minutes early.'], hit: ['That was avoidable.'] }
  };
  const OPP = {
    marcus: { power: 1.07, skill: 0.74, car: { body: 'bruiser', livery: 'slash', flare: '#14181f', hood: '#14181f', blower: 1, rack: 0, c: '#2b2e36', lower: '#c42b1c', wing: 2, stripe: '#e02f24', rim: '#e8ecec', glow: '#ff3322', num: '13', name: '' }, hello: "Marlowe. Your uncle used to lose to me here every Friday. Family tradition?", win: "Lucky. Say it. You got lucky.", lose: "Same as your uncle. Every Friday." },
    rico: { power: 1.065, skill: 0.62, car: { body: 'halo', livery: 'fade', flare: 0, hood: 0, blower: 0, rack: 1, c: '#2dd4bf', lower: '#14323a', wing: 1, stripe: '#f4eedf', rim: '#ff4fa0', glow: '#44e2cd', num: '', name: '' }, hello: "Smile, the crowd's filming. Let's give them something.", win: "Okay, that one's going viral. For you. Ugh.", lose: "Thanks for the content, Marlowe." },
    jade: { power: 1.055, skill: 0.5, car: { body: 'swallow', livery: 'panel', flare: '#1d2b52', hood: 0, blower: 0, rack: 0, c: '#f8c832', lower: '#1d2b52', wing: 3, stripe: '#f4eedf', rim: '#e8ecec', glow: '#68d4f3', num: '', name: 'KIM 8' }, hello: "Your second gear is long. I timed it. Want to race anyway?", win: "Your shift into third was 0.08 faster than mine. Noted.", lose: "You lifted in fourth. Don't." }
  };
  const carOpts = () => { const c = G.car; return { c: c.paint, stripe: c.stripe === 'none' ? 0 : c.stripe, hood: c.hood === 'body' ? 0 : c.hood, lower: c.lower, rim: c.rim, glow: c.glow, wing: +c.wing || 0, fast: 0, num: c.num || '', body: c.body, livery: c.livery, flare: c.flare === 'body' ? 0 : c.flare, rack: +c.rack, blower: +c.blower }; };
  const myDrag = () => { const p = G.partsBy[G.driver]; return S.dragCar(S.MY_POWER * (1 + 0.04 * p.engine + 0.06 * p.turbo + 0.03 * p.weight), { auto: 1, grip: 1 + 0.08 * p.tyres - 0.03 * p.turbo + 0.02 * p.weight, shift: 1 - 0.2 * p.gearbox, nitro: 1 + 0.4 * p.nitro }); };
  const fx = list => list && list.length ? list.join(' · ') : '';

  let len = 6;
  function title() {
    const saved = store.get('mg-season');
    const pin = (id, name, label, x, y, z, hot) => `<button class="pin ${hot ? 'hot' : ''}" data-x="${x}" data-y="${y}" data-z="${z}">${Art.face(id, name)}<span>${label}</span></button>`;
    show('title', `<section class="view world" id="host">${pin('juno', 'Tasha Reid', 'Pier 9', 330, 36, 690, true)}${pin('rook', 'Silas Crane', 'Crane Tower', 1010, 176, 190)}${pin('dot', 'Pops Grant', 'Your garage', 490, 40, 446)}<div class="hero"><h1>Midnight Grid</h1><p>Your uncle Desmond is dead. He left you Marlowe Racing, $90k of debt, and a partner called Silas Crane who already owns 38% of it. At 50%, the team is his. By day you race the city circuits. By night, the money is on Harbour Road.</p><div class="row">${saved && saved.st ? `<button class="go" id="cont">Continue: season ${saved.st.season}, race ${Math.min(saved.st.races || 8, saved.st.week + 1)}</button><button id="start">New season</button>` : '<button class="go" id="start">Start the season</button>'}<div class="len"><span>New season length</span><div class="segs">${LENGTHS.map(n => `<button data-len="${n}" aria-pressed="${n === len}">${n} races</button>`).join('')}</div></div></div><p class="note">Story from ${esc(Story.src)}.</p></div></section>`);
    app.querySelectorAll('[data-len]').forEach(b => { b.onclick = () => { len = +b.dataset.len; app.querySelectorAll('[data-len]').forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
    on('start', e => { if (saved && !e.currentTarget.dataset.sure) { e.currentTarget.dataset.sure = 1; e.currentTarget.textContent = 'Tap again: this replaces your save'; return; } G = fresh(); G.st.races = len; maps(); castAll(); store.del('mg-season'); Art.setCar(carOpts()); scenes('start', hub); });
    if (saved && saved.st) on('cont', () => { G = load(saved); castAll(); Art.setCar(carOpts()); hub(); });
    app.querySelector('.pin.hot').onclick = () => $('#cont') ? $('#cont').click() : $('#start').click(); cityLoop();
  }
  // Plays every scene the sheet says is due, one after another, then carries on.
  function scenes(phase, then, raced) {
    const q = Story.queue(G, phase, raced);
    const next = () => {
      const it = q.shift(); if (!it) { save(); then(); return; }
      const b = Story.beats(G, it, (got, drag) => { if (got.length) toast(fx(got)); bar(); if (drag) { G.opp = OPP[drag.rival] ? drag.rival : 'marcus'; G.pink = drag.pink; G.practice = []; G.odds = null; save(); midnight(); return; } next(); });
      show('story', place(esc(b.where || 'Marlowe Racing'), `Season ${G.st.season} · race ${Math.min(RACES(), G.st.week + 1)} of ${RACES()}`));
      if (night_(b.where)) pierLoop(false); else cityLoop();
      play(b.lines, b.finish);
    };
    next();
  }
  /* A new save opens up over three races. 0: one rival, one plan, one setup choice. 1: both cars, every plan, rumours. 2: everything. */
  const step_ = () => store.get('mg-all') || G.st.season > 1 ? 2 : Math.min(2, G.st.week);
  const OPENS = ['', 'New this week: rumours, team posts, scouting any rival, both cars to set up, and early or late corners.', 'New this week: the other managers and their hidden rules, sponsors, and special moves in the race. That is everything.'];
  const bars = (v, k = '') => `<div class="seg"><i style="width:${Math.max(0, Math.min(100, v))}%${k ? `;--c:${k}` : ''}"></i></div>`;
  function hub(tab) {
    if (crane(() => hub(tab))) return;
    { People.init(G); const n = People.settle(G); castAll(); if (n.length) toast(n.join('<br>'), true); { const F = G.st.flags, X = G.st.seen; if ((F.leon_ride === 1 && !X.s2_leon_last_race) || (F.leon_home === 1 && !X.p_leon_home && !X.p_leon_home_j) || (F.leon_dead === 1 && !X.p_leon_lost && !X.p_leon_lost_j)) { scenes('team', () => { hub(tab); }); return; } } }
    { const v = Gossip.visit(G); if (v) { save(); if (v.beats) { show('story', place(v.where, `Season ${G.st.season} · race ${Math.min(RACES(), G.st.week + 1)} of ${RACES()}`)); Art.setTrack(trackOf()); cityLoop(); play(v.beats, () => { save(); hub(tab); if (v.cross) toast(v.cross, true); }); return; } if (v.cross) setTimeout(() => toast(v.cross, true), 300); } }
    const s = G.st, trk = trackOf(), open = !!s.flags.midnight_open; save(); Art.setTrack(trk);
    show('hub', `<section class="hub"><div class="view hubview" id="host"><div class="hero"><p class="kick">Season ${s.season}, race ${s.week + 1} of ${RACES()}</p><div class="rdots" aria-hidden="true">${Array.from({ length: RACES() }, (_, i) => `<i class="${i < s.week ? 'did' : i === s.week ? 'now' : ''}">${i + 1}</i>`).join('')}</div><h2>${trackName(trk)}</h2><p>${hubLine()}</p>
<div class="row"><button class="go" id="raceday">Race weekend</button><button id="nightb"${open ? '' : ' disabled'}>${open ? 'Midnight run' : 'Midnight run: locked'}</button><button id="garage">Your cars</button></div></div></div>
<div class="hubbody"><div class="tabs" role="tablist"><button class="back" id="towall">Back to the wall</button>${[['skill', 'Lesson'], ['week', 'This week'], ['team', 'Team'], ['cal', 'Calendar'], ['rum', 'Rumours'], ['feed', 'Feed'], ['grid', 'The grid'], ['sheet', 'Story sheet']].filter(([k]) => step_() || ['skill', 'week', 'team', 'cal', 'sheet'].includes(k)).map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="false">${n}${k === 'rum' ? ` <b class="${Gossip.pocket(G).length || Gossip.attackNow(G) ? 'hot' : ''}">${Object.values(s.rum).filter(r => !r.done).length + Gossip.pocket(G).length}</b>` : k === 'team' && Object.keys(T_().note).length ? ` <b class="hot">${Object.keys(T_().note).length}</b>` : ''}</button>`).join('')}</div><div id="tab" class="tabbody"></div></div></section>`);
    cityLoop();
    on('raceday', raceday); on('garage', garage); if (open) on('nightb', () => { G.pink = false; midnight(); });
    app.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => showTab(b.dataset.tab); }); on('towall', () => showTab('wall')); showTab(tab || 'wall');
  }
  function hubLine() {
    const s = G.st, d = s.drv;
    const bits = [`Crane owns ${G.stake}%.`, G.debt > 0 ? `You owe $${G.debt}k.` : 'The debt is paid.'];
    if (facing()) return `Crane has half. The next race decides it: ${low(facing())}, or the team is his.`;
    for (const id in T_().note) bits.push(`${People.first(id)} may leave. See the Team tab.`); if (G.heat >= 50) bits.push('Heat is high: the sponsor is nervous.');
    if (!s.flags.midnight_open) bits.push('Pops has something to show you after the first race.');
    return bits.join(' ');
  }
  /* The money, looking ahead: what a race costs, how long the cash lasts, and how long until Crane has half. */
  function ahead() {
    const N = G.st.net || [], cost = S.RUN + People.wages(G), av = N.length ? Math.round(N.reduce((a, b) => a + b, 0) / N.length) : null, i = S.interest(G.debt), left = i ? Math.ceil((50 - G.stake) / i) : 0, L = [];
    if (facing()) return `<div class="ahead h2"><h3>Next race decides it</h3><p>Finish with <b>${facing() === 'both' ? 'both cars' : 'at least one car'} ahead of Marcus</b> and Crane drops to ${TERMS[facing()][1]}%. Anything else and the team is his.</p><p>You have ${money(G.cash)} in cash. If you lose, it is worth nothing. Spend it.</p></div>`;
    let hot = 0; L.push(`A race costs you <b>${money(cost)}</b> in wages and running costs, wherever you finish.`);
    if (av === null) L.push('Finish fifth or better with one car, keep heat under 50, and you cover it.');
    else if (av >= 0) L.push(`Lately you come out about <b class="up">${money(av)} ahead</b> each race.`);
    else { const n = Math.floor(G.cash / -av); hot = n < 2 ? 2 : n < 4 ? 1 : 0; L.push(`Lately you <b class="dn">lose about ${money(-av)}</b> each race. ${n < 1 ? 'The next one like that goes on the debt.' : `The cash lasts <b>${n} more ${n === 1 ? 'race' : 'races'}</b>, then it goes on the debt.`}`); }
    if (i) { L.push(`On ${money(G.debt)} of debt Crane takes <b>${i}%</b> after every race. On interest alone he has half in <b>${left} ${left === 1 ? 'race' : 'races'}</b>.${G.debt < 240 ? ` Above ${money(i * 120)} of debt he takes ${i + 1}%.` : ''}`); if (left <= 3) hot = 2; else if (left <= 6) hot = Math.max(hot, 1); }
    return `<div class="ahead h${hot}"><h3>Money, looking ahead</h3>${L.map(x => `<p>${x}</p>`).join('')}</div>`;
  }
  /* This week's duel: who, why, what it pays, and what you say back in public. */
  const pips = (v, n = 5) => `<span class="pips" role="img" aria-label="${v} of ${n}">${Array.from({ length: n }, (_, i) => `<i${i < v ? ' class="lit"' : ''}></i>`).join('')}</span>`;
  const brandBar = () => { const v = Rivals.bv(G); return `<div class="brand"><p><b>What you stand for</b> ${v ? `${v < 0 ? 'Drama' : 'Clean'}, ${Math.abs(v)} of 5. ${v < 0 ? Rivals.DRAMA : Rivals.CLEAN} pays <b>${money(Rivals.worth(v))}</b> a race.` : 'Nothing yet. Sponsors pay for one or the other. The middle pays zero.'}</p><div class="bscale"><span>Drama</span><div>${[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(i => `<i class="${i === v ? 'at' : ''} ${i < 0 ? 'd' : i > 0 ? 'c' : ''}"></i>`).join('')}</div><span>Clean</span></div></div>`; };
  /* Another manager is talking about you. */
  function incoming() {
    const i = Gossip.attackNow(G); if (!i) return ''; const st = i.done;
    return `<section class="inc">${Art.face(i.by, Gossip.BOSS[i.by])}<div><p class="kick">${i.back ? 'They are answering you' : 'Somebody is talking about you'}</p><h3>"${esc(i.t)}"</h3><p>${Gossip.BVOICE[i.by]}. It runs tomorrow unless you do something.${i.ready ? ' <b class="up">You called this one, so you are ready: it hurts half as much, and killing it costs less.</b>' : ''}</p>${i.asked ? `<div class="asked">${Art.face(i.on, Rivals.nm(i.on))}<p><b>${Rivals.first(i.on)}:</b> ${esc(i.ans)}</p></div>` : ''}
${st ? '<p class="note">You have dealt with this one.</p>' : `<div class="reps">${i.asked ? '' : `<button class="opt" data-inc="ask"><strong>Ask ${Rivals.first(i.on)} first</strong><span>Is it true? Free, and it changes which answer is safe.</span></button>`}${Object.entries(Gossip.REPLIES).filter(([k]) => k !== 'hit' || Gossip.ammo(G) >= 0).map(([k, [t, f]]) => `<button class="opt" data-inc="${k}"${k === 'kill' && G.cash < (i.ready ? 2 : 6) ? ' disabled' : ''}><strong>${typeof t === 'function' ? t(i) : t}</strong><span>${f(i)}</span></button>`).join('')}</div>`}</div></section>`;
  }
  function wireInc(box, tab) { box.querySelectorAll('[data-inc]').forEach(b => { b.onclick = () => { const got = Gossip.respond(G, b.dataset.inc); if (got.length) toast(got.join('<br>'), true); bar(); save(); showTab(tab); }; }); }
  /* The other offices: what you did, what they did, and what you think comes next. */
  function offices() {
    const s = G.st, N = s.offNews && s.offNews.w === s.week + s.season * 100 ? s.offNews.L : [], w = s.week + s.season * 100;
    return `<section class="offs"><h3>The other managers</h3><p class="note">Each one follows a rule, and never breaks it. Work it out from what you did and what they did. Call their next move: get it right and their attack hurts half as much. Rules change with every new save.</p>${N.length ? `<ul class="log">${N.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<div class="offg">${Object.entries(Gossip.BOSS).map(([b, n]) => { const o = Gossip.office(G, b), R = Gossip.RULES[s.rule[b]], f = n.split(' ')[0] === 'Silas' ? 'Crane' : n.split(' ')[0]; return `<article class="off ${o.solved ? 'done' : ''}"><header>${Art.face(b, n)}<div><h4>${n}</h4><p>${Gossip.SIDE[b]}${o.calls ? ` · you called ${o.right || 0} of ${o.calls}` : ''}</p></div></header>
${o.h.length ? `<table><thead><tr><th>Race</th><th>What came before</th><th>${f}</th></tr></thead><tbody>${o.h.slice(-6).map(x => `<tr><td>${x.s}.${x.r + 1}</td><td>${Gossip.YOU_[x.you]}${x.up ? ', and beat them' : ''}</td><td class="m-${x.they}">${Gossip.MOVE_[x.they]}${x.hit ? ' <b class="up">Called it</b>' : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="note">Nothing to go on yet. They move after your first race.</p>'}
${o.solved ? `<div class="rule"><p class="model"><small>You worked it out</small>${R.name}</p><p>${R.plain.replace(/\bme\b/g, 'you').replace(/\bI\b/g, 'you')}.</p><p class="habit"><b>Best answer:</b> ${R.best}</p><p class="habit fails"><b>When this model fails:</b> ${R.fails}</p><p><b>As things stand, next:</b> ${Gossip.MOVE_[Gossip.next(G, b)].toLowerCase()}.</p></div>`
: `<div class="call"><p><b>What will ${f} do next?</b></p><div class="segs">${Object.entries(Gossip.MOVE_).map(([k, t]) => `<button data-op="${k}" data-b="${b}" aria-pressed="${o.pred === k}">${{ attack: 'Attack', quiet: 'Nothing', favour: 'A favour' }[k]}</button>`).join('')}</div></div>${o.h.length >= 3 ? `<div class="call"><p><b>What is the rule?</b> ${o.tried === w ? 'One guess a race.' : ''}</p>${o.out ? `<p class="hintl">${esc(o.out)}</p>` : ''}${o.tried === w ? '' : `<div class="reps">${Object.entries(Gossip.RULES).map(([k, q]) => `<button class="opt" data-og="${k}" data-b="${b}"><strong>${q.plain}</strong></button>`).join('')}</div>`}</div>` : `<p class="note">You can guess the rule after three moves. ${3 - o.h.length} to go.</p>`}`}</article>`; }).join('')}</div></section>`;
  }
  /* What you know about other people. */
  function whispers() {
    const L = G.st.pocket || [], live = Gossip.pocket(G); return `<section class="wh"><h3>What you know</h3><p class="note">Your people bring you things. So does the pier, after every midnight run. A story goes stale after four races. A shaken driver starts the race on edge: more mistakes, worse temper.</p>
<div class="whs">${live.map(w => { const i = L.indexOf(w), k = Rivals.codeOf(G, w.on); return `<article class="whc" style="--c:${Art.COLORS[k][0]}"><header>${Art.face(w.on, Rivals.nm(w.on))}<div><h4>${esc(w.t)}</h4><p>${w.src ? `From ${Rivals.first(w.src)}. ${Gossip.trust(w.rel)}.` : 'From somebody at the pier. Right about half the time.'} ${w.known ? `<b class="${w.known === 'yes' ? 'up' : 'dn'}">${w.known === 'yes' ? 'Checked: true' : 'Checked: false'}</b>` : ''}</p>${w.riv.length ? `<p>Gets between ${w.riv.map(([a, b]) => `${Rivals.first(a)} and ${Rivals.first(b)}`).join(', ')}.</p>` : ''}${(v => v ? `<p>${w.self ? `${Rivals.first(v)} would be hurt if this got out. ` : `${Rivals.first(v)} is in this one too. `}Chance ${Rivals.first(v)} works out it was you: <b class="dn">${Gossip.risk(G, w, 'leak')}%</b> through Nia${G.st.flags.midnight_open ? `, <b>${Gossip.risk(G, w, 'pier')}%</b> at the pier` : ''}.${(G.st.loose || 0) > 1 ? ' You have been talking a lot. It is adding up.' : ''}</p>` : '')(Gossip.hurtBy(G, w))}</div></header><div class="reps">${w.known ? '' : `<button class="opt" data-w="check" data-i="${i}"${G.cash < 3 ? ' disabled' : ''}><strong>Check it, $3k</strong><span>Find out if it's true before you use it.</span></button>`}${Object.entries(Gossip.USES).filter(([q]) => q !== 'pier' || G.st.flags.midnight_open).map(([q, [t, f]]) => `<button class="opt" data-w="${q}" data-i="${i}"><strong>${t}</strong><span>${f(w)}</span></button>`).join('')}</div></article>`; }).join('') || '<p>Nothing on anyone yet. Give your people a week, or go to the pier.</p>'}</div></section>`;
  }
  const planTag = (p, r) => { const c = (r || {}).cars && r.cars.find(x => x.code === p.by); return p.when === 'back' ? p.n >= 4 ? ['used', 'Used up'] : p.n ? [p.hit === false ? 'no' : 'ok', `${p.hit === false ? 'Not working' : 'Working'}, ${4 - p.n} left`] : ['', 'Waiting'] : p.st === 3 ? ['no', 'Failed'] : p.st === 2 ? ['used', p.won ? 'Worked, used up' : 'Used up'] : p.again ? c && p.rest > c.s ? ['ok', 'Worked'] : ['ok', 'Worked. One more try'] : p.st === 1 && r.t - (p.at || 0) < 2 ? ['act', 'Doing it now'] : ['', p.do === 'wait' ? `Waiting for lap ${S.LAPS - 2}` : 'Waiting']; };
  function duelBox() {
    const d = Rivals.duel(G), v = Rivals.feud(G, d.me, d.him), T = (G.st.tally || {})[Story.pk(d.me, d.him)], w = T ? (T.me === d.me ? [T.w, T.l] : [T.l, T.w]) : [0, 0], txt = (x, i) => typeof x === 'function' ? x(d) : x, cc = Art.COLORS[Rivals.codeOf(G, d.him)][0], cm = Art.COLORS[People.seatOf(G, d.me)][0];
    return `<section class="duel" style="--a:${cm};--b:${cc}"><div class="dtop"><div class="df a">${Art.face(d.me, Rivals.nm(d.me))}<b>${Rivals.first(d.me)}</b><small>${w[0]} won</small></div><div class="dmid"><p class="kick">Duel of the week</p><h3>${Rivals.first(d.me)} <i>v</i> ${Rivals.first(d.him)}</h3><p>Bad blood ${pips(v)}</p></div><div class="df b">${Art.face(d.him, Rivals.nm(d.him))}<b>${Rivals.first(d.him)}</b><small>${w[1]} won</small></div></div>
<ol class="why">${Gossip.story(G, d.me, d.him).map(([h, t, q]) => `<li class="${q ? 'q' : ''}"><b>${h}</b><span>${esc(t)}</span></li>`).join('')}</ol>
<div class="thread"><p class="kick">This week, in public</p>${(d.early || []).map(([x, y]) => `<p class="msg b"><b>${Rivals.first(d.him)}</b>${esc(x)}</p><p class="msg a"><b>${Rivals.first(d.me)}</b>${esc(y)}</p>`).join('')}<p class="msg b"><b>${Rivals.first(d.him)}</b>${esc(d.post)}</p>${d.said ? (d.reply ? `<p class="msg a"><b>${d.said === 'own' ? Rivals.first(d.me) : 'Marlowe Racing'}</b>${esc(d.reply)}</p>` : '<p class="note">You left it there. Everybody noticed that too.</p>') : `<div class="reps">${Object.entries(Rivals.REPLY).map(([k, [t, x]]) => `<button class="opt" data-rep="${k}"><strong>${txt(t)}</strong><span>${txt(x)}</span></button>`).join('')}</div>`}</div><p class="stakes">Whoever finishes ahead takes <b>${money(Rivals.purse(G, d))}</b>. They start nose to tail.${v >= 3 ? ` ${Rivals.first(d.me)} will stop hearing you when ${Rivals.first(d.him)} is close.` : ''}${(n => n ? ` <button data-go="rum">You know something about ${Rivals.first(d.him)}</button>` : '')(Gossip.pocket(G).some(p => p.on === d.him))}</p>${step_() > 1 ? brandBar() : ''}</section>${(n => n ? `<p class="offl">${n === 3 ? 'The three other managers each make a move after this race.' : `${n} of the other managers ${n === 1 ? 'is' : 'are'} still uncalled.`} <button data-go="rum">Call their next move</button></p>` : '')(Object.keys(Gossip.BOSS).filter(b => { const o = Gossip.office(G, b); return step_() > 1 && !o.pred && !o.solved; }).length)}`;
  }
  /* Your notes on the grid. */
  function fileCard(id, code, acts) {
    const f = Rivals.file(G, id), v = Math.max(...Object.values(T_().seat).map(m => Rivals.feud(G, m, id))), g = Rivals.SIGS[id], row = (q, map, t, none) => `<div class="fr n${q.n}"><dt>${t}</dt><dd>${q.n ? map[q.g] : none}</dd><small>${q.n ? Rivals.SURE[q.n] : ''}${q.no.length ? `${q.n ? '. ' : ''}Not true: ${q.no.map(x => map[x].toLowerCase()).join('; ')}` : ''}</small></div>`;
    return `<article class="file" style="--c:${Art.COLORS[code][0]}"><header>${Art.face(id, Rivals.nm(id))}<div><h4>${Rivals.nm(id)}</h4><p>${v ? `Bad blood ${pips(v)}` : 'No history with you'}</p></div></header><dl><div class="fr n1"><dt>In the rain</dt><dd>${People.wetWord(id)}</dd></div>${row(f.crack, Rivals.CRACK, 'Weakness', 'You know nothing')}${row(f.style, Rivals.STYLE, 'How they attack', 'You know nothing')}${(q => q && q.n ? `<div class="fr n1"><dt>Their car</dt><dd>${partList(q.p)}</dd>${q.n > 1 ? `<small>${Rivals.HABIT[Rivals.BUYS[code]]}</small>` : ''}</div>` : '')(Rivals.cars(G)[code])}${f.sig ? `<div class="fr"><dt>Signature move</dt><dd>${g ? `<b>${g.name}.</b> ${g.txt}` : 'None that anyone has seen'}</dd><small>${g ? 'Knowing it halves its chance against you' : ''}</small></div>` : ''}</dl>${acts || ''}</article>`;
  }
  /* ---------- The lesson: one skill for three races ---------- */
  const les = () => { const s = G.st; if (!s.les) s.les = { b: Math.min(Lessons.all.length, store.get('mg-les') || 0), log: [], brief: 0, pick: null, wrap: null }; return s.les; };
  const skill = () => Lessons.at(les().b), dec = () => { const K = skill(), L = les(); return K && L.log.length < 3 ? K.d[L.log.length] : null; };
  const lnames = () => { const a = sid(G.driver), b = Object.values(T_().seat).find(x => x !== a); return { a, b, L: Story.first(a), O: Story.first(b) }; };
  // What a choice does to the team. Returns it in words, so nothing changes behind your back.
  function lfx(e, n) {
    const out = [], D = G.st.drv, put = (id, k, v, w) => { const d = D[id]; if (!d) return; d[k] = Math.max(0, Math.min(100, d[k] + v)); out.push(`${Story.first(id)}'s ${w} ${v > 0 ? 'up' : 'down'} ${Math.abs(v)}`); };
    if (e.debt) { const v = Math.max(-G.debt, e.debt); G.debt += v; if (v) out.push(`Debt ${v < 0 ? 'down' : 'up'} $${Math.abs(v)}k`); }
    if (e.cash) { G.cash += e.cash; if (G.cash < 0) { G.debt -= G.cash; out.push(`$${-G.cash}k went on the debt`); G.cash = 0; } out.unshift(`${e.cash > 0 ? '+' : '-'}$${Math.abs(e.cash)}k`); }
    if (e.heat) { const h = G.heat; G.heat = Math.max(0, Math.min(100, h + e.heat)); if (G.heat !== h) out.push(`Heat ${e.heat > 0 ? 'up' : 'down'} ${Math.abs(G.heat - h)}`); }
    if (e.mL) put(n.a, 'mood', e.mL, 'mood'); if (e.mO) put(n.b, 'mood', e.mO, 'mood'); if (e.lL) put(n.a, 'loyalty', e.lL, 'loyalty'); if (e.lO) put(n.b, 'loyalty', e.lO, 'loyalty'); return out;
  }
  const lchain = (p, open) => `<ol class="lchain"><li><small>You chose</small><b>${p.o[0]}</b></li><li><small>First</small><b>${p.o[4]}</b>${p.fx1.length ? `<em>${p.fx1.join(' · ')}</em>` : ''}</li>${open ? `<li class="${p.o[2] ? 'yes' : 'no'}"><small>And then</small><b>${p.o[6]}</b>${p.fx2.length ? `<em>${p.fx2.join(' · ')}</em>` : ''}</li><li class="${p.o[2] ? 'yes' : 'no'}"><small>So</small><b>${p.o[7]}</b></li>` : '<li class="wait"><small>And then</small><b>You find out after the race</b></li>'}</ol>`;
  const lpips = L => `<span class="lp" role="img" aria-label="${L.log.filter(Boolean).length} right out of ${L.log.length}">${[0, 1, 2].map(i => `<i class="${i < L.log.length ? L.log[i] ? 'yes' : 'no' : ''}"></i>`).join('')}</span>`;
  // Rebuild the choice from what was saved, with the names it had when you made it.
  const picked_ = () => { const p = les().pick; if (!p) return null; const d = Lessons.at(p.b).d[p.i], f = t => Lessons.fill(t, p.n); return { ...p, d, o: d.o[p.k].map(x => typeof x === 'string' ? f(x) : x), best: f(d.o.find(x => x[2])[0]), why: f(d.why), desk: f(d.desk) }; };
  function lessonTab(box) {
    const L = les(), K = skill(), N = lnames(), f = t => Lessons.fill(t, N), again = () => { save(); bar(); lessonTab(box); scrollTo({ top: Math.max(0, box.getBoundingClientRect().top + scrollY - 70), behavior: 'auto' }); };
    if (!K) { box.innerHTML = `<div class="lesson"><h3>All four skills done</h3><p>${Lessons.all.map(x => `<b>${x.name}</b>: ${x.q}`).join('<br>')}</p><p class="note">More are coming. You can run these again, and the choices come back in a different order.</p><div class="row"><button class="go" id="lre">Start again from the first</button></div></div>`; on('lre', () => { store.set('mg-les', 0); G.st.les = null; again(); }); return; }
    const head = `<header class="lhd"><div><small>Skill ${L.b + 1} of ${Lessons.all.length}</small><h3>${K.name}</h3><p>${K.q}</p></div>${lpips(L)}</header>`;
    if (!L.brief) {
      box.innerHTML = `<div class="lesson brief">${head}<div class="lpic">${Lessons.pic(K.id)}</div><dl><div><dt>What it is</dt><dd>${K.is}</dd></div><div><dt>What it's for</dt><dd>${K.use}</dd></div><div><dt>How to do it</dt><dd><ol>${K.how.map(x => `<li>${x}</li>`).join('')}</ol></dd></div><div><dt>How we practise it</dt><dd>One decision about the team before each of the next three races. You see the first result straight away, and the rest after the race. Then one from your own work.</dd></div></dl><p class="lsay">How it sounds: ${K.say}</p><div class="row"><button class="go" id="lgo">Show me the first decision</button></div></div>`;
      on('lgo', () => { L.brief = 1; again(); }); return;
    }
    if (L.log.length >= 3) {
      const W = K.wrap, w = L.wrap, ord = [1, 0, 2].map(i => (i + L.b) % 3); box.innerHTML = `<div class="lesson">${head}<h4 class="lq">Now at your desk</h4><p class="ltx">${W.t}</p>${w === null ? `<div class="opts">${ord.map(i => `<button class="opt" data-w_="${i}"><strong>${W.o[i][0]}</strong></button>`).join('')}</div>` : `<div class="lres ${W.o[w][1] ? 'yes' : 'no'}"><h4>${W.o[w][1] ? 'Yes.' : 'Not the best one.'}</h4><p>${W.o[w][2]}</p>${W.o[w][1] ? '' : `<p><b>Better: ${W.o.find(x => x[1])[0]}.</b> ${W.o.find(x => x[1])[2]}</p>`}</div><p class="lfail"><b>When it lets you down:</b> ${K.fails}</p><p class="lscore">You got <b>${L.log.filter(Boolean).length} of 3</b> with the team${W.o[w][1] ? ', and the one at your desk' : ''}.</p><div class="row"><button class="go" id="lnx">${Lessons.at(L.b + 1) ? `Next skill: ${Lessons.at(L.b + 1).name}` : 'Finish'}</button></div>`}</div>`;
      box.querySelectorAll('[data-w_]').forEach(b => { b.onclick = () => { L.wrap = +b.dataset.w_; Snd.fx(W.o[L.wrap][1] ? 'win' : 'touch'); again(); }; });
      if ($('#lnx')) on('lnx', () => { const b = L.b + 1; store.set('mg-les', b); G.st.les = { b, log: [], brief: 0, pick: null, wrap: null }; again(); }); return;
    }
    if (L.pick) { const p = picked_(); box.innerHTML = `<div class="lesson">${head}<h4 class="lq">${p.d.t}</h4>${lchain(p, false)}<div class="row"><button class="go" id="lrace">Race weekend</button></div></div>`; on('lrace', raceday); return; }
    const d = dec(), n = L.log.length, who = d.who === 'lead' ? N.a : d.who === 'other' ? N.b : d.who, ord = [0, 1, 2].map(i => (i * 2 + n + L.b + (G.st.season % 2)) % 3), steps = `<ol class="lsteps">${K.how.map(x => `<li>${x}</li>`).join('')}</ol>`;
    // Less help each time: the steps, then the steps if you ask, then nothing.
    box.innerHTML = `<div class="lesson">${head}<div class="ldec">${Art.face(who === 'dot' && gone() ? 'jade' : who, '')}<div><small>${d.area}</small><h4 class="lq">${f(d.t)}</h4><p class="ltx">${f(d.text)}</p></div></div><ul class="lfacts">${d.facts.map(x => `<li>${f(x)}</li>`).join('')}</ul>${n === 0 ? steps : n === 1 ? `<details class="fold"><summary>Remind me of the steps</summary>${steps}</details>` : '<p class="note">No help on this one.</p>'}<div class="opts">${ord.map(i => { const o = d.o[i]; return `<button class="opt" data-k_="${i}"><strong>${f(o[0])}</strong><span>${f(o[1])}</span></button>`; }).join('')}</div></div>`;
    box.querySelectorAll('[data-k_]').forEach(b => { b.onclick = () => { const k = +b.dataset.k_, o = d.o[k], e = { ...o[3] }; if (d.pre) e.cash = (e.cash || 0) + (d.pre.cash || 0); L.pick = { b: L.b, i: n, k, n: N, fx1: lfx(e, N), fx2: [] }; Snd.fx('shift'); $('#toast').hidden = true; again(); }; });
  }
  // The second result. Lands once, after the race.
  function lessonLand() { const L = les(), p = L.pick; if (!p || p.done) return null; const o = Lessons.at(p.b).d[p.i].o[p.k]; p.fx2 = lfx(o[5], p.n); p.done = 1; L.log.push(o[2] ? 1 : 0); return picked_(); }
  function lessonBox(p) {
    const L = les(), K = Lessons.at(L.b); if (!p) return K ? `<section class="lesson done_"><header class="lhd"><div><small>This block's skill</small><h3>${K.name}</h3><p>You raced without making this week's decision. It is still waiting on the wall.</p></div>${lpips(L)}</header></section>` : '';
    return `<section class="lesson done_"><header class="lhd"><div><small>${K.name}. ${K.q}</small><h3>${p.o[2] ? 'You saw the next step' : 'The next step got you'}</h3></div>${lpips(L)}</header>${lchain(p, true)}${p.o[2] ? '' : `<p class="lbet"><b>Better:</b> ${p.best}.</p>`}<p>${p.why}</p><p class="ldesk"><b>At your desk</b>${p.desk}</p></section>`;
  }
  // One line on the pages where this skill is already in play.
  const skl = k => { const K = skill(), t = K && les().brief && K.tabs[k]; return t ? `<p class="skl"><b>${K.name}</b>${t}</p>` : ''; };
  // What the wall says about it.
  function lwall() { const L = les(), K = skill(); if (!K) return `<button class="ob lboard" data-to="skill"><span class="hand">Lessons</span><strong>All four skills done</strong></button>`; const st = !L.brief ? 'New skill. Read this first' : L.log.length >= 3 ? 'One from your own work' : L.pick ? 'Decided. Now race' : 'Decide before you race'; return `<button class="ob lboard" data-to="skill"><span class="hand">What we're learning</span><strong>${K.name}</strong><span class="hand q_">${K.q}</span>${lpips(L)}${L.pick ? `<small>${st}</small>` : `<b class="tag">${st}</b>`}</button>`; }

  /* The garage wall. Each thing on it is a way in, and shows the newest true thing behind it. A red tag means it wants you this week. */
  function wall() {
    const s = G.st, lv = step_(), d = Rivals.duel(G), him = Rivals.first(d.him), me = Rivals.first(d.me), t = trackOf(), inc = Gossip.attackNow(G), T = T_(), cut = (x, n) => { x = String(x); return x.length > n ? x.slice(0, x.lastIndexOf(' ', n)).replace(/[.,;:]+$/, '') + '...' : x; }, tag = x => x ? `<b class="tag">${x}</b>` : '';
    const notes = [...Gossip.pocket(G).map(w => [w.t, w.known ? `Checked: ${w.known === 'yes' ? 'true' : 'false'}` : w.src ? `From ${Rivals.first(w.src)}` : 'From the pier', 'n']), ...Object.entries(s.rum).filter(([, r]) => !r.done).sort((a, b) => b[1].lvl - a[1].lvl).map(([id]) => [(Story.rumRow(id) || {}).Text || id, 'About us', 'u'])].slice(0, 3), fresh = Gossip.pocket(G).length, open = s.feed[0], posted = s.teamPost === s.week + s.season * 100;
    const cost = S.RUN + People.wages(G), i = S.interest(G.debt), left = i ? Math.ceil((50 - G.stake) / i) : 0, foes = Rivals.grid(G), known = id => { const f = Rivals.file(G, id); return (f.crack.n ? 1 : 0) + (f.style.n ? 1 : 0); };
    const photo = seat => { const id = T.seat[seat], w = s.drv[id], lead = CODEOF[G.driver] === seat; return `<button class="ob pola" data-to="team" style="--c:${Art.COLORS[seat][0]}"><span class="pin_"></span>${Art.face(id, Story.name(id))}<span class="hand">${Story.first(id)}${lead ? ', lead' : ''}</span><small>${w.mood >= 65 ? 'In a good mood' : w.mood >= 45 ? 'Steady' : 'In a bad mood'}</small>${tag(T.note[id] ? 'Contract' : '')}</button>`; };
    return `<div class="wall"><i class="lamp"></i>
${lwall()}
<button class="ob poster" data-to="week" data-at=".duel" style="--a:${Art.COLORS[People.seatOf(G, d.me)][0]};--b:${Art.COLORS[Rivals.codeOf(G, d.him)][0]}"><i class="tp l"></i><i class="tp r"></i><small>${trackName(t)}, race ${s.week + 1}</small><span class="vs">${Art.face(d.me, Rivals.nm(d.me))}${Art.face(d.him, Rivals.nm(d.him))}</span><strong>${me} <em>v</em> ${him}</strong><span class="purse">${money(Rivals.purse(G, d))} to whoever finishes ahead</span>${tag(d.said ? '' : `${him} is waiting for an answer`)}</button>
<button class="ob cald" data-to="cal"><i class="nail"></i><span class="ctop">Race ${s.week + 1} of ${RACES()}</span><svg viewBox="-90 -380 1440 940" aria-hidden="true"><path d="${Models.outline(t)}"/><circle cx="430" cy="503" r="34"/></svg><strong>${trackName(t)}</strong><small>${lapsNow()} laps</small></button>
<button class="ob chalk" data-to="week" data-at=".ahead"><strong>Money</strong><span>Cash <b>${money(G.cash)}</b></span><span>This race costs <b>${money(cost)}</b></span><span>We owe <b>${money(G.debt)}</b></span><span class="hot_">${facing() ? 'Next race decides it' : left ? `Crane has half in ${left} ${left === 1 ? 'race' : 'races'}` : 'Crane has nothing on us'}</span></button>
<div class="polas">${photo('REI')}${photo('BRO')}</div>
${lv ? `<button class="ob stick" data-to="rum">${(notes.length ? notes : [['Nothing heard yet. Try the pier.', '', 'n']]).map(([x, y, c]) => `<span class="note_ ${c}">${esc(cut(x, notes.length > 1 ? 62 : 120))}<small>${esc(y)}</small></span>`).join('')}${tag(fresh ? `${fresh} to use` : '')}</button>
<button class="ob cork" data-to="grid"><span class="hand">Who we're racing</span><span class="mugs">${foes.map(([c, id]) => `<span class="mug${id === d.him ? ' x' : ''}">${Art.face(id, Rivals.nm(id))}<small>${Rivals.first(id)}</small><i>${known(id) ? '✓'.repeat(known(id)) : '?'}</i></span>`).join('')}</span></button>
<button class="ob paper" data-to="feed"><i class="tp l"></i><b>${open ? esc(open.who) : 'Grid Line Media'}</b><strong>${open ? esc(cut(open.text, 96)) : 'Quiet week on the grid'}</strong><i class="ln"></i><i class="ln"></i><i class="ln s"></i></button>
<button class="ob phone${inc && !inc.done ? ' ring' : ''}" data-to="week" data-at="${inc && !inc.done ? '.inc' : '.tpost'}"><span class="scr"><small>${inc && !inc.done ? Gossip.BOSS[inc.by] || 'Another manager' : 'Marlowe Racing'}</small><strong>${inc && !inc.done ? 'is talking about you' : posted ? 'Posted this week' : 'No post yet this week'}</strong></span>${tag(inc && !inc.done ? 'Deal with this first' : '')}</button>` : `<div class="cloth"><strong>Covered up until after your first race</strong><span>Rumours, the feed, your notes on the grid and the team phone.</span><button data-all="1">Open everything now</button></div>`}
<button class="ob clip" data-to="sheet"><i></i><span class="hand">Story sheet</span></button></div>`;
  }
  addEventListener('keydown', e => { const b = $('#towall'); if (e.key === 'Escape' && b && b.offsetParent && !document.querySelector('dialog[open],#talk.on')) { showTab('wall'); app.querySelector('.wall .ob').focus({ preventScroll: true }); } });
  function showTab(k) {
    const body = app.querySelector('.hubbody'); if (body) body.classList.toggle('onwall', k === 'wall');
    if (k === 'wall') {
      const box = $('#tab'); box.innerHTML = wall();
      box.querySelectorAll('[data-to]').forEach(b => { b.onclick = () => { showTab(b.dataset.to); const at = (b.dataset.at && app.querySelector(b.dataset.at)) || app.querySelector('.tabs'); const y = at.getBoundingClientRect().top + scrollY - (b.dataset.at ? 90 : 8); scrollTo({ top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth' }); $('#towall').focus({ preventScroll: true }); }; });
      box.querySelectorAll('[data-all]').forEach(b => { b.onclick = () => { store.set('mg-all', 1); hub(); }; }); return;
    }
    app.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === k));
    const s = G.st, box = $('#tab'), P = Story.pk;
    if (k === 'week') {
      const card = p => { const d = s.drv[p], sim = simId(p), on_ = G.driver === sim; return `<button class="opt drv" data-drv="${sim}" aria-pressed="${on_}">${Art.face(sim, Story.name(p))}<div class="dn"><strong>${Story.name(p)}</strong><em>${on_ ? 'Lead driver' : 'Tap to make lead'} · ${standing(CODEOF[sim])}</em></div>
<div class="kv"><span>Loyalty</span>${bars(d.loyalty)}<span>Mood</span>${bars(d.mood, 'var(--amber)')}<span>Trust on radio</span>${bars(G.trustD[sim], 'var(--sky)')}</div><span>${d.followers}k followers. ${People.D[p].hint}</span></button>`; };
      const tp = s.teamPost === s.week + s.season * 100;
      const lv = step_(); box.innerHTML = `${store.get('mg-all') || s.season > 1 || s.week > 2 ? '' : `<p class="opens">${lv ? OPENS[lv] : 'Your first race is a small one. More opens after each of the next two.'}${lv < 2 ? ' <button data-all="1">Open everything now</button>' : ''}</p>`}${incoming()}${duelBox()}<div class="cols2"><div><h3>Your drivers</h3><p class="note">Both race every weekend. The lead driver also runs the midnight drags. ${Rivals.rel(G)}</p><div class="opts">${card(T_().seat.REI)}${card(T_().seat.BRO)}</div></div>
<div>${ahead()}${!lv ? '' : `<h3 class="tpost">Team post</h3><p class="note">${tp ? 'Posted this week.' : 'One post a week from the team account.'}</p><div class="opts">${Object.entries(Story.TEAM_POSTS).map(([k2, t]) => `<button class="opt" data-tp="${k2}"${tp ? ' disabled' : ''}><strong>${t[0]}</strong><span>${t[1]}</span></button>`).join('')}</div>
<h3 style="margin-top:18px">Recently</h3><ul class="log">${s.log.slice(0, 6).map(l => `<li>${esc(l)}</li>`).join('') || '<li>Nothing yet.</li>'}</ul>`}</div></div>`;
      box.querySelectorAll('[data-all]').forEach(b => { b.onclick = () => { store.set('mg-all', 1); hub(); }; });
      box.querySelectorAll('[data-drv]').forEach(b => { b.onclick = () => { G.driver = b.dataset.drv; save(); showTab('week'); }; });
      wireInc(box, 'week'); box.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => showTab(b.dataset.go); });
      box.querySelectorAll('[data-rep]').forEach(b => { b.onclick = () => { const got = Rivals.answer(G, b.dataset.rep); toast(got.join(' · ') || 'You let it go.', true); bar(); save(); showTab('week'); }; });
      box.querySelectorAll('[data-tp]').forEach(b => { b.onclick = () => { const got = Story.teamPost(G, b.dataset.tp); if (got) toast(fx(got) || 'Quiet week on the team account.'); bar(); save(); showTab('week'); }; });
    }
    if (k === 'skill') { lessonTab(box); return; }
    if (k === 'team') teamTab(box);
    setTimeout(() => { const x = $('#tab'), t = skl(k); if (x === box && t && !box.querySelector('.skl')) box.insertAdjacentHTML('afterbegin', t); }, 0);
    if (k === 'cal') {
      const LIKEIT = { harbor: 'A bit of everything. The safe place to learn.', park: 'Long, fast bends. Grip wins, and tyres work hard.', canal: 'Hairpins and low ground. Rain makes it a lottery.', airstrip: 'Three straights joined by hairpins. Power and brakes.', quarter: 'Tight, bumpy and hard to pass. Start well, protect tyres.', uptown: 'Flat-out runs into sweepers. Easy to pass.', causeway: 'Fast and low. Floods first when it rains.', stadium: 'A twisty infield, then a huge bowl.' };
      box.innerHTML = `<div class="len"><span>Races this season</span><div class="segs">${LENGTHS.map(n => `<button data-len="${n}" aria-pressed="${n === RACES()}"${n <= s.week ? ' disabled' : ''}>${n}</button>`).join('')}</div></div><p class="note">New circuits every season, and different ones in every save. Buy parts for the tracks still to come, not the one you just left. A longer season gives the story more room, and Crane more races to take his 1%.</p><div class="cal">${maps().slice(0, RACES()).map((t, i) => `<article class="${i === s.week ? 'now' : i < s.week ? 'gone' : ''}"><svg viewBox="-90 -380 1440 940" aria-hidden="true"><path d="${Models.outline(t)}"/><circle cx="430" cy="503" r="34"/></svg><div><small>${i === s.week ? 'Next race' : i < s.week ? 'Done' : `Race ${i + 1}`}</small><h3>${trackName(t)}</h3><p><b>${i === 0 && s.season === 1 && !store.get('mg-all') ? 10 : lapsOf(t)} laps.</b> ${LIKEIT[t] || Models.blurb(t)}</p></div></article>`).join('')}</div>`;
      box.querySelectorAll('[data-len]').forEach(b => { b.onclick = () => { s.races = +b.dataset.len; maps(); save(); hub('cal'); }; });
    }
    if (k === 'rum') {
      const list = Object.entries(s.rum).filter(([, r]) => !r.done).sort((a, b) => b[1].lvl - a[1].lvl);
      box.innerHTML = `${incoming()}${step_() > 1 ? offices() : ''}${whispers()}<h3>Talk around town</h3><p class="note">Rumours start as a whisper and can become talk, then confirmed. Checking one costs $3k and tells you if it's true. Killing one costs $5k. Spreading is free, unless someone sees you.</p>
<div class="rums">${list.map(([id, r]) => { const row = Story.rumRow(id) || {}; return `<article class="rum lvl${r.lvl}"><p><b class="pill">${Story.RUM[r.lvl]}</b> <small>${esc(row.Source || '')}${r.known ? ` · checked: ${r.known}` : ''}</small></p><h4>${esc(row.Text || id)}</h4><div class="row"><button data-ra="check" data-id="${id}"${r.known || G.cash < 3 ? ' disabled' : ''}>Check it, $3k</button><button data-ra="spread" data-id="${id}"${r.lvl >= 2 ? ' disabled' : ''}>Spread it</button><button data-ra="kill" data-id="${id}"${G.cash < 5 ? ' disabled' : ''}>Kill it, $5k</button></div></article>`; }).join('') || '<p>Nobody is talking about you. Yet.</p>'}</div>`;
      box.querySelectorAll('[data-op]').forEach(b => { b.onclick = () => { Gossip.predict(G, b.dataset.b, b.dataset.op); save(); const y = scrollY; showTab('rum'); scrollTo(0, y); }; }); box.querySelectorAll('[data-og]').forEach(b => { b.onclick = () => { const ok = Gossip.guess(G, b.dataset.b, b.dataset.og); if (ok) { Snd.fx('win'); toast('You worked it out.'); } save(); const y = scrollY; showTab('rum'); scrollTo(0, y); }; });
      wireInc(box, 'rum'); box.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => { const got = Gossip.use(G, +b.dataset.i, b.dataset.w); if (got.length) toast(got.join('<br>'), true); bar(); save(); showTab('rum'); }; });
      box.querySelectorAll('[data-ra]').forEach(b => { b.onclick = () => { toast(Story.act(G, b.dataset.id, b.dataset.ra)); bar(); save(); showTab('rum'); }; });
    }
    if (k === 'feed') {
      box.innerHTML = `<div class="feed">${s.feed.map(p => `<article class="post ${esc(String(p.mood).toLowerCase())}">${p.by ? Art.face(p.by, p.who) : '<i class="av"></i>'}<div><p><b>${esc(p.who)}</b> <small>Season ${p.season}, race ${p.week}</small></p><p>${esc(p.text)}</p>${p.fx && p.fx.length ? `<small class="fx">${esc(fx(p.fx))}</small>` : ''}</div></article>`).join('') || '<p>The feed is quiet. Race, and people will talk.</p>'}</div>`;
    }
    if (k === 'grid') {
      const people = [...new Set([...Object.values(T_().seat), ...T_().young, ...Object.values(T_().crew).filter(Boolean), 'pops', ...Object.keys(T_().ex).filter(x => T_().where[x] !== 'gone'), 'silas', 'marcus', 'helena', 'rico', 'benny', 'jade', 'nia'])].filter(id => Story.data.chars[id] || People.all(id));
      const pairs = []; for (const k2 in s.riv) if (s.riv[k2] > 0) pairs.push([k2.split('|'), s.riv[k2]]); pairs.sort((a, b) => b[1] - a[1]);
      const names = Object.fromEntries(S.createRace({ seed: 1, forecast: 0 }).cars.map(c => [c.code, c.name])), sk = ['LYL', 'VAN', 'KIM', 'VOS', 'HAL', 'DUM', 'PRY', 'REI', 'BRO'].map(c => [c, S.skillOf(c, FN[c] ? s.drv[T_().seat[c]] : null)]);
      box.innerHTML = `<div><h3>Your notes on the grid</h3><p class="note">Buy reports before a race. Plans that work or fail in a race fill in the rest.</p><div class="files">${Rivals.grid(G).map(([c, id]) => fileCard(id, c)).join('')}</div></div><div><h3>How they race</h3><p class="note">Speed is separate. These decide who passes cleanly, who lunges, and who cracks. Facts in the race come from these habits.</p><div class="scouts">${sk.map(([c, k]) => `<article style="--c:${Art.COLORS[c][0]}"><h4>${names[c]}</h4><p>${SCOUT[c] || `Yours. ${People.D[T_().seat[c]].hint}`}</p><dl>${[['Overtaking', 'craft'], ['Braking', 'brake'], ['Awareness', 'aware'], ['Aggression', 'aggro'], ['Focus', 'focus']].map(([n, q]) => `<div><dt>${n}</dt><dd><i style="width:${k[q] * 100}%"></i></dd></div>`).join('')}</dl></article>`).join('')}</div></div>
<div class="cols2"><div><h3>People</h3><div class="people">${people.map(id => { const r = Story.rel(s, id), b = s.bond[P('kai', id)] ?? 2; return `<div class="person">${Art.face(id, Story.name(id))}<div><p><b>${Story.name(id)}</b> <small>${esc(Story.role(id))}</small></p><p class="note">With you: ${Story.LEVELS[b]}</p><div class="kv"><span>Trust</span>${bars(r.trust, 'var(--sky)')}<span>Respect</span>${bars(r.respect)}</div></div></div>`; }).join('')}</div></div>
<div><h3>Grudge board</h3><p class="note">Rivalry from 0 to 5. At 2 they race harder, at 4 they'll crash into each other and ignore your calls.</p><div class="grudges">${pairs.map(([[a, b], v]) => `<div class="grudge g${v}"><span>${Story.first(a)} <i>v</i> ${Story.first(b)}</span><b>${'▮'.repeat(v)}${'▯'.repeat(5 - v)}</b></div>`).join('') || '<p>No grudges yet.</p>'}</div>
<h3 style="margin-top:18px">Couples and friends</h3><div class="grudges">${Object.entries(s.bond).filter(([k2, v]) => v >= 3 && !k2.includes('kai')).map(([k2, v]) => `<div class="grudge"><span>${k2.split('|').map(Story.first).join(' and ')}</span><b>${Story.LEVELS[v]}</b></div>`).join('') || '<p>None yet.</p>'}</div></div></div>`;
    }
    if (k === 'sheet') {
      const pr = Story.problems;
      box.innerHTML = `<p>Story content comes from <b>${esc(Story.src)}</b>. Edit the sheet, then press Reload. The game only reads it when you ask, so it costs nothing while you play.</p>
<div class="row" style="margin:12px 0"><button class="go" id="reload">Reload my sheet</button><a class="lnk" href="https://docs.google.com/spreadsheets/d/${Story.SHEET}/edit" target="_blank" rel="noopener">Open the sheet ↗</a></div>
<h3>Problems in the sheet</h3>${pr.length ? `<ul class="log">${pr.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : '<p class="note">None. Every trigger and outcome code makes sense.</p>'}
<p class="note">Your season's progress doesn't change when the sheet reloads. New scenes play when their triggers come true. Season 2 and 3 scenes play even while the sheet says Draft. Type Off to hide one.</p>`;
      on('reload', async () => { $('#reload').disabled = true; $('#reload').textContent = 'Reading the sheet…'; const r = await Story.load(); toast(r.ok ? `Sheet loaded. ${Story.problems.length ? Story.problems.length + ' problems to fix.' : 'No problems.'}` : r.why, true); if (scene === 'hub') showTab('sheet'); });
    }
  }
  function raceday() {
    // The decision comes first. You can still go racing without it.
    if (document.body.dataset.scene === 'hub' && skill() && !les().pick && raceday.ask !== G.st.week + G.st.season * 100) { raceday.ask = G.st.week + G.st.season * 100; showTab('skill'); toast(les().log.length >= 3 ? 'One question before you race. Press Race weekend again to skip it.' : 'One decision before you race. Press Race weekend again to skip it.', true); scrollTo({ top: Math.max(0, $('#tab').getBoundingClientRect().top + scrollY - 70), behavior: calm ? 'auto' : 'smooth' }); return; }
    G.seed = Math.floor(Math.random() * 1e9); G.forecast = [25, 45, 55, 75, 85][Math.floor(Math.random() * 5)]; G.decisions = []; G.touches = []; G.passes = []; castAll(); G.runs = (step_() ? 4 : 3) + People.crewFx(G).runs; G.popsSet = ''; G.laps = { juno: [], teo: [] };
    scenes('before_race', () => { Art.setTrack(trackOf()); brief(); }, sid(G.driver));
  }
  /* Half the team. The first time Crane gets there you are given one race to win it back, on terms you choose. The second time there is no race.
     G.st.stand: {} he has half and you have not answered, { t } the terms you took, { done } it has been used. */
  const TERMS = { one: ['One car ahead of Marcus', 44], both: ['Both cars ahead of Marcus', 36] }, facing = () => { const x = G.st.stand; return x && !x.done && x.t ? x.t : ''; };
  const low = k => TERMS[k][0].replace(/^./, c => c.toLowerCase());
  function crane(then) {
    const s = G.st; if (s.stand && s.stand.done) { if (G.stake >= 50) { over(); return true; } return false; }
    if (!s.stand) { if (G.stake < 50) return false; s.stand = {}; } if (s.stand.t) return false;
    save(); const v = s.duel || [0, 0], n = v[0] + v[1];
    show('finish', `<div class="done stand"><p class="pos">${G.stake}%</p><h2>Half of it is his. One race.</h2>${talk('rook', "That's half. I could change the locks tonight. But your uncle never got a last race, and people still bring it up. So. The next one. Marcus against yours. Pick your terms.")}
${gone() ? talk('jade', `His journal has a page for this. "Count first. Then be brave." ${n ? `Against Marcus you are ${v[0]} from ${n}.` : 'We have no numbers on Marcus yet.'}`) : talk('dot', n ? `You and Marcus have raced ${n} ${n === 1 ? 'time' : 'times'}. You beat him in ${v[0]}. That's your best car, mind. Not both. Start from that number, not from how you feel tonight.` : "We've no record against Marcus yet. So don't pretend we do.")}
<div class="opts"><button class="opt" data-v="one" aria-pressed="false"><strong>One car ahead of Marcus</strong><span>Win, and Crane drops to <b>44%</b>. You survive, but the next bad run could finish you.</span></button><button class="opt" data-v="both" aria-pressed="false"><strong>Both cars ahead of Marcus</strong><span>Win, and Crane drops to <b>36%</b>. Much harder, because one mistake by either driver loses it.</span></button></div>
<p class="note">Lose the race and the team is gone. This happens once. Your debt of $${G.debt}k stays either way, and Crane will not offer to buy this race.</p><div><button class="go" id="stake" disabled>Pick your terms</button></div></div>`);
    if ($('#toast')) $('#toast').hidden = true;
    let pick = ''; picker(k => { pick = k; $('#stake').disabled = false; $('#stake').textContent = 'Shake on it'; });
    on('stake', () => { if (!pick) return; s.stand.t = pick; s.log.unshift(`Race ${s.week}: Crane has half. One race to win it back: ${low(pick)}.`); save(); then(); }); return true;
  }
  function over() {
    store.del('mg-season'); Snd.fx('lose');
    show('finish', `<div class="done"><p class="pos">50%</p><h2>Crane takes the team</h2>${talk('rook', "That's fifty percent. Leave the keys on the desk. Your uncle did the same, in the end.")}<p>Season ${G.st.season}, after ${G.st.week} races. Crane owned ${G.stake}%, and the debt was $${G.debt}k.</p><div><button class="go" id="again">Start again</button></div></div>`); on('again', title);
  }
  // How it ends, person by person.
  function epilogue() {
    const t = T_(), f = G.st.flags, L = [], s = G.st; L.push(G.stake < 25 ? 'Crane sold his share. He sent the brass gauge back in the post.' : G.stake < 40 ? 'Crane still owns a piece of you. He still visits on Thursdays.' : facing() ? 'Crane has half on paper. One more race decides whether he keeps it.' : 'Crane owns nearly half. You both pretend it is a partnership.');
    if (f.des_told) L.push('Desmond sat with Evelyn Hart for four hours. He came out older. He sent you the receipt for the taxi.'); else if (f.des_stayed) L.push('Crane did come. Desmond stood next to you. He shook the whole time, and he stayed.'); else if (f.des_copy || f.des_known) L.push('Desmond has the flat above the second garage. The rent is paid. You check who pays it.'); else if (f.des_refused) L.push('Nobody has seen Desmond since. An envelope came, folded in three. It was empty.'); else if (f.des_gone) L.push('Desmond is dead again. He is very good at it.'); else if (f.des_paid) L.push('There is a second garage you did not know about. It is full of umbrellas. Nobody can explain the umbrellas.');
    L.push(G.debt <= 0 ? "Your uncle's debt is paid." : `You still owe $${G.debt}k.`);
    L.push(Object.values(t.seat).includes('tasha') ? 'Tasha stayed. The napkin is framed in the office. You still owe her.' : Object.values(t.grid).includes('tasha') ? 'Tasha races against you. She waves on the parade lap, with one finger, fondly.' : 'Tasha left racing for a while. She kept the visor.');
    if (f.pops_dead) L.push(f.pops_proverb_tells ? 'The sticker is still on the left rear. A tyre never asks what you meant to do. It only tells you.' : f.pops_proverb_wears ? 'The sticker is still on the left rear. A tyre never asks what you meant to do. It only wears.' : 'The sticker on the left rear still stops halfway. Nobody has finished it.');
    if (f.leon_witness) L.push('Leon told Evelyn Hart what he saw. She thanked him for the lights.'); if (f.joined_helena) L.push('You have a chair at Helena Voss\'s table. It is a very hard chair.');
    L.push(f.leon_dead ? 'Leon is not here. There is a red light on Harbour Road where people still stop for no reason.' : f.leon_saved || f.leon_home ? 'Leon got out from under Crane. He sleeps through the night now.' : Object.values(t.grid).includes('leon') ? 'Leon races for another team, clean, and nods at you every weekend.' : Object.values(t.seat).includes('leon') ? 'Leon is still careful. He still owes them.' : 'Leon left the city. A postcard came, with a traffic light on it.');
    for (const id of [...t.young, ...Object.values(t.seat)].filter(x => People.D[x].young)) L.push(`${People.D[id].n} was nobody when you found ${PR[People.D[id].p][1]}. ${People.grown(G, id).pace > .7 ? 'Now every team in the city has the number.' : 'There is still a way to go, and time to go it.'}`);
    if (f.jade_in) L.push('Jade is still on the pit wall. The mug is not cracked.'); for (const j in t.crew) if (t.crew[j] === 'maggie') L.push('Maggie took the burnt chassis down. She said the garage did not need reminding any more.');
    return `<div class="ledger" style="text-align:left">${L.map(x => `<p>${x}</p>`).join('')}</div>`;
  }
  /* ---------- The team: who drives, who fixes, who is learning, who might go ---------- */
  function teamTab(box) {
    const t = T_(), s = G.st, D = People.D, C = People.C, cash = n => G.cash >= n ? '' : ' disabled', used = t.look === s.week + s.season * 100, F = People.first;
    const skills = id => { const k = People.grown(G, id); return `<div class="sk">${[['Pace', k.pace], ['Overtaking', k.sk.craft], ['Awareness', k.sk.aware], ['Control', (k.sk.corner + k.sk.brake + k.sk.smooth) / 3], ['Nerve', k.sk.focus], ['Attack', k.sk.aggro]].map(([n, v]) => `<div>${n}<b>${dots(v)}</b></div>`).join('')}</div>`; };
    const sigLine = id => { const q = Rivals.mySig(G, id), g = q && q.sig; return g ? `<div class="sigl ${q.ok ? 'ok' : ''}"><b>${g.name}</b> <span>${g.txt} ${g.cost}. Once a race.</span><small>${q.ok ? 'Ready' : q.why}</small></div>` : ''; };
    const head = (id, sub, c) => `<header>${Art.face(id, People.all(id).n)}<div><h4>${People.all(id).n}</h4><small>${sub}</small></div></header>`;
    const known = id => t.met[id] === 2 ? `<p class="t">${People.all(id).truth}</p>` : `<p class="u">There's more to this person.</p>`;
    const note = id => { const n = t.note[id]; if (!n) return ''; const why = { contract: `The contract is up. ${F(id)} wants $${n.ask}k a race.`, offer: `${People.TEAMS[n.from]} are offering $${n.ask}k a race.`, unhappy: `${F(id)} doesn't trust you any more. $${n.ask}k a race would help.` }[n.why]; return `<p><b>${why}</b> ${n.races <= 1 ? 'Last chance: decide before the next race.' : `You have ${n.races} races to decide.`}</p><div class="row"><button data-act="pay" data-id="${id}">Pay $${n.ask}k</button><button data-act="talk" data-id="${id}"${n.talked ? ' disabled' : ''}>${n.talked ? 'You tried talking' : `Talk, ${People.talkOdds(G, id)}% chance`}</button><button data-act="let" data-id="${id}">Let ${PR[D[id].p][1]} go</button></div>`; };
    const trainer = id => { const f = Loadout.focus(G, id), q = Loadout.line(G, id, f), nx = q.next, nm = k => (Loadout.MV[k] || {}).n || `${Loadout.SP[k].name} (special)`, R_ = Loadout.rank(id), own = Loadout.known(G, id); return `<div class="trn"><p><b>Knows</b> ${own.map(k => Loadout.MV[k].n).join(', ')}</p><p><b>This week, train:</b></p><div class="segs">${Object.entries(Loadout.GROUP).map(([k, n]) => `<button data-act="focus" data-id="${id}" data-f="${k}" aria-pressed="${f === k}">${n}</button>`).join('')}</div><p>${nx ? `Next: <b>${nm(nx)}</b>, in ${q.left} ${q.left === 1 ? 'race' : 'races'}. ${['Learns this fast.', 'Learns this at a normal pace.', 'Learns this slowly.'][R_.indexOf(f)]}` : 'Nothing left to learn here.'}</p></div>`; };
    const seat = code => { const id = t.seat[code], c = t.con[id] || { pay: D[id].pay, left: 0 }, d = s.drv[id]; return `<article class="pc ${t.note[id] ? 'warn' : ''}" style="--c:${Art.COLORS[code][0]}">${head(id, `$${c.pay}k a race · ${People.STAND.includes(id) ? 'standing in' : `${Math.max(0, c.left)} ${c.left === 1 ? 'race' : 'races'} left`} · loyalty ${d.loyalty}`)}${note(id)}${skills(id)}${People.STAND.includes(id) ? '' : trainer(id)}${sigLine(id)}<p>${D[id].hint}</p>${known(id)}</article>`; };
    const cand = id => {
      const p = People.all(id), q = People.terms(G, id), isC = !!C[id], ex = t.ex[id], rv = Object.keys(t.grid).find(k => t.grid[k] === id), sub = isC ? `${People.JOBS[p.job][0]} · $${q.pay}k a race` : `${p.age} · $${q.pay}k a race${rv ? ` · races for ${People.TEAMS[rv]}` : ex ? ' · used to drive for you' : ''}`;
      return `<article class="pc">${head(id, sub)}<p>${ex ? (ex.why === 'fired' ? 'You fired them. They remember.' : 'Left your team.') : p.from}</p>${isC ? '' : skills(id)}<p>${p.hint}</p>${known(id)}${q.ok ? '' : `<p><b>${q.why}</b></p>`}<div class="row">${t.met[id] !== 2 ? `<button data-act="scout" data-id="${id}"${cash(3)}>Ask around, $3k</button>` : ''}${!q.ok ? '' : isC ? `<button data-act="hire" data-id="${id}"${cash(q.fee)}>Hire, $${q.fee}k</button>` : `${p.young && !ex && t.young.length < 2 ? `<button data-act="hire" data-id="${id}"${cash(q.fee)}>Sign to academy, $${q.fee}k</button>` : ''}${['REI', 'BRO'].map(k => `<button data-act="seat" data-id="${id}" data-code="${k}"${cash(q.fee)}>Replace ${F(t.seat[k])}, $${q.fee}k</button>`).join('')}`}</div></article>`; };
    const young = id => `<article class="pc">${head(id, `${D[id].age} · $${D[id].pay}k a race`)}${skills(id)}${sigLine(id)}<p>${D[id].hint}</p>${known(id)}${trainer(id)}<div class="row">${['REI', 'BRO'].map(k => `<button data-act="seat" data-id="${id}" data-code="${k}">Give ${F(t.seat[k])}'s seat</button>`).join('')}<button data-act="drop" data-id="${id}">Release</button></div></article>`;
    const list = Object.keys(t.met).filter(id => D[id] ? !People.seatOf(G, id) && !t.young.includes(id) && t.where[id] !== 'gone' && !(Object.values(t.grid).includes(id) && !t.ex[id]) && !D[id].story : !Object.values(t.crew).includes(id) && t.where[id] !== 'gone'), back = Object.keys(t.ex).filter(id => !list.includes(id) && !People.seatOf(G, id) && !t.young.includes(id) && t.where[id] !== 'gone');
    box.innerHTML = `<p class="note">Wages: <b>$${People.wages(G)}k a race</b>, on top of $24k running costs. You have $${G.cash}k.</p>${ahead()}
<div class="teamsec"><h3>Your two cars</h3><div class="pcards">${seat('REI')}${seat('BRO')}</div></div>
<div class="teamsec"><h3>Your crew</h3><div class="pcards">${Object.entries(People.JOBS).map(([j, [n, none]]) => { const id = t.crew[j]; if (j === 'wall' && !id) return ''; return id ? `<article class="pc">${head(id, `${n} · $${C[id].pay}k a race`)}<p>${C[id].hint}</p>${known(id)}${C[id].story ? '' : `<div class="row"><button data-act="cut" data-id="${j}">Let ${PR[C[id].p][1]} go</button></div>`}</article>` : `<article class="pc empty"><h4>${n}: nobody</h4><p>${none}</p></article>`; }).join('')}</div></div>
<div class="teamsec"><h3>Academy, ${t.young.length} of 2</h3>${t.young.length ? `<div class="pcards">${t.young.map(young).join('')}</div>` : '<p class="note">Young drivers cost $2k a race and improve after every one, in what you ask them to work on. They learn faster in a real car, and faster still beside a good teacher.</p>'}</div>
<div class="teamsec"><h3>Go looking</h3><p class="note">${used ? 'You have been out this week. Race first.' : 'One trip a week. Where you look decides who you find.'}</p><div class="places">${Object.entries(People.PLACES).map(([k, [n, d, c]]) => `<button class="opt" data-act="look" data-id="${k}"${used ? ' disabled' : ''}><strong>${n}</strong><span>${d}${c ? ` ${c}.` : ''}</span></button>`).join('')}</div></div>
<div class="teamsec"><h3>People you know</h3><div class="pcards">${[...back, ...list.filter(id => !People.STAND.includes(id)).reverse(), ...list.filter(id => People.STAND.includes(id))].map(cand).join('')}</div></div>`;
    box.onclick = e => {
      const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const a = b.dataset.act, id = b.dataset.id; let out = '';
      // Anything that sends somebody away asks twice.
      if (['seat', 'let', 'drop', 'cut'].includes(a) && !b.dataset.sure) { const c = a === 'seat' ? t.seat[b.dataset.code] : '', con = t.con[c]; b.dataset.sure = 1; b.textContent = a === 'seat' ? (People.STAND.includes(c) ? `Sure? ${F(c)} goes back to the van` : `Sure? Firing ${F(c)} costs $${Math.min(3, Math.max(0, con ? con.left : 0)) * (con ? con.pay : 0)}k`) : 'Sure?'; return; }
      if (a === 'scout') { People.scout(G, id); out = People.all(id).truth; }
      if (a === 'look') { const got = People.search(G, id); out = got ? `You meet ${People.all(got).n}.` : got === '' ? 'Nobody new there this week.' : ''; }
      if (a === 'hire') out = (People.hire(G, id) || ['That fell through.']).join('<br>'); if (a === 'seat') out = (People.hire(G, id, b.dataset.code) || ['That fell through.']).join('<br>');
      if (['pay', 'talk', 'let'].includes(a)) out = People.answer(G, id, a); if (a === 'focus') t.focus[id] = b.dataset.f;
      if (a === 'drop') { t.young = t.young.filter(x => x !== id); out = `${F(id)} goes home.`; } if (a === 'cut') { out = `${F(t.crew[id])} is gone.`; t.crew[id] = ''; }
      castAll(); bar(); save(); if (out) toast(out, true); const y = scrollY; showTab('team'); scrollTo(0, y);
    };
  }
  // At the end of the story the managers put their cards down.
  const cards = () => { for (const b in Gossip.BOSS) Gossip.office(G, b); return `<section class="pres"><h3>How they were playing you</h3>${Object.entries(Gossip.BOSS).map(([b, n]) => { const R = Gossip.RULES[G.st.rule[b]], o = Gossip.office(G, b); return `<p class="${o.solved ? 'ok' : ''}"><b>${n}: ${R.name}.</b> ${R.plain.replace(/\bme\b/g, 'you').replace(/\bI\b/g, 'you')}. ${o.solved ? 'You worked it out.' : `Best answer: ${R.best}`}</p>`; }).join('')}</section>`; };
  function seasonEnd() {
    const s = G.st, table = Object.entries(G.pts).sort((a, b) => b[1] - a[1]), mine = table.findIndex(([c]) => c === 'REI' || c === 'BRO'), top = table[0];
    if (top && (top[0] === 'REI' || top[0] === 'BRO')) s.flags.won_title = 1;
    const E = s.season === 3 ? Story.ending(G) : null;
    show('finish', `<div class="done"><p class="pos">S${s.season}</p><h2>${s.season === 3 ? E.title : s.flags.won_title ? 'Champions' : 'Season over'}</h2>${s.season === 3 && E.line ? talk(E.line[0], E.line[1]) : ''}${gone() ? '' : talk('dot', s.flags.won_title ? "Your uncle never won one of these. I'm going to need a minute." : mine >= 0 && mine < 3 ? 'Top three. Not bad for a team nobody wanted.' : "We're still here. Some seasons, that's the trophy.")}
<div class="ledger">${table.slice(0, 8).map(([c, p], i) => `<div><span>P${i + 1} ${esc(G.ptsName[c] || c)}</span><b>${p} pts</b></div>`).join('')}</div>
<p class="note">Season ${s.season + 1} keeps your team, your debt, your grudges and your rumours. ${s.season >= 3 ? 'That is the end of the story. You can keep racing.' : `The story is three seasons. This was number ${s.season}.`}</p>${s.season >= 3 ? epilogue() + cards() : ''}<div><button class="go" id="next">Start season ${s.season + 1}</button></div></div>`);
    on('next', () => { s.season++; s.week = 0; if (!s.maps) s.maps = { s: 0, ids: [], T: {} }; s.races = s.races || 8; maps(); G.pts = {}; save(); scenes('start', hub); });
  }

  /* ---------- Midnight run ---------- */
  function midnight() {
    const o = OPP[G.opp], name = Story.name(G.opp), runs = G.practice.length, pct = G.odds == null ? null : Math.round(G.odds * 100);
    Art.setCar(carOpts()); Art.setOpp(o.car);
    const road = G.mode !== 'drag'; show('night', place(G.opp === 'jade' ? 'Level 3' : 'Pier 9', `2am, ${G.opp === 'jade' ? 'the car park' : 'Harbour Road'}${G.pink ? ', pink slips' : ''}`)); app.querySelector('.scene').classList.add('night_', G.opp === 'jade' ? 'deck' : 'gas'); Snd.mix({ crowd: .025 }); pierLoop(false);
    const lines = runs ? [['dot', `${G.practice[runs - 1].toFixed(2)}. ${G.runNote || ''} ${pct >= 60 ? `I'd make you the favourite. ${pct}%.` : pct >= 45 ? `Coin flip with ${Story.first(G.opp)}. ${pct}%. Don't bet what we can't race without.` : `${Story.first(G.opp)}'s quicker. ${pct}% for you. Small bet, or go again.`}`]]
      : [[G.opp, o.hello], ['dot', road ? "Through traffic, all the way to the lighthouse. Pass people close and your nitro fills up. Get slow with police around you, and you're done." : "One button. Hold it on the first amber, let go on green, then tap when it lights. Do a practice pass before you bet."]];
    play(lines, menu);
    function menu() {
      const road = G.mode !== 'drag', riv = id => G.st.riv[Story.pk(sid(G.driver), id)] || 0, bets = G.pink ? [['pink', 'Pink slip', `Win: $20k and ${Story.first(G.opp)} owes you. Lose: Crane gets 3% and your driver's loyalty drops.`, '+15 heat']]
        : [['cash', '$30k cash', 'Win: another $30k. Lose: $30k.', '+15 heat'], ['part', 'The gearbox', 'Win: 0.15s a lap faster on race day. Lose: 0.15s slower.', '+20 heat'], ['car', 'The race car', 'Win: 0.25s faster, and trust. Lose: 0.3s slower, and Crane gains 4%.', '+35 heat']];
      const police = h => { const n = Run.units(h), p = Math.round(Run.odds(h) * 100); return `Police: <b>${p}%</b> chance of ${n} ${n === 1 ? 'car' : 'cars'}`; };
      panel(`<div class="segs big modes"><button data-mode="road" aria-pressed="${road}">Through traffic</button><button data-mode="drag" aria-pressed="${!road}">Drag strip</button></div><p class="note" id="pol">${road ? `Dodge traffic for a minute, with one choice of route. ${police(G.heat + (G.pink ? 15 : 0))}. More heat brings more.` : 'Straight line, ten seconds. No traffic and no police.'}</p>
<div class="lead"><h3>${G.pink ? 'Pink slips against ' + name : 'Who are you racing?'}</h3><p>Your street car: ${partsLine()}</p></div>
${G.pink ? '' : `<div class="opts" id="who">${Object.keys(OPP).map(k => `<button class="opt" data-o="${k}" aria-pressed="${k === G.opp}"><strong>${Story.name(k)}<small>Rivalry ${riv(k)}</small></strong><span>${{ marcus: 'Fastest car on the pier. Crane\'s enforcer.', rico: 'Showman. Quick, and filming it.', jade: 'Precise. Slower car, perfect shifts.' }[k]}</span></button>`).join('')}</div>`}
<div class="lead"><h3>What are you putting up?</h3><p>${runs ? `Best practice ${G.best.toFixed(2)}s. Odds against ${Story.first(G.opp)}: <b>${pct}%</b>${road ? ', before the police' : ''}` : `Odds against ${Story.first(G.opp)}: <b>unknown</b>. One practice run would tell you.`}</p></div>
<div class="opts" id="bets">${bets.map(b => opt(...b)).join('')}</div>
<div class="row"><button class="go" id="race" disabled>Pick a bet</button><button id="prac">Practice run, +5 heat</button><button id="leave">Back to the garage</button></div><p class="note">Heat ${G.heat}. At 50 your sponsor holds back its bonus.</p>`);
      app.querySelectorAll('#who .opt').forEach(b => { b.onclick = () => { if (G.opp === b.dataset.o) return; G.opp = b.dataset.o; G.practice = []; G.odds = null; G.best = 0; midnight(); }; });
      app.querySelectorAll('#bets .opt').forEach(b => { b.onclick = () => { app.querySelectorAll('#bets .opt').forEach(x => x.setAttribute('aria-pressed', x === b)); G.bet = b.dataset.v; $('#race').disabled = false; $('#race').textContent = 'Line up'; if (road) $('#pol').innerHTML = `Dodge traffic for a minute, with one choice of route. ${police(G.heat + (G.bet === 'pink' ? 15 : S.BETS[G.bet].heat))} with this bet. More heat brings more.`; }; });
      app.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => { if ((G.mode || 'road') === b.dataset.mode) return; G.mode = b.dataset.mode; G.practice = []; G.odds = null; G.best = 0; G.bet = null; save(); menu(); }; });
      on('race', () => { G.heat = Math.min(100, G.heat + (G.bet === 'pink' ? 15 : S.BETS[G.bet].heat)); (road ? traffic : drag)(false); }); on('prac', () => { G.heat = Math.min(100, G.heat + 5); (road ? traffic : drag)(true); }); on('leave', () => { G.bet = null; hub(); });
    }
  }
  const partsLine = () => { const p = G.partsBy[G.driver], n = Object.values(p).reduce((a, b) => a + b, 0); return n ? Object.entries(p).filter(([, v]) => v).map(([k, v]) => `${PARTS[k][0]} ${v}`).join(', ') : 'stock. The garage can change that.'; };

  /* ---------- Garage: parts and looks ---------- */
  const PARTS = {
    engine: ['Engine', 'Quicker everywhere, most on straights. Runs hotter.', [6, 10, 16]], turbo: ['Turbo', 'Fastest thing on a straight. Runs hot, and starts are fussier on the pier.', [8, 13, 20]],
    tyres: ['Tyre care', 'Tyres last longer on the circuit. Easier starts on the pier.', [5, 9, 14]], gearbox: ['Gearbox', 'Quicker out of hairpins. Faster shifts on the pier.', [6, 10, 15]],
    weight: ['Weight', 'Better in bends, hairpins and on cobbles. Easier on brakes.', [4, 7, 11]], brakes: ['Brakes', 'Last much longer, and help late passes. Circuit only.', [5, 9, 13]],
    cooling: ['Cooling', 'Runs cooler, so the driver can push for longer. Circuit only.', [4, 7, 11]], nitro: ['Nitro', 'A longer, harder shot. Pier only.', [5, 9, 14]]
  };
  const SW = {
    paint: ['#fd573f', '#c42b1c', '#f8c832', '#f59e0b', '#2dd4bf', '#3f6fd8', '#7a3f9a', '#e9e4d6', '#30353d', '#0d1015', '#5fae26', '#ff4fa0'],
    stripe: ['none', '#f4eedf', '#0d1015', '#f8c832', '#44e2cd', '#fd573f'], hood: ['body', '#1b1e25', '#e9e4d6', '#c42b1c'], flare: ['body', '#1b1e25', '#e9e4d6', '#c42b1c', '#29406e'], lower: ['#1b1e25', '#e9e4d6', '#4a3a30', '#14323a'],
    rim: ['#e8c25a', '#c9d0d4', '#14181f', '#fd573f', '#44e2cd', '#e9e4d6'], glow: ['#ff3f7a', '#44e2cd', '#5fd8ff', '#f8c832', '#a3d63a', '#05070a']
  };
  const KIT = {
    body: ['Body', [['kite', 'Rounded 90s'], ['brick', 'Boxy 80s'], ['bruiser', 'Muscle'], ['swallow', 'Low wedge'], ['halo', 'Modern wide']]],
    livery: ['Paint job', [['line', 'Side line'], ['slash', 'Slashes'], ['spray', 'Splatter'], ['fade', 'Pixel fade'], ['panel', 'Door panel']]],
    wing: ['Spoiler', [[0, 'Lip'], [2, 'Ducktail'], [1, 'Big wing'], [3, 'Swan neck']]], blower: ['Engine', [[0, 'Under the bonnet'], [1, 'Blower on top']]], rack: ['Roof', [[0, 'Clean'], [1, 'Rack and lights']]]
  };
  const SWN = { paint: 'Paint', stripe: 'Paint job colour', flare: 'Wheel arches', hood: 'Bonnet', lower: 'Lower body', rim: 'Rims', glow: 'Underglow' };
  const GPAINT = ['#fd573f', '#ff8fc7', '#ff9a1f', '#c6f04a', '#6cc8ff', '#ff2f6d'], GTRIM = ['#1b2027', '#f4eedf', '#ffc53a', '#4fe6c6', '#29406e', '#c42b1c'], GLIV = [['plain', 'Plain'], ['stripe', 'Stripe'], ['bands', 'Bands'], ['split', 'Nose and tail'], ['check', 'Chequered']];
  // What a part did for this car at the next track. Shown after it is fitted, so you guess first.
  const lapMix = () => { const m = {}; let last = S.SECTIONS[S.SECTIONS.length - 1].end - 1; for (const q of S.SECTIONS) { m[q.type] = (m[q.type] || 0) + q.end - last; last = q.end; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  function didWhat(d, k, before) {
    const set = G.setup[d], a = S.practiceLap(d, set, before), b = S.practiceLap(d, set, G.partsBy[d]), x = S.build(d, set, before), y = S.build(d, set, G.partsBy[d]), n = lapsNow(), g = a.lap - b.lap, deg = b.push - a.push, tyre = Math.round((1 - b.wear / a.wear) * 100), brk = Math.round((x.brk / y.brk - 1) * 100), L = [], mix = Object.fromEntries(lapMix()), road = { engine: 'speed', turbo: 'speed', gearbox: 'tight', brakes: 'tight' }[k], pc = t => Math.round((mix[t] || 0) * 100);
    if (g > .004) L.push(`<b>${g.toFixed(2)}s a lap quicker</b>, ${(g * n).toFixed(1)}s over ${n} laps`); if (tyre > 0) L.push(`<b>Tyres wear ${tyre}% slower</b>`); if (brk > 0) L.push(`<b>Brakes last ${brk}% longer</b>`); if (y.pass > x.pass) L.push('Late passes stick more often'); if (deg) L.push(deg > 0 ? `Runs ${deg}° hotter` : `<b>Runs ${-deg}° cooler</b>`);
    if (road) L.push(`${ROADN[road]} are ${pc(road)}% of this lap`); else if (k === 'weight') L.push(`Bends and cobbles are ${pc('sweep') + pc('tight') + pc('cobble')}% of this lap`); return L;
  }
  function garage() {
    Art.setTrack(trackOf()); Art.setCar(carOpts()); show('garage', place('Your cars', 'Two race cars and one street car')); app.querySelector('.scene').classList.add('gar');
    const host = $('#host'), did = {}; let who = G.driver, last = null, drag = null;
    host.onpointerdown = e => { drag = e.clientX; host.setPointerCapture(e.pointerId); }; host.onpointermove = e => { if (drag !== null) { Art.spinBay((e.clientX - drag) * .008); drag = e.clientX; } }; host.onpointerup = host.onpointercancel = () => { drag = null; };
    const look = () => { cancelAnimationFrame(loop); host.style.cursor = 'grab'; const k = who === 'street' ? 'street' : CODEOF[who]; if (calm) loop = requestAnimationFrame(() => Art.showcase(host, k, .016)); else run(dt => Art.showcase(host, k, dt)); };
    const chips = (key, list, now, off = () => 0) => list.map(v => `<button class="swatch${now === v ? ' sel' : ''}" data-k="${key}" data-v="${v}" aria-label="${v}"${off(v) ? ' disabled' : ''} style="--s:${v}"></button>`).join('');
    const draw = () => {
      const st = who === 'street', d = st ? G.driver : who, p = G.partsBy[d], c = G.car, first = FN[CODEOF[d]], g = G.grid[d], mate = G.grid[d === 'juno' ? 'teo' : 'juno'];
      const card = k => { const [n, t, cost] = PARTS[k], lv = p[k], next = lv < 3 && Math.round(cost[lv] * People.crewFx(G).parts), w = did[d + k], un = last && last.d === d && last.k === k; return `<div class="opt part${w ? ' did' : ''}"><strong>${n} <small aria-label="Level ${lv} of 3">${'■'.repeat(lv)}${'□'.repeat(3 - lv)}</small></strong><span>${t.replace(st ? / ?Circuit only\./ : / (Faster shifts on the pier|Easier starts on the pier|Circuit only)\./, '').replace(st ? 'zz' : ', and starts are fussier on the pier', '')}</span>${w ? `<ul>${w.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}<button data-buy="${k}"${lv >= 3 || G.cash < next ? ' disabled' : ''}>${lv >= 3 ? 'Maxed' : `Fit level ${lv + 1}, $${next}k`}</button>${un ? '<button class="undo" id="undo">Undo, full refund</button>' : ''}</div>`; };
      panel(`<div class="segs big">${['juno', 'teo'].map(q => `<button data-who="${q}" aria-pressed="${q === who}" style="--c:${G.grid[q].paint}">${FN[CODEOF[q]]}'s race car</button>`).join('')}<button data-who="street" aria-pressed="${st}" style="--c:${c.paint}">Street car</button></div>
${st ? `<div class="lead"><h3>Nitro</h3><p>You have $${G.cash}k</p></div><p class="note">For midnight runs. Its other parts come from ${first}'s car, your lead: ${['engine', 'turbo', 'tyres', 'gearbox', 'weight', 'brakes'].filter(k => p[k]).map(k => `${PARTS[k][0]} ${p[k]}`).join(', ') || 'all stock for now'}.</p><div class="opts parts">${card('nitro')}</div>` : `${skl('cars')}<div class="lead"><h3>Parts</h3><p>You have $${G.cash}k, and owe Crane $${G.debt}k. Parts stay on this car.</p></div>
<div class="mix"><h4>Next: ${trackName(trackOf())}, ${lapsNow()} laps</h4><div class="mixb">${lapMix().map(([t, v]) => `<i class="m-${t}" style="flex:${v.toFixed(3)}"><b>${Math.round(v * 100)}%</b>${ROADN[t]}</i>`).join('')}</div><p>Guess which part helps most here, fit it, and see what it did. You can undo the last one.</p></div>${versus(d)}
<div class="opts parts">${Object.keys(PARTS).filter(k => k !== 'nitro').map(card).join('')}</div>`}
<div class="lead"><h3>${st ? 'Street car look' : 'Paint and number'}</h3><p>Free${st ? ', and only for looks' : `. ${first}'s colour changes on the board and the map too`}</p></div><div class="looks">${st ? `${Object.entries(SW).map(([k, list]) => `<div><h4>${SWN[k]}</h4><div class="sw">${list.map(v => `<button class="swatch${c[k] === v ? ' sel' : ''}" data-k="${k}" data-v="${v}" aria-label="${SWN[k]} ${v}" style="--s:${v === 'none' || v === 'body' ? 'transparent' : v === '#05070a' ? '#222' : v}">${v === 'none' ? 'None' : v === 'body' ? 'Body' : v === '#05070a' ? 'Off' : ''}</button>`).join('')}</div></div>`).join('')}
${Object.entries(KIT).map(([k, [n, list]]) => `<div><h4>${n}</h4><div class="sw">${list.map(([v, t]) => `<button class="swatch txt${String(c[k]) === String(v) ? ' sel' : ''}" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}` : `<div><h4>Paint</h4><div class="sw">${chips('paint', GPAINT, g.paint, v => v === mate.paint)}</div></div><div><h4>Second colour</h4><div class="sw">${chips('trim', GTRIM, g.trim)}</div></div>
<div><h4>Pattern</h4><div class="sw">${GLIV.map(([v, t]) => `<button class="swatch txt${g.livery === v ? ' sel' : ''}" data-k="livery" data-v="${v}">${t}</button>`).join('')}</div></div>`}
<div><h4>Number</h4><div class="sw"><input id="num" maxlength="2" value="${esc(st ? c.num : g.num)}" aria-label="Car number"></div></div></div>
<div class="row"><button class="go" id="done">Back to the wall</button></div>`);
      const again = () => { const dl = $('#dlg'), y = dl.scrollTop, Y = scrollY; paintGrid(); bar(); save(); draw(); $('#dlg').scrollTop = y; scrollTo(0, Y); };
      app.querySelectorAll('[data-who]').forEach(b => { b.onclick = () => { who = b.dataset.who; look(); again(); }; });
      app.querySelectorAll('[data-buy]').forEach(b => { b.onclick = () => { const k = b.dataset.buy, lv = p[k], cost = Math.round(PARTS[k][2][lv] * People.crewFx(G).parts), was = { ...p }; if (lv >= 3 || G.cash < cost) return; G.cash -= cost; if (k === 'nitro') G.partsBy.juno.nitro = G.partsBy.teo.nitro = lv + 1; else p[k]++; last = { d, k, cost, was: did[d + k], b: G.st.bought }; if (k !== 'nitro') G.st.bought = k; did[d + k] = k === 'nitro' ? [`<b>Shot ${Math.round(40 / (1 + .4 * lv))}% stronger</b>`] : didWhat(d, k, was); Snd.fx('shift'); again(); }; });
      if ($('#undo')) on('undo', () => { const u = last; last = null; G.cash += u.cost; G.st.bought = u.b; if (u.k === 'nitro') G.partsBy.juno.nitro = --G.partsBy.teo.nitro; else G.partsBy[u.d][u.k]--; if (u.was) did[u.d + u.k] = u.was; else delete did[u.d + u.k]; again(); });
      app.querySelectorAll('.swatch').forEach(b => { b.onclick = () => { const k = b.dataset.k; if (st) { G.car[k] = ['wing', 'rack', 'blower'].includes(k) ? +b.dataset.v : b.dataset.v; Art.setCar(carOpts()); } else g[k] = b.dataset.v; again(); }; });
      const n = $('#num'); n.onchange = () => { const v = n.value.replace(st ? /[^0-9A-Za-z]/g : /[^0-9]/g, '').slice(0, 2); if (st) { G.car.num = v; Art.setCar(carOpts()); } else g.num = v || g.num; again(); };
      on('done', () => hub());
    };
    look(); draw();
  }

  /* ---------- Drag race ---------- */
  function drag(practice) {
    show('drag', `<section class="stage"><div class="view" id="host"><div class="progress"><i id="p-op"></i><i id="p-me"></i></div><div class="shout" aria-live="polite"><p id="msg">Wait for the first amber light</p></div></div>
<div class="dash"><div class="cluster"><div class="gear" id="gear">N</div><div class="tach" id="tach" aria-hidden="true">${'<i></i>'.repeat(33)}</div><div class="speed"><span id="spd">0</span><small>km/h</small></div></div><div class="pads one"><button id="go" class="go">Wait for amber</button><button id="nos" disabled>Nitro</button></div><ol class="how"><li><b>Start</b> Hold on the first amber light. Let go on green.</li><li><b>Shift</b> Tap when the revs reach the green cells. The button lights up.</li><li><b>Nitro</b> Once, from 3rd gear.</li></ol><p class="note">Keys: Space is the big button, N is nitro. The car handles the gas.</p></div></section>`);
    const o = { seed: (G.seed + G.practice.length * 991 + (practice ? 5 : 1)) | 0 }, host = $('#host'), cells = [...$('#tach').children];
    const OP = OPP[G.opp] || OPP.marcus, opN = Story.first(G.opp), d = { me: myDrag(), op: S.dragCar(OP.power), lights: 0, revs: 0.2, now: 0, cheer: false };
    const plan = S.dragPlan(o, OP.skill), green = 4 + S.rnd(o) * 1.2, band = S.launchBand(d.me), log = { start: '', react: 0, shifts: [], nos: '' };
    let hold = false, t = 0, end = 0;
    const say = m => { const n = $('#msg'); n.textContent = m; n.className = /Perfect|Nitro$|^Let go|You win/.test(m) ? 'good' : /Early|Late|Bogged|spin|Too|wins by/.test(m) ? 'bad' : ''; };
    const zone = (a, b) => cells.forEach((c, i) => { const v = (i + .5) / 30; c.className = v >= 1 ? 'r' : v >= a && v <= b ? 'z' : ''; });
    zone(...band);
    const press = () => { if (end) return; if (!d.me.launched) { hold = true; return; } const m = S.shift(d.me); if (m) { log.shifts.push(m); say(m); Snd.fx('shift'); d.punch = .7; beep(m === 'Perfect shift' ? 720 : 240); } };
    const release = () => {
      if (!hold) return; hold = false; if (d.me.launched) return;
      if (t < green) { say(d.lights ? 'Too soon! Hold again' : 'Wait for the first amber light'); return; }
      const m = S.launch(d.me, d.revs); log.start = m; log.react = t - green; d.punch = 1; say(`${m}. Reaction ${log.react.toFixed(2)}s`); $('#nos').disabled = false; zone(S.DRAG.shiftLo, S.DRAG.shiftHi);
    };
    function nos() { const m = S.nitro(d.me); if (m) { log.nos = m; say(m); d.punch = 1.4; d.flash = calm ? 0 : .16; $('#nos').disabled = true; Snd.fx('nitro'); } }
    // One thing to fix next time: the most expensive mistake first.
    function note() {
      const good = log.shifts.filter(m => m === 'Perfect shift').length, early = log.shifts.filter(m => m === 'Early shift').length, late = log.shifts.length - good - early;
      const fix = log.start === 'Bogged down' ? 'You let go with low revs. Start holding sooner, on the first amber.' : log.start === 'Wheelspin' ? 'Too many revs at the start. Start holding a touch later.' : !log.nos ? 'You never used the nitro.' : log.nos !== 'Nitro' ? 'Nitro came too low. Wait for 3rd.' : log.react > .45 ? 'Good start, but slow off the green. Let go sooner.' : early > late && early ? 'You are shifting early. Wait for the button to light.' : late ? 'You are shifting late. Tap as soon as it lights.' : 'Clean run. Nothing to fix.';
      return `${good} of ${log.shifts.length} shifts perfect. ${fix}`;
    }
    const gb = $('#go'); gb.onpointerdown = e => { e.preventDefault(); try { gb.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } press(); };
    gb.onpointerup = release; gb.onpointercancel = () => { hold = false; }; gb.oncontextmenu = e => e.preventDefault(); $('#nos').onpointerdown = e => { e.preventDefault(); nos(); };
    keys = (e, down) => { const k = e.key.toLowerCase(); if (k === ' ') { if (!e.repeat) (down ? press : release)(); } else if (k === 'n') { if (down && !e.repeat) nos(); } else return; e.preventDefault(); };
    run(dt => {
      d.dt = dt; d.now += dt; t += dt;
      const L = t >= green ? 4 : t > green - 0.5 ? 3 : t > green - 1 ? 2 : t > green - 1.5 ? 1 : 0;
      if (L > d.lights) { beep(L === 4 ? 880 : 440, 0.15); if (L === 1 && !hold) say('Hold the button now'); if (L === 4) say(hold ? 'Let go!' : 'Hold, then let go!'); } d.lights = L;
      if (!d.me.launched) { d.revs = S.clamp(d.revs + (hold ? 0.28 : -0.7) * dt, 0.2, 1.08); }
      // Small steps keep results the same on every screen speed.
      for (let left = dt; left > 0; left -= 1 / 120) {
        const q = Math.min(left, 1 / 120), og = t >= green ? S.driveBot(d.op, plan, t - green) : false;
        S.stepDrag(d.me, q); S.stepDrag(d.op, q, og);
        if (d.me.done && !d.meT) d.meT = t - green; if (d.op.done && !d.opT) d.opT = t - green;
      }
      if (!end && d.meT && (d.opT || practice)) { end = t; d.cheer = true; Snd.fx(practice || d.meT < d.opT ? 'win' : 'lose'); say(practice ? `Practice run: ${d.meT.toFixed(2)}s` : d.meT < d.opT ? `You win by ${(d.opT - d.meT).toFixed(2)}s` : `${opN} wins by ${(d.meT - d.opT).toFixed(2)}s`); }
      const inBand = d.me.launched && !d.me.done && d.me.gear < 5 && d.me.shiftT <= 0 && d.me.rpm >= S.DRAG.shiftLo, B = $('#go');
      B.classList.toggle('now', inBand || (!d.me.launched && (hold ? L === 4 : L > 0))); $('#nos').classList.toggle('now', d.me.launched && !d.me.done && !!d.me.nitro && d.me.gear >= 2);
      B.textContent = d.me.launched ? (d.me.gear >= 5 ? 'Top gear' : inBand ? 'Shift now' : 'Wait') : hold ? (L === 4 ? 'Let go!' : 'Keep holding') : L ? 'Hold!' : 'Wait for amber';
      const r = d.me.launched ? Math.min(1.08, d.me.rpm) : d.revs;
      cells.forEach((c, i) => c.classList.toggle('on', (i + .3) / 30 < r)); $('#gear').textContent = d.me.launched ? d.me.gear + 1 : 'N'; $('#spd').textContent = Math.round(d.me.v * 3.6);
      for (const [k, q] of [['me', d.me], ['op', d.op]]) $('#p-' + k).style.left = `calc(${Math.min(1, q.x / S.DRAG.length) * 100}% - 5px)`;
      hum(50 + r * 190, end ? 0 : 0.05); Art.strip(host, d);
      const spinning = d.me.launched ? d.me.q < 1 && d.me.t < 1.2 || d.me.nitroT > 0 && !d.me.nitroGood : hold && d.revs > band[1];
      Snd.mix({ tyre: !end && spinning ? .1 : 0, wind: end ? 0 : Math.min(.22, d.me.v / 320), crowd: end ? .09 : .025 });
      if (end && t > end + 2.2) {
        cancelAnimationFrame(loop);
        G.runNote = note();
        if (!practice) { after(d.meT, d.opT); return; }
        G.practice.push(d.meT); G.best = Math.min(...G.practice); G.odds = S.oddsAgainstJuno(G.practice.reduce((a, b) => a + b) / G.practice.length, OP.power, OP.skill); midnight();
      }
    });
  }
  /* ---------- Through traffic ---------- */
  const PACE_ = { marcus: 69.6, rico: 70.4, jade: 71.2 };
  function traffic(practice) {
    show('drag', `<section class="stage road"><div class="view" id="host"><div class="progress"><b class="fk" style="left:${Run.FORK / Run.LEN * 100}%"></b><i id="p-op"></i><i id="p-me"></i></div><div class="shout" aria-live="polite"><p id="msg"></p></div><div class="splitc" id="splitc" hidden><div><b>Left lanes: docks</b><span>Shorter and narrow. Police often miss the turn.</span></div><div><b>Right lanes: bridge</b><span>Wide, easy to pass. Police can block it.</span></div></div><div class="bustm" id="bustm" hidden><b>Boxed in. Get moving!</b><i><u></u></i></div><div class="quip" id="quip" hidden></div><div class="chase" id="chase"></div><button class="viewb" id="vw">From above</button></div>
<div class="dash"><div class="pads four"><button id="lf" aria-label="Left lane">◀</button><button id="br">Brake</button><button id="nos"><i id="nfill"></i><span>Nitro</span></button><button id="rt" aria-label="Right lane">▶</button></div><p class="note">Arrow keys change lane, down brakes, Space is nitro. Close passes and the wrong side of the road fill it.</p></div></section>`);
    const host = $('#host'), seed = (G.seed + G.practice.length * 991 + (practice ? 5 : 1) + Math.floor(Math.random() * 1e6)) | 0, T = Run.create({ seed, parts: { ...G.partsBy[G.driver] }, opp: OPP[G.opp] ? G.opp : 'marcus', heat: G.heat, practice }), opN = Story.first(G.opp), view = { above: !!store.get('mg-above'), first: 1 }, me = T.me; let clock = 0, went = 0, slow = 0, end = 0, quiet = 0, used = 0, asked = 0;
    const say = (m, c = '', s = 1.5) => { const n = $('#msg'); n.textContent = m; n.className = c + (/^(Close!|Crash!|Head on!)$/.test(m) ? ' pow' : ''); n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; quiet = s; };
    // The rival talks through the window. One line at a time, and never while something needs reading.
    const QU = QUIP[G.opp] || QUIP.marcus, said = {}; let qT = 0, qC = 5, ahead = null;
    const quip = k => { if (qC > 0 || !went || end || !T.op || T.op.busted || Math.abs(T.op.x - me.x) > 70) return; const L = QU[k], i = said[k] || 0; if (i >= L.length) return; said[k] = i + 1; $('#quip').textContent = L[i]; qT = 2.6; qC = 9; };
    const turn_ = d => { if (went && !end && Run.steer(T, me, d)) Snd.fx('shift'); }, nos = () => { if (!went || end) return; if (Run.boost(T, me)) { used++; view.jolt = .5; Snd.fx('nitro'); } }, brake = on => { me.brake = !!on && went && !end; };
    const hold = (id, a, b) => { const q = $(id); q.onpointerdown = e => { e.preventDefault(); a(); }; if (b) q.onpointerup = q.onpointercancel = q.onpointerleave = b; q.oncontextmenu = e => e.preventDefault(); };
    hold('#lf', () => turn_(-1)); hold('#rt', () => turn_(1)); hold('#nos', nos); hold('#br', () => brake(true), () => brake(false));
    const vb = () => { $('#vw').textContent = view.above ? 'From behind' : 'From above'; }; vb(); $('#vw').onclick = e => { e.stopPropagation(); view.above = !view.above; store.set('mg-above', view.above ? 1 : ''); vb(); $('#vw').blur(); };
    host.onpointerdown = e => { if (e.target.closest('button')) return; const b = host.getBoundingClientRect(); turn_(e.clientX - b.left < b.width / 2 ? -1 : 1); };
    keys = (e, down) => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') { if (down && !e.repeat) turn_(-1); } else if (k === 'arrowright' || k === 'd') { if (down && !e.repeat) turn_(1); } else if (k === 'arrowdown' || k === 's') brake(down); else if (k === ' ' || k === 'arrowup' || k === 'w') { if (down && !e.repeat) nos(); } else return; e.preventDefault(); };
    // One thing to fix next time, with what it cost.
    function note() {
      const h = (me.hitLost || 0), b = me.brakeT; if (T.busted) return `They boxed you in after ${me.hits ? `${me.hits} ${me.hits === 1 ? 'crash' : 'crashes'}` : 'you slowed down'}. Police only hold a slow car. Keep a third of your nitro back, and use it to get going again.`;
      return h > 2.4 && h >= b ? `${me.hits} ${me.hits === 1 ? 'crash' : 'crashes'} cost you ${h.toFixed(1)}s. Look two cars ahead and pick the lane after this one.` : b > 2 ? `Braking cost you ${b.toFixed(1)}s. Change lane earlier and you won't need it.` : used < 3 ? `You used nitro ${used === 1 ? 'once' : used ? `${used} times` : 'zero times'}. Every close pass fills it, so spend it as soon as the road is open.` : me.near < 5 ? `Only ${me.near} close ${me.near === 1 ? 'pass' : 'passes'}. Leave it later, and your nitro fills faster.` : `${me.near} close passes and ${used} shots of nitro. Nothing to fix.`;
    }
    function hear(e) {
      if (e.k === 'near' && e.me && e.n === 3) quip('near'); if (e.k === 'cop') quip('cop'); if (e.k === 'hit' && e.me) quip('hit'); if (e.k === 'near' && e.me) { say(e.n > 2 ? `Close! ${e.n} in a row` : 'Close!', 'good', .7); Snd.fx('close'); } if (e.k === 'nitro' && !e.me && Math.abs(T.op.x - me.x) < 40) Snd.fx('whoosh');
      if (e.k === 'hit') { Art.spark(e.x, e.z, 1); if (e.me) { view.jolt = 1.4; slow = calm ? 0 : .3; Snd.fx('crash'); say(e.block ? 'Into the roadblock' : e.head ? 'Head on!' : 'Crash!', 'bad', 1); } } if (e.k === 'scrape') { Art.spark(e.x, e.z); if (e.me) { view.jolt = .6; Snd.fx('touch'); } } if (e.k === 'bump') { Art.spark(e.x, e.z); view.jolt = .5; Snd.fx('touch'); }
      if (e.k === 'eye') say(`${opN} is about to lean on you. Brake or move!`, 'bad', 1.2); if (e.k === 'shoved' && e.me) { Art.spark(e.x, e.z, 1); view.jolt = 1; Snd.fx('touch'); say(`${opN} pushed you across`, 'bad', 1); }
      if (e.k === 'cop') { say(e.n > 1 ? `${e.n} police cars` : 'Police behind you', 'bad', 1.6); Snd.fx('siren'); } if (e.k === 'copdown') { Art.spark(e.x, e.z, 1); Snd.fx('crash'); say('Police car out!', 'good', 1.3); } if (e.k === 'lost') say('You lost one of them', 'good', 1.3); if (e.k === 'missed') say('Police missed the turn', 'good', 1.6); if (e.k === 'ram' && e.me) { view.jolt = 1; Art.spark(e.x, e.z); Snd.fx('touch'); say(e.front ? 'They are braking in front of you' : 'Rammed! Change lane', 'bad', .9); }
      if (e.k === 'opbust') say(`Police got ${opN}!`, 'good', 2.2); if (e.k === 'oproad' && !T.forked) say(`${opN} takes the ${e.to}`, '', 1.4);
      if (e.k === 'road') { $('#splitc').hidden = true; Snd.fx('whoosh'); say(e.to === 'docks' ? 'Docks. Tight in here' : T.block ? `Roadblock ahead. Gap on the ${T.block.gap === 0 ? 'left' : T.block.gap === 3 ? 'right' : T.block.gap === 1 ? 'middle left' : 'middle right'}` : 'Bridge. Room to pass', T.block ? 'bad' : '', T.block ? 3.4 : 1.6); } if (e.k === 'merge') say('Back on Harbour Road', '', 1.2);
      if (e.k === 'busted') { Snd.fx('lose'); say('Busted', 'bad', 9); } if (e.k === 'done') { const th = Run.theirs(T), w = practice || me.done < th; Snd.fx(w ? 'win' : 'lose'); say(practice ? `Practice run: ${me.done.toFixed(2)}s` : w ? T.op.busted ? `You win. ${opN} got caught` : `You win by ${(th - me.done).toFixed(2)}s` : `${opN} wins by ${(me.done - th).toFixed(2)}s`, w ? 'good' : 'bad', 9); }
    }
    if (window.__mg) Object.assign(window.__mg, { T, view }); say('3', '', 9); let beat = 3;
    run(dt => {
      clock += dt; if (!went) { const n = 3 - Math.floor(clock / .7); if (n < beat && n > 0) { beat = n; say(`${n}`, '', 9); Snd.tone(440, .12); } if (n <= 0) { went = 1; say('Go!', 'good', .8); Snd.tone(880, .3); } }
      if (went && !T.over) { slow = Math.max(0, slow - dt); for (let left = dt * (slow > 0 ? .4 : 1); left > 0; left -= 1 / 90) Run.step(T, Math.min(left, 1 / 90)); }
      for (const e of T.ev.splice(0)) hear(e); if (T.over && !end) { end = clock; brake(false); } if (end && !T.busted) me.x += me.v * dt * .8;
      if ((quiet -= dt) < 0) { $('#msg').textContent = ''; $('#msg').className = ''; } view.dt = dt; Art.road(host, T, view);
      const near = Run.FORK - me.x; if (!T.forked && near < 300 && !asked) { asked = 1; $('#splitc').hidden = false; } if (asked && !T.forked) { const kids = $('#splitc').children; kids[0].classList.toggle('pick', me.lane <= 1); kids[1].classList.toggle('pick', me.lane > 1); }
      { qT -= dt; qC -= dt; const o_ = T.op, q = $('#quip'); if (o_ && went) { const a = o_.x > me.x; if (ahead !== null && a !== ahead) quip(a ? 'by' : 'passed'); ahead = a; } const at = qT > 0 && o_ && view.at && view.at(o_.x, 2.6, o_.z); q.hidden = !at || at[2] < 1 || end > 0; if (!q.hidden) { q.style.left = `${Math.max(14, Math.min(86, at[0] * 100))}%`; q.style.top = `${Math.max(20, Math.min(70, at[1] * 100))}%`; } }
      $('#nfill').style.width = `${Math.min(100, me.n * 100)}%`; $('#nos').classList.toggle('now', me.n >= Run.NEED && me.nT <= 0); $('#bustm').hidden = T.bust < .04 || T.over; $('#bustm u').style.width = `${T.bust * 100}%`;
      // Police you can't see yet: a light at the bottom of the screen, in their lane.
      const behind = T.cops.filter(c => !c.wreck && c.x < me.x - 8), ch = $('#chase'); while (ch.children.length < behind.length) ch.append(document.createElement('i')); while (ch.children.length > behind.length) ch.lastChild.remove(); behind.forEach((c, i) => { const q = ch.children[i]; q.style.left = `${view.px(c.z) * 100}%`; q.textContent = `${Math.round(me.x - c.x)} m`; });
      for (const [k, x] of [['me', me.x], ['op', T.op ? T.op.x : -99]]) { const q = $('#p-' + k); if (x < 0) q.hidden = true; else q.style.left = `calc(${Math.min(1, x / Run.LEN) * 100}% - 5px)`; }
      hum(60 + me.v * 3.6 + (me.nT > 0 ? 50 : 0), end ? 0 : .05); Snd.mix({ tyre: !end && (me.brake || Math.abs(me.yaw) > .15) ? .06 : 0, wind: end ? 0 : Math.min(.2, me.v / 300), crowd: 0 });
      if (T.cops.some(c => !c.wreck) && !end) { if ((T.wail = (T.wail || 0) - dt) < 0) { T.wail = 2.8; Snd.fx('siren'); } }
      if (end && clock > end + 2.4) {
        cancelAnimationFrame(loop); G.runNote = note();
        if (T.crash) replay(T.crash, wrap_); else wrap_();
      }
    });
    function replay(C, then) {
      const side = C.lane - C.from; keys = null; view.above = true; view.lane = C.lane; view.first = 1; $('.dash').innerHTML = `<div class="rep_"><p>${C.lane < 0 ? '<b>No lane was open.</b> Braking earlier was the way out of this one.' : `<b>${side === 0 ? 'Your own lane' : side < 0 ? 'The lane on your left' : 'The lane on your right'} was open.</b> You had about a second to see it. Look at the car after the next one, then pick.`}</p><button class="go" id="rgo">Carry on</button></div>`; $('#msg').textContent = ''; $('#msg').className = ''; $('#vw').hidden = $('#bustm').hidden = true; $('#chase').innerHTML = ''; $('.stage').classList.add('replay'); $('.shout').insertAdjacentHTML('beforeend', '<p class="rl_">Your crash, again</p>'); hum(0, 0); Snd.mix({ tyre: 0, wind: 0, crowd: 0 });
      let t = 0; const n = C.frames.length; run(dt => { t += dt * (calm ? 0 : 9); const F_ = C.frames[Math.min(n - 1, calm ? Math.floor(n * .35) : Math.floor(t % (n + 9)))]; view.dt = dt; Art.road(host, { ...T, ...F_, forked: F_.zone !== 'coast' ? 1 : T.forked && F_.me.x > Run.FORK ? 1 : 0, bust: 0 }, view); });
      $('#rgo').onclick = () => { cancelAnimationFrame(loop); view.lane = -1; then(); }; $('#rgo').focus({ preventScroll: true });
    }
    function wrap_() {
        if (!practice) { after(T.busted ? Run.theirs(T) + 60 : me.done, T.op.busted ? me.done + 60 : Run.theirs(T), { road: 1, busted: T.busted, caught: T.op.busted, cops: T.shook + T.downs }); return; }
        G.practice.push(me.done); G.best = Math.min(...G.practice); G.odds = Math.max(.05, Math.min(.92, 1 / (1 + Math.exp((G.practice.reduce((a, b) => a + b) / G.practice.length - (PACE_[G.opp] || 70)) / 3)))); midnight();
    }
  }
  function after(mine, theirs, x_ = {}) {
    const won = mine < theirs, by = Math.abs(mine - theirs), o = OPP[G.opp], who = G.opp, me = sid(G.driver), k = Story.pk(me, who); G.won = won;
    let what = '';
    if (G.bet === 'pink') { if (won) { G.cash += 20; G.st.flags['owes_' + who] = 1; what = `$20k, and ${Story.first(who)} owes you a favour.`; } else { G.stake += 3; G.st.drv[me].loyalty = Math.max(0, G.st.drv[me].loyalty - 15); what = `Crane takes 3%. ${Story.first(me)} is not impressed.`; } }
    else { const b = S.BETS[G.bet], x = won ? b.win : b.lose; G.cash += x.cash || 0; G.pace += x.pace || 0; G.stake += x.stake || 0; G.trustD[G.driver] = Math.min(100, G.trustD[G.driver] + (x.trust || 0));
      what = { cash: won ? 'You take $30k.' : 'You hand over $30k.', part: won ? "Their gearbox goes in your race car tonight." : 'Your gearbox leaves in the back of a van.', car: won ? 'You win the engine out of their car.' : 'Your race car takes the hit. You race on the spare.' }[G.bet]; }
    if (x_.busted) { G.cash -= 10; G.heat = Math.min(100, G.heat + 15); what += ' The police fine is $10k, and heat goes up 15.'; }
    const how = x_.busted ? `The police stopped ${Story.first(me)}. ${Story.first(who)} drove past.` : x_.caught ? `The police stopped ${Story.first(who)}. ${Story.first(me)} drove past.` : `${won ? `${Story.first(me)} beat ${Story.first(who)}` : `${Story.first(who)} beat ${Story.first(me)}`} by ${by.toFixed(2)}s.`;
    G.st.riv[k] = Math.max(0, Math.min(5, (G.st.riv[k] || 0) + (won ? -1 : 1))); Gossip.beat(G, me, who, `Harbour Road, 2 AM. ${how}`); G.st.drv[me].mood = Math.max(0, Math.min(100, G.st.drv[me].mood + (won ? 6 : -5)));
    const film = G.heat >= 50 ? [['dot', "Somebody filmed our car out there. The sponsor's seen it. Heat's too high for the bonus now."]] : [];
    show('after', place(x_.busted ? 'Busted' : won ? 'You won' : 'You lost', x_.busted || x_.caught ? how : `${mine.toFixed(2)}s to ${Story.first(who)}'s ${theirs.toFixed(2)}s`)); pierLoop(won);
    play([[who, x_.busted ? 'I waved. You were busy.' : x_.caught ? 'Do not say one word about the back of that police car.' : by < .15 ? (won ? "That close? I want to see the tape." : 'Closest anyone has run me this year. Still counts as losing.') : won ? o.win : o.lose], ...film, ['dot', `${G.runNote || ''} ${what} Rivalry with ${Story.first(who)} is ${G.st.riv[k]} now.`], Gossip.pier(G, who, won), ['dot', 'Write that down. Rumours tab. Then decide what sort of team we are.']], () => {
      G.bet = null; G.pink = false; G.practice = []; G.odds = null; G.best = 0; bar(); save(); hub();
    });
  }
  // What each part of the lap does, in the player's words.
  const ROAD = { speed: ['Room to pass', 'Straights. Easy on tyres, and the best place to pass.'], tight: ['Hard to pass', 'Hairpins. Slow and narrow, so passes are risky.'], sweep: ['Needs grip', 'Fast bends. Grip matters, and tyres work harder.'], cobble: ['Eats tyres', 'Cobbles. Tyres wear 60% faster here.'], canal: ['Floods in rain', 'Low ground. In rain, dry tyres lose twice as much here.'] };
  const fits = (c, q) => { const v = S.suits(c, q); return v > .2 ? 1 : v < -.2 ? -1 : 0; };
  /* ---------- Practice: read the track, read the driver, choose a setup ---------- */
  const TEAM = S.TEAM, SIMOF = S.SIM, FN = { REI: 'Tasha', BRO: 'Leon' }, CODEOF = { juno: 'REI', teo: 'BRO' };
  const DIAL = {
    wing: ['Wing', { low: ['Low', 'Quick on straights, slides in bends'], mid: ['Medium', 'A bit of both'], high: ['High', 'Sticks in bends, slow on straights'] }],
    ride: ['Suspension', { soft: ['Soft', 'Rides bumps, kind to tyres, lazy in fast bends'], mid: ['Medium', 'A bit of both'], stiff: ['Stiff', 'Sharp in fast bends, hates bumps, eats tyres'] }],
    ducts: ['Cooling', { open: ['Open', 'Runs cool, costs speed'], mid: ['Medium', 'A bit of both'], closed: ['Closed', 'A little faster, runs hot'] }]
  };
  const LIKE = { juno: '"Give me a nervous car. If it\'s calm, I\'m bored, and if I\'m bored I\'m slow."', teo: '"Planted car. No surprises."' };
  const MOAN = {
    juno: { speed: "I'm a sitting duck on the straights.", sweep: 'Fast bends, it just washes wide.', cobble: 'The cobbles are rattling my teeth out.', tight: "Hairpins. It won't turn in.", canal: 'Down by the water it slides everywhere.', none: 'Nothing to moan about. Write that down, Marlowe.', like: "Now that's my car.", hate: "Whose car is this? It isn't mine.", hot: 'Gauge climbs every time I lean on it.' },
    teo: { speed: 'Slow on the straights.', sweep: 'Slides in fast bends.', cobble: 'Cobbles shake it badly.', tight: "Won't turn in hairpins.", canal: 'Loose by the water.', none: 'Balanced. Leave it.', like: 'Feels planted. Good.', hate: 'Not my kind of car.', hot: 'Runs hot when pushed.' }
  };
  const standing = code => { const t = Object.entries(G.pts).sort((a, b) => b[1] - a[1]), i = t.findIndex(x => x[0] === code); return G.pts[code] ? `P${i + 1}, ${G.pts[code]} pts` : 'No points yet'; };
  const rate5 = v => '●'.repeat(v) + '○'.repeat(5 - v);
  const dots = v => rate5(Math.max(1, Math.min(5, Math.round(v * 5))));
  // What a scout would tell you, one line each.
  const SCOUT = { LYL: 'Lunges late and makes it stick. Leaves gaps when he defends.', VAN: 'Fast and showy, but he errs a couple of times a race. Put him under pressure.', KIM: "Almost never errs, and shuts the door early. Don't wait for a mistake.", VOS: 'No big weakness. Trust the numbers.', HAL: 'Attacks everything and brakes badly. Let them overshoot, then cut back.', DUM: 'Careful. Rarely attacks, rarely gives much away.', PRY: 'Rookie. Runs wide when someone fills the mirrors.' };
  function driverFacts(d) {
    const s = G.st.drv[sid(d)], D = S.DRIVERS[d];
    return [['Standings', standing(D.code)], ['Pace', dots(D.pace)], ['Tyre care', dots(1.75 - D.wear)], ...(k => [['Overtaking', dots(k.craft)], ['Braking', dots(k.brake)], ['Awareness', dots(k.aware)], ['Aggression', dots(k.aggro)], ['Focus', dots(k.focus)], ['In the rain', dots(.5 + (People.WET[sid(d)] || 0) * .5)]])(S.skillOf(D.code, s)),
      ['Mood', `${s.mood}, ${s.mood > 65 ? 'quicker' : s.mood < 50 ? 'slower' : 'normal pace'}`], ['Loyalty', `${s.loyalty}, ${s.loyalty > 65 ? 'listens more' : s.loyalty < 50 ? 'listens less' : 'normal'}`]];
  }
  const carSpec = d => { const s = G.st.drv[sid(d)]; return { trust: G.trustD[d], pace: G.pace, setup: G.setup[d], parts: G.partsBy[d], stats: { loyalty: s.loyalty, mood: s.mood, recklessness: s.recklessness, ambition: s.ambition, deep: s.deep || 0 } }; };
  /* The rival. Marcus Lyle studies your last races and prepares for your habit. Each read leaves him open somewhere else. */
  const READ = {
    attack: { say: "You attack. So I'll already be on the inside when you come.", plan: 'He covers the door when you attack him.', beat: 'Make him wait. Attack late, from a tow, with a boost ready.' },
    block: { say: "You block. Every time. So I'll use the space you leave when you do.", plan: 'He expects you to defend, so he leaves his own door open.', beat: 'Go at him. He is weaker when you attack.' },
    patient: { say: "You wait. Good manners. I'll be coming through early, then.", plan: 'He attacks you harder, because he thinks you will sit and wait.', beat: 'Block him the first time he comes, then see if he changes his mind.' }
  };
  const readOf = () => { const h = G.st.hab; if (People.crewFx(G).leak && h && h.a + h.b + h.w >= 1) { const n = h.a + h.b + h.w, id = h.a >= h.b && h.a >= h.w ? 'attack' : h.b >= h.w ? 'block' : 'patient'; return { id, n: Math.round(n), pct: 100, leak: 1 }; } if (!h || h.a + h.b + h.w < 3) return { id: '', n: 0 }; const n = h.a + h.b + h.w, id = h.a / n >= .42 ? 'attack' : h.b / n >= .34 ? 'block' : 'patient', k = { attack: h.a, block: h.b, patient: h.w }[id]; return { id, n: Math.round(n), pct: Math.round(100 * k / n) }; };
  const duelCard = () => { const q = readOf(), v = G.st.duel || [0, 0]; return `<div class="rivalc"><h3>Marcus Lyle<b>You ${v[0]}, Marcus ${v[1]}</b></h3>${q.id ? `<blockquote>${READ[q.id].say}</blockquote><p><b>His read:</b> ${{ attack: 'you attacked', block: 'you blocked', patient: 'you waited' }[q.id]} in ${q.leak ? 'the plans he has seen. Someone is telling him.' : `${q.pct}% of your recent calls.`} ${READ[q.id].plan}</p><p><b>So:</b> ${READ[q.id].beat}</p>` : '<p>He drives for Crane. He has nothing on you yet. After this race he will.</p>'}</div>`; };
  // How long each race is. Most run 15 to 20 laps, a few are sprints. The first race of a save is a short one.
  const LAPS_ = { harbor: 15, park: 16, canal: 12, airstrip: 18, quarter: 15, uptown: 17, causeway: 16, stadium: 20 }, lapsOf = id => LAPS_[id] || [15, 16, 12, 17, 18, 15, 20, 16, 12, 18][[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 10], lapsNow = () => step_() ? lapsOf(trackOf()) : 10;
  const makeRace = () => { S.setLaps(lapsNow()); return makeRace_(); };
  const makeRace_ = () => S.createRace({ seed: G.seed, lead: G.driver, cars: { REI: carSpec('juno'), BRO: carSpec('teo') }, forecast: G.forecast, riv: { ...Story.rivMap(G, T_().seat.REI), ...Story.rivMap(G, T_().seat.BRO), ...Gossip.between(G) }, deal: G.debt > 0 && !facing(), read: readOf().id, heat: G.heat, crew: People.crewFx(G), ...Rivals.forRace(G), duel: facing() ? null : (d => { const a = People.seatOf(G, d.me), b = Rivals.codeOf(G, d.him); return a && b ? [a, b] : null; })(Rivals.duel(G)) });
  const ROADN = { speed: 'Straights', tight: 'Hairpins', sweep: 'Fast bends', cobble: 'Cobbles', canal: 'Low ground' };
  function brief() {
    show('brief', place(trackName(trackOf()), facing() ? `The race for the team: ${low(facing())}` : `Practice day, race ${G.st.week + 1} of ${RACES()}`));
    const host = $('#host'), r = makeRace(); Art.resetCam(); if (calm) loop = requestAnimationFrame(() => Art.circuit(host, r, { dt: 1, close: true })); else run(dt => Art.circuit(host, r, { dt, close: true }));
    play(gone() ? [['jade', "The numbers are on the wall. His journal is under them. I read the first page every time. You should too."]] : G.st.week || G.st.season > 1 ? [['dot', "Same job as always. Read the track, read the driver, then touch the car."], ['dot', 'And check my numbers. My eyes are not what they were. Eat first.']] : [
      ['rook', "Morning. Lovely spot, your garage. I've had it measured.", [
        ["It's not for sale.", [['rook', "Everything's for sale by lap eight."]]],
        ['Measure the podium instead.', [['rook', 'I have one at home. Several, actually.']]]]],
      ['dot', "Ignore him. We run two cars and one pit crew. Bring both in together and the second one waits."],
      ...(step_() ? [['dot', "Four practice runs, shared. Drivers feel things. Clocks count things. Use both before you pick a setup."]] : []),
      ['dot', "In the race I'll tell you what I see. My eyes are not what they were, so check my number against the board."]
    ], practice);
  }
  // How many times a race may stop you. Rain, safety cars and dirty tricks always do.
  const BUDGET = { few: { pops: 0, calls: 0, gap: 1.2 }, some: { pops: 4, calls: 4, gap: .9 }, never: { pops: 0, calls: 0, gap: 9 } }, BIG_ = { tyre: 1, heat: 1, threat: 1, tilt: 1, brake: 1 };
  /* Race plans: if this happens with that person, do this. Each one is a bet on your notes. */
  function planner() {
    const P = Rivals.plans(G), t = Rivals.trips(G), sel = (i, k, v, list) => `<select data-pi="${i}" data-pk="${k}" aria-label="${{ who: 'Driver', when: 'Situation', on: 'Rival', do: 'Plan' }[k]}">${list.map(([a, b]) => `<option value="${a}"${a === v ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
    const row = (p, i) => { const f = Rivals.file(G, p.on), up = p.when === 'up', set = up ? Rivals.DO : Rivals.GUARD, q = up ? f.crack : f.style, want = (up ? S.PLANS : S.GUARDS)[p.do], map = up ? Rivals.CRACK : Rivals.STYLE, no = q.no.includes(want), fit = q.n && q.g === want ? 1 : no ? -2 : q.n ? -1 : 0;
      return `<article class="plan f${fit}"><div class="pls"><span>If</span>${sel(i, 'who', p.who, [['', 'either driver'], ['REI', FN.REI], ['BRO', FN.BRO]])}${sel(i, 'when', p.when, [['up', 'catches'], ['back', 'is chased by']])}${sel(i, 'on', p.on, Rivals.grid(G).map(([, id]) => [id, Rivals.first(id)]))}<span>then</span>${sel(i, 'do', p.do, Object.entries(set).map(([k, x]) => [k, x[0].toLowerCase()]))}<button data-pd="${i}" aria-label="Remove this plan">Remove</button></div><p>${set[p.do][1]} <b>Works on someone who:</b> ${map[want][0].toLowerCase()}${map[want].slice(1)}. ${set[p.do][2] || 'Wrong: they get by more easily.'}</p><p class="fit">${fit === 1 ? `Fits your notes. ${Rivals.SURE[q.n]}.` : fit === -2 ? 'You already tried this. It does not work on them.' : fit === -1 ? `Your notes say something else: ${map[q.g][0].toLowerCase()}${map[q.g].slice(1)}.` : 'You are guessing. Nothing in your notes about this.'}</p></article>`; };
    return `<section class="planner"><div class="ph"><h3>Who are you racing?</h3><p>${t[1] < 2 ? `Up to ${2 - t[1]} more ${t[1] === 1 ? 'report' : 'reports'} this week, ${money(Rivals.FEE)} each. You have ${money(G.cash)}.` : 'No more reports this week.'} One report can be wrong. Two that agree rarely are.</p></div>
<div class="files">${Rivals.grid(G).map(([c, id]) => fileCard(id, c, `<div class="row"><button data-spy="${id}"${t[1] >= 2 || G.cash < Rivals.FEE || (Rivals.file(G, id).crack.n >= 3 && Rivals.file(G, id).style.n >= 3) ? ' disabled' : ''}>Buy a report</button><button data-padd="${id}"${P.length >= Rivals.MAX ? ' disabled' : ''}>Plan for ${Rivals.first(id)}</button></div>`)).join('')}</div>
<div class="ph"><h3>Your race plans, ${P.length} of ${Rivals.MAX}</h3><p>Your drivers carry these out by themselves when the moment comes, at any point in the race. If one works, it can work once more later, at about half the odds. If it fails, it is finished. Chase plans cover the first four attacks.</p></div>${P.length ? `<div class="plans">${P.map(row).join('')}</div>` : '<p class="note">No plans yet. Pick a rival above.</p>'}</section>`;
  }
  /* The plan for this race: what people say, then two moves, one special and one part. */
  let lp = { REI: '', BRO: '' }, planOpen = false;
  function racePlan() {
    const P = Loadout.week(G), LO = Loadout, seat = T_().seat, bill = LO.bill(G), sec = k => { const v = S.kitLap(k); return Math.abs(v) < .005 ? 'no change on this track' : `${Math.abs(v).toFixed(2)}s a lap ${v > 0 ? 'quicker' : 'slower'} here`; };
    const talk_ = P.talk.map(x => `<article class="say" style="--c:${Art.COLORS[Rivals.codeOf(G, x.id)][0]}">${Art.face(x.id, Rivals.nm(x.id))}<div><p>${LO.SAYS[x.say].replace('{n}', Rivals.first(x.id))}</p><small>${LO.VOICE[x.v]}. <b>${LO.record(G, x.v)}</b></small></div></article>`).join('');
    const cmb = (mv, K, look) => { const x = LO.comboOf(mv[0], mv[1]), n = k => LO.MV[k].n; if (x) return `<p class="cmb"><b>Combo: ${LO.COMBO[x][0]}.</b> ${x.split('+').map(n).join(', then ')}. ${LO.COMBO[x][1]}</p>`; const p = LO.goes(look).filter(k => K.includes(k)); return `<p class="lk">${p.length ? `${n(look)} makes a combo with ${p.map(n).join(' or ')}.` : LO.goes(look).length ? `${n(look)} makes a combo with ${LO.goes(look).map(n).join(' or ')}. Train for it.` : `${n(look)} works alone.`}</p>`; };
    const car = code => {
      const id = seat[code], L = LO.mine(G, id), K = LO.known(G, id), sp = LO.specials(G, id), part = P.kit[code], look = lp[code] || L.mv[0], cur = LO.spec(G, id).sig, M = LO.MV;
      return `<article class="lo" style="--c:${Art.COLORS[code][0]}"><header>${Art.face(id, People.D[id].n)}<div><h4>${People.first(id)}</h4><small>${L.mv.map(k => M[k].n).join(' + ')} + ${cur.name}</small></div></header>
<div class="lor"><h5>Two moves</h5><div class="chips">${K.map(k => `<button data-lm="${k}" data-lc="${code}" aria-pressed="${L.mv.includes(k)}">${M[k].n}</button>`).join('')}</div><p><b>${M[look].n}.</b> ${M[look].txt} <i>${M[look].when}${LO.suits(look) >= 0 ? `, which is ${LO.suits(look)}% of this track` : ''}. ${M[look].cost}.</i></p>${cmb(L.mv, K, look)}</div>
<div class="lor"><h5>One special, once a race</h5><div class="chips">${sp.map(x => `<button data-ls="${x.k}" data-lc="${code}" aria-pressed="${L.sp === x.k}"${x.ok ? '' : ` disabled title="${esc(x.why)}"`}>${x.sig.name}</button>`).join('')}</div><p>${cur.txt} <i>${cur.cost}.</i></p>${sp.filter(x => !x.ok).map(x => `<p class="lk">${x.sig.name}: ${x.why.charAt(0).toLowerCase()}${x.why.slice(1)}.</p>`).join('')}</div>
<div class="lor"><h5>One part, this race only</h5><div class="chips"><button data-lp="" data-lc="${code}" aria-pressed="${!part}">None</button>${Object.entries(LO.PT).map(([k, q]) => `<button data-lp="${k}" data-lc="${code}" aria-pressed="${part === k}"${part !== k && G.cash < bill - (part ? LO.PT[part].c : 0) + q.c ? ' disabled' : ''}>${q.n} <small>${money(q.c)}</small></button>`).join('')}</div><p>${part ? `<b>${LO.PT[part].n}.</b> ${LO.PT[part].txt} <i>${sec(part)}.</i>` : 'Nothing fitted. Nothing to carry, and no protection.'}</p></div></article>`;
    };
    const b = LO.belief(G);
    return `<section class="planr"><div class="ph"><h3>Plan the race</h3><p>Listen first, then pick. You can swap one move at a pit stop. Parts stay on until the flag.</p></div>
<div class="says">${talk_}</div><p class="sub">Everyone here is wrong sometimes. Check who has been right before.</p>
<div class="los">${['REI', 'BRO'].map(car).join('')}</div>
<div class="plant"><div><h5>Start your own rumour</h5><p>${P.told ? `The paddock thinks you have ${LO.PT[P.told].n.toLowerCase()}.` : `Say you fitted something, true or not. A rival it would stop may change plan. ${b > .7 ? 'They have no reason to doubt you yet.' : b > .4 ? 'They have caught you lying once, so fewer will believe it.' : 'You have lied too often. Few will believe it.'}`}</p></div><div class="chips">${['bump', 'mirr'].map(k => `<button data-lt="${k}" aria-pressed="${P.told === k}">Say ${LO.PT[k].n.toLowerCase()}</button>`).join('')}</div></div>${bill ? `<p class="sub">Parts this race: <b>${money(bill)}</b>, paid after the flag.</p>` : ''}</section>`;
  }
  function wireLoad(box) {
    const again = () => { save(); const y = scrollY; practice(); scrollTo(0, y); }, P = Loadout.week(G), seat = T_().seat;
    // A third move pushes out the older of the two.
    box.querySelectorAll('[data-lm]').forEach(b => { b.onclick = () => { const L = Loadout.mine(G, seat[b.dataset.lc]), k = b.dataset.lm; if (!L.mv.includes(k)) L.mv = [L.mv[1], k]; lp[b.dataset.lc] = k; again(); }; });
    box.querySelectorAll('[data-ls]').forEach(b => { b.onclick = () => { Loadout.mine(G, seat[b.dataset.lc]).sp = b.dataset.ls; again(); }; });
    box.querySelectorAll('[data-lp]').forEach(b => { b.onclick = () => { P.kit[b.dataset.lc] = b.dataset.lp; again(); }; });
    box.querySelectorAll('[data-lt]').forEach(b => { b.onclick = () => { P.told = P.told === b.dataset.lt ? '' : b.dataset.lt; again(); }; });
    const d = box.querySelector('#ifthen'); if (d) d.ontoggle = () => { planOpen = d.open; };
  }
  // After the race: was it a good plan, and what gave it away?
  const loadBox = q => q ? `<section class="pres"><h3>Was your plan right?</h3>${q.rows.map(x => `<p class="${x.ok > 0 ? 'ok' : x.ok < 0 ? 'no' : ''}"><b>${x.n}: ${x.ok > 0 ? 'right part' : x.ok < 0 ? 'wrong part' : 'no difference'}</b> ${x.a} ${x.m}</p>`).join('')}${q.talk.map(x => `<p class="${x.right ? 'ok' : 'no'}"><b>${x.right ? 'True' : 'False'}</b> ${Loadout.VOICE[x.v]} said ${Rivals.first(x.id)} would ${Loadout.WHAT[x.say]}.${x.right ? '' : ` The plan was to ${Loadout.WHAT[x.plan]}.`}${x.moved ? ' Your rumour then changed that plan.' : ''} ${x.rec}.</p>`).join('')}${q.told ? `<p><b>Your rumour</b> ${q.told}</p>` : ''}${q.ready.map(x => `<p class="no"><b>They read you</b> ${x}</p>`).join('')}${q.learn.length ? `<p class="ok"><b>Training</b> ${q.learn.join(' ')}</p>` : ''}</section>` : '';
  function wirePlans(box) {
    const again = () => { save(); const y = scrollY, strip = box.querySelector('.files').scrollLeft; practice(); scrollTo(0, y); box.querySelector('.files').scrollLeft = strip; }, P = Rivals.plans(G);
    box.querySelectorAll('[data-spy]').forEach(b => { b.onclick = () => { const m = Rivals.scout(G, b.dataset.spy); if (m) { toast(m, true); bar(); again(); } }; });
    box.querySelectorAll('[data-padd]').forEach(b => { b.onclick = () => { P.push({ who: '', when: 'up', on: b.dataset.padd, do: 'stick' }); G.st.plans = P; again(); const l = box.querySelector('.plan:last-child'); if (l) l.scrollIntoView({ block: 'center' }); }; });
    box.querySelectorAll('[data-pd]').forEach(b => { b.onclick = () => { P.splice(+b.dataset.pd, 1); G.st.plans = P; again(); }; });
    box.querySelectorAll('[data-pk]').forEach(b => { b.onchange = () => { const p = P[+b.dataset.pi]; p[b.dataset.pk] = b.value; if (b.dataset.pk === 'when') p.do = b.value === 'up' ? 'stick' : 'shut'; G.st.plans = P; again(); }; });
  }
  // Race one: one rival, one plan, one setup choice. Pops does the rest, and says so.
  function firstRace(r, box) {
    const d = G.driver, o = d === 'juno' ? 'teo' : 'juno', D = Rivals.duel(G), [crack] = Rivals.TRUE[D.him] || ['nerves'], f = Rivals.file(G, D.him), nm = FN[CODEOF[d]], h = Rivals.first(D.him);
    if (G.popsSet !== CODEOF[o]) { G.popsSet = CODEOF[o]; G.setup[o] = { ...S.rankSetups(o, G.partsBy[o])[0].set }; G.setup[d] = { ...S.rankSetups(d, G.partsBy[d])[0].set, wing: S.STOCK.wing }; f.crack.g = crack; f.crack.n = Math.max(2, f.crack.n); save(); }
    const P = Rivals.plans(G), now = P[0] ? P[0].do : '', right = Object.keys(Rivals.DO).find(k => S.PLANS[k] === crack), others = Object.keys(Rivals.DO).filter(k => k !== right), at = (G.st.maps && G.seed || 0) % 3, picks = others.filter((k, i) => i !== G.seed % others.length).slice(0, 2); picks.splice(at, 0, right);
    box.innerHTML = `<div class="lead"><h2>${trackName(trackOf())}</h2><p>Two choices, then race. Pops has done the rest.</p></div>
<section class="first"><h3>1. What do you do about ${h}?</h3><div class="fr">${Art.face(D.him, Rivals.nm(D.him))}<p>Pops knows this one: <b>${h} ${Rivals.CRACK[crack][0].toLowerCase()}${Rivals.CRACK[crack].slice(1)}.</b> ${h} starts right in front of ${Rivals.first(D.me)}. Your driver does this without being told, when the moment comes.</p></div><div class="opts">${picks.map(k => `<button class="opt" data-fp="${k}" aria-pressed="${now === k}"><strong>${Rivals.DO[k][0]}</strong><span>${Rivals.DO[k][1]}</span></button>`).join('')}</div></section>
<section class="first"><h3>2. How much wing for ${nm}?</h3><p>Low is quick on straights. High grips in corners. This track is ${Object.entries(S.practiceLap(d, S.STOCK, {}).by).sort((a, b) => b[1].share - a[1].share).slice(0, 2).map(([k, v]) => `${Math.round(v.share * 100)}% ${ROADN[k].toLowerCase()}`).join(' and ')}. ${nm} says: <i>${LIKE[d]}</i></p><div class="dial"><div class="segs">${Object.entries(DIAL.wing[1]).map(([v, t]) => { const L = G.laps[d].filter(l => l.set.wing === v), b = L.length ? Math.min(...L.map(l => l.lap)) : 0; return `<button data-d="${d}" data-k="wing" data-v="${v}" aria-pressed="${G.setup[d].wing === v}">${t[0]}${b ? `<br><small>${b.toFixed(2)}s</small>` : ''}</button>`; }).join('')}</div></div><button data-run="${d}"${G.runs ? '' : ' disabled'}>Test this wing, ${G.runs} ${G.runs === 1 ? 'lap' : 'laps'} left</button>${G.laps[d].length ? `<p class="said"><b>${nm}:</b> ${G.laps[d].at(-1).said}</p>` : ''}</section>
<p class="sub">${G.forecast}% chance of rain, likeliest between laps ${r.window[0]} and ${r.window[1]}. Engines take damage above ${S.HOT}°, and tyres fall away past ${S.CLIFF}% worn.</p><div class="row"><button class="go" id="next">Race</button></div>`;
    box.querySelectorAll('[data-fp]').forEach(b => { b.onclick = () => { G.st.plans = [{ who: '', when: 'up', on: D.him, do: b.dataset.fp }]; save(); const y = scrollY; practice(); scrollTo(0, y); }; });
  }
  function practice() {
    if (scene !== 'practice') { show('practice', '<section class="hub"><div class="view hubview" id="host"></div><div class="hubbody" id="prac"></div></section>'); cityLoop(); }
    const r = makeRace(), box = $('#prac'), by = S.practiceLap('juno', S.STOCK, {}).by, roads = Object.entries(by).sort((a, b) => b[1].share - a[1].share);
    if (!step_()) firstRace(r, box); else box.innerHTML = `<div class="lead"><h2>${trackName(trackOf())}</h2><p><b>${lapsNow()}</b> laps. <b>${G.runs}</b> practice ${G.runs === 1 ? 'run' : 'runs'} left between both cars</p></div>
<div class="trk"><svg viewBox="-90 -380 1440 940" aria-label="Map of the circuit"><path d="${Models.outline(trackOf())}"/><circle cx="430" cy="503" r="34"/></svg><div><h3>What this track asks for</h3><div class="roads">${roads.map(([k, v]) => `<div style="--c:${Art.SCOL[k]};flex:${v.share}"><b>${Math.round(v.share * 100)}%</b><span>${ROADN[k]}</span></div>`).join('')}</div><p class="sub">${G.forecast}% chance of rain, likeliest between laps ${r.window[0]} and ${r.window[1]}. A safety car comes in about 6 races out of 10, at any time.</p></div></div>
${racePlan()}
<details class="fold" id="ifthen"${planOpen ? ' open' : ''}><summary>Rival notes, and plans your drivers follow by themselves</summary>${planner()}</details>
<div class="two">${['juno', 'teo'].map(d => `<article class="pcar" style="--c:${Art.COLORS[CODEOF[d]][0]}"><header>${Art.face(d, WHO[d][0])}<div><h3>${WHO[d][0]}</h3><p class="quote">${LIKE[d]}</p></div></header>
<details class="stt"><summary>Skills and mood</summary><dl class="dfacts">${driverFacts(d).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></details>
${Object.entries(DIAL).map(([k, [n, o]]) => `<div class="dial"><h4>${n}</h4><div class="segs">${Object.entries(o).map(([v, t]) => `<button data-d="${d}" data-k="${k}" data-v="${v}" aria-pressed="${G.setup[d][k] === v}">${t[0]}</button>`).join('')}</div><p>${o[G.setup[d][k]][1]}</p></div>`).join('')}
<button data-run="${d}"${G.runs ? '' : ' disabled'}>Run a practice lap</button>
${G.laps[d].length ? `<div class="runs"><table><thead><tr><th></th>${G.laps[d].map((l, i) => `<th>Run ${i + 1}</th>`).join('')}</tr></thead><tbody>${Object.keys(DIAL).map(k => `<tr class="st"><td>${DIAL[k][0]}</td>${G.laps[d].map(l => `<td>${DIAL[k][1][l.set[k]][0]}</td>`).join('')}</tr>`).join('')}<tr class="big"><td>Lap time</td>${G.laps[d].map(l => `<td>${l.lap.toFixed(2)}s</td>`).join('')}</tr>${roads.map(([k]) => `<tr><td>${ROADN[k]}</td>${G.laps[d].map(l => `<td class="${l.by[k] < -.02 ? 'up' : l.by[k] > .02 ? 'dn' : ''}">${l.by[k] > 0 ? '+' : ''}${l.by[k].toFixed(2)}</td>`).join('')}</tr>`).join('')}<tr><td>Tyre wear a lap</td>${G.laps[d].map(l => `<td>${l.wear.toFixed(1)}%</td>`).join('')}</tr><tr><td>Engine when pushing</td>${G.laps[d].map(l => `<td class="${l.push > S.HOT + 6 ? 'dn' : ''}">${Math.round(l.push)}°</td>`).join('')}</tr></tbody></table></div><p class="said"><b>${FN[CODEOF[d]]}:</b> ${G.laps[d].at(-1).said}</p>` : '<p class="sub">No laps yet. Run one to get times and hear what the car feels like.</p>'}</article>`).join('')}</div>
<p class="sub">Road times are seconds against an average rival. Minus is faster. Engine damage starts at ${S.HOT}°. Wing, suspension and cooling are free, and locked once the race starts.</p>
${duelCard()}<div class="dial"><h4>Stop the race</h4><div class="segs">${[['few', 'Rarely'], ['some', 'Often'], ['never', 'Never']].map(([k, n]) => `<button data-stops="${k}" aria-pressed="${(G.st.stops || 'few') === k}">${n}</button>`).join('')}</div><p>Rarely: only rain, safety cars, your duel and dirty tricks stop the race. Pops says the rest while you drive. Often: Pops and your drivers stop it for more.</p></div><div class="row"><button class="go" id="next">Lock setups and race</button></div>`;
    box.querySelectorAll('[data-stops]').forEach(b => { b.onclick = () => { G.st.stops = b.dataset.stops; save(); box.querySelectorAll('[data-stops]').forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
    box.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { G.setup[b.dataset.d] = { ...G.setup[b.dataset.d], [b.dataset.k]: b.dataset.v }; save(); practice(); }; });
    box.querySelectorAll('[data-run]').forEach(b => { b.onclick = () => {
      const d = b.dataset.run, set = { ...G.setup[d] }, p = S.practiceLap(d, set, G.partsBy[d]), o = S.build(d, set, G.partsBy[d]), L = MOAN[d], jit = () => (Math.random() - .5) * .05; if (!G.runs) return; G.runs--;
      const rel = {}; for (const k in p.by) rel[k] = p.by[k].t - p.by[k].share * (S.BASE - .56) + jit();
      const worst = Object.keys(p.by).map(k => [k, o.fit[k] * p.by[k].share]).sort((a, b) => b[1] - a[1])[0], says = [worst[1] > .03 ? L[worst[0]] : L.none];
      if (p.comfort > .1) says.push(L.hate); else if (p.comfort < -.1) says.push(L.like); if (p.push > S.HOT + 6) says.push(L.hot);
      G.laps[d].push({ set, lap: p.lap + jit(), by: rel, wear: p.wear, push: p.push, said: says.join(' ') }); Snd.say(FN[CODEOF[d]], says[0], true); save(); practice();
    }; });
    if (step_()) { wirePlans(box); wireLoad(box); } on('next', race);
  }

  /* ---------- Circuit race ---------- */
  const SAY = {
    juno: { bluff: ['Watch him bite.', 'Showing him my nose.'], slide: ['Sideways. Yes!', 'This corner is mine.'], help: ['Fine. I owe him one. One.', 'Tucking him in. Don\'t get used to it.'], push: ['Finally.', 'Been waiting for that one.', 'Going. Hold on to something.'], hold: ['Fine. Holding.', "Holding. I'm bored, but I'm holding."], save: ['Ugh. Saving.', 'You owe me for this.'], attack: ['Watch this.', "They won't see me coming."], safe: ['Fine. Leaving room.', 'Careful. Great. My favourite.'], normal: ['Normal it is.', 'Okay. Usual risks.'], edge: ['Oh, finally. Right up to the wall.', 'No margin. Love it.'], block: ['Nobody gets by.', 'Door is shut.'], pit: ['Coming in. Be ready.', 'Boxing. Make it quick.'], no: ["No. There's more in this.", 'Not doing that.', "I can't hear you. Bad line."], force: ['Your call. Your name on it.'], hit: ['Contact! That was not my fault. Mostly.'] },
    teo: { bluff: ['A little pretending. Okay.', 'Showing the inside. Not going.'], slide: ['Sideways? Me? Okay...', 'Holding it, holding it...'], help: ['Of course. Tell her to tuck in.', 'My time is hers.'], push: ["Pushing. The tyres won't thank you.", 'Okay, going now.'], hold: ['Copy, holding.', 'Steady it is.'], save: ['Good. Looking after them.', 'Lifting early. They feel better already.'], attack: ['If you insist.', "All right. I'm having a look."], safe: ['Good call. Leaving some room.', 'Keeping it off the walls.'], normal: ['Back to normal.', 'Usual margins. Copy.'], edge: ['Right on the limit. Copy.', "Okay. I'll be precise."], block: ['Covering the inside.', 'Mirrors are full, but fine.'], pit: ['Box, box. Understood.', 'Coming in now.'], no: ["Negative. That's not the move.", "I don't like it. Staying as I am.", 'Not with these walls, no.'], force: ["Understood. I'll do it your way."], hit: ['Contact. Sorry. Car feels okay.'] }
  };
  const OOPS_ = { juno: { lock: 'Locked it. I know, I know.', wide: 'Ran out of road. Still here.', snap: 'Whoa. Got it. Got it.' }, teo: { lock: 'Front locked. Sorry.', wide: 'Wide. Back on.', snap: 'Rear stepped out. Fine.' } };
  const TALK = [['calm', 'Calm down', 'Saves tyres'], ['fire', 'Fire up', 'More pace'], ['praise', 'Well done', 'Builds trust']];
  const FEEL = { lost: 'Stung', hit: 'Shaken', won: 'Buzzing', fire: 'Fired up', calm: 'Calm' };
  // What you say, then what comes back: it helped, it made no odds, or it went down badly.
  const YOU = { calm: { lost: 'One place. Plenty of laps. Breathe.', hit: "You're fine, the car's fine. Settle in.", won: 'Nice. Now bring the pulse down.', '': 'Easy hands. Look after the car.' }, fire: { lost: 'Are you going to let that stand?', hit: 'Shake it off and go and get them!', won: "More of that. Who's next?", '': 'I want to see what you can really do.' }, praise: { lost: 'Good job anyway.', hit: "You're doing great.", won: 'That was brilliant. Really.', '': 'Lovely stuff. Keep it up.' } };
  const BACK = {
    juno: { good: { lost: "No. I'm not. Watch.", hit: "Okay. Okay. I'm good.", won: "Yeah? Yeah, it was, wasn't it." }, bad: { calm: "Don't tell me to calm down.", fire: "I just hit someone. Give me a second!", praise: 'For what? I just lost a place.' }, meh: { calm: "Fine. Easy hands. Very relaxing.", fire: 'Now you\'re talking.', praise: "I've not done anything yet." } },
    teo: { good: { lost: "Breathing. Thank you. I'm back.", hit: "Yes. Okay. Hands have stopped shaking.", won: 'Oh. Thanks. I\'ll take that.' }, bad: { calm: "I am calm.", fire: "Shouting won't make it quicker.", praise: "You don't have to say that." }, meh: { calm: "Always. Looking after it.", fire: "I'll give it a bit more, then.", praise: "It's a normal lap, but thanks." } }
  };
  const DOT = { mine: [n => `There's the gap. ${n}'s left the door open!`, n => `You've got ${n}. Go, go!`, n => `Past ${n}. Lovely.`], theirs: [n => `${n} is coming through.`, n => `Lost one to ${n}. Shake it off.`], sc: ['Somebody has found the harbor wall. Safety car.'], up: [f => `${f} liked that call.`, f => `That worked. ${f}'s listening now.`], down: [f => `${f}'s not happy with that one.`, f => `That one cost you with ${f}.`] };
  /* Timed calls: what the driver says, the facts, the two answers, and what happens next. */
  const PUSHY = n => n === 0 ? 'Never tonight' : `${n} of the last 4 tries`;
  const QUICK = {
    gap: { t: 10, head: 'A gap opens', shot: n => `Gap on ${n}`, juno: n => `There's a gap on ${n}! Do I take it?`, teo: n => `I can see a gap on ${n}. Is it worth it?`,
      facts: (f, n) => [['Your speed out of the corner', `+${f.run} km/h`], [`Room at ${f.at}`, ['Half a car', 'One car', 'A car and a half'][f.room]], [`${n} shuts the door`, PUSHY(f.shut)], ['Tyre wear', `You ${f.mine}%, them ${f.theirs}%`]],
      a: [['go', 'Take it', 'Works: you pass and pull clear. Fails: contact, and about 2 seconds gone.'], ['wait', 'Wait', 'Stay where you are and keep the car whole.']] },
    lunge: { t: 9, head: 'Last lap, last chance', shot: n => `One shot at ${n}`, juno: n => `Last lap. I can throw it down the inside of ${n}. Say yes.`, teo: n => `There's one chance left on ${n}. Do you want me to try it?`,
      facts: (f, n) => [['Your speed out of the corner', `+${f.run} km/h`], [`Room at ${f.at}`, ['Half a car', 'One car', 'A car and a half'][f.room]], [`${n} shuts the door`, PUSHY(f.shut)], ['Next car behind you', f.behind == null ? 'Nobody' : `${f.behind}s back`]],
      a: [['go', 'Send it', 'Works: you take the place. Fails: about 2 seconds gone.'], ['wait', 'Bring it home', 'Finish where you are.']] },
    defend: { t: 10, head: "They're coming", shot: n => `${n} is closing`, juno: n => `${n}'s all over me. Do I shut the door?`, teo: n => `${n} is very close behind. Fight, or let them go?`,
      facts: (f, n) => [[`${n}'s extra speed`, `+${f.run} km/h`], [`${f.at} here is`, ['Tight, one line', 'Medium', 'Wide open'][f.corner]], [`${n} has passed here`, f.tries ? `${f.tries} of the last 4 tries` : 'Never tonight'], ['Tyre wear', `You ${f.mine}%, them ${f.theirs}%`]],
      a: [['cover', 'Shut the door', 'Works: they run wide and you pull clear. Fails: you lose the place and 2 seconds.'], ['yield', 'Let them go', 'You lose the place, but under a second.']] },
    sensor: { t: 13, head: 'Warning light', shot: () => 'Tyre warning', juno: () => "Light on the dash says the left rear's going down. It's lying, right?", teo: () => "I've got a low pressure warning, left rear. Do I come in?",
      facts: f => [['This sensor is wrong', `${f.wrong} ${f.wrong === 1 ? 'time' : 'times'} in 10`], ['How the car feels', ['Normal', 'Pulling a little', 'Shaking'][f.feel]], ['Tyre temperature', ['Steady', 'Climbing'][f.temp]], ['Still to run', `${f.left} laps`]],
      a: [['box', 'Come in now', 'About 11 seconds with the tyre check, but you leave on fresh tyres.'], ['stay', 'Stay out', "False alarm: you lose nothing. Real: the tyre goes, and so do 8 seconds."]] },
    restart: { t: 9, head: 'Green in seconds', shot: n => `Restart behind ${n}`, juno: n => `Green's coming. I can jump ${n} before they wake up. Yes?`, teo: n => `We're about to go green. Try to jump ${n}, or follow?`,
      facts: (f, n) => [[`${n}'s tyres`, ['Up to heat', 'Cooling', 'Stone cold'][f.cold]], [`${n} slept at the restart`, f.slept ? `${f.slept} of the last 4` : 'Never'], ['Distance to the line', `${f.line} m`], ['Too early means', 'A 2.6 second penalty']],
      a: [['jump', 'Go early', 'Works: you pass before they react. Fails: penalty.'], ['hold', 'Follow them', 'A clean restart, no risk.']] }
  };
  const AFTER = {
    juno: { pass: ['Through! Did you see that?', "Gone. They're in the mirrors now."], hold: ['Denied. Back you go.'], fail: ["Contact! It was there. It was nearly there."], lost: ["They're through. I hate that."], pen: ['Penalty? For that? Come on!'], safe: ["Fine. I'd have made it."], yield: ["Letting them go. I'm not smiling."], box: ["Coming in. If that light's lying I'm ripping it out."], fine: ['Told you. The light was lying.'], blown: ["Tyre's gone! It wasn't lying!"], late: ["Too slow. I'm deciding."] },
    teo: { pass: ["I'm past. I'm actually past!", 'Clear. That was tidy.'], hold: ['Held them. Heart rate, not so good.'], fail: ['Contact. That gap was smaller than it looked.'], lost: ["They're by. Sorry."], pen: ['Penalty. I went too early.'], safe: ["Good. I didn't love it."], yield: ["They're through. I'll sit behind and wait."], box: ['Coming in. Better safe.'], fine: ['Pressure is steady. False alarm.'], blown: ['Tyre has gone. Limping.'], late: ["No answer, so I'm playing it safe."] }
  };
  /* Four ways of talking. Tasha and Leon keep their own. */
  const VOX = {
    tasha: { SAY: SAY.juno, BACK: BACK.juno, MOAN: MOAN.juno, AFTER: AFTER.juno, OOPS: OOPS_.juno, LIKE: LIKE.juno, ASK: Object.fromEntries(Object.entries(QUICK).map(([k, q]) => [k, q.juno])) },
    leon: { SAY: SAY.teo, BACK: BACK.teo, MOAN: MOAN.teo, AFTER: AFTER.teo, OOPS: OOPS_.teo, LIKE: LIKE.teo, ASK: Object.fromEntries(Object.entries(QUICK).map(([k, q]) => [k, q.teo])) },
    kid: {
      SAY: { bluff: ['Pretending! I am good at pretending.', 'Look over here...'], slide: ['Sideways? Yes. YES.', 'Hold tight!'], help: ['Aw. Okay. For the team.', 'Fine, sit behind me.'], push: ['Go go go!', 'Finally, my foot was asleep.'], hold: ['Holding. This is me holding.', 'Okay, being good.'], save: ['Slow? On purpose?', 'Saving. Boo.'], attack: ['Mine!', 'I see a gap. I am in the gap.'], safe: ['Leaving room. Lots of room.', 'Careful mode. Got it.'], normal: ['Normal me. Okay.'], edge: ['Oh this is the good bit.', 'Inches! Inches!'], block: ['Nope. Not today.', 'I am very wide.'], pit: ['Coming in! Do not drop anything!', 'Box box box!'], no: ['No, I have got this!', 'What? It is loud in here.', 'One more lap, one more!'], force: ['Okay, okay! Doing it.'], hit: ['We touched! Is that bad? It felt bad.'] },
      BACK: { good: { lost: 'Right. I am getting it back.', hit: 'I am fine. My knees are not. I am fine.', won: 'That was me! I did that!' }, bad: { calm: 'I AM calm!', fire: 'I can not go any faster, I am trying!', praise: 'But I just messed up.' }, meh: { calm: 'Breathing. Okay.', fire: 'Yes! Louder!', praise: 'Thanks! For what?' } },
      MOAN: { speed: 'Everyone goes past me on the straight.', sweep: 'It goes wide in the fast bits.', cobble: 'My teeth! The cobbles!', tight: 'It does not want to turn.', canal: 'It is like ice by the water.', none: 'I love it. Do not change it.', like: 'This car gets me.', hate: 'It feels like someone else\'s shoes.', hot: 'There is a red light. Is red bad?' },
      OOPS: { lock: 'Locked it! Sorry!', wide: 'Too much. Way too much.', snap: 'WHOA. Okay. Okay!' }, LIKE: '"Does it go? Then I like it."',
      AFTER: { pass: ['Did you see it? Tell me you saw it!'], hold: ['You are not getting by me!'], fail: ['Ow. That gap closed. Ow.'], lost: ['They got me. I hate this.'], pen: ['I went early? I did NOT go early!'], safe: ['I would have made it, though.'], yield: ['Letting them go. Look at me, being grown up.'], box: ['Coming in, coming in!'], fine: ['It was lying! I knew it!'], blown: ['The tyre! The tyre is GONE!'], late: ['You did not say anything so I picked!'] },
      ASK: { gap: n => `There is a gap on ${n}! Can I? Please?`, lunge: n => `Last lap! I can get ${n}! Say yes!`, defend: n => `${n} is right there! Do I close it?`, sensor: () => 'There is a light on. A new one. Do I stop?', restart: n => `${n} looks sleepy. Can I go early?` }
    },
    pro: {
      SAY: { bluff: ['Showing the inside. They will look.', 'A small lie. Watch.'], slide: ['Late, and sideways. Once.', 'It will cost the tyres.'], help: ['Understood. I will tow.', 'I expect it returned.'], push: ['Pushing.', 'As you wish. Three laps of this, no more.'], hold: ['Holding this pace.', 'Copy.'], save: ['Saving. It pays later.', 'Lifting early.'], attack: ['I will take this one.', 'They are weak on the exit.'], safe: ['A margin. Sensible.'], normal: ['Normal.'], edge: ['On the limit. I know where it is.'], block: ['The door is closed.', 'They may try.'], pit: ['In this lap.', 'Two point one, please.'], no: ['No. I disagree.', 'That costs us. No.', 'I am in the car. I say no.'], force: ['Your decision. Note the lap.'], hit: ['Contact. Not mine to apologise for.'] },
      BACK: { good: { lost: 'One place. I will have it back.', hit: 'Checking. Everything still works.', won: 'Thank you. It was tidy.' }, bad: { calm: 'I was calm before you spoke.', fire: 'This is not a boxing match.', praise: 'For that? No.' }, meh: { calm: 'Yes.', fire: 'If it helps you.', praise: 'Later, please.' } },
      MOAN: { speed: 'It drags on the straights.', sweep: 'It gives up in fast bends.', cobble: 'It cannot take the cobbles.', tight: 'The front is late in hairpins.', canal: 'No grip near the water.', none: 'It is balanced. Leave it.', like: 'Yes. This is a racing car.', hate: 'I can drive it. I would rather not.', hot: 'It overheats when I push.' },
      OOPS: { lock: 'I locked one. My error.', wide: 'Wide. It will not happen again.', snap: 'A slide. Caught it.' }, LIKE: '"Neutral, please. I will find the time myself."',
      AFTER: { pass: ['Done. Next.'], hold: ['They tried. No.'], fail: ['I misjudged it.'], lost: ['They are through. For now.'], pen: ['Early. My mistake.'], safe: ['Correct. There will be another.'], yield: ['Letting them go. It costs less.'], box: ['Coming in.'], fine: ['False alarm.'], blown: ['The tyre has failed.'], late: ['No answer. I decided.'] },
      ASK: { gap: n => `${n} has left a gap. It is about even. Your call.`, lunge: n => `One chance on ${n}. I can make it work, or I can finish. Which?`, defend: n => `${n} is quicker. I can defend, or save the tyres.`, sensor: () => 'Pressure warning, left rear. The car feels almost normal. Decide.', restart: n => `${n} is slow to react. I can go early. There is a risk.` }
    }
  };
  const outcome = e => e.id === 'sensor' ? (e.bold ? (e.win ? 'fine' : 'blown') : 'box') : e.id === 'defend' ? (e.win ? 'hold' : e.bold ? 'lost' : 'yield') : e.win ? 'pass' : e.bold ? (e.id === 'restart' ? 'pen' : 'fail') : 'safe';
  const BIG = { pass: n => `Past ${n}!`, hold: n => `${n} runs wide!`, fail: () => 'Contact!', lost: n => `${n} gets through`, pen: () => 'Penalty!', blown: () => 'Tyre gone!', fine: () => 'False alarm' };
  // Buttons per car: [call, label, key]
  const LINE_ = [['early', 'Early', 'Y'], ['mid', 'Normal', 'K'], ['late', 'Late', 'M']], LSAY = { tow: ['Sitting in the air. Then out.', 'Tucked in. Here we go.'], brake: ['Braking later than they will.', 'Late. Very late.'], lean: ['Excuse me.', 'They can have the outside.'], cutback: ['Let them come. I will be right back.', 'Go on, pass me.'], outside: ['The long way, then.', 'Outside. There is grip out here.'], park: ['In, and stopping right there.', 'My corner now.'], draft: ['Taking their air.', 'Right by the back wheel.'], diamond: ['Wide in. Watch the exit.', 'Slow now, fast later.'], wet: ['Looking for grip off the line.', 'Off the shiny bit.'], train: ['Nose to tail. Push.', 'Stay on my bumper.'], door: ['Door is shut.', 'Nothing on the inside for them.'], early: ['In early. I want this one now.', 'Turning in early. Slow out, I know.'], mid: ['Normal line.', 'Usual line. Copy.'], late: ['Waiting for the exit.', 'Late in, fast out.'] };
  const RISK = [['safe', 'Safe', 'U'], ['normal', 'Normal', 'I'], ['edge', 'Edge', 'O']];
  const PWC = [['Pace', [['save', 'Save', 'Q'], ['hold', 'Hold', 'W'], ['push', 'Push', 'E'], ['boost', 'Boost', 'F']]], ['Fight', [['attack', 'Attack', 'A'], ['block', 'Block', 'S'], ['swap', 'Let by', 'D']]], ['Pit for', [['pitS', 'Softs', 'Z'], ['pitM', 'Mediums', 'X'], ['pitW', 'Wets', 'C']]]]; PWC.splice(1, 0, ['Risk', RISK], ['Corner', LINE_]); PWC.unshift(['Moves', []]);
  const mvName = (k, code) => k === 'help' ? `Help ${FN[code === 'REI' ? 'BRO' : 'REI']}` : Loadout.MV[k].n;
  function race() {
    const panel_ = code => { const d = SIMOF[code], LQ = Loadout.spec(G, sid(d)).sig, LM = Loadout.mine(G, sid(d)).mv; return `<article class="pw" id="pw-${code}" style="--c:${Art.COLORS[code][0]}">
<button class="pwh" data-sel="${code}">${Art.face(d, WHO[d][0])}<span class="pwn"><b>${FN[code]}</b><em></em></span><span class="pwp"></span><span class="hd"><span></span><span class="hb"><i></i></span></span></button><dl class="pwg"></dl><div class="pwl"></div>
<div class="pwc" style="--n:${step_() ? step_() ? 7 : 6 : 6}">${PWC.filter(([h]) => h === 'Corner' ? step_() : h === 'Moves' ? step_() : 1).map(([h, a]) => `<div class="pwr" data-g="${{ Pace: 'drive', Risk: 'drive', Corner: 'drive', Fight: 'fight', Moves: 'moves' }[h] || 'pit'}"><h4>${h}</h4>${h === 'Moves' ? LM.map((k, i) => `<button data-c="${k}" data-mv="${i}"><b>${mvName(k, code)}</b><small></small><kbd>${'GH'[i]}</kbd><span class="ef"></span></button>`).join('') + `<button data-sig="1" class="sigb" title="${esc(LQ.txt)} ${esc(LQ.cost)}."><b>${LQ.name}</b><small></small><kbd>J</kbd></button><div class="swp" hidden></div>` : ''}${a.map(([k, n, key]) => k === 'boost' ? `<button data-b="1"><b>${n}</b><small></small><kbd>${key}</kbd><span class="ef"></span></button>` : `<button data-c="${k}"><b>${k === 'swap' ? `Let ${FN[code === 'REI' ? 'BRO' : 'REI']} by` : k === 'help' ? `Help ${FN[code === 'REI' ? 'BRO' : 'REI']}` : n}</b><small></small><kbd>${key}</kbd><span class="ef"></span></button>`).join('')}</div>${h === 'Pit for' ? '<p class="rj" data-g="pit"></p>' : h === 'Corner' ? '<p class="rj mvx" data-g="drive"><b>Early</b> takes the place now, slow out. <b>Late</b> pays on the next straight.</p>' : h === 'Moves' ? `<p class="rj mvx" data-g="moves"><b>${LQ.name}:</b> ${LQ.txt} ${LQ.cost}. Once.</p>` : ''}`).join('')}
<div class="pwr" data-g="radio"><h4>Radio</h4>${TALK.map(([k, n]) => `<button data-t="${k}"><b>${n}</b></button>`).join('')}<button data-o="1" aria-pressed="false"><b>Must obey</b><small>1 left</small><kbd>R</kbd></button></div></div></article>`; };
    show('race', `<section class="rc"><div class="view" id="host"><div class="tags"></div><div class="cine" id="cine"></div><div id="askp" class="popsl" hidden></div><p class="shot" id="shot" hidden></p><div class="pow_" id="pow" hidden></div><div class="tower" id="tower"></div><div class="near3" id="near3"></div><div class="lap"><span id="lap">Lap 1</span><small id="sky"></small><p id="road"></p><canvas id="mini" width="260" height="146" aria-label="Track map"></canvas></div><div class="radio" id="radio" aria-live="polite"></div><div class="star" id="star" hidden></div></div>
<div class="deck"><div class="plst" id="plst"></div><p class="paid" id="paid" aria-live="polite">Make a call and watch this line. Pops tells you if it worked, and why.</p><div class="trans"><button id="pause" aria-pressed="false"><b>Pause</b><kbd>Space</kbd></button><div class="segs" id="speeds">${[1, 2, 4].map(v => `<button data-x="${v}" aria-pressed="${v === 1}">${v}x</button>`).join('')}</div><button id="lapsb"><b>Lap times</b><kbd>B</kbd></button><button id="cam">Camera: film</button><button id="clock" aria-pressed="false">Call timer: off</button><p>Percent is how likely they are to obey. On track: ▲ attacking, ◆ defending, ! mistake. Keys work on the outlined car: <kbd>T</kbd> Tasha, <kbd>L</kbd> Leon.</p></div>
<div class="pws" data-tab="drive">${TEAM.map(panel_).join('')}<div class="ptabs" role="tablist">${[['drive', 'Drive'], ['fight', 'Fight'], ['moves', 'Moves'], ['pit', 'Pit'], ['radio', 'Radio'], ['gauge', 'Car'], ['laps', 'Laps']].filter(([k]) => step_() || k !== 'moves').map(([k, n], i) => `<button role="tab" data-tab="${k}" aria-selected="${!i}">${n}</button>`).join('')}</div></div></div></section><div class="ask" id="ask" role="dialog" aria-modal="true" hidden></div><div class="ask coach" id="coach" role="dialog" aria-modal="true" hidden></div><div class="ask coach" id="laps" role="dialog" aria-modal="true" aria-label="Lap times" hidden></div><div class="snap" id="snap" role="dialog" aria-labelledby="snapH" hidden></div>`);
    Art.resetCam(); if ($('#toast')) $('#toast').hidden = true;
    G.hab = { a: 0, b: 0, w: 0 }; const r = makeRace(); r.maxCalls = BUDGET[G.st.stops || 'few'].calls; r.stopGap = BUDGET[G.st.stops || 'few'].gap; G.touches = []; G.passes = []; G.decisions = []; G.signals = []; G.deal = false; G.dirt = null; G.fixed = false; G.near = {}; G.paid = []; G.helped = 0; BURN = {}; STEW = []; Coach.API.line = step_() > 0;
    const host = $('#host'), said = [], me = () => S.meOf(r), car = code => r.cars.find(c => c.code === code), pw = Object.fromEntries(TEAM.map(k => [k, $('#pw-' + k)]));
    const hist = { REI: [], BRO: [] }, asked = { REI: {}, BRO: {} }, lastCard = { REI: 0, BRO: 0 }, over = { REI: false, BRO: false }, lastPit = { REI: -9, BRO: -9 };
    let rate = 1, timed = false, paused = false, card = null, cardAt = 0, camMode = 0, wait = null, cardN = 0, film = null, reel = 5, angle = 0, beat = 0, held = 4, slow = 0, ui = 0, done = 0;
    const foe = Rivals.duel(G), pid = code => FN[code] ? sid(SIMOF[code]) : Rivals.idAt(G, code), RID = {}; for (const [, id] of Rivals.grid(G)) RID[Rivals.first(id)] = id;
    const ID = { ...RID, You: 'you', Pops: 'dot', Jade: 'jade', Crane: 'rook', [FN.REI]: 'juno', [FN.BRO]: 'teo' }, last = {}, warned = {}, sur = code => fst(code);
    const any = (key, list) => { let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === last[key]) i = (i + 1) % list.length; last[key] = i; return list[i]; };
    const say = (who, m) => { if (who === 'Pops') who = PN(); said.push([who, m]); if (said.length > 2) said.shift(); if (who !== 'You') Snd.say(who, m, who === 'Crane' || !!r.call); $('#radio').innerHTML = said.map(([w, t], i) => `<div class="${i === said.length - 1 ? 'now' : 'was'} ${ID[w]}">${i === said.length - 1 && w !== 'You' ? Art.face(ID[w], w) : ''}<p><b>${w}</b> ${t}</p></div>`).join(''); };
    /* The big card: a face, a name, a move. Used a handful of times a race, so it always means something. */
    let starT = 0; const star = (code, kick, title, sub, secs = 2.4) => { const b = $('#star'), c = Art.COLORS[code][0]; b.style.setProperty('--c', c); b.hidden = false; b.innerHTML = `<div class="sin">${Art.face(pid(code), Rivals.nm(pid(code)))}<div><small>${kick}</small><strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}</div></div>`; starT = secs; Snd.fx('whoosh'); };
    // Rivals answer back, but not every ten seconds.
    let chatT = -9; const chat = (code, k, on, force) => { if (r.t - chatT < 13 && !force) return; const id = pid(code), v = FN[code] ? '' : Rivals.first(id); if (!v) return; chatT = r.t; const q = calmed[code]; if (q && q.bite && !q.said) { q.said = 1; say(v, q.bite); return; } say(v, Rivals.chat(id, k, on)); }, hated = (a, b) => a && b && (calmed[a] || calmed[b] || pid(a) === foe.him || pid(b) === foe.him || Rivals.feud(G, pid(a), pid(b)) >= 2);
    /* What did that call buy? Measured over the next lap against the rest of the field, so traffic and luck mostly cancel out. */
    const mark = {}, NAME = { push: 'Push', hold: 'Hold', save: 'Save', attack: 'Attack', block: 'Block', edge: 'Edge', safe: 'Safe', normal: 'Normal', slide: 'Slide', bluff: 'Bluff', help: 'Help', tow: 'Slingshot', brake: 'Brake late', lean: 'Lean', cutback: 'Switch back', door: 'Close the door', outside: 'Outside', park: 'Block pass', draft: 'Steal air', diamond: 'Wide in, fast out', wet: 'Wet line', train: 'Push together', early: 'Early corner', late: 'Late corner' }, paidEl = (t, h) => { const p = $('#paid'); p.innerHTML = h; p.className = `paid ${t}`; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; };
    const markIt = (code, call) => { const c = car(code), old = mark[code]; if (old && c.s - old.s > .5) payOff(code); mark[code] = r.sc || c.s < 0 ? null : { call, blk: 0, by: '', err: '', stuck: 0, n: 0, up: (o => { const u = o[o.indexOf(c) - 1]; return u ? [u.code, (u.s - c.s) * S.BASE] : null; })(S.order(r)), back: (o => { const u = o[o.indexOf(c) + 1]; return u && !u.out ? [u.code, (c.s - u.s) * S.BASE] : null; })(S.order(r)), temp: c.temp, wet: r.rain, s: c.s, wear: c.wear, tyre: c.tyre, pos: S.posOf(r, c), f: r.cars.filter(k => !k.mine && !k.out && !k.fin && k.pitT <= 0).map(k => [k, k.s, k.tyre, k.lap]) }; };
    function payOff(code) {
      const m = mark[code], c = car(code); mark[code] = null; if (!m || c.out || r.sc || m.wet !== r.rain) return; const D_ = m.f.filter(([k, , ty]) => !k.out && !k.pit && k.pitT <= 0 && k.tyre === ty && !(k.wear < 5)).map(([k, s]) => k.s - s).sort((a, b) => a - b); if (D_.length < 3 || c.tyre !== m.tyre || c.wear < m.wear - 6) return;
      const mid = D_[D_.length >> 1], got = (c.s - m.s - mid) * S.BASE, laps = c.s - m.s, extra = Math.round(c.wear - m.wear - S.WEAR[c.tyre] * c.wearK * laps), pos = S.posOf(r, c), up = m.pos - pos; if (Math.abs(got) > 3) return; const save_ = ['save', 'safe', 'hold', 'normal'].includes(m.call), good = up > 0 || got > .25 || (save_ && extra < -1 && got > -.6), bad = up < 0 || got < -.4;
      G.paid.push({ code, call: m.call, got, extra, up }); verdict(code, m, got, extra, up);
      const w = pw[code]; w.querySelector('.pwp').dataset.d = up ? (up > 0 ? `+${up}` : up) : '';
    }
    const DOING = { push: 'is pushing', hold: 'is holding', save: 'is saving', attack: 'is attacking', block: 'is blocking', edge: 'is on the edge', safe: 'is playing it safe', normal: 'is back to normal', early: 'is turning in early', late: 'is turning in late', slide: 'threw it in', bluff: 'tried the bluff', help: 'is helping', tow: 'went for the slingshot', brake: 'braked late', lean: 'leaned on them', cutback: 'set up the switch back', door: 'closed the door', outside: 'went round the outside', park: 'dived in and parked', draft: 'stole their air', diamond: 'went wide in and fast out', wet: 'tried the wet line', train: 'pushed with the other car' };
    // Shut out twice: say so now, not a lap from now.
    const blocked = (code, by) => { const m = mark[code]; if (!m) return; m.blk++; m.by = by; if (m.blk >= 2 && ['push', 'attack', 'edge', 'early', 'late'].includes(m.call)) { mark[code] = null; verdict(code, m, null); } };
    function verdict(code, m, got, extra, up) {
      const c = car(code), n = FN[code], d = DOING[m.call] || 'did that', u = m.up && car(m.up[0]), gN = u && !u.out ? (u.s - c.s) * S.BASE : null, stuck = m.n > 4 && m.stuck / m.n > .55, next = () => c.line !== 'late' && step_() ? `Try a late corner, and take ${fst(m.by || m.up[0])} on the straight.` : c.bat >= S.BOOST ? 'Use the boost on the next straight.' : c.wear > 45 && S.LAPS - c.s > 3 ? 'Stop for fresh tyres and come back at it.' : 'Save the tyres and wait for a mistake.'; let t, k = '';
      if (got === null) { t = `${n} ${d}, but it isn't working. ${fst(m.by)} has shut the door twice, and ${n} is only cooking tyres. ${next()}`; k = 'bad'; }
      else if (m.err && got < -.2) { t = `${n} ${d}, and it went wrong. ${{ lock: 'Locked a wheel', wide: 'Ran wide', snap: 'Lost the rear' }[m.err]}. That's ${Math.abs(got).toFixed(1)}s gone${c.wear > 60 ? ', on tired tyres' : c.calm < 42 ? ", because the head's gone" : ''}.`; k = 'bad'; }
      else if (up > 0) { t = `That worked. ${n} ${d}, and it's P${m.pos} to P${m.pos - up}${extra > 1 ? `. It cost ${extra}% extra tyre` : ''}.`; k = 'good'; }
      else if (['push', 'attack', 'edge', 'early', 'late'].includes(m.call) && stuck && u) { t = `${n} ${d}, but there's nowhere to go. Stuck behind ${fst(m.up[0])}${extra > 1 ? `, and it's costing ${extra}% extra tyre` : ''}. ${next()}`; k = 'bad'; }
      else if (m.call === 'save' || m.call === 'safe') { t = got < -.1 ? `${n} ${d}. It cost ${Math.abs(got).toFixed(1)}s this lap${extra < -1 ? ` and kept ${-extra}% of tyre` : ''}. That's the trade. Make sure you spend it later.` : `${n} ${d} and losing nothing. Free tyres. Stay there.`; k = got < -.9 ? 'bad' : 'good'; }
      else if (m.call === 'block' || m.call === 'hold') { t = up < 0 ? `${n} ${d}, and still lost a place. ${m.call === 'block' ? "They're quicker. Let them go and look after the car." : 'Holding is not enough here.'}` : m.back && (c.s - (car(m.back[0]) || c).s) * S.BASE < 1.2 ? `${n} ${d}, and ${fst(m.back[0])} can't get by.` : `${n} ${d}. Gap's steady.`; k = up < 0 ? 'bad' : 'good'; }
      else if (got > .2) { const cl = u && gN > 0 ? m.up[1] - gN : 0; t = `It's working. ${n} ${d}, ${got.toFixed(1)}s quicker than the field this lap.${cl > .1 ? ` ${fst(m.up[0])} was ${m.up[1].toFixed(1)} ahead, now ${gN.toFixed(1)}.${cl > .15 && gN / cl < S.LAPS - c.s ? ` On the bumper in ${Math.max(1, Math.round(gN / cl))}.` : ''}` : ''}${extra > 2 ? ` It costs ${extra}% extra tyre a lap.` : ''}`; k = 'good'; }
      else { t = up < 0 ? `${n} ${d}, and lost a place anyway. Something else is wrong. Look at the tyres and the engine.` : c.wear > S.CLIFF - 4 ? `${n} ${d}, but the tyres have gone. No call fixes that. Stop.` : `${n} ${d}. No difference yet. ${c.temp > 108 ? 'And the engine is getting hot.' : 'Give it another lap, or change it.'}`; k = up < 0 || got < -.4 ? 'bad' : ''; }
      paidEl(k, `<b>${PN()}:</b> ${t}`); say(PN(), t);
    }
    G.moments = null;
    const alive = code => { const c = car(code); return !c.out && !c.fin; };
    const select = code => { S.focus(r, code); held = Math.max(held, 2); paint(); };
    function setRate(v) { rate = v; $('#speeds').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.x === v)); }
    function give(code, call, force) {
      if (call === 'attack' || call === 'block' || call === 'hold' || call === 'save') G.hab[call === 'attack' ? 'a' : call === 'block' ? 'b' : 'w']++;
      const d = SIMOF[code], first = FN[code], res = S.as(r, code, () => S.command(r, call, force === undefined ? over[code] : force)), lines = SAY[d], bn = BURN[code] = BURN[code] || { L: {}, over: 0, peak: 0, s: car(code).s, by: { call: '' }, no: [] };
      if (res.ok && ['push', 'attack', 'block', 'hold', 'save'].includes(call)) bn.by = { call }; if (res.why === 'refused' && ['hold', 'save'].includes(call) && car(code).temp > 104) bn.no.push(Math.max(1, Math.floor(car(code).s) + 1));
      if (res.ok && call in NAME && !res.wait) markIt(code, call); if (res.ok && call === 'help') G.helped++;
      if (res.ok && res.wait) { const W = Loadout.MV[call]; say(first, any('mw', ['Copy. Waiting for my moment.', 'When it opens, I will take it.', 'Ready. Say nothing.'])); note_(`${first} is saving ${W.n} for the moment: ${W.when.toLowerCase()}`, 2.8); if (res.override) over[code] = false; beep(420, .06, .04); }
      else if (res.ok) { const k = res.override ? 'force' : call.startsWith('pit') ? 'pit' : call; if (k === 'swap') why[code] = 'Letting the other car by'; say(first, k === 'swap' ? (isT(d) ? 'Fine. You owe me.' : `Letting ${FN[code === 'REI' ? 'BRO' : 'REI']} by.`) : any(d + k, lines[k] || LSAY[k] || ['Copy.'])); if (res.override) { held = 6; over[code] = false; } beep(520, 0.08, 0.04); }
      else if (res.why === 'refused') {
        const w = res.because || { k: 'luck' }, c = car(code), f = w.foe ? fst(w.foe) : '', B = bold(d), T = { trust: [B ? "No. You haven't earned that one yet." : "I'm not sure about that. Show me one that works first.", `trust ${r.seats[code] && code !== r.cur ? r.seats[code].trust : r.trust}`], foe: [B ? `Not with ${f} right there.` : `Not while ${f} is next to me.`, `bad blood with ${f}`], tyres: w.fresh ? ["These tyres are nearly new. Why would I stop?", `tyres ${Math.round(c.wear)}% worn`] : [B ? 'On these tyres? No chance.' : "These tyres won't take it.", `tyres ${Math.round(c.wear)}% worn`], engine: ["The engine's cooking. I'm not leaning on it.", `engine ${Math.round(c.temp)}°`], rain: ["Not in this wet. I can't feel the road.", 'weak in the rain'], lean: [B ? "That's not how I drive." : "That's not me. Ask for something calmer.", 'driving style'], mood: ['Not right now. Ask me again in a lap.', 'mood after the last few laps'], angry: ["I'm too wound up for that. Talk me down first.", `composure ${Math.round(c.calm)}%`], loyal: ['After the week we had? No.', 'low loyalty'], pride: [B ? "I'm not out here to be careful." : "I'm not throwing it away for one place.", 'ambition'], friend: ['Let them by? Them? No.', 'your drivers do not get on'] }[w.k];
        say(first, T ? `${T[0]} <small>Why: ${T[1]}</small>` : any(d + 'no', lines.no)); beep(160, 0.25, 0.07);
      }
      else if (res.why === 'move') note_(`${first} can't do that now`, 2); else if (res.why === 'locked') say('Pops', `${first} already said no. Give it most of a lap.`);
      paint(); return res;
    }
    function radioTo(code, kind) {
      if (paused || r.ask || r.call || r.over) return; const d = SIMOF[code], res = S.as(r, code, () => S.talk(r, kind)); if (!res) return;
      const v = BACK[d], bad = res.d < -1, line = res.again ? (d === 'juno' ? 'You said that already.' : 'Yes. You did mention it.') : bad ? v.bad[kind] : res.m && res.d > 1 ? (kind === 'fire' && res.m === 'won' ? v.meh.fire : v.good[res.m]) : v.meh[kind];
      say('You', YOU[kind][res.m]); say(FN[code], `${line}${res.d ? ` <small>Trust ${res.d > 0 ? '+' : ''}${res.d}</small>` : ''}`); beep(bad ? 200 : 620, .09, .04); paint();
    }
    for (const code of TEAM) pw[code].onclick = e => {
      const b = e.target.closest('button'); if (r.cur !== code) select(code); if (!b || r.over || r.ask || r.call || card) return;
      if (b.dataset.sig) { signature(code); return; } if (b.dataset.w) { swp[code] = swp[code] === b.dataset.w ? '' : b.dataset.w; paint(); return; } if (swp[code] && b.dataset.mv) { const c = car(code); if (c.pitT > 0) { c.kit = c.kit.map(k => k === b.dataset.c ? swp[code] : k); c.swd = 1; } else c.swq = [b.dataset.c, swp[code]]; say(PN(), `Right. ${mvName(b.dataset.c, code)} out, ${mvName(swp[code], code)} in${c.pitT > 0 ? '' : ' when the car stops'}.`); swp[code] = ''; paint(); return; } if (b.dataset.b) { if (S.boost(car(code))) { say(FN[code], code === 'REI' ? 'Now we are talking.' : 'Boost on.'); Snd.fx('nitro'); held = Math.max(held, 4); } paint(); return; } if (b.dataset.c && car(code).mq === b.dataset.c) { car(code).mq = ''; paint(); } else if (b.dataset.c) give(code, b.dataset.c); else if (b.dataset.t) radioTo(code, b.dataset.t); else if (b.dataset.o) { over[code] = !over[code]; paint(); }
    };
    const swp = { REI: '', BRO: '' };
    function signature(code) { const c = car(code), n = Loadout.spec(G, pid(code)).sig.name; if (c.sig || c.fin || c.out) return; if (S.as(r, code, () => S.sig(r, c))) held = 6; else if (c.sq) c.sq = 0; else { c.sq = c.s + 1.6; say(FN[code], 'Holding it. When the moment comes.'); note_(`${FN[code]} is saving ${n}`, 2.6); } paint(); }
    /* Every move gets its name on the screen, big when it is yours or aimed at you. */
    let powT = 0; const mark_ = (code, n) => { const c = car(code); if (c) c._mv = { n, t: performance.now() + 2600 }; }, pow = (code, name, sub, ok, kick = '') => { const b = $('#pow'); b.className = `pow_ ${ok ? FN[code] ? '' : 'them' : 'miss'}`; b.innerHTML = `${kick ? `<small>${kick}</small>` : ''}<strong>${name}!</strong><span>${sub}</span>`; b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; powT = 2.4; };
    let lastFilm = -99; const film_ = (a, b, secs) => { if (film || r.t - lastFilm < 26) return; lastFilm = r.t; reel = 0; roll(a, b, secs); };
    $('#speeds').onclick = e => { const b = e.target.closest('button'); if (b) setRate(+b.dataset.x); };
    on('clock', () => { timed = !timed; $('#clock').textContent = `Call timer: ${timed ? 'on' : 'off'}`; $('#clock').setAttribute('aria-pressed', timed); });
    on('pause', () => { paused = !paused; $('#pause').setAttribute('aria-pressed', paused); $('#pause b').textContent = paused ? 'Resume' : 'Pause'; });
    let lapsOpen = false;
    const showLaps = () => {
      if (r.ask || r.call || card) return; lapsOpen = !lapsOpen; const box = $('#laps'); box.hidden = !lapsOpen; if (!lapsOpen) return; const cars = TEAM.map(car);
      box.innerHTML = `<div class="moment"><h2>Lap times</h2><div class="reads">${cars.map(c => { const q = Coach.readLaps(r, c); return `<div class="${q.tone}" style="--c:${Art.COLORS[c.code][0]}"><h3>${FN[c.code]}</h3><p class="lh">${q.head}</p><p>${q.say}</p>${Coach.diagnose(r, c)}</div>`; }).join('')}</div>${Coach.lapChart(r, cars)}${Coach.lapTable(r, cars)}
<div class="howto"><h3>Five questions, in this order</h3><ol><li><b>Real, or luck?</b> One odd lap is noise. Two or three the same way is a trend.</li><li><b>Slow, or stuck?</b> Compare lap time with clear-air pace. If they differ, effort won't fix it.</li><li><b>Where exactly?</b> Find the one sector that leaks time before you change anything.</li><li><b>Will it arrive in time?</b> Gap divided by what you gain a lap, against the laps left.</li><li><b>What does waiting cost?</b> Tyres fall off a cliff at ${S.CLIFF}% worn. Act before it, not after.</li></ol></div><div class="row"><button class="go" id="lapsx">Back to the race</button></div></div>`;
      $('#lapsx').onclick = showLaps; $('#lapsx').focus({ preventScroll: true }); box.firstElementChild.scrollTop = 0;
    };
    on('lapsb', showLaps);
    app.querySelector('.ptabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; app.querySelector('.pws').dataset.tab = b.dataset.tab; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === b)); };
    on('cam', () => { camMode = (camMode + 1) % 3; $('#cam').textContent = `Camera: ${['film', 'map', 'close-up'][camMode]}`; });
    keys = (e, down) => {
      if (!down || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (lapsOpen) { if (k === 'b' || k === 'escape') { showLaps(); e.preventDefault(); } return; }
      const open = [['#snap', r.call], ['#coach', card], ['#ask', r.ask]].find(x => x[1]);
      if (open) { const b = $(open[0]).querySelectorAll('.opt, [data-do]')[+k - 1]; if (b && !$(open[0]).hidden) { b.click(); e.preventDefault(); } return; }
      if (wait && '123'.includes(k)) { const q = $('#askp').querySelectorAll('[data-lv]')[+k - 1]; if (q && k !== '4') { q.click(); e.preventDefault(); return; } }
      const btn = [...pw[r.cur].querySelectorAll('.pwc button')].find(b => b.querySelector('kbd')?.textContent.toLowerCase() === k);
      if (k === ' ') $('#pause').click(); else if (k === 't') select('REI'); else if (k === 'l') select('BRO'); else if ('124'.includes(k)) setRate(+k); else if (k === 'p') think(); else if (k === 'v') $('#cam').click(); else if (k === 'b') showLaps(); else if (btn) { if (!btn.disabled) btn.click(); } else return; e.preventDefault();
    };

    const d_ = code => SIMOF[code];
    const calmed = {}; for (const x of Gossip.rattled(G)) calmed[Rivals.codeOf(G, x.id) || People.seatOf(G, x.id)] = x;
    const moments = [], errs = {}, mom = (a, b, t, big) => { const me_ = FN[a] ? a : b, hi = FN[a] ? b : a; if (!FN[me_] || FN[hi]) return; const A = pid(me_), B = pid(hi), line = `Lap ${Math.min(S.LAPS, Math.floor(S.order(r)[0].s) + 1)} at ${trackName(trackOf())}: ${t}`; if (moments.filter(m => m.b === B && m.a === A).length < 2) moments.push({ a: A, b: B, t: line }); if (big && !mom[A + B]) { mom[A + B] = 1; star(hi, Rivals.feud(G, A, B) >= 2 ? 'This is why they hate each other' : 'It is personal now', `${sur(me_)} v ${sur(hi)}`, t, 2.8); } };
    /* The difference each call makes, against holding. First line is what you gain, second is what you pay. Worked out from this car, now. */
    function effect(c, k) {
      const o = S.order(r).filter(x => !x.out && !x.fin && x.pitT <= 0), i = o.indexOf(c), u = o[i - 1], b = o[i + 1], nr = u && (u.s - c.s) * S.BASE < 1.2 ? u : null, bk = b && (c.s - b.s) * S.BASE < 1.2 ? b : null, wl = m => S.WEAR[c.tyre] * c.wearK * S.MWEAR[m], pc = x => Math.round(x * 100), sg = x => `${x > 0 ? '+' : ''}${Math.round(x)}%`, q = o => pc(S.passOdds(r, c, nr, { c: o })), base = { mode: 'hold', line: c.line, margin: c.margin, boost: 0 };
      switch (k) {
        case 'push': return ['0.9s faster', `tyres ${sg(wl('push') - wl('hold'))}, hot`]; case 'hold': return ['normal pace', `tyres ${Math.round(wl('hold'))}% a lap`]; case 'save': return [`tyres ${sg(wl('save') - wl('hold'))}, cool`, '0.5s slower'];
        case 'safe': return ['fewer mistakes', '0.1s slower']; case 'normal': return ['normal risk', '']; case 'edge': return ['0.2s faster', `mistakes x${S.SLIP.edge}`];
        case 'early': return ['+8% in corners', 'slow on straights']; case 'mid': return ['no change', '']; case 'late': return ['+20% on straights', 'slow in corners'];
        case 'attack': return nr ? [`pass ${q(base)} to ${q({ ...base, mode: 'attack' })}%`, `tyres ${sg(wl('attack') - wl('hold'))}, hot`] : ['nobody close', '']; case 'block': return bk ? [`passed ${pc(S.passOdds(r, bk, c, { f: { ...base } }))} to ${pc(S.passOdds(r, bk, c, { f: { ...base, mode: 'block' } }))}%`, '0.2s slower'] : ['nobody behind', ''];
        case 'pitS': case 'pitM': { const t = k[3], n = Math.floor(S.CLIFF / (S.WEAR[t] * c.wearK)); return [r.rain ? '7s slower: rain' : `${t === 'S' ? 'fast, ' : ''}${n} laps`, `costs ${r.sc ? 5 : S.PIT}s`]; } case 'pitW': return [r.rain ? '7s faster in rain' : 'slow if dry', `costs ${r.sc ? 5 : S.PIT}s`];
        case 'boost': return nr ? [`pass ${q({ ...base, mode: c.mode })} to ${q({ ...base, mode: c.mode, boost: 1 })}%`, ''] : ['0.3s jump', ''];
      } return null;
    }
    function paint() {
      if ((r.plans || []).length) { const h = r.plans.map(p => { const [c, t] = planTag(p, r); return `<span class="${c}"><b>${sur(p.on)}:</b> ${(p.when === 'up' ? Rivals.DO : Rivals.GUARD)[p.do][0].toLowerCase()} <i>${t}</i></span>`; }).join(''), q = $('#plst'); if (q._t !== h) { q._t = h; q.innerHTML = h; } }
      const ord = S.order(r), lead = ord[0], gap = c => c.out ? 'OUT' : c.pitT > 0 ? 'Pit' : c === lead ? 'Lead' : c.fin ? 'Done' : lead.fin ? '' : `+${Math.max(0, (lead.s - c.s) * S.BASE).toFixed(1)}`;
      $('#tower').innerHTML = ord.map((c, i) => `<div class="${c.mine ? 'mine' : ''}${c.me ? ' me' : ''}" style="--c:${Art.COLORS[c.code][0]}"><span>${i + 1}</span><i style="background:${Art.COLORS[c.code][0]}"></i><span>${S.TAG[c.code] || c.code}</span><em class="${c.tyre}">${c.tyre}</em><span>${gap(c)}</span>${c.pen ? `<q>+${c.pen}s</q>` : !c.mine && c.calm < 40 && !c.out && !c.fin ? `<q>${calmed[c.code] ? 'shaken' : 'angry'}</q>` : ''}</div>`).join('');
      { const m = mark[r.cur0], c = car(r.cur0); if (m && c && !c.out) { const u = m.up && car(m.up[0]), g = u && !u.out ? (u.s - c.s) * S.BASE : null, w = Math.round(c.wear - m.wear), p = $('#paid'); p.className = 'paid now'; p.innerHTML = `<b>${FN[r.cur0]}, ${NAME[m.call] || m.call}</b> since you called it: ${g !== null ? `gap to ${fst(m.up[0])} ${m.up[1].toFixed(1)} to <b class="${g < m.up[1] - .05 ? 'up' : g > m.up[1] + .05 ? 'dn' : ''}">${g.toFixed(1)}</b>, ` : ''}tyres ${Math.round(m.wear)}% to <b>${Math.round(c.wear)}%</b>, engine ${Math.round(m.temp)}° to <b class="${c.temp > S.HOT ? 'dn' : ''}">${Math.round(c.temp)}°</b>`; } }
      { const at = ord.findIndex(c => c.code === r.cur0), from = Math.max(0, Math.min(ord.length - 3, at - 1)), m = ord[at]; $('#near3').innerHTML = ord.slice(from, from + 3).map((c, i) => { const d = (m.s - c.s) * S.BASE, me_ = c === m; return `<div class="${me_ ? 'me' : d < 0 ? 'up' : 'dn'}" style="--c:${Art.COLORS[c.code][0]}"><b>${from + i + 1}</b><i></i><span>${fst(c.code)}</span><em>${me_ ? '' : c.out ? 'Out' : c.pitT > 0 ? 'Pit' : c.fin || m.fin ? '' : Math.abs(d).toFixed(1)}</em>${me_ || c.out || c.pitT > 0 || m.fin ? '' : (v => v === null || Math.abs(v) < .04 ? '<q>steady</q>' : (d < 0 ? v > 0 : v < 0) ? `<q class="g">${d < 0 ? 'closer' : 'further'} ${Math.abs(v).toFixed(1)}</q>` : `<q class="b">${d < 0 ? 'further' : 'closer'} ${Math.abs(v).toFixed(1)}</q>`)(Coach.closing(hist[m.code] || [], d < 0 ? 'up' : 'back', c.code, Math.abs(d), m.s))}</div>`; }).join(''); }
      $('#lap').textContent = `Lap ${S.clamp(Math.floor(lead.s) + 1, 1, S.LAPS)}/${S.LAPS}`; $('#sky').textContent = r.sc ? 'Safety car' : r.rain ? 'Raining' : r.dried ? 'Drying' : r.rainRolled ? 'Dry' : `${G.forecast}% rain, laps ${r.window[0]}-${r.window[1]}`;
      Art.mini($('#mini'), r, S.rejoin(r, me())); { const q = S.sectionAt(me().s), key = q.name + r.rain; if ($('#road')._k !== key) { $('#road')._k = key; $('#road').style.setProperty('--c', Art.SCOL[q.type]); $('#road').innerHTML = `<b>${q.name}</b>${q.type === 'canal' && r.rain ? 'Flooded' : ROAD[q.type][0]}`; } }
      for (const code of TEAM) S.as(r, code, () => {
        const el = pw[code], c = car(code), off = c.out || c.fin; el.classList.toggle('sel', code === r.cur0); el.classList.toggle('off', !!off);
        const mo = S.moment(r), f = FEEL[mo || S.mood(r)]; el.querySelector('.pwn em').innerHTML = `${c.out ? (c.out === 'Disqualified' ? c.out : `${c.out} failure`) : c.fin ? 'Finished' : c.pitT > 0 ? 'In the pits' : losing(c) ? `<b class="loss">${losing(c)}</b>` : c.pit ? 'Boxing this lap' : S.foeNear(r, c) ? `<b class="loss">Only sees ${sur(S.foeNear(r, c).code)}</b>` : f || 'Settled'} · Trust ${r.trust}`; el.querySelector('.pwn em').className = mo;
        el.querySelector('.pwp').textContent = c.out ? 'OUT' : `P${ord.indexOf(c) + 1}`;
        el.querySelector('.pwg').innerHTML = Coach.board(r, hist[code]).map(([k, v, n, tone]) => `<div class="${tone || ''}"><dt>${k}</dt><dd>${v}</dd><small>${n}</small></div>`).join('');
        { const q = Coach.readLaps(r, c), t = `<div class="lhr"><p class="lh">${q.head}</p>${Coach.secBars(r, c)}</div><p>${q.say}</p>`, w = el.querySelector('.pwl'); if (w._t !== t) { w._t = t; w.innerHTML = t; w.className = `pwl ${q.tone}`; } }
        { const bx = el.querySelector('.swp'); if (bx) { el.querySelectorAll('[data-mv]').forEach(b => { const k = c.kit[+b.dataset.mv]; if (b.dataset.c !== k) { b.dataset.c = k; b.querySelector('b').textContent = mvName(k, code); } }); const can = !off && !c.swd && !c.swq && (c.pit || c.pitT > 0), bench = can ? Loadout.known(G, pid(code)).filter(k => !c.kit.includes(k)) : [], h = bench.length ? `<p>${swp[code] ? 'Now press the move to drop' : 'Pit stop: swap one in?'}</p>${bench.map(k => `<button data-w="${k}" aria-pressed="${swp[code] === k}"><b>${mvName(k, code)}</b></button>`).join('')}` : ''; if (!bench.length) swp[code] = ''; if (bx._t !== h) { bx._t = h; bx.innerHTML = h; bx.hidden = !h; } } }
        el.querySelectorAll('[data-c]').forEach(b => { const k = b.dataset.c, q = S.obeyChance(r, k), full = over[code]; b.setAttribute('aria-pressed', k === c.mode || k === c.margin || k === c.line || k === 'pit' + c.pit); const rd = k in S.MOVES && S.moveReady(r, c, k), wt = k in S.MOVES && c.mq === k; b.disabled = !!off || (k === 'swap' && !S.canSwap(r)) || (k in S.MOVES && !swp[code] && !rd && !wt && !S.canWait(r, c, k)); if (k in S.MOVES) { b.classList.toggle('live', rd && !off && !swp[code]); b.classList.toggle('wait', wt); b.classList.toggle('drop', !!swp[code]); } if (k === 'cutback') b.setAttribute('aria-pressed', c.cb > c.s); if (k === 'door') b.setAttribute('aria-pressed', c.guard > 0); if (k === 'brake') b.setAttribute('aria-pressed', c.arb > 0); if (k === 'slide') b.setAttribute('aria-pressed', c.arm > 0); if (k === 'help') b.setAttribute('aria-pressed', c.help > 0); b.querySelector('small').textContent = k in S.MOVES && !off && !rd ? wt ? 'Waiting' : c.mv > c.s && !S.canWait(r, c, k) ? 'Resting' : Loadout.MV[k].need : k in S.MOVES && rd && !off ? `${S.linked(c, k) ? 'Combo!' : 'Now!'} ${q}%` : full ? '100%' : `${q}%`; { const x = off ? null : effect(c, k), e = b.querySelector('.ef'), t = x ? `<u>${x[0]}</u>${x[1] ? `<s>${x[1]}</s>` : ''}` : ''; if (e && e._t !== t) { e._t = t; e.innerHTML = t; } } b.style.setProperty('--p', `${full ? 100 : q}%`); b.style.setProperty('--k', full || q >= 65 ? 'var(--teal)' : q >= 45 ? 'var(--amber)' : '#ff8d7a'); });
        { const h = el.querySelector('.hd'), v = Math.round(c.calm); h.className = `hd ${v < 22 ? 'red' : v < 42 ? 'hot' : v > 84 ? 'zone' : ''}`; h.firstChild.textContent = `${S.head(c)} ${v}%`; h.querySelector('i').style.width = `${v}%`; const bb = el.querySelector('[data-b]'); { const x = off ? null : effect(c, 'boost'); bb.querySelector('.ef').innerHTML = x ? `<u>${x[0]}</u>` : ''; } bb.disabled = !!off || c.bat < S.BOOST || c.boost > 0 || !!r.sc; bb.setAttribute('aria-pressed', c.boost > 0); bb.querySelector('small').textContent = c.boost > 0 ? `${c.boost.toFixed(0)}s` : `${Math.round(c.bat)}%`; }
        { const g = el.querySelector('[data-sig]'); if (g) { const q = Loadout.spec(G, sid(d_(code))); const rd = !off && S.sigReady(r, c); g.disabled = !!off || !!c.sig; g.classList.toggle('live', rd); g.classList.toggle('wait', !!c.sq && !rd); g.querySelector('small').textContent = c.sig ? 'Used' : c.sq && !rd ? 'Waiting' : !rd ? { strike: 'Get closer', trap: 'Needs a chaser', shield: 'Needs a chaser' }[q.sig.kind] || 'Wait' : 'Now'; } }
        { const j = S.rejoin(r, c), n = el.querySelector('.rj:not(.mvx):not(.sigx)'), t = off || c.pitT > 0 ? '' : `Stop now: rejoin <b>P${j.pos}</b>, ${j.gap < 1 ? `<i class="dn">stuck ${j.gap.toFixed(1)}s behind ${sur(j.up)}</i>` : j.gap > 20 ? '<i class="up">clear road</i>' : `<i class="up">${j.gap.toFixed(1)}s of clear road</i>`}`; if (n._t !== t) { n._t = t; n.innerHTML = t && `${t}<small>% is how likely they are to obey</small>`; } }
        const w = S.talkWait(r); el.querySelectorAll('[data-t]').forEach(b => { b.disabled = !!off || w > 0; }); const o = el.querySelector('[data-o]'); o.disabled = !!off || !r.override; o.setAttribute('aria-pressed', over[code]); o.querySelector('small').textContent = !r.override ? 'Used' : over[code] ? 'Pick a call' : '1 left';
      });
    }

    // Quick calls: a driver asks, the facts set the odds. With the timer on, the clock runs.
    let clock = 0, full = 1, tick = 0;
    function snap() {
      const k = r.call, d = SIMOF[k.code], first = FN[k.code], q = QUICK[k.id], n = k.him ? sur(k.him) : '', box = $('#snap'); full = clock = q.t; tick = 0; S.focus(r, k.code); paint();
      box.innerHTML = `<div class="fuse"><i></i></div><div class="snapin"><div class="who">${Art.face(d, first)}<div><h3 id="snapH">${q.head}</h3><p><b>${first}</b> ${q[d](n)}</p>${k.him && SCOUT[k.him] ? `<p class="scout">${n}: ${SCOUT[k.him]}</p>` : ''}</div><b class="secs" id="secs"></b></div>
<dl>${q.facts(k.facts, n).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div class="opts">${q.a.map(([v, t, x], i) => opt(v, t, x, `Key ${i + 1}`)).join('')}</div></div>`;
      box.hidden = false; box.onclick = e => { const b = e.target.closest('.opt'); if (b && r.call) { const v = b.dataset.v; if (['gap', 'lunge', 'restart'].includes(k.id)) G.hab[v === 'go' || v === 'jump' ? 'a' : 'w']++; if (k.id === 'defend') G.hab[v === 'cover' ? 'b' : 'w']++; S.choose(r, v); shut(); } }; beep(880, .12, .06); Snd.say(first, q[d](n), true);
    }
    const shut = () => { $('#snap').hidden = true; };
    function fuse(dt) {
      if (!r.call) return; if ($('#snap').hidden) { snap(); $('#secs').textContent = timed ? full : ''; $('#snap .fuse').hidden = !timed; } if (!timed) return; clock -= dt; held = Math.max(held, 1); $('#snap .fuse i').style.width = `${Math.max(0, clock / full * 100)}%`; const s = Math.max(0, Math.ceil(clock));
      if (s !== tick) { tick = s; $('#secs').textContent = s; $('#snap').classList.toggle('hot', s <= 3); if (s <= 3 && s > 0) beep(660, .06, .05); }
      if (clock <= 0) { S.choose(r, ''); shut(); }
    }
    /* Pops' moments. The race freezes. The board shows the real numbers, Pops says what he sees, you decide, then the replays mark it. */
    function coach() {
      if (card || r.call || r.ask || r.over || r.sc) return; const lead = S.order(r)[0].s, B = BUDGET[G.st.stops || 'few'], free = lead - Math.max(cardAt, r.stopAt || 0) >= B.gap && cardN < B.pops; if (wait && lead - wait.at > 1.1) hush_(); if (wait && !free) return; if (!free && lead - lastLive < 1.6) return;
      for (const code of TEAM) {
        const c0 = car(code); if (!alive(code) || c0.pitT > 0 || c0.pit || c0.s - lastCard[code] < 0.95) continue;
        const c = S.as(r, code, () => Coach.signal(r, hist[code], asked[code])); if (!c) continue;
        lastCard[code] = c0.s; asked[code][c.id] = c0.s; if (!free || (B.pops < 3 && !BIG_[c.id])) { if (!wait) { wait = { c, code, at: lead }; live(c, code); } return; }
        cardN++; stopFor(c, code, lead); return;
      }
    }
    // Pops keeps the smaller questions to himself until you want them.
    const hush_ = () => { wait = null; $('#askp').hidden = true; };
    /* Pops talks while the race runs. He says what the number means, you pick, and the replays mark it quietly for the debrief.
       As you get a model right he says less: first the read and what he'd do, then only the read, then only the numbers. */
    let lastLive = -9; const plain = t => t.replace(/<[^>]*>/g, '');
    function live(c, code) {
      const box = $('#askp'), lead = S.order(r)[0].s, lv = Coach.said(c), slip = c.wrong !== undefined && Math.random() < Coach.API.slip, v = slip ? c.wrong : c.real, text = S.as(r, code, () => Coach.read(r, hist[code], c, v)), snap = S.clone(r), sum = {}, N = 24; snap.ask = snap.call = null; lastLive = lead; let pickd = null, best = '';
      const keep = c.facts.slice(0, 3);
      const draw = tip => { box.innerHTML = `<div class="lh_">${Art.face(gone() ? 'jade' : 'dot', PN())}<p><b>${lv < 6 ? `${PN()} on ${FN[code]}:` : `${FN[code]}, your read:`}</b> ${lv < 6 ? text : c.ask}${tip ? ` <i>${tip}</i>` : ''}</p></div><p class="lb_">${keep.map(([a, b]) => `${a} <b>${b}</b>`).join('<u></u>')}</p><div class="lo_">${c.options.map(([k, t], i) => `<button data-lv="${k}"><b>${t}</b><kbd>${i + 1}</kbd></button>`).join('')}<button data-lv="?" class="th_"><b>Stop and think</b><kbd>P</kbd></button></div>`; };
      draw(''); box.hidden = false; beep(760, .07, .035); if (lv < 6) Snd.say(PN(), text);
      const todo = []; for (let i = 0; i < N; i += 2) for (const [k] of c.options) todo.push([k, i]); const score = () => { const val = k => S.stats(sum[k]).m, o = c.options.map(x => x[0]).sort((a, b) => val(a) - val(b)), tie = (a, b) => { const d = S.stats(sum[a].map((x, i) => x - sum[b][i])); return d.m <= Math.max(.25, 1.3 * d.se); }; return { val, o, tie }; };
      const mark_ = () => { if (!pickd || todo.length) return; const q = score(), right = q.tie(pickd, q.o[0]); Coach.note(c.model, right); if (slip) Coach.caught(pickd !== c.bad); G.signals.push({ code, right, slip, live: 1, lap: Math.floor(snap.cars.find(x => x.code === code).s) + 1, c, pick: pickd, best: q.o[0], flat: c.options.every(o => q.tie(o[0], q.o[0])), vals: c.options.map(([k, t]) => [t, q.val(k), k === pickd]) }); };
      const work = () => { if (!box.isConnected || r.over && !pickd) return; const until = performance.now() + 7; while (todo.length && performance.now() < until) { const [k, i] = todo.shift(); (sum[k] = sum[k] || []).push(...S.tryOut(snap, code, k, 2, i)); } if (todo.length) { setTimeout(work, 45); return; } if (pickd) mark_(); else if (lv < 3 && wait && wait.c === c) { best = slip ? c.bad : score().o[0]; draw(`I'd ${{ push: 'push', hold: 'hold', save: 'save', attack: 'attack', block: 'shut the door', early: 'turn in early', mid: 'keep the normal line', late: 'turn in late', safe: 'calm it down' }[best] || 'stop'}.`); } };
      box.onclick = e => { const b = e.target.closest('[data-lv]'); if (!b || paused || r.ask || r.call || card) return; const k = b.dataset.lv; if (k === '?') { think(); return; } if (!alive(code) || car(code).pitT > 0) { hush_(); return; } pickd = k; hush_(); if (r.cur !== code) select(code); const res = give(code, k), q = car(code); if (res.ok && !k.startsWith('pit') && !(k in S.MARGIN) && !(k in S.LINES)) q.modeEnd = q.s + 2; mark_(); };
      setTimeout(work, 120);
    }
    function stopFor(c, code, lead) { hush_(); if (film) wrap(); card = c; cardAt = r.stopAt = lead; S.focus(r, code); setRate(1); paint(); open(c, code); }
    const think = () => { if (!wait || card || r.call || r.ask || r.over) return; const c = S.as(r, wait.code, () => Coach.signal(r, hist[wait.code], {})), w = wait; if (!alive(w.code) || car(w.code).pitT > 0) { hush_(); return; } stopFor(c && c.id === w.c.id ? c : w.c, w.code, S.order(r)[0].s); };
    function open(c, code) {
      const box = $('#coach'), mine_ = !skill() || skill().race.includes(c.model), drill = mine_ && (Coach.book()[c.model]?.right || 0) >= 2, snap = S.clone(r), sum = {}, N = 40; let named = null, adv = null, picked = null; snap.ask = null; const rd = !drill && S.as(r, code, () => Coach.read(r, hist[code], c, c.real));
      const facts = `<dl class="facts">${c.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`, choices = list => `<div class="opts">${list.map(([v, t], i) => `<button class="opt" data-v="${v}"><strong>${t}<small class="key">Key ${i + 1}</small></strong></button>`).join('')}</div>`;
      const label = v => c.options.find(o => o[0] === v)[1], val = v => S.stats(sum[v]).m, best = () => c.options.map(o => o[0]).sort((a, b) => val(a) - val(b))[0];
      // Close means the gap is smaller than the replays can be sure of.
      const tie = (a, b) => { const d = S.stats(sum[a].map((x, i) => x - sum[b][i])); return d.m <= Math.max(.25, 1.3 * d.se); };
      const decide = () => {
        box.innerHTML = `<div class="moment"><h2>${c.ask}</h2>${rd ? `<p class="rdl">${rd}</p>` : ''}${facts}<div class="pops">${Art.face(gone() ? 'jade' : 'dot', PN())}<p id="popsays"><b>${PN()}</b> ${adv ? adv.text : 'Hold on. Squinting at the gauge.'}</p></div>${choices(c.options)}<p class="sub">Your call holds ${c.id === 'apex' ? 'until you change it' : 'for two laps'}. Pops sometimes misreads a gauge, so check his number.</p></div>`;
        box.onclick = e => { const b = e.target.closest('.opt'); if (!b || !adv || picked) return; picked = b.dataset.v; box.innerHTML = `<div class="moment"><h2>${label(picked)}. How sure are you that's the best option?</h2>${facts}<div class="opts">${[[50, 'Coin flip'], [70, 'Leaning'], [90, 'Nearly certain']].map(([p, t], i) => `<button class="opt" data-p="${p}"><strong>${p}%<small class="key">Key ${i + 1}</small></strong><span>${t}</span></button>`).join('')}</div></div>`; box.onclick = q => { const z = q.target.closest('[data-p]'); if (z) reveal(+z.dataset.p); }; };
      };
      // Work through the replays in small bites so the page never freezes.
      const todo = []; for (let i = 0; i < N; i += 5) for (const [v] of c.options) todo.push([v, i]);
      const work = () => {
        if (!box.isConnected) return; const until = performance.now() + 24; while (todo.length && performance.now() < until) { const [v, i] = todo.shift(); (sum[v] = sum[v] || []).push(...S.tryOut(snap, code, v, 5, i)); }
        if (todo.length) { setTimeout(work, 0); return; } adv = Coach.advise(c, best()); const p = $('#popsays'); if (p) p.innerHTML = `<b>Pops</b> ${adv.text}`; Snd.say('Pops', adv.text, true);
      };
      const reveal = p => {
        const b = best(), right = tie(picked, b), flat = c.options.every(o => tie(o[0], b)); Coach.note(c.model, right); Coach.sure(p, right); if (adv.slip) Coach.caught(picked !== adv.pick); G.signals.push({ code, right, slip: adv.slip });
        box.innerHTML = `<div class="moment"><h2 class="${right ? 'yes' : 'no'}">${flat ? 'Too close to matter.' : right ? (picked === b ? 'Good call.' : 'Good enough.') : `${label(b)} was better.`}</h2>
<div class="alts">${c.options.map(([v, t]) => `<div class="${v === b ? 'best' : ''}${v === picked ? ' mine' : ''}"><span>${t}</span><b>P${val(v).toFixed(1)}</b><small>${[v === picked ? 'Your pick' : '', v === b && !flat ? 'Best' : ''].filter(Boolean).join(' · ') || '&nbsp;'}</small></div>`).join('')}</div><p class="sub">Average finish for ${FN[code]} over ${N} replays from this moment.</p>
${adv.slip ? `<p class="slip"><b>${picked !== adv.pick ? 'You caught it.' : 'Pops misread it.'}</b> He said ${adv.said}. The board said ${adv.truth}. Advice is only as good as the number under it.</p>` : ''}
${mine_ ? `<p class="model"><small>This is the skill${named === false ? ', you named a different one' : ''}</small>${skill() ? skill().name : c.model}</p>` : ''}<p>${c.why}</p>${!mine_ ? '' : (Coach.book()[c.model]?.right || 0) >= 2 ? `<p class="habit fails"><b>When this model fails:</b> ${Coach.FAILS[c.model]}</p>` : `<p class="habit"><b>On track:</b> ${c.habit}</p>`}${mine_ ? `<p class="habit off"><b>Off track:</b> ${Coach.LIFE[c.model]}</p>` : ''}<div class="row"><button class="go" data-do="1">${label(picked)}, carry on</button></div></div>`;
        box.onclick = e => { if (!e.target.closest('[data-do]')) return; box.hidden = true; card = null; const res = give(code, picked), k = car(code); if (res.ok && !picked.startsWith('pit') && !(picked in S.MARGIN) && !(picked in S.LINES)) k.modeEnd = k.s + 2; }; box.querySelector('[data-do]').focus();
      };
      if (drill) { box.innerHTML = `<div class="moment"><h2>${c.ask}</h2>${facts}<p><b>You've handled this before. Which model fits?</b></p>${choices(Coach.quiz(c.model).map(m => [m, m]))}</div>`; box.onclick = e => { const b = e.target.closest('.opt'); if (b) { named = b.dataset.v === c.model; decide(); } }; } else decide();
      box.hidden = false; beep(880, .12, .06); setTimeout(work, 30);
    }
    /* Team calls stop the clock. One crew, two cars: you can bring in both, one, or neither. */
    function ask() {
      const id = r.ask, box = $('#ask'), snap = S.clone(r), on_ = TEAM.filter(alive), worn = on_.map(k => `${FN[k]} is P${S.posOf(r, car(k))} on tyres ${Math.round(car(k).wear)}% worn`).join('. '); let q, a, tyre = '';
      if (!on_.length) { r.ask = null; return; }
      if (id === 'rook') {
        const left = Math.max(1, Math.round(S.LAPS - S.order(r)[0].s)); q = `${left === 1 ? 'One lap' : `${left} laps`} to go. My car's P${S.posOf(r, car('LYL'))}. Finish both of yours behind it and your ${money(G.debt)} disappears tonight. One lift, one corner. Who'd ever know?`;
        a = [['deal', 'Take the deal', "Your debt is cleared if both cars finish behind his. It's 50/50 that your drivers find out."], ['', 'Tell him no', 'You keep the debt, and your name.']];
      } else if (id === 'stage') {
        const see = Math.round(S.seen(r) * 100), w = Object.fromEntries(on_.map(k => [k, S.will(r, k)])), other = k => FN[k === 'REI' ? 'BRO' : 'REI'];
        q = `Walls get scraped, on nights like this. If one of yours scraped one now, the field would bunch up and the other would have a free stop. ${G.debt >= 30 ? `I'd take ${money(30)} off your account.` : `There would be ${money(30)} in it for you.`} Maintenance, let's call it.`;
        a = [...on_.filter(k => w[k] >= 20).map(k => [k, `Ask ${FN[k]} to crash`, `${w[k]}% chance ${pr(SIMOF[k])[0]} agrees.${G.st.drv[sid(SIMOF[k])].deep ? (whoIs(SIMOF[k]).hook ? ' In deeper since the last one.' : ' Hated the last one.') : ''} If so, ${pr(SIMOF[k])[0]} loses about 4 seconds and ${other(k)} gains. ${see}% chance the stewards see it and throw ${FN[k]} out. A no costs you trust.`]), ['', 'Tell him no', `You race clean. Crane has a driver out here too, and he may use him.${on_.filter(k => w[k] < 20).map(k => ` ${FN[k]} would never agree.`).join('')}`]];
      } else if (id === 'aim') {
        const k = r.aim.on, n = sur(r.aim.by), p = o => Math.round(S.dodge(r, k, o) * 100), he = pr(SIMOF[k])[1];
        q = `${n} isn't racing ${FN[k]}. He's aiming at ${he}. What do we do?`;
        a = [['room', 'Leave him room', `${p('room')}% to dodge. Costs half a second.`], ['let', 'Let him go', `${p('let')}% to dodge. Costs a second and probably the place.`], ['', 'Hold your line', `${p('')}% to dodge. Costs nothing if it works.`], ['turn', 'Tempt him, then move', `${p('turn')}% to dodge. If it works, he crashes alone and loses about 8 seconds. If not, it's a big hit.`]];
      } else {
        tyre = id === 'rain' || r.rain ? 'pitW' : 'pitS'; const n = id === 'rain' ? 'wets' : r.rain ? 'fresh wets' : 'fresh softs';
        q = id === 'rain' ? `Radar says ${r.forecast}%, inside the next lap. Box now and we're ready first. If it stays dry, we've thrown a stop away. ${on_.map(k => `${FN[k]} is ${{ Strong: 'good', Weak: 'poor', Average: 'average' }[People.wetWord(sid(SIMOF[k]))]} in the wet`).join(', ')}. ${worn}.` : `Safety car. Everyone's bunched up, so a stop is cheap on time but costs places. ${worn}.`;
        a = on_.length > 1 ? [['both', `Both in for ${n}`, 'All in. The second car waits for the crew.'], ...on_.map(k => [k, `Only ${FN[k]}`, `Split the risk. ${FN[k === 'REI' ? 'BRO' : 'REI']} stays out.`]), ['', 'Both stay out', id === 'rain' ? 'All in on dry.' : 'Keep your places, on the tyres you have.']] : [[on_[0], `${FN[on_[0]]} in for ${n}`, 'Pay for the stop now.'], ['', 'Stay out', 'Keep going as you are.']];
      }
      const odds = v => { const l = v === 'both' ? on_ : TEAM.includes(v) ? [v] : []; return l.length ? ` ${l.map(k => `${FN[k]} is ${S.as(r, k, () => S.obeyChance(r, tyre))}% likely to listen`).join(', ')}.` : ''; }, canO = !['rook', 'stage', 'aim'].includes(id) && on_.some(k => S.as(r, k, () => r.override));
      box.innerHTML = `<div>${talk(id === 'rook' || id === 'stage' ? 'rook' : 'dot', q)}${id === 'aim' ? `<dl class="facts">${driverFacts(SIMOF[r.aim.on]).filter(x => /overtak|aware|corner/i.test(x[0])).map(([x, y]) => `<div><dt>${FN[r.aim.on]}: ${x}</dt><dd>${y}</dd></div>`).join('')}<div><dt>Composure</dt><dd>${Math.round(car(r.aim.on).calm)}%</dd></div></dl>` : ''}<div class="opts">${a.map(([v, t, s], i) => opt(v, t, s + (tyre ? odds(v) : ''), `Key ${i + 1}`)).join('')}</div>${canO ? '<label class="row"><input type="checkbox" id="useover" style="width:22px;height:22px;accent-color:#f0432b"> Use my override on anyone I call in</label>' : ''}</div>`;
      box.hidden = false; box.querySelector('button').focus(); Snd.say(id === 'rook' || id === 'stage' ? 'Crane' : 'Pops', q, true);
      box.onclick = e => {
        const b = e.target.closest('.opt'); if (!b) return; const v = b.dataset.v, force = !!$('#useover')?.checked, rec = { id, pick: v, snap, tyre, raining: r.rain, on: on_, refused: [] }; box.hidden = true; r.ask = null; G.decisions.push(rec);
        if (id === 'rook') { G.deal = v === 'deal'; if (G.deal) { say('Crane', 'Sensible. I always said you were sensible.'); say('Pops', "I didn't hear that. If you mean it, you'll have to slow them yourself."); } else say('Crane', "Pity. I'll see you at the board meeting."); return; }
        if (id === 'stage') { if (v) S.stage(r, v); else { S.refuse(r); say('Crane', "Pity. Mind how you go. The surface is worn out there."); G.dirt = { no: 1 }; const L_ = G.st.drv.leon; if (L_ && L_.deep && Object.values(T_().seat).includes('leon')) { L_.deep--; L_.loyalty = Math.min(100, L_.loyalty + 6); say('Leon', 'Heard that. Thank you.'); } } return; }
        if (id === 'aim') { S.focus(r, r.aim.on); S.dive(r, v); return; }
        const inn = v === 'both' ? on_ : v ? [v] : []; for (const k of inn) if (!give(k, tyre, force).ok) rec.refused.push(FN[k]); if (!inn.length) say('Pops', 'Copy. Staying out.');
      };
    }
    // The director: in auto, the camera goes to whatever is worth watching. Your own fights come first.
    let shot = null, rest = 0, crash = null, flash = 0, flashT = '';
    /* The film director. Most of the race is seen from above, so you can think. When something is decided, the camera drops to the road for a few seconds. */
    // Always from behind, so ahead on the road is further up the screen. Two sides, no drifting.
    const ANGLES = [[2.72, .5, 0], [3.56, .5, 0]];
    function roll(a, b, secs, text) {
      if (calm || camMode || reel > 0 || film || rate > 2 || r.call || r.sc || r.ask || !car(a) || car(a).pitT > 0 || (b && car(b).pitT > 0)) return; const [yaw, pitch, pan] = ANGLES[angle++ % ANGLES.length], p = S.posOf(r, car(a)); film = { a, b, yaw, pitch, pan, t: 0, dur: secs }; reel = S.order(r)[0].s > S.LAPS - 1 ? 9 : 24;
      const n = k => FN[k] || sur(k), q = b && Math.min(p, S.posOf(r, car(b))); $('#cine').innerHTML = `<p>${b ? `<b style="--c:${Art.COLORS[a][0]}">${n(a)}</b> against <b style="--c:${Art.COLORS[b][0]}">${n(b)}</b> for P${q}` : `<b style="--c:${Art.COLORS[a][0]}">${n(a)}</b>`}</p>`; host.classList.add('film'); film.n = { [a]: n(a), [b]: b && n(b) }; Snd.fx('whoosh'); if (text) note_(text, secs);
    }
    const wrap = () => { film = null; host.classList.remove('film'); };
    const cut = (who, secs, text) => { shot = { who, left: secs, text }; rest = secs + 5; };
    // Time a mistake is still costing, and why. Without this the car just looks broken.
    const why = {}, losing = c => c.slip < -.003 && !c.out && !c.fin && c.pitT <= 0 ? `${why[c.code] || 'Slowed down'}: ${(-c.slip * S.BASE).toFixed(1)}s still to lose` : '';
    function direct(dt) {
      const m = me(); if (powT > 0 && (powT -= dt) <= 0) $('#pow').hidden = true; moveL -= dt; rest -= dt; flash -= dt; if (shot && (shot.left -= dt) <= 0) shot = null; if (m.duel && !r.sc) held = Math.max(held, 1.5);
      const mine = held > 0 || (m.duel && !r.sc) || m.s > S.LAPS - .6;
      if (!shot && !mine && rest <= 0 && !r.sc && camMode === 0) { const ord = S.order(r), i = ord.findIndex(c => c.pass > 2.2 && !c.me && !c.fin), c = ord[i], a = ord[i - 1]; if (c && a && !a.me) cut(c.code, 3.2, `${sur(c.code)} goes for ${sur(a.code)}`); }
      const big = shot && (shot.who === 'crash' || !mine), n = $('#shot'), text = r.call ? QUICK[r.call.id].shot(r.call.him ? sur(r.call.him) : '') : flash > 0 ? flashT : camMode ? '' : big ? shot.text : m.pitT > 0 ? '' : losing(m) ? losing(m) : moveL > 0 ? moveT : m.pass > 0 ? `${FN[m.code]} makes a pass` : m.duel && !r.sc ? 'Wheel to wheel' : '';
      n.hidden = !text; if (text && n.textContent !== text) n.textContent = text; if (film) { const l = $('#cine p'); if (l && text && l._t !== text) { l._t = text; l.textContent = text; } } reel -= dt; if (film && ((film.t += dt) > film.dur || camMode || r.sc || car(film.a).pitT > 0)) wrap(); return { film, focus: camMode === 0 && big ? shot.who : m.code, close: camMode === 2 || (camMode === 0 && !!(big || mine)) };
    }
    const toldP = {}, byParts = e => {
      const a = car(e.by), b = car(e.on); if (!a || !b || !a.fit || !b.fit || toldP[e.by]) return ''; const q = S.sectionAt(b.s).type, d = b.fit[q] - a.fit[q], p = Rivals.parts(G)[e.by]; if (d < .12 || !p) return '';
      const k = { speed: ['turbo', 'engine'], tight: ['gearbox', 'weight', 'brakes'], sweep: ['weight'], cobble: ['weight'], canal: ['engine'] }[q].find(x => p[x] > (G.partsBy[SIMOF[e.on]][x] || 0)); if (!k) return ''; toldP[e.by] = 1; return ` That's their ${{ engine: 'bigger engine', turbo: 'bigger turbo', gearbox: 'better gearbox', weight: 'lighter car', brakes: 'better brakes' }[k]}, not your call.`;
    };
    const MOVE = { slide: (a) => `${a} slides it in`, round: (a, b) => `${a} steers round ${b}`, slip: (a, b) => `${a} tows up and pulls out on ${b}`, dive: (a, b) => `${a} dives inside ${b}`, outside: (a, b) => `${a} goes round the outside of ${b}`, switch: (a, b) => `${a} cuts back under ${b}`, cover: (a, b) => `${b} shuts the door on ${a}`, look: (a, b) => `${a} has a look at ${b}`, lock: (a, b) => `${a} locks up behind ${b}` };
    const ERR = { lock: ['Locked a wheel', n => `${n} locks up`], wide: ['Ran wide', n => `${n} runs wide`], snap: ['Lost the rear', n => `${n} catches a slide`] }, OOPS = OOPS_;
    let moveT = '', moveL = 0;
    // The car in front says how it will answer, and why.
    const DEF = { cover: (a, b, e) => `${a} shuts the door on ${b}`, hold: (a, b, e) => e.grudge >= 2 ? `${a} hasn't forgotten. No room for ${b}` : e.angry ? `${a} is angry and won't give an inch` : `${a} holds on, side by side with ${b}`, cut: (a, b) => `${a} waits to cut back under ${b}`, yield: (a, b) => `${a} lets ${b} go to save the tyres` };
    const note_ = (t, l) => { moveT = t; moveL = l; };
    function events() {
      const told = {};
      for (const e of r.ev.splice(0)) {
        if (e.k === 'err') errs[e.code] = (errs[e.code] || 0) + 1;
        if (e.k === 'err' && calmed[e.code] && !FN[e.code] && !(calmed[e.code].told > 1)) { calmed[e.code].told = (calmed[e.code].told || 0) + 1; note_(`${sur(e.code)} makes a mistake. That story is in his head`.replace('his head', `${{ she: 'her', he: 'his', they: 'their' }[(People.D[pid(e.code)] || {}).p] || 'his'} head`), 3); }
        if (e.k === 'dive' && !e.ok) mom(e.by, e.on, `${Rivals.first(pid(e.by))} aimed at ${Rivals.first(pid(e.on))}, and didn't miss.`, 1); if (e.k === 'touch') mom(e.by, e.on, `${Rivals.first(pid(e.by))} ran into ${Rivals.first(pid(e.on))}.`, 1); if (e.k === 'sig' && e.ok && e.on) mom(e.by, e.on, `${Rivals.first(pid(e.by))} did ${e.name} to ${Rivals.first(pid(e.on))}.`); if (e.k === 'pass' && !e.team && S.order(r)[0].s > S.LAPS - 2) mom(e.by, e.on, `${Rivals.first(pid(e.by))} took the place from ${Rivals.first(pid(e.on))} near the end.`);
        if (e.k === 'plan') {
          const w = e.when === 'up', set = w ? Rivals.DO : Rivals.GUARD, h = sur(e.on), n = FN[e.by];
          if (e.st === 'on') { note_(`Plan: ${n}, ${set[e.do][0].toLowerCase()}`, 3); say(n, bold(SIMOF[e.by]) ? any('pn', [`That's ${h}. Doing the thing.`, `${h}. I read your notes. Watch.`]) : any('pn', [`Behind ${h}. Doing what we said.`, `${h}, as planned.`])); if (e.by === r.cur) held = 4; }
          else if (e.st === 'ok') { const lk = w && (r.crack || {})[e.on] !== S.PLANS[e.do]; star(e.by, lk ? 'It worked, but by luck' : w ? 'Your plan worked' : 'You saw it coming', w ? { stick: `${h} cracks`, bluff: `${h} buys it`, wait: `${h} has no tyres left`, dive: `${n} goes in late`, outside: `${n} goes round the outside` }[e.do] : { cutback: `${h} goes too deep`, away: `${h} gets no tow`, shut: `No way past for ${h}` }[e.do], lk ? `That is not ${h}'s weakness` : 'Your notes were right'); G.star = 1; if (!film) { reel = 0; roll(e.by, e.on, 4); } slow = 1.4; say(PN(), lk ? `Got away with that one. Don't write it down.` : any('pk', [`That's reading people. Not cars. People.`, `You knew that before the lights went out.`])); if (hated(e.by, e.on)) chat(e.on, 'err', n); Snd.fx('roar'); }
          else { const un = (w ? r.crack || {} : r.style || {})[e.on] === (w ? S.PLANS : S.GUARDS)[e.do]; note_(un ? `Right idea about ${h}. It didn't come off` : `Plan failed: ${h} isn't like that`, 3.4); say(PN(), un ? `That was the right read. Bad luck, not bad thinking.` : any('pf', [`${h} didn't blink. Cross that one out.`, `Wrong about ${h}. Now you know something.`])); beep(150, .35, .08); }
          paint(); continue;
        }
        if (e.k === 'sig') {
          const n = sur(e.by), h = e.on ? sur(e.on) : ''; if (!e.mine && !e.hits && !(car(e.by) && Math.abs(car(e.by).s - me().s) * S.BASE < 1.5)) continue;
          mark_(e.by, e.name); if (FN[e.by]) { const q = Loadout.spec(G, pid(e.by)).sig; if (q.heat) G.heat = Math.min(100, G.heat + q.heat); say(FN[e.by], q.say); }
          star(e.by, e.mine ? 'Signature move' : 'Watch out', e.name, e.kind === 'strike' ? e.ok ? `${n} takes ${h}` : `${h} holds on` : e.kind === 'trap' ? `${h} goes sailing past` : e.kind === 'shield' ? `Nobody gets by ${n}` : e.kind === 'flow' ? `${n} finds another gear` : `${n} brings the car back to life`, 2.8); held = 6; slow = 1.6; if (e.on && !film) { reel = 0; roll(e.by, e.on, 4.4); } Snd.fx(e.ok ? 'nitro' : 'touch');
          if (!e.mine && e.hits) { const f = Rivals.file(G, pid(e.by)); if (!f.sig) { f.sig = 1; say(PN(), `So that's ${n}'s trick. Write it down.`); } else say(PN(), e.ok ? `We knew it was coming. Still got us.` : `We knew that one. ${h} was ready.`); } continue;
        }
        if (e.k === 'def' && (FN[e.by] || FN[e.on]) && hated(e.by, e.on) && Math.random() < .45) chat(FN[e.by] ? e.on : e.by, 'near', sur(FN[e.by] ? e.by : e.on));
        if (e.k === 'def') { const watch = shot ? shot.who : r.cur; told[e.on + e.by] = 1; if (e.by === watch || e.on === watch) { note_(DEF[e.how](sur(e.by), sur(e.on), e), 3); if (e.mine && e.how !== 'yield' && S.posOf(r, car(e.by)) <= 5) roll(e.on, e.by, 5); } else if (!shot && rest <= 0 && !r.sc && camMode === 0 && held <= 0 && e.how !== 'yield') cut(e.by, 3.8, DEF[e.how](sur(e.by), sur(e.on), e)); continue; }
        if (e.k === 'hunt') { const n = sur(e.by), m_ = sur(e.on); star(e.by, 'The duel', e.ahead ? `${n} is waiting` : `${n} is coming`, e.ahead ? `He's ${e.gap.toFixed(0)}s up the road and slowing down for ${m_}`.replace("He's", { she: "She's", he: "He's", they: "They're" }[(People.D[pid(e.by)] || {}).p] || "He's") : `${e.gap.toFixed(0)}s back, and driving at ${m_}`, 3); say(PN(), e.ahead ? `${n} is backing off. That's not a car problem. That's ${m_}. It costs ${n} time, and it's an opening.` : `${n} has forgotten the race. It's all about ${m_} now. Think about your tyres before you answer.`); if (e.on !== r.cur) select(e.on); continue; }
        if (e.k === 'meet') { const n = sur(e.by), m_ = sur(e.on); star(e.by, `Duel of the week, ${money(Rivals.purse(G, foe))}`, `${m_} v ${n}`, e.ahead ? `${m_} is on ${n}'s bumper` : `${n} is right behind ${m_}`, 2.8); if (e.on !== r.cur) select(e.on); held = 6; if (!film) { reel = 0; roll(e.ahead ? e.on : e.by, e.ahead ? e.by : e.on, 4.4); } Snd.fx('roar'); chat(e.by, 'near', m_, true); continue; }
        if (e.k === 'staged') {
          const n = FN[e.code], T = isT(SIMOF[e.code]); G.dirt = { ...r.staged };
          if (!e.ok) { say(n, T ? "Crash? On purpose? Find somebody else, Marlowe." : bold(SIMOF[e.code]) ? 'You want me to what? No.' : 'No. Not that. Not ever.'); beep(150, .4, .1); note_(`${n} refuses`, 3); }
          else { why[e.code] = 'Crashed on purpose'; say(n, e.solo ? 'Crane called. Not you. Sorry.' : T ? "There. You owe me. You owe me so much." : isL(SIMOF[e.code]) ? 'Done. Checking mirrors.' : "It's done. Don't talk to me for a lap."); Snd.fx('crash'); cut(e.code, 3.4, e.solo ? `${n} crashes, and you never asked` : `${n} finds the wall`); shot.hold = 1; }
          continue;
        }
        if (e.k === 'dive') {
          const n = FN[e.on], h = sur(e.by), T = bold(SIMOF[e.on]); held = 5;
          if (e.ok) { say(n, T ? `Missed me! Did you see that? ${h} just missed me!` : 'He missed. Still here.'); why[e.by] = 'Missed'; Snd.fx('whoosh'); reel = 0; roll(e.on, e.by, 3.4, e.o === 'turn' ? `${h} takes the bait and hits nothing` : `${n} gets out of the way of ${h}`); slow = 1.4; }
          else { G.touches.push({ by: e.by, on: e.on, grudge: 3 }); why[e.on] = 'Taken out'; say(n, T ? `He aimed at me! ${h} aimed at me!` : `${h} meant that.`); Snd.fx('crash'); cut(e.on, 3.4, `${h} takes ${n} out`); shot.hold = 1; }
          continue;
        }
        if (e.k === 'dsq') {
          const n = sur(e.code); if (e.bad) { note_(`${n} is disqualified`, 4); beep(110, .8, .14); say('Pops', e.mine ? `They've seen the data. ${n} is out of the race. We did that.` : `Stewards have thrown ${n} out. Good.`); if (e.mine) S.as(r, e.code === 'REI' ? 'BRO' : 'REI', () => {}); }
          else if (e.mine) say('Pops', "Stewards looked, and let it go. I won't."); else if (e.on) say('Pops', `Stewards call ${n}'s move clumsy. Clumsy, my foot.`); if (G.dirt && G.dirt.who === e.code) G.dirt.caught = e.bad; continue;
        }
        if (e.k === 'sc' && e.own) { say('Pops', 'Safety car.'); continue; }
        if (e.k === 'botch') { say('Pops', `Dropped the wheel! ${FN[e.code]}'s losing time in the box.`); Snd.fx('touch'); continue; }
        if (e.k === 'mqx') { note_(e.m === 'sig' ? `The moment never came. ${FN[e.by]} still has the special` : `${Loadout.MV[e.m].n}: the moment never came`, 2.6); continue; }
        if (e.k === 'bluff') { mark_(e.by, 'Bluff'); if (FN[e.by] || FN[e.on]) pow(e.by, 'Bluff', e.ok ? `${sur(e.on)} falls for it` : `${sur(e.on)} reads it`, e.ok, FN[e.by] ? e.sharp && e.ok ? 'Perfect timing' : '' : `${sur(e.by)} tries it on`); const mine_ = FN[e.by] || FN[e.on]; if (mine_) { note_(e.ok ? `${sur(e.by)} fakes it. ${sur(e.on)} falls for it` : `${sur(e.on)} reads the bluff`, 2.8); if (e.ok) film_(e.by, e.on, 3.4); if (e.by === r.cur && e.ok) say('Pops', any('bl', ["He's covered nothing. Now go!", "He spent his move. Go now."])); } continue; }
        if (e.k === 'slide') { mark_(e.by, 'Slide it in'); if (FN[e.by]) pow(e.by, 'Slide it in', e.ok ? `${sur(e.by)} gains a third of a second` : `${sur(e.by)} loses the rear`, e.ok); if (e.ok && (FN[e.by] || (car(e.by).gu < .5))) { if (FN[e.by]) { note_(`${sur(e.by)} slides it in`, 2.6); roll(e.by, '', 2.8); } } continue; }
        if (e.k === 'swapd') { note_(`${FN[e.code]} now has ${mvName(e.to, e.code)}`, 2.8); continue; }
        if (e.k === 'mv') {
          const M_ = Loadout.MV[e.m].n; mark_(e.by, M_); if (!e.mine) continue; const a = sur(e.by), b = e.on ? sur(e.on) : '';
          const MT = { tow: [`${a} flies past ${b}`, `${b} holds on`], brake: [`${a} goes later than ${b}`, `${a} locks up`], lean: [`${a} pushes ${b} wide`, `${a} hits ${b}`], cutback: [`${a} goes straight back past ${b}`, ''], door: [`No way through for ${b || 'them'}`, ''], outside: [`${a} sweeps past ${b}`, `${a} runs out of road`], park: [`${a} takes the corner from ${b}`, `${a} locks up`], draft: [`${b} loses speed`, `${b} was ready`], diamond: [`${a} rockets out of the bend`, ''], wet: [`${a} finds grip`, `${a} slides`], train: [`${a} and ${b} run nose to tail`, ''] }[e.m][e.ok ? 0 : 1];
          const cb = e.combo && Loadout.COMBO[e.combo]; if (MT) pow(e.by, cb && e.ok ? cb[0] : M_, MT, e.ok, cb && e.ok ? `Combo: ${e.combo.split('+').map(k => Loadout.MV[k].n).join(', then ')}` : FN[e.by] ? e.sharp && e.ok ? 'Perfect timing' : '' : `${a} attacks`); Snd.fx(e.ok ? cb ? 'nitro' : 'whoosh' : 'touch'); if (cb && e.ok && FN[e.by]) say(PN(), 'One set up the other. That is how you do it.');
          if (e.on && e.ok && !['door', 'train', 'draft'].includes(e.m)) film_(e.by, e.on, 3.2); if (e.m === 'lean' && e.on && FN[e.on] && car(e.on).kp === 'bump') say(PN(), `${a} hit us and bounced off. Those bumpers just paid for themselves.`); continue;
        }
        if (e.k === 'help') { say('Pops', e.tow ? `${FN[e.by]} is towing ${FN[e.on]} along. That costs ${FN[e.by]}.` : `${FN[e.by]} is holding the queue back for ${FN[e.on]}.`); continue; }
        if (e.k === 'held' && !e.mine && FN[e.on]) blocked(e.on, e.by);
        if (e.k === 'held' && !e.mine && FN[e.on] && hated(e.by, e.on)) chat(e.by, 'held', sur(e.on));
        if (e.k === 'held') { const watch = shot ? shot.who : r.cur; if (e.by === watch || e.on === watch) note_(e.mine ? `${sur(e.by)} keeps ${sur(e.on)} behind` : `${sur(e.on)} runs out of room`, 2.4); continue; }
        if (e.k === 'steward') { if (!e.mine && !e.pen) continue; const n = sur(e.by), v = sur(e.on); if (e.mine && e.al >= 0) { STEW.push({ ...e, lap: Math.min(S.LAPS, Math.floor(car(e.by).s) + 1), n, v }); if (e.pen || e.due) say('Pops', `${v} was ahead at the exit, so that was ${v}'s corner. ${n} had to back out. ${e.pen ? `Stewards gave ${n} ${e.pen} seconds.` : 'Stewards gave nothing.'}${e.pen && !e.due || !e.pen && e.due ? " I'd argue that one." : ''}`); if (e.pen) { note_(`${e.pen}s penalty: ${n}`, 3); if (FN[e.by]) beep(130, .4, .1); } continue; } if (e.mine) say('Pops', e.pen ? `Stewards say that was ${n}'s fault. ${e.pen} seconds, added at the flag.` : `Stewards looked at ${n} and ${v}. No penalty.`); if (e.pen) { note_(`${e.pen}s penalty: ${n}`, 3); if (FN[e.by]) beep(130, .4, .1); } continue; }
        if (e.k === 'touch' && !e.mine) { if (!shot && !r.sc && camMode === 0 && held <= 0) cut(e.by, 3.4, `Contact! ${sur(e.by)} and ${sur(e.on)}`); continue; }
        if (e.k === 'move' && told[e.by + e.on]) continue;
        if (e.k === 'red') { say(FN[e.code], e.code === 'REI' ? "I'm done waiting, Marlowe. I'm going." : "Can't sit here. Going."); beep(120, .5, .12); paint(); continue; }
        if (e.k === 'err') { const watch = shot ? shot.who : r.cur; if (FN[e.code]) { if (mark[e.code]) mark[e.code].err = e.kind; why[e.code] = ERR[e.kind][0]; say(FN[e.code], OOPS[SIMOF[e.code]][e.kind]); } if (e.code === watch || (car(watch) && car(watch).gu < .8 && S.order(r)[S.order(r).indexOf(car(watch)) - 1]?.code === e.code)) { moveT = ERR[e.kind][1](sur(e.code)); moveL = 2.2; } continue; }
        if (e.k === 'move') { const watch = shot ? shot.who : r.cur; if (MOVE[e.kind] && (e.by === watch || e.on === watch)) { moveT = MOVE[e.kind](sur(e.by), sur(e.on)); moveL = 2.4; } else if (!shot && rest <= 0 && !r.sc && camMode === 0 && held <= 0 && MOVE[e.kind] && !['look', 'lock'].includes(e.kind)) { cut(e.by, 3.6, MOVE[e.kind](sur(e.by), sur(e.on))); } continue; }
        const us = e.code && FN[e.code] ? e.code : TEAM.includes(e.by) ? e.by : TEAM.includes(e.on) ? e.on : r.cur, first = FN[us], d = SIMOF[us], wets = TEAM.filter(k => alive(k) && car(k).tyre === 'W').map(k => FN[k]);
        if (e.k === 'rain') { say('Pops', wets.length === 2 ? "Here it comes, and we're both on wets. Look at them slide!" : wets.length ? `Rain. ${wets[0]} is ready for it.${TEAM.filter(alive).length > 1 ? ' The other one needs wets.' : ''}` : "It's here, and we're on dry tyres. Box as soon as you can."); held = 3; }
        if (e.k === 'dryup') say('Pops', "Rain's stopping. Wets won't last on a dry road.");
        if (e.k === 'out') { say('Pops', e.me ? `That's ${first}'s engine. We cooked it. Watch the temperature.` : `${sur(e.code)} is out. ${e.why} failure.`); if (e.me) { Snd.fx('crash'); star(e.code, 'Out of the race', 'Engine gone', `${((BURN[e.code] || {}).over || 0).toFixed(1)} laps over ${S.HOT}°. The debrief shows how it happened`, 4); } }
        if (e.k === 'dry') say('Pops', wets.length ? `It's missed us. ${wets.join(' and ')} will need dry tyres back on.` : "It's missed us. Staying dry.");
        if (e.k === 'sc') { say('Pops', DOT.sc[0]); crash = { s: Art.crashSpot(r), t: 0 }; cut('crash', 3.4, 'Crash!'); Snd.fx('crash'); }
        if (e.k === 'green') { crash = null; say('Pops', 'Green flag. Go!'); held = 5; }
        if (e.k === 'pass') { if (e.team) say('Pops', `${FN[e.by]} goes past ${FN[e.on]}. Same garage, play nice.`); else { G.passes.push(e); say('Pops', e.mine ? any('mine', DOT.mine)(sur(e.on)) : `${sur(e.by)} gets past ${first}.${byParts(e)}`); if (hated(e.by, e.on)) chat(e.mine ? e.on : e.by, e.mine ? 'lost' : 'by', first); Snd.fx(e.mine ? 'roar' : 'whoosh'); if (us === r.cur) { slow = film ? 1.1 : 1.6; held = Math.max(held, 3); if (film) { film.dur = Math.max(film.dur, film.t + 1.4); } else roll(e.by, e.on, 4); } } }
        if (e.k === 'touch' && hated(e.by, e.on)) setTimeout(() => { if (!r.over) chat(FN[e.by] ? e.on : e.by, 'hit', '', true); }, 1600);
        if (e.k === 'touch') { for (const k of [e.by, e.on]) if (FN[k]) why[k] = 'Contact'; G.touches.push(e); { const o = e.by === us ? e.on : e.by; say(first, e.grudge >= 3 ? `${sur(o)} again! That one was personal.` : e.by === us ? SAY[d].hit[0] : bold(d) ? `${sur(o)} just drove into me! Tell me you saw that!` : `${sur(o)} hit me. I left room, I promise.`); } if (film) film.hit = 1.1; else { roll(e.by, e.on, 3); if (film) film.hit = 1.1; } flash = 2.4; flashT = 'Contact! Stewards are looking'; held = Math.max(held, 3); slow = Math.max(slow, 1.2); Snd.fx('touch'); }
        if (e.k === 'pit') { lastPit[us] = car(us).lap; if (e.found) { flash = 2.6; flashT = e.found === 'bad' ? 'Tyre was damaged!' : 'Nothing wrong with it'; } say('Pops', e.queue > .5 ? `${first} waited ${e.queue.toFixed(1)}s for the crew. One crew, two cars.` : e.found === 'bad' ? "There's a cut right through it. One more lap and that was in the wall. Great call." : e.found ? "Tyre's fine. The light was lying. Fresh set on." : e.rush ? "There's a queue in the lane. Sit tight." : `Clean stop for ${first}. Off you go.`); }
        if (e.k === 'answer') {
          const o = outcome(e), n = e.him ? sur(e.him) : '', v = AFTER[d]; why[us] = { fail: 'Contact', lost: 'Ran wide defending', yield: 'Lifted to let them by', pen: 'Jumped the restart', blown: 'Flat tyre' }[o] || ''; say(first, `${e.late ? `${v.late[0]} ` : ''}${any(d + 'a' + o, v[o])}${e.d ? ` <small>Trust ${e.d > 0 ? '+' : ''}${e.d}</small>` : ''}`);
          if (BIG[o]) { flash = 2.6; flashT = BIG[o](n); slow = 1.8; } held = Math.max(held, 3.5); shot = null; if (e.bold) { if (e.win) { beep(700, .1, .06); setTimeout(() => beep(1050, .16, .06), 110); } else beep(90, .45, .15); }
        }
        if (e.k === 'trust') say('Pops', `${any(e.d > 0 ? 'up' : 'down', e.d > 0 ? DOT.up : DOT.down)(first)} Trust ${e.d > 0 ? '+' : ''}${e.d}.`);
      }
    }
    const notice = () => { const once = (k, when, m) => { if (when && !warned[k] && !r.ask) { warned[k] = 1; say('Pops', m); } }; for (const k of TEAM) { const c = car(k); if (c.wear < 5) warned['w' + k] = 0; once('w' + k, alive(k) && c.wear > 66 && c.s < S.LAPS - 1, `${FN[k]}'s tyres are nearly done.`); if (!c.wing) warned['b' + k] = 0; once('b' + k, alive(k) && c.wing, `${FN[k]} has a broken wing. A stop fixes it, and costs 3 seconds more.`); once('e' + k, alive(k) && c.eng < 45 && c.temp > S.HOT - 4, `${FN[k]}'s engine is down to ${Math.round(c.eng)}%. At zero the car stops. Save, or lose it.`); } once('last', S.order(r)[0].s > S.LAPS - 1 && !r.over, 'Last lap. Anything you were saving, use it now.'); };
    // r.cur flips while panels are painted, so remember the real one.
    const paint0 = paint; paint = () => { r.cur0 = r.cur; paint0(); };
    say(PN(), facing() ? `This is the one. ${TERMS[facing()][0]}, or we hand him the keys.` : "Lights out. Let's go racing."); paint(); star(People.seatOf(G, foe.me), 'Duel of the week', `${Rivals.first(foe.me)} v ${Rivals.first(foe.him)}`, `${(t => t.length > 90 ? `${money(Rivals.purse(G, foe))} to whoever finishes ahead` : t)((Gossip.beats(G, foe.me, foe.him)[0] || { t: Gossip.reason(G, foe.me, foe.him) || '' }).t)}`, 3.8); { const L = Object.values(calmed).filter(x => Rivals.codeOf(G, x.id)); if (L.length) setTimeout(() => { if (!r.over) say(PN(), `${Rivals.first(L[0].id)} hasn't spoken to anyone all morning. That story got there first.`); }, 4200); }
    run(dt => {
      if (!paused && !card && !lapsOpen && !r.ask && !r.over) {
        for (const k of TEAM) if (alive(k)) S.as(r, k, () => Coach.sample(r, hist[k]));
        slow -= dt; held -= dt; fuse(dt); const speed = r.call ? (timed ? .15 : 0) : (slow > 0 && !calm ? (film ? 0.45 : 0.6) : r.sc ? 2 : 1) * rate;
        for (let left = dt * speed; left > 0 && !r.ask && !r.over && (!r.call || timed); left -= 0.02) { const e0 = TEAM.map(k => car(k).eng); S.step(r, Math.min(left, 0.02)); TEAM.forEach((k, i) => { const c = car(k); if (!c.fin && (!c.out || c.eng < e0[i])) burnNote(r, k, c, e0[i]); }); }
        for (const c of r.cars) if (!c.mine && !c.out && !c.fin && TEAM.some(k => alive(k) && Math.abs(car(k).s - c.s) * S.BASE < .9)) G.near[c.code] = (G.near[c.code] || 0) + dt * speed;
        for (const k of TEAM) if (mark[k]) { mark[k].n++; if (car(k).gu < .5) mark[k].stuck++; }
        for (const k of TEAM) if (mark[k] && (car(k).s - mark[k].s >= 1 || car(k).pitT > 0 || r.sc)) { if (car(k).pitT > 0 || r.sc) mark[k] = null; else payOff(k); }
        if (starT > 0 && (starT -= dt) <= 0) $('#star').hidden = true; events(); notice(); coach(); if (!alive(r.cur) && alive(r.cur === 'REI' ? 'BRO' : 'REI')) select(r.cur === 'REI' ? 'BRO' : 'REI');
      }
      const view = direct(paused ? 0 : dt), m = me();
      // Let the crash play out before asking what to do about it.
      if (r.ask && $('#ask').hidden && !(shot && (shot.who === 'crash' || shot.hold) && camMode === 0)) { ask(); paint(); }
      if ((ui += dt) > 0.2) { ui = 0; paint(); }
      const still = paused || card || lapsOpen || r.ask || r.over || (r.call && !timed), lapAt = m.s % 1, line = Math.max(0, 1 - Math.min(lapAt, 1 - lapAt) / .12);
      Art.circuit(host, r, { dt: paused || card || lapsOpen || !$('#ask').hidden || (r.call && !timed) ? 0 : dt, rate, crash, ...view });
      // Engine: climbs through the gears on the straights, drops for the corners, and gets loud when the camera is down on the road.
      { const st = S.sectionAt(m.s).type === 'speed', g_ = (r.t * (st ? .9 : .6)) % 1, lastLap = m.s > S.LAPS - .65 && !still; hum((st ? 135 + g_ * 105 : 95 + g_ * 55) * (m.boost > 0 ? 1.22 : 1) * (slow > 0 && film ? .6 : 1), still ? 0 : film ? .05 : .025); if ((lastLap || (r.call && !paused)) && (beat -= dt) < 0) { beat = lastLap ? .85 : 1.15; Snd.fx('heart'); } }
      Snd.mix(still ? { rain: r.rain ? .02 : 0 } : { rain: r.rain ? .055 : 0, wind: r.sc ? .02 : .05, tyre: m.duel && !r.sc ? .035 : 0, crowd: .01 + line * .05 });
      if (r.over && (done += dt) > 1.4) { cancelAnimationFrame(loop); G.moments = moments; G.errs = errs; finish(r); }
    });
  }

  /* ---------- Debrief ---------- */
  /* Why a car stopped. Engine damage is logged as it happens, with whose idea the pace was, so the answer comes from the race and not from a guess. */
  let BURN = {}, STEW = [];
  /* The corner, drawn from what happened: who was inside, and who was ahead at the exit. */
  function cornerPic(e) {
    const atk = e.atk ? e.by : e.on, def = e.atk ? e.on : e.by, ins = e.ia === 1 ? atk : def, out = ins === atk ? def : atk, lead = e.al >= .5 ? atk : def, gap = Math.min(.17, .025 + Math.abs(e.al - .5) * .4), col = k => Art.COLORS[k][0];
    const P = (t, w) => { const a = Math.min(1, Math.max(0, (t - .15) / .6)) * Math.PI / 2, R = w; return t < .15 ? [150 - R, 200 + (.15 - t) * 300, -90] : t > .75 ? [150 + (t - .75) * 420, 200 - R, 0] : [150 - Math.cos(a) * R, 200 - Math.sin(a) * R, -90 + a * 57.3]; };
    const w = (k, t) => { const u = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI); return k === ins ? 92 - u * 26 : 122 - u * 6; }, line = k => Array.from({ length: 31 }, (_, i) => P(i / 30, w(k, i / 30)).slice(0, 2).map(x => x.toFixed(1)).join(' ')).join('L');
    const car_ = (k, t, o) => { const [x, y, a] = P(t, w(k, t)); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})" opacity="${o}"><rect x="-13" y="-6" width="26" height="12" rx="3" fill="${col(k)}"/><rect x="2" y="-4" width="5" height="8" fill="#10141b"/></g>`; };
    const other = lead === ins ? out : ins, at = (k, t) => t + (k === lead ? gap * t : -gap * t * .4);
    return `<svg class="cpic" viewBox="0 30 300 220" role="img" aria-label="${fst(ins)} inside, ${fst(lead)} ahead at the exit"><path d="M14 250V200A136 136 0 0 1 150 64H300" fill="none" stroke="#e9edf5" stroke-width="3"/><path d="M104 250V200A46 46 0 0 1 150 154H300" fill="none" stroke="#e9edf5" stroke-width="3"/>${[ins, out].map(k => `<path d="M${line(k)}" fill="none" stroke="${col(k)}" stroke-width="2" stroke-dasharray="5 4"/>`).join('')}${[.1, .45, .82].map((t, i) => [other, lead].map(k => car_(k, at(k, t), .45 + i * .27)).join('')).join('')}<text x="296" y="52" text-anchor="end">Exit</text></svg>`;
  }
  const placeOf = (r, code, by, dt) => { const T = r.cars.map(k => [k.code, k.out ? 1e6 - k.s : (k.fin || r.t + (S.LAPS - k.s) * S.BASE * 1.02 + k.pen) + (k.code === by ? dt : 0)]), me = T.find(x => x[0] === code)[1]; return 1 + T.filter(x => x[1] < me).length; };
  const FEE_ = 5;
  function stewBox() { return STEW.length ? `<section class="stew"><h3>The stewards</h3><p class="note">In a corner, whoever is ahead at the exit owns the road. The other driver has to back out, and gets 3 seconds if they don't. Too close to tell means no penalty. Stewards get it wrong now and then. An appeal costs ${money(FEE_)}, and you get it back if you win.</p>${STEW.slice(0, 3).map((e, i) => { const atk = e.atk ? e.n : e.v, def = e.atk ? e.v : e.n; return `<article>${cornerPic(e)}<div><h4>Lap ${e.lap}: ${atk} tries ${def} ${e.ia === 1 ? 'on the inside' : 'round the outside'}</h4><p><b>Ahead at the exit:</b> ${e.v}${Math.abs(e.al - .5) <= .18 ? ', but only just' : ''}.</p><p><b>Verdict:</b> ${e.pen ? `${e.n} gets ${e.pen} seconds` : 'racing incident, nobody punished'}.</p><div data-sa="${i}">${(FN[e.by] && e.pen) || (!FN[e.by] && !e.pen) ? `<div class="row"><button data-ap="${i}"${G.cash < FEE_ ? ' disabled' : ''}>Appeal, ${money(FEE_)}</button><button data-ap="${i}" data-no="1">Leave it</button></div>` : `<p class="note">${e.pen ? 'It went your way. Nothing to appeal.' : 'You got away with nothing worse. Nothing to appeal.'}</p>`}</div></div></article>`; }).join('')}</section>` : ''; }
  function wireStew(r) { app.querySelectorAll('[data-ap]').forEach(b => { b.onclick = () => {
    const e = STEW[+b.dataset.ap], box = app.querySelector(`[data-sa="${b.dataset.ap}"]`), wrong = e.pen ? !e.due : e.due; if (e.done) return; e.done = 1;
    if (b.dataset.no) { box.innerHTML = `<p><b>${wrong ? 'You had a case.' : 'Good read.'}</b> ${wrong ? 'The verdict broke the rule.' : 'The verdict followed the rule. You kept the money.'}</p>`; return; }
    G.cash -= FEE_; const ok = Math.random() < (wrong ? .9 : .05), mine = FN[e.by] ? e.by : e.on, was = r.posBy[mine]; let t = '';
    if (ok) { G.cash += FEE_; const now = r.cars.find(c => c.code === mine).out ? was : placeOf(r, mine, e.by, e.pen ? -e.pen : 3); if (now < was) { const best = mine === TEAM.reduce((a, k) => r.posBy[k] < r.posBy[a] ? k : a), d = Math.round((S.PRIZE[now - 1] - S.PRIZE[was - 1]) / (best ? 1 : 4)); G.cash += d; G.pts[mine] = (G.pts[mine] || 0) + (PTS[now - 1] || 0) - (PTS[was - 1] || 0); r.posBy[mine] = now; t = ` ${FN[mine]} moves from P${was} to P${now}, worth ${money(d)}.`; } else t = ` It does not change ${FN[mine]}'s place, but you get your ${money(FEE_)} back.`; }
    box.innerHTML = `<p><b class="${ok ? 'yes' : 'no'}">${ok ? 'Appeal won.' : 'Appeal lost.'}</b>${t} ${wrong ? ok ? 'The verdict broke the rule, and you saw it.' : 'You were right to try. The verdict broke the rule, and they would not admit it.' : ok ? 'Lucky. The first verdict was fair.' : `The verdict followed the rule. That was ${money(FEE_)} on a feeling.`}</p>`; bar(); save();
  }; }); }
  const burnNote = (r, k, c, before) => {
    const b = BURN[k] = BURN[k] || { L: {}, over: 0, peak: 0, s: c.s, by: { call: '' }, no: [] }; b.peak = Math.max(b.peak, c.temp);
    if (c.temp > S.HOT) { if (!b.snap && !r.sc) { b.snap = S.clone(r); b.snap.ask = b.snap.call = null; b.at = Math.floor(c.s) + 1; } b.over += Math.max(0, c.s - b.s); }
    b.s = c.s; const lost = before - c.eng; if (lost > 0) { const l = Math.max(1, Math.floor(c.s) + 1), x = b.L[l] = b.L[l] || {}, w = `${c.mode}|${b.by.call === c.mode ? 'you' : c.mode === 'push' ? 'own' : 'none'}`; x[w] = (x[w] || 0) + lost; }
  };
  function whyOut(r) {
    return TEAM.map(k => {
      const c = r.cars.find(x => x.code === k); if (!c.out) return ''; const n = FN[k], b = BURN[k] || { L: {}, no: [] }, lap = Math.min(S.LAPS, Math.max(1, Math.floor(c.s) + 1)), wrap = (h, x) => `<section class="whyout" style="--c:${Art.COLORS[k][0]}"><h3>${h}</h3>${x}</section>`;
      if (c.out === 'Disqualified') return wrap(`Why ${n} was thrown out on lap ${lap}`, `<p>The stewards decided the crash was on purpose. ${G.dirt && G.dirt.who === k ? G.dirt.solo ? 'Crane asked for it. You did not.' : 'You asked for it.' : `${n} was judged to have aimed at another car.`}</p>`);
      const PACE_ = { push: 'pushing', attack: 'attacking', block: 'blocking', hold: 'holding pace', save: 'saving' }, rows = Object.entries(b.L).map(([l, x]) => { const t = Object.values(x).reduce((p, q) => p + q, 0), [m, w] = Object.entries(x).sort((p, q) => q[1] - p[1])[0][0].split('|'); return [l, t, m, w]; }).filter(x => x[1] >= 2), mine = rows.filter(x => x[3] === 'you').reduce((p, x) => p + x[1], 0), all = rows.reduce((p, x) => p + x[1], 0) || 1;
      const refused = b.no.length ? ` You asked ${n} to back off on ${b.no.length > 1 ? 'laps' : 'lap'} ${[...new Set(b.no)].join(', ')}, and the answer was no. Low trust did that.` : '';
      return wrap(`Why ${n} stopped on lap ${lap}`, `<p><b>The engine gave up.</b> It takes damage above ${S.HOT}°. ${n} spent ${(b.over || 0).toFixed(1)} laps over that, and peaked at ${Math.round(b.peak || c.temp)}°.</p>
<table><thead><tr><th>Lap</th><th>Engine lost</th><th>What ${n} was doing</th><th>Whose idea</th></tr></thead><tbody>${rows.map(([l, t, m, w]) => `<tr><td>${l}</td><td class="dn">${Math.round(t)}%</td><td>${PACE_[m] || m}</td><td>${w === 'you' ? 'Your call' : w === 'own' ? `${n}'s own` : 'Nobody told them to cool it'}</td></tr>`).join('')}</tbody></table>
<p>${mine > all * .5 ? `<b>Your calls did most of it: ${Math.round(100 * mine / all)}% of the damage.</b>` : mine > 0 ? `Your calls did ${Math.round(100 * mine / all)}% of the damage. The rest built up while nobody turned the pace down.` : b.no.length ? 'You never asked for that pace.' : 'You never asked for that pace. You also never turned it down in time.'}${refused}</p><p class="wif" data-w="${k}">${b.snap ? `Replaying the race from lap ${b.at}, with ${n} saving instead.` : ''}</p>`);
    }).join('');
  }
  // The other road: same race, from the moment it went over the line, with the engine looked after.
  function whatIf() { app.querySelectorAll('.wif').forEach((p, i) => { const k = p.dataset.w, b = BURN[k]; if (!b || !b.snap) return; setTimeout(() => { if (!p.isConnected) return; const a = S.stats(S.tryOut(b.snap, k, 'save', 40)).m; p.innerHTML = a >= 8.9 ? `<b>Could you have saved it?</b> No. Even saving from lap ${b.at}, the replays end the same way.` : `<b>If ${FN[k]} had saved from lap ${b.at}:</b> about <b class="up">P${a.toFixed(1)}</b>, averaged over 40 replays, instead of nothing.`; }, 90 + i * 200); }); }
  const pressBox = p => `<section class="press"><p class="kick">Grid Line Media</p><h3>${esc(p.head)}</h3><p>${esc(p.body)}</p><div class="qna">${Art.face('nia', 'Nia Daley')}<p><b>Nia Daley:</b> ${esc(p.q)}</p></div><div id="pressa" class="reps">${p.a.map(([k, t, d]) => `<button class="opt" data-pr="${k}"><strong>${esc(t)}</strong><span>${d}</span></button>`).join('')}</div></section>`;
  const planBox = L => L.length ? `<section class="pres"><h3>Did you read them right?</h3>${L.map(({ p, id, used, ok, luck }) => `<p class="${!used ? '' : ok !== luck ? 'ok' : 'no'}"><b>${luck ? ok ? 'Wrong, but lucky' : 'Right, but unlucky' : !used ? p.st === 1 ? 'Not finished' : 'Never came up' : ok ? 'Right' : 'Wrong'}</b> ${Rivals.first(id)}: ${(p.when === 'up' ? Rivals.DO : Rivals.GUARD)[p.do][0].toLowerCase()}. ${luck ? ok ? `It worked this time. It is not ${Rivals.first(id)}'s weakness, so don't count on it again.` : 'The read was good. It went wrong this time. Keep it in your notes.' : !used ? p.st === 1 ? 'You got close, then lost touch before it could work.' : 'No car of yours got into that spot.' : ok ? 'Now in your notes as seen by you.' : 'Crossed off in your notes.'}</p>`).join('')}</section>` : '';
  const talkBox = r => { const L = Gossip.rattled(G), ord = S.order(r); return L.length ? `<section class="pres"><h3>What the talk did</h3>${L.map(x => { const c = Rivals.codeOf(G, x.id) || People.seatOf(G, x.id), n = (G.errs || {})[c] || 0, k = r.cars.find(q => q.code === c); return `<p class="${FN[c] ? 'no' : 'ok'}"><b>${Rivals.first(x.id)}</b> started shaken. ${n ? `${n} ${n === 1 ? 'mistake' : 'mistakes'}` : 'No mistakes'}, ${k.out ? 'did not finish' : `finished P${ord.indexOf(k) + 1}`}.</p>`; }).join('')}</section>` : ''; };
  const paidBox = () => { const M = {}; for (const p of G.paid || []) { const q = M[p.call] = M[p.call] || { n: 0, got: 0, x: 0 }; q.n++; q.got += p.got; q.x += p.extra; } const L = Object.entries(M).sort((a, b) => b[1].got / b[1].n - a[1].got / a[1].n); return L.length ? `<section class="pres"><h3>What your calls bought</h3><p class="note">Average over the lap after each call, against the rest of the field.</p><table class="ptab"><thead><tr><th>Call</th><th>Times</th><th>Time</th><th>Tyres</th></tr></thead><tbody>${L.map(([k, q]) => `<tr><td>${k[0].toUpperCase() + k.slice(1)}</td><td>${q.n}</td><td class="${q.got > .1 ? 'up' : q.got < -.1 ? 'dn' : ''}">${q.got > 0 ? '+' : ''}${(q.got / q.n).toFixed(1)}s</td><td>${q.x > 0 ? '+' : ''}${Math.round(q.x / q.n)}%</td></tr>`).join('')}</tbody></table></section>` : ''; };
  function finish(r) {
    // Dirty business comes home: money now, relationships later.
    const D = G.dirt, dirt = []; let dirtSay = '';
    if (D && D.who) {
      const n = FN[D.who], o = D.who === 'REI' ? 'BRO' : 'REI', me_ = G.st.drv[sid(SIMOF[D.who])], him = G.st.drv[sid(SIMOF[o])], dn = (d, k, v) => { d[k] = Math.max(0, d[k] - v); };
      if (D.ok) {
        G.st.flags.staged_crash = 1; me_.deep = Math.min(3, (me_.deep || 0) + 1); dn(me_, 'mood', whoIs(SIMOF[D.who]).hook ? 6 : 12); const cut = D.solo ? 0 : Math.min(30, G.debt); if (!D.solo) { G.debt -= cut; G.cash += 30 - cut; dirt.push(['Crane pays for the crash', cut === 30 ? '-$30k debt' : cut ? `-$${cut}k debt, +$${30 - cut}k` : '+$30k']); }
        if (D.caught) { G.heat = Math.min(100, G.heat + 25); G.st.flags.caught_staging = 1; dirt.push([`${n} disqualified`, '+25 heat']); }
        if (D.caught || Math.random() < .35) { dn(him, 'loyalty', 18); dn(him, 'mood', 12); if (Object.values(T_().seat).includes('tasha') && Object.values(T_().seat).includes('leon')) G.st.flags[`staged_found_${sid(SIMOF[o])}`] = 1; dirtSay = `<b>${FN[o]} knows ${n} crashed on purpose.</b> ${FN[o]}'s loyalty is down 18.`; } else dirtSay = `<b>Nobody has worked it out.</b> ${n} knows, you know, and Crane knows.`; if (D.solo) dirtSay = `<b>${n} crashed for Crane, not for you.</b> You were not paid, and you were not asked. Refuse Crane's next offer to start getting him out.`; else dirtSay += !whoIs(SIMOF[D.who]).hook ? ` ${n} will be harder to ask again.` : me_.deep >= 2 ? ' <b>Crane has his number now.</b> Next time he may not go through you.' : ' He will be easier to ask next time. That should worry you.';
      } else { dn(me_, 'loyalty', 8); G.st.flags[`staged_asked_${sid(SIMOF[D.who])}`] = 1; dirtSay = `<b>You asked ${n} to crash, and the answer was no.</b> Loyalty is down 8.`; }
    }
    // What Marcus learned today fades slowly, so changing your habits really does throw him.
    { const h = G.st.hab || { a: 0, b: 0, w: 0 }, n = G.hab || h; G.st.hab = { a: h.a * .5 + n.a, b: h.b * .5 + n.b, w: h.w * .5 + n.w }; const v = G.st.duel = G.st.duel || [0, 0]; const L = r.cars.find(c => c.code === 'LYL'), home = r.cars.some(c => c.mine && !c.out); if (home && r.beatRook) v[0]++; else if (!L.out) v[1]++; }
    const LP = lessonLand();
    const debt = G.debt, had0 = G.cash - G.debt, had = had0, LD = step_() ? Loadout.settle(G, r) : null, lines = [...dirt, ...(LD && LD.cost ? [['Race-day parts', `-${money(LD.cost)}`]] : []), ...S.settleRace(G, r, G.deal)], T = r.seats; T[r.cur] = { ...T[r.cur], ...Object.fromEntries(['driver', 'trust', 'talks', 'refused'].map(k => [k, r[k]])) };
    Gossip.remember(G, G.moments || []); const DU = Rivals.settle(G, r, G.touches || []), learned = Rivals.learn(G, r, G.near || {}); lines.push(...DU.lines); { const [p, q] = Object.values(T_().seat), k = Story.pk(p, q), t = (G.touches || []).some(x => FN[x.by] && FN[x.on]); if (t || (G.helped && Math.random() < .5)) { G.st.bond[k] = Math.max(0, Math.min(4, (G.st.bond[k] ?? 2) + (t ? -1 : 1))); lines.push([`${People.first(p)} and ${People.first(q)}`, t ? 'less friendly' : 'closer']); } }
    G.caught = G.fixed && Math.random() < 0.5; if (G.fixed) G.heat = Math.min(100, G.heat + 15); G.stake = Math.max(0, G.stake); if (!G.fixed) G.st.net = [...(G.st.net || []), G.cash - G.debt - had].slice(-3); let lost = G.stake >= 50, saved_ = 0;
    if (facing()) {
      const L = r.cars.find(c => c.code === 'LYL'), ok = c => { const k = r.cars.find(x => x.code === c); return !k.out && (L.out || S.order(r).indexOf(k) < S.order(r).indexOf(L)); }, n = TEAM.filter(ok).length;
      if (n >= (facing() === 'both' ? 2 : 1)) { saved_ = G.stake = TERMS[facing()][1]; lost = false; lines.push(['You won the race for the team', `Crane back to ${saved_}%`]); } else { lost = true; G.stake = Math.max(50, G.stake); }
      G.st.stand = { done: 1, won: saved_ ? 1 : 0 };
    } else if (lost && !(G.st.stand && G.st.stand.done)) lost = false;
    const half = !lost && !saved_ && G.stake >= 50;
    // The season remembers: trust, grudges, points, and what people saw.
    const grid = Story.raced(G, r, G.touches || [], G.passes || []), quits = []; G.pace = 0;
    for (const code of TEAM) { const d = SIMOF[code], raw = Math.max(0, T[code].trust - (G.caught ? 40 : 0)), st = G.st.drv[sid(d)]; T[code].end = raw; G.trustD[d] = Math.max(20, raw); { const st_ = st; st_.trust = raw; } if (raw < 15 || (G.caught && whoIs(d).fix < -25)) { quits.push(FN[code]); st.loyalty = Math.max(0, st.loyalty - 25); st.mood = Math.max(0, st.mood - 20); } }
    G.last_ = { cars: r.cars.map(c => ({ code: c.code, out: c.out })), posBy: r.posBy };
    S.order(r).forEach((c, i) => { G.pts[c.code] = (G.pts[c.code] || 0) + (c.out ? 0 : PTS[i] || 0); G.ptsName[c.code] = c.name; });
    if (G.caught) G.st.flags.caught_fixing = 1; if (G.fixed) G.st.flags.sold_race = 1;
    const top = r.posBy.REI <= r.posBy.BRO ? 'REI' : 'BRO', td = SIMOF[top], res = code => r.cars.find(c => c.code === code).out ? (r.cars.find(c => c.code === code).out === 'Disqualified' ? 'DSQ' : 'DNF') : 'P' + r.posBy[code];
    const PR = Rivals.press(G, r, DU, G.touches || []);
    const voice = saved_ ? talk('rook', "Well. (He puts the pen back in his jacket.) Your uncle would have found a way to lose that. I'll see you at the next one.") : half ? talk('rook', "That's half. Don't pack yet. Come and hear my terms.") : lost ? talk('rook', "That's fifty percent. Leave the keys on the desk. And get somebody to look at that coffee machine.")
      : G.caught ? talk(isT('teo') ? 'teo' : 'juno', isT('juno') || isT('teo') ? 'One condition. I had one condition.' : 'You sold it. I drove my hands off and you sold it.') : G.fixed ? talk('rook', 'Pleasure doing business. I expect we will again.')
      : r.pos <= 3 ? talk(td, isT(td) ? `P${r.pos}! Put that on the napkin, Marlowe.` : isL(td) ? `P${r.pos}. Checking mirrors. Nobody there.` : bold(td) ? `P${r.pos}! Did everyone see that? Tell everyone!` : `P${r.pos}. A clean day's work.`) : talk('rook', G.stake < 38 ? "Enjoy the evening. I'm in no hurry." : "Still standing. Good. I'd hate it to be easy.");
    const worth_ = G.cash - G.debt - had0; Snd.fx(lost ? 'lose' : 'win'); show('finish', `<div class="done"><div class="cols"><div style="display:grid;gap:18px"><div class="both">${TEAM.map(k => `<div style="--c:${Art.COLORS[k][0]}"><span>${FN[k]}</span><b>${res(k)}</b></div>`).join('')}</div><h2>${lost ? 'Crane takes the team' : saved_ ? 'You won the team back' : half ? 'Crane has half' : G.fixed ? 'You sold the race' : r.pos <= 3 ? 'You keep the team, and the podium' : 'You keep the team, for now'}</h2>${voice}${whyOut(r)}
${quits.length ? `<p><b>${quits.join(' and ')} ${quits.length > 1 ? 'are' : 'is'} close to leaving.</b> Loyalty down 25. See the Team tab.</p>` : ''}${grid.length ? `<p>${grid.map(esc).join('<br>')}</p>` : ''}${r.cars.filter(c => c.pen).length ? `<p>Penalties: ${r.cars.filter(c => c.pen).map(c => `${fst(c.code)} +${c.pen}s`).join(', ')}.</p>` : ''}${dirtSay ? `<p>${dirtSay}</p>` : ''}${lost ? '' : stewBox()}</div><div style="display:grid;gap:18px">
<div><p>Crane owns ${G.stake}%. At the red line, 50%, the team is his.</p><div class="board"><i style="width:${Math.min(100, G.stake)}%"></i><u></u></div></div>
<div class="net"><p>Cash and debt together: <b class="${worth_ < 0 ? 'dn' : 'up'}">${worth_ < 0 ? '-' : '+'}${money(Math.abs(worth_))}</b> this race. You have ${money(G.cash)}, and owe ${money(G.debt)}.</p><details><summary>Every line of the money</summary><div class="ledger">${lines.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}${TEAM.map(k => `<div><span>${FN[k]}'s trust</span><b>${T[k].end}</b></div>`).join('')}</div></details></div>${loadBox(LD)}${planBox(learned)}${talkBox(r)}${lost ? '' : pressBox(PR)}</div></div>
${lessonBox(LP)}
<div class="dbh"><h2>On the track</h2><p id="dbsum">Replaying your calls from the moment you made them.</p><p class="sub">I mark the call, not the result. A good call can lose, and a bad one can get lucky. "P3.4" means an average finish of 3.4 over the replays, so lower is better.</p></div>
<details class="fold"><summary>Every call you made, marked</summary><div class="db" id="deb"></div><div class="db" id="deb2" style="margin-top:16px"></div></details>
<details class="fold"><summary>Lap charts and what each call bought</summary>${paidBox()}${duelCard()}<div class="lapsum"><h2>Your laps</h2>${Coach.lapChart(r, TEAM.map(k => r.cars.find(c => c.code === k)))}${Coach.lapTable(r, TEAM.map(k => r.cars.find(c => c.code === k)))}</div></details><details class="fold"><summary>Team notebook: your models, certainty and trend</summary><div class="notebook"><h3>Team notebook, all races</h3>${Coach.pages()}</div><div class="notebook"><h3>How good is your certainty?</h3>${Coach.calib()}</div><div class="notebook"><h3>Are you getting sharper?</h3><div id="form"></div></div></details>
<div><button class="go" id="again">${lost ? 'Start again' : half ? 'Hear his terms' : 'Back to the garage'}</button></div></div>`);
    if (!lost && (r.pos <= 3 || saved_) && !r.cars.filter(c => c.mine).every(c => c.out)) confetti();
    if (lost) store.del('mg-season'); else save();
    app.querySelectorAll('[data-pr]').forEach(b => { b.onclick = () => { const a = PR.a.find(x => x[0] === b.dataset.pr), got = Rivals.say(G, a[0], DU.d); $('#pressa').innerHTML = `<blockquote>${a[1]}</blockquote><p class="note">${got.join('. ')}.</p>`; bar(); save(); }; });
    wireBridge(); whatIf(); wireStew(r);
    on('again', () => lost ? title() : afterRace());
    // Replays are heavy, so the cards are worked out one at a time.
    const jobs = debrief(r, debt), n = $('#deb'), marks = [];
    const next = () => {
      if (!n.isConnected) return; if (jobs.length) { const c = jobs.shift()(); if (c) { marks.push(c); (c.v === 'yes' || c.v === 'no' || c.top ? n : $('#deb2')).insertAdjacentHTML(c.v === 'no' ? 'afterbegin' : 'beforeend', c.html); } setTimeout(next, 30); }
      const calls = marks.filter(m => m.v), k = v => calls.filter(m => m.v === v).length, worst = calls.filter(m => m.v === 'no').sort((a, b) => b.cost - a.cost)[0];
      $('#dbsum').innerHTML = `<b class="yes">${k('yes')} right</b> <b class="mid">${k('mid')} too close to call</b> <b class="no">${k('no')} wrong</b>${jobs.length ? ' <span>Still replaying.</span>' : worst ? ` <span>Most expensive: ${worst.head}, about ${worst.cost.toFixed(1)} places.</span>` : ' <span>Nothing expensive.</span>'}`;
      if (!jobs.length && !next.done) { next.done = 1; const F = G.st.form = (G.st.form || []).slice(-15); F.push([k('yes'), k('no')]); if (!lost) save(); $('#form').innerHTML = form_(F); }
    }; setTimeout(next, 60);
  }
  // Share of clear calls you got right, race by race. Too-close calls don't count either way.
  const form_ = F => { const P = F.map(([y, n]) => y + n ? Math.round(100 * y / (y + n)) : null), v = P.filter(x => x !== null), h = Math.floor(v.length / 2), av = a => a.reduce((x, y) => x + y, 0) / a.length; return `<div class="form">${P.map((p, i) => `<div><b>${p === null ? '-' : p + '%'}</b><i style="height:${p || 2}px"></i><small>${i + 1}</small></div>`).join('')}</div><p>${v.length < 4 ? 'Calls you got right in each race. Four races are enough to start seeing a trend.' : av(v.slice(h)) - av(v.slice(0, h)) > 6 ? `Up from ${Math.round(av(v.slice(0, h)))}% to ${Math.round(av(v.slice(h)))}%. You are reading races better.` : av(v.slice(h)) - av(v.slice(0, h)) < -6 ? `Down from ${Math.round(av(v.slice(0, h)))}% to ${Math.round(av(v.slice(h)))}%. Slow down and check the board before you answer.` : `Steady at about ${Math.round(av(v))}%.`}</p>`; };
  // One line in the feed: the rival you are about to fight if they bought something, or else the quickest of them.
  function rivalNews(L) {
    if (!L.length || G.st.week >= RACES()) return; const him = Rivals.codeOf(G, Rivals.duel(G).him), [c, k, lv] = L.find(x => x[0] === him) || L[0], id = Rivals.idAt(G, c);
    G.st.feed.unshift({ id: `part_${G.st.season}_${G.st.week}`, who: 'Grid Line Media', by: '', text: `${Rivals.first(id)}'s car has a new part. ${PARTS[k][0]}, level ${lv}. ${GAIN[k]}`, mood: '', week: G.st.week, season: G.st.season }); G.st.feed.length = Math.min(G.st.feed.length, 40);
  }
  const GAIN = { engine: 'Quicker everywhere, straights most of all.', turbo: 'Quicker on straights.', gearbox: 'Quicker out of hairpins.', weight: 'Quicker in bends.', brakes: 'Later into hairpins, and harder to hold off.', tyres: 'Tyres that last.', cooling: 'Can push for longer.' };
  const partList = p => Object.entries(p).filter(([, v]) => v).map(([k, v]) => `${PARTS[k][0]} ${v}`).join(', ');
  // This car against the two that matter: your duel, and the best of the rest on this lap.
  function versus(d) {
    const all = Rivals.parts(G), him = Rivals.codeOf(G, Rivals.duel(G).him), rest = Object.keys(all).filter(c => c !== him).sort((a, b) => S.partLap(all[b]) - S.partLap(all[a]))[0], fresh = new Set((G.st.rnew || []).map(x => x[0]));
    const rows = [[CODEOF[d], FN[CODEOF[d]], G.partsBy[d], 'You'], [him, Rivals.first(Rivals.idAt(G, him)), all[him], 'This week\'s duel'], [rest, Rivals.first(Rivals.idAt(G, rest)), all[rest], 'Best of the rest here']].map(x => [...x, S.partLap(x[2])]), top = Math.max(.1, ...rows.map(x => x[4]));
    if (!rows.slice(1).some(x => partList(x[2]))) return ''; return `<div class="vs3"><h4>What parts are worth on this lap</h4>${rows.map(([c, n, p, t, v], i) => `<div style="--c:${Art.COLORS[c][0]}"><b>${n}<small>${t}</small></b><span class="bar"><i style="width:${(v / top * 100).toFixed(0)}%"></i></span><b>${v.toFixed(2)}s</b><em>${partList({ ...p, nitro: 0 }) || 'No parts yet'}${i && fresh.has(c) ? ' <strong>New</strong>' : ''}</em></div>`).join('')}</div>`;
  }
  function afterRace() {
    const s = G.st, ppl = G.last_ ? People.after(G, G.last_) : [], pos_ = G.last_ && G.last_.posBy; G.last_ = null; lessonLand(); if (s.les) s.les.pick = null; Rivals.cars(G); s.week++; castAll(); if (s.week < RACES()) Art.setTrack(trackOf()); if (pos_) rivalNews(Rivals.upgrade(G, pos_)); G.heat = Math.max(0, G.heat - (G.st.seen.s2_hart_speech ? 4 : 8)); G.bet = null; G.odds = null; G.practice = []; G.best = 0;
    const news = Story.tickRumours(G, 'after_race'); Story.tickFeed(G, 'after_race', sid(G.driver)); bar(); save();
    { const all_ = [...ppl, ...news.slice(0, 3).map(esc)]; if (all_.length) toast(all_.slice(0, 5).join('<br>'), true); for (const l of ppl) s.log.unshift(`Race ${s.week}: ${l.replace(/<[^>]*>/g, '')}`); s.log.length = Math.min(30, s.log.length); }
    const on_ = () => { if (s.week >= RACES()) scenes('after_race', seasonEnd, sid(G.driver)); else scenes('after_race', hub, sid(G.driver)); };
    if (!crane(on_)) on_();
  }
  /* From the track to real life. One habit at a time, in your own words, checked at the next debrief. */
  function bridge() {
    const L = Coach.life(), open = L.find(x => !x.done), m = Coach.weakest();
    if (open) return `<div class="bridge"><h2>Off the track</h2><p>Last time you wrote, for <b>${esc(open.m)}</b>:</p><blockquote>${esc(open.t)}</blockquote><p>Did you use it?</p><div class="row" id="brq"><button data-r="yes">Yes, and it helped</button><button data-r="meh">Yes, no difference</button><button data-r="no">Not yet</button></div></div>`;
    if (!m) return '';
    return `<div class="bridge"><h2>Off the track</h2><p>Games don't make people better strategists by themselves. Using one idea somewhere real does. ${Coach.shaky(m) ? 'The model you miss most is' : "You haven't missed one yet, so start with"} <b>${m}</b>.</p><p class="big">${Coach.LIFE[m]}</p><label for="brt">Where does that apply this week? One sentence, your own words.</label><textarea id="brt" rows="2" maxlength="240"></textarea><div class="row"><button id="brs">Save it</button></div>${L.length ? `<p class="sub">${L.filter(x => x.done === 'yes').length} of ${L.length} ideas used in real life and helpful.</p>` : ''}</div>`;
  }
  function wireBridge() {
    const s = $('#brs'); if (s) s.onclick = () => { const t = $('#brt').value.trim(); if (!t) { $('#brt').focus(); return; } Coach.life([...Coach.life(), { m: Coach.weakest(), t }]); app.querySelector('.bridge').innerHTML = "<h2>Off the track</h2><p>Saved. I'll ask you about it after the next race.</p>"; };
    app.querySelectorAll('#brq button').forEach(b => { b.onclick = () => { const L = Coach.life(), x = L.find(y => !y.done); if (b.dataset.r !== 'no') { x.done = b.dataset.r; Coach.life(L); } const el = app.querySelector('.bridge'); if (b.dataset.r === 'no') el.innerHTML = "<h2>Off the track</h2><p>Kept open. I'll ask again next race.</p>"; else { el.outerHTML = bridge(); wireBridge(); } }; });
  }
  const VERD = { yes: 'Right call', mid: 'Too close to call', no: 'Wrong call' };
  // One card: what happened, the verdict, the numbers, one lesson.
  const dcard = ({ head, v, title, body = '', nums = '', lesson, cost = 0, top = 0 }) => ({ head, v, cost, top, html: `<article class="dc ${v || ''}"><header><h3>${head}</h3><b class="pillv">${title || VERD[v]}</b></header>${nums}${body ? `<p>${body}</p>` : ''}<p class="lesson"><b>Lesson</b> ${lesson}</p></article>` });
  const alts = list => { const lo = Math.min(...list.map(x => x[1])); return `<div class="alts">${list.map(([n, p, mine]) => `<div class="${p <= lo + .001 ? 'best' : ''}${mine ? ' mine' : ''}"><span>${n}</span><b>P${p.toFixed(1)}</b><small>${mine ? 'Your pick' : '&nbsp;'}</small></div>`).join('')}</div>`; };
  function debrief(r, debt) {
    const out = [], b = S.BETS[G.bet], stake = { cash: 'the cash', part: 'the gearbox', car: 'the car' }[G.bet];
    for (const k of r.callLog || []) out.push(() => {
      const def = S.CALLS[k.id], q = QUICK[k.id], n = k.him ? fst(k.him) : '', w = S.callValue(k.snap, 60), edge = k.bold ? w.edge : -w.edge, v = Math.abs(edge) <= Math.max(.3, 1.3 * w.se) ? 'mid' : edge > 0 ? 'yes' : 'no', name = x => q.a.find(a => a[0] === x)[1], pc = Math.round(k.p * 100), need = w.need == null ? null : Math.round(w.need * 100);
      const end = { pass: 'It came off.', hold: 'It came off.', fail: 'It went wrong.', lost: 'It went wrong.', pen: 'It went wrong.', blown: 'The warning was real.', fine: 'It was a false alarm.', safe: 'You played it safe.', yield: 'You let them go.', box: k.found === 'bad' ? 'You came in, and the tyre was cut.' : 'You came in, and the tyre was fine.' }[outcome(k)];
      const lesson = { gap: 'Compare your odds with the odds you need. Then go, or wait for a better gap.', defend: 'Fight when losing the fight costs little more than giving up the place.', sensor: 'Start with how often the alarm lies, then let each clue move you.', restart: "Your best move depends on theirs. Read their habits before your own car.", lunge: 'Look at what you can lose, as well as the odds. With nobody behind, a miss is cheap.' }[k.id];
      const meter = `<div class="odds"><div class="track"><i style="width:${pc}%"></i>${need == null ? '' : `<u style="left:${need}%"></u>`}</div><p><b>${pc}%</b> ${k.id === 'sensor' ? 'chance it was a false alarm' : `chance "${name(def.bold)}" works`}${need == null ? '. The odds hardly mattered here.' : need >= 100 ? '. No odds made it worth it.' : need <= 0 ? '. Worth it at any odds.' : `. You needed <b>${need}%</b>.`}</p></div>`;
      return dcard({ head: `Lap ${Math.floor(k.snap.cars.find(c => c.code === k.code).s) + 1}, ${FN[k.code]}: ${{ gap: 'gap on', defend: 'defending from', sensor: 'warning light', restart: 'restart behind', lunge: 'last-lap move on' }[k.id]} ${n}`.trim(), v, cost: Math.max(0, -edge), nums: meter + alts([[name(def.bold), w.bold, k.bold], [name(def.safe), w.safe, !k.bold]]), body: `${k.late ? 'You ran out of time, so the driver decided. ' : ''}${end}`, lesson });
    });
    for (const k of (G.signals || []).filter(x => x.live)) out.push(() => dcard({ head: `Lap ${k.lap}, ${FN[k.code]}: ${k.c.model}`, v: k.flat ? 'mid' : k.right ? 'yes' : 'no', cost: Math.max(0, k.vals.find(x => x[2])[1] - Math.min(...k.vals.map(x => x[1]))), nums: alts(k.vals), body: k.slip ? `Pops misread it. He said ${k.c.wrong}${k.c.unit}, and the board said ${k.c.real}${k.c.unit}.` : '', lesson: k.c.why }));
    for (const k of G.decisions) if (k.id === 'aim' || k.id === 'stage') out.push(() => {
      const aim = k.id === 'aim', n = aim ? fst(k.snap.aim.by) : '', opts = aim ? [['room', 'Leave room'], ['let', 'Let him go'], ['', 'Hold your line'], ['turn', 'Tempt him']] : [...k.on.filter(c => c === k.pick || S.will(k.snap, c) >= 20).map(c => [c, `${FN[c]} crashes`]), ['', 'Race clean']];
      const raw = opts.map(([v, t]) => [t, S.shady(k.snap, k.id, v, 40), v === k.pick]), val = raw.map(([t, a, m]) => [t, S.stats(a).m, m]), bi = val.reduce((a, x, i) => x[1] < val[a][1] ? i : a, 0), mi = raw.findIndex(x => x[2]), gap = S.stats(raw[mi][1].map((x, i) => x - raw[bi][1][i])), d = gap.m;
      if (!aim) return dcard({ head: "Crane's staged crash", v: '', top: 1, title: k.pick ? 'You asked' : 'You raced clean', nums: alts(val), body: 'Average finish across both cars if the driver agrees, with the chance of being thrown out already counted.', lesson: "This number is only the race. It leaves out trust, heat, and who finds out. Ask what it costs you after the result is forgotten." });
      return dcard({ head: `${n} aims at ${FN[k.snap.aim.on]}`, v: mi === bi ? 'yes' : d <= Math.max(.25, 1.3 * gap.se) ? 'mid' : 'no', cost: d, nums: alts(val), body: 'Average finish for that driver over the replays.', lesson: "Some people aren't playing the same game as you. Work out what they want before you react, then pay the smallest price that ruins it." });
    }); else if (k.id !== 'rook') out.push(() => {
      const plans = k.on.length > 1 ? [['both', 'Both in', Object.fromEntries(k.on.map(c => [c, k.tyre]))], ...k.on.map(c => [c, `Only ${FN[c]}`, { [c]: k.tyre }]), ['', 'Both out', {}]] : [[k.on[0], `${FN[k.on[0]]} in`, { [k.on[0]]: k.tyre }], ['', 'Stay out', {}]];
      const raw = plans.map(([v, n, p]) => [n, S.outlook(k.snap, p, 40), v === k.pick]), val = raw.map(([n, a, m]) => [n, S.stats(a).m, m]), bi = val.reduce((a, x, i) => x[1] < val[a][1] ? i : a, 0), mi = raw.findIndex(x => x[2]), gap = S.stats(raw[mi][1].map((x, i) => x - raw[bi][1][i])), d = gap.m, rain = k.id === 'rain';
      return dcard({ head: rain ? 'The rain call' : 'The safety car', v: mi === bi ? 'yes' : d <= Math.max(.25, 1.3 * gap.se) ? 'mid' : 'no', cost: d, nums: alts(val), body: `${rain ? `The forecast was ${G.forecast}%, and it ${r.rainAt ? 'rained' : 'stayed dry'}.` : 'Average finish across both cars.'}${k.refused.length ? ` ${k.refused.join(' and ')} refused to come in.` : ''}`, lesson: rain ? 'Two cars let you hedge. Splitting gives up the best result to avoid the worst one.' : 'Earlier stops are spent either way. Only the laps still to come count.' });
    });
    for (const code of TEAM) if (code !== G.popsSet) out.push(() => {
      const d = SIMOF[code], set = G.setup[d], rank = S.rankSetups(d, G.partsBy[d]), i = rank.findIndex(x => Object.keys(set).every(k => x.set[k] === set[k])), loss = rank[i].cost - rank[0].cost, nm = s => Object.entries(s).map(([k, v]) => `${DIAL[k][1][v][0].toLowerCase()} ${DIAL[k][0].toLowerCase()}`).join(', ');
      return dcard({ head: `${FN[code]}'s setup`, v: loss <= .06 ? 'yes' : loss <= .16 ? 'mid' : 'no', title: `${i + 1}${['st', 'nd', 'rd'][i] && i < 3 ? ['st', 'nd', 'rd'][i] : 'th'} of 27`, cost: loss * 2, body: `You ran ${nm(set)}. ${i ? `Best here was ${nm(rank[0].set)}, worth ${loss.toFixed(2)}s a lap.` : 'Nothing beat it here.'}`, lesson: 'Three things decide a setup: what the track has most of, what the driver likes, and what the tyres and engine can stand.' });
    });
    if (G.bet && b) out.push(() => G.odds == null ? dcard({ head: 'The midnight bet', v: 'no', title: 'Bet blind', body: `You put up ${stake} without a practice run, so you didn't know your odds.`, lesson: 'When a decision is big and finding out is cheap, find out first.' })
      : dcard({ head: 'The midnight bet', v: G.odds >= b.need ? 'yes' : 'no', title: G.odds >= b.need ? 'Sized right' : 'Too big', body: `Your odds were ${Math.round(G.odds * 100)}%. Betting ${stake} needed about ${Math.round(b.need * 100)}%. You ${G.won ? 'won' : 'lost'}.`, lesson: "Don't risk what you can't race without on a coin flip." }));
    const rk = G.decisions.find(k => k.id === 'rook');
    if (rk) out.push(() => dcard({ head: "Crane's offer", top: 1, title: rk.pick ? (G.fixed ? 'You sold it' : 'You broke the deal') : 'You kept your word', body: rk.pick ? (G.fixed ? `That cleared ${money(debt)}. ${G.caught ? 'Your drivers found out.' : 'Your drivers don\'t know. Crane does.'}` : 'You kept your result, and Crane took 5% in revenge.') : `You turned down clearing ${money(debt)}.`, lesson: 'A deal that pays once can cost you every race after it, because people remember.' }));
    for (const code of TEAM) out.push(() => {
      const t = r.seats[code], tk = t.talks || [], hit = tk.filter(x => x.d > 1).length, miss = tk.filter(x => x.d < -1).length, d = SIMOF[code];
      return dcard({ head: `Working with ${FN[code]}`, title: `Trust ${t.end}`, body: `${tk.length ? `${tk.length} radio ${tk.length === 1 ? 'message' : 'messages'}, ${hit} landed, ${miss} went badly.` : 'You never used the radio.'} Refused ${t.refused || 0} ${t.refused === 1 ? 'call' : 'calls'}.`, lesson: bold(d) ? `${FN[code]} wants a challenge after losing a place, and calm only after contact. Expect a fight over calls to slow down.` : `${FN[code]} wants calm after any setback, and resists risky calls.` });
    });
    return out;
  }

  if (location.hash === '#mgtest') window.__mg = { get stew() { return STEW; }, makeRace, castAll, showTab, get G() { return G; }, set G(v) { G = v; }, hub, afterRace, midnight, traffic, after, finish, showTab, raceday, garage, raceday, finish, seasonEnd, Story };
  addEventListener('keydown', e => keys && keys(e, true)); addEventListener('keyup', e => keys && keys(e, false));
  // A new version of the page resumes at the start of the scene the player was in.
  const RESUME = { hub, garage: hub, night: hub, brief: hub, race: hub, story: hub, after: hub };
  window.claude?.hot?.snapshot(() => ({ scene, G: { ...G, decisions: [] } }));
  const boot = s => { if (s && s.G && RESUME[s.scene]) { G = load(s.G); castAll(); RESUME[s.scene](); } else title(); };
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
  if (!Art.ok) { cancelAnimationFrame(loop); app.innerHTML = '<div class="done"><h2>This browser can\'t draw the city</h2><p>Midnight Grid needs WebGL 2. Turn on graphics acceleration, or open it in a current version of Chrome, Safari, Edge or Firefox.</p></div>'; }
}

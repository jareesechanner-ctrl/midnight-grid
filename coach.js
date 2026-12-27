// The strategy layer: live data, the moments worth stopping for, Pops' advice (sometimes from a misread gauge), and the notebook.
const Coach = (() => {
  const S = Sim, secs = (a, b) => Math.abs(a.s - b.s) * S.BASE, f1 = x => x.toFixed(1), f2 = x => x.toFixed(2);
  const near = r => { const me = S.meOf(r), o = S.order(r).filter(c => !c.out), i = o.indexOf(me); return { me, up: o[i - 1], back: o[i + 1] }; };
  // A reading every quarter lap, so "closing by 0.1 a lap" comes from what really happened.
  function sample(r, h) {
    const { me, up, back } = near(r); if (h.length && me.s - h[h.length - 1].s < 0.25) return;
    h.push({ s: me.s, up: up?.code, gu: up ? secs(up, me) : 0, back: back?.code, gb: back ? secs(me, back) : 0 }); if (h.length > 12) h.shift();
  }
  function closing(h, side, code, gapNow, s) {
    const g = side === 'up' ? 'gu' : 'gb', old = h.find(x => x[side] === code && s - x.s >= 0.7 && s - x.s <= 1.6);
    return old ? (old[g] - gapNow) / (s - old.s) : null;
  }
  const wearPerLap = (me, mode) => S.WEAR[me.tyre] * me.wearK * S.MWEAR[mode || me.mode] * 1.05;
  const name = c => (S.FIRST || {})[c.code] || c.name.split(' ')[0];
  function board(r, h) {
    const { me, up, back } = near(r), left = Math.max(0, S.LAPS - me.s), out = [];
    const gap = (label, c, side, sign) => {
      if (!c) return out.push([label, 'Clear', 'nobody there']);
      const g = secs(c, me), v = closing(h, side, c.code, g, me.s);
      out.push([`${label}: ${c.mine ? c.name.split(' ')[0] : name(c)}`, `${f1(g)}s`, v === null ? 'measuring' : Math.abs(v) < 0.04 ? 'steady' : `${v > 0 ? '▼ closing' : '▲ opening'} ${f2(Math.abs(v))}/lap`, v === null || Math.abs(v) < 0.04 ? '' : v * sign > 0 ? 'good' : 'warn']);
    };
    gap('Ahead', up, 'up', 1); gap('Behind', back, 'back', -1);
    const tl = Math.max(0, (S.CLIFF - me.wear) / wearPerLap(me));
    out.push([{ S: 'Softs', M: 'Mediums', W: 'Wets' }[me.tyre], `${Math.round(me.wear)}% worn`, `${f1(tl)} laps to cliff, ${f1(left)} left`, tl >= left ? 'good' : tl < 1 ? 'bad' : 'warn']);
    out.push(['Engine', `${Math.round(me.temp)}°`, me.eng < 99 ? `damage: ${Math.round(me.eng)}% left` : `damage at ${S.HOT}°`, me.temp > S.HOT || me.eng < 50 ? 'bad' : me.temp > 107 || me.eng < 90 ? 'warn' : 'good']);
    out.push(['Brakes', `${Math.round(me.brk)}%`, me.brk < 40 ? 'fading, losing time' : 'fine', me.brk < 25 ? 'bad' : me.brk < 40 ? 'warn' : 'good']);
if (me.wing) out.push(['Bodywork', 'Broken', '0.7s a lap: pit to fix', 'bad']); else out.push(['Battery', `${Math.round(me.bat)}%`, me.boost > 0 ? 'boosting' : me.bat >= S.BOOST ? `${Math.floor(me.bat / S.BOOST)} ${me.bat >= S.BOOST * 2 ? 'shots' : 'shot'} ready` : 'charging', me.bat >= S.BOOST ? 'good' : '']);
    return out;
  }
  /* Lap times. A clean lap has no stop, rain, safety car or mistake in it. Only clean laps can be compared. */
  const FLAG = [[4, 'pit stop'], [1, 'safety car'], [2, 'rain'], [8, 'mistake'], [16, 'won a duel'], [32, 'race start']], flagOf = l => FLAG.filter(([b]) => l.f & b).map(x => x[1]).slice(0, 2).join(', ');
  const avg = a => a.reduce((t, x) => t + x, 0) / a.length, WOBBLE = 0.3;
  // The clean laps since the last stop, newest last.
  const stint = c => { const out = []; for (let i = c.laps.length - 1; i >= 0; i--) { const l = c.laps[i]; if (l.f & 4) break; if (!l.f && l.n > 1) out.unshift(l); } return out; };
  // How much slower the newest two clean laps are than the two before them. Null if there aren't four in a row at the same pace.
  function drift(c) { const s = stint(c).slice(-4); if (s.length < 4 || new Set(s.map(l => l.mode === 'attack' ? 'push' : l.mode === 'block' ? 'hold' : l.mode)).size > 1) return null; return avg(s.slice(2).map(l => l.t)) - avg(s.slice(0, 2).map(l => l.t)); }
  // Average gain a lap on another car, over the last three laps clean for both.
  function against(c, k) { const p = c.laps.filter(l => !l.f && l.n > 1).map(l => [l, k.laps.find(x => x.n === l.n)]).filter(([, x]) => x && !x.f).slice(-3); return p.length < 2 ? null : { d: avg(p.map(([l, x]) => x.t - l.t)), n: p.length }; }
  // One sentence on what the laps say, and one on what to do with it.
  function readLaps(r, c) {
    const L = c.laps, l = L[L.length - 1]; if (!l) return { head: 'First lap under way', say: 'Times appear at the line.', tone: '' };
    const left = Math.max(0, S.LAPS - c.s), prev = L.filter(x => !x.f && x.n > 1 && x !== l).pop(), dl = prev && !l.f && l.n > 1 ? l.t - prev.t : null;
    const vf = versus(r, l), head = `Lap ${l.n}: <b>${l.t.toFixed(2)}</b>${vf === null ? '' : ` <i class="${vf > 0.05 ? 'dn' : vf < -0.05 ? 'up' : ''}">${vf > 0 ? '+' : ''}${vf.toFixed(2)} vs field</i>`}`;
    if (l.n === 1) return { head, say: 'The start is always messy. Judge from lap 2.', tone: '' };
    if (l.f & 28) return { head, say: `That lap includes a ${l.f & 4 ? 'pit stop' : l.f & 8 ? 'mistake' : 'won duel'}, so it isn't your real pace. Wait for the next one.`, tone: '' };
    if (l.f) { const p = c.laps.slice(-2).filter(x => !(x.f & 60)).map(x => versus(r, x)).filter(x => x !== null), m = p.length ? avg(p) : vf || 0, wet = r.rain && c.tyre !== 'W'; return { head, tone: m > WOBBLE ? 'warn' : m < -WOBBLE ? 'good' : '', say: `${flagOf(l)[0].toUpperCase()}${flagOf(l).slice(1)}, so only compare with the field. ${m > WOBBLE ? `You're losing ${m.toFixed(1)}s a lap to them${wet ? ' on dry tyres. Wets fix that' : ''}.` : m < -WOBBLE ? `You're gaining ${(-m).toFixed(1)}s a lap on them.` : 'You are matching them.'}` }; }
    const d = drift(c), tyre = S.tyreCost(c.wear), o = S.order(r).filter(k => !k.out), up = o[o.indexOf(c) - 1], back = o[o.indexOf(c) + 1];
    if (d !== null && d > WOBBLE) return { head, tone: 'warn', say: `Losing ${d.toFixed(1)}s a lap over four laps. That's a trend. Tyre wear now costs ${tyre.toFixed(1)}s a lap. A stop costs ${S.PIT}s. ${f1(left)} laps left to earn it back.` };
    const ahead = up && against(c, up), gap = up ? secs(up, c) : 0;
    if (ahead && ahead.d > 0.1 && gap > 0.5) { const n = gap / ahead.d; return { head, tone: 'good', say: `${ahead.d.toFixed(1)}s a lap faster than ${up.mine ? up.name.split(' ')[0] : name(up)}. Gap ${f1(gap)}s, so ${f1(n)} laps to catch. ${n < left ? 'Enough time. No need to push.' : 'Not enough time at this pace.'}` }; }
    const behind = back && against(c, back), gb = back ? secs(back, c) : 0;
    if (behind && behind.d < -0.1 && gb < 4) { const n = gb / -behind.d; return { head, tone: 'warn', say: `${back.mine ? back.name.split(' ')[0] : name(back)} is ${(-behind.d).toFixed(1)}s a lap faster. ${n < left ? `Here in about ${f1(n)} laps.` : "Won't reach you in time."}` }; }
    if (dl !== null && Math.abs(dl) > 0.05 && prev.mode !== l.mode && (prev.mode === 'save' || l.mode === 'save' || prev.mode === 'push' || l.mode === 'push')) return { head, tone: '', say: `You changed pace from ${prev.mode} to ${l.mode}. The clock is showing your order, nothing else.` };
    return { head, tone: '', say: dl !== null && Math.abs(dl) > 0.05 ? 'One lap moves about 0.3s by luck and traffic. Wait for two or three the same way.' : 'Steady. Nothing to act on.' };
  }
  // The middle lap time of everyone running that lap. Rain and safety cars slow them all, so this comparison survives both.
  const field = (r, n) => { const t = r.cars.map(c => c.laps.find(l => l.n === n)).filter(Boolean).map(l => l.t).sort((a, b) => a - b); return t.length > 2 ? t[t.length >> 1] : null; };
  const versus = (r, l) => { const f = field(r, l.n); return f === null ? null : l.t - f; };
  const behind_ = (r, l) => l.at - Math.min(...r.cars.map(c => c.laps.find(x => x.n === l.n)?.at ?? Infinity));
  /* Three sectors. Compared with the field on the same lap, averaged over the last three laps without a stop or a mistake. */
  const SEC = () => [[0, 1], [2, 3], [4, 5]].map(p => p.map(i => S.SECTIONS[i].name));
  const mid = a => { a = [...a].sort((x, y) => x - y); return a[a.length >> 1]; };
  function sectors(r, c) {
    const L = c.laps.filter(l => l.sec && l.n > 1 && !(l.f & 29)).slice(-3); if (!L.length) return null;
    const d = [0, 1, 2].map(i => avg(L.map(l => { const all = r.cars.map(k => k.laps.find(x => x.n === l.n)).filter(x => x && x.sec).map(x => x.sec[i]); return l.sec[i] - mid(all); }))), w = d.indexOf(Math.max(...d));
    return { d, n: L.length, worst: w, lost: avg(L.map(l => l.lost)), t: avg(L.map(l => l.t)) };
  }
  // How tightly the last laps cluster against the field. A wide spread is a warning before the mistake.
  function steady(r, c) { const v = c.laps.filter(l => l.n > 1 && !(l.f & 29)).slice(-5).map(l => versus(r, l)).filter(x => x !== null); if (v.length < 3) return null; const m = avg(v); return Math.sqrt(avg(v.map(x => (x - m) ** 2))); }
  const secTone = d => d > 0.12 ? 'dn' : d < -0.12 ? 'up' : 'eq';
  const secBars = (r, c) => { const s = sectors(r, c); return s ? `<div class="secs">${s.d.map((d, i) => `<span class="${secTone(d)}"><small>S${i + 1}</small>${d > 0 ? '+' : ''}${d.toFixed(1)}</span>`).join('')}</div>` : ''; };
  // Is the driver slow, or stuck? Time lost behind other cars is measured, not guessed.
  function diagnose(r, c) {
    const s = sectors(r, c), st = steady(r, c); if (!s) return '<p>Needs one clean lap: no stop, mistake, duel or safety car.</p>'; const N = SEC(), up = S.order(r)[S.order(r).indexOf(c) - 1];
    return `<div class="dg"><div><small>Real pace</small><b>${s.t.toFixed(2)}</b><span>lap time</span></div><div><small>In clear air</small><b>${(s.t - s.lost).toFixed(2)}</b><span>${s.lost > 0.3 ? `${s.lost.toFixed(1)}s a lap lost in traffic` : 'no traffic problem'}</span></div><div><small>Consistency</small><b>${st === null ? '-' : `±${st.toFixed(2)}`}</b><span>${st === null ? 'needs 3 laps' : st < 0.3 ? 'steady' : st < 0.7 ? 'normal' : 'erratic, mistake coming'}</span></div></div>
<div class="secl">${s.d.map((d, i) => `<div class="${secTone(d)}"><small>Sector ${i + 1}: ${N[i].join(', ')}</small><b>${d > 0 ? '+' : ''}${d.toFixed(2)}</b></div>`).join('')}</div><p>${s.lost > 0.5 ? `<b>Stuck, not slow.</b> ${up ? `${name(up)} is the problem.` : ''} Pushing harder won't fix it. Pass, stop into clear air, or wait and save tyres.` : s.d[s.worst] > 0.25 && s.d[s.worst] > 1.8 * Math.max(0.05, avg(s.d.filter((_, i) => i !== s.worst))) ? `<b>One bottleneck: sector ${s.worst + 1}.</b> The other two are fine, so pushing everywhere mostly burns tyres.` : avg(s.d) > 0.15 ? '<b>Slow everywhere.</b> That points to the car or the order: tyres, engine, pace or risk.' : '<b>No bottleneck.</b> Protect what you have.'}</p>`;
  }
  // Gap to the leader at the line, lap by lap. Every lap counts here, so the line never breaks.
  function lapChart(r, cars) {
    const all = cars.flatMap(c => c.laps.map(l => behind_(r, l))); if (!all.length) return '<p class="sub">No laps finished yet.</p>';
    const W = 640, H = 230, L = 46, R = 74, T = 16, B = 30, step = [1, 2, 5, 10, 20].find(x => Math.max(...all) / x <= 5) || 40, hi = Math.max(step, Math.ceil(Math.max(...all) / step) * step), X = n => L + (n - 1) / (S.LAPS - 1) * (W - L - R), Y = t => T + t / hi * (H - T - B); let g = '';
    for (let t = 0; t <= hi + 0.01; t += step) g += `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${L - 8}" y="${Y(t) + 5}" text-anchor="end">${t ? `${t}s` : 'Lead'}</text>`;
    for (let n = 1; n <= S.LAPS; n++) g += `<text x="${X(n)}" y="${H - 8}" text-anchor="middle">${n}</text>`;
    const ends = cars.map(c => { const l = c.laps[c.laps.length - 1]; return l ? Y(behind_(r, l)) : 0; }); if (ends.length > 1 && Math.abs(ends[0] - ends[1]) < 18) { const m = Math.min(H - B - 9, Math.max(T + 9, (ends[0] + ends[1]) / 2)), k = ends[0] <= ends[1] ? -9 : 9; ends[0] = m + k; ends[1] = m - k; }
    cars.forEach((c, i) => { const col = c.code === 'REI' ? '#f0502f' : '#c86ad0', P = c.laps.map(l => [X(l.n), Y(behind_(r, l)), l]); if (!P.length) return;
      g += `<path d="M${P.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>` + P.map(p => p[2].f & 4 ? `<rect x="${p[0] - 5}" y="${p[1] - 5}" width="10" height="10" fill="#121923" stroke="${col}" stroke-width="2.5"/>` : `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${col}" stroke="#121923" stroke-width="2"/>`).join('') + `<text class="nm" x="${P[P.length - 1][0] + 12}" y="${ends[i] + 5}">${c.name.split(' ')[0]}</text>`; });
    for (let n = 1; n <= S.LAPS; n++) { const tip = cars.map(c => { const l = c.laps.find(x => x.n === n); return l ? `${c.name.split(' ')[0]}: ${behind_(r, l).toFixed(1)}s behind, lap ${l.t.toFixed(2)}s` : ''; }).filter(Boolean).join('\n'); if (tip) g += `<rect x="${X(n) - 26}" y="${T}" width="52" height="${H - T - B}" class="hit"><title>Lap ${n}\n${tip}</title></rect>`; }
    return `<svg class="lchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gap to the leader at the end of each lap">${g}</svg><p class="sub">Gap to the leader after each lap. Line going up means you're gaining, down means losing. A square is a lap with a pit stop.</p>`;
  }
  function lapTable(r, cars) {
    const n = Math.max(0, ...cars.map(c => c.laps.length)); if (!n) return '';
    const cells = (c, i) => { const l = c.laps[i]; if (!l) return '<td></td>'.repeat(4); const v = versus(r, l), why = flagOf(l); return `<td>${l.t.toFixed(2)}</td><td class="tx"><b class="${v === null ? '' : v > 0.05 ? 'dn' : v < -0.05 ? 'up' : ''}">${v === null ? '' : `${v > 0 ? '+' : ''}${v.toFixed(2)}`}</b>${why ? `<small>${why}</small>` : ''}</td><td>P${l.pos}</td><td>${l.f & 4 ? 'new' : `${l.wear}%`}</td>`; };
    return `<div class="runs"><table class="lt"><thead><tr><th>Lap</th>${cars.map(c => `<th>${c.name.split(' ')[0]}</th><th>vs field</th><th>Place</th><th>Tyres</th>`).join('')}</tr></thead><tbody>${Array.from({ length: n }, (_, i) => `<tr><td>${i + 1}</td>${cars.map(c => cells(c, i)).join('')}</tr>`).join('')}</tbody></table></div><p class="sub">"vs field" is your lap against the middle lap time of everyone on that lap. Minus means you gained. It still works in rain and behind a safety car, because they slow everyone.</p>`;
  }
  const PACE = [['push', 'Push'], ['hold', 'Hold'], ['save', 'Save']];
  // Each moment carries the number Pops is looking at, plus the number and advice you'd get if he misread it.
  function signal(r, h, asked) {
    const { me, up, back } = near(r), left = S.LAPS - me.s, who = me.name.split(' ')[0]; if (left < 1.2 || me.s < 0.8) return null;
    const due = (id, every) => asked[id] === undefined || me.s - asked[id] >= every;
    const wear = Math.round(me.wear), soft = left <= 4 ? 'S' : 'M', facts = list => list.filter(Boolean);
    if (me.temp > 108 && due('heat', 2.5)) return { id: 'heat', model: 'Stocks and flows', ask: `${who}'s engine is heating up. What do you do?`, options: PACE,
      facts: [['Engine temp', `${Math.round(me.temp)}°`], ['Damage starts', `${S.HOT}°`], ['Pushing settles at', `${Math.round(S.HEAT.push + me.heatK)}°`], ['Saving settles at', `${Math.round(S.HEAT.save + me.heatK)}°`], ['Laps left', f1(left)]],
      claim: v => `I make the engine ${v} degrees.`, real: Math.round(me.temp), wrong: 94, bad: 'push', unit: '°',
      why: `Temperature is a level that fills and drains, and pace is the tap. It moves slowly, so ask how many laps you have before ${S.HOT}°, and what you buy with them. Past the line, you pay in engine for the rest of the race.`, habit: 'What is filling up, how fast, and how long until it matters?' };
    if (me.calm < 36 && due('tilt', 3)) return { id: 'tilt', model: 'Cool head', ask: `${who} is ${me.calm < 22 ? 'seeing red' : 'getting frustrated'}. What do you do?`, options: [['safe', 'Dial risk to Safe'], ['push', 'Let them loose'], ['hold', 'Say nothing, hold pace']],
      facts: [['Composure', `${Math.round(me.calm)}%`], ['Below 50%', 'bolder, worse braking'], ['Below 20%', 'ignores Save and Hold'], ['Gap ahead', up ? `${f1(secs(up, me))}s` : 'clear'], ['Laps left', f1(left)]],
      claim: v => `I'd put ${who} at about ${v} percent.`, real: Math.round(me.calm), wrong: 71, bad: 'push', unit: '%',
      why: 'A frustrated driver takes more chances and has less skill to pull them off. Lower the stakes first, then calm them on the radio. Do the thinking when the head is clear.', habit: 'Am I doing this because it is right, or because I am annoyed?' };
    { const sc = sectors(r, me); if (sc && sc.lost > 0.3 && up && secs(up, me) < 1 && left > 1.5 && !me.pit && !r.rain && due('traffic', 3)) return { id: 'traffic', model: 'Slow or stuck?', ask: `${who}'s laps look slow. Is it the driver, or the traffic?`, options: [['attack', `Attack ${name(up)}`], [`pit${soft}`, 'Pit into clear air'], ['hold', 'Hold and wait']],
      facts: [['Lap time', `${sc.t.toFixed(2)}s`], ['In clear air', `${(sc.t - sc.lost).toFixed(2)}s`], [`Gap to ${name(up)}`, `${f1(secs(up, me))}s`], ['Tyres worn', `${wear}%`], ['Battery', `${Math.round(me.bat)}%`], ['Pit now', `rejoin P${S.rejoin(r, me).pos}`]],
      claim: v => `I make it ${v} seconds a lap lost behind ${name(up)}.`, real: sc.lost.toFixed(1), wrong: '0.1', bad: 'attack', unit: 's',
      why: `${who} would lap ${sc.lost.toFixed(1)}s quicker alone. More effort can't fix that, because effort isn't the problem. So you have three honest choices: get past, go where the road is clear, or wait and save tyres. A failed move often costs more than waiting.`, habit: 'Is this person slow, or is something in their way?' }; }
    if (me.brk < 45 && due('brake', 3)) return { id: 'brake', model: 'Margin of safety', ask: `${who}'s brakes are going. What now?`, options: PACE,
      facts: [['Brakes left', `${Math.round(me.brk)}%`], ['Time lost below', '40%'], ['Hold uses', `${f1(S.BRAKE.hold * me.brkK)}% a lap`], ['Save uses', `${f1(S.BRAKE.save * me.brkK)}% a lap`], ['Laps left', f1(left)]],
      claim: v => `I've got the brakes at ${v} percent.`, real: Math.round(me.brk), wrong: 78, bad: 'push', unit: '%',
      why: 'Work out what you need to finish, then keep a cushion for being slightly wrong.', habit: 'What do I need to reach the end, and what if I am slightly wrong?', pops: 'Heat leaves by one door.' };
    const dr = drift(me);
    if (dr !== null && dr > WOBBLE && left > 1.8 && !me.pit && !r.rain && due('laps', 3)) { const s = stint(me).slice(-4); return { id: 'laps', model: 'Signal or noise', ask: `${who}'s laps are getting slower. Is it real, and what do you do?`, options: [[`pit${soft}`, 'Pit now'], ['hold', 'Stay out, hold'], ['push', 'Push to win it back']],
      facts: [...s.map(l => [`Lap ${l.n}`, `${l.t.toFixed(2)}s`]), ['Tyres worn', `${wear}%`], ['Laps left', f1(left)]],
      claim: v => `I've got ${who} ${v} seconds a lap slower.`, real: dr.toFixed(2), wrong: '0.04', bad: 'hold', unit: 's',
      why: `One lap can move about 0.3s by luck. Four laps drifting the same way by ${dr.toFixed(1)}s is a signal. Then find the cause: tyres, engine, damage or traffic. The fix depends on the cause.`, habit: 'Is this one bad reading, or several pointing the same way?' }; }
    if (me.wear > 50 && left > 1.8 && !me.pit && !r.rain && due('tyre', 2.5)) return { id: 'tyre', model: 'Break-even', ask: `Box ${who} for fresh tyres, or stay out?`, options: [[`pit${soft}`, 'Pit now'], ['hold', 'Stay out, hold'], ['save', 'Stay out, save']],
      facts: [['Tyres worn', `${wear}%`], ['Wear a lap', `${Math.round(wearPerLap(me, 'hold'))}%`], ['Laps left', f1(left)], ['A stop costs', `${S.PIT}s`], ['Worn tyres cost now', `${f1(S.tyreCost(me.wear))}s a lap`]],
      claim: v => `I make the tyres ${v} percent worn.`, real: wear, wrong: 24, bad: 'hold', unit: '%',
      why: 'A stop is a price you pay now to earn time back every lap after. It pays only if there are enough laps left, and if you do not rejoin stuck behind someone.', habit: 'What does it cost up front, and is there enough time left to earn it back?', pops: 'Pace is a tap. A pit stop is a wall. Turn the tap first.' };
    if (back && !back.mine && due('threat', 2.2)) {
      const g = secs(me, back), v = closing(h, 'back', back.code, g, me.s);
      if (g < 6 && v !== null && v > 0.06 && (g < 1.3 || g / v < left + 1.5)) { const stop = me.wear > 38 && left > 3 && !r.rain; return { id: 'threat', rate: v, model: 'Second-order effects', ask: `${name(back)} is closing on ${who}. How do you answer?`, options: [['push', `Run from ${name(back)}`], g < 1.6 ? ['block', 'Shut the door'] : ['hold', 'Hold, and see'], stop ? [`pit${soft}`, `Stop before ${name(back)} does`] : ['save', 'Save now, fight later']],
        facts: [['Gap behind', `${f1(g)}s`], ['They gain', `${f2(v)}s a lap`], ['Laps left', f1(left)], ['Tyres worn', `${wear}%`], ['Their tyres', `${back.tyre === 'S' ? 'Softs' : back.tyre === 'W' ? 'Wets' : 'Mediums'}, ${Math.round(back.wear)}%`]],
        claim: x => `I've got ${name(back)} ${x} seconds back.`, real: f1(g), wrong: f1(g + 2.6), bad: stop ? `pit${soft}` : 'save', unit: 's',
        why: 'Running away now spends tyres and engine you will want later. Doing nothing may cost the place today. Follow each choice two steps on before picking.', habit: 'And then what? What does this cost me three laps from now?' }; }
    }
    { const f = up && !up.mine && secs(up, me) < 1 ? up : null, b = back && !back.mine && secs(me, back) < 1 ? back : null, o = f || b; if (o && left > 1.6 && API.line && due('apex', 4)) { const sp = S.SECTIONS.reduce((t, q, i) => t + (q.type === 'speed' ? q.end - (i ? S.SECTIONS[i - 1].end : S.SECTIONS[S.SECTIONS.length - 1].end - 1) : 0), 0);
      return { id: 'apex', rival: o, model: 'Now or later', ask: f ? `${who} is on ${name(f)}'s tail. Which way through the corners?` : `${name(b)} is right behind ${who}. Which way through the corners?`, options: [['early', 'Turn in early'], ['mid', 'Normal line'], ['late', 'Turn in late']],
        facts: [['Straights on this track', `${Math.round(sp * 100)}%`], [f ? 'Gap ahead' : 'Gap behind', `${f1(f ? secs(f, me) : secs(me, b))}s`], [`${name(o)}'s line`, { early: 'Early', mid: 'Normal', late: 'Late' }[o.line]], ['Your line now', { early: 'Early', mid: 'Normal', late: 'Late' }[me.line]], ['Laps left', f1(left)]],
        claim: x => `I make it ${x} percent straights.`, real: Math.round(sp * 100), wrong: sp > .3 ? 14 : 46, bad: sp > .3 ? 'early' : 'late', unit: '%',
        why: 'Early gives you the place now and charges you on the way out. Late costs you going in and pays on the next straight. So ask where the long straights are, and what the other driver is already doing.', habit: 'Do I need this now, or is it worth more after the next corner?' }; } }
    if (up && !up.mine && due('catch', 2.2)) {
      const g = secs(up, me), v = closing(h, 'up', up.code, g, me.s), quiet = me.s > 2 && Object.values(asked).every(at => me.s - at >= 2);
      if (v !== null && (v > 0.07 || quiet) && g > 0.6 && g < 6) {
        const laps = v > 0.02 ? g / v : Infinity;
        const stop = me.wear > 30 && left > 3.5 && !r.rain, tired = up.wear > me.wear + 10; return { id: 'catch', gap: g, model: 'Gap Ladder', ask: `${who} is ${f1(g)}s behind ${name(up)}. How do you get there?`, options: [['push', laps < left ? 'Push, get there sooner' : 'Push, make the sum work'], ['save', laps < left ? 'Save, strike at the end' : `Save, settle for P${S.posOf(r, me)}`], stop ? [`pit${soft}`, `Stop first and jump ${name(up)}`] : ['hold', tired ? `Hold. ${name(up)}'s tyres go first` : 'Hold']],
          facts: [[`Gap to ${name(up)}`, `${f1(g)}s`], [v >= 0 ? 'Closing' : 'Losing', `${f2(Math.abs(v))}s a lap`], ['Laps left', f1(left)], ['Engine temp', `${Math.round(me.temp)}°`], ['Tyres worn', `${wear}%`], ['Their tyres', `${Math.round(up.wear)}% worn`]],
          claim: x => `I've got us closing at ${x} a lap.`, real: f2(v), wrong: f2(v > 0.35 ? 0.04 : v + 0.55), bad: v > 0.35 ? 'push' : 'save', unit: 's',
          why: `Gap divided by closing rate gives the laps you need${laps === Infinity ? '. Here you were not closing, so at this pace the answer is never' : `: ${f1(g)} over ${f2(v)} is ${f1(laps)} laps, with ${f1(left)} left`}. Then ask what pushing costs you.`, habit: 'Gap over rate. Is that less than the time I have?', pops: 'Gap over rate. Two over a tenth is twenty. Say it out loud.' };
      }
    }
    if (up && back && secs(up, me) > 4 && secs(me, back) > 3 && due('clear', 4)) return { id: 'clear', model: 'Opportunity cost', ask: `Nobody near ${who}. What are these laps for?`, options: PACE,
      facts: [['Gap ahead', `${f1(secs(up, me))}s`], ['Gap behind', `${f1(secs(me, back))}s`], ['Laps left', f1(left)], ['Tyres worn', `${wear}%`], ['Engine temp', `${Math.round(me.temp)}°`]],
      claim: x => `I've got the car ahead ${x} seconds up the road.`, real: f1(secs(up, me)), wrong: '1.1', bad: 'push', unit: 's',
      why: 'Tyres and engine spent here cannot be spent later. Pick the use that changes your finishing place.', habit: 'What else could I spend this on, and where does it change the result?' };
    return null;
  }
  /* The read. A number means one of three things: catching, holding or losing. Then: when does it matter? Several wordings each, so it never sounds like a form. */
  const pick_ = a => a[Math.floor(Math.random() * a.length)], N1 = n => { const x = Math.max(1, Math.round(n)); return `${x} ${x === 1 ? 'lap' : 'laps'}`; };
  function read(r, h, c, v) {
    const { me, up, back } = near(r), left = S.LAPS - me.s, who = me.name.split(' ')[0], L = N1(left); v = +v;
    if (c.id === 'heat') return v >= S.HOT ? pick_([`${who}'s engine is burning. Every lap like this takes a bite out of it, and at zero she stops.`.replace('she stops', 'the car stops'), `That's past ${S.HOT}. We're paying for speed with engine now, and we've ${L} left to pay for.`]) : v > 103 ? pick_([`Engine's ${S.HOT - v} degrees off trouble. One more hard lap and we're in it.`, `Hot, not broken. ${S.HOT} is the line. Cool it now and it costs little. Cool it later and it costs engine.`]) : pick_([`Engine's cool. There's room to lean on it.`, `Plenty of cooling in hand. Heat isn't the problem.`]);
    if (c.id === 'tilt') return v < 45 ? pick_([`${who}'s head's gone. That's when a car ends up in a wall.`, `${who} isn't racing now, ${who}'s arguing. Mistakes come next.`]) : pick_([`${who} sounds fine to me.`, `Bit of grumbling. Nothing in it.`]);
    if (c.id === 'traffic') return v >= .3 ? pick_([`${who} isn't slow. ${who} is stuck. ${name(up)} costs us ${v} a lap, and no amount of pushing fixes that.`, `Take ${name(up)} away and we're ${v} a lap quicker. It's the road, not the driver.`]) : pick_([`Traffic's costing nothing. ${who} is just slow.`, `I can't blame ${name(up)} for this.`]);
    if (c.id === 'brake') { const n = v / Math.max(.5, S.BRAKE.hold * 10 / S.LAPS * me.brkK); return n < left ? pick_([`Brakes last about ${N1(n)} like this. We need ${L}. They don't get there.`, `${v} percent of brake for ${L}. Below forty we start losing time every corner.`]) : pick_([`Brakes will see us home.`, `Enough brake for the distance. Just.`]); }
    if (c.id === 'laps') return v > WOBBLE ? pick_([`Four laps, all going the same way. ${v} slower. That's not luck, that's a trend.`, `${who} loses ${v} a lap and it isn't one bad lap. Something's wearing out.`]) : pick_([`Laps wobble. This is a wobble.`, `Nothing in that. Give it two more laps.`]);
    if (c.id === 'tyre') { const n = Math.max(0, (S.CLIFF - v) / Math.max(1, wearPerLap(me, 'hold'))); return n >= left ? pick_([`These tyres go the distance. No stop needed.`, `Tyres last ${N1(n)}. We need ${L}. We're fine.`]) : n < 1.2 ? pick_([`The tyres are about to fall off a cliff. After that it's seconds a lap, not tenths.`, `One more lap in these. Then they're finished.`]) : pick_([`Tyres last about ${N1(n)} and we've ${L}. So we stop. The only question is when.`, `${N1(n)} of tyre, ${L} of race. Stopping costs ${S.PIT} seconds whenever we do it.`]); }
    if (c.id === 'threat') { const n = v / c.rate; return n < left * .6 ? pick_([`${name(back)} takes ${f1(c.rate)} a lap out of us. That's ${N1(n)} until we've company, and ${L} still to run. We'll have to fight.`, `${name(back)} is coming. On us in ${N1(n)}, with ${L} left. Hoping won't cover that.`]) : n < left ? pick_([`${name(back)} gets here right at the end. ${N1(n)} to catch us, ${L} left. Small things decide it.`, `It's a race to the flag. ${name(back)} needs ${N1(n)}. There are ${L}.`]) : pick_([`${name(back)} is quicker, but needs ${N1(n)} and hasn't got them. That's for show.`, `${name(back)} runs out of race before catching us.`]); }
    if (c.id === 'apex') { const o = c.rival; return `${v < 22 ? pick_([`Not much straight here. A good exit has nowhere to go.`, `Corners, corners, corners. Little to gain on the way out.`]) : v > 32 ? pick_([`Long straights here. A clean exit is worth plenty.`, `This track pays you on the way out of the corner.`]) : pick_([`A bit of everything here. Watch what the other one does.`, `Could go either way on this track.`])} ${name(o)} turns in ${{ early: 'early', mid: 'normally', late: 'late' }[o.line]}.`; }
    if (c.id === 'catch') { const n = v > .03 ? c.gap / v : 99; return v <= .03 ? pick_([`We're not catching ${name(up)}. Same speed, same gap. This is where we finish unless something changes.`, `${f1(c.gap)} to ${name(up)} and it isn't moving. We're holding, not hunting.`]) : n < left ? pick_([`We take ${f2(v)} a lap out of ${name(up)}. On the bumper in ${N1(n)}, with ${L} left. That's on.`, `${name(up)} is coming back to us. ${N1(n)} to get there, ${L} to go.`]) : pick_([`We're quicker than ${name(up)}, but it takes ${N1(n)} to get there and we've ${L}. Not at this pace.`, `Closing, but too slowly. The flag comes first.`]); }
    if (c.id === 'clear') return v > 3 ? pick_([`Nobody near us. These laps are for looking after the car, or for going hunting. Pick one.`, `Empty road. Whatever we spend now, we'd better want it.`]) : pick_([`There's a car just ahead. Go and get it.`, `Someone's in reach.`]);
    return '';
  }
  const said = c => { const p = book()[c.model]; return p ? p.right : 0; };
  // Pops is right most of the time. About one time in four he reads the gauge wrong, and his advice follows the wrong number.
  function advise(c, best) {
    const slip = c.bad !== best && Math.random() < API.slip, pick = slip ? c.bad : best, label = c.options.find(o => o[0] === pick)[1];
    return { slip, pick, text: `${c.claim(slip ? c.wrong : c.real)} ${label}.`, said: `${slip ? c.wrong : c.real}${c.unit}`, truth: `${c.real}${c.unit}` };
  }
  const MODELS = ['Gap Ladder', 'Stocks and flows', 'Break-even', 'Margin of safety', 'Second-order effects', 'Opportunity cost', 'Signal or noise', 'Slow or stuck?', 'Cool head', 'Now or later'];
  // The same question, away from the track.
  // Where each model lets you down. Shown once you have used it well a couple of times, because that is when people start trusting it too much.
  const FAILS = {
    'Gap Ladder': 'It assumes the gap keeps closing at the same rate. Traffic, rain or tired tyres change the rate. Redo the sum every lap.',
    'Stocks and flows': 'You can watch the level so closely that you never act, or judge a fix before it has had time to drain. Decide how long to wait before you start.',
    'Break-even': 'It treats the cost of switching as fixed. Come out behind slow traffic and the real cost doubles. Check where you land, not only what you pay.',
    'Margin of safety': 'A cushion on everything makes you slow everywhere. Keep it for the one thing that would end your race.',
    'Second-order effects': 'After two steps you are guessing. Stop at two, and mark which reactions you have seen before.',
    'Opportunity cost': 'Everything has an alternative, so you can talk yourself out of anything. Compare with the best other choice you would really take, not a perfect one.',
    'Signal or noise': 'Waiting for proof has a price too. If being wrong is cheap, act on two laps. If it is expensive, wait for the third.',
    'Slow or stuck?': 'Sometimes it is both. Clear the traffic first, then look at the driver again.',
    'Now or later': 'Waiting only pays if the later part really comes. With no straight ahead, or no laps left, take it now.',
    'Cool head': 'Calm can turn into passive. If the facts say go, being relaxed about it is still a wrong call.'
  };
  const LIFE = {
    'Gap Ladder': 'At this rate, do I make the deadline? If not, change the plan now, while there is still time.', 'Stocks and flows': "What is quietly filling up (workload, debt, tiredness), and who has a hand on the tap?",
    'Break-even': 'What does switching cost me today, and how long before it pays that back?', 'Margin of safety': 'What if this takes twice as long, or costs a third more?',
    'Second-order effects': 'And then what? Who reacts, and what do I do after that?', 'Opportunity cost': 'What am I not doing because I am doing this?',
    'Signal or noise': 'Is this one bad week, or the third in a row?', 'Slow or stuck?': 'Is this person slow, or is something in their way?', 'Cool head': 'Would I still choose this tomorrow morning?', 'Now or later': 'Am I taking the quick win because it is better, or because it is sooner?'
  };
  // Calibration: when you say 90% sure, are you right 9 times in 10?
  function sure(p, right) { const b = book(), k = b._sure = b._sure || {}; k[p] = k[p] || [0, 0]; k[p][0]++; if (right) k[p][1]++; keep(); }
  function calib() {
    const k = book()._sure || {}, P = [50, 70, 90].filter(p => k[p]), n = P.reduce((t, p) => t + k[p][0], 0); if (!n) return '<p>Say how sure you are during a race, and this fills in.</p>';
    const said = P.reduce((t, p) => t + p * k[p][0], 0) / n, got = P.reduce((t, p) => t + 100 * k[p][1], 0) / n, g = said - got;
    return `<div class="cal2">${P.map(p => `<div><span>You said ${p}%</span><div class="track"><i style="width:${k[p][1] / k[p][0] * 100}%"></i><u style="left:${p}%"></u></div><b>${Math.round(k[p][1] / k[p][0] * 100)}%</b><small>${k[p][1]} of ${k[p][0]}</small></div>`).join('')}</div><p>${n < 12 ? `${n} calls so far. Wait for about 12 before you trust this.` : g > 10 ? `You're overconfident by about ${Math.round(g)} points. Shave your certainty.` : g < -10 ? `You're underconfident by about ${Math.round(-g)} points. Trust your read more.` : 'Well calibrated. Your confidence means what it says.'}</p>`;
  }
  const weakest = () => { const b = book(), k = MODELS.filter(m => b[m]); return k.sort((x, y) => b[x].right / b[x].seen - b[y].right / b[y].seen || b[y].seen - b[x].seen)[0]; };
  const shaky = m => { const b = book()[m]; return !!b && b.right < b.seen; };
  const life = v => { const b = book(); if (v !== undefined) { b._life = v; keep(); } return b._life || []; };
  function quiz(right) { const others = MODELS.filter(m => m !== right).sort(() => Math.random() - .5).slice(0, 2); return [right, ...others].sort(); }
  let mem = null; const KEY = 'mg-notebook2';
  const book = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { mem = {}; } return mem; };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(book())); } catch (e) { /* kept for this visit only */ } };
  function note(model, right) { const b = book(), p = b[model] = b[model] || { seen: 0, right: 0 }; p.seen++; if (right) p.right++; keep(); }
  function caught(yes) { const b = book(), p = b._pops = b._pops || { seen: 0, right: 0 }; p.seen++; if (yes) p.right++; keep(); }
  const pages = () => {
    const b = book(), k = MODELS.filter(m => b[m]), row = (n, p) => `<div><b>${n}</b><span class="pips">${'●'.repeat(Math.min(8, p.right))}${'○'.repeat(Math.max(0, Math.min(8, p.seen) - Math.min(8, p.right)))}</span><span>${p.right} of ${p.seen} good</span></div>`;
    return (k.length ? k.map(m => row(m, b[m])).join('') : '<p>Empty. No moments came up yet.</p>') + (b._pops ? row('Caught Pops misreading', b._pops).replace('good', 'caught') : '');
  };
  const API = { slip: .26 }; return { API, read, said, closing, sectors, secBars, diagnose, FAILS, LIFE, MODELS, sure, calib, weakest, shaky, life, readLaps, lapChart, lapTable, drift, sample, board, signal, advise, quiz, book, note, caught, pages };
})();

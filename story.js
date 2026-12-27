// Midnight Grid story engine. The words live in the Story Bible sheet; this file reads them and runs the rules:
// triggers, outcome codes, the scene director, relationships, the rumour mill and the feed.
const Story = (() => {
  const SHEET = '1DD4x-Hw_Y6YwHLN0ZSEXNCMfK6YcsRpsa2G17-HuN6Y', TABS = ['Characters', 'Bonds', 'Scenes', 'Choices', 'Rumours', 'Feed'];
  const LEVELS = ['Enemies', 'Rivals', 'Neutral', 'Friends', 'Close', 'Couple'], RUM = ['whisper', 'talk', 'confirmed'];
  const MINE = ['tasha', 'leon'], GRID = ['marcus', 'rico', 'jade'], BOSSES = ['silas', 'helena', 'benny'];
  const TEAM = { marcus: 'Crane Motorsport', rico: 'Vantage', jade: 'Shaw Racing', silas: 'Crane Motorsport', helena: 'Vantage', benny: 'Shaw Racing', tasha: 'Marlowe Racing', leon: 'Marlowe Racing' };
  const CODE = { tasha: 'REI', leon: 'BRO', marcus: 'LYL', rico: 'VAN', jade: 'KIM' };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pk = (a, b) => [a, b].sort().join('|');
  let D = null, src = '', problems = [], loadedAt = 0;

  /* ---------- Reading the sheet ---------- */
  const rows = vals => {
    if (!vals || !vals.length) return [];
    const h = vals[0].map(x => String(x).trim());
    return vals.slice(1).map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => { o[k] = String(r[j] ?? '').trim(); }); return o; }).filter(o => h.some(k => o[k]));
  };
  // People the game itself brings in. The sheet's own characters always win.
  const EX = {}, PP = typeof People === 'undefined' ? null : People; if (PP) for (const id of [...Object.keys(PP.D), ...Object.keys(PP.C)]) { const p = PP.all(id); EX[id] = { Name: p.n, Role: PP.D[id] ? 'Driver' : PP.JOBS[p.job][0], Ambition: p.amb || 50, Loyalty: p.loy || 60, Recklessness: p.reck || 30 }; }
  const live = o => !/^(draft|off)$/i.test(o.Active || 'Yes');
  // A draft the game now plays. Typing Off in the sheet still hides it.
  const on23 = (o, map, id) => /^draft$/i.test(o.Active || '') && PP && id in map ? map[id] : null;
  function parse(raw) {
    const t = {}; for (const k of TABS) t[k] = rows(raw[k]);
    if (PP) {
      const add = [];
      for (const s of t.Scenes) { const id = s['Scene ID'], q = on23(s, PP.LIVE, id); if (!q) continue; s.Active = 'Yes'; if (q.t) s.Trigger = q.t; if (q.s) s.Season = q.s; if (q.who) s.Who = q.who; if (q.o && !s['Opener: Neutral']) s['Opener: Neutral'] = q.o;
        const mine = t.Choices.filter(c => c['Scene ID'] === id); for (const c of mine) { if (/^draft$/i.test(c.Active || '')) c.Active = 'Yes'; const r = (q.c || []).find(x => x[0] === +c['#']); if (r) { c['Risk hint'] = r[1]; c.Outcomes = r[2]; } }
        if (q.add && !mine.length) q.add.forEach((c, i) => add.push({ 'Scene ID': id, '#': i + 1, 'Choice text (what Kai says or does)': c[0], Purpose: c[1], 'Risk hint': c[2], Outcomes: c[3], 'Their reply': c[4], Active: 'Yes', _row: 0 })); }
      t.Choices.push(...add);
      for (const r of t.Rumours) { const q = on23(r, PP.LIVE_R, r['Rumour ID']); if (q !== null) { r.Active = 'Yes'; if (q) r.Trigger = q; } } for (const f of t.Feed) if (PP.LIVE_F.includes(f['Post ID']) && /^draft$/i.test(f.Active || '')) f.Active = 'Yes';
    }
    const chars = {}; for (const c of t.Characters.filter(live)) if (c.ID) chars[c.ID] = c;
    const choices = {}; for (const c of t.Choices.filter(live)) (choices[c['Scene ID']] = choices[c['Scene ID']] || []).push(c);
    for (const k in choices) choices[k].sort((a, b) => (+a['#'] || 0) - (+b['#'] || 0));
    return { chars, bonds: t.Bonds.filter(live), scenes: t.Scenes.filter(live), choices, rumours: t.Rumours.filter(live), feed: t.Feed.filter(live), all: t };
  }
  function setRaw(raw, from) {
    D = parse(raw); src = from;
    if (PP) for (const q of PP.SCENES) if (!D.scenes.some(s => s['Scene ID'] === q.id)) { D.scenes.push({ 'Scene ID': q.id, Type: 'Story', Season: 'Any', Trigger: q.trig, Who: q.who, Where: q.where, 'Opener: Neutral': q.open, 'Opener: Angry or cold': '', 'Opener: Playful': '', Active: 'Yes', _row: 0 }); D.choices[q.id] = q.choices.map((c, i) => ({ 'Scene ID': q.id, '#': i + 1, 'Choice text (what Kai says or does)': c[0], Purpose: c[1], 'Risk hint': c[2], Outcomes: c[3], 'Their reply': c[4], _row: 0 })); }
    problems = check();
    try { localStorage.setItem('mg-story', JSON.stringify(raw)); localStorage.setItem('mg-story-from', from); } catch (e) { /* storage blocked */ }
  }
  const errWhy = e => {
    const c = e && e.code;
    if (c === 'needs_reauth') return 'Reconnect Google Sheets in claude.ai Settings, Connectors.';
    if (c === 'server_not_connected' || c === 'selection_required') return 'Connect Google Sheets in claude.ai Settings, Connectors.';
    if (c === 'not_in_manifest' || c === 'approval_required' || c === 'consent_required') return "The game isn't allowed to read Google Sheets yet. Allow it when asked.";
    return 'Google Sheets problem: ' + ((e && e.message) || 'unknown error');
  };
  // One read per tab, only when the game opens or you press Reload.
  async function load() {
    const mcp = window.claude && window.claude.use ? await window.claude.use('mcp').catch(() => null) : null;
    if (!mcp) return { ok: false, why: 'Open the game in claude.ai with Google Sheets connected to read your sheet.' };
    try {
      const raw = {};
      for (const k of TABS) {
        const r = await mcp.callTool('Google Sheets', 'get_values', { spreadsheetId: SHEET, range: `'${k}'!A1:Z500` }, { cache: false });
        let p = r && r.payload; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = {}; } }
        raw[k] = (p && (p.values || (p.content && p.content.values))) || [];
      }
      if (!raw.Scenes.length) return { ok: false, why: 'The sheet came back empty.' };
      setRaw(raw, 'your sheet'); loadedAt = Date.now(); return { ok: true };
    } catch (e) { return { ok: false, why: errWhy(e) }; }
  }

  /* ---------- Names ---------- */
  const char = id => D.chars[id] || EX[id];
  // Who is in your two cars right now, and where your old drivers race.
  function seats(a, b, away = {}) { for (const id of Object.keys(CODE)) if (!GRID.includes(id)) { delete CODE[id]; TEAM[id] = ''; } MINE.splice(0, 2, a, b); CODE[a] = 'REI'; CODE[b] = 'BRO'; TEAM[a] = TEAM[b] = 'Marlowe Racing'; for (const id in away) { CODE[id] = away[id][0]; TEAM[id] = away[id][1]; } }
  const name = id => (char(id) && char(id).Name) || (id ? id[0].toUpperCase() + id.slice(1) : '');
  const first = id => name(id).split(' ')[0];
  const role = id => (char(id) && char(id).Role) || '';
  // "Pops", "Silas", "Crane" or "{driver}" to an id
  function idOf(label, bind) {
    const l = String(label || '').trim(), m = /^\{(\w+)\}$/.exec(l); if (m) return bind[m[1]] || '';
    const low = l.toLowerCase();
    for (const id of new Set([...Object.keys(D.chars), ...Object.keys(EX)])) { const n = char(id).Name.toLowerCase(); if (id === low || n === low || n.split(' ')[0] === low || n.split(' ').slice(-1)[0] === low) return id; }
    return '';
  }

  /* ---------- State, kept inside the save ---------- */
  // The story was written for eight races. A shorter or longer season runs it faster or slower, so nothing is cut off.
  const clock = s => { const R = s.races || 8; return R === 8 ? s.week : s.week >= R ? 8 : Math.min(7, Math.ceil(s.week * 8 / R)); };
  function fresh() {
    const s = { season: 1, week: 0, flags: {}, rel: {}, bond: {}, riv: {}, drv: {}, rum: {}, feed: [], seen: {}, used: {}, unlocked: {}, posted: {}, teamPost: -1, last: null, log: [] };
    for (const id of ['tasha', 'leon']) { const c = char(id) || {}; s.drv[id] = { ambition: +c.Ambition || 50, loyalty: +c.Loyalty || 60, recklessness: +c.Recklessness || 40, mood: 60, followers: id === 'tasha' ? 42 : 18 }; }
    for (const b of D.bonds) { const a = b['Person A'], z = b['Person B']; if (!a || !z) continue; const L = LEVELS.findIndex(x => x.toLowerCase() === String(b['Starting level']).toLowerCase()); s.bond[pk(a, z)] = L < 0 ? 2 : L; const r = parseInt(b['Rivalry (drivers, 0 to 5)'], 10); if (!isNaN(r)) s.riv[pk(a, z)] = clamp(r, 0, 5); }
    return s;
  }
  const rel = (s, id) => (s.rel[id] = s.rel[id] || { trust: 50, respect: 50 });
  function stat(G, id, k) {
    const s = G.st;
    if (k === 'trust' || k === 'respect') return rel(s, id)[k];
    if (s.drv[id] && k in s.drv[id]) return s.drv[id][k];
    const c = char(id) || {}; return +({ ambition: c.Ambition, loyalty: c.Loyalty, recklessness: c.Recklessness }[k]) || 50;
  }

  /* ---------- Triggers ---------- */
  const num = v => v === 'small' ? 5 : v === 'big' ? 20 : +v;
  const cmp = (a, op, b) => op === '=' || op === '==' ? a === b : op === '>=' ? a >= b : op === '<=' ? a <= b : op === '>' ? a > b : op === '<' ? a < b : op === '!=' ? a !== b : false;
  const subId = (t, bind) => String(t).replace(/\{(\w+)\}/g, (m, k) => bind[k] != null ? bind[k] : m);
  function tok(t, ctx) {
    const G = ctx.G, s = G.st; let m;
    if (/\{\w+\}/.test(t)) return false;
    if ((m = /^not\s+(.+)$/i.exec(t))) return !tok(m[1].trim(), ctx);
    if (/^(after_race|before_race)$/i.test(t)) return ctx.phase === t.toLowerCase();
    if ((m = /^flag:(\w+)$/i.exec(t))) return !!s.flags[m[1]];
    if ((m = /^team\((\w+)\)$/i.exec(t))) return MINE.includes(m[1]);
    if ((m = /^seen\((\w+)\)$/i.exec(t))) return !!s.seen[m[1]];
    if (/^won_title$/i.test(t)) return !!s.flags.won_title;
    if ((m = /^(season|race|week|heat|cash|stake|debt)\s*(>=|<=|!=|==|=|>|<)\s*(\w+)$/i.exec(t))) { const v = { season: s.season, race: clock(s), week: clock(s), heat: G.heat, cash: G.cash, stake: G.stake, debt: G.debt }[m[1].toLowerCase()]; return cmp(v, m[2], num(m[3])); }
    if ((m = /^(won|podium|crashed)\((\w+)\)$/i.exec(t))) { const L = s.last; if (!L) return false; const k = m[1].toLowerCase(), p = L.pos[m[2]] || 0; return k === 'won' ? p === 1 : k === 'podium' ? p > 0 && p <= 3 : !!L.crash[m[2]]; }
    if ((m = /^(ambition|loyalty|recklessness|mood|trust|respect|followers)\((\w+)\)\s*(>=|<=|!=|==|=|>|<)\s*(\d+)$/i.exec(t))) return cmp(stat(G, m[2], m[1].toLowerCase()), m[3], +m[4]);
    if ((m = /^rivalry\((\w+),\s*(\w+)\)\s*(>=|<=|!=|==|=|>|<)\s*(\d+)$/i.exec(t))) return cmp(s.riv[pk(m[1], m[2])] || 0, m[3], +m[4]);
    if ((m = /^bond\((\w+),\s*(\w+)\)\s*(>=|<=|!=|==|=|>|<)\s*(\w+)$/i.exec(t))) { const L = LEVELS.findIndex(x => x.toLowerCase() === m[4].toLowerCase()); return L >= 0 && cmp(s.bond[pk(m[1], m[2])] ?? 2, m[3], L); }
    if ((m = /^rumour\((\w+)\)\s*=\s*(whisper|talk|confirmed)$/i.exec(t))) { const want = RUM.indexOf(m[2].toLowerCase()); if (m[1] === 'any') return Object.values(s.rum).some(r => !r.done && r.lvl >= want); const r = s.rum[m[1]]; return !!r && !r.done && r.lvl >= want; }
    if (ctx.bad) ctx.bad(t);
    return false;
  }
  function test(trig, ctx) {
    const t = subId(String(trig || '').trim(), ctx.bind || {}); if (!t) return true;
    return t.split(/\s+OR\s+/i).some(g => g.split(/\s+AND\s+/i).every(x => tok(x.trim(), ctx)));
  }

  /* ---------- Outcome codes ---------- */
  const CODES = [/^(trust|respect|heat|loyalty|mood|followers|stake)[+-]\d+$/, /^cash[+-](small|big|\d+)$/, /^(bond|rivalry):[\w{}]+:[\w{}]+[+-]\d+$/, /^(unlock|flag|rumour|post):[\w{}]+$/, /^rumour_level[+-]\d+$/];
  const NICE = { trust: 'Trust', respect: 'Respect', loyalty: 'Loyalty', mood: 'Mood', followers: 'Followers', heat: 'Heat', stake: "Crane's share" };
  // Returns a short list of what changed, for the toast.
  function apply(codes, ctx) {
    const G = ctx.G, s = G.st, bind = ctx.bind || {}, fx = [];
    for (const raw of String(codes || '').split(',')) {
      const c = subId(raw.trim(), bind); if (!c) continue; let m;
      if ((m = /^(trust|respect)([+-]\d+)$/.exec(c))) { const id = ctx.target; if (!id || !+m[2]) continue; const r = rel(s, id); r[m[1]] = clamp(r[m[1]] + +m[2], 0, 100); fx.push(`${NICE[m[1]]} ${m[2]} with ${first(id)}`); }
      else if ((m = /^heat([+-]\d+)$/.exec(c))) { G.heat = clamp(G.heat + +m[1], 0, 100); fx.push(`Heat ${m[1]}`); }
      else if ((m = /^stake([+-]\d+)$/.exec(c))) { G.stake = Math.max(0, G.stake + +m[1]); fx.push(`Crane's share ${m[1]}%`); }
      else if ((m = /^cash([+-])(small|big|\d+)$/.exec(c))) { const v = num(m[2]) * (m[1] === '-' ? -1 : 1); G.cash += v; fx.push(`${v < 0 ? '-' : '+'}$${Math.abs(v)}k`); }
      else if ((m = /^(loyalty|mood|followers)([+-]\d+)$/.exec(c))) { const id = ctx.driver || (s.drv[ctx.target] || !EX[ctx.target] ? (s.drv[ctx.target] ? ctx.target : MINE[0]) : ''), d = s.drv[id]; if (!d) continue; d[m[1]] = clamp(d[m[1]] + +m[2], 0, m[1] === 'followers' ? 9999 : 100); fx.push(`${first(id)}: ${NICE[m[1]].toLowerCase()} ${m[2]}${m[1] === 'followers' ? 'k' : ''}`); }
      else if ((m = /^bond:(\w+):(\w+)([+-]\d+)$/.exec(c))) { const k = pk(m[1], m[2]); s.bond[k] = clamp((s.bond[k] ?? 2) + +m[3], 0, 5); fx.push(`${first(m[1])} and ${first(m[2])}: ${LEVELS[s.bond[k]]}`); }
      else if ((m = /^rivalry:(\w+):(\w+)([+-]\d+)$/.exec(c))) { const k = pk(m[1], m[2]); s.riv[k] = clamp((s.riv[k] || 0) + +m[3], 0, 5); fx.push(`Rivalry ${first(m[1])} v ${first(m[2])}: ${s.riv[k]}`); }
      else if ((m = /^flag:(\w+)$/.exec(c))) s.flags[m[1]] = 1;
      else if ((m = /^unlock:(\w+)$/.exec(c))) { s.unlocked[m[1]] = bind; if (m[1] === 'drag_race' || m[1] === 'drag_pinkslip') ctx.drag = { rival: bind.rival, pink: m[1] === 'drag_pinkslip' }; }
      else if ((m = /^rumour:(\w+)$/.exec(c))) { if (start(s, m[1])) fx.push('New rumour'); }
      else if ((m = /^post:(\w+)$/.exec(c))) post(G, m[1], bind);
      else if ((m = /^rumour_level([+-]\d+)$/.exec(c))) { const r = s.rum[bind.rumourId]; if (r && +m[1]) { r.lvl = clamp(r.lvl + +m[1], 0, 2); if (r.lvl < 0) r.done = 1; } }
    }
    return fx;
  }

  /* ---------- The director: which scenes play now ---------- */
  const isStory = sc => /^story$/i.test(sc.Type), isTpl = sc => /^template$/i.test(sc.Type);
  const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  function binds(G, need, raced) {
    const s = G.st, drivers = raced ? [raced, ...MINE.filter(x => x !== raced)] : MINE, out = [];
    const rum = Object.keys(s.rum).filter(k => !s.rum[k].done && s.rum[k].lvl >= 1);
    for (const driver of need.driver ? drivers : [null]) for (const rival of need.rival ? shuffle([...GRID, ...MINE]).filter(x => x !== driver) : [null]) for (const manager of need.manager ? shuffle(BOSSES) : [null]) for (const rumourId of need.rumour ? shuffle(rum) : [null]) {
      const b = {}; if (driver) b.driver = driver; if (rival) b.rival = rival; if (manager) b.manager = manager; if (rumourId) { b.rumourId = rumourId; b.rumour = rumourText(rumourId); }
      b.team = TEAM[rival || manager] || 'Marlowe Racing'; if (s.last) b.position = s.last.pos[driver || raced] || ''; out.push(b);
    }
    return out;
  }
  const needs = sc => { const t = [sc.Trigger, sc.Who, sc['Opener: Neutral'], sc['Opener: Angry or cold'], sc['Opener: Playful']].join(' '); return { driver: /\{driver\}/.test(t), rival: /\{rival\}/.test(t), manager: /\{manager\}/.test(t), rumour: /\{rumour\}|rumour\(any\)/.test(t) }; };
  function queue(G, phase, raced) {
    const s = G.st, out = [];
    for (const sc of D.scenes) {
      const id = sc['Scene ID']; if (!isStory(sc) || s.seen[id]) continue;
      if (/^\d+$/.test(sc.Season) && +sc.Season !== s.season) continue;
      // Nobody turns up for a scene if they no longer work here, unless the scene is about that.
      if (['tasha', 'leon'].some(k => String(sc.Who).split(/,\s*/).includes(k) && !MINE.includes(k) && !new RegExp(`${k}_(left|dead|midnight|sent)`).test(sc.Trigger))) continue;
      if (s.flags.pops_dead && /pops/.test(sc.Who || '')) continue; if (s.unlocked[id] && /after_race/.test(sc.Trigger) && phase !== 'after_race') continue;
      if (s.unlocked[id] || test(sc.Trigger, { G, phase, bind: {} })) out.push({ sc, bind: {} });
    }
    // Two story scenes at a time, the urgent ones first. The rest keep.
    const now = x => /leon_(edge|home|lost|last)/.test(x.sc['Scene ID']) ? 0 : /ledger|tasha_offer|tasha_last|jade_arr|twist_|p_des_(gave|black|burn)/.test(x.sc['Scene ID']) ? 1 : 2, cap = clock(s) >= 8 ? 4 : (s.races || 8) < 8 ? 3 : 2; out.sort((a, b) => now(a) - now(b)); out.length = Math.min(out.length, cap);
    let n = out.length >= 2 ? 2 : out.length ? 1 : 0;
    for (const sc of shuffle(D.scenes.filter(isTpl))) {
      if (n >= 2) break; const id = sc['Scene ID'], forced = s.unlocked[id];
      if (!forced && s.used[id] != null && s.week - s.used[id] < 2) continue;
      const all = binds(G, needs(sc), raced), b = forced ? all.find(x => (!forced.rival || x.rival === forced.rival) && (!forced.driver || x.driver === forced.driver)) || all[0] : all.find(x => test(sc.Trigger, { G, phase, bind: x }));
      if (b) { out.push({ sc, bind: b }); n++; }
    }
    return out;
  }
  // Turns one scene into talk beats and replies. done(fx, drag) runs after the last line.
  function lineOf(text, bind) {
    const m = /^\s*([^:"]{1,30}|\{\w+\}):\s*"?([\s\S]*?)"?\s*$/.exec(text || ''); if (!m) return null;
    const who = idOf(m[1], bind); return who ? [who, subText(m[2], bind)] : null;
  }
  function tone(G, sc, bind) {
    const s = G.st, n = lineOf(sc['Opener: Neutral'], bind) || lineOf(sc['Opener: Angry or cold'], bind) || lineOf(sc['Opener: Playful'], bind), who = n ? n[0] : '';
    const hot = (who && rel(s, who).trust < 35) || (bind.driver && bind.rival && (s.riv[pk(bind.driver, bind.rival)] || 0) >= 4) || (who && s.drv[who] && s.drv[who].mood < 30);
    const warm = who && (rel(s, who).trust > 65 || (s.drv[who] && s.drv[who].mood > 75)) || (who === 'tasha' && (s.bond[pk('kai', 'tasha')] ?? 2) >= 4);
    const pickT = hot ? ['Opener: Angry or cold', 'Opener: Neutral', 'Opener: Playful'] : warm ? ['Opener: Playful', 'Opener: Neutral', 'Opener: Angry or cold'] : ['Opener: Neutral', 'Opener: Playful', 'Opener: Angry or cold'];
    for (const k of pickT) { const l = lineOf(sc[k], bind); if (l) return l; }
    return null;
  }
  function beats(G, item, done) {
    const { sc, bind } = item, id = sc['Scene ID'], s = G.st, open = tone(G, sc, bind);
    const lead = open ? open[0] : idOf((sc.Who || '').split(',')[0], bind) || 'pops';
    const opener = open || [lead, subText(sc['Scene note (what\'s going on)'] || '...', bind)];
    const ch = D.choices[id] || [], fxAll = [], ctx = { G, bind, target: lead, driver: bind.driver || (MINE.includes(lead) ? lead : null) };
    const finish = () => { if (isStory(sc)) s.seen[id] = 1; else s.used[id] = s.week; delete s.unlocked[id]; s.log.unshift(`Race ${s.week}: ${subText(sc.Where || 'A conversation', bind)}${open ? ' with ' + first(open[0]) : ''}`); s.log.length = Math.min(s.log.length, 30); done(fxAll, ctx.drag); };
    const reply = c => { let r = lineOf(c['Their reply'], bind); if (r && ['tasha', 'leon'].includes(r[0]) && !MINE.includes(r[0]) && !String(sc.Who).includes(r[0])) r = null; if (r && r[0] === 'pops' && s.flags.pops_dead) r = null; return [`${esc(subText(c['Choice text (what Kai says or does)'], bind))}<small>${esc(c.Purpose)}${c['Risk hint'] ? ' · ' + esc(subText(c['Risk hint'], bind)) : ''}</small>`, r ? [r] : [], () => { fxAll.push(...apply(c.Outcomes, ctx)); }]; };
    return { lines: [[opener[0], opener[1], ch.length ? ch.map(reply) : null]], finish, where: subText(sc.Where || '', bind), id };
  }
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function subText(t, bind) { return String(t || '').replace(/\{(\w+)\}/g, (m, k) => { const v = bind[k]; if (v == null || v === '') return m; if (k === 'rumour' || k === 'team' || k === 'position' || k === 'colour') return v; return first(v) || v; }); }

  /* ---------- Rumour mill ---------- */
  const rumRow = id => D.rumours.find(r => r['Rumour ID'] === id);
  const rumourText = id => { const r = rumRow(id); return r ? r.Text.replace(/^./, c => c.toLowerCase()) : id; };
  const isTrue = r => !/^no$/i.test(r['True?'] || 'Yes');
  function start(s, id) { const r = rumRow(id); if (!r || s.rum[id]) return false; const L = RUM.indexOf(String(r['Starting level']).toLowerCase()); s.rum[id] = { lvl: Math.max(0, L), week: s.week, season: s.season, known: '' }; return true; }
  function confirm(G, id) { const s = G.st, r = s.rum[id], row = rumRow(id); if (!r || !row || r.applied) return []; r.applied = 1; return apply(row['If confirmed'], { G, bind: {}, target: null }); }
  function tickRumours(G, phase) {
    const s = G.st, out = [];
    for (const row of D.rumours) { const id = row['Rumour ID']; if (!s.rum[id] && row.Trigger && test(row.Trigger, { G, phase, bind: {} }) && start(s, id)) out.push(`New rumour: ${row.Text}`); }
    for (const id in s.rum) {
      const r = s.rum[id], row = rumRow(id); if (r.done || !row || r.week === s.week) continue;
      const cap = isTrue(row) ? 2 : 1; if (r.lvl < cap && Math.random() < 0.35) { r.lvl++; out.push(`Spreading: ${row.Text}`); }
      if (r.lvl === 2) out.push(...confirm(G, id));
    }
    return out;
  }
  function act(G, id, how) {
    const s = G.st, r = s.rum[id], row = rumRow(id); if (!r || !row || r.done) return '';
    if (how === 'check') { G.cash -= 3; if (!isTrue(row)) { r.done = 1; r.known = 'false'; return "It's false. Nobody repeats it now."; } r.known = 'true'; r.lvl = Math.min(2, r.lvl + 1); const fx = r.lvl === 2 ? confirm(G, id) : []; return `It's true.${fx.length ? ' ' + fx.join(', ') : ''}`; }
    if (how === 'spread') { r.lvl = Math.min(isTrue(row) ? 2 : 1, r.lvl + 1); if (Math.random() < 0.3) { G.heat = clamp(G.heat + 5, 0, 100); return 'It spread, and someone saw you spreading it. Heat +5.'; } const fx = r.lvl === 2 ? confirm(G, id) : []; return `It spread.${fx.length ? ' ' + fx.join(', ') : ''}`; }
    if (how === 'kill') { G.cash -= 5; r.lvl--; if (r.lvl < 0) { r.done = 1; return 'Gone. Nobody talks about it now.'; } return 'Quieter now.'; }
    return '';
  }

  /* ---------- Feed ---------- */
  const authorOf = (a, bind) => { const id = /^\{(\w+)\}$/.test(a) ? bind[a.slice(1, -1)] : D.chars[a] ? a : ''; return id ? { id, name: name(id) } : { id: '', name: subText(a, bind) }; };
  function post(G, pid, bind, mark) {
    const s = G.st, row = D.feed.find(f => f['Post ID'] === pid); if (!row) return null;
    const a = authorOf(row.Author || 'Fan account', bind), b = { ...bind, colour: bind.colour || G.carName || 'red' };
    const p = { id: pid, who: a.name, by: a.id, text: subText(row.Text, b), mood: row.Mood || '', week: s.week, season: s.season };
    s.feed.unshift(p); s.feed.length = Math.min(s.feed.length, 40); s.posted[pid] = s.week + s.season * 100;
    p.fx = apply(row.Effect, { G, bind, target: a.id, driver: bind.driver }); return p;
  }
  function tickFeed(G, phase, raced) {
    const s = G.st; let n = 0;
    for (const row of shuffle(D.feed)) {
      if (n >= 4) break; const id = row['Post ID']; if (!row.Trigger) continue; if (s.posted[id] != null && s.posted[id] > s.week + s.season * 100 - 2) continue;
      const b = binds(G, { driver: /\{driver\}/.test(row.Trigger + row.Text + row.Author + row.Effect), rival: /\{rival\}/.test(row.Trigger + row.Text + row.Effect), manager: false, rumour: false }, raced).find(x => test(row.Trigger, { G, phase, bind: x }));
      if (b && post(G, id, b)) n++;
    }
  }
  // The team's own post, once a week
  const TEAM_POSTS = {
    hype: ['Hype the rivalry', 'More followers and sponsor interest. Your driver and their rival race harder next time.', 'Big weekend coming. Some people on this grid should be nervous.', 'followers+6, mood+5, rivalry:{driver}:{rival}+1'],
    defend: ['Back your drivers', 'Loyalty up for both drivers.', "Proud of this team. Whatever you've heard, we stand together.", 'loyalty+6'],
    troll: ['Troll a rival team', 'Respect from fans, heat from the press.', 'Funny how some teams only go fast after dark.', 'heat+5, followers+4, rivalry:{driver}:{rival}+1'],
    quiet: ['Stay quiet', 'Nothing changes. Sometimes that is the smart post.', '', '']
  };
  function teamPost(G, k) {
    const s = G.st, t = TEAM_POSTS[k]; if (!t || s.teamPost === s.week + s.season * 100) return null; s.teamPost = s.week + s.season * 100; if (k === 'quiet') return [];
    const rival = shuffle(GRID).sort((a, b) => (s.riv[pk(MINE[0], b)] || 0) - (s.riv[pk(MINE[0], a)] || 0))[0], bind = { driver: MINE[0], rival };
    s.feed.unshift({ id: 'team_' + k, who: 'Marlowe Racing', by: '', text: t[2], mood: k, week: s.week, season: s.season }); s.feed.length = Math.min(s.feed.length, 40);
    const fx = []; for (const d of k === 'defend' ? MINE : [MINE[0]]) fx.push(...apply(t[3], { G, bind: { ...bind, driver: d }, driver: d })); return fx;
  }

  /* ---------- Checking the sheet ---------- */
  function check() {
    const out = [], fake = { G: { st: fresh0(), heat: 0, cash: 0, stake: 0, debt: 0 }, phase: 'after_race', bind: {} };
    const trig = (tab, r, t) => { const bad = []; const b = {}; for (const k of ['driver', 'rival', 'manager']) b[k] = k === 'manager' ? 'silas' : k === 'rival' ? 'marcus' : 'tasha'; b.rumourId = 'x'; test(t, { ...fake, bind: b, bad: x => bad.push(x) }); for (const x of bad) out.push(`${tab} row ${r._row}: I don't understand the trigger "${x}"`); };
    const codes = (tab, r, c) => { for (const x of String(c || '').split(',').map(q => q.trim()).filter(Boolean)) if (!CODES.some(re => re.test(x))) out.push(`${tab} row ${r._row}: unknown outcome code "${x}"`); };
    for (const r of D.scenes) { trig('Scenes', r, r.Trigger); if (!/^(story|template)$/i.test(r.Type)) out.push(`Scenes row ${r._row}: Type should be Story or Template`); }
    for (const k in D.choices) for (const r of D.choices[k]) { codes('Choices', r, r.Outcomes); if (!D.scenes.some(s => s['Scene ID'] === k)) out.push(`Choices row ${r._row}: no active scene called "${k}"`); }
    for (const r of D.rumours) { trig('Rumours', r, r.Trigger); codes('Rumours', r, r['If confirmed']); }
    for (const r of D.feed) { trig('Feed', r, r.Trigger); codes('Feed', r, r.Effect); }
    return out;
  }
  function fresh0() { const s = { season: 1, week: 0, flags: {}, rel: {}, bond: {}, riv: {}, drv: {}, rum: {}, last: null }; for (const id of MINE) s.drv[id] = { ambition: 50, loyalty: 50, recklessness: 50, mood: 50, followers: 0 }; return s; }

  /* ---------- How it ends: the sheet's own endings, checked in order ---------- */
  function ending(G) {
    const s = G.st, F = s.flags, b = s.bond[pk('kai', 'tasha')] ?? 2, line = id => { const r = D.all.Scenes.find(x => x['Scene ID'] === id); return r ? lineOf(r['Opener: Neutral'], {}) : null; };
    const pick = G.heat >= 100 ? ['end_lost', 'You lose the team'] : F.gave_ledger && F.won_title ? ['end_clean', 'Clean champion'] : F.gave_ledger && b >= 3 && rel(s, 'evelyn').trust > 60 ? ['end_legit', 'No more masks'] : F.blackmailed_crane ? ['end_king', 'King of midnight'] : null;
    return pick ? { id: pick[0], title: pick[1], line: line(pick[0]) } : { id: '', title: F.won_title ? 'Champions' : F.gave_ledger ? 'The truth, and no trophy' : F.burned_ledger ? 'Ash' : 'Still here', line: null };
  }

  /* ---------- After a race ---------- */
  // Positions and contact by person, from the race result. Grudges grow from contact and passes.
  function raced(G, r, touches, passes) {
    const s = G.st, pos = {}, crash = {}, byCode = {}, fx = []; for (const id in CODE) byCode[CODE[id]] = id;
    Sim.order(r).forEach((c, i) => { const id = byCode[c.code]; if (id) pos[id] = i + 1; });
    const bump = (a, b, why) => { const k = pk(a, b); s.riv[k] = clamp((s.riv[k] || 0) + 1, 0, 5); fx.push(why(s.riv[k])); };
    for (const t of touches) { const a = byCode[t.by], b = byCode[t.on]; if (a) crash[a] = 1; if (b) crash[b] = 1; if (a && b) bump(a, b, v => `Contact between ${first(a)} and ${first(b)}. Rivalry ${v}`); }
    for (const p of passes) { const a = byCode[p.by], b = byCode[p.on]; if (a && b && Math.random() < 0.15) bump(a, b, v => `${first(b)} took ${first(a)}'s pass personally. Rivalry ${v}`); }
    const best = MINE.slice().sort((a, b) => pos[a] - pos[b])[0]; s.last = { pos, crash, driver: best };
    for (const id of MINE) { const d = s.drv[id], p = pos[id]; if (!d) continue; d.mood = clamp(d.mood + (p <= 3 ? 10 : p <= 6 ? 0 : -6) + (id !== best && d.ambition > 60 ? -3 : 0), 0, 100); d.followers += p === 1 ? 8 : p <= 3 ? 4 : 1; }
    return fx;
  }
  const rivMap = (G, driver) => { const s = G.st, m = {}; for (const id of GRID) { const v = s.riv[pk(driver, id)] || 0; if (v) m[CODE[driver] + CODE[id]] = v; } return m; };

  // Start from your last loaded sheet, or the built-in copy.
  (() => {
    let raw = null, from = '';
    try { raw = JSON.parse(localStorage.getItem('mg-story')); from = localStorage.getItem('mg-story-from') || ''; } catch (e) { /* none saved */ }
    if (raw && raw.Scenes && from === 'your sheet') setRaw(raw, 'your sheet (saved copy)'); else setRaw(window.STORY_DEFAULT, 'built-in copy');
  })();

  return { clock,
    get src() { return src; }, get problems() { return problems; }, get data() { return D; }, get loadedAt() { return loadedAt; }, SHEET, LEVELS, RUM, MINE, GRID, BOSSES, TEAM, CODE, TEAM_POSTS,
    ending, seats, load, fresh, name, first, role, idOf, test, apply, queue, beats, subText, tickRumours, tickFeed, act, teamPost, rumourText, raced, rivMap, pk, rel,
    rumRow, isTrue: id => { const r = rumRow(id); return r ? isTrue(r) : false; }
  };
})();

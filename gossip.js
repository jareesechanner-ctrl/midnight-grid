/* Gossip: why people hate each other, what you have heard, who you tell, and what the other managers are saying about you. */
const Gossip = (() => {
  const wk = s => s.week + s.season * 100, pk = (a, b) => Story.pk(a, b), nm = id => Rivals.first(id), rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)], clampF = v => Math.max(0, Math.min(100, v));
  const seats = G => Object.values(People.T(G).seat), onGrid = (G, id) => !!Rivals.codeOf(G, id), team = (G, id) => ({ LYL: 'silas', HAL: 'silas', VAN: 'helena', VOS: 'helena', KIM: 'benny', DUM: 'benny' }[Rivals.codeOf(G, id)] || ''), BOSS = { silas: 'Silas Crane', helena: 'Helena Voss', benny: 'Benny Shaw' }, SIDE = { silas: 'Crane Motorsport', helena: 'Vantage', benny: 'Shaw Racing' };
  /* ---------- Why. pub: what everyone knows. hid: what it is really about, once you have heard it (key: the whisper that tells you). ---------- */
  const WHY = {
    'tasha|marcus': { pub: "Something happened between them at the midnight drags last year. Tasha's car came home on a truck. Neither of them will say what.", key: 'wall', hid: 'Last year, at the midnight drags, he put her into the wall. He has never said it was an accident.',
      intro: ['Your garage, the day before', [['tasha', "Marcus Lyle's two garages down. I'm fine. Pass me that."], ['pops', "That's the wrong spanner. She knows it's the wrong spanner."], ['tasha', 'What? Say it, Marlowe.']],
        [['"What happened with you two?"', 'I was driving. So was he. One of us remembers it differently.', 0], ['"Is this going to be a problem in the car?"', 'Only for him.', 1], ['"Whatever it is, leave it in here."', "Sure. It'll keep. It's kept a year.", -1]]],
      posts: [['Some drivers bounce. Ask me how I know.', "Funny. I'd have thought you'd be shy about walls."], ["Still here. Still faster. Still sleeping fine.", 'Nobody asked how you sleep, Marcus. Interesting that you brought it up.'], ['One of us checks the mirrors on that corner. It is not me.', "I check them now. I learned that one from you."]] },
    'tasha|rico': { pub: 'They were together for a year. It ended two years ago, in a restaurant, loudly.', key: 'seat', hid: 'The Vantage seat was meant to be hers. He told Helena she was too wild for it, then took it himself. She found out at dinner.',
      intro: ['Your garage, a gift bag on the bench', [['tasha', "Rico sent flowers. To the garage. With a photographer."], ['pops', 'I put them in the bucket. It needed something in it.'], ['tasha', "Don't make a face. It was two years ago."]],
        [['"Do you still like him?"', "I like beating him. It's the same feeling, and it lasts longer.", 0], ['"Send them back."', 'With the photographer? ...Yes. With the photographer.', 1], ['"Keep it off the track."', "He won't. But sure. I'll be the grown-up. Again.", -1]]],
      posts: [["Saw my favourite ex in the paddock. She looked fast. She always looked fast.", 'You always looked, Rico. That was the trouble.'], ['Some people never forgive good timing.', "Timing. That's what we're calling it. Okay."], ['For the record, I sent flowers.', "For the record, they're in a bucket."]] },
    'leon|marcus': { pub: 'Old friends. They came up together, before anyone was watching.', key: 'rent', hid: "Leon owes Crane's people, and Marcus is the one sent to collect. He has been telling them he can't find him.", intro: ['Your garage, late', [['leon', "Marcus said hello. He doesn't normally say hello on a race weekend."], ['pops', 'A man who says hello wants to see your hands.'], ['leon', "It's fine. He's a friend. Mostly he's a friend."]], [['"Do you owe him something?"', 'Not him. ...I should check the tyres.', 0], ['"Can you race him hard?"', 'Yes. I think he would like that better, actually.', 1], ['"You don\'t have to race him."', 'I do, though. Thank you.', -1]]],
      posts: [['Good to see Leon out there. Somebody should tell his foot.', "Good to see you too, Marcus. You're on the inside line. Again."]] },
    'leon|rico': { pub: "Rico laughed at him on camera. The clip has four million views.", key: 'clip', hid: 'The clip was cut. Rico was laughing at something else, and knew it, and let it run.', intro: ['Your garage, a phone face down', [['leon', "It's going round again. The clip. Somebody put music on it."], ['pops', "Four million people have seen it. None of them can drive."]], [['"Beat him on Sunday. Then post that."', "I'd rather just beat him. ...Then you post it.", 1], ['"It\'s only a clip."', "It's four seconds. I've counted them.", 0], ['"Don\'t look at it."', "I don't. People show me.", -1]]],
      posts: [["Leon! My biggest fan. Four million of them, actually.", "Hello, Rico."], ['He never answers. I respect that. It is also very funny.', 'I answered. You cut that bit.']] },
    'leon|jade': { pub: 'They karted together as kids. She has timed every lap he has ever done.', key: 'lets', hid: 'She thinks he is the better driver. She has told him once. He changed the subject.', intro: ['Pit lane, two cups of tea', [['jade', "One-thirty-two-one, Leon. You lifted at the bridge."], ['leon', 'There was a pigeon.'], ['jade', "There is always a pigeon."]], [['"Can you two race each other?"', 'We always have. She keeps the score. I bring the tea.', 0], ['"She\'s the competition now."', "She was the competition when we were nine.", 1]]], posts: [['Leon Brooks: 1:32.1. Potential: 1:31.4. That is all.', 'Thank you, Jade.']] },
    'tasha|jade': { pub: 'Jade published a chart of where Tasha loses time. It had arrows.', key: 'bag', hid: "Jade wants the seat next to Leon. Tasha is sitting in it.", intro: ['Your garage, a printout on the wall', [['tasha', "She made a chart, Marlowe. Of me. With arrows."], ['pops', "It's a good chart."], ['tasha', "I KNOW it's a good chart."]], [['"Use it, then."', "I already did. Turn four. Don't tell her.", 0], ['"Take it down."', "No. I want to look at it while I'm winning.", 1]]], posts: [['Tasha Reid, turn four, 0.31 lost. Every lap. See chart.', "Jade Kim, parties, 100% of them, stood near the door. See chart."], ['Turn four is now 0.12. Interesting.', "You're welcome. Make another one."]] },
    'tasha|mika': { pub: 'Mika drives the car Tasha turned down.', key: 'niece', hid: 'Tasha never turned it down. Helena gave the seat to her niece and told everyone Tasha said no.', posts: [['I am told she said no to this car. It is a very good car.', "I'm told a lot of things too, Mika. Ask who told you."]] },
    'leon|mika': { pub: 'She copied his lines on a test day and published them as her own.', posts: [['The line through three is mine. I have a paper on it.', "It's a good line. I liked it when I found it."]] },
    'tasha|rae': { pub: 'He has hit her twice. He sent a card both times.', key: 'list', hid: 'He gets paid per hit. He turned down the third one.', posts: [["Nothing personal, Tasha. It's never personal. That's the problem with it.", 'Send flowers next time. Rico will show you how.']] },
    'leon|rae': { pub: "Rae broke Leon's hand in a kart paddock. Rae says it was the door.", posts: [['It was the door.', "I was there, Rae. The door was there too. It wasn't the door."]] },
    'tasha|eli': { pub: 'He taught her to brake. She told an interviewer she taught herself.', posts: [['Somebody taught her that. Lovely technique. Self-taught, I read.', "Eli. I said I was sorry. I said it to the wrong magazine."]] },
    'leon|eli': { pub: 'Leon borrowed four thousand from him once. He has paid back three.', posts: [["No hurry on the last thousand, Leon. I'll take a position instead.", "It's in an envelope. It's been in an envelope for a year."]] },
    'tasha|sol': { pub: 'He had her poster on his wall. He asked her to sign it. She wrote "who?"', posts: [["She signed it 'who?'. It is still up. I look at it before every race.", "...Oh no. That was you. I'm so sorry. I'm still going to beat you."]] },
    'leon|sol': { pub: 'Sol asked him for advice, took it, and beat him with it.', posts: [['Thanks for the tip about turn six!!! See you in turn six!!!', "I'd like it back, please."]] },
    'dez|marcus': { pub: 'Dez lost a car to Marcus on Harbour Road. It had doors at the time. Marcus kept the doors.', posts: [['Got a spare set of doors in my garage. Sentimental value.', 'Keep them warm. I am coming for the doors.']] },
    'ingrid|mika': { pub: 'Ingrid wrote her a reference. It was one line: "She is punctual."', posts: [['I was on time. I am also in front.', 'I stand by the reference.']] },
    'mateo|rico': { pub: 'Same agent. The agent calls Rico back first.', posts: [["We share an agent. He says hi. He says it to me.", "He says you are cheaper. That is why he calls."]] },
    'priya|jade': { pub: 'Priya waited two years for that seat. Then watched Jade adjust it.', posts: [['The seat is set for my height now.', 'I know. I have the measurements. I had them first.']] },
    'amara|sol': { pub: 'She got banned from karts for what she did to him. He asked them not to ban her.', posts: [['I said it was fine! I had a helmet on!', 'He did have a helmet on.']] },
    'theo|mika': { pub: 'He beat her lap in the simulator. She says simulators do not count. He has the printout.', posts: [['It does not rain in a simulator.', 'It does. I switched it on. Slide nine.']] },
    'kezia|rae': { pub: 'She fixed his kart when she was fifteen. He never paid her.', posts: [['It broke again, so.', 'You were flat out in second gear. Forty dollars, Rae.']] },
    'rafi|rico': { pub: 'Rafi brought him noodles for two years. Rico tipped him with a signed photo of Rico.', posts: [['My delivery guy has a race car now. I love this city.', 'I ate your extra dumplings. Every time.']] }
  };
  const why = (a, b) => WHY[`${a}|${b}`] || WHY[`${b}|${a}`] || null;
  const reason = (G, me, him) => { const x = People.T(G).ex[him], w = why(me, him); return x ? `${nm(him)} used to drive for you. You both remember how it ended.` : w ? w.pub : ''; };
  // Things that really happened, in races and off them. This is what a feud is made of.
  const beats = (G, a, b) => { const B = G.st.beats = G.st.beats || {}, k = pk(a, b); return B[k] = B[k] || []; };
  const beat = (G, a, b, t, k = '') => { const L = beats(G, a, b); L.unshift({ w: wk(G.st), r: G.st.week + 1, s: G.st.season, t, k }); L.length = Math.min(8, L.length); };
  const heard = G => G.st.heard = G.st.heard || {};
  function story(G, me, him) { const w = why(me, him), L = [], p = reason(G, me, him); if (p) L.push(['What people say', p]); if (w && w.hid && heard(G)[w.key]) L.push(["What it's really about", w.hid]); else if (w && w.hid) L.push(["What it's really about", 'You feel there is more. Somebody knows.', 1]); for (const b of beats(G, me, him).slice(0, 4).reverse()) L.push([`Season ${b.s}, race ${b.r}`, b.t]); return L; }
  const cause = (G, me, him) => !!(reason(G, me, him) || beats(G, me, him).length);
  const thread = (G, me, him) => { const w = why(me, him), n = ((G.st.tally || {})[pk(me, him)] || { w: 0, l: 0 }), i = n.w + n.l; return w && w.posts ? w.posts[i % w.posts.length] && i < w.posts.length ? [w.posts[i]] : [] : []; };
  /* ---------- Whispers. on: who it hurts. riv: who starts hating who. canon: true in every save. ---------- */
  const W = {
    wall: { on: 'marcus', canon: 1, t: 'Marcus put Tasha into the wall at the drags last year. On purpose.', riv: [['tasha', 'marcus', 1]], bite: "You told them about the wall. Fine. Let's talk about the wall." },
    order: { on: 'marcus', canon: 1, need: 'wall', t: "Crane gave the order for the wall. Marcus only drove. He hasn't slept right since.", riv: [['tasha', 'marcus', -2]], bite: 'I was told to. You print that? Print that I was told to.' },
    wife: { on: 'marcus', t: "Rico Vance was seen leaving Marcus's house on a Tuesday. Marcus was at a test. His wife wasn't.", riv: [['marcus', 'rico', 3]], bite: "Where's Rico? Where IS he?", bite2: ['rico', "It was a dinner. There were candles. It was a power cut!"] },
    dinners: { on: 'marcus', t: "Tasha has had dinner with Marcus's wife. Three times. He only knows about one.", riv: [['tasha', 'marcus', 2]], bite: 'Three dinners, Reid. What do you two TALK about?' },
    paid: { on: 'marcus', t: "Marcus hasn't been paid in two months. Rae has.", riv: [['marcus', 'rae', 2]], bite: 'I drive for free now, apparently. Move.' },
    rent: { on: 'marcus', canon: 1, t: "Marcus keeps telling Crane's people he can't find Leon. Leon is two garages away.", riv: [], self: 'leon', bite: 'Leave Leon out of it.' },
    seat: { on: 'rico', canon: 1, t: 'Rico told Helena that Tasha was too wild for Vantage. That is how he got her seat.', riv: [['tasha', 'rico', 2]], bite: 'I said spirited. I said SPIRITED.' },
    ring: { on: 'rico', t: "Rico still has the ring he bought for Tasha. It's in his glovebox, under the sunglasses.", riv: [], self: 'tasha', bite: 'It is a spare ring. People have spare rings.' },
    drink: { on: 'rico', t: 'The energy drink people are dropping Rico. They like Marcus. They like that he frightens children.', riv: [['marcus', 'rico', 2]], bite: 'I am the face of that drink. I AM the drink.' },
    clip: { on: 'rico', canon: 1, t: "That clip of Rico laughing at Leon was cut. He was laughing at a dog. He never corrected it.", riv: [['leon', 'rico', 1]], bite: 'It was a very funny dog.' },
    bag: { on: 'jade', canon: 1, t: "Jade Kim keeps a packed bag in her car. She wants out of Shaw's and Benny doesn't know.", riv: [['jade', 'eli', 1]], bite: 'The bag is for the gym. I do not go to a gym.' },
    lets: { on: 'jade', canon: 1, t: 'Jade thinks Leon is the better driver. She said it out loud once. There is a recording.', riv: [], self: 'leon', bite: 'That was a private opinion. With decimals.' },
    miscount: { on: 'jade', t: 'Jade counted wrong once. It cost Benny a win. She told him it was the radio.', riv: [], bite: 'Once. I counted wrong ONCE.' },
    niece: { on: 'mika', canon: 1, t: "Mika is Helena's niece. That was the whole interview.", riv: [['mika', 'rico', 2]], bite: 'I have the times. Look at the times.' },
    coach: { on: 'mika', t: "Mika pays a man to sit in the truck and tell her she's good.", riv: [], bite: 'He is a performance consultant.' },
    list: { on: 'rae', canon: 1, t: "Rae gets paid per hit. There's a price list. Leon is the cheapest on it.", riv: [['leon', 'rae', 1]], bite: 'There is a discount this week.' },
    mum: { on: 'rae', t: "The scout who follows Rae to every race isn't a scout. It's his mum. She brings a cushion.", riv: [], bite: 'She KNOWS about racing. Leave her alone.' },
    flat: { on: 'rae', t: 'Rae and Eli shared a flat. One of them moved out at night, with both kettles.', riv: [['rae', 'eli', 3]], bite: 'It was MY kettle.', bite2: ['eli', 'He knows what he did about the kettle.'] },
    quit: { on: 'eli', t: "Eli Dumont stops at the end of the year. He's told his barber. He hasn't told Benny.", riv: [['eli', 'jade', 1]], bite: 'My barber talks. Of course he talks. He is a barber.' },
    cheque: { on: 'sol', canon: 1, t: "Sol's dad owns the team. The cheque clears before the lap times do.", riv: [], bite: 'I can drive! Dad said I can drive!' },
    fan: { on: 'sol', t: 'Sol writes fan letters to other drivers. Marcus has kept all of his.', riv: [], bite: 'He KEPT them?' }
  };
  const GEN = [['{n} has a meeting with another team on Monday. {side} think it is the dentist.', 'It IS the dentist.'], ['{n} asked for a different teammate. In writing.', 'I asked for a different CHAIR.', 1], ['{n} practises the podium face in the truck window.', 'I have a normal face! This is my face!']];
  // How often each person turns out to be right.
  const SRC = { dez: .8, idris: .9, bea: .85, tunde: .7, maggie: .85, rosa: .8, sam: .65, colt: .5, fen: .55, lena: .75, sunny: .7, rafi: .7, amara: .5, kezia: .75, theo: .5, ingrid: .85, mateo: .6, priya: .8, gil: .55, marnie: .6, tasha: .75, leon: .85, pops: .95 }, PIER = .6;
  const trust = r => r >= .85 ? 'Nearly always right' : r >= .7 ? 'Usually right' : 'Right about half the time';
  const OPEN = ["You didn't hear this from me.", "Shut the door. No, properly.", "I wasn't going to say anything.", 'Somebody told somebody, and that somebody eats lunch near me.'];
  const pocket = G => (G.st.pocket = (G.st.pocket || []).filter(p => wk(G.st) - p.w < 100 ? G.st.week - p.k <= 4 : G.st.week < 3)).filter(p => onGrid(G, p.on));
  function fresh(G, about) {
    const s = G.st, had = s.had = s.had || {}, L = Object.keys(W).filter(k => !had[k] && onGrid(G, W[k].on) && (!W[k].need || heard(G)[W[k].need]) && (!W[k].self || seats(G).includes(W[k].self)) && W[k].riv.every(([a, b]) => [a, b].every(x => onGrid(G, x) || seats(G).includes(x)))), hot = L.filter(k => about && W[k].on === about);
    return hot.length && rnd() < .7 ? pick(hot) : L.length ? pick(L) : '';
  }
  function hear(G, src, rel, about) {
    const s = G.st, id = fresh(G, about); let w; if (id) { const q = W[id]; s.had[id] = 1; w = { id, on: q.on, t: q.t, riv: q.riv, self: q.self || '', bite: q.bite, bite2: q.bite2 || null, true: q.canon ? 1 : rnd() < rel ? 1 : 0 }; }
    else { const [c, on] = pick(Rivals.grid(G)), g = pick(GEN), m = { LYL: 'HAL', HAL: 'LYL', VAN: 'VOS', VOS: 'VAN', KIM: 'DUM', DUM: 'KIM' }[c]; w = { id: `g${wk(s)}`, on, t: g[0].replace('{n}', Rivals.nm(on)).replace('{side}', People.TEAMS[c]), riv: g[2] && m ? [[on, Rivals.idAt(G, m), 2]] : [], self: '', bite: g[1], true: rnd() < rel ? 1 : 0 }; }
    Object.assign(w, { src, rel, k: s.week, w: wk(s), known: '' }); pocket(G); s.pocket.unshift(w); s.pocket.length = Math.min(5, s.pocket.length); return w;
  }
  const inform = (G, w) => { if (w.true && W[w.id]) heard(G)[w.id] = 1; };
  const rattle = (G, id, n, t, bite) => { const s = G.st, L = s.rattle = (s.rattle || []).filter(x => x.w === wk(s)); const o = L.find(x => x.id === id); if (o) { o.n = Math.min(44, o.n + n * .5); o.t = t; if (bite) o.bite = bite; } else L.push({ w: wk(s), id, n, t, bite: bite || '' }); };
  const rattled = G => (G.st.rattle || []).filter(x => x.w === wk(G.st));
  const news = (G, who, text, by = '') => { const s = G.st; s.feed.unshift({ id: `gos_${wk(s)}_${s.feed.length}_${who}`, who, by, text, mood: '', week: s.week, season: s.season }); s.feed.length = Math.min(s.feed.length, 40); };
  const mood = (G, id, d) => { const q = G.st.drv[id]; if (q) q.mood = clampF(q.mood + d); }, tr = (G, id, d) => { const c = People.seatOf(G, id); if (c) G.trustD[People.slotOf(c)] = clampF(G.trustD[People.slotOf(c)] + d); };
  function land(G, w, k) {
    const out = [], n = nm(w.on); rattle(G, w.on, Math.round(40 * k), w.t, w.bite); out.push(`${n} starts the next race shaken`); if (w.bite2 && onGrid(G, w.bite2[0])) rattle(G, w.bite2[0], Math.round(24 * k), w.t, w.bite2[1]);
    for (const [a, b, d] of w.riv) { const v = Rivals.feud(G, a, b), z = Math.max(0, Math.min(5, v + d)); G.st.riv[pk(a, b)] = z; out.push(`${nm(a)} and ${nm(b)}: bad blood ${z} of 5`); if (seats(G).includes(a) || seats(G).includes(b)) beat(G, a, b, `It got out: ${w.t}`, 'leak'); }
    if (w.self && seats(G).includes(w.self)) { mood(G, w.self, -8); out.push(`${nm(w.self)} is hurt that it got out`); } return out;
  }
  const RANK = { hit: 3, pay: 2, kind: 1 }, did = (G, b, k) => { if (!b) return; const A = G.st.acts = G.st.acts || {}; if ((RANK[k] || 0) > (RANK[A[b]] || 0)) A[b] = k; };
  const owed = (G, id) => { const b = team(G, id); did(G, b, 'hit'); return b; };
  /* Your own people can work out that it was you. How likely depends on how careful you were. */
  const hurtBy = (G, w) => w.self && seats(G).includes(w.self) ? w.self : seats(G).find(id => w.t.includes(nm(id))) || '';
  function risk(G, w, how) {
    const v = hurtBy(G, w); if (!v || !['leak', 'pier'].includes(how)) return 0; const loose = G.st.loose || 0;
    return Math.min(90, (w.src === v ? 95 : how === 'leak' ? 55 : 20) + (w.src && w.src !== v && seats(G).includes(w.src) ? 15 : 0) + Math.min(20, loose * 7));
  }
  function track(G, w, how) {
    const s = G.st, v = hurtBy(G, w), p = risk(G, w, how); if (!v) return; if (p) s.loose = (s.loose || 0) + 1; if (rnd() * 100 < p) (s.sus = s.sus || []).push({ w: wk(s), id: v, t: w.t, src: w.src || '', how });
  }
  // The conversation, one race later. Owning up costs less than a lie that fails.
  function confront(G) {
    const s = G.st, i = (s.sus || []).findIndex(x => wk(s) > x.w && seats(G).includes(x.id)); if (i < 0) return null; const x = s.sus.splice(i, 1)[0], id = x.id, bold = People.D[id].arch === 'bold', n = nm(id), drop = (t, l, m) => { tr(G, id, -t); const q = s.drv[id]; if (q) q.loyalty = clampF(q.loyalty - l); mood(G, id, -m); }, caught = rnd() < .55, L = [];
    L.push([id, bold ? `"${x.t}" Word for word, Marlowe. I counted who knew. I needed one hand.` : `I read it. "${x.t}" Not many people knew that. I made a list. It was short.`]);
    const R = [['"It was me. I used it."', [[id, bold ? "...Okay. You looked at me when you said it. That's worth something. Not a lot." : 'Thank you for saying so. I would rather have known first.']], () => { drop(8, 6, 6); s.loose = 0; }],
      ['"It wasn\'t me."', caught ? [[id, bold ? "Nia showed me the message. I wanted to see if you'd do it to my face. You did." : 'I already asked. I wanted you to have the chance.']] : [[id, bold ? 'Fine. Then somebody in here has a big mouth. Find them.' : "All right. I'll believe you. I'd like to believe you."]], () => { if (caught) { drop(22, 18, 14); } else drop(2, 0, 3); }]];
    if (x.src && x.src !== id && People.all(x.src)) R.push([`"Ask ${nm(x.src)}."`, [[id, `${nm(x.src)}? ...I'll remember that.`]], () => { drop(3, 4, 6); if (seats(G).includes(x.src)) { const k = pk(id, x.src); s.bond[k] = Math.max(0, (s.bond[k] ?? 2) - 1); tr(G, x.src, -12); } else { s.mute = s.mute || {}; s.mute[x.src] = 1; } }]);
    L[0][2] = R; return { where: `Your office. ${n} shut the door`, beats: L };
  }
  /* What you can do with a whisper. Each has a different price. */
  const USES = {
    leak: ['Give it to Nia', w => `Front page, with your name near it. Hits ${nm(w.on)} hard. If it's false, you pay for the correction. Their boss will know.`],
    pier: ['Drop it at the pier', w => `No names. Lands about two times in three, and not as hard. Small chance it is traced to you.`],
    face: ['Say it to their face', w => `Before the race, nobody else in the room. Shakes ${nm(w.on)} if it's true. If it's false, they laugh, and it's you who looks shaken.`],
    bury: ['Bury it', w => `You let ${nm(w.on)} know you sat on it. The feud cools, and their boss hears that you were decent about it.`]
  };
  function use(G, i, how) {
    const s = G.st, w = (s.pocket || [])[i]; if (!w) return []; const n = nm(w.on), me = seats(G).slice().sort((a, b) => Rivals.feud(G, b, w.on) - Rivals.feud(G, a, w.on))[0]; let out = [];
    if (how === 'check') { if (G.cash < 3 || w.known) return []; G.cash -= 3; w.known = w.true ? 'yes' : 'no'; inform(G, w); return [w.true ? "It's true." : "It's false. Somebody made it up."]; }
    s.pocket.splice(i, 1); inform(G, w); track(G, w, how);
    if (how === 'leak') { const b = owed(G, w.on); Rivals.brand(G, -1); news(G, 'Grid Line Media', w.t, 'nia'); if (w.true) out = land(G, w, 1); else if (rnd() < .5) { G.cash -= 8; out = [`It was false. Nia prints a correction, and the lawyer costs $8k`, `${n} is laughing about it`]; news(G, 'Grid Line Media', `Correction: our story about ${Rivals.nm(w.on)} was wrong. We were told it by someone with a race team.`, 'nia'); } else out = [...land(G, w, .7), 'It was false, but nobody checked']; out.push('Brand: drama'); if (b) out.push(`${BOSS[b]} noticed`); }
    if (how === 'pier') { if (rnd() < .66) out = land(G, w, w.true ? .75 : .5); else out = ['Nobody bit. It died by morning']; if (rnd() < .18) { const b = owed(G, w.on); G.heat = clampF(G.heat + 4); out.push(`Somebody saw you talking. Heat +4${b ? `. ${BOSS[b]} knows` : ''}`); } }
    if (how === 'face') { if (w.true) { rattle(G, w.on, 40, w.t, w.bite); s.riv[pk(me, w.on)] = Math.min(5, Rivals.feud(G, me, w.on) + 1); beat(G, me, w.on, `You told ${n} what you knew, before the race. Nobody else was in the room.`, 'leak'); out = [`${n} went very quiet. Shaken for the next race`, `Bad blood with ${nm(me)}: ${Rivals.feud(G, me, w.on)} of 5`]; } else { rattle(G, me, 14, 'Your bluff got called', ''); out = [`${n} laughed. It wasn't true`, `${nm(me)} heard about it, and starts a little rattled`]; } }
    if (how === 'bury') { for (const m of seats(G)) s.riv[pk(m, w.on)] = Math.max(0, Rivals.feud(G, m, w.on) - 2); const b = team(G, w.on); did(G, b, 'kind'); Rivals.brand(G, 1); beat(G, me, w.on, `You had something on ${n}, and sat on it. ${n} knows.`, 'good'); out = [`${n} owes you. Bad blood down 2`, 'Brand: clean', ...(b ? [`${BOSS[b]} heard that you did`] : [])]; }
    return out;
  }
  /* ---------- What the other managers say about you ---------- */
  const DIRT = {
    tasha: [['static', 'Tasha Reid races at night, in a mask. Ask her where she was on Friday.', 1, 'You know where I was. You were holding the torch.'], ['panic', "Nobody pushed Tasha into that wall last year. She panicked.", 0, "I didn't panic. I have never panicked. Who said panicked?"], ['pay', "Tasha has asked two teams what they'd pay her.", .5, null]],
    leon: [['owes', 'Leon Brooks owes money to people you would cross the road to avoid.', 1, "It's true. I should have said. I was going to say."], ['lift', 'Leon lifts when Marcus is behind him. Watch the tape. Ask yourself why.', 0, "I don't. ...I don't. I'll show you the data."], ['shaw', "Leon told Benny Shaw he'd be happier over there.", .5, null]]
  };
  const DGEN = [['cry', '{n} sat in the truck for an hour after the last race and would not open the door.', .5, null], ['light', "{n}'s best lap was set with an empty tank. Everyone in the pit lane knows.", .4, null], ['calls', '{n} has been calling other teams from your office phone.', .4, null]];
  const BVOICE = { silas: 'Silas Crane, over tea', helena: 'Helena Voss, to three journalists', benny: "Benny Shaw, halfway through a story about a hotel" };
  function attack(G, by, back, ready) {
    const s = G.st; s.inc = null; if (!by) return null;
    const [a, b] = seats(G); s.hit = s.hit || {}; if (rnd() < .22) { const t = `${nm(a)} says ${nm(b)} is only there to make up the numbers.`; return s.inc = { w: wk(s), by, back: !!back, ready: !!ready, kind: 'split', on: a, on2: b, t, true: 0, ans: `I never said that. I'd say it to ${nm(b)}'s face.`, asked: 0, done: '' }; }
    const on = pick([a, b]), L = (DIRT[on] || []).concat(DGEN).filter(x => !s.hit[on + x[0]]); if (!L.length) return null; const x = pick(L); s.hit[on + x[0]] = 1; const tru = rnd() < x[2] ? 1 : 0; return s.inc = { w: wk(s), by, back: !!back, ready: !!ready, kind: 'one', id: x[0], on, t: x[1].replace('{n}', Rivals.nm(on)), true: tru, ans: x[3] || (tru ? 'Yeah. That one is true. I should have told you.' : "No. That's not true. Where did they even get that?"), asked: 0, done: '' };
  }
  /* ---------- How the other managers think ----------
     Each one follows a rule for the whole save, and the rules are dealt out differently in every save. You see only what you did and what they did.
     you: hit (you hurt their people), kind (you buried something), pay (you paid to kill their story), '' nothing. up: your best car beat theirs last race. */
  const RULES = {
    mirror: { plain: 'Does to me whatever I did to them last', name: 'Tit for tat', move: (R, c) => c.you === 'hit' ? 'attack' : c.you === 'kind' ? 'favour' : 'quiet',
      best: 'Start decent. If they hit you, hit back once, then stop. They will stop too.', fails: 'One misread hit can start a fight neither side wanted, and it goes round forever. Somebody has to let one go.', test: 'Bury something on their driver. Only this kind of manager would answer with a favour.' },
    bully: { plain: 'Keeps attacking until I hit back twice', name: 'Showing resolve', move: (R, c) => { const L = [...R, c]; let n = 0; for (const x of L) { if (x.you === 'pay') n = 0; if (x.you === 'hit') n++; } return n >= 2 ? 'quiet' : 'attack'; },
      best: 'Hit back twice and it is over. Never pay: it tells them it works, and the count starts again.', fails: "If they aren't testing you, hitting back only makes a new enemy. Make sure they came at you first.", test: 'Hit back twice in a row. If they go quiet, that is your answer.' },
    grudge: { plain: 'Leaves me alone until I hit them once, then never stops', name: 'Grim trigger', move: (R, c) => [...R, c].some(x => x.you === 'hit') ? 'attack' : 'quiet',
      best: 'Never touch their people. If you already have, it is done, so budget for it.', fails: 'It only works as a threat if you know about it. By the time you find out, it is often too late for both sides.', test: 'If you have already hit them once, leave them alone for a race. If they still attack, they are not letting go.' },
    own: { plain: 'Ignores what I do. Attacks after I beat them', name: 'Positioning', move: (R, c) => c.up ? 'attack' : 'quiet',
      best: "Don't waste anything on them. You can't talk them round. Get ready after every race you finish ahead of them.", fails: "You decide they don't care about you, and stop looking. If their results change, so will they.", test: 'Do nothing to them after a race where you beat them. If they attack anyway, it was never about what you did.' }
  };
  const MOVE_ = { attack: 'Attacks', quiet: 'Stays quiet', favour: 'Does you a favour' }, YOU_ = { hit: 'You hit them', kind: 'You were decent', pay: 'You paid them off', '': 'You did nothing' };
  const JAB = { silas: [["Crane's office reported your trailer. The fine is $3k.", G => { G.cash -= 3; }], ['Crane asked the stewards to measure your floor. Heat +4.', G => { G.heat = clampF(G.heat + 4); }]], helena: [['Helena filed a complaint about your tyres. It is forty pages. Heat +4.', G => { G.heat = clampF(G.heat + 4); }], ['Helena bought the garage next door for a day, for the noise. Your drivers did not sleep.', G => { for (const m of seats(G)) mood(G, m, -4); }]], benny: [['Benny told a reporter a long story. You are the villain in it.', G => { for (const m of seats(G)) mood(G, m, -4); }], ['Benny borrowed your jack and brought it back bent. $3k.', G => { G.cash -= 3; }]] };
  const GIFT = { silas: ['Crane sent a set of tyres. No note. Worth $5k.', G => { G.cash += 5; }], helena: ['Helena withdrew a complaint. Heat -6.', G => { G.heat = clampF(G.heat - 6); }], benny: ['Benny sent breakfast for everyone. Mood +5.', G => { for (const m of seats(G)) mood(G, m, 5); }] };
  const office = (G, b) => { const s = G.st; if (!s.rule) { const R = Object.keys(RULES).sort(() => rnd() - .5); s.rule = { silas: R[0], helena: R[1], benny: R[2] }; } const O = s.off = s.off || {}; return O[b] = O[b] || { h: [], pred: '', solved: 0, tried: -1, out: '' }; };
  const upOn = (G, b) => { const p = (G.st.last || {}).pos; if (!p) return false; const mine = Math.min(...seats(G).map(x => p[x] || 9)), th = Math.min(...Rivals.grid(G).map(([, id]) => id).filter(id => team(G, id) === b).map(id => p[id] || 9)); return mine < th; };
  const nowRow = (G, b) => ({ you: (G.st.acts || {})[b] || '', up: upOn(G, b) }), rowsFor = (G, b) => office(G, b).h.map(x => ({ you: x.you, up: x.up }));
  const next = (G, b) => { office(G, b); return RULES[G.st.rule[b]].move(rowsFor(G, b), nowRow(G, b)); };
  // Once a race, every manager makes one move. Calling it right means you were ready for it.
  function offices(G) {
    const s = G.st, L = [], hot = []; if (s.season === 1 && s.week < 1) { for (const b in BOSS) office(G, b); s.acts = {}; return; }
    for (const b in BOSS) { const o = office(G, b), c = nowRow(G, b), they = RULES[s.rule[b]].move(rowsFor(G, b), c), hit = o.pred ? o.pred === they : null; o.h.push({ w: wk(s), r: s.week, s: s.season, you: c.you, up: c.up, they, pred: o.pred, hit }); o.pred = ''; if (o.h.length > 24) o.h.splice(0, o.h.length - 24); if (they === 'attack') hot.push([b, hit, c]); if (they === 'favour') { GIFT[b][1](G); L.push(GIFT[b][0]); } if (hit) o.right = (o.right || 0) + 1; if (hit !== null) o.calls = (o.calls || 0) + 1; }
    // One real story at a time. The others settle for something smaller.
    hot.sort((x, y) => (y[2].you === 'hit') - (x[2].you === 'hit') || rnd() - .5); let main = hot.length && rnd() < (hot[0][2].you === 'hit' ? .85 : .55) ? hot.shift() : null; if (main && !attack(G, main[0], main[2].you === 'hit', main[1])) { hot.push(main); main = null; } if (!main) s.inc = null;
    for (const [b, ready] of hot) { const j = pick(JAB[b]); if (ready) L.push(`${BOSS[b]} tried something. You were ready for it.`); else { j[1](G); L.push(j[0]); } } s.acts = {}; s.offNews = { w: wk(s), L };
  }
  const predict = (G, b, k) => { office(G, b).pred = k; };
  /* Naming the rule. A wrong guess is answered with the race that breaks it. A guess that fits is not proof if another rule fits as well. */
  const breaks = (G, b, k) => { const h = office(G, b).h; for (let i = 0; i < h.length; i++) { const want = RULES[k].move(h.slice(0, i), h[i]); if (want !== h[i].they) return { x: h[i], want }; } return null; };
  function guess(G, b, k) {
    const s = G.st, o = office(G, b), bad = breaks(G, b, k), left = Object.keys(RULES).filter(q => !breaks(G, b, q)); o.tried = wk(s); o.last = k;
    if (bad) { o.out = `That can't be it. Season ${bad.x.s}, race ${bad.x.r + 1}: ${YOU_[bad.x.you].toLowerCase()}${bad.x.up ? ', and you had beaten them' : ''}. That rule says ${{ attack: 'they attack', quiet: 'they stay quiet', favour: 'they do you a favour' }[bad.want]}. They ${{ attack: 'attacked', quiet: 'stayed quiet', favour: 'did you a favour' }[bad.x.they]}.`; return false; }
    if (left.length > 1) { const other = left.find(q => q !== k); o.out = `It fits everything so far. So does "${RULES[other].plain.replace(/^./, c => c.toLowerCase())}". You need a test that splits them. ${RULES[k].test}`; return false; }
    o.solved = 1; o.out = ''; return true;
  }
  const REPLIES = {
    kill: [i => `Pay to kill it, $${i && i.ready ? 2 : 6}k`, () => 'It never runs. They learn that you pay.'],
    own: ['Say it first, yourself', i => `If it's true, it cannot hurt you once you've said it. If it's false, you have just made it up about your own driver.`],
    deny: ['Deny it', i => "If it's false, it dies and you look clean. If it's true, it gets worse."],
    run: ['Let it run', i => `${nm(i.on)} starts shaken. More people watch, though.`],
    hit: ['Hit back', () => 'Use something you have on their team. Both stories run.']
  };
  const ammo = G => { const i = attackNow(G); return i ? (G.st.pocket || []).findIndex(p => team(G, p.on) === i.by) : -1; }, attackNow = G => { const i = G.st.inc; return i && i.w === wk(G.st) ? i : null; };
  function respond(G, k) {
    const s = G.st, i = attackNow(G); if (!i || i.done) return []; const n = nm(i.on), out = []; if (k === 'ask') { i.asked = 1; return []; } i.done = k; const bond = d => { if (i.on2) { const q = pk(i.on, i.on2); s.bond[q] = Math.max(0, Math.min(4, (s.bond[q] ?? 2) + d)); } };
    const hurt = (v, m) => { if (i.ready) { v = Math.round(v / 2); m = Math.round(m / 2); } rattle(G, i.on, v, i.t, ''); mood(G, i.on, m); out.push(`${n} starts the next race shaken`); if (i.on2) { bond(-1); out.push(`${n} and ${nm(i.on2)} are not speaking`); } };
    if (k === 'kill') { G.cash -= i.ready ? 2 : 6; did(G, i.by, 'pay'); out.push('Gone. Nobody prints it'); }
    if (k === 'own') { news(G, 'Marlowe Racing', i.true ? `Yes, it's true. We'd rather you heard it from us.` : `About that story: yes. Anyway. See you Sunday.`); if (i.true) { mood(G, i.on, 4); tr(G, i.on, 5); out.push('The story is dead. You said it first', `${n}'s trust +5`, Rivals.brand(G, 1)); } else { tr(G, i.on, -10); hurt(18, -8); out.push(`It wasn't true, and you just said it was. ${n}'s trust -10`); } }
    if (k === 'deny') { news(G, 'Marlowe Racing', "That story isn't true. That's the whole statement."); if (!i.true) { mood(G, i.on, 5); if (i.on2) bond(1); out.push('It dies by lunchtime', `${n} feels backed`, Rivals.brand(G, 1)); } else if (rnd() < .6) { hurt(36, -8); out.push('They had proof. It looks worse now', Rivals.brand(G, -1)); if (i.id === 'static') { G.heat = clampF(G.heat + 8); out.push('Heat +8'); } } else out.push('You got away with it. This time'); }
    if (k === 'run') { news(G, 'Grid Line Media', i.t, 'nia'); hurt(28, -6); if (s.drv[i.on]) s.drv[i.on].followers += 6; out.push(Rivals.brand(G, -1)); if (i.id === 'static') { G.heat = clampF(G.heat + 6); out.push('Heat +6'); } }
    if (k === 'hit') { const j = ammo(G); if (j < 0) { i.done = ''; return []; } const w = s.pocket.splice(j, 1)[0]; inform(G, w); news(G, 'Grid Line Media', i.t, 'nia'); news(G, 'Grid Line Media', w.t, 'nia'); hurt(18, -3); out.push(...land(G, w, w.true ? 1 : .6), Rivals.brand(G, -1)); did(G, i.by, 'hit'); }
    const f = Object.entries({ silas: 'marcus', helena: 'rico', benny: 'jade' }).find(x => x[0] === i.by)[1]; if (onGrid(G, f) && k !== 'kill') beat(G, i.on, f, `${BOSS[i.by]} put it about: "${i.t}"`, 'leak'); return out;
  }
  // The other teams do it to each other too.
  function crossfire(G) {
    const s = G.st; if (s.cross === wk(s) || (s.season === 1 && s.week < 2) || rnd() > .35) { s.cross = wk(s); return ''; } s.cross = wk(s); const L = Object.keys(W).filter(k => !(s.had || {})[k] && W[k].riv.length && W[k].riv.every(([a, b]) => onGrid(G, a) && onGrid(G, b))); if (!L.length) return ''; const k = pick(L), q = W[k]; s.had = s.had || {}; s.had[k] = 1; const by = team(G, q.on) === 'helena' ? 'silas' : 'helena';
    for (const [a, b, d] of q.riv) s.riv[pk(a, b)] = Math.max(0, Math.min(5, (s.riv[pk(a, b)] || 0) + d)); rattle(G, q.on, 26, q.t, q.bite); news(G, 'Grid Line Media', q.t, 'nia'); return `${SIDE[by]} leaked something about ${nm(q.on)}. ${nm(q.on)} is shaken.`;
  }
  /* ---------- What happens on a new week: a build-up scene for a new feud, or someone at your door ---------- */
  function visit(G) {
    const s = G.st; if (s.door === wk(s)) return null; s.door = wk(s); const d = Rivals.duel(G), seen = s.met_ = s.met_ || {}, k = pk(d.me, d.him), w = why(d.me, d.him), cross = crossfire(G); offices(G); { const c = confront(G); if (c) return { ...c, cross }; }
    if (!seen[k]) {
      seen[k] = 1; if (s.season > 1 || s.week) tip(G, d.him); if (w && w.intro && WHY[`${d.me}|${d.him}`]) { const [where, L, R] = w.intro, who = L[L.length - 1][0] === 'pops' ? d.me : L[L.length - 1][0]; return { where, beats: [...L.slice(0, -1), [L[L.length - 1][0], L[L.length - 1][1], R.map(([a, b, v]) => [a, [[who, b]], () => { if (v) Rivals.setFeud(G, d.me, d.him, v); }])]], cross }; }
      const b0 = beats(G, d.me, d.him)[0], r = reason(G, d.me, d.him), P = !s.flags.pops_dead ? 'pops' : 'jade'; return { where: 'Your garage, the day before', beats: [[P, b0 ? `${nm(d.him)} is still talking about it. ${b0.t}` : r], [d.me, `${nm(d.him)}. Yes. We have a history. It has a car in it.`, [['"Tell me."', [[d.me, r && b0 ? r : "Nothing to tell. We don't get on. Sunday will explain it better."]]], ['"Use it on Sunday."', [[d.me, "Oh, I'm going to."]], () => Rivals.setFeud(G, d.me, d.him, 1)], ['"Let it go."', [[d.me, "Fine. I'll let it go at the finish line."]], () => Rivals.setFeud(G, d.me, d.him, -1)]]]], cross };
    }
    if (!s.week && s.season === 1) return null; const t = tip(G, d.him); return t && t.src ? { where: 'Your garage, someone at the door', beats: [[t.src, `${pick(OPEN)} ${t.t}`, [['"How sure are you?"', [[t.src, t.rel >= .85 ? 'Sure.' : t.rel >= .7 ? "I'd bet lunch on it." : "I heard it from someone who hears things."]]], ['"Who else knows?"', [[t.src, 'You, me, and whoever told me. So, everyone by Sunday.']]], ['"Leave it with me."', [[t.src, "That's what I hoped you'd say. Or feared. One of those."]]]]]], cross } : cross ? { cross } : null;
  }
  function tip(G, about) { const t = People.T(G), L = [...Object.values(t.crew).filter(Boolean), ...t.young, ...seats(G), ...(G.st.flags.pops_dead ? [] : ['pops'])].filter(id => SRC[id] && !(G.st.mute || {})[id]); if (rnd() > .75 || !L.length) return null; const src = pick(L); return hear(G, src, SRC[src], about); }
  // The pier always has something, and the person you just raced knows most of it.
  function pier(G, who, won) { const w = hear(G, won ? who : '', won ? .78 : PIER, ''); return won && w.on !== who ? [who, `Good run. You want something for it? ${w.t}`] : [seats(G)[0] && People.T(G).seat[G.driver === 'juno' ? 'REI' : 'BRO'], `While you were counting money, somebody by the fence told me this. ${w.t}`]; }
  /* ---------- For the race ---------- */
  function tilts(G) { const m = {}; for (const x of rattled(G)) { const c = Rivals.codeOf(G, x.id) || People.seatOf(G, x.id); if (c) m[c] = Math.min(46, (m[c] || 0) + x.n); } return m; }
  const between = G => { const m = {}, L = Rivals.grid(G); for (const [a, x] of L) for (const [b, y] of L) if (a !== b) { const v = Rivals.feud(G, x, y); if (v) m[a + b] = v; } return m; };
  // What a moment in a race adds to the story.
  function remember(G, L) { for (const m of L) beat(G, m.a, m.b, m.t, m.k || ''); }
  return { RULES, MOVE_, YOU_, office, next, predict, guess, breaks, risk, hurtBy, confront, WHY, W, BOSS, SIDE, BVOICE, USES, REPLIES, why, reason, story, cause, thread, beats, beat, pocket, hear, use, trust, attackNow, respond, ammo, visit, pier, rattled, tilts, between, remember, team, heard };
})();

// Sound: everything is synthesised here. Engine, tyres, wind, rain, crowd, one-shot effects and the radio voice.
const Snd = (() => {
  let ac = null, out, eng = [], engFilt, engGain, buf, muted = false, voice = true, picked = null;
  const beds = {}, want = { tyre: 0, wind: 0, rain: 0, crowd: 0 }, last = { hz: 60, vol: 0 };
  const SS = window.speechSynthesis || null;
  const noise = () => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random()); return s; };
  const chain = (...n) => n.reduce((a, b) => (a.connect(b), b));
  const filt = (type, hz, q = 1) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
  const amp = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const glide = (p, v, k = .05) => p.setTargetAtTime(v, ac.currentTime, k);
  function unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new AudioContext();
      out = amp(muted ? 0 : 1); chain(out, ac.createDynamicsCompressor(), ac.destination);
      buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // Engine: the firing note, a half-speed rumble and a slightly sharp fifth, through one filter.
      engFilt = filt('lowpass', 600, 2.5); engGain = amp(0); chain(engFilt, engGain, out);
      eng = [['sawtooth', 1, .5], ['square', .5, .35], ['sawtooth', 1.505, .3]].map(([type, mult, v]) => { const o = ac.createOscillator(); o.type = type; chain(o, amp(v), engFilt); o.start(); return { o, mult }; });
      for (const [k, type, hz, q] of [['tyre', 'bandpass', 1100, 6], ['wind', 'lowpass', 500, .7], ['rain', 'highpass', 2600, .5], ['crowd', 'bandpass', 1000, .8]]) { beds[k] = amp(0); chain(noise(), filt(type, hz, q), beds[k], out); }
      apply();
    } catch (e) { ac = null; }
  }
  function apply() {
    if (!ac) return;
    for (const e of eng) glide(e.o.frequency, last.hz * e.mult, .03);
    glide(engFilt.frequency, 300 + last.hz * 7); glide(engGain.gain, last.vol * 1.4);
    for (const k in beds) glide(beds[k].gain, want[k], .08);
  }
  function engine(hz, vol) { last.hz = hz; last.vol = vol; apply(); }
  function mix(m = {}) { for (const k in want) want[k] = m[k] || 0; apply(); }
  function tone(hz, len = .12, vol = .08, type = 'square', to, at = 0) {
    if (!ac || muted) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = amp(vol);
    o.type = type; o.frequency.setValueAtTime(hz, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); chain(o, g, out); o.start(t); o.stop(t + len + .02);
  }
  function burst(len, vol, type, hz, to, at = 0) {
    if (!ac || muted) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = filt(type, hz), g = amp(vol);
    s.buffer = buf; s.loop = true; f.frequency.setValueAtTime(hz, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); chain(s, f, g, out); s.start(t, Math.random()); s.stop(t + len + .02);
  }
  const FX = {
    shift: () => { burst(.09, .16, 'lowpass', 1400, 300); tone(130, .1, .12, 'sine', 60); },
    nitro: () => { burst(1.3, .2, 'bandpass', 400, 3200); tone(70, .5, .16, 'sine', 140); },
    crash: () => { burst(.5, .45, 'lowpass', 2600, 200); tone(85, .35, .3, 'sine', 34); },
    whoosh: () => { burst(.55, .2, 'bandpass', 300, 1800); burst(.5, .14, 'bandpass', 1800, 260, .3); },
    heart: () => { tone(58, .16, .3, 'sine', 40); tone(52, .2, .24, 'sine', 34, .22); },
    roar: () => { burst(1.8, .12, 'bandpass', 700, 1200); },
    siren: () => { for (let i = 0; i < 4; i++) { tone(620, .34, .05, 'triangle', 1050, i * .7); tone(1050, .34, .05, 'triangle', 620, i * .7 + .35); } },
    close: () => { burst(.28, .2, 'bandpass', 500, 2400); tone(880, .1, .06, 'triangle', 1320, .05); },
    touch: () => { burst(.16, .25, 'lowpass', 1600, 300); tone(110, .14, .18, 'sine', 50); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, .09, 'triangle', 0, i * .09)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, .34, .09, 'triangle', 0, i * .14))
  };
  // The radio is read by the device's own voice. A line that isn't urgent is dropped if someone is still talking.
  const PITCH = { Pops: 1, Crane: .7, Tasha: 1.15, Leon: .9, Marcus: .8, Rico: .95, Jade: 1.2, Benny: .85, Nia: 1.2, Helena: 1.05, Evelyn: 1.1, Simone: 1.2, Desmond: .75 };
  function say(who, text, urgent) {
    if (!SS || muted || !voice || who === 'You') return;
    try {
      if (SS.speaking || SS.pending) { if (!urgent) return; SS.cancel(); }
      if (!picked) { const en = SS.getVoices().filter(v => /^en/i.test(v.lang)); picked = en.find(v => /en[-_](JM|GB)/i.test(v.lang)) || en[0] || null; }
      const u = new SpeechSynthesisUtterance(text.replace(/<small>.*?<\/small>/g, '').replace(/<[^>]*>/g, '').trim());
      if (picked) { u.voice = picked; u.lang = picked.lang; }
      u.rate = 1.12; u.pitch = PITCH[who] || .85 + ([...who].reduce((a, c) => a + c.charCodeAt(0), 0) % 40) / 100; SS.speak(u);
    } catch (e) { /* no speech on this device */ }
  }
  const hush = () => { try { if (SS) SS.cancel(); } catch (e) { /* nothing to stop */ } };
  function setMuted(m) { muted = m; if (ac) glide(out.gain, m ? 0 : 1, .02); if (m) hush(); }
  function setVoice(on) { voice = on; if (!on) hush(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); if (ac) ac.suspend(); } else if (ac) ac.resume(); });
  return { unlock, engine, mix, tone, fx: n => FX[n](), say, hush, setMuted, setVoice };
})();

'use strict';
// Jingle-pardy audio: everything is synthesized live with Web Audio (no audio files).
// Carols used are public domain; the Final Round "thinking" tune is original.
window.JPAudio = (() => {
  let ctx = null, master, musicBus, sfxBus, verb, noiseBuf;
  const prefs = { music: true, sfx: true };

  // ---------- setup ----------
  function build(c) {
    ctx = c;
    master = ctx.createGain(); master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    verb = ctx.createConvolver(); verb.buffer = impulse(2.4, 2.8);
    const wet = ctx.createGain(); wet.gain.value = 0.3; verb.connect(wet); wet.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = prefs.music ? 0.5 : 0; musicBus.connect(master); musicBus.connect(verb);
    sfxBus = ctx.createGain(); sfxBus.gain.value = prefs.sfx ? 0.9 : 0; sfxBus.connect(master); sfxBus.connect(verb);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  let live = null;
  function ensure() {
    if (rendering) return ctx;
    if (!live) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      build(new A()); live = ctx;
    }
    if (live.state === 'suspended') live.resume();
    return live;
  }
  // test helper: render a song or effect offline into an AudioBuffer
  let rendering = false;
  async function renderOffline(what, secs) {
    const saved = { ctx, master, musicBus, sfxBus, verb, noiseBuf };
    rendering = true;
    build(new OfflineAudioContext(2, Math.ceil(44100 * secs), 44100));
    if (SONGS[what]) scheduleSong(SONGS[what], musicBus, 0.05); else sfx[what](0);
    const buf = await ctx.startRendering();
    rendering = false;
    ({ ctx, master, musicBus, sfxBus, verb, noiseBuf } = saved);
    return buf;
  }
  function impulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  const now = () => ctx.currentTime;

  // ---------- instruments ----------
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(out, t, type, f, peak, a, d, detune = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; if (detune) o.detune.value = detune;
    env(g, t, a, peak, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + 0.05);
  }
  function noise(out, t, peak, d, freq, type = 'bandpass', q = 1.2) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); env(g, t, 0.002, peak, d);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + d + 0.05);
  }
  const INST = {
    box(out, t, f, dur, v) { // music box
      osc(out, t, 'sine', f, 0.2 * v, 0.004, 1.3);
      osc(out, t, 'sine', f * 2, 0.05 * v, 0.003, 0.5);
      osc(out, t, 'sine', f * 4.02, 0.02 * v, 0.002, 0.16);
    },
    bell(out, t, f, dur, v) { // celesta-ish bell
      osc(out, t, 'triangle', f, 0.12 * v, 0.003, 1.7);
      osc(out, t, 'sine', f * 2.76, 0.045 * v, 0.002, 0.7);
      osc(out, t, 'sine', f * 5.4, 0.018 * v, 0.002, 0.25);
    },
    pluck(out, t, f, dur, v) { // bouncy pizzicato
      osc(out, t, 'triangle', f, 0.2 * v, 0.004, Math.min(0.32, dur * 0.9) + 0.05);
      osc(out, t, 'square', f * 2, 0.018 * v, 0.003, 0.07);
    },
    bass(out, t, f, dur, v) {
      const d = Math.max(0.12, dur * 0.8);
      osc(out, t, 'triangle', f, 0.3 * v, 0.008, d);
      osc(out, t, 'sine', f / 2, 0.14 * v, 0.008, d);
    },
    sleigh(out, t, v) { for (let i = 0; i < 4; i++) noise(out, t + i * 0.017 + Math.random() * 0.008, 0.32 * v * (1 - i * 0.18), 0.08, 8500 + Math.random() * 1500, 'bandpass', 2.5); },
    shaker(out, t, v) { noise(out, t, 0.14 * v, 0.05, 7000, 'highpass', 0.7); },
    block(out, t, v) { osc(out, t, 'sine', 1050, 0.16 * v, 0.001, 0.06); osc(out, t, 'sine', 1680, 0.05 * v, 0.001, 0.03); },
  };

  // ---------- notation ----------
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(n) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); if (!m) return 0;
    const midi = 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function parse(seq) {
    return seq.trim().split(/\s+/).map((tok) => {
      const [n, d] = tok.split(':');
      return { notes: n === 'R' ? [] : n.split('+').map(freq), dur: +d };
    });
  }
  const T = (inst, seq, vel = 1, oct = 0) => ({ inst, ev: parse(seq), vel, mult: Math.pow(2, oct) });
  const P = (inst, every, offset, vel = 1) => ({ inst, perc: true, every, offset, vel });

  // ---------- songs ----------
  const JINGLE_MEL =
    'E5:1 E5:1 E5:2  E5:1 E5:1 E5:2  E5:1 G5:1 C5:1.5 D5:.5  E5:4 ' +
    'F5:1 F5:1 F5:1.5 F5:.5  F5:1 E5:1 E5:1 E5:.5 E5:.5  E5:1 D5:1 D5:1 E5:1  D5:2 G5:2 ' +
    'E5:1 E5:1 E5:2  E5:1 E5:1 E5:2  E5:1 G5:1 C5:1.5 D5:.5  E5:4 ' +
    'F5:1 F5:1 F5:1.5 F5:.5  F5:1 E5:1 E5:1 E5:.5 E5:.5  G5:1 G5:1 F5:1 D5:1  C5:4';
  const JINGLE_BASS =
    'C3:2 G2:2 C3:2 G2:2 C3:2 G2:2 C3:2 G2:2  F2:2 C3:2 C3:2 G2:2 D3:2 A2:2 G2:2 D3:2 ' +
    'C3:2 G2:2 C3:2 G2:2 C3:2 G2:2 C3:2 G2:2  F2:2 C3:2 C3:2 G2:2 G2:2 D3:2 C3:2 G2:2';
  const DECK_MEL =
    'G5:1.5 F5:.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1  D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5  C5:1 B4:1 C5:2 ' +
    'G5:1.5 F5:.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1  D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5  C5:1 B4:1 C5:2 ' +
    'D5:1.5 E5:.5 F5:1 D5:1  E5:1.5 F5:.5 G5:1 D5:1  E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1  B5:1 A5:1 G5:2 ' +
    'G5:1.5 F5:.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1  A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5  E5:1 D5:1 C5:2';
  const DECK_BASS =
    'C3:2 G2:2 F2:2 C3:2 C3:2 G2:2 G2:2 C3:2  C3:2 G2:2 F2:2 C3:2 C3:2 G2:2 G2:2 C3:2 ' +
    'G2:2 B2:2 C3:2 G2:2 G2:2 D3:2 D3:2 G2:2  C3:2 G2:2 F2:2 C3:2 F2:2 G2:2 G2:2 C3:2';
  const WISH_MEL =
    'G5:1 G5:.5 A5:.5 G5:.5 F#5:.5  E5:1 E5:1 E5:1  A5:1 A5:.5 B5:.5 A5:.5 G5:.5  F#5:1 D5:1 D5:1 ' +
    'B5:1 B5:.5 C6:.5 B5:.5 A5:.5  G5:1 E5:1 D5:.5 D5:.5  E5:1 A5:1 F#5:1  G5:2 D5:1';
  const WISH_BASS =
    'G2:1 D3:1 D3:1  C3:1 G3:1 G3:1  A2:1 E3:1 E3:1  D3:1 A3:1 A3:1 ' +
    'B2:1 F#3:1 F#3:1  E3:1 C3:1 C3:1  D3:1 A3:1 A3:1  G2:1 D3:1 D3:1';
  // Original tune for the 30-second Final Round countdown
  const THINK_MEL =
    'B4:.5 D5:.5 G5:1 F#5:.5 E5:.5 D5:1  E5:.5 C5:.5 A4:1 B4:2  A4:.5 B4:.5 C5:1 E5:.5 D5:.5 C5:1  B4:.5 A4:.5 G4:1 A4:2 ' +
    'B4:.5 D5:.5 G5:1 A5:.5 G5:.5 F#5:1  E5:.5 F#5:.5 G5:1 E5:2  D5:.5 C5:.5 B4:1 A4:.5 B4:.5 C5:1  B4:1 A4:1 G4:2';
  const THINK_BASS =
    'G2:1 D3:1 G2:1 D3:1  A2:1 E3:1 G2:1 D3:1  C3:1 G2:1 A2:1 E3:1  D3:1 A2:1 D3:1 F#2:1 ' +
    'G2:1 D3:1 G2:1 D3:1  C3:1 G2:1 E2:1 B2:1  D3:1 A2:1 D3:1 A2:1  G2:1 D3:1 G2:2';

  const SILENT_MEL =
    'G5:1.5 A5:.5 G5:1 E5:3  G5:1.5 A5:.5 G5:1 E5:3  D6:2 D6:1 B5:3  C6:2 C6:1 G5:3 ' +
    'A5:2 A5:1 C6:1.5 B5:.5 A5:1  G5:1.5 A5:.5 G5:1 E5:3  A5:2 A5:1 C6:1.5 B5:.5 A5:1  G5:1.5 A5:.5 G5:1 E5:3 ' +
    'D6:2 D6:1 F6:1.5 D6:.5 B5:1  C6:3 E6:3  C6:1 G5:1 E5:1 G5:1.5 F5:.5 D5:1  C5:6';
  const SILENT_BASS =
    'C3:3 C3:3 C3:3 C3:3 G2:3 G2:3 C3:3 C3:3 ' +
    'F2:3 F2:3 C3:3 C3:3 F2:3 F2:3 C3:3 C3:3 ' +
    'G2:3 G2:3 C3:3 C3:3 C3:3 G2:3 C3:6';
  // Original "Snowfall Waltz"
  const WALTZ_MEL =
    'A5:2 G5:1  F5:1 A5:1 C6:1  D6:2 C6:1  A5:3  Bb5:2 A5:1  G5:1 F5:1 G5:1  A5:2 F5:1  C5:3 ' +
    'A5:2 G5:1  F5:1 A5:1 C6:1  D6:1 F6:1 E6:1  D6:2 C6:1  Bb5:1 A5:1 G5:1  C6:1 Bb5:1 A5:1  G5:2 E5:1  F5:3';
  const WALTZ_BASS =
    'F2:3 F2:3 Bb2:3 F2:3 Bb2:3 C3:3 D3:3 C3:3 F2:3 F2:3 Bb2:3 Bb2:3 G2:3 C3:3 C3:3 F2:3';
  const F_ = 'F3+A3+C4', BB = 'F3+Bb3+D4', C7 = 'E3+Bb3+C4', DM = 'F3+A3+D4', GM = 'G3+Bb3+D4';
  const pah = (c) => `R:1 ${c}:1 ${c}:1`;
  const WALTZ_PAH = [F_, F_, BB, F_, BB, C7, DM, C7, F_, F_, BB, BB, GM, C7, C7, F_].map(pah).join(' ');

  const SONGS = {
    jingle: { bpm: 160, beats: 64, tracks: [T('box', JINGLE_MEL, 1), T('bell', JINGLE_MEL, 0.45, 1), T('bass', JINGLE_BASS, 0.9), P('sleigh', 1, 0, 0.55), P('shaker', 1, 0.5, 0.6)] },
    deck: { bpm: 132, beats: 64, tracks: [T('box', DECK_MEL, 1), T('bell', DECK_MEL, 0.35, 1), T('bass', DECK_BASS, 0.9), P('sleigh', 2, 1, 0.55)] },
    deckSoft: { bpm: 96, beats: 64, tracks: [T('box', DECK_MEL, 0.9), T('bass', DECK_BASS, 0.6)] },
    think: { bpm: 128, beats: 64, tracks: [T('pluck', THINK_MEL + ' ' + THINK_MEL, 1), T('box', THINK_MEL + ' ' + THINK_MEL, 0.4, 1), T('bass', THINK_BASS + ' ' + THINK_BASS, 0.85), P('shaker', 0.5, 0, 0.7), P('sleigh', 2, 1, 0.5), P('block', 4, 0, 0.6)] },
    jingleSoft: { bpm: 132, beats: 64, tracks: [T('box', JINGLE_MEL, 0.85), T('bass', JINGLE_BASS, 0.6), P('shaker', 2, 1, 0.35)] },
    silent: { bpm: 96, beats: 72, tracks: [T('box', SILENT_MEL, 0.85), T('bell', SILENT_MEL, 0.2, -1), T('bass', SILENT_BASS, 0.55)] },
    waltz: { bpm: 132, beats: 48, tracks: [T('box', WALTZ_MEL, 0.9), T('box', WALTZ_PAH, 0.35), T('bass', WALTZ_BASS, 0.6)] },
    wishSoft: { bpm: 120, beats: 48, tracks: [T('box', WISH_MEL + ' ' + WISH_MEL, 0.85), T('bass', WISH_BASS + ' ' + WISH_BASS, 0.6)] },
    wish: { bpm: 150, beats: 48, tracks: [T('box', WISH_MEL + ' ' + WISH_MEL, 1), T('bell', WISH_MEL + ' ' + WISH_MEL, 0.5, 1), T('bass', WISH_BASS + ' ' + WISH_BASS, 0.9), P('sleigh', 1, 0, 0.6)] },
  };
  const PLAYLISTS = {
    lobby: { songs: ['jingle', 'deck'], loop: true },
    betting: { songs: ['deckSoft'], loop: true },
    background: { songs: ['jingleSoft', 'waltz', 'silent', 'deckSoft', 'wishSoft'], loop: true },
    think: { songs: ['think'], loop: false },
    celebrate: { songs: ['wish'], loop: true },
  };

  function scheduleSong(song, out, t0) {
    const spb = 60 / song.bpm, end = t0 + song.beats * spb;
    for (const tr of song.tracks) {
      const fn = INST[tr.inst];
      if (tr.perc) { for (let b = tr.offset; b < song.beats; b += tr.every) fn(out, t0 + b * spb, tr.vel); continue; }
      let t = t0;
      for (const ev of tr.ev) {
        if (t >= end - 0.001) break;
        for (const f of ev.notes) fn(out, t, f * tr.mult, ev.dur * spb, tr.vel);
        t += ev.dur * spb;
      }
    }
    return end;
  }

  // ---------- music player ----------
  let cur = null;
  // level: 1 = full; lower values duck the music (e.g. while a clue is read)
  function music(name, level = 1) {
    const want = prefs.music ? name || null : null;
    if ((cur && cur.name) === want) {
      if (cur && cur.level !== level) {
        cur.level = level;
        try { cur.g.gain.cancelScheduledValues(now()); cur.g.gain.setValueAtTime(cur.g.gain.value, now()); cur.g.gain.linearRampToValueAtTime(level, now() + 0.6); } catch {}
      }
      return;
    }
    stopMusic();
    if (!want || !PLAYLISTS[want]) return;
    if (!ensure()) return;
    const list = PLAYLISTS[want];
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now()); g.gain.linearRampToValueAtTime(level, now() + 0.8); g.connect(musicBus);
    const me = { name: want, g, timer: null, i: 0, level };
    cur = me;
    let t = now() + 0.12;
    const step = () => {
      if (cur !== me) return;
      if (!list.loop && me.i >= list.songs.length) return;
      t = scheduleSong(SONGS[list.songs[me.i % list.songs.length]], g, Math.max(t, now() + 0.05));
      me.i++;
      me.timer = setTimeout(step, Math.max(0, (t - now() - 0.6) * 1000));
    };
    step();
  }
  function stopMusic(fade = 0.5) {
    if (!cur) return;
    const { g, timer } = cur; cur = null; clearTimeout(timer);
    try { g.gain.cancelScheduledValues(now()); g.gain.setValueAtTime(g.gain.value, now()); g.gain.linearRampToValueAtTime(0, now() + fade); } catch {}
    setTimeout(() => { try { g.disconnect(); } catch {} }, fade * 1000 + 100);
  }

  // ---------- sound effects ----------
  const PLAYER_PITCH = [1175, 988, 784]; // one bell pitch per player
  function S(fn) { return (...a) => { if (!prefs.sfx || !ensure()) return; fn(now() + 0.01, ...a); }; }
  const bellChord = (t, fs, step, v = 1) => fs.forEach((f, i) => INST.bell(sfxBus, t + i * step, f, 1, v));
  const sfx = {
    pick: S((t) => { // whoosh + sparkle as a clue zooms in
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.35);
      const g = ctx.createGain(); env(g, t, 0.12, 0.25, 0.3);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 0.5);
      bellChord(t + 0.12, [1047, 1319, 1568, 2093], 0.05, 0.9);
    }),
    open: S((t) => { bellChord(t, [1319, 1760], 0.08, 1.1); }),
    buzz: S((t, idx = 0) => {
      INST.sleigh(sfxBus, t, 1.2); INST.sleigh(sfxBus, t + 0.09, 0.9);
      const f = PLAYER_PITCH[idx % PLAYER_PITCH.length];
      INST.bell(sfxBus, t, f, 1, 1.5); INST.bell(sfxBus, t + 0.07, f * 1.5, 1, 1.1);
    }),
    correct: S((t) => {
      bellChord(t, [784, 988, 1175, 1568], 0.08, 1.3);
      [0, 0.12, 0.24].forEach((d) => INST.sleigh(sfxBus, t + d, 1));
    }),
    wrong: S((t) => {
      const play = (f0, f1, st, d) => {
        const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, st); o.frequency.exponentialRampToValueAtTime(f1, st + d);
        lp.type = 'lowpass'; lp.frequency.value = 900; env(g, st, 0.02, 0.22, d);
        o.connect(lp); lp.connect(g); g.connect(sfxBus); o.start(st); o.stop(st + d + 0.1);
      };
      play(311, 294, t, 0.28); play(247, 208, t + 0.3, 0.55);
    }),
    none: S((t) => { bellChord(t, [1047, 880, 698, 587], 0.13, 0.8); }),
    tick: S((t) => { INST.block(sfxBus, t, 2.6); }),
    timeUp: S((t) => { [523, 659, 784, 1047].forEach((f) => INST.bell(sfxBus, t, f, 1, 1.1)); INST.sleigh(sfxBus, t, 1.2); }),
    join: S((t, idx = 0) => { const f = PLAYER_PITCH[idx % PLAYER_PITCH.length]; bellChord(t, [f, f * 1.25, f * 1.5], 0.07, 0.9); INST.sleigh(sfxBus, t, 0.7); }),
    fanfare: S((t) => {
      const notes = [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.6], [1047, 0.72]];
      notes.forEach(([f, d]) => { INST.box(sfxBus, t + d, f, 0.3, 1.2); INST.bell(sfxBus, t + d, f * 2, 0.3, 0.5); });
      [523 / 2, 392 / 2].forEach((f, i) => INST.bass(sfxBus, t + i * 0.36, f, 0.36, 1));
      [0, 0.24, 0.48, 0.72].forEach((d) => INST.sleigh(sfxBus, t + d, 1));
    }),
    finalRound: S((t) => {
      const seq = [[392, 0], [523, 0.18], [659, 0.36], [784, 0.54], [1047, 0.9]];
      seq.forEach(([f, d]) => { INST.bell(sfxBus, t + d, f, 1, 1.3); INST.box(sfxBus, t + d, f, 1, 0.8); });
      INST.bass(sfxBus, t, 131, 0.9, 1.2); INST.bass(sfxBus, t + 0.9, 98, 1.2, 1.2);
      for (let i = 0; i < 6; i++) INST.sleigh(sfxBus, t + 0.9 + i * 0.09, 1 - i * 0.12);
    }),
    dailyDouble: S((t) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5;
      f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(6000, t + 0.6);
      const g = ctx.createGain(); env(g, t, 0.4, 0.35, 0.4);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 1.1);
      const up = [523, 659, 784, 1047, 1319, 1568, 2093];
      up.forEach((fr, i) => INST.bell(sfxBus, t + 0.5 + i * 0.06, fr, 1, 1.1));
      [523, 659, 784, 1047].forEach((fr) => { INST.box(sfxBus, t + 1.0, fr, 1, 1.1); INST.bell(sfxBus, t + 1.0, fr * 2, 1, 0.5); });
      INST.bass(sfxBus, t + 1.0, 131, 1.2, 1.3);
      for (let i = 0; i < 8; i++) INST.sleigh(sfxBus, t + 0.5 + i * 0.08, 1.1 - i * 0.1);
    }),
    cleared: S((t) => { bellChord(t, [784, 988, 1175, 1568, 1976], 0.07, 1); [0, 0.15, 0.3].forEach((d) => INST.sleigh(sfxBus, t + d, 1)); }),
  };

  function setPrefs(p) {
    if (!p) return;
    const m = p.music !== false, s = p.sfx !== false;
    const changedMusic = m !== prefs.music;
    prefs.music = m; prefs.sfx = s;
    if (ctx) { musicBus.gain.setTargetAtTime(m ? 0.5 : 0, now(), 0.05); sfxBus.gain.setTargetAtTime(s ? 0.9 : 0, now(), 0.05); }
    if (changedMusic && !m) stopMusic(0.3);
  }

  return { unlock: () => { ensure(); }, music, stopMusic, sfx, setPrefs, renderOffline, songs: SONGS, current: () => (cur ? { name: cur.name, level: cur.level } : null) };
})();

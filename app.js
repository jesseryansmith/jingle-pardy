'use strict';
(() => {
  const C = window.JP;
  const VALUES = C.values;
  const PLAYERS = C.players;
  const app = document.getElementById('app');

  // ---------- helpers ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(n);
  const pInfo = (id) => PLAYERS.find((p) => p.id === id) || { name: '', color: '#888' };
  const pName = (id) => pInfo(id).name;
  const pColor = (id) => pInfo(id).color;
  const clueOf = (c, r) => C.categories[c].clues[r];
  const keyOf = (c, r) => c + '-' + r;
  const TOTAL_CLUES = C.categories.length * VALUES.length;

  const qs = new URLSearchParams(location.search);
  const VIEW = qs.get('v') || '';
  let ROOM = (qs.get('r') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
  const BASE = location.origin + location.pathname;
  const urlFor = (v, r) => `${BASE}?v=${v}&r=${r}`;

  const store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const CID = (() => { let c = store.get('jp_cid'); if (!c) { c = Math.random().toString(36).slice(2, 10); store.set('jp_cid', c); } return c; })();
  const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };

  // Two-tap buttons. The armed state survives re-renders (keyed by label).
  const armedUntil = {};
  function confirmBtn(label, cls, onGo) {
    const b = h('button', { class: cls }, label);
    const paint = () => {
      const on = (armedUntil[label] || 0) > Date.now();
      b.textContent = on ? 'Tap again to confirm' : label;
      b.classList.toggle('armed', on);
    };
    paint();
    if ((armedUntil[label] || 0) > Date.now()) setTimeout(paint, armedUntil[label] - Date.now() + 20);
    b.addEventListener('click', () => {
      if ((armedUntil[label] || 0) > Date.now()) { armedUntil[label] = 0; onGo(); paint(); return; }
      armedUntil[label] = Date.now() + 3000; paint();
      setTimeout(paint, 3020);
    });
    return b;
  }

  function qrBox(text) {
    const d = h('div', { class: 'qr' });
    try {
      const q = qrcode(0, 'M'); q.addData(text); q.make();
      d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) { d.textContent = text; }
    return d;
  }

  // Keep screens awake
  let wakeLock = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

  // Live countdowns: any element with data-ends (ms timestamp)
  setInterval(() => {
    const now = Date.now();
    document.querySelectorAll('[data-ends]').forEach((el) => {
      const ends = +el.dataset.ends, total = +el.dataset.total || 30000;
      const left = Math.max(0, ends - now);
      if (el.dataset.kind === 'bar') el.style.width = (100 * left / total) + '%';
      else el.textContent = Math.ceil(left / 1000);
    });
  }, 200);

  // ---------- sound (board only; see music.js) ----------
  const SFX = window.JPAudio.sfx;

  // ---------- falling snow / confetti ----------
  function startSnow() {
    const cv = h('canvas', { class: 'snow' }); document.body.prepend(cv);
    const c = cv.getContext('2d'); const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W, H;
    const size = () => { W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; };
    size(); addEventListener('resize', size);
    const flakes = Array.from({ length: 80 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 2 + 0.7) * dpr, s: (Math.random() * 0.5 + 0.25) * dpr, d: Math.random() * 6.3 }));
    (function frame() {
      c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.7)';
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.35 * dpr;
        if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
        c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.3); c.fill();
      }
      requestAnimationFrame(frame);
    })();
  }
  function confetti(ms = 9000) {
    const cv = h('canvas', { class: 'confetti' }); document.body.append(cv);
    const c = cv.getContext('2d'); const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
    const cols = ['#ffd25a', '#e5484d', '#2fb36d', '#ffffff', '#3d9bff'];
    const bits = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: -Math.random() * H, w: (6 + Math.random() * 8) * dpr, hh: (3 + Math.random() * 5) * dpr, s: (1.5 + Math.random() * 2.5) * dpr, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 0.2, col: cols[Math.floor(Math.random() * cols.length)] }));
    const end = Date.now() + ms;
    (function frame() {
      c.clearRect(0, 0, W, H);
      for (const b of bits) {
        b.y += b.s; b.a += b.va; b.x += Math.sin(b.a) * dpr;
        if (b.y > H && Date.now() < end) { b.y = -10; b.x = Math.random() * W; }
        c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = b.col; c.fillRect(-b.w / 2, -b.hh / 2, b.w, b.hh); c.restore();
      }
      if (Date.now() < end + 4000) requestAnimationFrame(frame); else cv.remove();
    })();
  }

  // ---------- realtime link (Supabase broadcast + presence) ----------
  function connect(role, pid, on) {
    const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: false } });
    let ch = null, status = 'CONNECTING';
    const api = {
      pid,
      get status() { return status; },
      send(event, payload) { if (ch && status === 'SUBSCRIBED') ch.send({ type: 'broadcast', event, payload }); },
      retrack() { if (ch && status === 'SUBSCRIBED') ch.track({ role, pid: api.pid || null }); },
      presence() { return ch ? ch.presenceState() : {}; },
    };
    function join() {
      if (ch) { try { sb.removeChannel(ch); } catch {} }
      const mine = sb.channel('jp-' + ROOM, { config: { broadcast: { self: false, ack: false }, presence: { key: CID } } });
      ch = mine;
      mine.on('broadcast', { event: 'state' }, ({ payload }) => on.state && on.state(payload));
      mine.on('broadcast', { event: 'cmd' }, ({ payload }) => on.cmd && on.cmd(payload));
      mine.on('broadcast', { event: 'hello' }, ({ payload }) => on.hello && on.hello(payload));
      mine.on('presence', { event: 'sync' }, () => on.presence && on.presence(mine.presenceState()));
      mine.subscribe(async (s) => {
        if (mine !== ch) return;
        status = s; on.status && on.status(s);
        if (s === 'SUBSCRIBED') {
          try { await mine.track({ role, pid: api.pid || null }); } catch {}
          mine.send({ type: 'broadcast', event: 'hello', payload: { role } });
        }
      });
    }
    join();
    let lastJoin = Date.now();
    setInterval(() => {
      if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status) && Date.now() - lastJoin > 5000) { lastJoin = Date.now(); join(); }
    }, 2000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (status === 'SUBSCRIBED') api.send('hello', { role });
      else { lastJoin = Date.now(); join(); }
    });
    return api;
  }
  function onlineFrom(ps) {
    const on = {};
    for (const list of Object.values(ps || {})) for (const m of list) {
      if (m.role === 'host') on.host = true;
      if (m.role === 'board') on.board = true;
      if (m.role === 'player' && m.pid) on[m.pid] = true;
    }
    return on;
  }

  // ---------- shared: host controls (used on the host phone, and in single-tablet mode) ----------
  function hostPanel(P, send, opt = {}) {
    const local = !!opt.local;
    const f = P.final;
    const main = h('div', { class: 'h-main' });
    const root = h('div', { class: 'host' + (local ? ' local' : '') },
      h('div', { class: 'h-top' },
        h('div', { class: 'h-title' }, '🎅 Host controls'),
        h('div', { class: 'h-room' }, 'Room ', h('b', {}, P.room)),
        opt.close ? h('button', { class: 'btn sm', onclick: opt.close }, 'Close ✕') : null),
      opt.banner || null,
      h('div', { class: 'h-players' }, P.players.map((pl) => h('div', { class: 'h-pl' + (P.control === pl.id ? ' ctrl' : ''), style: `--pc:${pColor(pl.id)}` },
        h('div', { class: 'h-pl-name' }, local ? null : h('span', { class: 'dot ' + ((P.online || {})[pl.id] ? 'on' : 'off') }), pName(pl.id), P.control === pl.id ? ' 🎄' : ''),
        h('div', { class: 'h-pl-score' }, money(pl.score))))),
      main);

    const allUsed = Object.keys(P.used).length >= TOTAL_CLUES;

    if (P.phase === 'lobby') {
      if (!local) {
        main.append(h('p', { class: 'h-note' }, 'Have the kids scan the QR code on the TV. A green dot means their phone is connected.'));
      }
      main.append(h('button', { class: 'btn big go', onclick: () => send({ type: 'start' }) }, '🎲 Start game (random first pick)'));
    }

    if (P.phase === 'board') {
      main.append(h('p', { class: 'h-note' }, h('b', { style: `color:${pColor(P.control)}` }, pName(P.control) || 'Someone'), allUsed ? ' — the board is cleared!' : ' is picking. Tap the clue they call.'));
      main.append(h('div', { class: 'h-grid' }, C.categories.map((cat, c) => h('div', { class: 'h-col' },
        h('div', { class: 'h-cat' }, cat.short || cat.name),
        VALUES.map((v, r) => {
          const used = !!P.used[keyOf(c, r)];
          return h('button', { class: 'h-cell' + (used ? ' used' : ''), disabled: used, onclick: () => send({ type: 'pick', c, r }) }, used ? '' : '$' + v);
        })))));
      if (allUsed) main.append(h('button', { class: 'btn big go', onclick: () => send({ type: 'startFinal' }) }, '⭐ Start the Final Round'));
      else main.append(h('div', { class: 'h-row' }, confirmBtn('Skip to Final Round', 'btn sm', () => send({ type: 'startFinal' }))));
    }

    if (P.phase === 'dd_wager') {
      const w = P.clue.wager, who = P.control;
      main.append(h('div', { class: 'h-buzzed', style: `--pc:${pColor(who)}` }, '🎉 Daily Double!'),
        h('p', { class: 'h-note' }, h('b', {}, pName(who)), w == null ? ` is betting (up to $${P.clue.ddMax})…` : ` bets $${w}.`));
      const inp = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: P.clue.ddMax, placeholder: `0–${P.clue.ddMax}`, value: w != null ? w : '' });
      main.append(h('div', { class: 'h-wager', style: `--pc:${pColor(who)}` }, h('span', {}, local ? 'Their bet' : 'Or enter it'), inp,
        h('button', { class: 'btn sm', onclick: () => send({ type: 'ddWager', amount: +inp.value || 0 }) }, 'Set')));
      if (w != null) main.append(h('button', { class: 'btn big go', onclick: () => send({ type: 'ddShow' }) }, 'Show the clue'));
      main.append(h('div', { class: 'h-row' }, confirmBtn('Cancel (back to board)', 'btn sm', () => send({ type: 'cancelClue' }))));
    }

    if (P.phase === 'clue') {
      const cat = C.categories[P.clue.c], cl = clueOf(P.clue.c, P.clue.r), val = VALUES[P.clue.r], b = P.buzz, dd = !!P.clue.dd;
      main.append(h('div', { class: 'h-cluehead' }, dd ? `${cat.name} · Daily Double · bet $${P.clue.wager}` : `${cat.name} · $${val}`), h('div', { class: 'h-clue' }, cl.q));
      if (!local) main.append(h('div', { class: 'h-answer' }, h('small', {}, 'Answer'), h('div', {}, cl.a), cl.note ? h('div', { class: 'h-anote' }, cl.note) : null));
      else main.append(h('p', { class: 'h-note' }, 'Answers are on your answer key, so they don’t show up on the TV.'));
      if (!b.open && !b.winner) {
        main.append(h('p', { class: 'h-note' }, 'Read the clue out loud, then:'), h('button', { class: 'btn big go', onclick: () => send({ type: 'openBuzz' }) }, '🔔 Open buzzers'));
      } else if (b.winner) {
        main.append(h('div', { class: 'h-buzzed', style: `--pc:${pColor(b.winner)}` }, dd ? `${pName(b.winner)}'s Daily Double` : `${pName(b.winner)} buzzed in!`),
          h('div', { class: 'h-judge' },
            h('button', { class: 'btn big yes', onclick: () => send({ type: 'judge', correct: true }) }, '✓ Right'),
            h('button', { class: 'btn big no', onclick: () => send({ type: 'judge', correct: false }) }, '✗ Wrong')));
      } else {
        main.append(h('div', { class: 'h-wait' }, '🔔 Buzzers are open… waiting',
          b.locked.length ? h('div', { class: 'h-sub' }, 'Already tried: ' + b.locked.map(pName).join(', ')) : null));
      }
      main.append(h('div', { class: 'h-row' },
        dd ? null : h('button', { class: 'btn', onclick: () => send({ type: 'noAnswer' }) }, 'Nobody got it → show answer'),
        confirmBtn('Cancel clue', 'btn sm', () => send({ type: 'cancelClue' }))));
    }

    if (P.phase === 'reveal') {
      const cl = clueOf(P.clue.c, P.clue.r), res = P.result || {};
      main.append(h('div', { class: 'h-answer' }, h('small', {}, 'Answer'), h('div', {}, cl.a)),
        h('p', { class: 'h-note' }, res.pid ? `${pName(res.pid)} ${res.dd && !res.correct ? '−' : '+'}$${res.value}` : 'Nobody got it — no money changes hands.'),
        h('button', { class: 'btn big go', onclick: () => send({ type: 'back' }) }, 'Back to the board'));
    }

    if (P.phase === 'final_cat') {
      const lockedAll = P.players.every((pl) => f.locked[pl.id]);
      main.append(h('div', { class: 'h-cluehead' }, 'Final Round · ' + C.final.category));
      if (local) {
        main.append(h('p', { class: 'h-note' }, 'Collect each bet on paper, then type it in:'));
        for (const pl of P.players) {
          const inp = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: Math.max(0, pl.score), value: f.wagers[pl.id] != null ? f.wagers[pl.id] : '', placeholder: `0–${Math.max(0, pl.score)}` });
          main.append(h('div', { class: 'h-wager', style: `--pc:${pColor(pl.id)}` }, h('span', {}, pName(pl.id)), inp,
            h('button', { class: 'btn sm', onclick: () => send({ type: 'wager', pid: pl.id, amount: +inp.value || 0 }) }, f.locked[pl.id] ? 'Update' : 'Set')));
        }
      } else {
        main.append(h('div', { class: 'h-status' }, P.players.map((pl) => h('div', { style: `--pc:${pColor(pl.id)}` }, pName(pl.id), ': ', f.locked[pl.id] ? '🔒 bet locked' : '…thinking'))));
      }
      if (lockedAll) main.append(h('button', { class: 'btn big go', onclick: () => send({ type: 'showFinalClue' }) }, 'Show the final clue'));
      else main.append(confirmBtn('Show the clue anyway (missing bets = $0)', 'btn', () => send({ type: 'showFinalClue' })));
    }

    if (P.phase === 'final_clue') {
      main.append(h('div', { class: 'h-cluehead' }, 'Final Round · ' + C.final.category), h('div', { class: 'h-clue' }, C.final.q));
      if (!local) main.append(h('div', { class: 'h-answer' }, h('small', {}, 'Answer'), h('div', {}, C.final.a)));
      main.append(h('div', { class: 'h-timer' }, f.timeUp ? 'Time’s up!' : h('span', {}, h('span', { 'data-ends': f.endsAtLocal }), 's left')));
      if (!local) main.append(h('div', { class: 'h-status' }, P.players.map((pl) => h('div', { style: `--pc:${pColor(pl.id)}` }, pName(pl.id), ': ', f.answered[pl.id] ? '✍️ answered' : '…writing'))));
      if (f.timeUp) main.append(h('button', { class: 'btn big go', onclick: () => send({ type: 'revealFinal' }) }, 'Reveal answers one by one'));
      else main.append(confirmBtn('End timer & reveal', 'btn', () => send({ type: 'revealFinal' })));
    }

    if (P.phase === 'final_judge') {
      const pid = f.order[f.idx], done = f.judged[pid] !== undefined;
      main.append(h('p', { class: 'h-note' }, `Player ${f.idx + 1} of ${f.order.length} (lowest score goes first)`),
        h('div', { class: 'h-buzzed', style: `--pc:${pColor(pid)}` }, pName(pid)),
        h('div', { class: 'h-answer' }, h('small', {}, local ? 'They say their answer out loud' : 'Their answer'), h('div', {}, local ? '—' : (f.answers[pid] || '— no answer —'))),
        h('div', { class: 'h-anote' }, 'Correct: ' + C.final.a));
      if (!done) {
        main.append(h('div', { class: 'h-judge' },
          h('button', { class: 'btn big yes', onclick: () => send({ type: 'finalJudge', correct: true }) }, '✓ Right'),
          h('button', { class: 'btn big no', onclick: () => send({ type: 'finalJudge', correct: false }) }, '✗ Wrong')));
      } else {
        const last = f.idx >= f.order.length - 1;
        main.append(h('p', { class: 'h-note' }, `${f.judged[pid] ? 'Right' : 'Wrong'} · bet $${f.wagers[pid] || 0}`),
          h('button', { class: 'btn big go', onclick: () => send({ type: 'finalNext' }) }, last ? '🎁 Show final results' : 'Next player'));
      }
    }

    if (P.phase === 'results') {
      const total = P.players.reduce((s, pl) => s + Math.max(0, pl.score), 0);
      main.append(h('p', { class: 'h-note' }, `Total payout: $${total}`),
        h('div', { class: 'h-status' }, [...P.players].sort((a, b) => b.score - a.score).map((pl) => h('div', { style: `--pc:${pColor(pl.id)}` }, pName(pl.id), ': ', money(Math.max(0, pl.score))))),
        confirmBtn('New game (reset scores)', 'btn', () => send({ type: 'reset' })));
    }

    // tools
    const fix = h('details', { class: 'h-tools' }, h('summary', {}, 'Fix scores / give control'),
      P.players.map((pl) => h('div', { class: 'h-fix', style: `--pc:${pColor(pl.id)}` },
        h('span', {}, pName(pl.id), ' ', money(pl.score)),
        h('button', { class: 'btn xs', onclick: () => send({ type: 'adjust', pid: pl.id, delta: -2 }) }, '−$2'),
        h('button', { class: 'btn xs', onclick: () => send({ type: 'adjust', pid: pl.id, delta: 2 }) }, '+$2'),
        h('button', { class: 'btn xs', onclick: () => send({ type: 'setControl', pid: pl.id }) }, '🎄 Their pick'))),
      h('div', { class: 'h-row' },
        h('a', { class: 'btn sm', href: urlFor('key', P.room), target: '_blank' }, '📋 Answer key'),
        P.phase !== 'lobby' && P.phase !== 'results' ? confirmBtn('Reset whole game', 'btn sm danger', () => send({ type: 'reset' })) : null));
    const au = P.audio || { music: true, sfx: true };
    root.append(h('div', { class: 'h-foot' },
      h('button', { class: 'btn', disabled: !P.histLen, onclick: () => send({ type: 'undo' }) }, '↩︎ Undo last step'),
      h('div', { class: 'h-row' },
        h('button', { class: 'btn sm' + (au.music ? '' : ' off'), onclick: () => send({ type: 'setAudio', music: !au.music }) }, au.music ? '🎵 Music: on' : '🎵 Music: off'),
        h('button', { class: 'btn sm' + (au.sfx ? '' : ' off'), onclick: () => send({ type: 'setAudio', sfx: !au.sfx }) }, au.sfx ? '🔔 Sound effects: on' : '🔔 Sound effects: off')),
      au.music ? h('div', { class: 'h-row' },
        h('button', { class: 'btn sm' + (au.board !== false ? '' : ' off'), onclick: () => send({ type: 'setAudio', board: au.board === false }) }, au.board !== false ? '🎄 Music during board & clues: on' : '🎄 Music during board & clues: off')) : null,
      fix));
    return root;
  }

  // ---------- shared: scoreboard podiums ----------
  function podiums(P, opt = {}) {
    return h('div', { class: 'scores' }, P.players.map((pl) => {
      const on = (P.online || {})[pl.id];
      let tag = '';
      if (opt.tags) tag = opt.tags(pl.id) || '';
      else if (P.control === pl.id && (P.phase === 'board' || P.phase === 'clue' || P.phase === 'reveal')) tag = '🎄 picking';
      return h('div', { class: 'pod' + (P.control === pl.id && !opt.tags ? ' ctrl' : ''), style: `--pc:${pColor(pl.id)}` },
        h('div', { class: 'nm' }, (!P.local && !on) ? h('span', { class: 'dot off', title: 'phone not connected' }) : null, pName(pl.id)),
        h('div', { class: 'sc' + (pl.score < 0 ? ' neg' : '') }, money(pl.score)),
        h('div', { class: 'tag' }, tag));
    }));
  }

  // =====================================================================
  // BOARD (iPad on the TV) — the game's source of truth
  // =====================================================================
  function boardMain() {
    document.body.classList.add('boardview');
    if (!ROOM) {
      ROOM = store.get('jp_room') || newCode();
      history.replaceState(null, '', `?v=board&r=${ROOM}`);
    }
    store.set('jp_room', ROOM);
    const SK = 'jp_state_' + ROOM, HK = 'jp_hist_' + ROOM;
    const initial = (v = 0) => ({
      gid: Math.random().toString(36).slice(2, 8), v, room: ROOM, phase: 'lobby', local: false, audio: { music: true, sfx: true, board: true },
      players: PLAYERS.map((p) => ({ id: p.id, score: 0 })),
      control: null, used: {}, clue: null, buzz: { open: false, winner: null, locked: [] }, result: null, final: null,
    });
    let S = store.get(SK) || initial();
    S.room = ROOM;
    if (!S.audio) S.audio = { music: true, sfx: true };
    if (S.phase !== 'lobby' && S.dd === undefined) S.dd = pickDD();
    let hist = store.get(HK, []);
    let online = {}, conn = 'CONNECTING', sheetOpen = false, qrOpen = false, started = false, lastTick = -1, lastScene = '';

    startSnow();
    const rt = connect('board', null, {
      cmd: (m) => handle(m),
      hello: () => broadcast(),
      presence: (ps) => {
        const was = online; online = onlineFrom(ps);
        if (started && S.phase === 'lobby') PLAYERS.forEach((p, i) => { if (online[p.id] && !was[p.id]) SFX.join(i); });
        broadcast(); render();
      },
      status: (s) => { conn = s; render(); },
    });
    setInterval(broadcast, 3000);

    const score = (pid) => S.players.find((p) => p.id === pid);
    // Daily Double: hidden on a random unused $6/$8/$10 clue
    function pickDD() {
      const opts = [];
      C.categories.forEach((_, c) => VALUES.forEach((v, r) => { if (r >= 2 && !S.used[keyOf(c, r)]) opts.push(keyOf(c, r)); }));
      return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
    }
    const ddMax = (pid) => Math.max(score(pid).score, Math.max(...VALUES));
    function view(full) {
      const P = JSON.parse(JSON.stringify(S));
      P.online = online; P.histLen = hist.length;
      if (!full) delete P.dd;
      if (P.clue && P.clue.dd) P.clue.ddMax = ddMax(S.control);
      if (P.final) {
        const f = P.final;
        f.locked = {}; Object.keys(S.final.wagers).forEach((k) => { f.locked[k] = true; });
        f.answered = {}; Object.entries(S.final.answers).forEach(([k, v]) => { if (v) f.answered[k] = true; });
        f.endsIn = S.final.endsAt ? S.final.endsAt - Date.now() : null;
        f.endsAtLocal = S.final.endsAt;
        if (!full) {
          const shown = new Set();
          if (S.phase === 'final_judge') f.order.forEach((pid, i) => { if (i <= f.idx) shown.add(pid); });
          if (S.phase === 'results') f.order.forEach((pid) => shown.add(pid));
          f.wagers = Object.fromEntries(Object.entries(f.wagers).filter(([k]) => shown.has(k) && f.judged[k] !== undefined));
          f.answers = Object.fromEntries(Object.entries(f.answers).filter(([k]) => shown.has(k)));
          delete f.endsAt; delete f.endsAtLocal;
        }
      }
      return P;
    }
    function broadcast() { rt.send('state', view(false)); }
    function changed() { S.v++; store.set(SK, S); store.set(HK, hist.slice(-60)); broadcast(); render(); }

    function handle(m) {
      if (!m || !m.type) return;
      const isHost = m.from === 'host';
      const snap = JSON.stringify(S);
      const ok = exec(m, isHost);
      if (!ok) return;
      if (isHost && !['undo', 'openBuzz', 'reset', 'setLocal', 'setAudio'].includes(m.type)) hist.push(snap);
      changed();
    }

    function exec(m, isHost) {
      const t = m.type;
      if (!isHost && !['buzz', 'wager', 'answer', 'ddWager'].includes(t)) return false;
      switch (t) {
        case 'start':
          if (S.phase !== 'lobby') return false;
          S.phase = 'board'; S.control = PLAYERS[Math.floor(Math.random() * PLAYERS.length)].id; S.dd = pickDD(); SFX.fanfare(); holdMusicUntil = Date.now() + 2000; return true;
        case 'pick': {
          const k = keyOf(m.c, m.r);
          if (S.phase !== 'board' || S.used[k] || !C.categories[m.c] || VALUES[m.r] == null) return false;
          S.buzz = { open: false, winner: null, locked: [] }; S.result = null;
          if (k === S.dd) { S.phase = 'dd_wager'; S.clue = { c: m.c, r: m.r, dd: true, wager: null }; SFX.dailyDouble(); holdMusicUntil = Date.now() + 2600; return true; }
          S.phase = 'clue'; S.clue = { c: m.c, r: m.r }; SFX.pick(); return true;
        }
        case 'ddWager': {
          if (S.phase !== 'dd_wager') return false;
          if (!isHost && m.pid !== S.control) return false;
          S.clue.wager = Math.max(0, Math.min(ddMax(S.control), Math.floor(+m.amount || 0))); return true;
        }
        case 'ddShow':
          if (S.phase !== 'dd_wager' || S.clue.wager == null) return false;
          S.phase = 'clue'; S.buzz = { open: false, winner: S.control, locked: [] }; SFX.pick(); return true;
        case 'openBuzz':
          if (S.phase !== 'clue' || S.buzz.open || S.buzz.winner) return false;
          S.buzz.open = true; SFX.open(); return true;
        case 'buzz':
          if (S.phase !== 'clue' || !S.buzz.open || S.buzz.winner || S.buzz.locked.includes(m.pid) || !score(m.pid)) return false;
          S.buzz.winner = m.pid; SFX.buzz(PLAYERS.findIndex((p) => p.id === m.pid)); return true;
        case 'judge': {
          if (S.phase !== 'clue' || !S.buzz.winner) return false;
          const w = S.buzz.winner, val = VALUES[S.clue.r];
          if (S.clue.dd) {
            const bet = S.clue.wager || 0;
            score(w).score += m.correct ? bet : -bet; S.used[keyOf(S.clue.c, S.clue.r)] = true;
            S.phase = 'reveal'; S.result = { pid: w, value: bet, dd: true, correct: !!m.correct };
            m.correct ? SFX.correct() : SFX.wrong(); return true;
          }
          if (m.correct) {
            score(w).score += val; S.control = w; S.used[keyOf(S.clue.c, S.clue.r)] = true;
            S.phase = 'reveal'; S.result = { pid: w, value: val }; SFX.correct();
          } else {
            S.buzz.locked.push(w); S.buzz.winner = null; SFX.wrong();
            if (S.buzz.locked.length >= PLAYERS.length) { S.used[keyOf(S.clue.c, S.clue.r)] = true; S.phase = 'reveal'; S.result = { pid: null }; setTimeout(() => SFX.none(), 700); }
          }
          return true;
        }
        case 'noAnswer':
          if (S.phase !== 'clue' || (S.clue && S.clue.dd)) return false;
          S.used[keyOf(S.clue.c, S.clue.r)] = true; S.phase = 'reveal'; S.result = { pid: null }; S.buzz.open = false; SFX.none(); return true;
        case 'cancelClue':
          if (S.phase !== 'clue' && S.phase !== 'dd_wager') return false;
          S.phase = 'board'; S.clue = null; S.buzz = { open: false, winner: null, locked: [] }; return true;
        case 'back':
          if (S.phase !== 'reveal') return false;
          S.phase = 'board'; S.clue = null; S.result = null; if (Object.keys(S.used).length >= TOTAL_CLUES) SFX.cleared(); return true;
        case 'adjust':
          if (!score(m.pid) || !Number.isFinite(m.delta)) return false;
          score(m.pid).score += m.delta; return true;
        case 'setControl':
          if (!score(m.pid)) return false;
          S.control = m.pid; return true;
        case 'undo':
          if (!hist.length) return false;
          { const keepLocal = S.local, keepAudio = S.audio, v = S.v; S = JSON.parse(hist.pop()); S.local = keepLocal; S.audio = keepAudio; S.v = v; }
          return true;
        case 'startFinal':
          if (!['board', 'reveal'].includes(S.phase)) return false;
          S.phase = 'final_cat'; S.clue = null; S.result = null;
          S.final = { wagers: {}, answers: {}, judged: {}, order: [...S.players].sort((a, b) => a.score - b.score).map((p) => p.id), idx: 0, endsAt: 0, timeUp: false };
          SFX.finalRound(); holdMusicUntil = Date.now() + 2300; return true;
        case 'wager': {
          if (S.phase !== 'final_cat' || !score(m.pid)) return false;
          const max = Math.max(0, score(m.pid).score);
          S.final.wagers[m.pid] = Math.max(0, Math.min(max, Math.floor(+m.amount || 0))); return true;
        }
        case 'showFinalClue':
          if (S.phase !== 'final_cat') return false;
          S.players.forEach((p) => { if (S.final.wagers[p.id] == null) S.final.wagers[p.id] = 0; });
          S.phase = 'final_clue'; S.final.endsAt = Date.now() + C.finalSeconds * 1000; S.final.timeUp = false; return true;
        case 'answer':
          if (S.phase !== 'final_clue' || !score(m.pid)) return false;
          if (Date.now() > S.final.endsAt + 3000) return false;
          S.final.answers[m.pid] = String(m.text || '').slice(0, 80); return true;
        case 'revealFinal':
          if (S.phase !== 'final_clue') return false;
          S.phase = 'final_judge'; S.final.idx = 0; S.final.timeUp = true; return true;
        case 'finalJudge': {
          if (S.phase !== 'final_judge') return false;
          const pid = S.final.order[S.final.idx];
          if (S.final.judged[pid] !== undefined) return false;
          const w = S.final.wagers[pid] || 0;
          S.final.judged[pid] = !!m.correct; score(pid).score += m.correct ? w : -w;
          m.correct ? SFX.correct() : SFX.wrong(); return true;
        }
        case 'finalNext': {
          if (S.phase !== 'final_judge') return false;
          if (S.final.judged[S.final.order[S.final.idx]] === undefined) return false;
          if (S.final.idx < S.final.order.length - 1) S.final.idx++;
          else { S.phase = 'results'; setTimeout(() => confetti(), 300); }
          return true;
        }
        case 'reset': { const local = S.local, audio = S.audio; S = initial(S.v + 1); S.local = local; S.audio = audio; hist = []; return true; }
        case 'setLocal': S.local = !!m.on; return true;
        case 'setAudio':
          S.audio = { ...S.audio, ...(m.music != null ? { music: !!m.music } : {}), ...(m.sfx != null ? { sfx: !!m.sfx } : {}), ...(m.board != null ? { board: !!m.board } : {}) }; return true;
      }
      return false;
    }

    // final-round countdown
    setInterval(() => {
      if (S.phase !== 'final_clue' || S.final.timeUp) return;
      const left = S.final.endsAt - Date.now();
      const sec = Math.ceil(left / 1000);
      if (left <= 0) { S.final.timeUp = true; SFX.timeUp(); changed(); return; }
      if (sec !== lastTick) { lastTick = sec; if (sec <= 5) SFX.tick(); }
    }, 100);

    const hostSend = (m) => handle({ ...m, from: 'host' });

    function render() {
      if (!started) return;
      const P = view(true);
      const scr = boardScreen(P);
      // play the zoom-in only when a new clue/screen appears, not on every update
      const scene = P.phase + (P.clue ? keyOf(P.clue.c, P.clue.r) : '');
      if (scene === lastScene) scr.querySelectorAll('.overlay').forEach((o) => o.classList.add('still'));
      lastScene = scene;
      const kids = [scr];
      if (S.local && S.phase !== 'lobby') {
        kids.push(h('button', { class: 'sheet-btn', onclick: () => { sheetOpen = !sheetOpen; render(); } }, sheetOpen ? 'Hide host ✕' : '🎅 Host'));
        if (sheetOpen) kids.push(h('div', { class: 'sheet' }, hostPanel(P, hostSend, { local: true, close: () => { sheetOpen = false; render(); } })));
      }
      if (!S.local && conn !== 'SUBSCRIBED') kids.push(h('div', { class: 'connbar' }, 'Connecting to the phones… (', conn.toLowerCase(), ')'));
      if (!S.local && S.phase !== 'lobby') {
        kids.push(h('button', { class: 'roomfix' + (S.phase === 'board' ? ' atop' : ''), onclick: () => { qrOpen = !qrOpen; render(); } }, 'Room ', h('b', {}, ROOM)));
        if (qrOpen) kids.push(h('div', { class: 'qrpop', onclick: () => { qrOpen = false; render(); } },
          h('div', { class: 'qrpop-in' },
            h('div', { class: 'qrwrap' }, qrBox(urlFor('play', ROOM)), h('div', { class: 'qrcap' }, 'Players')),
            h('div', { class: 'qrwrap' }, qrBox(urlFor('host', ROOM)), h('div', { class: 'qrcap' }, 'Host'))),
          h('div', { class: 'sub' }, 'Room ' + ROOM + ' · tap anywhere to close')));
      }
      app.replaceChildren(...kids);
      fitText();
      syncAudio();
    }

    function boardScreen(P) {
      if (P.phase === 'lobby') return lobby(P);
      if (['board', 'clue', 'reveal', 'dd_wager'].includes(P.phase)) {
        const wrap = h('div', { class: 'bwrap' },
          h('header', { class: 'bhead' },
            h('div', { class: 'logo' }, C.title),
            h('div', { class: 'prompt' }, P.phase === 'board' && P.control ? h('span', {}, h('b', { style: `color:${pColor(P.control)}` }, pName(P.control)), Object.keys(P.used).length >= TOTAL_CLUES ? ', the board is clear! Final Round is next…' : ', pick a category!') : ''),
            h('div', { class: 'roomtag' }, '')),
          grid(P), podiums(P));
        const out = [wrap];
        if (P.phase === 'clue') out.push(clueOverlay(P));
        if (P.phase === 'reveal') out.push(revealOverlay(P));
        if (P.phase === 'dd_wager') out.push(ddOverlay(P));
        return h('div', {}, out);
      }
      if (P.phase === 'final_cat') return finalCat(P);
      if (P.phase === 'final_clue') return finalClue(P);
      if (P.phase === 'final_judge') return finalJudge(P);
      if (P.phase === 'results') return results(P);
      return h('div', {}, '…');
    }

    function lobby(P) {
      const slots = h('div', { class: 'slots' }, P.players.map((pl) => {
        const on = P.local || online[pl.id];
        return h('div', { class: 'slot' + (on ? ' on' : ''), style: `--pc:${pColor(pl.id)}` }, h('span', { class: 'chip' }), pName(pl.id), h('span', { class: 'st' }, P.local ? 'ready' : on ? 'joined ✓' : 'waiting…'));
      }));
      const right = P.local
        ? h('div', { class: 'joininfo' }, h('div', { class: 'code-label' }, 'Single-tablet mode'), h('p', { class: 'lob-note' }, 'Everyone plays on this iPad: tap your colored buzzer pad. The host uses the 🎅 button for controls and keeps the answer key on paper or a phone.'), slots,
          h('button', { class: 'btn big go', onclick: () => hostSend({ type: 'start' }) }, '🎲 Start game'))
        : h('div', { class: 'joininfo' }, h('div', { class: 'code-label' }, 'Room code'), h('div', { class: 'code' }, P.room), slots,
          h('div', { class: 'hostline' + (online.host ? ' on' : '') }, online.host ? '🎅 Host connected — start from your phone' : '🎅 Host: scan the small code →'));
      return h('div', { class: 'lobby' },
        h('div', { class: 'logo big' }, C.title),
        h('div', { class: 'sub' }, 'A Christmas trivia showdown · $150 on the board · double it in the Final Round'),
        h('div', { class: 'join' },
          P.local ? null : h('div', { class: 'qrwrap' }, qrBox(urlFor('play', P.room)), h('div', { class: 'qrcap' }, 'Players: scan to join')),
          right,
          P.local ? null : h('div', { class: 'qrwrap small' }, qrBox(urlFor('host', P.room)), h('div', { class: 'qrcap' }, 'Host only'))),
        h('div', { class: 'lob-foot' },
          h('button', { class: 'btn sm', onclick: () => hostSend({ type: 'setAudio', music: !(P.audio && P.audio.music) }) }, P.audio && P.audio.music ? '🎵 Music on' : '🎵 Music off'),
          h('button', { class: 'btn sm', onclick: () => hostSend({ type: 'setLocal', on: !P.local }) }, P.local ? 'Switch to phone mode' : 'No phones? Use single-tablet mode'),
          confirmBtn('New room code', 'btn sm', () => { store.set('jp_room', newCode()); location.href = `?v=board&r=${store.get('jp_room')}`; })));
    }

    function grid(P) {
      const g = h('div', { class: 'grid' });
      C.categories.forEach((cat) => g.append(h('div', { class: 'cell cat' }, h('span', { class: 'fit' }, cat.name))));
      VALUES.forEach((v, r) => C.categories.forEach((cat, c) => {
        const used = P.used[keyOf(c, r)];
        const active = P.clue && P.clue.c === c && P.clue.r === r;
        g.append(h('button', {
          class: 'cell val' + (used ? ' used' : '') + (active ? ' active' : ''), disabled: used || !P.local || P.phase !== 'board',
          onclick: () => hostSend({ type: 'pick', c, r }),
        }, used ? '' : '$' + v));
      }));
      return g;
    }

    function ddOverlay(P) {
      const cat = C.categories[P.clue.c], w = P.clue.wager, who = P.control;
      return h('div', { class: 'overlay dd' },
        h('div', { class: 'ohead' }, h('span', {}, cat.name), h('span', { class: 'oval' }, '$' + VALUES[P.clue.r])),
        h('div', { class: 'otext' },
          h('div', { class: 'ddtitle' }, 'Daily Double!'),
          h('div', { class: 'ddsub' }, h('b', { style: `color:${pColor(who)}` }, pName(who)),
            w == null ? ` — how much will you bet? (up to $${P.clue.ddMax})` : ` bets $${w}!`)),
        h('div', { class: 'buzzbar' + (w == null ? '' : ' open') }, w == null ? (P.local ? 'Tell the host your bet' : 'Place your bet on your phone') : 'Here comes the clue…'));
    }

    function clueOverlay(P) {
      const cat = C.categories[P.clue.c], cl = clueOf(P.clue.c, P.clue.r), b = P.buzz;
      let bar;
      if (P.clue.dd) bar = h('div', { class: 'buzzbar winner', style: `--pc:${pColor(b.winner)}` }, `${pName(b.winner)} · Daily Double · $${P.clue.wager}`);
      else if (b.winner) bar = h('div', { class: 'buzzbar winner', style: `--pc:${pColor(b.winner)}` }, pName(b.winner) + '!');
      else if (b.open) bar = h('div', { class: 'buzzbar open' }, '🔔 Buzz in!', b.locked.length ? h('span', { class: 'lockedout' }, ' (not ' + b.locked.map(pName).join(' or ') + ')') : null);
      else bar = h('div', { class: 'buzzbar' }, 'Listen up…');
      const ov = h('div', { class: 'overlay clue' },
        h('div', { class: 'ohead' }, h('span', {}, cat.name), h('span', { class: 'oval' }, P.clue.dd ? 'Daily Double' : '$' + VALUES[P.clue.r])),
        h('div', { class: 'otext' }, cl.q), bar);
      if (P.local && !P.clue.dd) {
        ov.append(h('div', { class: 'pads' }, P.players.map((pl) => {
          const out = b.locked.includes(pl.id);
          const pad = h('button', { class: 'pad' + (out ? ' out' : '') + (b.winner === pl.id ? ' won' : ''), style: `--pc:${pColor(pl.id)}` }, pName(pl.id));
          pad.addEventListener('pointerdown', (e) => { e.preventDefault(); handle({ type: 'buzz', pid: pl.id, from: 'player' }); });
          return pad;
        })));
      }
      return ov;
    }

    function revealOverlay(P) {
      const cat = C.categories[P.clue.c], cl = clueOf(P.clue.c, P.clue.r), res = P.result || {};
      return h('div', { class: 'overlay reveal' },
        h('div', { class: 'ohead' }, h('span', {}, cat.name), h('span', { class: 'oval' }, '$' + VALUES[P.clue.r])),
        h('div', { class: 'otext' }, h('div', { class: 'olabel' }, 'The answer'), h('div', { class: 'oanswer' }, cl.a)),
        res.pid ? h('div', { class: 'buzzbar winner', style: `--pc:${pColor(res.pid)}` }, res.dd && !res.correct ? `−$${res.value} for ${pName(res.pid)}` : `+$${res.value} for ${pName(res.pid)}! 🎉`)
          : h('div', { class: 'buzzbar' }, 'Nobody got this one'));
    }

    function finalCat(P) {
      const f = P.final;
      return h('div', { class: 'final' },
        h('div', { class: 'logo big' }, 'Final Round'),
        h('div', { class: 'fcat' }, C.final.category),
        h('div', { class: 'fnote' }, P.local ? 'Write your bet on paper and hand it to the host.' : 'Place your bet on your phone — anywhere from $0 up to everything you’ve got.'),
        podiums(P, { tags: (pid) => (f.locked[pid] ? '🔒 bet locked' : '…thinking') }));
    }

    function finalClue(P) {
      const f = P.final, total = C.finalSeconds * 1000;
      return h('div', { class: 'overlay clue final-clue' },
        h('div', { class: 'ohead' }, h('span', {}, 'Final Round · ' + C.final.category), h('span', { class: 'oval' }, f.timeUp ? 'Time’s up!' : h('span', { 'data-ends': f.endsAtLocal }, C.finalSeconds))),
        h('div', { class: 'otext' }, C.final.q),
        h('div', { class: 'timer' }, h('div', { class: 'tbar', 'data-ends': f.timeUp ? 0 : f.endsAtLocal, 'data-total': total, 'data-kind': 'bar', style: 'width:100%' })),
        P.local ? h('div', { class: 'buzzbar' }, 'Write your answer down!')
          : h('div', { class: 'fstat' }, P.players.map((pl) => h('span', { class: 'fchip' + (f.answered[pl.id] ? ' in' : ''), style: `--pc:${pColor(pl.id)}` }, pName(pl.id), f.answered[pl.id] ? ' ✍️' : ' …'))));
    }

    function finalJudge(P) {
      const f = P.final, pid = f.order[f.idx], done = f.judged[pid] !== undefined;
      const ans = P.local ? null : (f.answers[pid] || '');
      const pl = P.players.find((p) => p.id === pid);
      return h('div', { class: 'final' },
        h('div', { class: 'logo' }, 'Final Round · ' + C.final.category),
        h('div', { class: 'fcard', style: `--pc:${pColor(pid)}` },
          h('div', { class: 'fname' }, pName(pid)),
          P.local ? h('div', { class: 'fans dim' }, 'What did you write?') : h('div', { class: 'fans' + (ans ? '' : ' dim') }, ans || '— no answer —'),
          done ? h('div', { class: 'fverdict ' + (f.judged[pid] ? 'yes' : 'no') },
            f.judged[pid] ? '✓ Right!' : '✗ Not quite', h('span', { class: 'fbet' }, ` · bet $${f.wagers[pid] || 0} · now ${money(pl.score)}`)) : h('div', { class: 'fverdict wait' }, 'Is it right…?')),
        podiums(P, { tags: (id) => (f.judged[id] === undefined ? (id === pid ? '👀' : '') : f.judged[id] ? '✓' : '✗') }));
    }

    function results(P) {
      const sorted = [...P.players].sort((a, b) => b.score - a.score);
      const total = P.players.reduce((s, p) => s + Math.max(0, p.score), 0);
      return h('div', { class: 'final results' },
        h('div', { class: 'logo big' }, 'Merry Christmas!'),
        h('div', { class: 'fnote' }, 'The answer was ', h('b', {}, C.final.a)),
        h('div', { class: 'rcards' }, sorted.map((pl, i) => h('div', { class: 'rcard', style: `--pc:${pColor(pl.id)}` },
          h('div', { class: 'rrank' }, ['🥇', '🥈', '🥉'][i] || ''), h('div', { class: 'rname' }, pName(pl.id)), h('div', { class: 'rmoney' }, money(Math.max(0, pl.score)))))),
        h('div', { class: 'fnote' }, `Total payout: $${total}`));
    }

    // music follows the game: carols in the lobby, soft music while betting,
    // an original 30-second tune under the final clue, and a celebration at the end
    let holdMusicUntil = 0, holdTimer = null;
    function syncAudio() {
      window.JPAudio.setPrefs(S.audio);
      if (Date.now() < holdMusicUntil) {
        window.JPAudio.music(null); clearTimeout(holdTimer);
        holdTimer = setTimeout(syncAudio, holdMusicUntil - Date.now() + 20); return;
      }
      let track = null, level = 1;
      const bg = S.audio.board !== false;
      if (S.phase === 'lobby') track = 'lobby';
      else if (S.phase === 'board' && bg) { track = 'background'; level = 0.8; }
      else if (S.phase === 'clue' && bg) { track = 'background'; level = 0.4; }
      else if (S.phase === 'dd_wager' && bg) { track = 'background'; level = 0.5; }
      else if (S.phase === 'reveal' && bg) { track = 'background'; level = 0.65; }
      else if (S.phase === 'final_cat') track = 'betting';
      else if (S.phase === 'final_clue' && !S.final.timeUp && S.final.endsAt - Date.now() > (C.finalSeconds - 2) * 1000) track = 'think';
      else if (S.phase === 'final_clue' && !S.final.timeUp && currentTrack === 'think') track = 'think';
      else if (S.phase === 'results') track = 'celebrate';
      currentTrack = track;
      window.JPAudio.music(track, level);
    }
    let currentTrack = null;

    // shrink long category names to fit their cells
    function fitText() {
      document.querySelectorAll('.cell.cat .fit').forEach((el) => {
        el.style.fontSize = '';
        let fs = parseFloat(getComputedStyle(el).fontSize), guard = 0;
        const cell = el.parentElement;
        while ((el.scrollHeight > cell.clientHeight - 6 || el.scrollWidth > cell.clientWidth - 6) && fs > 9 && guard++ < 40) { fs -= 1; el.style.fontSize = fs + 'px'; }
      });
    }
    addEventListener('resize', () => fitText());

    // splash: a tap is needed to turn on sound + keep the screen awake
    app.replaceChildren(h('div', { class: 'splash' },
      h('div', { class: 'logo big' }, C.title),
      h('div', { class: 'sub' }, 'Tap anywhere to start the board'),
      h('div', { class: 'hint' }, 'Tip: mirror this iPad to the TV first (Control Center → Screen Mirroring).')));
    const go = () => {
      if (started) return; started = true;
      window.JPAudio.unlock(); keepAwake();
      try { const el = document.documentElement; (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); } catch {}
      render();
      if (S.phase === 'results') confetti();
    };
    app.addEventListener('pointerup', go, { once: true });
  }

  // =====================================================================
  // HOST (Jesse's iPhone)
  // =====================================================================
  function hostMain() {
    document.body.classList.add('phoneview', 'hostview');
    if (!ROOM) return landing('host');
    store.set('jp_last', { v: 'host', r: ROOM });
    let P = null, conn = 'CONNECTING', boardOn = false, lastKey = '', gid = null, lastV = -1;
    keepAwake();
    const rt = connect('host', null, {
      state: (p) => {
        if (gid === p.gid && p.v < lastV) return;
        gid = p.gid; lastV = p.v;
        if (p.final && p.final.endsIn != null) p.final.endsAtLocal = Date.now() + p.final.endsIn;
        P = p; render();
      },
      presence: (ps) => { boardOn = !!onlineFrom(ps).board; render(); },
      status: (s) => { conn = s; render(); },
    });
    const send = (m) => rt.send('cmd', { ...m, from: 'host' });
    function render() {
      const key = [P && P.gid, P && P.v, JSON.stringify(P && P.online), P && P.histLen, conn, boardOn].join('|');
      if (key === lastKey) return; lastKey = key;
      let banner = null;
      if (conn !== 'SUBSCRIBED') banner = h('div', { class: 'warn' }, 'Connecting… (' + conn.toLowerCase() + ')');
      else if (!boardOn) banner = h('div', { class: 'warn' }, 'The board isn’t connected. Open the game on the iPad and tap to start.');
      if (!P) { app.replaceChildren(h('div', { class: 'wait-screen' }, h('div', { class: 'logo' }, C.title), banner || h('p', {}, 'Waiting for the board…'), h('p', { class: 'small' }, 'Room ' + ROOM))); return; }
      app.replaceChildren(hostPanel(P, send, { banner }));
    }
    render();
  }

  // =====================================================================
  // PLAYER (each kid's iPhone)
  // =====================================================================
  function playMain() {
    document.body.classList.add('phoneview', 'playerview');
    if (!ROOM) return landing('play');
    store.set('jp_last', { v: 'play', r: ROOM });
    let pid = store.get('jp_pid_' + ROOM);
    let P = null, conn = 'CONNECTING', lastKey = '', gid = null, lastV = -1;
    let pending = false, earlyUntil = 0, tooEarly = false;
    let myWager = store.get('jp_wager_' + ROOM, 0), editingWager = false;
    let draft = store.get('jp_draft_' + ROOM, ''), editingAnswer = false, ddAmt = 0, ddKey = '';
    keepAwake();
    const rt = connect('player', pid, {
      state: (p) => {
        if (gid === p.gid && p.v < lastV) return;
        if (gid && gid !== p.gid) { myWager = 0; draft = ''; }
        gid = p.gid; lastV = p.v;
        if (p.final && p.final.endsIn != null) p.final.endsAtLocal = Date.now() + p.final.endsIn;
        P = p; render();
      },
      status: (s) => { conn = s; render(); },
    });
    const send = (m) => rt.send('cmd', { ...m, from: 'player', pid });
    // resend until the board's state confirms it (messages can occasionally drop)
    function sendSure(m, confirmed, tries = 5) {
      send(m);
      let n = 0;
      const t = setInterval(() => {
        if (++n > tries || (P && confirmed(P))) { clearInterval(t); return; }
        send(m);
      }, 450);
    }
    const me = () => P.players.find((p) => p.id === pid) || { score: 0 };

    function render(force) {
      const key = [P && P.gid, P && P.v, pid, conn, pending, tooEarly, myWager, editingWager, editingAnswer, ddAmt].join('|');
      if (!force && key === lastKey) return; lastKey = key;
      app.replaceChildren(screen());
      document.body.style.setProperty('--pc', pid ? pColor(pid) : '#ffd25a');
    }

    function chooser() {
      return h('div', { class: 'choose' },
        h('div', { class: 'logo' }, C.title),
        h('p', {}, 'Who are you?'),
        PLAYERS.map((p) => h('button', { class: 'btn big who', style: `--pc:${p.color}`, onclick: () => { pid = p.id; store.set('jp_pid_' + ROOM, pid); rt.pid = pid; rt.retrack(); render(true); } }, p.name)),
        h('p', { class: 'small' }, 'Room ' + ROOM));
    }

    function press() {
      if (!P || P.phase !== 'clue') return;
      const b = P.buzz;
      if (b.winner || b.locked.includes(pid) || pending) return;
      if (!b.open) {
        earlyUntil = Date.now() + 750; tooEarly = true; render();
        setTimeout(() => { tooEarly = false; render(); }, 800);
        return;
      }
      if (Date.now() < earlyUntil) return;
      pending = true; render();
      const clueKey = P.clue && keyOf(P.clue.c, P.clue.r);
      sendSure({ type: 'buzz' }, (p) => p.phase !== 'clue' || !p.clue || keyOf(p.clue.c, p.clue.r) !== clueKey || !!p.buzz.winner || !p.buzz.open, 3);
      setTimeout(() => { pending = false; render(); }, 1500);
    }

    function buzzer(state, label, sub) {
      const b = h('button', { class: 'buzzer ' + state }, h('span', { class: 'bl' }, label), sub ? h('span', { class: 'bs' }, sub) : null);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
      return b;
    }

    function screen() {
      if (!pid) return chooser();
      const head = h('div', { class: 'phead' },
        h('div', { class: 'pname' }, pName(pid)),
        h('div', { class: 'pscore' }, P ? money(me().score) : ''),
        h('button', { class: 'linkish', onclick: () => { pid = null; store.set('jp_pid_' + ROOM, null); rt.pid = null; rt.retrack(); render(true); } }, 'switch'));
      const body = h('div', { class: 'pbody' });
      const out = h('div', { class: 'pwrap' }, head, conn !== 'SUBSCRIBED' ? h('div', { class: 'warn' }, 'Reconnecting…') : null, body);
      if (!P) { body.append(h('p', { class: 'pmsg' }, 'Connecting to the game…'), h('p', { class: 'small' }, 'Make sure the board is open on the iPad.')); return out; }

      const host = C.hostName;
      switch (P.phase) {
        case 'lobby':
          body.append(h('div', { class: 'pmsg big' }, 'You’re in! 🎄'), h('p', { class: 'pmsg' }, `Waiting for ${host} to start the game.`), buzzer('dim', 'Practice', 'buzzers aren’t live yet'));
          break;
        case 'board':
          body.append(P.control === pid
            ? h('div', { class: 'pmsg big' }, 'Your pick! 🎄', h('div', { class: 'pmsg' }, 'Call out a category and amount.'))
            : h('div', { class: 'pmsg' }, `${pName(P.control)} is picking…`),
          buzzer('dim', 'Get ready'));
          break;
        case 'dd_wager':
          body.append(P.control === pid ? ddWagerUI() : h('div', { class: 'pmsg big' }, `🎉 ${pName(P.control)} found the Daily Double!`, h('div', { class: 'pmsg' }, 'Only they can answer this one.')));
          break;
        case 'clue': {
          const cat = C.categories[P.clue.c], b = P.buzz;
          body.append(h('div', { class: 'pcat' }, P.clue.dd ? `${cat.name} · Daily Double · $${P.clue.wager}` : `${cat.name} · $${VALUES[P.clue.r]}`));
          if (P.clue.dd) body.append(b.winner === pid ? buzzer('won', 'Your Daily Double!', 'Say your answer out loud') : buzzer('dim', pName(b.winner), 'is answering the Daily Double'));
          else if (b.winner === pid) body.append(buzzer('won', 'You’re up!', 'Say your answer out loud'));
          else if (b.winner) body.append(buzzer('dim', pName(b.winner), 'buzzed in first'));
          else if (b.locked.includes(pid)) body.append(buzzer('dim', 'Locked out', 'you already tried this one'));
          else if (tooEarly) body.append(buzzer('early', 'Too early!', 'wait for the buzzers to open'));
          else if (pending) body.append(buzzer('live', 'Buzzed!'));
          else if (b.open) body.append(buzzer('live', 'BUZZ!'));
          else body.append(buzzer('wait', 'Wait…', `${host} is reading`));
          break;
        }
        case 'reveal': {
          const res = P.result || {};
          body.append(h('div', { class: 'pmsg big' }, res.dd ? (res.pid === pid ? (res.correct ? `+$${res.value}! 🎉` : `−$${res.value}`) : `${pName(res.pid)} ${res.correct ? 'won' : 'lost'} $${res.value}`) : res.pid === pid ? `+$${res.value}! 🎉` : res.pid ? `${pName(res.pid)} got it` : 'Nobody got that one'),
            h('p', { class: 'pmsg' }, 'Answer: ', clueOf(P.clue.c, P.clue.r).a));
          break;
        }
        case 'final_cat':
          body.append(wagerUI());
          break;
        case 'final_clue':
          body.append(answerUI());
          break;
        case 'final_judge':
          body.append(h('div', { class: 'pmsg big' }, 'Watch the TV! 📺'), h('p', { class: 'pmsg' }, 'Answers are being revealed…'));
          break;
        case 'results': {
          const sc = Math.max(0, me().score);
          body.append(h('div', { class: 'pmsg big' }, `Merry Christmas, ${pName(pid)}! 🎁`), h('div', { class: 'pwin' }, money(sc)), h('p', { class: 'pmsg' }, sc > 0 ? 'is all yours!' : 'Better luck next year!'));
          break;
        }
      }
      return out;
    }

    function ddWagerUI() {
      const max = P.clue.ddMax, w = P.clue.wager, cat = C.categories[P.clue.c];
      const k = keyOf(P.clue.c, P.clue.r);
      if (ddKey !== k) { ddKey = k; ddAmt = 0; }
      const box = h('div', { class: 'wager' }, h('div', { class: 'pmsg big' }, '🎉 Daily Double!'), h('div', { class: 'pcat' }, cat.name));
      if (w != null) { box.append(h('div', { class: 'pmsg' }, 'Bet locked:'), h('div', { class: 'pwin' }, money(w)), h('p', { class: 'pmsg' }, 'Watch the TV — the clue is coming!')); return box; }
      const set = (v) => { ddAmt = Math.max(0, Math.min(max, v)); render(); };
      box.append(h('p', { class: 'pmsg' }, `Only you answer this one. Bet $0 up to $${max}.`),
        h('div', { class: 'wrow' },
          h('button', { class: 'btn step', onclick: () => set(ddAmt - 1) }, '−'),
          h('div', { class: 'wamt' }, money(ddAmt)),
          h('button', { class: 'btn step', onclick: () => set(ddAmt + 1) }, '+')),
        h('div', { class: 'wquick' },
          h('button', { class: 'btn sm', onclick: () => set(0) }, '$0'),
          h('button', { class: 'btn sm', onclick: () => set(Math.floor(max / 2)) }, 'Half'),
          h('button', { class: 'btn sm', onclick: () => set(max) }, 'All in!')),
        h('button', { class: 'btn big go', onclick: () => sendSure({ type: 'ddWager', amount: ddAmt }, (p) => p.phase !== 'dd_wager' || p.clue.wager != null) }, '🔒 Lock in my bet'),
        h('p', { class: 'pmsg small' }, 'Right answer: you win your bet. Wrong: you lose it.'));
      return box;
    }

    function wagerUI() {
      const f = P.final, max = Math.max(0, me().score), locked = f.locked[pid];
      const box = h('div', { class: 'wager' }, h('div', { class: 'pcat' }, 'Final Round · ' + C.final.category));
      if (max === 0) {
        box.append(h('p', { class: 'pmsg' }, 'You have $0, so there’s nothing to bet this time. You can still answer for bragging rights!'));
        if (!locked) box.append(h('button', { class: 'btn big go', onclick: () => { myWager = 0; sendSure({ type: 'wager', amount: 0 }, (p) => p.phase !== 'final_cat' || !!p.final.locked[pid]); } }, 'OK'));
        else box.append(h('div', { class: 'pmsg big' }, '🔒 Ready'));
        return box;
      }
      if (locked && !editingWager) {
        box.append(h('div', { class: 'pmsg big' }, '🔒 Bet locked'), h('div', { class: 'pwin' }, money(myWager)),
          h('p', { class: 'pmsg small' }, 'Only you can see this.'),
          h('button', { class: 'btn', onclick: () => { editingWager = true; render(); } }, 'Change my bet'));
        return box;
      }
      myWager = Math.max(0, Math.min(max, myWager));
      const set = (v) => { myWager = Math.max(0, Math.min(max, v)); store.set('jp_wager_' + ROOM, myWager); render(); };
      box.append(h('p', { class: 'pmsg' }, `You have ${money(max)}. How much will you bet?`),
        h('div', { class: 'wrow' },
          h('button', { class: 'btn step', onclick: () => set(myWager - 1) }, '−'),
          h('div', { class: 'wamt' }, money(myWager)),
          h('button', { class: 'btn step', onclick: () => set(myWager + 1) }, '+')),
        h('div', { class: 'wquick' },
          h('button', { class: 'btn sm', onclick: () => set(0) }, '$0'),
          h('button', { class: 'btn sm', onclick: () => set(Math.floor(max / 2)) }, 'Half'),
          h('button', { class: 'btn sm', onclick: () => set(max) }, 'All in!')),
        h('button', { class: 'btn big go', onclick: () => { store.set('jp_wager_' + ROOM, myWager); editingWager = false; sendSure({ type: 'wager', amount: myWager }, (p) => p.phase !== 'final_cat' || !!p.final.locked[pid]); render(true); } }, '🔒 Lock in my bet'),
        h('p', { class: 'pmsg small' }, 'Right answer: you win your bet. Wrong: you lose it.'));
      return box;
    }

    function answerUI() {
      const f = P.final, answered = f.answered[pid];
      const box = h('div', { class: 'wager' }, h('div', { class: 'pcat' }, 'Final Round · ' + C.final.category),
        h('div', { class: 'ptimer' }, f.timeUp ? 'Time’s up!' : h('span', {}, h('span', { 'data-ends': f.endsAtLocal }), ' seconds')));
      if (answered && !editingAnswer) {
        box.append(h('div', { class: 'pmsg big' }, '✍️ Answer sent'), h('div', { class: 'psent' }, '“' + draft + '”'));
        if (!f.timeUp) box.append(h('button', { class: 'btn', onclick: () => { editingAnswer = true; render(); } }, 'Change my answer'));
        return box;
      }
      if (f.timeUp) { box.append(h('div', { class: 'pmsg big' }, answered ? '✍️ Answer sent' : 'No answer sent')); return box; }
      const inp = h('input', { class: 'ans', type: 'text', maxlength: 80, placeholder: 'Type your answer', value: draft, autocomplete: 'off', autocapitalize: 'sentences' });
      inp.addEventListener('input', () => { draft = inp.value; store.set('jp_draft_' + ROOM, draft); });
      const submit = () => { draft = inp.value.trim(); if (!draft) return; store.set('jp_draft_' + ROOM, draft); editingAnswer = false; sendSure({ type: 'answer', text: draft }, (p) => p.phase !== 'final_clue' || !!p.final.answered[pid]); inp.blur(); render(true); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      box.append(h('p', { class: 'pmsg' }, 'Read the clue on the TV.'), inp, h('button', { class: 'btn big go', onclick: submit }, 'Send answer'));
      return box;
    }

    render(true);
  }

  // =====================================================================
  // ANSWER KEY + LANDING
  // =====================================================================
  function keyMain() {
    document.body.classList.add('keyview');
    app.replaceChildren(h('div', { class: 'key' },
      h('h1', {}, C.title + ' — Answer key'),
      C.categories.map((cat) => h('section', {}, h('h2', {}, cat.name),
        cat.clues.map((cl, r) => h('div', { class: 'krow' }, h('b', {}, '$' + VALUES[r]), h('div', {}, h('div', {}, cl.q), h('div', { class: 'ka' }, '→ ', cl.a, cl.note ? h('i', {}, '  (' + cl.note + ')') : null)))))),
      h('section', {}, h('h2', {}, 'Final Round: ' + C.final.category), h('div', { class: 'krow' }, h('b', {}, '★'), h('div', {}, h('div', {}, C.final.q), h('div', { class: 'ka' }, '→ ', C.final.a))))));
  }

  function landing(want) {
    document.body.classList.add('phoneview');
    const code = h('input', { class: 'ans code-in', maxlength: 6, placeholder: 'ABCD', autocapitalize: 'characters', autocomplete: 'off' });
    const go = (v) => { const r = code.value.toUpperCase().replace(/[^A-Z]/g, ''); if (r.length >= 4) location.href = urlFor(v, r); else code.focus(); };
    app.replaceChildren(h('div', { class: 'landing' },
      h('div', { class: 'logo big' }, C.title),
      h('p', {}, 'Christmas trivia for ' + PLAYERS.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' & $1')),
      (() => { const last = store.get('jp_last'); return last && last.r ? h('a', { class: 'btn big go', href: urlFor(last.v, last.r) }, `↩︎ Rejoin room ${last.r} as ${last.v === 'host' ? 'the host' : 'a player'}`) : null; })(),
      want ? null : h('a', { class: 'btn big' + (store.get('jp_last') ? '' : ' go'), href: '?v=board' }, '📺 This is the game board (iPad)'),
      h('div', { class: 'joinbox' },
        h('p', {}, want === 'host' ? 'Enter the room code shown on the TV:' : 'Joining from a phone? Enter the room code on the TV:'),
        code,
        want !== 'host' ? h('button', { class: 'btn big', onclick: () => go('play') }, '🎮 Join as a player') : null,
        want !== 'play' ? h('button', { class: 'btn big', onclick: () => go('host') }, '🎅 Join as the host') : null)));
  }

  // ---------- route ----------
  if (VIEW === 'board') boardMain();
  else if (VIEW === 'host') hostMain();
  else if (VIEW === 'play') playMain();
  else if (VIEW === 'key') keyMain();
  else landing();
})();

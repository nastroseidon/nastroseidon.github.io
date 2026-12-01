// Browser layer for the slot pages. Reads window.SLOT_CONFIG and uses window.Slots.
(function () {
  'use strict';
  const cfg = window.SLOT_CONFIG;
  const Logic = window.Slots;

  // Synthesised sound (WebAudio, no audio files). Muting is remembered per device.
  const Snd = (() => {
    let ac = null, master = null, muted = false, loopNode = null;
    try { muted = localStorage.getItem('cards-mute') === '1'; } catch (e) { /* ignore */ }
    function ctx() {
      if (!ac) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ac = new C(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
      }
      if (ac.state === 'suspended') ac.resume();
      return ac;
    }
    function tone(f, t0, dur, type, vol, f2) {
      const a = ctx(); if (!a) return;
      const o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, a.currentTime + t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, a.currentTime + t0 + dur);
      g.gain.setValueAtTime(0.0001, a.currentTime + t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, a.currentTime + t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + dur);
      o.connect(g); g.connect(master); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + 0.05);
    }
    function noise(t0, dur, vol, hp) {
      const a = ctx(); if (!a) return;
      const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = b; f.type = 'highpass'; f.frequency.value = hp || 800; g.gain.value = vol || 0.15;
      src.connect(f); f.connect(g); g.connect(master); src.start(a.currentTime + t0);
    }
    const N = { c5: 523, e5: 659, g5: 784, c6: 1047, e6: 1319, g6: 1568 };
    return {
      get muted() { return muted; },
      setMuted(m) {
        muted = m;
        try { localStorage.setItem('cards-mute', m ? '1' : '0'); } catch (e) { /* ignore */ }
        if (master) master.gain.value = m ? 0 : 0.5;
        if (m) this.spinStop();
      },
      unlock() { ctx(); },
      click() { tone(900, 0, 0.05, 'square', 0.06); },
      spinStart() {
        const a = ctx(); if (!a || muted) return;
        this.spinStop();
        const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain();
        o.type = 'sawtooth'; o.frequency.value = 90; l.frequency.value = 14; lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency);
        g.gain.value = 0.05; o.connect(g); g.connect(master); o.start(); l.start();
        loopNode = { o, l, g };
      },
      spinStop() {
        if (!loopNode) return;
        try { loopNode.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); loopNode.o.stop(ac.currentTime + 0.3); loopNode.l.stop(ac.currentTime + 0.3); } catch (e) { /* ignore */ }
        loopNode = null;
      },
      stop(r) { tone(180 + r * 25, 0, 0.12, 'triangle', 0.25, 90); noise(0, 0.06, 0.08, 1500); },
      tease() { tone(300, 0, 0.7, 'sine', 0.1, 900); },
      win(level) {
        const seq = level >= 2 ? [N.c5, N.e5, N.g5, N.c6, N.e6] : level === 1 ? [N.c5, N.e5, N.g5] : [N.g5, N.c6];
        seq.forEach((f, i) => tone(f, i * 0.09, 0.28, 'triangle', 0.18));
      },
      coins() { for (let i = 0; i < 14; i++) tone(1800 + (i % 3) * 300, i * 0.07, 0.08, 'square', 0.05); },
      bonus() {
        [N.c5, N.e5, N.g5, N.c6, N.g5, N.c6, N.e6, N.g6].forEach((f, i) => tone(f, i * 0.11, 0.4, 'triangle', 0.2));
        tone(131, 0, 1.1, 'sine', 0.2);
      },
      wheelTicks(ms) {
        let t = 0, gap = 0.05;
        while (t < ms / 1000) { tone(1400, t, 0.03, 'square', 0.07); gap *= 1.045; t += gap; }
      },
      jackpot() {
        [N.c5, N.e5, N.g5, N.c6, N.e6, N.g6, N.e6, N.g6, N.c6 * 2].forEach((f, i) => tone(f, i * 0.12, 0.5, 'triangle', 0.22));
        this.coins();
      }
    };
  })();
  const ART = cfg.art || {};
  const KEY = 'cards-slot-' + cfg.id;
  // Penny machines: a denomination in cents, times the number of coins played.
  // Total bet = bet units x coin value x bet level (the 243 ways are always all in play).
  // Total bet = ways in play x coin value. Five bet levels: 3, 9, 27, 81 and 243 ways; level 5 is the max bet.
  const COINS = [1, 2, 5, 10, 20];            // coin value in cents
  const LEVELS = [3, 9, 27, 81, 243];         // ways in play
  const MAX_BET = LEVELS[LEVELS.length - 1] * COINS[COINS.length - 1];
  // Payout scale per level so every level returns the same share of the bet (calibrated by simulation).
  const PAY_CAL = {"bison-relay":[50.05,14.67,4.56,1.7,1],"coin-vault":[75.73,24.68,7.3,2.26,1],"ember-lanes":[43.51,12.02,3.6,1.66,1],"gust-garden":[36.5,10.54,3.27,1.59,1],"haunt-relay":[50.49,14.5,4.46,1.66,1],"jade-relay":[37.15,10.73,3.36,1.62,1],"lantern-charms":[38.28,11.45,3.57,1.62,1],"savanna-respin":[46.23,13.81,4.33,1.69,1]};
  function payMult() { return ((PAY_CAL[cfg.id] || [])[lvlIdx]) || 1; }
  const SVGNS = 'http://www.w3.org/2000/svg';
  const BIG_WIN_X = 10;  // a win of this many bets or more shows the celebration overlay
  const $ = (sel) => document.querySelector(sel);

  let state = load();
  let coinIdx = 0, lvlIdx = LEVELS.length - 1;
  function betCents() { return LEVELS[lvlIdx] * COINS[coinIdx]; }
  let spinning = false;
  let ovTimer = null;
  let announceTimer = null;
  let freeTotal = 0;     // winnings collected during the current free-spin round
  let shownLines = null; // winning lines currently drawn, redrawn on resize

  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      if (v && typeof v === 'object') return Object.assign(Logic.initState(), v);
    } catch (e) { /* fall through */ }
    return Logic.initState();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ } }
  function money(c) { return '$' + (c / 100).toFixed(2); }
  function cents() { return window.CardsBank.getCents(); }
  function setCents(c) {
    window.CardsBank.setCents(Math.max(0, Math.floor(c)));
    $('#bank').textContent = money(window.CardsBank.getCents());
  }
  function nameOf(id) {
    const s = cfg.symbols.find((x) => x.id === id);
    return s ? s.name : id;
  }
  // onFail runs once if the image cannot load, so a missing file never shows as a broken icon or an empty cell.
  function artImg(src, cls, onFail) {
    const i = document.createElement('img');
    i.decoding = 'sync';
    i.alt = '';
    i.draggable = false;
    i.className = cls;
    if (onFail) i.addEventListener('error', () => onFail(i), { once: true });
    i.src = src;
    return i;
  }
  // Symbol art is loaded once up front and kept, so reels repaint from memory instead of refetching.
  const preloaded = [];
  function preloadArt() {
    cfg.symbols.forEach((s) => { if (s.art) { const p = new Image(); p.src = s.art; preloaded.push(p); } });
    [ART.locked, ART.intro, ART.outro, ART.win].forEach((u) => { if (u) { const p = new Image(); p.src = u; preloaded.push(p); } });
  }
  function bgUrl(src) { return `url("${src}")`; }

  // Shows one artwork frame over the reels. A newer frame replaces it and cancels the old timer.
  function showOverlay(src, ms, cls) {
    const ov = $('#overlay');
    clearTimeout(ovTimer);
    ov.innerHTML = '';
    ov.appendChild(artImg(src, cls || 'ov', (img) => img.remove()));
    ov.hidden = false;
    ovTimer = setTimeout(() => { ov.hidden = true; ov.innerHTML = ''; }, ms);
  }

  function applyArt() {
    const board = $('.slots');
    if (ART.bgPortrait) board.style.setProperty('--bg-p', bgUrl(ART.bgPortrait));
    if (ART.bgLandscape) board.style.setProperty('--bg-l', bgUrl(ART.bgLandscape));
    if (ART.bgPortrait || ART.bgLandscape) board.classList.add('art');
    if (ART.logo) {
      const m = $('.marquee');
      m.innerHTML = '';
      m.appendChild(artImg(ART.logo, 'logo', () => {
        m.textContent = cfg.title;
        m.removeAttribute('role');
        m.removeAttribute('aria-label');
      }));
      m.setAttribute('role', 'img');
      m.setAttribute('aria-label', cfg.title);
    }
    if (ART.banner) {
      const f = $('#feature');
      f.style.backgroundImage = bgUrl(ART.banner);
      f.classList.add('banner');
    }
    if (ART.vaultMeter || ART.charmMeter) {
      const meter = $('#meter');
      meter.style.backgroundImage = bgUrl(ART.vaultMeter || ART.charmMeter);
      meter.hidden = false;
    }
    if (ART.counter) $('#counter').style.backgroundImage = bgUrl(ART.counter);
    if (ART.multBadge) $('#badge').style.backgroundImage = bgUrl(ART.multBadge);
  }

  // Fills one reel cell from a grid cell (or empties it).
  function fillCell(d, cell, lockHolds) {
    const sym = cell ? cfg.symbols.find((x) => x.id === cell.id) : null;
    const blank = !!sym && !sym.art && sym.name === 'Blank';
    d.className = 'sym' + (sym && !blank ? '' : ' empty');
    d.innerHTML = '';
    d.removeAttribute('title');
    d.removeAttribute('aria-label');
    if (!sym || blank) return;
    d.title = sym.name;
    d.setAttribute('aria-label', sym.name);
    if (sym.art) {
      d.appendChild(artImg(sym.art, 'art', (img) => {
        img.insertAdjacentHTML('afterend', window.SlotIcons.svg(sym.shape || 'orb', sym.color));
        img.remove();
      }));
    } else {
      d.innerHTML = window.SlotIcons.svg(sym.shape || 'orb', sym.color);
    }
    if (cell.v !== undefined) {
      const v = document.createElement('span');
      v.className = 'val';
      v.textContent = '$' + cell.v;
      d.appendChild(v);
    }
    // Locked hold coins get their frame once the respins have settled.
    if (lockHolds && ART.locked && cell.id === cfg.feature.symbol) {
      d.appendChild(artImg(ART.locked, 'lock'));
    }
  }

  function paint(grid, lockHolds) {
    const el = $('#reels');
    el.innerHTML = '';
    for (let row = 0; row < cfg.rows; row++) {
      for (let r = 0; r < cfg.reels; r++) {
        const d = document.createElement('div');
        fillCell(d, grid ? grid[r][row] : null, lockHolds);
        el.appendChild(d);
      }
    }
  }

  // Repaints a single reel (one column) in place. mode: 'spin' (blurred, moving) or 'land' (bounce).
  function paintReel(r, col, mode, lockHolds) {
    const cells = document.querySelectorAll('#reels .sym');
    for (let row = 0; row < cfg.rows; row++) {
      const d = cells[row * cfg.reels + r];
      fillCell(d, col ? col[row] : null, lockHolds);
      if (mode) d.classList.add(mode === 'spin' ? 'rspin' : 'land');
    }
  }

  // ---- Winning connections: every winning symbol is linked to the winning symbols on the next reel. ----
  function clearWins() {
    shownLines = null;
    const svg = $('#winlines');
    if (svg) svg.innerHTML = '';
    document.querySelectorAll('#reels .sym.win').forEach((c) => c.classList.remove('win'));
  }

  // Short stubs only: along each centre-to-centre link, a segment starts where the link leaves
  // (or enters) a cell and runs 20% of the way from that edge towards the cell centre, so the
  // symbols stay clear.
  const STUB = 0.2;
  function drawWins(lines) {
    clearWins();
    if (!lines || !lines.length) return;
    shownLines = lines;
    const svg = $('#winlines');
    const cells = document.querySelectorAll('#reels .sym');
    const box = svg.getBoundingClientRect();  // the svg's own box, so coordinates always line up
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const info = (reel, row) => {
      const r = cells[row * cfg.reels + reel].getBoundingClientRect();
      return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, hw: r.width / 2, hh: r.height / 2 };
    };
    const add = (x1, y1, x2, y2, cls) => {
      const seg = document.createElementNS(SVGNS, 'line');
      seg.setAttribute('x1', x1); seg.setAttribute('y1', y1);
      seg.setAttribute('x2', x2); seg.setAttribute('y2', y2);
      seg.setAttribute('class', cls);
      svg.appendChild(seg);
    };
    lines.forEach((ln, li) => {
      const cls = 'wl wl' + (li % 4);
      for (let r = 0; r < ln.cols.length; r++) {
        ln.cols[r].forEach((row) => {
          cells[row * cfg.reels + r].classList.add('win');
          if (r + 1 >= ln.cols.length) return;
          ln.cols[r + 1].forEach((row2) => {
            const A = info(r, row), B = info(r + 1, row2);
            const dx = B.x - A.x, dy = B.y - A.y;
            // fraction of the link from a cell centre to its boundary
            const t = Math.min(A.hw / Math.abs(dx || 1e-6), A.hh / Math.abs(dy || 1e-6));
            const ax = A.x + dx * t, ay = A.y + dy * t;      // where the link leaves A
            const bx = B.x - dx * t, by = B.y - dy * t;      // where it enters B
            add(ax, ay, ax + (A.x - ax) * STUB, ay + (A.y - ay) * STUB, cls);
            add(bx, by, bx + (B.x - bx) * STUB, by + (B.y - by) * STUB, cls);
          });
        });
      }
    });
  }
  window.addEventListener('resize', () => { if (shownLines) drawWins(shownLines); });

  // ---- Jackpots ----
  function buildJackpots() {
    const strip = document.createElement('div');
    strip.className = 'jackpots';
    strip.id = 'jackpots';
    Logic.JACKPOTS.slice().reverse().forEach((j) => {
      const d = document.createElement('div');
      d.className = 'jp jp-' + j.id;
      d.dataset.jp = j.id;
      d.innerHTML = `<span class="jp-name">${j.name}</span><span class="jp-amt"></span>`;
      strip.appendChild(d);
    });
    const anchor = $('.marquee');
    anchor.insertAdjacentElement('afterend', strip);
  }

  function renderJackpots(hitId) {
    document.querySelectorAll('#jackpots .jp').forEach((d) => {
      d.querySelector('.jp-amt').textContent = money(Math.round((state.jp || {})[d.dataset.jp] || 0));
      d.classList.toggle('hit', d.dataset.jp === hitId);
    });
  }

  // ---- Bonus clarity: a ribbon while a bonus is running and a big announcement when one starts or ends. ----
  function buildBonusLayers() {
    const win = $('.window');
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('id', 'winlines');
    svg.setAttribute('class', 'winlines');
    svg.setAttribute('aria-hidden', 'true');
    win.appendChild(svg);
    const ribbon = document.createElement('div');
    ribbon.id = 'ribbon';
    ribbon.className = 'ribbon';
    ribbon.hidden = true;
    win.appendChild(ribbon);
    const an = document.createElement('div');
    an.id = 'announce';
    an.className = 'announce';
    an.hidden = true;
    an.setAttribute('role', 'status');
    win.appendChild(an);
  }

  function announce(title, sub, kind) {
    const an = $('#announce');
    clearTimeout(announceTimer);
    an.className = 'announce ' + (kind || 'bonus');
    an.innerHTML = `<b>${title}</b>` + (sub ? `<span>${sub}</span>` : '');
    an.hidden = false;
    announceTimer = setTimeout(() => { an.hidden = true; }, kind === 'jackpot' ? 3600 : 2600);
  }

  function renderBonusMode() {
    const f = cfg.feature;
    const free = f.type === 'free' && state.freeLeft > 0;
    const boost = f.type === 'meter' && state.boost;
    const board = $('.slots');
    board.classList.toggle('bonus', free || boost);
    const ribbon = $('#ribbon');
    ribbon.hidden = !(free || boost);
    if (free) ribbon.textContent = `FREE SPINS • ${state.freeLeft} LEFT • ${freeMult()}x`;
    else if (boost) ribbon.textContent = `BOOST ACTIVE • NEXT SPIN ${f.boostMult}x`;
  }

  function announceFor(res, endedFree) {
    const f = cfg.feature;
    if (res.retrigger) return announce('MORE FREE SPINS!', `+${f.spins} spins added`);
    if (res.bankOpened) return announce('VAULT OPENED!', money(res.bankPay));
    if (res.meterFilled) return announce('BOOST!', `Next spin pays ${f.boostMult}x`);
  }

  // ---- Full-screen bonus stage: burst, big title, tap to start / collect. ----
  let stageOpen = false;
  let autoFree = false;
  function countUp(el, cents, ms) {
    const t0 = performance.now();
    (function tick(t) {
      const k = Math.min(1, (t - t0) / ms);
      el.textContent = money(Math.round(cents * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function showStage(o) {
    const board = $('.board.slots');
    closeStage();
    stageOpen = true;
    const st = document.createElement('div');
    st.id = 'stage';
    st.className = 'stage ' + (o.kind || '');
    let sparks = '';
    for (let i = 0; i < 16; i++) sparks += `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 7) * 0.35}s;animation-duration:${2.4 + (i % 5) * 0.5}s"></i>`;
    st.innerHTML = `<div class="rays"></div><div class="sparks">${sparks}</div>` +
      `<div class="kick">${o.kick || ''}</div><div class="big">${o.title}</div>` +
      (o.amount !== undefined ? '<div class="amt">$0.00</div>' : '') +
      (o.sub ? `<div class="sub">${o.sub}</div>` : '') +
      `<button type="button" class="go">${o.button || 'OK'}</button>`;
    board.appendChild(st);
    if (o.amount !== undefined) Snd.coins(); else Snd.bonus();
    if (o.amount !== undefined) countUp(st.querySelector('.amt'), o.amount, 1600);
    st.querySelector('.go').addEventListener('click', () => { closeStage(); if (o.onDone) o.onDone(); });
    updateButtons();
  }
  // Jackpot wheel: spins and lands on the tier that was won, then shows the amount.
  const WHEEL = ['mini', 'minor', 'mini', 'major', 'mini', 'minor', 'mini', 'grand'];
  const WHEEL_ART = { rim: '/cards/art/shared/wheel-rim.png', hub: '/cards/art/shared/wheel-hub.png', pointer: '/cards/art/shared/wheel-pointer.png' };
  function showWheel(jp) {
    const board = $('.board.slots');
    closeStage();
    stageOpen = true;
    const st = document.createElement('div');
    st.id = 'stage';
    st.className = 'stage wheelstage';
    const names = { mini: 'MINI', minor: 'MINOR', major: 'MAJOR', grand: 'GRAND' };
    const labels = WHEEL.map((id, i) => `<span class="wl-${id}" style="transform:rotate(${i * 45 + 22.5}deg)"><b>${names[id]}</b></span>`).join('');
    st.innerHTML = '<div class="rays"></div><div class="sparks"></div>' +
      '<div class="kick">BONUS</div><div class="big">JACKPOT WHEEL</div>' +
      `<div class="wheelbox"><div class="disc" id="disc"><div class="face"></div>${labels}</div>` +
      `<img class="wrim" src="${WHEEL_ART.rim}" alt="" onerror="this.remove()"><img class="whub" src="${WHEEL_ART.hub}" alt="" onerror="this.remove()">` +
      `<img class="wptr" src="${WHEEL_ART.pointer}" alt="" onerror="this.outerHTML='<i class=wptr-fb></i>'"></div>` +
      '<div class="amt" id="wamt" hidden></div><div class="sub" id="wsub">Spinning...</div>' +
      '<button type="button" class="go" id="wgo" hidden>COLLECT</button>';
    board.appendChild(st);
    const slots = WHEEL.map((id, i) => (id === jp.id ? i : -1)).filter((i) => i >= 0);
    const target = slots[Math.floor(Math.random() * slots.length)];
    const jitter = (Math.random() - 0.5) * 24;
    const deg = 360 * 6 - (target * 45 + 22.5 + jitter);
    const disc = st.querySelector('#disc');
    Snd.wheelTicks(4800);
    requestAnimationFrame(() => requestAnimationFrame(() => { disc.style.transform = `rotate(${deg}deg)`; }));
    setTimeout(() => {
      $('#wsub').textContent = `${jp.name.toUpperCase()} JACKPOT`;
      Snd.jackpot();
      const a = $('#wamt'); a.hidden = false; countUp(a, jp.amt, 1400);
      const go = $('#wgo'); go.hidden = false;
      go.addEventListener('click', () => { closeStage(); });
      st.classList.add('landed');
    }, 5300);
    updateButtons();
  }
  function closeStage() {
    const st = $('#stage');
    if (st) st.remove();
    stageOpen = false;
    updateButtons();
  }
  // Free spins play themselves once started; each spin waits for the previous one to finish.
  function autoNext() {
    if (!autoFree || stageOpen || spinning || state.freeLeft <= 0) { if (state.freeLeft <= 0) autoFree = false; return; }
    setTimeout(() => { if (autoFree && !stageOpen && !spinning && state.freeLeft > 0) spin(); }, 1500);
  }

  function freeMult() {
    const f = cfg.feature;
    return f.rising ? (state.freeNo + 1) : (f.freeMult || 1);
  }

  function featureText() {
    const f = cfg.feature;
    if (f.type === 'free') {
      if (state.freeLeft > 0) return `Free spins left: ${state.freeLeft}. Multiplier ${freeMult()}x.`;
      return `Land ${f.need} ${nameOf(f.symbol)} to start ${f.spins} free spins.`;
    }
    if (f.type === 'hold') return `Land ${f.need} ${nameOf(f.symbol)} to start respins.`;
    if (f.type === 'bank') return `Vault: ${money(state.bank)}. Land ${f.need} ${nameOf(f.symbol)} on one spin to open it.`;
    if (f.type === 'meter') {
      return `Charms ${state.meter}/${f.goal}.` + (state.boost ? ` Next spin boosted ${f.boostMult}x.` : '');
    }
    return '';
  }

  // Bonus extras: the vault or charm meter strip, the free-spin counter and the multiplier badge.
  function renderExtras() {
    const f = cfg.feature;
    const meter = $('#meter');
    if (meter && (ART.vaultMeter || ART.charmMeter)) {
      if (f.type === 'bank') meter.textContent = `Vault ${money(state.bank)}`;
      else if (f.type === 'meter') meter.textContent = `Charms ${state.meter}/${f.goal}`;
    }
    const counter = $('#counter');
    counter.hidden = !(f.type === 'free' && state.freeLeft > 0);
    counter.textContent = counter.hidden ? '' : String(state.freeLeft);
    const badge = $('#badge');
    const showBadge = f.type === 'free' && state.freeLeft > 0 && !!ART.multBadge;
    badge.hidden = !showBadge;
    badge.textContent = showBadge ? `${freeMult()}x` : '';
  }

  function featureRule() {
    const f = cfg.feature;
    if (f.type === 'free') {
      const mult = f.rising ? ', multiplier rises 1x, 2x, 3x...' : (f.freeMult > 1 ? `, paid at ${f.freeMult}x` : '');
      return `${nameOf(f.symbol)}: ${f.need} or more start ${f.spins} free spins${mult}.`;
    }
    if (f.type === 'hold') {
      return `${nameOf(f.symbol)}: ${f.need} or more start respins. Coins stay locked and pay a random multiple up to ${f.maxMult}x. A new coin resets respins to ${f.respins}.`;
    }
    if (f.type === 'bank') {
      return `${nameOf(f.symbol)} coins add to the vault. ${f.need} or more on one spin opens it. Coins pay up to ${f.maxMult}x.`;
    }
    if (f.type === 'meter') {
      return `Every ${f.goal} ${nameOf(f.symbol)} collected boosts the next spin ${f.boostMult}x.`;
    }
    return '';
  }

  function say(msg) { $('#status').textContent = msg; }

  function summary(res) {
    const f = cfg.feature;
    const parts = [res.total > 0 ? `Won ${money(res.total)}.` : 'No win this spin.'];
    if (res.inFree && res.mult > 1) parts.push(`Free spin at ${res.mult}x.`);
    if (res.freeTriggered) parts.push(`${f.spins} free spins start now.`);
    if (res.retrigger) parts.push(`${f.spins} more free spins.`);
    if (res.holdTriggered) parts.push(`Respins paid ${money(res.holdPay)}.`);
    if (res.bankOpened) parts.push(`Vault opened for ${money(res.bankPay)}.`);
    if (res.meterFilled) parts.push('Meter full. Next spin is boosted.');
    if (res.jackpot) parts.push(`${res.jackpot.name} jackpot ${money(res.jackpot.amt)}!`);
    if (res.boosted && !res.meterFilled) parts.push(`Boosted ${f.boostMult}x.`);
    return parts.join(' ');
  }

  // Picks the one overlay that matters most for this spin. Intro > outro > vault > boost > big win.
  function celebrate(res, bet, endedFree) {
    if (res.freeTriggered || res.holdTriggered || endedFree) return;  // the bonus stage covers these
    if (res.bankOpened && ART.vaultOpen && ART.vaultOpen.length) {
      ART.vaultOpen.forEach((src, i) => setTimeout(() => showOverlay(src, 420), i * 420));
      return;
    }
    if ((res.boosted || res.meterFilled) && ART.boostBanner) return showOverlay(ART.boostBanner, 1600, 'ov banner');
    if (ART.win && res.total >= bet * BIG_WIN_X) showOverlay(ART.win, 1800, 'ov win');
  }

  function updateButtons() {
    const free = state.freeLeft > 0;
    const spin = $('#spin');
    spin.disabled = spinning || stageOpen;
    spin.textContent = free ? `Free spin (${state.freeLeft} left)` : 'Spin';
    document.querySelectorAll('.ctl .stp, .ctl .maxbtn').forEach((c) => { c.disabled = spinning || free; });
  }

  function renderInfo() {
    $('#feature').textContent = featureText();
    $('#bank').textContent = money(cents());
    renderExtras();
    renderBonusMode();
    refreshBet();
    updateButtons();
  }

  function spin() {
    if (spinning || stageOpen) return;
    const wasFree = state.freeLeft > 0;
    if (wasFree) autoFree = true;
    const bet = betCents();
    if (!wasFree) {
      if (cents() < bet) { say('Not enough credits for that bet.'); return; }
      setCents(cents() - bet);
    }
    Snd.unlock();
    Snd.spinStart();
    spinning = true;
    clearWins();
    say(wasFree ? 'Free spin...' : 'Spinning...');
    showWin(0);
    updateButtons();
    const res = Logic.playSpin(state, cfg, bet, Math.random, MAX_BET, { full: lvlIdx + 1, payMult: payMult() });
    // Reels stop one after another, left to right. If the bonus symbol is one short of
    // triggering, the last reels hang for an extra beat (anticipation).
    const f = cfg.feature || {};
    const need = f.need || f.goal || 0;
    const sid = f.symbol;
    const stopAt = [];
    const tease = [];
    let t = 700, seen = 0;
    for (let r = 0; r < cfg.reels; r++) {
      if (sid && need && r >= 2 && seen >= need - 1 && seen < need) { t += 650; tease[r] = true; setTimeout(() => Snd.tease(), t - 650); }
      stopAt[r] = t;
      t += 320;
      seen += res.grid[r].filter((c) => c && c.id === sid).length;
    }
    const stopped = [];
    let nStopped = 0;
    const t0 = performance.now();
    const timer = setInterval(() => {
      const now = performance.now() - t0;
      const rnd = Logic.spinGrid(cfg, bet, Math.random, lvlIdx + 1);
      for (let r = 0; r < cfg.reels; r++) {
        if (stopped[r]) continue;
        if (now >= stopAt[r]) {
          stopped[r] = true;
          nStopped++;
          paintReel(r, res.grid[r], 'land', res.holdTriggered);
          Snd.stop(r);
          if (nStopped >= cfg.reels) Snd.spinStop();
          if (tease[r]) document.querySelectorAll('#reels .sym').forEach((d, i) => { if (i % cfg.reels === r) d.classList.add('tease'); });
        } else {
          paintReel(r, rnd[r], 'spin');
        }
      }
      if (nStopped >= cfg.reels) { clearInterval(timer); finish(); }
    }, 85);

    function finish() {
      document.querySelectorAll('#reels .sym.tease').forEach((d) => d.classList.remove('tease'));
      setCents(cents() + res.total);
      showWin(res.total);
      if (res.total > 0 && !res.jackpot) Snd.win(res.total >= bet * 10 ? 2 : res.total >= bet * 3 ? 1 : 0);
      save();
      spinning = false;
      say(summary(res));
      const endedFree = wasFree && state.freeLeft === 0;
      if (wasFree || res.freeTriggered) freeTotal = (res.freeTriggered && !wasFree ? 0 : freeTotal) + res.total;
      setTimeout(() => {
        drawWins(res.lines);
        requestAnimationFrame(() => { if (shownLines) drawWins(shownLines); });
      }, 320);
      celebrate(res, bet, endedFree);
      announceFor(res, endedFree);
      renderInfo();
      renderJackpots(res.jackpot && res.jackpot.id);
      const f2 = cfg.feature;
      if (res.jackpot) {
        setTimeout(() => showWheel(res.jackpot), 900);
      } else if (res.freeTriggered && !wasFree) {
        const sub = f2.rising ? 'Multiplier rises with every spin' : (f2.freeMult > 1 ? `All wins pay ${f2.freeMult}x` : 'Good luck');
        setTimeout(() => showStage({ kind: 'free', kick: 'BONUS', title: `${f2.spins} FREE SPINS`, sub, button: 'START', onDone: () => { autoFree = true; autoNext(); } }), 900);
      } else if (res.holdTriggered) {
        setTimeout(() => showStage({ kind: 'hold', kick: 'BONUS', title: 'RESPIN BONUS', amount: res.holdPay, sub: 'Locked coins paid', button: 'COLLECT' }), 900);
      } else if (endedFree) {
        autoFree = false;
        setTimeout(() => showStage({ kind: 'free', kick: 'COMPLETE', title: 'FREE SPINS', amount: freeTotal, sub: 'Total won', button: 'COLLECT' }), 1200);
      } else if (res.retrigger) {
        // retrigger banner is handled by announceFor; keep auto-play going
      }
      if (wasFree && state.freeLeft > 0 && !res.freeTriggered) autoNext();
      else if (res.retrigger) autoNext();
    }
  }

  let winAnim = null;
  function showWin(c) {
    const el = $('#winamt');
    if (!el) return;
    cancelAnimationFrame(winAnim);
    el.classList.toggle('hot', c > 0);
    if (c <= 0) { el.textContent = money(0); return; }
    const t0 = performance.now(), dur = Math.min(1400, 500 + c * 2);
    (function tick(t) {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = money(Math.round(c * k));
      if (k < 1) winAnim = requestAnimationFrame(tick);
    })(t0);
  }

  function openBetSheet() {
    let sh = $('#betsheet');
    if (!sh) {
      sh = document.createElement('div'); sh.id = 'betsheet'; sh.className = 'betsheet';
      sh.addEventListener('click', (e) => { if (e.target === sh) sh.hidden = true; });
      document.body.appendChild(sh);
    }
    sh.hidden = false;
    renderBetSheet();
  }
  function renderBetSheet() {
    const sh = $('#betsheet');
    if (!sh || sh.hidden) return;
    const cv = COINS[coinIdx], lv = LEVELS[lvlIdx];
    sh.innerHTML = '<div class="bsx"><h3>BET SETTINGS</h3>' +
      `<div class="row"><span>COIN VALUE</span><div class="seg" id="bs-coin">${COINS.map((c, i) => `<button type="button" data-i="${i}" class="${i === coinIdx ? 'on' : ''}">${money(c)}</button>`).join('')}</div></div>` +
      `<div class="row"><span>BET LEVEL</span><div class="seg lv" id="bs-lvl">${LEVELS.map((l, i) => `<button type="button" data-i="${i}" class="${i === lvlIdx ? 'on' : ''}"><b>${i + 1}</b><small>${l} ways</small></button>`).join('')}</div></div>` +
      `<div class="formula">${lv} ways \u00D7 ${money(cv)}</div>` +
      `<div class="tot">TOTAL BET <b>${money(betCents())}</b></div>` +
      '<div class="acts"><button type="button" id="bs-min">MIN</button><button type="button" id="bs-max">MAX BET \u00B7 243 WAYS</button><button type="button" id="bs-ok" class="ok">OK</button></div></div>';
    sh.querySelectorAll('#bs-coin button').forEach((b) => b.addEventListener('click', () => { Snd.click(); coinIdx = +b.dataset.i; refreshBet(); }));
    sh.querySelectorAll('#bs-lvl button').forEach((b) => b.addEventListener('click', () => { Snd.click(); setLevel(+b.dataset.i); }));
    sh.querySelector('#bs-min').addEventListener('click', () => { coinIdx = 0; setLevel(0); });
    sh.querySelector('#bs-max').addEventListener('click', () => { setLevel(LEVELS.length - 1); });
    sh.querySelector('#bs-ok').addEventListener('click', () => { sh.hidden = true; });
  }
  // Changing the level changes how many ways are live, so redraw the reels to show it.
  function setLevel(i) {
    if (i === lvlIdx) { refreshBet(); return; }
    lvlIdx = i;
    if (!spinning && !stageOpen) { clearWins(); paint(Logic.spinGrid(cfg, betCents(), Math.random, lvlIdx + 1)); }
    refreshBet();
  }
  function refreshBet() {
    const v = $('#betamt');
    if (v) v.textContent = money(betCents());
    const fx = $('#betfx'); if (fx) fx.textContent = `${LEVELS[lvlIdx]} ways \u00D7 ${money(COINS[coinIdx])}`;
    const dn = $('#bet-dn'), up = $('#bet-up');
    if (dn) dn.disabled = spinning || state.freeLeft > 0 || lvlIdx === 0;
    if (up) up.disabled = spinning || state.freeLeft > 0 || lvlIdx === LEVELS.length - 1;
    const mx = $('#max-bet'); if (mx) mx.disabled = spinning || state.freeLeft > 0;
    renderBetSheet();
  }

  // One control strip under the reels: info, bet stepper, win readout, max bet, spin.
  function buildChips() {
    const board = document.querySelector('.board.slots');
    const side = document.querySelector('.side');
    const spinBtn = $('#spin');
    const bar = document.createElement('div');
    bar.className = 'ctl';
    const mk = (cls, txt, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; if (label) b.setAttribute('aria-label', label); return b; };
    const info = mk('infobtn', 'i', 'Pay table');
    info.addEventListener('click', () => { const d = $('#paytable'); if (d && d.showModal) d.showModal(); });
    const bet = document.createElement('div'); bet.className = 'betbox';
    const dn = mk('stp', '\u2212', 'Lower bet'); dn.id = 'bet-dn';
    const up = mk('stp', '+', 'Raise bet'); up.id = 'bet-up';
    const mid = document.createElement('div'); mid.className = 'bm';
    mid.innerHTML = '<small>BET \u25BE</small><b id="betamt"></b><em id="betfx"></em>';
    dn.addEventListener('click', () => { Snd.click(); if (lvlIdx > 0) setLevel(lvlIdx - 1); });
    up.addEventListener('click', () => { Snd.click(); if (lvlIdx < LEVELS.length - 1) setLevel(lvlIdx + 1); });
    bet.append(dn, mid, up);
    const win = document.createElement('div'); win.className = 'winbox';
    win.innerHTML = '<small>WIN</small><b id="winamt">$0.00</b>';
    const max = mk('maxbtn', 'MAX BET'); max.id = 'max-bet';
    max.addEventListener('click', () => { Snd.click(); setLevel(LEVELS.length - 1); });
    mid.addEventListener('click', () => { if (!spinning && state.freeLeft === 0) openBetSheet(); });
    spinBtn.classList.add('spinbtn');
    bar.append(info, bet, win, max, spinBtn);
    board.appendChild(bar);
    const mute = document.createElement('button');
    mute.type = 'button'; mute.className = 'mutebtn';
    const paintMute = () => { mute.textContent = Snd.muted ? '\u{1F507}' : '\u{1F50A}'; mute.setAttribute('aria-label', Snd.muted ? 'Sound off' : 'Sound on'); };
    mute.addEventListener('click', () => { Snd.setMuted(!Snd.muted); paintMute(); Snd.click(); });
    paintMute();
    board.appendChild(mute);
    if (side) side.hidden = true;
    const blurb = document.querySelector('.slot-blurb');
    if (blurb) { blurb.classList.add('fine'); board.appendChild(blurb); }
    refreshBet();
  }

  function buildPaytable() {
    const list = $('#pt-list');
    cfg.symbols.forEach((s) => {
      if (!s.pays.some((p) => p > 0)) return;
      const li = document.createElement('li');
      li.textContent = `${s.name}: 3 reels ${s.pays[0]}x, 4 reels ${s.pays[1]}x, 5 reels ${s.pays[2]}x, times ways.`;
      list.appendChild(li);
    });
    const li = document.createElement('li');
    li.textContent = featureRule();
    list.appendChild(li);
    const jp = document.createElement('li');
    jp.textContent = 'Jackpots: Mini, Minor, Major and Grand grow with every bet and can drop on any spin, more often at higher bets.';
    list.appendChild(jp);
    const note = document.createElement('li');
    note.textContent = 'Ways: symbols pay from the left on neighbouring reels in any row, one way per matching cell. Winning symbols are joined by blinking lines until the next spin. Wild substitutes for any symbol except the bonus symbols.';
    list.appendChild(note);
  }

  applyArt();
  preloadArt();
  buildBonusLayers();
  buildJackpots();
  renderJackpots();
  buildChips();
  buildPaytable();
  paint(Logic.spinGrid(cfg, betCents(), Math.random, lvlIdx + 1));
  renderInfo();
  say('Press Spin to play.');
  $('#spin').addEventListener('click', spin);
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); spin(); }
  });
})();

// Browser layer for the slot pages. Reads window.SLOT_CONFIG and uses window.Slots.
(function () {
  'use strict';
  const cfg = window.SLOT_CONFIG;
  const Logic = window.Slots;
  const ART = cfg.art || {};
  const KEY = 'cards-slot-' + cfg.id;
  // Penny machines: a denomination in cents, times the number of coins played.
  const DENOMS = [1, 2, 5, 7, 10];
  const COIN_LEVELS = [1, 5, 10, 20];
  const MAX_COINS = 20;
  const BIG_WIN_X = 10;  // a win of this many bets or more shows the celebration overlay
  const $ = (sel) => document.querySelector(sel);

  let state = load();
  let denom = 1;  // cents per coin
  let coins = 1;
  function betCents() { return denom * coins; }
  let spinning = false;
  let ovTimer = null;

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
  function artImg(src, cls) {
    const i = document.createElement('img');
    i.src = src;
    i.alt = '';
    i.draggable = false;
    i.className = cls;
    return i;
  }
  function bgUrl(src) { return `url("${src}")`; }

  // Shows one artwork frame over the reels. A newer frame replaces it and cancels the old timer.
  function showOverlay(src, ms, cls) {
    const ov = $('#overlay');
    clearTimeout(ovTimer);
    ov.innerHTML = '';
    ov.appendChild(artImg(src, cls || 'ov'));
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
      m.appendChild(artImg(ART.logo, 'logo'));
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

  function paint(grid, lockHolds) {
    const el = $('#reels');
    el.innerHTML = '';
    for (let row = 0; row < cfg.rows; row++) {
      for (let r = 0; r < cfg.reels; r++) {
        const cell = grid ? grid[r][row] : null;
        const sym = cell ? cfg.symbols.find((x) => x.id === cell.id) : null;
        const d = document.createElement('div');
        d.className = 'sym' + (sym ? '' : ' empty');
        if (sym) {
          d.title = sym.name;
          d.setAttribute('aria-label', sym.name);
          if (sym.art) {
            d.appendChild(artImg(sym.art, 'art'));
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
        el.appendChild(d);
      }
    }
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
    if (res.boosted && !res.meterFilled) parts.push(`Boosted ${f.boostMult}x.`);
    return parts.join(' ');
  }

  // Picks the one overlay that matters most for this spin. Intro > outro > vault > boost > big win.
  function celebrate(res, bet, endedFree) {
    if (res.freeTriggered || res.holdTriggered) {
      if (ART.intro) return showOverlay(ART.intro, 2200);
    }
    if (endedFree && ART.outro) return showOverlay(ART.outro, 2200);
    if (res.bankOpened && ART.vaultOpen && ART.vaultOpen.length) {
      ART.vaultOpen.forEach((src, i) => setTimeout(() => showOverlay(src, 420), i * 420));
      return;
    }
    if ((res.boosted || res.meterFilled) && ART.boostBanner) return showOverlay(ART.boostBanner, 1600, 'ov banner');
    if (ART.win && res.total >= bet * BIG_WIN_X) showOverlay(ART.win, 1800);
  }

  function updateButtons() {
    const free = state.freeLeft > 0;
    const spin = $('#spin');
    spin.disabled = spinning;
    spin.textContent = free ? 'Free spin' : 'Spin';
    document.querySelectorAll('.chip').forEach((c) => { c.disabled = spinning || free; });
  }

  function renderInfo() {
    $('#feature').textContent = featureText();
    $('#bank').textContent = money(cents());
    renderExtras();
    refreshBet();
    updateButtons();
  }

  function spin() {
    if (spinning) return;
    const wasFree = state.freeLeft > 0;
    const bet = betCents();
    if (!wasFree) {
      if (cents() < bet) { say('Not enough credits for that bet.'); return; }
      setCents(cents() - bet);
    }
    spinning = true;
    say(wasFree ? 'Free spin...' : 'Spinning...');
    updateButtons();
    const res = Logic.playSpin(state, cfg, bet, Math.random);
    const timer = setInterval(() => paint(Logic.spinGrid(cfg, bet, Math.random)), 70);
    setTimeout(() => {
      clearInterval(timer);
      paint(res.grid, res.holdTriggered);
      setCents(cents() + res.total);
      save();
      spinning = false;
      say(summary(res));
      celebrate(res, bet, wasFree && state.freeLeft === 0);
      renderInfo();
    }, 900);
  }

  function refreshBet() {
    document.querySelectorAll('[data-denom]').forEach((b) => b.classList.toggle('selected', Number(b.dataset.denom) === denom));
    document.querySelectorAll('[data-coins]').forEach((b) => b.classList.toggle('selected', Number(b.dataset.coins) === coins));
    const label = $('#bet-label');
    if (label) label.textContent = `Bet ${money(betCents())} (${coins} x ${denom}¢). Max bet ${money(MAX_COINS * denom)}.`;
  }

  function makeChip(text, attr, value, onPick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset[attr] = String(value);
    btn.textContent = text;
    btn.addEventListener('click', () => { onPick(value); refreshBet(); });
    return btn;
  }

  function buildChips() {
    const box = $('#chips');
    const denomRow = document.createElement('div');
    denomRow.className = 'bet-row';
    DENOMS.forEach((d) => denomRow.appendChild(makeChip(d + '¢', 'denom', d, (v) => { denom = v; })));
    const coinRow = document.createElement('div');
    coinRow.className = 'bet-row';
    COIN_LEVELS.forEach((n) => coinRow.appendChild(makeChip(n + (n === 1 ? ' coin' : ' coins'), 'coins', n, (v) => { coins = v; })));
    const maxBtn = document.createElement('button');
    maxBtn.type = 'button';
    maxBtn.className = 'chip';
    maxBtn.id = 'max-bet';
    maxBtn.textContent = 'Max bet';
    maxBtn.addEventListener('click', () => { coins = MAX_COINS; refreshBet(); });
    coinRow.appendChild(maxBtn);
    const label = document.createElement('div');
    label.id = 'bet-label';
    label.className = 'bet-label';
    box.appendChild(denomRow);
    box.appendChild(coinRow);
    box.appendChild(label);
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
    const note = document.createElement('li');
    note.textContent = 'Ways: symbols pay from the left, one way per matching cell on each reel. Wild substitutes for any symbol except the bonus symbols.';
    list.appendChild(note);
  }

  applyArt();
  buildChips();
  buildPaytable();
  paint(null);
  renderInfo();
  say('Press Spin to play.');
  $('#spin').addEventListener('click', spin);
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); spin(); }
  });
})();

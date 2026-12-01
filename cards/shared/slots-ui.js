// Browser layer for the slot pages. Reads window.SLOT_CONFIG and uses window.Slots.
(function () {
  'use strict';
  const cfg = window.SLOT_CONFIG;
  const Logic = window.Slots;
  const KEY = 'cards-slot-' + cfg.id;
  // Penny machines: a denomination in cents, times the number of coins played.
  const DENOMS = [1, 2, 5, 7, 10];
  const COIN_LEVELS = [1, 5, 10, 20];
  const MAX_COINS = 20;
  const $ = (sel) => document.querySelector(sel);

  let state = load();
  let denom = 1;  // cents per coin
  let coins = 1;
  function betCents() { return denom * coins; }
  let spinning = false;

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

  function paint(grid) {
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
          d.innerHTML = window.SlotIcons.svg(sym.shape || 'orb', sym.color);
          if (cell.v !== undefined) {
            const v = document.createElement('span');
            v.className = 'val';
            v.textContent = '$' + cell.v;
            d.appendChild(v);
          }
        }
        el.appendChild(d);
      }
    }
  }

  function featureText() {
    const f = cfg.feature;
    if (f.type === 'free') {
      if (state.freeLeft > 0) {
        const m = f.rising ? (state.freeNo + 1) : (f.freeMult || 1);
        return `Free spins left: ${state.freeLeft}. Multiplier ${m}x.`;
      }
      return `Land ${f.need} ${nameOf(f.symbol)} to start ${f.spins} free spins.`;
    }
    if (f.type === 'hold') return `Land ${f.need} ${nameOf(f.symbol)} to start respins.`;
    if (f.type === 'bank') return `Vault: ${money(state.bank)}. Land ${f.need} ${nameOf(f.symbol)} on one spin to open it.`;
    if (f.type === 'meter') {
      return `Charms ${state.meter}/${f.goal}.` + (state.boost ? ` Next spin boosted ${f.boostMult}x.` : '');
    }
    return '';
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
    refreshBet();
    updateButtons();
  }

  function spin() {
    if (spinning) return;
    const free = state.freeLeft > 0;
    const bet = betCents();
    if (!free) {
      if (cents() < bet) { say('Not enough credits for that bet.'); return; }
      setCents(cents() - bet);
    }
    spinning = true;
    say(free ? 'Free spin...' : 'Spinning...');
    updateButtons();
    const res = Logic.playSpin(state, cfg, bet, Math.random);
    const timer = setInterval(() => paint(Logic.spinGrid(cfg, bet, Math.random)), 70);
    setTimeout(() => {
      clearInterval(timer);
      paint(res.grid);
      setCents(cents() + res.total);
      save();
      spinning = false;
      say(summary(res));
      renderInfo();
    }, 900);
  }

  function refreshBet() {
    document.querySelectorAll('[data-denom]').forEach((b) => b.classList.toggle('selected', Number(b.dataset.denom) === denom));
    document.querySelectorAll('[data-coins]').forEach((b) => b.classList.toggle('selected', Number(b.dataset.coins) === coins));
    const label = $('#bet-label');
    if (label) label.textContent = `Bet ${money(betCents())} (${coins} x ${denom}\u00a2). Max bet ${money(MAX_COINS * denom)}.`;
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
    DENOMS.forEach((d) => denomRow.appendChild(makeChip(d + '\u00a2', 'denom', d, (v) => { denom = v; })));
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

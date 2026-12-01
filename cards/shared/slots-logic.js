// Slot engine for /cards/slots/*. No DOM access, so it can be tested in Node.
// Ways-to-win on a 5x3 grid, plus one bonus per machine:
//   free  - scatter symbols start free spins (optionally rising multiplier)
//   hold  - locked feature symbols trigger respins that keep them in place
//   bank  - coin symbols add to a vault that opens when enough land on one spin
//   meter - charm symbols fill a meter; a full meter boosts the next spin
(function (root) {
  'use strict';

  const Slots = {};

  function pickSymbol(symbols, rnd) {
    const total = symbols.reduce((a, s) => a + s.weight, 0);
    let r = rnd() * total;
    for (const s of symbols) {
      r -= s.weight;
      if (r < 0) return s;
    }
    return symbols[symbols.length - 1];
  }

  function needsValue(cfg, id) {
    const f = cfg.feature;
    return (f.type === 'hold' || f.type === 'bank') && f.symbol === id;
  }

  function coinValue(cfg, bet, rnd) {
    return bet * (1 + Math.floor(rnd() * cfg.feature.maxMult));
  }

  function makeCell(cfg, bet, rnd) {
    const sym = pickSymbol(cfg.symbols, rnd);
    const cell = { id: sym.id };
    if (needsValue(cfg, sym.id)) cell.v = coinValue(cfg, bet, rnd);
    return cell;
  }

  function emptyGrid(cfg) {
    return Array.from({ length: cfg.reels }, () => Array(cfg.rows).fill(null));
  }

  // Fills every empty cell with a random symbol. Filled cells are kept (used for hold respins).
  function fillGrid(cfg, bet, rnd, grid) {
    grid.forEach((col) => col.forEach((c, row) => { if (!c) col[row] = makeCell(cfg, bet, rnd); }));
    return grid;
  }

  function spinGrid(cfg, bet, rnd) {
    return fillGrid(cfg, bet, rnd, emptyGrid(cfg));
  }

  function allCells(grid) {
    const out = [];
    grid.forEach((col) => col.forEach((c) => { if (c) out.push(c); }));
    return out;
  }

  function countId(grid, id) {
    return allCells(grid).filter((c) => c.id === id).length;
  }

  // Ways: a symbol pays from the leftmost reel, multiplying the count of matching cells per reel.
  // Unbiased rounding to whole cents: keeps the average payout exact at penny bets.
  function stochRound(x, rnd) {
    const f = Math.floor(x);
    return f + (rnd() < x - f ? 1 : 0);
  }

  function evaluateWays(grid, cfg, bet, rnd) {
    rnd = rnd || Math.random;
    let total = 0;
    const lines = [];
    for (const sym of cfg.symbols) {
      if (sym.id === cfg.wild || !sym.pays || sym.pays.every((p) => p === 0)) continue;
      let ways = 1;
      let n = 0;
      for (let r = 0; r < cfg.reels; r++) {
        const c = grid[r].filter((cell) => cell && (cell.id === sym.id || cell.id === cfg.wild)).length;
        if (c === 0) break;
        ways *= c;
        n = r + 1;
      }
      if (n >= 3) {
        const amt = stochRound(sym.pays[n - 3] * ways * bet, rnd);
        if (amt > 0) { total += amt; lines.push({ id: sym.id, reels: n, ways, amt }); }
      }
    }
    return { total, lines };
  }

  // Hold and respin. Feature symbols stay put; each new one resets the respin count.
  function resolveHold(cfg, bet, grid, rnd) {
    const f = cfg.feature;
    if (countId(grid, f.symbol) < f.need) return { pay: 0, triggered: false, respins: 0 };
    const total = cfg.reels * cfg.rows;
    let respins = f.respins;
    let last = countId(grid, f.symbol);
    let spins = 0;
    while (respins > 0 && allCells(grid).length < total) {
      grid.forEach((col) => col.forEach((c, row) => { if (!(c && c.id === f.symbol)) col[row] = null; }));
      fillGrid(cfg, bet, rnd, grid);
      spins++;
      const now = countId(grid, f.symbol);
      respins = now > last ? f.respins : respins - 1;
      last = now;
    }
    const pay = allCells(grid).filter((c) => c.id === f.symbol).reduce((a, c) => a + (c.v || 0), 0);
    return { pay, triggered: true, respins: spins };
  }

  function initState() {
    return { bank: 0, meter: 0, boost: false, freeLeft: 0, freeNo: 0 };
  }

  // Applies one spin to a grid and the machine state. Mutates state.
  function resolveSpin(state, cfg, bet, grid, rnd) {
    const f = cfg.feature;
    const inFree = state.freeLeft > 0;
    let freeMult = 1;
    if (inFree) {
      state.freeNo += 1;
      freeMult = f.rising ? Math.min(state.freeNo, f.cap || 5) : (f.freeMult || 1);
    }
    const boosted = state.boost;
    state.boost = false;
    const boostMult = boosted ? f.boostMult : 1;

    let holdPay = 0;
    let holdTriggered = false;
    if (f.type === 'hold') {
      const h = resolveHold(cfg, bet, grid, rnd);
      holdPay = h.pay;
      holdTriggered = h.triggered;
    }

    const ev = evaluateWays(grid, cfg, bet, rnd);
    const mult = freeMult * boostMult;
    const waysWin = ev.total * mult;

    let bankPay = 0;
    let bankOpened = false;
    if (f.type === 'bank') {
      const coins = allCells(grid).filter((c) => c.id === f.symbol);
      state.bank += stochRound(coins.reduce((a, c) => a + (c.v || 0), 0) * (f.deposit == null ? 1 : f.deposit), rnd);
      if (coins.length >= f.need) {
        bankPay = state.bank;
        state.bank = 0;
        bankOpened = true;
      }
    }

    let meterFilled = false;
    if (f.type === 'meter') {
      state.meter += countId(grid, f.symbol);
      if (state.meter >= f.goal) {
        state.meter -= f.goal;
        state.boost = true;
        meterFilled = true;
      }
    }

    let freeTriggered = false;
    let retrigger = false;
    if (f.type === 'free' && countId(grid, f.symbol) >= f.need) {
      if (inFree) {
        state.freeLeft += f.spins;
        retrigger = true;
      } else {
        state.freeLeft = f.spins;
        state.freeNo = 0;
        freeTriggered = true;
      }
    }
    if (inFree) state.freeLeft -= 1;

    const total = waysWin + holdPay + bankPay;
    return {
      grid, lines: ev.lines, waysWin, holdPay, holdTriggered, bankPay, bankOpened,
      meterFilled, boosted, mult, freeTriggered, retrigger, inFree, total,
      freeLeft: state.freeLeft, freeNo: state.freeNo, bank: state.bank, meter: state.meter, boost: state.boost
    };
  }

  function playSpin(state, cfg, bet, rnd) {
    const r = rnd || Math.random;
    const grid = spinGrid(cfg, bet, r);
    return resolveSpin(state, cfg, bet, grid, r);
  }

  Object.assign(Slots, {
    pickSymbol, makeCell, emptyGrid, fillGrid, spinGrid, allCells, countId,
    evaluateWays, resolveHold, initState, resolveSpin, playSpin
  });

  root.Slots = Slots;
  if (typeof module !== 'undefined' && module.exports) module.exports = Slots;
})(typeof window !== 'undefined' ? window : globalThis);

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

  // Bet levels: the first `full` reels show all rows, the remaining reels only the middle row.
  // Disabled positions hold an inert cell that never matches or counts.
  function applyMask(cfg, grid, full) {
    if (full == null || full >= cfg.reels) return grid;
    const mid = Math.floor(cfg.rows / 2);
    for (let r = full; r < cfg.reels; r++) for (let row = 0; row < cfg.rows; row++) if (row !== mid) grid[r][row] = { id: '#off', off: true };
    return grid;
  }
  function spinGrid(cfg, bet, rnd, full) {
    const g = emptyGrid(cfg);
    applyMask(cfg, g, full);
    return fillGrid(cfg, bet, rnd, g);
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
      const cols = [];  // matching rows on each paying reel, used to draw the winning connections
      for (let r = 0; r < cfg.reels; r++) {
        const rows = [];
        grid[r].forEach((cell, row) => { if (cell && (cell.id === sym.id || cell.id === cfg.wild)) rows.push(row); });
        if (rows.length === 0) break;
        ways *= rows.length;
        cols.push(rows);
        n = r + 1;
      }
      if (n >= 3) {
        const amt = stochRound(sym.pays[n - 3] * ways * bet, rnd);
        if (amt > 0) { total += amt; lines.push({ id: sym.id, reels: n, ways, amt, cols }); }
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

  // Progressive jackpots. Each pool (in cents) grows with every paid bet and resets to its seed when won.
  // rate: share of the bet added to the pool. chance: odds per spin at max bet (smaller bets are less likely).
  const JACKPOTS = [
    { id: 'grand', name: 'Grand', seed: 5000, rate: 0.002, chance: 1 / 12000 },
    { id: 'major', name: 'Major', seed: 1000, rate: 0.004, chance: 1 / 2500 },
    { id: 'minor', name: 'Minor', seed: 300, rate: 0.006, chance: 1 / 600 },
    { id: 'mini', name: 'Mini', seed: 100, rate: 0.01, chance: 1 / 150 }
  ];

  function freshPools() {
    const jp = {};
    JACKPOTS.forEach((j) => { jp[j.id] = j.seed; });
    return jp;
  }

  function initState() {
    return { bank: 0, meter: 0, boost: false, freeLeft: 0, freeNo: 0, jp: freshPools() };
  }

  // Adds the bet's share to every pool, then rolls once for a jackpot (biggest tier first).
  function rollJackpot(state, bet, paid, maxBet, rnd) {
    if (!state.jp) state.jp = freshPools();
    if (paid) JACKPOTS.forEach((j) => { state.jp[j.id] += bet * j.rate; });
    const scale = maxBet ? Math.min(1, 0.25 + 0.75 * (bet / maxBet)) : 1;
    for (const j of JACKPOTS) {
      if (rnd() < j.chance * scale) {
        const amt = Math.round(state.jp[j.id]);
        state.jp[j.id] = j.seed;
        return { id: j.id, name: j.name, amt };
      }
    }
    return null;
  }

  // Applies one spin to a grid and the machine state. Mutates state.
  function resolveSpin(state, cfg, bet, grid, rnd, maxBet, opts) {
    const payMult = (opts && opts.payMult) || 1;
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

    const ev = evaluateWays(grid, cfg, bet * payMult, rnd);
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

    const jackpot = rollJackpot(state, bet, !inFree, maxBet, rnd);
    const total = waysWin + holdPay + bankPay + (jackpot ? jackpot.amt : 0);
    return {
      grid, lines: ev.lines, waysWin, holdPay, holdTriggered, bankPay, bankOpened, jackpot, jp: Object.assign({}, state.jp),
      meterFilled, boosted, mult, freeTriggered, retrigger, inFree, total,
      freeLeft: state.freeLeft, freeNo: state.freeNo, bank: state.bank, meter: state.meter, boost: state.boost
    };
  }

  function playSpin(state, cfg, bet, rnd, maxBet, opts) {
    const r = rnd || Math.random;
    const grid = spinGrid(cfg, bet, r, opts && opts.full);
    return resolveSpin(state, cfg, bet, grid, r, maxBet, opts);
  }

  Object.assign(Slots, {
    pickSymbol, makeCell, emptyGrid, fillGrid, spinGrid, applyMask, allCells, countId,
    evaluateWays, resolveHold, initState, resolveSpin, playSpin, JACKPOTS
  });

  root.Slots = Slots;
  if (typeof module !== 'undefined' && module.exports) module.exports = Slots;
})(typeof window !== 'undefined' ? window : globalThis);

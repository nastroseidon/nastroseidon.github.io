// Shared helpers for the /cards games: one credit balance across all games,
// service worker registration (offline + installable), and an install button.
(function () {
  'use strict';

  var START_CHIPS = 1000;
  var KEY = 'cards-credits-v2';
  var SAVE_KEY = 'cards-savings-v1'; // v2 ignores balances saved by the earlier buggy build

  // The balance is stored in cents so penny slots can bet fractions of a credit.
  // get/set keep the whole-credit API the other games use; the remainder cents
  // are preserved when a game sets whole credits.
  var CENTS_KEY = 'cards-cents-v1';
  function readCents() {
    try {
      var raw = localStorage.getItem(CENTS_KEY);
      if (raw !== null) {
        var c = Number(raw);
        if (Number.isInteger(c) && c >= 0) return c;
      }
      var old = localStorage.getItem(KEY); // migrate the whole-credit balance
      if (old !== null) {
        var d = Number(old);
        if (Number.isInteger(d) && d >= 0) return d * 100;
      }
      return START_CHIPS * 100;
    } catch (e) { return START_CHIPS * 100; }
  }
  function writeCents(c) {
    try { localStorage.setItem(CENTS_KEY, String(Math.max(0, Math.floor(c)))); } catch (e) { /* storage blocked */ }
    renderSession();
  }

  // Session result: credits now minus credits at the start of this browser session.
  // Moves to and from savings and virtual reloads shift the starting point, so they do not count as wins or losses.
  var SESSION_KEY = 'cards-session-start-cents';
  function sessionStart() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (raw !== null) {
        var v = Number(raw);
        if (Number.isInteger(v)) return v;
      }
      var now = readCents();
      sessionStorage.setItem(SESSION_KEY, String(now));
      return now;
    } catch (e) { return readCents(); }
  }
  function shiftSessionStart(deltaCents) {
    try { sessionStorage.setItem(SESSION_KEY, String(sessionStart() + deltaCents)); } catch (e) { /* storage blocked */ }
  }
  function sessionNet() { return readCents() - sessionStart(); }
  function money(c) { return (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toFixed(2); }
  function renderSession() {
    var net = sessionNet();
    var text = (net > 0 ? 'Session +' : net < 0 ? 'Session ' : 'Session ') + money(net);
    var els = document.querySelectorAll('[data-session-net]');
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = text;
      els[i].className = 'session-net ' + (net > 0 ? 'up' : net < 0 ? 'down' : '');
    }
  }

  var Bank = {
    get: function () { return Math.floor(readCents() / 100); },
    set: function (n) {
      var rem = readCents() % 100;
      writeCents(Math.max(0, Math.floor(n)) * 100 + rem);
    },
    getCents: function () { return readCents(); },
    setCents: function (c) { writeCents(c); },
    reset: function () { this.set(START_CHIPS); },
    START_CHIPS: START_CHIPS,
    // Savings: money set aside in the bank. Only moves to and from credits.
    savings: function () {
      try {
        var raw = localStorage.getItem(SAVE_KEY);
        var v = raw === null ? 0 : Number(raw);
        return Number.isInteger(v) && v >= 0 ? v : 0;
      } catch (e) { return 0; }
    },
    setSavings: function (n) {
      try { localStorage.setItem(SAVE_KEY, String(Math.max(0, Math.floor(n)))); } catch (e) { /* storage blocked */ }
    },
    // Move credits into savings. Returns the amount actually moved.
    save: function (amount) {
      var amt = Math.min(Math.floor(amount), this.get());
      if (!(amt > 0)) return 0;
      this.set(this.get() - amt);
      shiftSessionStart(-amt * 100);
      this.setSavings(this.savings() + amt);
      return amt;
    },
    // Move savings back into credits. Returns the amount actually moved.
    withdraw: function (amount) {
      var amt = Math.min(Math.floor(amount), this.savings());
      if (!(amt > 0)) return 0;
      this.setSavings(this.savings() - amt);
      this.set(this.get() + amt);
      shiftSessionStart(amt * 100);
      return amt;
    },
    // Virtual reload: when credits are empty, add the starting amount again.
    // Uses savings first if there is any, so saved money is not lost.
    reload: function () {
      if (this.get() > 0) return 0;
      var fromSavings = this.withdraw(START_CHIPS);
      if (fromSavings > 0) return fromSavings;
      this.set(START_CHIPS);
      shiftSessionStart(START_CHIPS * 100);
      return START_CHIPS;
    }
  };
  window.CardsBank = Bank;

  // Remembers each game's last bets so the Rebet button can place them again.
  window.CardsLast = {
    get: function (game, fallback) {
      try {
        var raw = localStorage.getItem('cards-last-' + game);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (game, value) {
      try { localStorage.setItem('cards-last-' + game, JSON.stringify(value)); } catch (e) { /* storage blocked */ }
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var bars = document.querySelectorAll('.bankroll');
    for (var i = 0; i < bars.length; i++) {
      if (bars[i].getAttribute('aria-hidden') === 'true') continue; // scoreboard-only pages have no credits
      if (bars[i].querySelector('[data-session-net]')) continue;
      var span = document.createElement('span');
      span.setAttribute('data-session-net', '');
      span.className = 'session-net';
      bars[i].appendChild(document.createTextNode(' · '));
      bars[i].appendChild(span);
    }
    renderSession();
  });

  var VERSION = 'v31';
  window.CARDS_VERSION = VERSION;
  document.addEventListener('DOMContentLoaded', function () {
    var tag = document.createElement('div');
    tag.className = 'ver';
    tag.textContent = VERSION;
    tag.setAttribute('aria-label', 'Version ' + VERSION);
    document.body.appendChild(tag);
  });

  if ('serviceWorker' in navigator) {
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (hadController && !window.__reloaded) { window.__reloaded = true; location.reload(); }
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/cards/sw.js', { scope: '/cards/' }).catch(function () { /* offline install not available */ });
    });
  }

  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var btn = document.getElementById('install');
    if (btn) btn.hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    var btn = document.getElementById('install');
    if (btn) btn.hidden = true;
  });

  // Buttons with data-rules="id" open the matching <dialog>.
  document.addEventListener('click', function (e) {
    var opener = e.target.closest && e.target.closest('[data-rules]');
    if (!opener) return;
    var dlg = document.getElementById(opener.getAttribute('data-rules'));
    if (dlg && dlg.showModal) dlg.showModal();
  });

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('install');
    if (!btn) return;
    btn.hidden = true;
    btn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () { deferredPrompt = null; btn.hidden = true; });
    });
  });
})();

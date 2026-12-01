// Shared helpers for the /cards games: one credit balance across all games,
// service worker registration (offline + installable), and an install button.
(function () {
  'use strict';

  var START_CHIPS = 1000;
  var KEY = 'cards-credits-v2';
  var SAVE_KEY = 'cards-savings-v1'; // v2 ignores balances saved by the earlier buggy build

  var Bank = {
    get: function () {
      try {
        var raw = localStorage.getItem(KEY);
        if (raw === null) return START_CHIPS; // first visit: no saved balance yet
        var v = Number(raw);
        return Number.isInteger(v) && v >= 0 ? v : START_CHIPS;
      } catch (e) { return START_CHIPS; }
    },
    set: function (n) {
      try { localStorage.setItem(KEY, String(Math.max(0, Math.floor(n)))); } catch (e) { /* storage blocked */ }
    },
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
      this.setSavings(this.savings() + amt);
      return amt;
    },
    // Move savings back into credits. Returns the amount actually moved.
    withdraw: function (amount) {
      var amt = Math.min(Math.floor(amount), this.savings());
      if (!(amt > 0)) return 0;
      this.setSavings(this.savings() - amt);
      this.set(this.get() + amt);
      return amt;
    },
    // Virtual reload: when credits are empty, add the starting amount again.
    // Uses savings first if there is any, so saved money is not lost.
    reload: function () {
      if (this.get() > 0) return 0;
      var fromSavings = this.withdraw(START_CHIPS);
      if (fromSavings > 0) return fromSavings;
      this.set(START_CHIPS);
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

  if ('serviceWorker' in navigator) {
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

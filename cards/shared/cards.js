// Shared helpers for the /cards games: one credit balance across all games,
// service worker registration (offline + installable), and an install button.
(function () {
  'use strict';

  var START_CHIPS = 1000;
  var KEY = 'cards-credits-v2'; // v2 ignores balances saved by the earlier buggy build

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
    START_CHIPS: START_CHIPS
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

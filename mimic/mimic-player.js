/* Mimic Player v1.0 — built-in YouTube music player for The Mimic.
   Uses YouTube's official embed player. Bottom-right corner, beside the dock.
   Add to index.html with one line before </body>:
   <script src="mimic-player.js"></script>                                      */
(() => {
  if (window.__mimicPlayer) return;
  window.__mimicPlayer = true;
  const LS = { link: 'mimicPlayerLink', vol: 'mimicPlayerVol', min: 'mimicPlayerMin' };

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
  <style>
    :host{all:initial}
    .w{font:13px/1.3 system-ui,Segoe UI,sans-serif;color:#d9fff8;width:290px;
       background:rgba(8,28,30,.94);border:1px solid rgba(45,212,191,.35);border-radius:14px;
       box-shadow:0 8px 28px rgba(0,0,0,.5),0 0 18px rgba(45,212,191,.12);backdrop-filter:blur(8px);overflow:hidden}
    .w.min .body{display:none}
    .w.min.video .body{display:block;padding-top:0}
    .w.min.video .body>:not(#vid){display:none}
    .w.min.video #vid{margin-bottom:0}
    button svg{width:55%;height:55%;fill:currentColor;display:block}
    button.hpp{display:none;width:28px;height:28px;flex:none}
    .w.min.music button.hpp{display:grid}
    .top{display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer}
    .lbl{flex:1;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#5eead4;
         white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .body{padding:0 12px 12px}
    #vid{width:100%;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#06201f;margin-bottom:8px}
    #vid iframe{width:100%;height:100%;border:0}
    .t{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .s{font-size:12px;color:#8fd8cc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:15px}
    .ctl{display:flex;justify-content:center;align-items:center;gap:14px;margin:8px 0 4px}
    button{all:unset;cursor:pointer;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;color:#5eead4;font-size:16px}
    button:hover{background:rgba(45,212,191,.18)}
    button.pp{background:#2dd4bf;color:#052b2b;width:40px;height:40px}
    button.pp:hover{background:#5eead4}
    input[type=range]{width:100%;accent-color:#2dd4bf;margin:0}
    .vol{display:flex;align-items:center;gap:8px;font-size:12px;margin-top:2px}
    .time{display:flex;justify-content:space-between;font-size:11px;color:#8fd8cc}
    .src{display:flex;gap:6px;margin-top:10px}
    .src input{flex:1;min-width:0;background:#06201f;border:1px solid rgba(45,212,191,.3);color:#d9fff8;
               border-radius:8px;padding:6px 8px;font:12px system-ui}
    .src button{width:auto;height:auto;padding:6px 10px;border-radius:8px;background:rgba(45,212,191,.18);font-size:12px}
    .msg{color:#fca5a5;font-size:12px;margin-top:6px;min-height:0}
  </style>
  <div class="w">
    <div class="top" id="top"><button id="hpp" class="pp hpp" title="Play / Pause"></button><span class="lbl" id="lbl">Music player</span><span id="chev">▾</span></div>
    <div class="body">
      <div id="vid"><div id="yt"></div></div>
      <div class="t" id="title">Paste a YouTube or YouTube Music link</div>
      <div class="s" id="artist"></div>
      <input id="seek" type="range" min="0" max="1000" value="0" style="margin-top:8px">
      <div class="time"><span id="cur">0:00</span><span id="dur">0:00</span></div>
      <div class="ctl">
        <button id="prev" title="Previous">⏮</button>
        <button id="pp" class="pp" title="Play / Pause">▶</button>
        <button id="next" title="Next">⏭</button>
      </div>
      <div class="vol"><span>🔈</span><input id="vol" type="range" min="0" max="100" value="60"><span id="vn">60</span></div>
      <div class="src"><input id="link" placeholder="Song or playlist link"><button id="load">Load</button><button id="mode" title="Switch between Music and Video layout when minimized">Music</button></div>
      <div class="msg" id="msg"></div>
    </div>
  </div>`;
  document.documentElement.appendChild(host);
  const $ = (id) => root.getElementById(id);
  const w = root.querySelector('.w');
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const say = (t) => { $('msg').textContent = t || ''; };

  // icons + music/video mode
  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
  };
  const setIcons = (playing) => { const h = playing ? ICON.pause : ICON.play; $('pp').innerHTML = h; $('hpp').innerHTML = h; };
  setIcons(false);
  function setMode(m) {
    w.classList.toggle('music', m === 'music'); w.classList.toggle('video', m === 'video');
    $('mode').textContent = m === 'music' ? 'Music' : 'Video';
    localStorage.setItem('mimicPlayerMode', m);
  }
  setMode(localStorage.getItem('mimicPlayerMode') || 'music');
  $('mode').onclick = () => setMode(w.classList.contains('music') ? 'video' : 'music');

  // collapse state
  const setMin = (m) => { w.classList.toggle('min', m); $('chev').textContent = m ? '▴' : '▾'; localStorage.setItem(LS.min, m ? '1' : '0'); };
  setMin(localStorage.getItem(LS.min) === '1');
  $('top').onclick = () => setMin(!w.classList.contains('min'));

  // link parsing
  function parse(url) {
    try {
      const u = new URL(url.trim());
      if (!/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) return null;
      const list = u.searchParams.get('list');
      const v = u.searchParams.get('v') || (u.hostname === 'youtu.be' ? u.pathname.slice(1) : '');
      return { list, v };
    } catch { return null; }
  }

  let player = null, ready = false, pending = null, seeking = false;
  const vol0 = Number(localStorage.getItem(LS.vol) ?? 60);
  $('vol').value = vol0; $('vn').textContent = vol0;

  function loadLink(url) {
    const p = parse(url);
    if (!p || (!p.list && !p.v)) { say('That doesn\'t look like a YouTube link.'); return; }
    say(''); localStorage.setItem(LS.link, url.trim());
    setMode(/(^|\.)music\.youtube\.com$/.test(new URL(url.trim()).hostname) ? 'music' : 'video');
    if (!ready) { pending = p; return; }
    // Auto-generated mixes (RD...) can't be embedded as playlists; fall back to the single song.
    if (p.list && !/^RD/.test(p.list)) player.loadPlaylist({ list: p.list, listType: 'playlist', index: 0 });
    else if (p.v) player.loadVideoById(p.v);
    else say('That mix can\'t be embedded. Try a regular playlist or song link.');
  }

  function init() {
    player = new YT.Player(root.getElementById('yt'), {
      width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
      events: {
        onReady: () => {
          ready = true; player.setVolume(vol0);
          const saved = localStorage.getItem(LS.link);
          if (saved) $('link').value = saved;
          if (pending) { const p = pending; pending = null; $('link').value = localStorage.getItem(LS.link) || ''; loadLink($('link').value); }
        },
        onError: (e) => {
          if ([101, 150].includes(e.data)) { say('Owner blocks embedding. Skipping.'); try { player.nextVideo(); } catch {} }
          else if (e.data === 100) say('That video is unavailable.');
          else say('Playback error (' + e.data + ').');
        }
      }
    });
  }
  if (window.YT && YT.Player) init();
  else {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); init(); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => say('Couldn\'t reach YouTube. Check your connection or network policy.');
    document.head.appendChild(s);
  }

  $('load').onclick = () => loadLink($('link').value);
  $('link').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadLink($('link').value); });
  const toggle = () => { if (!ready) return; player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); };
  $('pp').onclick = toggle;
  $('hpp').onclick = (e) => { e.stopPropagation(); toggle(); };
  $('next').onclick = () => ready && player.nextVideo();
  $('prev').onclick = () => ready && player.previousVideo();
  $('vol').addEventListener('input', () => {
    const v = Number($('vol').value); $('vn').textContent = v;
    localStorage.setItem(LS.vol, v); if (ready) { player.setVolume(v); if (v > 0) player.unMute(); }
  });
  $('seek').addEventListener('input', () => { seeking = true; });
  $('seek').addEventListener('change', () => {
    if (ready) player.seekTo(($('seek').value / 1000) * player.getDuration(), true);
    seeking = false;
  });

  setInterval(() => {
    if (!ready || !player.getPlayerState) return;
    const st = player.getPlayerState();
    setIcons(st === 1);
    const d = player.getVideoData ? player.getVideoData() : null;
    if (d && d.title) {
      $('title').textContent = d.title; $('artist').textContent = d.author || '';
      $('lbl').textContent = d.title;
    }
    const dur = player.getDuration(), cur = player.getCurrentTime();
    $('cur').textContent = fmt(cur); $('dur').textContent = fmt(dur);
    if (!seeking && dur) $('seek').value = Math.round(cur / dur * 1000);
  }, 500);
})();

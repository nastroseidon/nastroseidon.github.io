const EMBER_COUNT = 28;

function startEmbers(frame) {
  if (frame.querySelector(".arena-embers")) return;

  const canvas = document.createElement("canvas");
  canvas.className = "arena-embers";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "1";

  if (getComputedStyle(frame).position === "static") {
    frame.style.position = "relative";
  }
  // Append (not prepend): the slot columns are placed by :nth-child, so nothing may come before them
  frame.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let rafId = 0;
  const resize = () => {
    canvas.width = frame.clientWidth || 600;
    canvas.height = frame.clientHeight || 500;
  };
  resize();

  const ro = new ResizeObserver(resize);
  ro.observe(frame);

  const pts = Array.from({ length: EMBER_COUNT }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: 0.8 + Math.random() * 1.6,
    vy: 0.25 + Math.random() * 0.45,
    vx: (Math.random() - 0.5) * 0.25,
    phase: Math.random() * Math.PI * 2,
  }));

  function tick() {
    if (!canvas.isConnected) {
      ro.disconnect();
      cancelAnimationFrame(rafId);
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pts) {
      p.y -= p.vy;
      p.x += p.vx;
      if (p.y < -4) {
        p.y = canvas.height + 4;
        p.x = Math.random() * canvas.width;
      }
      if (p.x < -4) p.x = canvas.width + 4;
      if (p.x > canvas.width + 4) p.x = -4;

      const alpha = Math.max(0.06, 0.16 + Math.sin(p.y * 0.03 + p.phase) * 0.24);
      ctx.fillStyle = `rgba(235, 142, 66, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
}

function scanForEquipFrame() {
  const frame = document.querySelector(".equipframe");
  if (frame) startEmbers(frame);
}

const main = document.getElementById("main");
if (main) {
  const observer = new MutationObserver(scanForEquipFrame);
  observer.observe(main, { childList: true, subtree: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", scanForEquipFrame);
} else {
  scanForEquipFrame();
}

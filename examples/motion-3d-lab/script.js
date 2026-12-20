(() => {
  const stage = document.getElementById("scene-stage");
  const canvas = document.getElementById("scene-canvas");
  const toggleBtn = document.getElementById("toggle-3d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!stage || !canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    stage.dataset.mode = "static";
    return;
  }

  let running = !reduced.matches;
  let visible = true;
  let rafId = null;
  let angle = 0;

  function resize() {
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function render() {
    if (!running || !visible) return;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const rings = 4;
    for (let r = 0; r < rings; r++) {
      const rx = Math.min(w, h) * (0.2 + r * 0.085);
      const ry = rx * (0.42 + Math.sin(angle * 0.7 + r) * 0.14);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle * (r % 2 === 0 ? 0.35 : -0.25) + r * 0.55);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, Math.max(8, ry), 0, 0, Math.PI * 2);
      ctx.strokeStyle = r % 2 === 0 ? "rgba(217, 203, 184, 0.58)" : "rgba(138, 184, 207, 0.42)";
      ctx.lineWidth = r === 0 ? 1.5 : 1;
      ctx.stroke();
      ctx.restore();
    }
    angle += 0.012;
    rafId = requestAnimationFrame(render);
  }

  function syncMode() {
    const isLive = running && !reduced.matches;
    stage.dataset.mode = isLive ? "live" : "static";
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(!isLive));
      toggleBtn.textContent = isLive ? "Static fallback" : "Enable 3D rings";
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (isLive && visible) render();
  }

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      running = !running;
      syncMode();
    });
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && running && !reduced.matches && !rafId) render();
      else if (!visible && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }).observe(stage);
  }

  window.addEventListener("resize", resize, { passive: true });
  resize();
  syncMode();
})();

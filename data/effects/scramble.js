// [data-df-scramble]: letters shuffle into place on view and on hover.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const glyphs = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&";
for (const el of document.querySelectorAll("[data-df-scramble]")) {
  const text = el.textContent;
  el.setAttribute("aria-label", text);
  let frame = 0;
  const run = () => {
    if (reduced.matches) return;
    cancelAnimationFrame(frame);
    const start = performance.now();
    const step = (now) => {
      const done = Math.floor((now - start) / 45);
      el.textContent = [...text].map((c, i) => (i < done || c === " " ? c : glyphs[(i * 7 + Math.floor(now / 40)) % glyphs.length])).join("");
      if (done < text.length) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  el.addEventListener("pointerenter", run);
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { run(); io.disconnect(); } }).observe(el);
}

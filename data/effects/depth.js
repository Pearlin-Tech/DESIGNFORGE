// Scroll-linked parallax for [data-df-depth] [data-speed]. Reverses with the scroll.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const sections = [...document.querySelectorAll("[data-df-depth]")];
let queued = false;

function update() {
  queued = false;
  if (reduced.matches) return;
  for (const section of sections) {
    const box = section.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) continue;
    // Distance of the section's centre from the viewport's centre, in pixels.
    const offset = box.top + box.height / 2 - innerHeight / 2;
    for (const layer of section.querySelectorAll("[data-speed]")) {
      const speed = Math.max(-0.5, Math.min(0.5, Number(layer.dataset.speed) || 0));
      layer.style.setProperty("--df-shift", `${(offset * speed).toFixed(1)}px`);
    }
  }
}

function queue() {
  if (!queued) { queued = true; requestAnimationFrame(update); }
}

addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
queue();

// 3D tilt for [data-df-tilt]. Mouse and pen only; off under reduced motion.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

for (const card of document.querySelectorAll("[data-df-tilt]")) {
  const max = Number(card.dataset.dfTilt) || 8;
  card.addEventListener("pointermove", (event) => {
    if (reduced.matches || event.pointerType === "touch") return;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    card.style.setProperty("--df-ry", `${(x - 0.5) * max * 2}deg`);
    card.style.setProperty("--df-rx", `${(0.5 - y) * max * 2}deg`);
    card.style.setProperty("--df-gx", `${x * 100}%`);
    card.style.setProperty("--df-gy", `${y * 100}%`);
    card.style.setProperty("--df-glare", "1");
  });
  card.addEventListener("pointerleave", () => {
    for (const name of ["--df-rx", "--df-ry", "--df-glare"]) card.style.removeProperty(name);
  });
}

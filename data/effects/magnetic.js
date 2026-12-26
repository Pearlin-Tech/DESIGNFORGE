// [data-df-magnetic] leans toward the pointer. Mouse only; off under reduced motion.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

for (const el of document.querySelectorAll("[data-df-magnetic]")) {
  const strength = Number(el.dataset.dfMagnetic) || 0.25;
  el.style.transition = "translate 250ms cubic-bezier(.2,.7,.2,1)";
  el.addEventListener("pointermove", (event) => {
    if (reduced.matches || event.pointerType !== "mouse") return;
    const box = el.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    el.style.translate = `${x * strength}px ${y * strength}px`;
  });
  el.addEventListener("pointerleave", () => { el.style.translate = ""; });
}

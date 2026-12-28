// [data-df-rails]: rows you browse sideways. A card opens on hover or focus, as streaming services do.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
for (const rail of document.querySelectorAll("[data-df-rails] ul")) {
  const wrap = rail.parentElement;
  for (const [label, direction] of [["Previous", -1], ["Next", 1]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `df-rail-go df-rail-${direction < 0 ? "back" : "on"}`;
    button.setAttribute("aria-label", `${label} titles`);
    button.textContent = direction < 0 ? "\u2039" : "\u203a";
    button.addEventListener("click", () =>
      rail.scrollBy({ left: direction * rail.clientWidth * 0.85, behavior: reduced.matches ? "auto" : "smooth" }));
    wrap.append(button);
  }
}

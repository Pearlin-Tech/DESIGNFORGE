// [data-df-preview] links carry data-img; the picture follows the pointer or sits beside focus.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
for (const list of document.querySelectorAll("[data-df-preview]")) {
  const card = document.createElement("img");
  card.className = "df-preview";
  card.alt = "";
  document.body.append(card);
  const show = (link, x, y) => {
    card.src = link.dataset.img;
    card.style.left = `${Math.min(x + 24, innerWidth - 260)}px`;
    card.style.top = `${Math.min(y - 120, innerHeight - 320)}px`;
    card.style.rotate = reduced.matches ? "0deg" : `${(x / innerWidth - 0.5) * 10}deg`;
    card.classList.add("df-show");
  };
  const hide = () => card.classList.remove("df-show");
  for (const link of list.querySelectorAll("[data-img]")) {
    link.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") show(link, e.clientX, e.clientY); });
    link.addEventListener("focus", () => { const b = link.getBoundingClientRect(); show(link, b.right, b.top); });
    link.addEventListener("pointerleave", hide);
    link.addEventListener("blur", hide);
  }
}

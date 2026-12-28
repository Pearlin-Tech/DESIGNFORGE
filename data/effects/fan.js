// [data-df-fan]: a button that fans its links out like paint swatches. A normal list without script.
for (const nav of document.querySelectorAll("[data-df-fan]")) {
  const list = nav.querySelector("ul");
  if (!list) continue;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = nav.dataset.dfFan || "Menu";
  button.setAttribute("aria-expanded", "false");
  nav.prepend(button);
  nav.classList.add("df-ready");
  [...list.children].forEach((item, i) => item.style.setProperty("--df-i", i));
  list.style.setProperty("--df-n", list.children.length);
  const set = (open) => {
    button.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("df-open", open);
  };
  button.addEventListener("click", () => set(!nav.classList.contains("df-open")));
  nav.addEventListener("keydown", (e) => { if (e.key === "Escape") { set(false); button.focus(); } });
  document.addEventListener("click", (e) => { if (!nav.contains(e.target)) set(false); });
  list.addEventListener("click", () => set(false));
}

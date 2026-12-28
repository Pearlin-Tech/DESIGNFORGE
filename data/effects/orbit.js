// 3D ring for [data-df-orbit] > ul > li, with buttons, arrow keys and drag.
for (const orbit of document.querySelectorAll("[data-df-orbit]")) {
  const list = orbit.querySelector("ul");
  const items = list ? [...list.children] : [];
  if (items.length < 5) continue;
  const step = 360 / items.length;
  let index = 0;
  let dragFrom = null;

  const layout = () => {
    const radius = list.offsetWidth / 2 / Math.tan(Math.PI / items.length) + 24;
    items.forEach((item, i) => {
      item.style.setProperty("--df-angle", `${i * step}deg`);
      item.style.setProperty("--df-radius", `${radius}px`);
    });
    list.dataset.radius = String(radius);
    show();
  };

  const show = () => {
    const radius = Number(list.dataset.radius) || 0;
    list.style.transform = `translateZ(${-radius}px) rotateY(${-index * step}deg)`;
    const front = ((index % items.length) + items.length) % items.length;
    items.forEach((item, i) => item.setAttribute("aria-current", String(i === front)));
  };

  const move = (by) => { index += by; show(); };

  const controls = document.createElement("div");
  controls.className = "df-orbit-controls";
  for (const [label, by] of [["Previous", -1], ["Next", 1]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => move(by));
    controls.append(button);
  }
  orbit.append(controls);

  orbit.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") move(-1);
    if (event.key === "ArrowRight") move(1);
  });
  list.addEventListener("pointerdown", (event) => { dragFrom = event.clientX; });
  addEventListener("pointerup", (event) => {
    if (dragFrom === null) return;
    const distance = event.clientX - dragFrom;
    dragFrom = null;
    if (Math.abs(distance) > 40) move(distance < 0 ? 1 : -1);
  });
  addEventListener("resize", layout);
  layout();
}

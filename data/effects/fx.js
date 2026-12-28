// Page tear, image wall, glass shine and lightning. Each is off or still under reduced motion.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (n) => Math.min(1, Math.max(0, n));
const scrolled = [];
let queued = false;
const update = () => { queued = false; if (!reduced.matches) scrolled.forEach((run) => run()); };
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };

// <section data-df-tear><div><div class="df-under">next scene</div><div class="df-cover">first scene</div></div></section>
for (const host of document.querySelectorAll("[data-df-tear]")) {
  const cover = host.querySelector(".df-cover");
  if (!cover || reduced.matches) continue;
  const edge = Array.from({ length: 25 }, (_, i) => [50 + Math.sin(i * 2.7) * 2.2 + (i % 2 ? 1.4 : -1.4), (i / 24) * 100]);
  const line = edge.map(([x, y]) => `${x}% ${y}%`);
  const second = cover.cloneNode(true);
  second.setAttribute("aria-hidden", "true");
  second.inert = true;
  cover.after(second);
  cover.style.clipPath = `polygon(0 0, ${edge.map(([x, y]) => `${x + 0.2}% ${y}%`).join(",")}, 0 100%)`;
  second.style.clipPath = `polygon(100% 0, ${line.join(",")}, 100% 100%)`;
  scrolled.push(() => {
    const box = host.getBoundingClientRect();
    const p = clamp(-box.top / Math.max(1, box.height - innerHeight) * 1.35);
    cover.style.transform = `translate(${-p * 62}%, ${p * p * 18}%) rotate(${-p * 9}deg)`;
    second.style.transform = `translate(${p * 62}%, ${p * p * 26}%) rotate(${p * 11}deg)`;
  });
}

// <section data-df-wall><div><img>…</div></section>: a tilted wall of pictures that moves in columns.
for (const host of document.querySelectorAll("[data-df-wall]")) {
  const plane = host.firstElementChild;
  const images = [...plane.querySelectorAll("img")];
  const columns = Array.from({ length: innerWidth < 700 ? 3 : 5 }, () => document.createElement("div"));
  images.forEach((img, i) => columns[i % columns.length].append(img));
  // Too few pictures would leave holes, so each column repeats its own.
  columns.forEach((column) => [...column.children].forEach((img) => { const copy = img.cloneNode(); copy.alt = ""; column.append(copy); }));
  plane.replaceChildren(...columns);
  plane.classList.add("df-ready");
  scrolled.push(() => {
    const box = host.getBoundingClientRect();
    const p = clamp((innerHeight - box.top) / (innerHeight + box.height));
    columns.forEach((c, i) => { c.style.translate = `0 ${(i % 2 ? -1 : 1) * (p - 0.5) * 34}%`; });
  });
  host.addEventListener("pointermove", (e) => {
    if (reduced.matches || e.pointerType !== "mouse") return;
    plane.style.setProperty("--df-look", `${(e.clientX / innerWidth - 0.5) * 12}deg`);
  });
}

// .df-glass or [data-df-glass]: a frosted pane whose highlight follows the pointer.
for (const pane of document.querySelectorAll("[data-df-glass]")) {
  pane.addEventListener("pointermove", (e) => {
    const box = pane.getBoundingClientRect();
    pane.style.setProperty("--df-gx", `${((e.clientX - box.left) / box.width) * 100}%`);
    pane.style.setProperty("--df-gy", `${((e.clientY - box.top) / box.height) * 100}%`);
  });
}

// [data-df-lightning]: branching bolts on hover, press, and now and then. Thin lines, never a screen flash.
for (const host of document.querySelectorAll("[data-df-lightning]")) {
  const canvas = document.createElement("canvas");
  canvas.className = "df-bolts";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const pen = canvas.getContext("2d");
  const colour = getComputedStyle(host).getPropertyValue("--df-bolt").trim() || "#9fd8ff";
  let life = 0, last = 0, paths = [], visible = false;
  const bolt = (x1, y1, x2, y2, spread, out, width) => {
    if (spread < 6) { out.push([x1, y1, x2, y2, width]); return; }
    const mx = (x1 + x2) / 2 + (Math.random() - 0.5) * spread, my = (y1 + y2) / 2 + (Math.random() - 0.5) * spread;
    bolt(x1, y1, mx, my, spread / 2, out, width);
    bolt(mx, my, x2, y2, spread / 2, out, width);
    if (Math.random() < 0.18 && width > 1) bolt(mx, my, mx + (mx - x1) * 0.8, my + Math.abs(my - y1), spread / 2, out, width * 0.5);
  };
  const draw = () => {
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.strokeStyle = colour;
    pen.shadowColor = colour;
    pen.shadowBlur = 18;
    pen.globalAlpha = life;
    for (const [x1, y1, x2, y2, w] of paths) { pen.lineWidth = w; pen.beginPath(); pen.moveTo(x1, y1); pen.lineTo(x2, y2); pen.stroke(); }
    life -= 0.05;
    if (life > 0) requestAnimationFrame(draw); else pen.clearRect(0, 0, canvas.width, canvas.height);
  };
  const strike = (x) => {
    const now = performance.now();
    // At most two strikes a second, so it can never strobe.
    if (reduced.matches || now - last < 500) return;
    last = now;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    paths = [];
    bolt(x + (Math.random() - 0.5) * 200, 0, x, canvas.height, canvas.height / 3, paths, 2.6);
    const running = life > 0;
    life = 1;
    if (!running) requestAnimationFrame(draw);
  };
  host.addEventListener("pointermove", (e) => strike(e.clientX - host.getBoundingClientRect().left));
  host.addEventListener("pointerdown", (e) => strike(e.clientX - host.getBoundingClientRect().left));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(host);
  setInterval(() => { if (visible && !document.hidden) strike(Math.random() * host.clientWidth); }, 2200);
}

addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
queue();

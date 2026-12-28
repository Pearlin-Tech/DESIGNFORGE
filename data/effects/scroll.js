// Scroll-linked effects. Each element gets --df-p from 0 to 1 and reverses with the scroll.
//   data-df-zoom    tall section; its sticky child zooms through  (hero zoom)
//   data-df-reveal  circle opens over the element                 (circle reveal)
//   data-df-rise    picture or heading wipes into view
//   data-df-film    a video plays with the scroll                 (scroll film)
//   data-df-words   words light up as you read
//   data-df-side    vertical scroll moves a row sideways
//   data-df-marquee rows drift faster while scrolling
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (n) => Math.min(1, Math.max(0, n));

for (const block of document.querySelectorAll("[data-df-words]")) {
  const words = block.textContent.trim().split(/\s+/);
  block.textContent = "";
  for (const word of words) {
    const span = document.createElement("span");
    span.textContent = `${word} `;
    block.append(span);
  }
}

const items = [...document.querySelectorAll("[data-df-zoom],[data-df-film],[data-df-rise],[data-df-reveal],[data-df-words],[data-df-side],[data-df-marquee]")];
let queued = false;
let last = scrollY;

function update() {
  queued = false;
  const speed = Math.min(1, Math.abs(scrollY - last) / 80);
  last = scrollY;
  if (reduced.matches) return;
  // The last screen cannot scroll further, so finish whatever it holds.
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
  for (const el of items) {
    const box = el.getBoundingClientRect();
    const pinned = el.matches("[data-df-zoom],[data-df-side],[data-df-film]");
    const p = clamp(pinned ? -box.top / Math.max(1, box.height - innerHeight)
      : atEnd ? 1 : (innerHeight - box.top) / (innerHeight * (el.matches("[data-df-rise]") ? 0.45 : 0.75)));
    el.style.setProperty("--df-p", p.toFixed(4));
    if (el.matches("[data-df-words]")) {
      [...el.children].forEach((w, i, all) => w.classList.toggle("df-lit", i < p * all.length));
    }
    if (el.matches("[data-df-film]")) {
      const film = el.querySelector("video");
      if (film?.duration && !film.seeking) film.currentTime = p * (film.duration - 0.05);
    }
    if (el.matches("[data-df-side]")) {
      const row = el.querySelector("ul");
      if (row) row.style.translate = `${-p * Math.max(0, row.scrollWidth - row.parentElement.clientWidth)}px 0`;
    }
    if (el.matches("[data-df-marquee]")) {
      [...el.children].forEach((row, i) => {
        row.style.translate = `${(i % 2 ? 1 : -1) * (scrollY * 0.25) - (i % 2 ? row.scrollWidth / 2 : 0)}px 0`;
        row.style.rotate = `${speed * (i % 2 ? 1 : -1)}deg`;
      });
    }
  }
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
queue();

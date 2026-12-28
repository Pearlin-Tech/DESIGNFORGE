// [data-df-curve]: the line of text bends along a path and travels with the scroll.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const NS = "http://www.w3.org/2000/svg";

document.querySelectorAll("[data-df-curve]").forEach((host, i) => {
  const text = host.textContent.trim();
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1000 300");
  svg.setAttribute("aria-label", text);
  svg.setAttribute("role", "img");
  svg.innerHTML = `<path id="df-curve-${i}" d="${host.dataset.dfCurve || "M-200 230 C 150 20, 450 300, 700 130 S 1100 60, 1300 190"}" fill="none"/>`
    + `<text><textPath href="#df-curve-${i}"></textPath></text>`;
  const along = svg.querySelector("textPath");
  along.textContent = `${text} \u2726 `.repeat(3);
  host.textContent = "";
  host.append(svg);
  const move = () => {
    const box = host.getBoundingClientRect();
    if (reduced.matches || box.bottom < 0 || box.top > innerHeight) return;
    along.setAttribute("startOffset", `${-((innerHeight - box.top) / (innerHeight + box.height)) * 35}%`);
  };
  addEventListener("scroll", move, { passive: true });
  move();
});

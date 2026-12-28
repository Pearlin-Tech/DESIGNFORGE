// Measures whether a finished page moves, reacts and holds together. Used by `proof`;
// it can also be pasted into any browser tool.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const all = [...document.querySelectorAll("body *")].slice(0, 2500);
  const snap = () => all.map((el) => {
    const s = getComputedStyle(el);
    return [s.transform, s.translate, s.scale, s.opacity, s.clipPath, s.backgroundColor].join();
  });
  const shown = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
  const jump = (y) => scrollTo({ top: y, behavior: "instant" });
  jump(0);
  await wait(700);
  const tops = all.map((el) => el.getBoundingClientRect());
  const before = snap();
  const tall = document.documentElement.scrollHeight;
  const moved = new Set();
  for (const part of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
    jump((tall - innerHeight) * part);
    await wait(320);
    snap().forEach((v, i) => { if (v !== before[i]) moved.add(i); });
  }
  jump(0);
  // Which screens of the page contain something that moves (or plays)?
  const screens = Math.max(1, Math.round(tall / innerHeight));
  const alive = new Set();
  all.forEach((el, i) => {
    if (!moved.has(i) && !el.matches("canvas, video")) return;
    const top = Math.max(0, tops[i].top), end = Math.min(tall - 1, tops[i].bottom);
    for (let b = Math.floor(top / innerHeight); b <= Math.floor(end / innerHeight) && b < screens; b++) alive.add(b);
  });
  let hoverRules = 0, reducedMotion = false;
  const walk = (rules) => {
    for (const r of rules) {
      if (r.selectorText?.includes(":hover")) hoverRules += 1;
      if (r.conditionText?.includes("prefers-reduced-motion")) reducedMotion = true;
      if (r.cssRules) walk(r.cssRules);
    }
  };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch { /* cross-origin */ } }
  const emptyControls = [...document.querySelectorAll("button, a")].filter((el) => shown(el) && !el.innerText.trim()
    && ![...el.querySelectorAll("img, svg, canvas, video")].some((m) => m.getBoundingClientRect().width >= 8)).length;
  const heads = [...document.querySelectorAll("h1, h2")].filter(shown).map((h) => parseFloat(getComputedStyle(h).fontSize));
  const pictures = [...document.images];
  return {
    width: innerWidth, screens, movedOnScroll: moved.size, liveScreens: alive.size, hoverRules, reducedMotion, emptyControls,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
    biggestHeadingVw: heads.length ? +(Math.max(...heads) / innerWidth * 100).toFixed(1) : 0,
    media: document.querySelectorAll("canvas, video").length, images: pictures.filter(shown).length,
    brokenImages: pictures.filter((i) => i.currentSrc && i.complete && !i.naturalWidth).length,
    unfilled: document.querySelectorAll("[data-df-slot], [data-df-alt]").length,
  };
})()

// Run in a browser tool on a live reference site. Returns measured design facts, no page copy or assets.
(() => {
  const top = (map, n) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
  const add = (map, key, weight = 1) => key && map.set(key, (map.get(key) || 0) + weight);
  const backgrounds = new Map(), inks = new Map(), fonts = new Map(), transitions = new Map(), animations = new Map();
  let sticky = 0;
  for (const el of [...document.querySelectorAll("body, body *")].slice(0, 2500)) {
    const s = getComputedStyle(el), box = el.getBoundingClientRect();
    if (s.backgroundColor !== "rgba(0, 0, 0, 0)") add(backgrounds, s.backgroundColor, box.width * box.height);
    if (el.childNodes[0]?.nodeType === 3 && el.textContent.trim()) {
      add(inks, s.color);
      add(fonts, `${s.fontFamily.split(",")[0].replace(/["']/g, "")} ${s.fontWeight}`);
    }
    if (s.position === "sticky") sticky += 1;
    if (s.transitionDuration !== "0s") add(transitions, `${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}`);
    if (s.animationName !== "none") add(animations, `${s.animationName} ${s.animationDuration}`);
  }
  const hover = [];
  let unreadableSheets = 0;
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText?.includes(":hover") && hover.length < 12) hover.push(rule.cssText.slice(0, 160));
      else if (rule.cssRules) walk(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) {
    try { walk(sheet.cssRules); } catch { unreadableSheets += 1; }
  }
  const sources = [...document.scripts].map((s) => s.src).join(" ");
  const libraries = Object.entries({
    gsap: !!window.gsap || /gsap/i.test(sources),
    scrollTrigger: !!window.ScrollTrigger || /scrolltrigger/i.test(sources),
    lenis: !!window.lenis || !!window.Lenis || !!document.querySelector("html.lenis"),
    three: !!window.__THREE__ || /three(\.module|\.min)?\.js/i.test(sources),
    spline: !!document.querySelector("spline-viewer") || /spline/i.test(sources),
    webflow: !!document.documentElement.dataset.wfPage,
    next: !!window.__NEXT_DATA__ || !!window.next,
  }).filter(([, seen]) => seen).map(([name]) => name);
  const heading = document.querySelector("h1");
  return {
    url: location.href,
    backgrounds: top(backgrounds, 5),
    textColors: top(inks, 4),
    fonts: top(fonts, 5),
    h1: heading && { size: getComputedStyle(heading).fontSize, lineHeight: getComputedStyle(heading).lineHeight,
      tracking: getComputedStyle(heading).letterSpacing },
    transitions: top(transitions, 8),
    animations: top(animations, 8),
    hoverRules: hover,
    unreadableSheets,
    stickyElements: sticky,
    canvases: document.querySelectorAll("canvas").length,
    videos: document.querySelectorAll("video").length,
    screensTall: +(document.documentElement.scrollHeight / innerHeight).toFixed(1),
    libraries,
  };
})()

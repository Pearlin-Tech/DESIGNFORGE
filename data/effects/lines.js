// [data-df-lines]: lines rise in one by one. Author lines as <span> children.
for (const block of document.querySelectorAll("[data-df-lines]")) {
  [...block.children].forEach((line, i) => line.style.setProperty("--df-i", i));
  new IntersectionObserver(([entry], io) => {
    if (entry.isIntersecting) { block.classList.add("df-in"); io.disconnect(); }
  }, { threshold: 0.3 }).observe(block);
  block.classList.add("df-ready");
}

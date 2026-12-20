(() => {
  const header = document.getElementById("site-header");
  const parallax = document.querySelector("[data-parallax]");
  const revealEl = document.querySelector("[data-scroll-reveal]");
  const dialog = document.getElementById("inquiry-dialog");
  const projectInput = document.getElementById("dialog-project");
  const form = document.getElementById("inquiry-form");
  const statusEl = document.getElementById("dialog-status");
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lastTrigger = null;

  function onScroll() {
    const y = window.scrollY || 0;
    if (header) header.classList.toggle("is-scrolled", y > 48);
    if (parallax && !reduceMotion) {
      const shift = Math.min(y * 0.08, 64);
      parallax.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
    }
    if (revealEl && !reduceMotion) {
      const rect = revealEl.getBoundingClientRect();
      const visible = rect.top < window.innerHeight * 0.88;
      revealEl.classList.toggle("is-revealed", visible);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  document.querySelectorAll("[data-open-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      lastTrigger = btn;
      const project = btn.getAttribute("data-project");
      if (projectInput) projectInput.value = project || "New residential commission";
      if (statusEl) statusEl.textContent = "";
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    });
  });

  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (dialog) dialog.close();
    });
  });

  if (dialog) {
    dialog.addEventListener("close", () => {
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
    });
  }

  if (form && statusEl) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      statusEl.textContent = "Brief recorded locally (demo mode).";
    });
  }
})();

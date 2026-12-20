(() => {
  const parallax = document.querySelector("[data-parallax]");
  const marquee = document.getElementById("marquee-track");
  const filterBtns = [...document.querySelectorAll("[data-filter]")];
  const cards = [...document.querySelectorAll(".work-card")];
  const dialog = document.getElementById("release-dialog");
  const closeBtn = document.getElementById("release-close");
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lastTrigger = null;

  function onScroll() {
    if (reduceMotion) return;
    const y = window.scrollY || 0;
    if (parallax) {
      parallax.style.transform = `translate3d(0, ${Math.min(y * 0.09, 64).toFixed(2)}px, 0)`;
    }
    if (marquee) {
      marquee.style.transform = `translate3d(${(-y * 0.16).toFixed(2)}px, 0, 0)`;
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  function applyFilter(cat) {
    filterBtns.forEach((b) => {
      const active = b.getAttribute("data-filter") === cat;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    cards.forEach((card) => {
      const match = cat === "all" || card.getAttribute("data-category") === cat;
      card.hidden = !match;
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.getAttribute("data-filter") || "all";
      filterBtns.forEach((b) => {
        const active = b.getAttribute("data-filter") === cat;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (!reduceMotion && typeof document.startViewTransition === "function") {
        try {
          const t = document.startViewTransition(() => applyFilter(cat));
          if (t && t.ready) t.ready.catch(() => {});
          if (t && t.finished) t.finished.catch(() => {});
        } catch {
          applyFilter(cat);
        }
      } else {
        applyFilter(cat);
      }
    });
  });

  cards.forEach((card) => {
    const openBtn = card.querySelector(".card-open");
    if (!openBtn || !dialog) return;
    openBtn.addEventListener("click", () => {
      lastTrigger = openBtn;
      document.getElementById("release-meta").textContent = card.getAttribute("data-meta") || "";
      document.getElementById("release-title").textContent = card.getAttribute("data-title") || "";
      document.getElementById("release-summary").textContent = card.getAttribute("data-summary") || "";
      const img = document.getElementById("release-img");
      if (img) img.setAttribute("src", card.getAttribute("data-img") || "");
      dialog.showModal();
    });
  });

  if (closeBtn && dialog) {
    closeBtn.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
    });
  }
})();

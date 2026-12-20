(() => {
  const header = document.getElementById("site-header");
  const parallax = document.querySelector("[data-parallax]");
  const plates = [...document.querySelectorAll(".chapter-plate")];
  const chapters = [...document.querySelectorAll(".chapter-block")];
  const counter = document.getElementById("plate-counter");
  const reduceMedia = window.matchMedia("(prefers-reduced-motion: reduce)");

  function onScroll() {
    const y = window.scrollY;
    if (header) header.classList.toggle("is-scrolled", y > 80);
    if (parallax && !reduceMedia.matches && y < window.innerHeight * 1.2) {
      const pct = Math.min(6, (y / window.innerHeight) * 6);
      parallax.style.transform = `translate3d(0, ${pct}%, 0)`;
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if ("IntersectionObserver" in window && chapters.length && plates.length) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const idx = entry.target.getAttribute("data-chapter");
          if (idx === null) continue;
          plates.forEach((p) => p.classList.toggle("is-active", p.getAttribute("data-plate") === idx));
          chapters.forEach((c) => c.classList.toggle("is-active", c.getAttribute("data-chapter") === idx));
          if (counter) counter.textContent = `0${Number(idx) + 1} / 0${plates.length}`;
        }
      },
      { threshold: 0.45 },
    );
    chapters.forEach((c) => io.observe(c));
  }

  // Inquiry dialog
  const dialog = document.getElementById("booking-dialog");
  const form = document.getElementById("booking-form");
  const roomSel = document.getElementById("booking-room");
  const inEl = document.getElementById("booking-checkin");
  const outEl = document.getElementById("booking-checkout");
  const statusEl = document.getElementById("booking-status");
  let lastTrigger = null;

  function seedDates() {
    if (!inEl || !outEl || (inEl.value && outEl.value)) return;
    const s = new Date();
    s.setDate(s.getDate() + 21);
    const e = new Date(s);
    e.setDate(s.getDate() + 3);
    inEl.value = s.toISOString().slice(0, 10);
    outEl.value = e.toISOString().slice(0, 10);
  }

  document.querySelectorAll("[data-open-booking]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!dialog) return;
      lastTrigger = btn;
      const room = btn.getAttribute("data-room");
      if (room && roomSel) roomSel.value = room;
      seedDates();
      if (statusEl) statusEl.textContent = "";
      dialog.showModal();
    });
  });

  document.querySelectorAll("[data-close-booking]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (dialog && dialog.open) dialog.close();
      if (lastTrigger) lastTrigger.focus();
    });
  });

  if (dialog) {
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) {
        dialog.close();
        if (lastTrigger) lastTrigger.focus();
      }
    });
  }

  if (form && inEl && outEl && statusEl && roomSel) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (outEl.value <= inEl.value) {
        statusEl.textContent = "Departure must follow arrival.";
        return;
      }
      statusEl.textContent = `Demo inquiry ready: ${roomSel.value}, ${inEl.value} – ${outEl.value}. No request sent.`;
    });
  }
})();

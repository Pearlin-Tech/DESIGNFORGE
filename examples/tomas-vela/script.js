(() => {
  const PROJECTS = [
    {
      index: "01 / 04",
      title: "Caustic Lens",
      meta: "Optical Study · 2026",
      role: "Art Direction & Frontend",
      discipline: "Optical Interaction",
      outcome: "Interactive lookbook launched for Milan Design Week preview.",
      summary: "Commissioned to frame a series of hand-ground borosilicate vessels without heavy visual clutter. Centered optical plates rest against matte charcoal slate so refraction patterns carry the entire narrative across desktop and mobile.",
      image: "assets/plate-lens.jpg",
      alt: "Frosted cylindrical glass lens casting concentric silver-amber caustic rings on dark charcoal slate",
    },
    {
      index: "02 / 04",
      title: "Obsidian Arc",
      meta: "Motion System · 2026",
      role: "Lead Creative Developer",
      discipline: "Creative Engineering",
      outcome: "Shared component vocabulary adopted across 3 studio launches.",
      summary: "A calm motion and interface language built for an architectural hardware studio. Smoked glass curves and disciplined typographic rhythm keep dense specification pages effortless to browse under both pointer and keyboard navigation.",
      image: "assets/plate-ribbon.jpg",
      alt: "Smoked frosted glass ribbon intersecting a brushed obsidian aluminum curve",
    },
    {
      index: "03 / 04",
      title: "Signal Field",
      meta: "Interactive Study · 2025",
      role: "Interaction Design & Code",
      discipline: "Spatial Choreography",
      outcome: "Featured as an independent studio prototype with zero-jank mobile fallback.",
      summary: "Translucent slate-blue contour planes respond gently to browsing cadence, giving an abstract acoustic installation an immediate sense of depth while remaining calm and legible on small screens.",
      image: "assets/plate-signal.jpg",
      alt: "Translucent slate-blue glass contour planes forming subtle waveform ridges",
    },
    {
      index: "04 / 04",
      title: "Harbor Almanac",
      meta: "Editorial Archive · 2025",
      role: "Design & Implementation",
      discipline: "Editorial Design",
      outcome: "Long-form archive organizing 40+ maritime essays and photographic plates.",
      summary: "An unhurried digital monograph shaped around stepped basalt planes and low-glare dawn lighting. Quiet hierarchy invites extended reading without distracting widgets or persistent banners.",
      image: "assets/plate-almanac.jpg",
      alt: "Stepped dark basalt planes with soft dawn glow along a quiet horizon",
    },
  ];

  const root = document.documentElement;
  const viewBtns = [...document.querySelectorAll("[data-view]")];
  const viewPanels = [...document.querySelectorAll("[data-view-panel]")];
  const projectRows = [...document.querySelectorAll(".project-row")];
  const previewImg = document.getElementById("hover-preview-img");
  const previewTitle = document.getElementById("preview-title");
  const previewMeta = document.getElementById("preview-meta");
  const previewOpen = document.getElementById("preview-open");

  const cards = [...document.querySelectorAll(".orbit-card")];
  const activeIdxEl = document.getElementById("active-index");
  const activeTitleEl = document.getElementById("active-title");
  const activeMetaEl = document.getElementById("active-meta");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const openBtn = document.getElementById("open-active");
  const motionToggle = document.getElementById("motion-toggle");
  const dialog = document.getElementById("study-dialog");
  const dialogClose = document.getElementById("dialog-close");

  let active = 0;
  let currentView = "index";
  let wheelLock = false;
  let lastTrigger = null;

  function isMobileStack() {
    return window.innerWidth <= 900;
  }

  function updatePreview(idx) {
    const p = PROJECTS[idx];
    projectRows.forEach((r, i) => r.classList.toggle("is-previewed", i === idx));
    if (previewImg) {
      previewImg.setAttribute("src", p.image);
      previewImg.setAttribute("alt", p.alt);
    }
    if (previewTitle) previewTitle.textContent = p.title;
    if (previewMeta) previewMeta.textContent = p.meta;
  }

  function layoutOrbit() {
    const count = PROJECTS.length;
    const rx = Math.min(window.innerWidth * 0.34, 410);
    const ry = Math.min(window.innerHeight * 0.24, 200);

    cards.forEach((card, i) => {
      const offset = (i - active + count) % count;
      card.classList.toggle("is-active", i === active);
      card.setAttribute("aria-pressed", String(i === active));
      if (isMobileStack()) {
        card.style.transform = "";
        card.style.opacity = "1";
        return;
      }
      const angleDeg = offset * (360 / count) - 38;
      const rad = (angleDeg * Math.PI) / 180;
      const x = Math.round(Math.cos(rad) * rx);
      const y = Math.round(Math.sin(rad) * ry);
      const scale = i === active ? 1.12 : 0.84;
      const opacity = i === active ? 1 : 0.62;
      card.style.transform = `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      card.style.opacity = String(opacity);
      card.style.zIndex = i === active ? "12" : "8";
    });

    const p = PROJECTS[active];
    const readout = document.querySelector(".center-readout");
    if (readout && root.dataset.reduceMotion !== "true") {
      readout.classList.add("is-swapping");
      setTimeout(() => readout.classList.remove("is-swapping"), 160);
    }
    if (activeIdxEl) activeIdxEl.textContent = p.index;
    if (activeTitleEl) activeTitleEl.textContent = p.title;
    if (activeMetaEl) activeMetaEl.textContent = p.meta;
  }

  function setActive(nextIdx) {
    active = ((nextIdx % PROJECTS.length) + PROJECTS.length) % PROJECTS.length;
    updatePreview(active);
    layoutOrbit();
  }

  function switchView(next) {
    currentView = next;
    const apply = () => {
      viewBtns.forEach((b) => {
        const isOn = b.getAttribute("data-view") === next;
        b.classList.toggle("is-active", isOn);
        b.setAttribute("aria-pressed", String(isOn));
      });
      viewPanels.forEach((panel) => {
        panel.hidden = panel.getAttribute("data-view-panel") !== next;
      });
      if (next === "orbit") layoutOrbit();
    };
    if (root.dataset.reduceMotion !== "true" && typeof document.startViewTransition === "function") {
      try {
        const t = document.startViewTransition(apply);
        if (t && t.ready) t.ready.catch(() => {});
        if (t && t.finished) t.finished.catch(() => {});
      } catch {
        apply();
      }
    } else {
      apply();
    }
  }

  function openStudy(idx, trigger) {
    if (!dialog) return;
    const p = PROJECTS[idx];
    lastTrigger = trigger || openBtn || previewOpen;
    document.getElementById("dialog-meta").textContent = p.meta;
    document.getElementById("dialog-title").textContent = p.title;
    document.getElementById("dialog-summary").textContent = p.summary;
    document.getElementById("dialog-role").textContent = p.role;
    document.getElementById("dialog-discipline").textContent = p.discipline;
    document.getElementById("dialog-outcome").textContent = p.outcome;
    const img = document.getElementById("dialog-img");
    if (img) {
      img.setAttribute("src", p.image);
      img.setAttribute("alt", p.alt);
    }
    dialog.showModal();
  }

  viewBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.getAttribute("data-view") || "index"));
  });

  projectRows.forEach((row, i) => {
    row.addEventListener("mouseenter", () => setActive(i));
    row.addEventListener("focus", () => setActive(i));
    row.addEventListener("click", () => openStudy(i, row));
  });

  if (previewOpen) previewOpen.addEventListener("click", () => openStudy(active, previewOpen));

  cards.forEach((card, i) => {
    card.addEventListener("click", () => {
      if (i === active) openStudy(i, card);
      else setActive(i);
    });
  });

  if (prevBtn) prevBtn.addEventListener("click", () => setActive(active - 1));
  if (nextBtn) nextBtn.addEventListener("click", () => setActive(active + 1));
  if (openBtn) openBtn.addEventListener("click", () => openStudy(active, openBtn));

  if (dialogClose && dialog) {
    dialogClose.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      if (lastTrigger) lastTrigger.focus();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (currentView !== "orbit" || (dialog && dialog.open)) return;
    if (e.key === "ArrowRight") setActive(active + 1);
    if (e.key === "ArrowLeft") setActive(active - 1);
  });

  window.addEventListener(
    "wheel",
    (e) => {
      if (currentView !== "orbit" || isMobileStack() || (dialog && dialog.open) || wheelLock) return;
      if (Math.abs(e.deltaY) < 20 && Math.abs(e.deltaX) < 20) return;
      wheelLock = true;
      setActive(active + (e.deltaY + e.deltaX > 0 ? 1 : -1));
      setTimeout(() => {
        wheelLock = false;
      }, 420);
    },
    { passive: true },
  );

  if (motionToggle) {
    motionToggle.addEventListener("click", () => {
      const next = root.dataset.reduceMotion !== "true";
      root.dataset.reduceMotion = next ? "true" : "false";
      motionToggle.setAttribute("aria-pressed", String(next));
      motionToggle.textContent = next ? "Motion reduced" : "Reduce motion";
    });
  }

  const dialogInquire = document.getElementById("dialog-inquire");
  if (dialogInquire && dialog) {
    dialogInquire.addEventListener("click", () => {
      dialog.close();
    });
  }

  const contactForm = document.getElementById("contact-form");
  const contactStatus = document.getElementById("contact-status");
  if (contactForm && contactStatus) {
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("contact-name");
      const sender = nameInput && nameInput.value.trim() ? nameInput.value.trim() : "there";
      contactStatus.textContent = `Thanks, ${sender} — inquiry recorded locally (demo mode).`;
      contactForm.reset();
    });
  }

  window.addEventListener("resize", layoutOrbit, { passive: true });
  updatePreview(0);
  layoutOrbit();
})();

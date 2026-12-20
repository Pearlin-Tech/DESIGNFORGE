(() => {
  const WORKS = [
    {
      title: "Refraction OS",
      meta: "Motion System · 2026",
      role: "Direction & Engineering",
      outcome: "Shared token and transition vocabulary rolled out across 4 product surfaces.",
      summary: "Designed an optical motion grammar built around calm luminance shifts, crisp focus states, and instant reduced-motion parity.",
      img: "assets/hero-prism.jpg",
      alt: "Graphite monoliths and translucent prism refraction study",
    },
    {
      title: "Kinetic Rings",
      meta: "Industrial Study · 2026",
      role: "Art Direction & Interactive Study",
      outcome: "Interactive launch centerpiece paired with a matched static poster fallback.",
      summary: "Precision brushed aluminum rings mapped to a lightweight real-time projection with full keyboard and touch tilt support.",
      img: "assets/study-rings.jpg",
      alt: "Precision brushed aluminum kinetic rings suspended over matte slate basalt",
    },
    {
      title: "Monolith Index",
      meta: "Web Flagship · 2025",
      role: "Design & Frontend Build",
      outcome: "Replaced fragmented PDF decks with a single scannable project archive.",
      summary: "A disciplined dark-studio flagship using hover and keyboard-focus preview plates to accelerate creative director reviews.",
      img: "assets/hero-prism.jpg",
      alt: "Sculptural graphite monoliths study",
    },
    {
      title: "Basalt Archive",
      meta: "Interactive Archive · 2025",
      role: "System Design & QA",
      outcome: "Cataloged 30+ hardware experiments with fast accessible dialog previews.",
      summary: "High-contrast slate archive engineered for effortless scanning across desktop monitors and narrow mobile screens.",
      img: "assets/study-rings.jpg",
      alt: "Slate basalt and brushed aluminum studio still life",
    },
  ];

  const root = document.documentElement;
  const parallax = document.querySelector("[data-parallax]");
  const workBand = document.querySelector("[data-surface-band]");
  const rows = [...document.querySelectorAll(".work-row")];
  const previewImg = document.getElementById("preview-img");
  const previewTitle = document.getElementById("preview-title");
  const previewMeta = document.getElementById("preview-meta");
  const openBtn = document.getElementById("open-case-btn");
  const dialog = document.getElementById("case-dialog");
  const closeBtn = document.getElementById("dialog-close");
  const motionToggle = document.getElementById("motion-toggle");
  const staticStudyToggle = document.getElementById("static-study-toggle");
  const studyStage = document.getElementById("study-stage");
  const studyStatus = document.getElementById("study-status");
  const tiltLeft = document.getElementById("tilt-left");
  const tiltRight = document.getElementById("tilt-right");
  const canvas = document.getElementById("prism-canvas");
  const form = document.getElementById("contact-form");
  const statusEl = document.getElementById("contact-status");

  let activeIdx = 0;
  let lastTrigger = null;
  let userReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let userStaticStudy = false;
  let angleY = 0.45;
  let angleX = 0.25;
  let inView = true;

  function onScroll() {
    const y = window.scrollY || 0;
    if (parallax && !userReduced) {
      parallax.style.transform = `translate3d(0, ${Math.min(y * 0.07, 56).toFixed(2)}px, 0)`;
    }
    if (workBand) {
      const rect = workBand.getBoundingClientRect();
      workBand.classList.toggle("is-shifted", rect.top < window.innerHeight * 0.6);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  function selectWork(idx) {
    activeIdx = idx;
    const item = WORKS[idx];
    rows.forEach((r, i) => r.classList.toggle("is-active", i === idx));
    if (previewImg) {
      previewImg.setAttribute("src", item.img);
      previewImg.setAttribute("alt", item.alt);
    }
    if (previewTitle) previewTitle.textContent = item.title;
    if (previewMeta) previewMeta.textContent = item.meta;
  }

  function openCase(idx, trigger) {
    if (!dialog) return;
    const item = WORKS[idx];
    lastTrigger = trigger || openBtn;
    document.getElementById("dialog-meta").textContent = item.meta;
    document.getElementById("dialog-title").textContent = item.title;
    document.getElementById("dialog-summary").textContent = item.summary;
    document.getElementById("dialog-role").textContent = item.role;
    document.getElementById("dialog-outcome").textContent = item.outcome;
    const img = document.getElementById("dialog-img");
    if (img) img.setAttribute("src", item.img);
    dialog.showModal();
  }

  rows.forEach((row, i) => {
    row.addEventListener("mouseenter", () => selectWork(i));
    row.addEventListener("focus", () => selectWork(i));
    row.addEventListener("click", () => {
      if (activeIdx === i) openCase(i, row);
      else selectWork(i);
    });
  });

  if (openBtn) openBtn.addEventListener("click", () => openCase(activeIdx, openBtn));
  if (closeBtn && dialog) {
    closeBtn.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
    });
  }

  function syncStudyMode() {
    const isStatic = userReduced || userStaticStudy;
    if (studyStage) studyStage.setAttribute("data-study-mode", isStatic ? "static" : "live");
    if (studyStatus) {
      studyStatus.textContent = userReduced
        ? "Static plate · Reduced motion"
        : userStaticStudy
          ? "Static plate · User view"
          : "Interactive projection active";
    }
    if (staticStudyToggle) {
      staticStudyToggle.setAttribute("aria-pressed", String(userStaticStudy));
      staticStudyToggle.textContent = userStaticStudy ? "Live study" : "Static poster";
    }
  }

  if (motionToggle) {
    motionToggle.setAttribute("aria-pressed", String(userReduced));
    motionToggle.addEventListener("click", () => {
      userReduced = !userReduced;
      root.dataset.reduceMotion = userReduced ? "true" : "false";
      motionToggle.setAttribute("aria-pressed", String(userReduced));
      motionToggle.textContent = userReduced ? "Motion reduced" : "Reduce motion";
      syncStudyMode();
    });
  }

  if (staticStudyToggle) {
    staticStudyToggle.addEventListener("click", () => {
      userStaticStudy = !userStaticStudy;
      syncStudyMode();
    });
  }

  if (tiltLeft) tiltLeft.addEventListener("click", () => { angleY -= 0.35; drawRig(); });
  if (tiltRight) tiltRight.addEventListener("click", () => { angleY += 0.35; drawRig(); });

  // Interactive 3D-projected meridian rings on <canvas> (DPR clamped <= 1.5, paused off-screen)
  const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  function drawRig() {
    if (!ctx || !canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 400;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.34;
    const rings = [
      { r: radius * 1.12, tilt: 0.4, color: "rgba(138, 164, 190, 0.55)", width: 1.2 },
      { r: radius * 0.88, tilt: 1.05, color: "rgba(214, 255, 98, 0.78)", width: 1.8 },
      { r: radius * 0.64, tilt: -0.55, color: "rgba(243, 244, 247, 0.5)", width: 1.1 },
    ];

    rings.forEach((ring) => {
      ctx.beginPath();
      const segs = 72;
      for (let i = 0; i <= segs; i++) {
        const t = (i / segs) * Math.PI * 2;
        const x0 = Math.cos(t) * ring.r;
        const y0 = Math.sin(t) * ring.r * Math.cos(ring.tilt + angleX);
        const z0 = Math.sin(t) * ring.r * Math.sin(ring.tilt + angleX);
        const x1 = x0 * Math.cos(angleY) - z0 * Math.sin(angleY);
        const z1 = x0 * Math.sin(angleY) + z0 * Math.cos(angleY);
        const persp = 460 / (460 + z1);
        const sx = cx + x1 * persp;
        const sy = cy + y0 * persp;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width;
      ctx.stroke();
    });
  }

  if (studyStage) {
    studyStage.addEventListener("pointermove", (e) => {
      if (userReduced || userStaticStudy) return;
      const rect = studyStage.getBoundingClientRect();
      angleY = ((e.clientX - rect.left) / rect.width - 0.5) * 2.2;
      angleX = ((e.clientY - rect.top) / rect.height - 0.5) * 1.4;
      drawRig();
    });
    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver((entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      });
      io.observe(studyStage);
    }
  }

  syncStudyMode();
  drawRig();
  function tick() {
    if (!userReduced && !userStaticStudy && inView) {
      angleY += 0.004;
      drawRig();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  if (form && statusEl) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("pc-name");
      const name = nameInput && nameInput.value.trim() ? nameInput.value.trim() : "there";
      statusEl.textContent = `Thanks, ${name} — commission request recorded locally (demo mode).`;
      form.reset();
    });
  }
})();

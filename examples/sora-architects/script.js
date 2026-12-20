(() => {
  const WORKS = [
    {
      title: "Skagen Courtyard House",
      desc: "Low-slung coastal courtyard framed by deep smoked oak eaves and hand-troweled lime walls.",
      img: "assets/hero-courtyard.jpg",
      alt: "Sunlit lime-plaster and oak courtyard house mood study",
    },
    {
      title: "Arashiyama Cedar Study",
      desc: "Intimate reading room pairing carved travertine benches with slatted vertical cedar screens.",
      img: "assets/material-travertine.jpg",
      alt: "Travertine bench and slatted cedar window screen mood study",
    },
    {
      title: "Bornholm Coastal Pavilion",
      desc: "Seasonal gathering pavilion sheltered from North Sea winds by thick honed limestone piers.",
      img: "assets/hero-courtyard.jpg",
      alt: "Coastal pavilion mood study",
    },
    {
      title: "Kamogawa Tea Annex",
      desc: "Compact timber garden annex built with unlacquered hinoki joinery and soft diffused daylight.",
      img: "assets/material-travertine.jpg",
      alt: "Timber interior materiality mood study",
    },
  ];

  const root = document.documentElement;
  const header = document.getElementById("site-header");
  const parallax = document.querySelector("[data-parallax]");
  const band = document.getElementById("philosophy");
  const scrubLines = [...document.querySelectorAll("[data-scrub-line]")];
  const scrubImgs = [...document.querySelectorAll("[data-scrub-img]")];
  const fill = document.getElementById("scrub-progress-fill");
  const caption = document.getElementById("scrub-caption");
  const rows = [...document.querySelectorAll(".ledger-row")];
  const previewImg = document.getElementById("work-preview-img");
  const previewTitle = document.getElementById("work-preview-title");
  const previewDesc = document.getElementById("work-preview-desc");
  const form = document.getElementById("inquiry-form");
  const statusEl = document.getElementById("inquiry-status");

  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  if (!reduceMotion && window.innerWidth > 900) {
    root.classList.add("has-scrub-js");
  }

  function updateScroll() {
    const y = window.scrollY || 0;
    if (header) header.classList.toggle("is-scrolled", y > 48);

    if (parallax && !reduceMotion) {
      parallax.style.transform = `translate3d(0, ${Math.min(y * 0.06, 54).toFixed(2)}px, 0)`;
    }

    if (!band || reduceMotion || window.innerWidth <= 900) return;
    const rect = band.getBoundingClientRect();
    const total = Math.max(1, band.offsetHeight - window.innerHeight);
    const p = clamp01(-rect.top / total);
    root.dataset.scrubProgress = p.toFixed(3);

    if (fill) fill.style.transform = `scaleX(${p.toFixed(3)})`;
    if (caption) {
      caption.textContent = p < 0.5 ? "Courtyard & eaves · Study 01" : "Travertine & cedar screen · Study 02";
    }

    scrubLines.forEach((line, i) => {
      const start = i * 0.25;
      const local = clamp01((p - start) / 0.28);
      line.style.opacity = (0.22 + local * 0.78).toFixed(3);
      line.style.clipPath = `inset(0 ${Math.round((1 - local) * 18)}% 0 0)`;
    });

    if (scrubImgs[0] && scrubImgs[1]) {
      const mix = clamp01((p - 0.25) / 0.45);
      scrubImgs[0].style.opacity = (1 - mix).toFixed(3);
      scrubImgs[1].style.opacity = mix.toFixed(3);
      scrubImgs[1].style.transform = `scale(${(1.05 - mix * 0.05).toFixed(4)})`;
    }
  }

  window.addEventListener("scroll", updateScroll, { passive: true });
  window.addEventListener("resize", updateScroll, { passive: true });
  updateScroll();

  function selectWork(idx) {
    const item = WORKS[idx];
    if (!item) return;
    rows.forEach((r, i) => r.classList.toggle("is-active", i === idx));
    if (previewImg) {
      previewImg.setAttribute("src", item.img);
      previewImg.setAttribute("alt", item.alt);
    }
    if (previewTitle) previewTitle.textContent = item.title;
    if (previewDesc) previewDesc.textContent = item.desc;
  }

  rows.forEach((row, i) => {
    row.addEventListener("mouseenter", () => selectWork(i));
    row.addEventListener("focus", () => selectWork(i));
    row.addEventListener("click", () => selectWork(i));
  });

  if (form && statusEl) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("sora-name");
      const name = nameInput && nameInput.value.trim() ? nameInput.value.trim() : "there";
      statusEl.textContent = `Thank you, ${name} — inquiry recorded locally (demo mode).`;
      form.reset();
    });
  }
})();

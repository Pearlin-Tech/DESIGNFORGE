(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const heroPlate = document.querySelector("[data-hero-scrub]");
  const scrubBand = document.getElementById("scrub-story");
  const scrubImgs = [...document.querySelectorAll("[data-scrub-img]")];
  const scrubLines = [...document.querySelectorAll("[data-scrub-line]")];
  const scrubFill = document.getElementById("scrub-fill");
  const chapterLabel = document.getElementById("scrub-chapter-label");
  const LABELS = ["Threshold · 01", "Materiality · 02", "Horizon · 03"];

  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  if (!reduceMotion) {
    root.classList.add("has-scrub-js");
  }

  function updateScrub() {
    const y = window.scrollY || 0;
    if (heroPlate && !reduceMotion) {
      heroPlate.style.transform = `translate3d(0, ${(Math.min(y, 900) * 0.08).toFixed(2)}px, 0) scale(${(1 + Math.min(y, 900) * 0.00006).toFixed(4)})`;
    }
    if (!scrubBand || reduceMotion) return;

    const rect = scrubBand.getBoundingClientRect();
    const total = Math.max(1, scrubBand.offsetHeight - window.innerHeight);
    const p = clamp01(-rect.top / total);
    root.dataset.scrubProgress = p.toFixed(3);

    if (scrubFill) scrubFill.style.transform = `scaleX(${p.toFixed(3)})`;
    const activeIdx = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
    if (chapterLabel) chapterLabel.textContent = LABELS[activeIdx];

    scrubImgs.forEach((img, i) => {
      const center = (i + 0.5) / scrubImgs.length;
      const dist = Math.abs(p - center);
      const op = clamp01(1 - dist * 2.8);
      const scale = 1.08 - p * 0.06;
      img.style.opacity = op.toFixed(3);
      img.style.transform = `scale(${scale.toFixed(4)})`;
    });

    scrubLines.forEach((line, i) => {
      const start = i * 0.28;
      const local = clamp01((p - start) / 0.24);
      const insetRight = Math.round((1 - local) * 100);
      line.style.opacity = (0.28 + local * 0.72).toFixed(3);
      line.style.transform = `translate3d(0, ${((1 - local) * 14).toFixed(2)}px, 0)`;
      line.style.clipPath = `inset(0 ${insetRight}% 0 0)`;
    });
  }

  window.addEventListener("scroll", updateScrub, { passive: true });
  window.addEventListener("resize", updateScrub, { passive: true });
  updateScrub();

  // Subtle restrained dot-field background (static under reduced motion)
  const canvas = document.getElementById("dot-field");
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext("2d");
    let visible = false;
    let t = 0;

    function draw() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = canvas.clientWidth || 800;
      const h = canvas.clientHeight || 400;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const step = 34;
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const wave = reduceMotion ? 0.25 : 0.22 + 0.18 * Math.sin(x * 0.014 + y * 0.01 + t);
          ctx.fillStyle = `rgba(228, 199, 163, ${wave.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    draw();
    if (!reduceMotion) {
      const io = new IntersectionObserver((entries) => {
        visible = entries[0]?.isIntersecting ?? false;
      });
      io.observe(canvas);
      const tick = () => {
        if (visible) {
          t += 0.02;
          draw();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }
})();

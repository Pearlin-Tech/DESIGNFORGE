(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    document.documentElement.classList.add('js-motion');
  }

  /* ---------------------------------------------------------------
   * Project Dossiers (Concept Studies)
   * --------------------------------------------------------------- */
  const PROJECTS = [
    {
      id: 'casa-leme',
      plate: 'Plate 01 · Concept Study',
      title: 'Casa Leme Pavilion',
      image: 'assets/hero-pavilion.jpg',
      alt: 'Cantilevered limestone and glass pavilion beside a calm reflecting pool (concept study photograph)',
      summary:
        'A horizontal garden pavilion conceived as a shaded threshold between pine dunes and a still reflecting basin. A thin cantilevered limestone slab frames uninterrupted floor-to-ceiling glazing, softening late-afternoon glare while mirroring water light deep into the living volume.',
      specs: [
        ['Typology', 'Private Residence'],
        ['Location', 'Comporta, Portugal'],
        ['Area', '480 m²'],
        ['Year', '2025 (Concept)'],
        ['Materiality', 'Honed limestone, clear glazing, plaster soffit'],
        ['Status', 'Concept Study']
      ]
    },
    {
      id: 'terracotta-house',
      plate: 'Plate 02 · Concept Study',
      title: 'Terracotta House',
      image: 'assets/project-terracotta.jpg',
      alt: 'Curved terracotta and sandstone commercial studio facade with dark mullions (concept study photograph)',
      summary:
        'An adaptive commercial studio and gallery facade balancing monumental curved masonry with recessed patinated-bronze apertures. Deep vertical piers modulate harsh southern sun into calm, even interior daylight across four studio floors.',
      specs: [
        ['Typology', 'Commercial & Adaptive Reuse'],
        ['Location', 'Lisbon, Portugal'],
        ['Area', '1,420 m²'],
        ['Year', '2024 (Concept)'],
        ['Materiality', 'Sandstone, terracotta clay, dark bronze'],
        ['Status', 'Concept Study']
      ]
    },
    {
      id: 'nordhavn-kunsthalle',
      plate: 'Plate 03 · Concept Study',
      title: 'Nordhavn Kunsthalle',
      image: 'assets/project-library.jpg',
      alt: 'Minimalist exhibition gallery interior with louvered skylight and concrete floor (concept study photograph)',
      summary:
        'A quiet public exhibition hall and reading room organized under a long linear louvered skylight. Diffused northern light washes across matte lime-plaster walls and a troweled concrete floor, letting sculptural and archival works breathe without glare.',
      specs: [
        ['Typology', 'Cultural & Civic'],
        ['Location', 'Copenhagen, Denmark'],
        ['Area', '2,650 m²'],
        ['Year', '2025 (Concept)'],
        ['Materiality', 'Troweled concrete, lime plaster, steel louvers'],
        ['Status', 'Concept Study']
      ]
    },
    {
      id: 'villa-cascais',
      plate: 'Plate 04 · Concept Study',
      title: 'Villa Cascais',
      image: 'assets/project-villa.jpg',
      alt: 'Modernist pale stone villa with stacked volumes and courtyard water basin (concept study photograph)',
      summary:
        'Stacked pale-stone volumes step back from the Atlantic breeze to enclose a sheltered water court. Crisp glass balustrades and deep recessed frames preserve privacy along the street edge while opening panoramic sky views from the upper terrace.',
      specs: [
        ['Typology', 'Private Residence'],
        ['Location', 'Estoril Coast, Portugal'],
        ['Area', '640 m²'],
        ['Year', '2024 (Concept)'],
        ['Materiality', 'Ashlar pale stone, dark aluminum, laminated glass'],
        ['Status', 'Concept Study']
      ]
    }
  ];

  /* ---------------------------------------------------------------
   * Header Scroll State & Progress Hairline
   * --------------------------------------------------------------- */
  const header = document.getElementById('site-header');
  const progressBar = document.getElementById('scroll-progress-bar');
  const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));
  let ticking = false;

  function updateScrollEffects() {
    const scrollY = window.scrollY || window.pageYOffset;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    if (header) {
      header.classList.toggle('is-scrolled', scrollY > 48);
    }

    if (progressBar) {
      const ratio = Math.min(1, Math.max(0, scrollY / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    if (!prefersReducedMotion && parallaxEls.length > 0) {
      const vh = window.innerHeight;
      for (const el of parallaxEls) {
        const container = el.closest('[data-parallax-container]') || el.parentElement;
        if (!container) continue;
        const rect = container.getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > vh + 120) continue;
        const factor = parseFloat(el.getAttribute('data-parallax')) || 0.08;
        const centerOffset = (rect.top + rect.height / 2 - vh / 2) / vh;
        const shift = Math.max(-44, Math.min(44, -centerOffset * vh * factor));
        el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scale(1.05)`;
      }
    }

    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateScrollEffects);
      ticking = true;
    }
  }, { passive: true });
  window.addEventListener('resize', updateScrollEffects, { passive: true });
  updateScrollEffects();

  /* ---------------------------------------------------------------
   * Scroll-Linked Text Reveals
   * --------------------------------------------------------------- */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      }
    }, { threshold: 0.14, rootMargin: '0px 0px -36px 0px' });

    for (const el of revealEls) {
      observer.observe(el);
    }
  } else {
    for (const el of revealEls) {
      el.classList.add('is-visible');
    }
  }

  /* ---------------------------------------------------------------
   * Mobile Navigation Toggle
   * --------------------------------------------------------------- */
  const menuToggle = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');

  function setMenuOpen(open) {
    if (!menuToggle || !mobileNav || !header) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    mobileNav.hidden = !open;
    header.classList.toggle('is-menu-open', open);
  }

  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', () => {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!expanded);
    });

    for (const link of mobileNav.querySelectorAll('a')) {
      link.addEventListener('click', () => setMenuOpen(false));
    }
  }

  /* ---------------------------------------------------------------
   * Typology Filter Bar
   * --------------------------------------------------------------- */
  const filterBtns = Array.from(document.querySelectorAll('[data-filter]'));
  const projectCards = Array.from(document.querySelectorAll('.project-card'));

  for (const btn of filterBtns) {
    btn.addEventListener('click', () => {
      const filter = btn.getAttribute('data-filter');
      for (const b of filterBtns) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      for (const card of projectCards) {
        const category = card.getAttribute('data-category');
        const show = filter === 'all' || category === filter;
        card.classList.toggle('is-filtered-out', !show);
      }
      updateScrollEffects();
    });
  }

  /* ---------------------------------------------------------------
   * Accessible Case-Study Slide-Over Drawer
   * --------------------------------------------------------------- */
  const drawer = document.getElementById('case-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const drawerClose = document.getElementById('drawer-close');
  const drawerPrev = document.getElementById('drawer-prev');
  const drawerNext = document.getElementById('drawer-next');
  const drawerIndex = document.getElementById('drawer-index');
  const drawerImg = document.getElementById('drawer-img');
  const drawerTitle = document.getElementById('drawer-title');
  const drawerSummary = document.getElementById('drawer-summary');
  const drawerSpecs = document.getElementById('drawer-specs');

  let activeProjectIdx = 0;
  let lastTriggerEl = null;

  function renderProject(idx) {
    const project = PROJECTS[idx];
    if (!project) return;
    activeProjectIdx = idx;
    drawerIndex.textContent = project.plate;
    drawerImg.src = project.image;
    drawerImg.alt = project.alt;
    drawerTitle.textContent = project.title;
    drawerSummary.textContent = project.summary;
    drawerSpecs.innerHTML = '';

    for (const [label, value] of project.specs) {
      const row = document.createElement('div');
      row.className = 'spec-row';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      row.append(dt, dd);
      drawerSpecs.appendChild(row);
    }
  }

  function openDrawer(projectId, triggerEl) {
    const idx = PROJECTS.findIndex((p) => p.id === projectId);
    if (idx === -1 || !drawer || !backdrop) return;
    lastTriggerEl = triggerEl || document.activeElement;
    renderProject(idx);
    drawer.hidden = false;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    drawerClose.focus();
  }

  function closeDrawer() {
    if (!drawer || !backdrop || drawer.hidden) return;
    drawer.hidden = true;
    backdrop.hidden = true;
    document.body.style.overflow = '';
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
  }

  for (const trigger of document.querySelectorAll('[data-open-project]')) {
    trigger.addEventListener('click', () => {
      openDrawer(trigger.getAttribute('data-open-project'), trigger);
    });
  }

  if (drawerClose) drawerClose.addEventListener('click', closeDrawer);
  if (backdrop) backdrop.addEventListener('click', closeDrawer);
  if (drawerPrev) {
    drawerPrev.addEventListener('click', () => {
      renderProject((activeProjectIdx - 1 + PROJECTS.length) % PROJECTS.length);
    });
  }
  if (drawerNext) {
    drawerNext.addEventListener('click', () => {
      renderProject((activeProjectIdx + 1) % PROJECTS.length);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer();
      setMenuOpen(false);
    }
  });

  /* ---------------------------------------------------------------
   * Selective 3D Architectural Massing Study (HTML5 Canvas)
   * Zero external dependencies · Pointer/Touch drag · Reduced motion
   * --------------------------------------------------------------- */
  const canvas = document.getElementById('pavilion-canvas');
  const readout = document.getElementById('study-readout');

  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const SUN_PRESETS = {
      morning: { azimuth: 42, elevation: 28, dir: normalize([0.75, 0.56, 0.35]), warm: [255, 244, 226] },
      noon: { azimuth: 12, elevation: 68, dir: normalize([0.2, 0.92, 0.34]), warm: [255, 252, 246] },
      golden: { azimuth: 72, elevation: 16, dir: normalize([0.92, 0.28, -0.24]), warm: [255, 214, 178] }
    };

    const VIEW_PRESETS = {
      iso: { yaw: -0.68, pitch: 0.44 },
      elevation: { yaw: -0.08, pitch: 0.14 },
      court: { yaw: 0.78, pitch: 0.34 }
    };

    let yaw = VIEW_PRESETS.iso.yaw;
    let pitch = VIEW_PRESETS.iso.pitch;
    let targetYaw = yaw;
    let targetPitch = pitch;
    let sunKey = 'morning';
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let rafId = null;

    function normalize(v) {
      const len = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / len, v[1] / len, v[2] / len];
    }

    function dot(a, b) {
      return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    function makeBox(x, y, z, w, h, d, color) {
      const v = [
        [x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z],
        [x, y, z + d], [x + w, y, z + d], [x + w, y + h, z + d], [x, y + h, z + d]
      ];
      return [
        { pts: [v[3], v[2], v[6], v[7]], normal: [0, 1, 0], color },   // top
        { pts: [v[0], v[1], v[5], v[4]], normal: [0, -1, 0], color },  // bottom
        { pts: [v[4], v[5], v[6], v[7]], normal: [0, 0, 1], color },   // front
        { pts: [v[1], v[0], v[3], v[2]], normal: [0, 0, -1], color },  // back
        { pts: [v[5], v[1], v[2], v[6]], normal: [1, 0, 0], color },   // right
        { pts: [v[0], v[4], v[7], v[3]], normal: [-1, 0, 0], color }   // left
      ];
    }

    // Architectural Pavilion Composition: Plinth, Reflecting Pool, Main Volume, Terracotta Shear Wall, Cantilever Roof, Bronze Column
    const sceneFaces = [
      ...makeBox(-2.9, -0.22, -2.1, 5.8, 0.22, 4.4, [218, 210, 196]),      // Stone plinth
      ...makeBox(-2.45, -0.18, 0.45, 3.65, 0.19, 1.55, [118, 144, 148]),   // Reflecting pool
      ...makeBox(-2.1, 0.0, -1.55, 2.55, 1.38, 1.65, [238, 232, 221]),     // Limestone inner gallery
      ...makeBox(-0.6, 0.0, -1.15, 1.85, 1.18, 0.95, [86, 92, 92]),        // Recessed dark glazing bay
      ...makeBox(1.15, 0.0, -1.75, 0.34, 1.98, 2.65, [143, 79, 50]),       // Terracotta shear wall
      ...makeBox(-2.55, 1.38, -1.85, 4.75, 0.24, 3.15, [242, 237, 228]),   // Cantilevered limestone roof slab
      ...makeBox(-2.18, 0.0, 0.88, 0.11, 1.38, 0.11, [74, 58, 46]),        // Slender bronze support column
      ...makeBox(-1.45, 0.0, -0.05, 0.95, 0.32, 0.42, [202, 193, 179])     // Exterior stone bench
    ];

    function projectPoint(p, width, height) {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const x1 = p[0] * cy - p[2] * sy;
      const z1 = p[0] * sy + p[2] * cy;
      const y2 = p[1] * cp - z1 * sp;
      const z2 = p[1] * sp + z1 * cp;

      const scale = Math.min(width, height) * 0.145;
      const persp = 10 / (10 - z2 * 0.55);
      return {
        x: width * 0.5 + x1 * scale * persp,
        y: height * 0.57 - y2 * scale * persp,
        z: z2
      };
    }

    function shade(base, normal, sun) {
      const ndotl = Math.max(0, dot(normal, sun.dir));
      const ambient = 0.56;
      const light = ambient + ndotl * 0.46;
      const r = Math.min(255, Math.round((base[0] * light) * (0.94 + (sun.warm[0] / 255) * 0.06)));
      const g = Math.min(255, Math.round((base[1] * light) * (0.94 + (sun.warm[1] / 255) * 0.06)));
      const b = Math.min(255, Math.round((base[2] * light) * (0.94 + (sun.warm[2] / 255) * 0.06)));
      return `rgb(${r},${g},${b})`;
    }

    function drawFrame() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(300, Math.round(rect.width * dpr));
      const targetH = Math.max(220, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const sun = SUN_PRESETS[sunKey];

      // Subtle atmospheric backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, sunKey === 'golden' ? '#DDD0C0' : '#E6DFD2');
      grad.addColorStop(1, '#CFC6B6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural draft grid crosshair
      ctx.strokeStyle = 'rgba(91, 84, 76, 0.14)';
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.57);
      ctx.lineTo(w * 0.92, h * 0.57);
      ctx.stroke();

      // Cast subtle ground shadow from cantilevered roof
      const sx = -sun.dir[0] * 1.15;
      const sz = -sun.dir[2] * 1.15;
      const shadowQuad = [
        [-2.55 + sx, -0.21, -1.85 + sz],
        [2.2 + sx, -0.21, -1.85 + sz],
        [2.2 + sx, -0.21, 1.3 + sz],
        [-2.55 + sx, -0.21, 1.3 + sz]
      ].map((p) => projectPoint(p, w, h));

      ctx.fillStyle = 'rgba(30, 28, 26, 0.11)';
      ctx.beginPath();
      ctx.moveTo(shadowQuad[0].x, shadowQuad[0].y);
      for (let i = 1; i < shadowQuad.length; i++) {
        ctx.lineTo(shadowQuad[i].x, shadowQuad[i].y);
      }
      ctx.closePath();
      ctx.fill();

      // Painter's algorithm sort
      const projected = sceneFaces.map((face) => {
        const pts = face.pts.map((p) => projectPoint(p, w, h));
        const depth = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
        return { face, pts, depth };
      });
      projected.sort((a, b) => a.depth - b.depth);

      for (const item of projected) {
        ctx.beginPath();
        ctx.moveTo(item.pts[0].x, item.pts[0].y);
        for (let i = 1; i < item.pts.length; i++) {
          ctx.lineTo(item.pts[i].x, item.pts[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = shade(item.face.color, item.face.normal, sun);
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 28, 26, 0.18)';
        ctx.lineWidth = 0.85 * dpr;
        ctx.stroke();
      }
    }

    function updateReadout() {
      if (!readout) return;
      const sun = SUN_PRESETS[sunKey];
      readout.textContent = `Azimuth ${sun.azimuth}° · Elevation ${sun.elevation}° · Interactive HTML5 3D projection (stops automatically under reduced motion)`;
    }

    function animate() {
      if (!isDragging && !prefersReducedMotion) {
        targetYaw += 0.0014;
      }
      yaw += (targetYaw - yaw) * 0.12;
      pitch += (targetPitch - pitch) * 0.12;
      drawFrame();
      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(animate);
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw += dx * 0.009;
      targetPitch = Math.max(0.08, Math.min(0.95, targetPitch + dy * 0.007));
      if (prefersReducedMotion) {
        yaw = targetYaw;
        pitch = targetPitch;
        drawFrame();
      }
    });

    const endDrag = () => { isDragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    for (const btn of document.querySelectorAll('[data-sun]')) {
      btn.addEventListener('click', () => {
        sunKey = btn.getAttribute('data-sun');
        for (const b of document.querySelectorAll('[data-sun]')) {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        }
        updateReadout();
        drawFrame();
      });
    }

    for (const btn of document.querySelectorAll('[data-view]')) {
      btn.addEventListener('click', () => {
        const preset = VIEW_PRESETS[btn.getAttribute('data-view')];
        if (!preset) return;
        targetYaw = preset.yaw;
        targetPitch = preset.pitch;
        for (const b of document.querySelectorAll('[data-view]')) {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        }
        if (prefersReducedMotion) {
          yaw = targetYaw;
          pitch = targetPitch;
          drawFrame();
        }
      });
    }

    window.addEventListener('resize', drawFrame, { passive: true });
    updateReadout();
    drawFrame();
    if (!prefersReducedMotion && !rafId) {
      rafId = window.requestAnimationFrame(animate);
    }
  }
})();

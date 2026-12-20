import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { MotionConfig, motion, useScroll, useTransform } from "motion/react";
import { BlurText } from "./components/BlurText.tsx";
import { GlassSculptureScene, type SceneMode } from "./components/GlassSculptureScene.tsx";

const STUDIES = [
  {
    id: "optical-ribbon",
    title: "Refracted Ribbon",
    tag: "Material Study",
    src: "./assets/plate-ribbon.jpg",
    alt: "Smoked frosted glass ribbon intersecting a brushed obsidian aluminum curve",
    description:
      "Laminated borosilicate bands shaped around dark anodized rails to soften directional studio light.",
  },
  {
    id: "signal-planes",
    title: "Contour Field",
    tag: "Spatial Study",
    src: "./assets/plate-signal.jpg",
    alt: "Translucent slate-blue glass contour planes forming subtle waveform ridges",
    description:
      "Stacked optical glass planes calibrated to shift density as viewing angle and ambient warmth change.",
  },
];

const SCENE_CAPTIONS: Record<SceneMode, string> = {
  live: "Move pointer to orbit",
  "static-user": "Static plate · User view",
  "static-reduced-motion": "Static plate · Reduced motion",
  "static-no-webgl2": "Static plate · WebGL 2 unavailable",
  "static-context-lost": "Static plate · Context restored",
};

export default function App() {
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [userStatic, setUserStatic] = useState(false);
  const [sceneMode, setSceneMode] = useState<SceneMode>("static-no-webgl2");
  const scrollSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReduced(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const staticMode = prefersReduced || userStatic;

  // Lenis smooth scrolling — bypassed cleanly when reduced motion is active
  useEffect(() => {
    if (staticMode) return;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [staticMode]);

  const { scrollYProgress } = useScroll({
    target: scrollSectionRef,
    offset: ["start end", "end start"],
  });

  const plateLeftY = useTransform(scrollYProgress, [0, 1], staticMode ? [0, 0] : [26, -26]);
  const plateRightY = useTransform(scrollYProgress, [0, 1], staticMode ? [0, 0] : [-18, 28]);

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#studies">
        Skip to optical studies
      </a>

      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#top" aria-label="Solis Optical home">
            <span className="brand-mark" aria-hidden="true">
              SO
            </span>
            <span className="brand-name">Solis Optical</span>
          </a>

          <div className="header-actions">
            <nav className="nav-links" aria-label="Primary navigation">
              <a href="#studies">Studies</a>
              <a href="#craft">Craft</a>
            </nav>
            <button
              type="button"
              id="fallback-toggle"
              className="pill-btn"
              aria-pressed={userStatic}
              onClick={() => setUserStatic((prev) => !prev)}
            >
              {userStatic ? "Live 3D" : "Static view"}
            </button>
            <a className="accent-btn" href="#studies" style={{ textDecoration: "none" }}>
              Explore
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero-section" aria-label="Optical showcase">
          <div className="container hero-grid">
            <div>
              <p className="kicker">Atelier · Optical Glass &amp; Light</p>
              <h1 className="hero-title">
                <BlurText text="Sculpted light" reduceMotion={staticMode} />
                <br />
                <em>held in glass.</em>
              </h1>
              <p className="hero-copy">
                Small-batch architectural optics, bent borosilicate instruments, and quiet
                material studies engineered for galleries and daylight interiors.
              </p>
              <div className="hero-actions">
                <a className="accent-btn" href="#studies" style={{ textDecoration: "none" }}>
                  View studies
                </a>
                <a className="pill-btn" href="#craft" style={{ textDecoration: "none" }}>
                  Material notes
                </a>
              </div>
            </div>

            <div>
              <GlassSculptureScene
                userStatic={userStatic}
                prefersReduced={prefersReduced}
                posterSrc="./assets/poster-lens.jpg"
                posterAlt="Frosted cylindrical glass lens casting concentric silver-amber caustic rings on dark charcoal slate"
                onModeChange={setSceneMode}
              />
              <div className="stage-caption">
                <span>Interactive meridian study</span>
                <span id="scene-caption-status">{SCENE_CAPTIONS[sceneMode]}</span>
              </div>
            </div>
          </div>
        </section>

        <section id="studies" ref={scrollSectionRef} className="scroll-band" aria-labelledby="studies-heading">
          <div className="container">
            <div className="scroll-header">
              <p className="kicker">Selected Studies</p>
              <h2 id="studies-heading" className="section-title">
                Density, curvature, and calm refraction.
              </h2>
              <p className="section-copy">
                Each vessel is ground from low-iron optical blocks to scatter afternoon glare into
                soft, legible gradients across stone and timber surfaces.
              </p>
            </div>

            <div className="plates-grid">
              {STUDIES.map((study, idx) => (
                <motion.article
                  key={study.id}
                  className="plate-card"
                  initial={staticMode ? false : { opacity: 0, y: 22 }}
                  whileInView={staticMode ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.55, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="plate-window">
                    <motion.img
                      src={study.src}
                      alt={study.alt}
                      width={1344}
                      height={756}
                      style={{ y: idx === 0 ? plateLeftY : plateRightY, scale: 1.08 }}
                    />
                  </div>
                  <div className="plate-meta">
                    <h3 className="plate-title">{study.title}</h3>
                    <span className="plate-tag">{study.tag}</span>
                  </div>
                  <p className="plate-desc">{study.description}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section id="craft" className="craft-band" aria-label="Material specifications">
          <div className="container craft-grid">
            <article className="craft-item">
              <p className="kicker">Glasswork</p>
              <h3>Low-iron optical stock</h3>
              <p>Hand-annealed cylinders finished with satin acid etching to retain subtle internal caustics.</p>
            </article>
            <article className="craft-item">
              <p className="kicker">Hardware</p>
              <h3>Brushed champagne brass</h3>
              <p>CNC-milled mounting collars with micro-blasted dark aluminum housings built for longevity.</p>
            </article>
            <article className="craft-item">
              <p className="kicker">Commissions</p>
              <h3>Architectural scale</h3>
              <p>Custom refractive arrays produced to order for museums, hospitality lobbies, and private residences.</p>
            </article>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>Solis Optical · Barcelona</span>
          <span>Concept showcase · Studio plates generated for presentation.</span>
        </div>
      </footer>
    </MotionConfig>
  );
}

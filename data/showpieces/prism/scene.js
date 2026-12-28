// One continuous scene behind the page. Scroll moves it through four chapters:
// 0 glass form over a giant word, 1 it comes apart, 2 work panels on a curved strip, 3 it closes again.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (n) => n * n * (3 - 2 * n);
const chapters = [...document.querySelectorAll("[data-chapter]")];
const points = [...document.querySelectorAll(".split li")];
const entries = [...document.querySelectorAll(".index li")];

/** How far through a chapter the viewport is: 0 entering at the top, 1 about to leave. */
const through = (el) => {
  const box = el.getBoundingClientRect();
  return clamp(-box.top / Math.max(1, box.height - innerHeight));
};
const arrived = (el) => ease(clamp(1 - el.getBoundingClientRect().top / innerHeight));

async function start() {
  const canvas = document.querySelector("#stage");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const ground = new THREE.Color(css("--ground"));
  const night = new THREE.Color(css("--night"));
  const hot = new THREE.Color(css("--accent"));
  scene.background = ground.clone();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.z = 12;
  for (const [colour, x, y] of [[hot, -5, 3], ["#3d6bff", 5, -2], ["#ffffff", 2, 5]]) {
    const light = new THREE.DirectionalLight(colour, 2.2);
    light.position.set(x, y, 4);
    scene.add(light);
  }

  // The giant word, drawn as a real surface so the glass can bend it.
  const title = document.querySelector(".giant");
  await document.fonts.load(`200px ${css("--display")}`);
  const word = document.createElement("canvas");
  word.width = 2400;
  word.height = 900;
  const pen = word.getContext("2d");
  pen.font = `640px ${css("--display")}`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = css("--ink");
  const text = title.textContent.trim().toUpperCase();
  const fit = Math.min(1, 2320 / pen.measureText(text).width);
  pen.translate(1200, 470);
  pen.scale(fit, Math.min(1.25, fit * 1.2));
  pen.fillText(text, 0, 0);
  const wordMap = new THREE.CanvasTexture(word);
  wordMap.colorSpace = THREE.SRGBColorSpace;
  wordMap.anisotropy = 8;
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1, 900 / 2400),
    new THREE.MeshBasicMaterial({ map: wordMap, alphaTest: 0.5, toneMapped: false }));
  banner.position.z = -3;
  scene.add(banner);

  // The form: a stack of glass and metal rings that reads as one object until scroll pulls it apart.
  const glass = new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 1.6, ior: 1.45, roughness: 0.04,
    dispersion: 6, iridescence: 0.35, clearcoat: 1, envMapIntensity: 1.3 });
  const chrome = new THREE.MeshStandardMaterial({ color: hot, metalness: 1, roughness: 0.14 });
  const form = new THREE.Group();
  const parts = [
    new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.5, 64, 160), glass),
    new THREE.Mesh(new THREE.SphereGeometry(0.82, 96, 64), chrome),
    new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.16, 32, 200), glass),
    new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.34, 128, 1), glass),
  ];
  parts[0].userData = { open: [0, 0, 0.3], spin: [0.5, 0.2, 0] };
  parts[1].userData = { open: [0, 0.1, 2.2], spin: [0, 0.4, 0] };
  parts[2].userData = { open: [0, 0, -2.6], spin: [0.9, -0.5, 0.2] };
  parts[3].userData = { open: [0, 0, -1.2], spin: [1.57, 0, 0] };
  parts[3].position.z = -0.45;
  parts[3].rotation.x = Math.PI / 2;
  parts.forEach((part) => { part.userData.home = part.position.clone(); part.userData.turn = part.rotation.clone(); form.add(part); });
  scene.add(form);

  // Work panels on an arc. A picture from data-img, or a slow field of the site's own colours.
  const strip = new THREE.Group();
  const loader = new THREE.TextureLoader();
  const shaders = [];
  const radius = 9;
  const step = 0.46;
  entries.forEach((entry, i) => {
    const geometry = new THREE.CylinderGeometry(radius, radius, 4.4, 48, 1, true, Math.PI - step * 0.46, step * 0.92);
    let material;
    if (entry.dataset.img) {
      const map = loader.load(entry.dataset.img);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.repeat.x = -1;
      material = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, toneMapped: false });
    } else {
      material = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { time: { value: 0 }, seed: { value: i * 1.7 + 0.4 }, a: { value: hot }, b: { value: new THREE.Color(["#3d6bff", "#ffc247", "#12b886", "#ff6fb5", "#7048e8"][i % 5]) }, c: { value: night } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = vec2(1.0 - uv.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform float time, seed; uniform vec3 a, b, c; varying vec2 vUv;
          void main(){ vec2 p = vUv * vec2(1.6, 2.2);
            for (int k = 1; k < 4; k++) { float f = float(k); p += 0.34 / f * vec2(sin(p.y * f * 2.1 + time * 0.35 + seed * f), cos(p.x * f * 1.7 - time * 0.28 + seed)); }
            float x = 0.5 + 0.5 * sin(p.x * 2.4 + seed), y = 0.5 + 0.5 * sin(p.y * 2.0 - seed * 2.0);
            vec3 col = mix(mix(c, b, smoothstep(0.1, 0.8, x)), a, smoothstep(0.45, 1.0, y));
            col += pow(max(0.0, sin((p.x + p.y) * 3.0)), 12.0) * 0.35;
            col += fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453) * 0.05 - 0.025;
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      });
      shaders.push(material);
    }
    const panel = new THREE.Mesh(geometry, material);
    panel.rotation.y = -i * step;
    strip.add(panel);
  });
  strip.position.z = radius - 0.5;
  scene.add(strip);

  const pointer = new THREE.Vector2();
  const eased = new THREE.Vector2();
  addEventListener("pointermove", (e) => pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });

  let wide = true;
  const resize = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    wide = camera.aspect > 0.85;
    const visible = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z + 3);
    banner.scale.setScalar(visible * camera.aspect * 1.04);
    draw(performance.now());
  };

  function draw(now) {
    const still = reduced.matches;
    const t = still ? 0 : now * 0.001;
    eased.lerp(still ? new THREE.Vector2() : pointer, 0.06);
    const [hero, split, work, end] = chapters;
    const apart = ease(clamp(through(split) * 2.2)) * arrived(split);
    const toWork = arrived(work);
    const toEnd = arrived(end);
    const gone = toWork * (1 - toEnd);

    // Ground colour follows the chapter; the page text colour follows with a class.
    const dark = ease(clamp((gone - 0.42) / 0.16)), warm = ease(clamp((toEnd - 0.42) / 0.16));
    scene.background.copy(ground).lerp(night, dark).lerp(hot, warm);
    document.body.classList.toggle("night", dark > 0.5);
    document.body.classList.toggle("hot", warm > 0.5);

    banner.position.y = arrived(split) * 9;
    const heroShift = arrived(split) * (1 - toEnd);
    form.position.x = wide ? heroShift * 2.9 : 0;
    form.position.y = (wide ? 0 : heroShift * 1.7) + gone * 7 + toEnd * 0.9;
    const size = (wide ? 1 : 0.5) * (1 - apart * 0.18) * (1 - gone * 0.5);
    form.scale.setScalar(size);
    form.visible = gone < 0.96;
    form.rotation.set(0.25 + eased.y * 0.35 + apart * 0.35, eased.x * 0.55 - apart * 1.05 + t * 0.12, -0.12);
    for (const part of parts) {
      const { home, open, spin, turn } = part.userData;
      part.position.set(home.x + open[0] * apart, home.y + open[1] * apart, home.z + open[2] * apart);
      part.rotation.set(turn.x + Math.sin(t * 0.5 + spin[0]) * 0.35 * (1 - apart), turn.y + t * spin[1] * 0.35 * (1 - apart), turn.z);
    }

    const along = through(work) * (entries.length - 1);
    strip.visible = toWork > 0.02 && toEnd < 0.9;
    strip.rotation.y = along * step + eased.x * 0.05;
    strip.position.y = -(1 - toWork) * 8 + toEnd * 9 + (wide ? 0.1 : 0.25);
    strip.scale.setScalar(wide ? 1 : 0.7);
    for (const material of shaders) material.uniforms.time.value = t;
    renderer.render(scene, camera);

    // The HTML follows the same numbers, so words and object stay in step.
    const chapter = through(split);
    points.forEach((li, i) => li.classList.toggle("on", !still && i === Math.min(points.length - 1, Math.floor(chapter * points.length * 0.999))));
    entries.forEach((li, i) => li.classList.toggle("on", i === Math.round(along)));
    if (!still) {
      // Headings and copy move with their chapter, not only the object behind them.
      hero.querySelector(".foot").style.translate = `0 ${arrived(split) * -40}px`;
      split.querySelector("h2").style.translate = `${(1 - arrived(split)) * -8}vw ${chapter * -24}px`;
      work.querySelector("h2").style.translate = `${(1 - toWork) * 30 - through(work) * 6}vw 0`;
      [...end.children].forEach((el, i) => { el.style.translate = `0 ${(1 - toEnd) * (60 + i * 50)}px`; });
    }
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  document.documentElement.classList.add("live");
  if (reduced.matches) addEventListener("scroll", () => draw(0), { passive: true });
  else renderer.setAnimationLoop(draw);
  reduced.addEventListener("change", () => location.reload());
}

start().catch((error) => {
  console.warn("designforge showpiece fallback:", error.message);
  document.querySelector("#stage").hidden = true;
});

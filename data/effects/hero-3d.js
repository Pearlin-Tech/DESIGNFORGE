// Lit 3D hero for [data-df-hero3d]. Needs the "three" import map from the snippet.
// The element's own content (a poster) stays visible if WebGL or the CDN fails.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { objects } from "./objects.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function shape(name, material) {
  if (name === "rings") {
    const group = new THREE.Group();
    [1.5, 1.1, 0.7].forEach((radius, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.09, 32, 160), material);
      ring.rotation.set(i * 0.9, i * 0.6, 0);
      group.add(ring);
    });
    return group;
  }
  if (name === "sculpt") {
    const geometry = new THREE.IcosahedronGeometry(1.25, 48);
    const position = geometry.attributes.position;
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const wave = Math.sin(point.x * 2.6) * Math.sin(point.y * 2.2) * Math.sin(point.z * 2.4);
      point.multiplyScalar(1 + wave * 0.22);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
  return new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.32, 220, 36), material);
}

async function loadModel(url) {
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const { scene } = await new GLTFLoader().loadAsync(url);
  const box = new THREE.Box3().setFromObject(scene);
  const scale = 2.6 / Math.max(...box.getSize(new THREE.Vector3()).toArray());
  scene.position.sub(box.getCenter(new THREE.Vector3())).multiplyScalar(scale);
  scene.scale.setScalar(scale);
  return new THREE.Group().add(scene);
}

async function mount(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.z = 6;
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(3, 4, 5);
  scene.add(key);

  const accent = getComputedStyle(host).getPropertyValue("--df-accent").trim() || "#c8643c";
  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(accent), metalness: 0.65, roughness: 0.22, clearcoat: 1,
  });
  let object;
  if (host.dataset.model) object = await loadModel(host.dataset.model);
  else if (host.dataset.scene) {
    // data-scene: a module of your own that returns the object, so the 3D belongs to the subject.
    const module = await import(new URL(host.dataset.scene, document.baseURI).href);
    object = await module.default(THREE, { accent, material });
  } else if (objects[host.dataset.shape]) object = objects[host.dataset.shape](THREE, accent);
  else object = shape(host.dataset.shape, material);
  scene.add(object);
  host.append(renderer.domElement);

  const pointer = { x: 0, y: 0 };
  let turn = 0;
  let drag = null;
  let visible = true;
  let frame = 0;

  const render = (time = 0) => {
    frame = 0;
    const still = reduced.matches;
    const spin = still ? 0 : time * 0.00018 + scrollY * 0.002;
    const targetY = turn + spin + (still ? 0 : pointer.x * 0.5);
    const targetX = still ? 0.25 : 0.25 + pointer.y * 0.35;
    // A custom scene can animate its parts from time and how far the hero has been scrolled.
    object.userData.update?.(still ? 0 : time, Math.min(1, Math.max(0, scrollY / Math.max(1, host.offsetHeight))));
    object.rotation.y += (targetY - object.rotation.y) * (still ? 1 : 0.07);
    object.rotation.x += (targetX - object.rotation.x) * (still ? 1 : 0.07);
    renderer.render(scene, camera);
    if (!still) schedule();
  };
  const schedule = () => {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
  };

  new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = camera.aspect < 1 ? 6 / camera.aspect ** 0.6 : 6;
    camera.updateProjectionMatrix();
    render(performance.now());
  }).observe(host);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(host);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", () => render(performance.now()));

  addEventListener("pointermove", (event) => {
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = (event.clientY / innerHeight) * 2 - 1;
    if (drag !== null) { turn += (event.clientX - drag) * 0.01; drag = event.clientX; render(performance.now()); }
  }, { passive: true });
  host.addEventListener("pointerdown", (event) => { drag = event.clientX; });
  addEventListener("pointerup", () => { drag = null; });
  host.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    turn += event.key === "ArrowLeft" ? -0.3 : 0.3;
    render(performance.now());
  });
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    host.classList.remove("df-live");
    renderer.domElement.hidden = true;
  });

  render(performance.now());
  host.classList.add("df-live");
}

for (const host of document.querySelectorAll("[data-df-hero3d]")) {
  mount(host).catch((error) => console.warn("designforge hero-3d fallback:", error.message));
}

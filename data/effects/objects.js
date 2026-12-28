// Objects a visitor can name, built from code. Use: data-df-hero3d data-shape="bottle|cup|phone|box|reel|gem"
const glassOf = (THREE, extra = {}) => new THREE.MeshPhysicalMaterial({
  transmission: 1, thickness: 0.6, ior: 1.45, roughness: 0.05, clearcoat: 1, dispersion: 3, ...extra });
const solid = (THREE, color, roughness = 0.45, metalness = 0) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: metalness ? 0 : 0.4 });

/** A rounded slab, for phones, cards and cartons. */
function slab(THREE, w, h, d, r, material) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 24 });
  geometry.center();
  return new THREE.Mesh(geometry, material);
}
const lathe = (THREE, points, material) =>
  new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 96), material);
const tube = (THREE, r, h, material, y = 0) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 96), material);
  mesh.position.y = y;
  return mesh;
};

export const objects = {
  bottle(THREE, accent) {
    const g = new THREE.Group();
    g.add(lathe(THREE, [[0, -1.5], [0.62, -1.5], [0.68, -1.42], [0.68, 0.45], [0.6, 0.7], [0.26, 1.02], [0.22, 1.4], [0.25, 1.46], [0, 1.46]], glassOf(THREE, { color: "#cfe6dc", envMapIntensity: 0.55 })));
    g.add(lathe(THREE, [[0, -1.43], [0.6, -1.43], [0.6, 0.25], [0, 0.25]], solid(THREE, accent, 0.15)));
    g.add(tube(THREE, 0.27, 0.34, solid(THREE, "#1a1a1a", 0.25, 1), 1.6));
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.695, 0.695, 0.8, 96, 1, true), solid(THREE, "#f3eee4", 0.8));
    label.position.y = -0.55;
    g.add(label);
    return g;
  },
  cup(THREE, accent) {
    const g = new THREE.Group();
    const body = solid(THREE, accent, 0.25);
    g.add(lathe(THREE, [[0, -0.9], [0.7, -0.9], [0.95, 0.85], [0.99, 0.9], [0.9, 0.9], [0.68, -0.75], [0, -0.75]], body));
    g.add(tube(THREE, 0.89, 0.04, solid(THREE, "#3a1f12", 0.2), 0.72));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.11, 24, 64, Math.PI * 1.2), body);
    handle.position.set(0.88, 0.05, 0);
    handle.rotation.z = -Math.PI * 0.6;
    g.add(handle);
    g.add(lathe(THREE, [[0, -1.06], [1.45, -1.02], [1.6, -0.9], [1.5, -0.89], [0, -0.93]], solid(THREE, "#f3eee4", 0.3)));
    return g;
  },
  phone(THREE, accent) {
    const g = new THREE.Group();
    g.add(slab(THREE, 1.4, 2.85, 0.12, 0.22, solid(THREE, "#22242a", 0.25, 0.9)));
    const screen = slab(THREE, 1.28, 2.72, 0.01, 0.18, new THREE.MeshBasicMaterial({ color: "#f4f2ee" }));
    screen.position.z = 0.1;
    g.add(screen);
    [[1.05, 0.55, 0.72, accent], [1.05, 0.2, 0.05, "#1a1a1a"], [1.05, 0.2, -0.25, "#c9c6bf"], [1.05, 0.7, -0.85, "#e4e0d8"]].forEach(([w, h, y, c], i) => {
      const card = slab(THREE, w, h, 0.03, 0.08, new THREE.MeshBasicMaterial({ color: c }));
      card.position.set(0, y, 0.16 + i * 0.015);
      card.userData.lift = 0.16 + i * 0.015;
      g.add(card);
    });
    // Scrolling pulls the interface off the screen, layer by layer.
    g.userData.update = (time, scroll) => g.children.forEach((c, i) => { if (c.userData.lift) c.position.z = c.userData.lift + scroll * i * 0.35; });
    return g;
  },
  box(THREE, accent) {
    const g = new THREE.Group();
    const body = slab(THREE, 1.7, 2.1, 0.8, 0.05, solid(THREE, accent, 0.5));
    const band = slab(THREE, 1.74, 0.6, 0.84, 0.03, solid(THREE, "#f3eee4", 0.7));
    const lid = slab(THREE, 1.76, 0.3, 0.86, 0.04, solid(THREE, "#1a1a1a", 0.4));
    band.position.y = -0.35;
    lid.position.y = 1.2;
    g.add(body, band, lid);
    g.userData.update = (time, scroll) => { lid.position.y = 1.2 + scroll * 1.4; lid.rotation.z = scroll * 0.5; };
    return g;
  },
  reel(THREE, accent) {
    const g = new THREE.Group();
    const metal = solid(THREE, "#b9bcc2", 0.28, 1);
    const plate = new THREE.Shape().absarc(0, 0, 1.55, 0, Math.PI * 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      plate.holes.push(new THREE.Path().absarc(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.38, 0, Math.PI * 2, true));
    }
    plate.holes.push(new THREE.Path().absarc(0, 0, 0.18, 0, Math.PI * 2, true));
    const flange = new THREE.ExtrudeGeometry(plate, { depth: 0.07, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 64 });
    for (const z of [-0.36, 0.29]) {
      const side = new THREE.Mesh(flange, metal);
      side.position.z = z;
      g.add(side);
    }
    const film = tube(THREE, 1.05, 0.56, solid(THREE, "#14110f", 0.2));
    film.rotation.x = Math.PI / 2;
    const hub = tube(THREE, 0.32, 0.86, solid(THREE, accent, 0.3));
    hub.rotation.x = Math.PI / 2;
    g.add(film, hub);
    g.userData.update = (time, scroll) => { g.rotation.z = time * 0.0006 + scroll * 4; };
    return g;
  },
  gem(THREE, accent) {
    const g = new THREE.Group();
    // Iridescent metal holds its facets on any background; clear glass washes out on pale ones.
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 0), new THREE.MeshPhysicalMaterial({
      color: accent, metalness: 0.85, roughness: 0.12, iridescence: 1, iridescenceIOR: 1.8, flatShading: true }));
    stone.scale.y = 1.2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.035, 16, 160), solid(THREE, "#1a1a1a", 0.2, 1));
    ring.rotation.x = 1.25;
    g.add(stone, ring);
    g.userData.update = (time, scroll) => { ring.rotation.y = time * 0.0004 + scroll * 2; };
    return g;
  },
};

import * as T from "three";

// Two pale ribbons of wind circle Caelumbra while the air form is worn.
export function windRibbons(parent: T.Group) {
  const rings = new T.Group();
  // Taper each wisp at both ends and keep the fastest bands below eye level.
  const trail = new T.BufferGeometry();
  const pos: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i <= 48; i++) {
    const k = i / 48,
      a = k * 4.7,
      w = Math.sin(k * Math.PI);
    const r = 0.84 + 0.28 * w;
    for (let j = 0; j < 2; j++) {
      pos.push(Math.cos(a) * r, (j - 0.5) * 0.079 * w + k * 0.39 + 0.05 * Math.sin(6 * k), Math.sin(a) * r);
      colors.push(0.59 + k * 0.41, 0.82 + k * 0.28, 1);
    }
    const n = i * 2;
    if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
  }
  trail.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  trail.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  trail.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const leaf = new T.OctahedronGeometry(1),
    lime = new T.MeshPhongMaterial({ color: 0xb8ed4a, flatShading: true, emissive: 0x4e7208 });
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(trail, material);
    m.rotation.y = i * 2.32;
    m.position.y = i === 2 ? 1.34 : 0.09 + 0.41 * i;
    m.scale.setScalar(i === 2 ? 0.77 : 1);
    m.renderOrder = 3;
    const bud = new T.Mesh(leaf, lime);
    bud.position.set(0.89, 0.32, 0.32);
    bud.scale.set(0.072, 0.04, 0.145);
    bud.rotation.set(0.54, -0.41, 0.68);
    m.add(bud);
    rings.add(m);
  }
  parent.add(rings);
  return rings;
}

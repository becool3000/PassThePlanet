// Build an indexed icosphere a pair of rows at a time. No full-size
// intermediate geometry, UVs or duplicate normals. Points are unit vectors.
import * as T from "three";

type Triangle = (a: T.Vector3, b: T.Vector3, c: T.Vector3) => void;

function sphere(divisions: number, emit: Triangle) {
  const coarse = new T.IcosahedronGeometry(1);
  const data = coarse.getAttribute("position");
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  let current = Array.from({ length: divisions + 1 }, () => new T.Vector3());
  let prev = current.map(() => new T.Vector3());
  for (let face = 0; face < data.count; face += 3) {
    a.fromBufferAttribute(data, face);
    b.fromBufferAttribute(data, face + 1);
    c.fromBufferAttribute(data, face + 2);
    for (let i = 0; i <= divisions; i++) {
      const count = divisions - i;
      for (let j = 0; j <= count; j++) {
        current[j]
          .copy(a)
          .multiplyScalar(count - j)
          .addScaledVector(b, i)
          .addScaledVector(c, j)
          .normalize();
      }
      if (i > 0)
        for (let j = 0; j <= count; j++) {
          emit(prev[j], current[j], prev[j + 1]);
          if (j < count) emit(current[j], current[j + 1], prev[j + 1]);
        }
      const swap = prev;
      prev = current;
      current = swap;
    }
  }
  coarse.dispose();
}

// A finer shore keeps pearls and Drip's feet above the seabed. Each edge is
// split from its endpoints alone. The neighbouring triangle makes the same
// decision even at the edge of a patch or a change in resolution.
function adaptive(emit: Triangle, sites: readonly { dir: T.Vector3; extent?: number }[], radius: number) {
  const mids = Array.from({ length: 2 }, () => [
    new T.Vector3(),
    new T.Vector3(),
    new T.Vector3(),
    new T.Vector3(),
  ]);
  const thresholds = sites.map(({ extent = 12 }) => [
    2 * Math.cos((extent + 9) / radius),
    2 * Math.cos(extent / radius),
  ]);
  // Bucket the footprints, including the coarse transition band. A long
  // string of tiny trail patches shouldn't cost a scan of every gem per edge.
  const bins = new Map<number, number[]>(),
    scale = radius / 18;
  const cell = (x: number, y: number, z: number) => x + 64 * y + 4096 * z;
  sites.forEach(({ dir, extent = 12 }, i) => {
    const r = (extent + 9.1) / 18;
    for (let x = Math.floor(dir.x * scale - r); x <= dir.x * scale + r; x++)
      for (let y = Math.floor(dir.y * scale - r); y <= dir.y * scale + r; y++)
        for (let z = Math.floor(dir.z * scale - r); z <= dir.z * scale + r; z++) {
          const k = cell(x, y, z);
          if (!bins.has(k)) bins.set(k, []);
          bins.get(k)!.push(i);
        }
  });
  function refine(a: T.Vector3, b: T.Vector3, level: number) {
    const y = a.y + b.y;
    if (y > 1.9 && (level === 0 || (y > 1.92 && Math.abs(a.x + b.x) < 0.34 && a.z + b.z < 0.26))) return true;
    const ids = bins.get(
      cell(
        Math.floor((a.x + b.x) * scale * 0.5),
        Math.floor(y * scale * 0.5),
        Math.floor((a.z + b.z) * scale * 0.5),
      ),
    );
    if (!ids) return false;
    for (let j = 0; j < ids.length; j++) {
      const i = ids[j];
      const n = sites[i].dir;
      if (n.dot(a) + n.dot(b) > thresholds[i][level]) return true;
    }
    return false;
  }
  function triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3, level = 0) {
    if (level === 2) {
      emit(a, b, c);
      return;
    }
    const ab = refine(a, b, level),
      bc = refine(b, c, level),
      ca = refine(c, a, level);
    if (!ab && !bc && !ca) {
      emit(a, b, c);
      return;
    }
    const [e, f, g, mid] = mids[level];
    if (ab) e.addVectors(a, b).normalize();
    if (bc) f.addVectors(b, c).normalize();
    if (ca) g.addVectors(c, a).normalize();
    if (ab && bc && ca) {
      triangle(a, e, g, level + 1);
      triangle(b, f, e, level + 1);
      triangle(c, g, f, level + 1);
      triangle(e, f, g, level + 1);
    } else {
      mid.copy(a).add(b).add(c).normalize();
      triangle(a, ab ? e : b, mid, level + 1);
      if (ab) triangle(e, b, mid, level + 1);
      triangle(b, bc ? f : c, mid, level + 1);
      if (bc) triangle(f, c, mid, level + 1);
      triangle(c, ca ? g : a, mid, level + 1);
      if (ca) triangle(g, a, mid, level + 1);
    }
  }
  return triangle;
}

const palette = [0x20305d, 0x176288, 0x2e9894, 0xa5d9ae, 0xffdb9e, 0xb9dc68, 0x59b979, 0x268a6b, 0x8b8890].map(
  (n) => new T.Color(n),
);
const levels = [-25, -16, -8, -1, 0.05, 1.9, 6, 13, 16];
function shade(c: T.Color, h: number, key: number) {
  let j = 0;
  while (j < levels.length - 2 && h > levels[j + 1]) j++;
  c.copy(palette[j]).lerp(palette[j + 1], T.MathUtils.smoothstep(h, levels[j], levels[j + 1]));
  // Shared boundary vertices receive the same subtle variation in both tiles.
  const v = (Math.imul(key ^ Math.floor(key / 4294967296), 0x9e3779b1) >>> 0) / 4294967296;
  c.multiplyScalar(0.925 + v * 0.13);
}

export function buildShell(
  radius: number,
  height: (p: T.Vector3) => number,
  water: boolean,
  sites: readonly { dir: T.Vector3; extent?: number }[],
  tint?: (out: T.Color, dir: T.Vector3, height: number) => void,
) {
  type Patch = { pos: number[]; attribute: number[]; index: number[]; lookup: Map<number, number> };
  const patches = new Map<number, Patch>();
  const color = new T.Color();
  function vertex(item: Patch, v: T.Vector3) {
    // 17 bits per axis gives ~4 mm resolution on a 282 m planet. The key
    // only identifies neighbours. Geometry keeps its unquantised coordinates.
    const key =
      Math.round((1 + v.x) * 65535) +
      131072 * (Math.round((1 + v.y) * 65535) + 131072 * Math.round((1 + v.z) * 65535));
    let index = item.lookup.get(key);
    if (index === undefined) {
      index = item.pos.length / 3;
      item.lookup.set(key, index);
      const h = height(v),
        r = water ? radius : radius + h;
      item.pos.push(v.x * r, v.y * r, v.z * r);
      if (water) item.attribute.push(-h);
      else {
        shade(color, h, key);
        tint?.(color, v, h);
        item.attribute.push(color.r, color.g, color.b);
      }
    }
    item.index.push(index);
  }
  function emit(a: T.Vector3, b: T.Vector3, c: T.Vector3) {
    const k = Math.floor(a.x * 4 + 4) + 10 * Math.floor(a.y * 4 + 4) + 100 * Math.floor(a.z * 4 + 4);
    let item = patches.get(k);
    if (!item) {
      item = { pos: [], attribute: [], index: [], lookup: new Map() };
      patches.set(k, item);
    }
    vertex(item, a);
    vertex(item, b);
    vertex(item, c);
  }
  if (water) sphere(69, emit);
  else sphere(101, adaptive(emit, sites, radius));
  const geometry: T.BufferGeometry[] = [];
  for (const cell of patches.values()) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(cell.pos, 3));
    geo.setAttribute(water ? "seaDepth" : "color", new T.Float32BufferAttribute(cell.attribute, water ? 1 : 3));
    geo.setIndex(cell.index);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geometry.push(geo);
  }
  return geometry;
}

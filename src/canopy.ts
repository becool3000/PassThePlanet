import * as T from "three";
import { Paint, randomStream } from "./models";
import { Art, cedar, gold, half, ink, lantern, leaf, milk, rosette, sides, sun, tau } from "./fieldPaint";
import { Arbour } from "./arbour";
import { drift } from "./drift";
import { seedPatch } from "./excursions";

const pine = 0x17694d,
  bark = 0x713337,
  honey = 0xffbd55,
  rose = 0xe64754;

// Cottages sit on a thick collar of bark. Their roofs curl over like
// acorn caps. On the highest branches the windows are navigation lights.
function cottage(a: Art, x: number, z: number, y: number, yaw: number, hue: number, scale = 1) {
  a.post(x, z, 1.54 * scale, 3.82 * scale, 1.36 * scale, y);
  const p = a.here(x, z, y, yaw, scale),
    l = a.light;
  p.add("roof", bark, 0, -0.528, 0, 2.21, 0.967, 2.21, Math.PI)
    .add("column", 0xd18746, 0, -0.143, 0, 2.29, 0.31, 2.29)
    .add("barrel", milk, 0, 1.327, -0.261, 1.594, 2.742, 1.533)
    .add("column", honey, 0, 0.315, -0.261, 1.541, 0.326, 1.496)
    .add("cap", hue, 0, 2.807, -0.229, 2.19, 2.383, 2.123)
    .add("cap", hue, 0.225, 3.597, -0.41, 1.227, 1.893, 1.171, 0.046, 0, -0.206)
    .add("barrel", bark, 0.59, 4.461, -0.346, 0.171, 1.012, 0.17, 0, 0, -0.342)
    .add("plume", leaf, 1.207, 5.179, -0.356, 0.366, 0.799, 0.246, 0.27, 0, -0.956)
    .add("orb", cedar, 0, 1.125, 1.144, 0.719, 1.146, 0.259)
    .add("band", honey, 0, 1.044, 1.237, 0.684, 0.976, 0.856)
    .add("bead", gold, 0.324, 1.04, 1.355, 0.088)
    .add("ring", gold, 0, 1.542, 1.373, 0.29, 0.29, 0.324);
  l.add("orb", sun, 0, 1.543, 1.371, 0.259, 0.258, 0.044);
  for (let i = 0; i < 12; i++) {
    const t = (i * tau) / 12;
    p.add(
      "bud",
      i % 2 ? hue : 0xffa34a,
      Math.sin(t) * 1.864,
      1.993,
      Math.cos(t) * 1.87 - 0.221,
      0.482,
      0.519,
      0.37,
      0.179,
      t,
      0.066,
    );
  }
  for (const s of sides) {
    p.add("band", cedar, s * 1.231, 1.163, 0.741, 0.425, 0.426, 0.442, 0, s * 0.872)
      .rod(cedar, [s * 1.232, 0.779, 0.785], [s * 1.232, 1.52, 0.785], 0.044)
      .add("stick", cedar, s * 1.312, 0.517, 1.767, 0.092, 1.184, 0.092)
      .add("orb", gold, s * 1.312, 1.053, 1.767, 0.139);
    l.add("orb", sun, s * 1.219, 1.166, 0.734, 0.387, 0.383, 0.045, 0, s * 0.872);
    lantern(p, l, s * 1.887, 1.375, 0.989, 0.621);
    p.rod(bark, [s * 1.852, 1.52, 0.976], [s * 1.72, 2.112, 0.742], 0.054);
    p.add("barrel", pine, 1.12 * s, 2.993, -0.876, 0.267, 1.2, 0.273, 0, 0, -0.097 * s).add(
      "cap",
      gold,
      s * 1.185,
      3.576,
      -0.876,
      0.384,
      0.438,
      0.391,
    );
  }
  a.section();
}
function crown(a: Art, x: number, z: number, y: number, size: number, index: number) {
  a.here(x, z, y, index * 0.91, size);
  const f = a.distant;
  const shade = [0x128569, 0x156951, 0x329950, 0x50ae37, 0x2f9f79][index % 5];
  f.add("pebble", pine, 0, -0.57, 0, 4.72, 1.792, 4.28);
  for (let i = 0; i < 7; i++) {
    const t = (tau * i) / 7;
    const xx = 3.336 * Math.sin(t),
      zz = 2.936 * Math.cos(t);
    f.add("pebble", i % 2 ? shade : 0x5eaf44, xx, Math.sin(t * 3) * 0.446, zz, 2.195, 1.48, 2.138).add(
      "stone",
      i % 2 ? 0x39a960 : leaf,
      xx,
      1.088,
      zz,
      1.697,
      0.918,
      1.624,
    );
    if (i % 3 === 1) {
      f.rod(0x75b83c, [xx, -0.578, zz], [xx + 0.186, -3.778, zz], 0.046).add(
        "plume",
        0x44aa39,
        xx + 0.237,
        -3.693,
        zz,
        0.291,
        0.654,
        0.287,
        Math.PI,
        0,
        0.296,
      );
      lantern(f, a.light, xx - 0.183, -2.796, zz, 0.64);
    }
  }
  f.add("pebble", shade, 0, 1.492, 0, 3.709, 1.958, 3.258).add(
    "pebble",
    0x8bcb46,
    -0.154,
    2.63,
    0.47,
    2.117,
    1.018,
    2.387,
  );
}

function trunk(a: Art) {
  const tree = new Arbour(a);
  // Keep the hollow between the roots open, including at a sprint.
  for (const side of sides) {
    a.post(side * 4.74, -0.78, 2.56, 7.9, 1.68);
    a.post(side * 3.59, -1.32, 1.92, 2.65, 1.47, 4.57);
  }
  a.post(0.12, -1.93, 3.19, 9.36, 2.6, 7.95);
  a.post(-0.85, -1.49, 2.86, 20.66, 1.529, 17.24);
  for (const s of sides) {
    tree.limb(
      [
        [s * 4.92, -0.36, -1.6, 3.27],
        [s * 4.61, -1, 2.02, 2.41],
        [s * 3.49, -1.36, 5.69, 2.06],
        [s * 1.99, -1.44, 8.55, 2.27],
        [0.26, -2, 11.8, 2.81],
      ],
      true,
    );
    for (const z of [-1, 1])
      tree.limb([
        [s * 9.8, 6.88 * z, -1.3, 0.61],
        [s * 7.42, 5.323 * z, 0.378, 0.824],
        [s * 5.23, 3.89 * z, 0.893, 1.311],
        [s * 4.728, 0, 3.17, 1.987],
      ]);
  }
  tree.limb(
    [
      [0.13, -1.9, 8.5, 3.66],
      [1.52, -2.35, 14.6, 3.147],
      [-0.72, -0.546, 22.4, 2.687],
      [-1.74, -1.833, 28.89, 2.34],
      [-0.233, -0.64, 34.67, 1.988],
      [0, 0, 39.34, 1.811],
    ],
    true,
  );
  // The natural supports dip below the walking surface. The east and west
  // paths grow from two older, sloping trunks.
  tree
    .limb([
      [-8, 4, -0.8, 1.6],
      [-6, 6, 1.7, 1.12],
      [-5.67, 10.8, 2.638, 0.998],
      [-3.4, 12.9, 4.38, 0.94],
    ])
    .limb(
      [
        [-17.6, -2.42, -1.9, 2.77],
        [-15, 1.33, 5.5, 1.98],
        [-14.81, -1, 11.42, 1.358],
        [-14.38, -3.55, 14.2, 1.1],
      ],
      true,
    )
    .limb([
      [-14, 0.55, 4.5, 1.78],
      [-12.34, 3.172, 6.94, 1.43],
      [-11.6, 5.9, 9.14, 1.43],
    ])
    .limb([
      [0.41, -1.61, 12.87, 2.202],
      [-2.53, -6.066, 16.074, 1.343],
      [-6.197, -9.153, 16.59, 1.143],
      [-7.91, -11, 18.72, 1.458],
    ])
    .limb([
      [0.25, -1.79, 19.68, 1.944],
      [4.64, -2.67, 22.971, 1.39],
      [9.633, -1.658, 23.948, 1.126],
      [12, -1.9, 26.83, 1.484],
    ])
    .limb([
      [-1.305, -1.177, 27.01, 1.977],
      [2.02, 3.53, 28.74, 1.241],
      [6.221, 5.22, 29.16, 1.08],
      [9, 7.7, 31.9, 1.41],
    ])
    .limb(
      [
        [13.807, -3.742, -2.8, 2.966],
        [14.77, -5.356, 4.61, 2.193],
        [17.51, -5.603, 8.51, 1.73],
        [17, -4, 11.08, 1.382],
      ],
      true,
    )
    .limb([
      [14.771, -5.77, 4.3, 1.608],
      [11.415, -8.05, 8.131, 1.683],
      [12.64, -12.738, 11.39, 1.288],
      [10, -12, 16.143, 1.462],
    ])
    .limb([
      [-23.8, 8.5, -1, 2.299],
      [-25.23, 8.22, 5.14, 1.737],
      [-24.45, 11.14, 12, 1.542],
    ]);
  // Leave the full arc from each gold bud to its landing free of leaves.
  const cluster = [
    [-4.6, 2.4, 13, 0.873],
    [5, 7, 19, 0.96],
    [-11, -1, 25, 0.94],
    [4, -5.2, 31, 0.815],
    [-5, -3, 36, 0.89],
    [22.9, -1.8, 16, 0.76],
    [-27, 12, 19, 0.811],
    [-20, -3.2, 21.7, 0.91],
    [19, -13, 22, 0.84],
  ];
  cluster.forEach(([x, z, h, k], i) => {
    const root =
      i === 5
        ? [17, -5, 7]
        : i === 6
          ? [-25, 8, 6]
          : i === 7
            ? [-14, -2, 10]
            : i === 8
              ? [12, -12, 12]
              : [0, -1.36, h - 7.6];
    tree.limb([
      [root[0], root[1], root[2], 1.819],
      [x * 0.613 + 0.39 * root[0], z * 0.539 + 0.451 * root[1], h - 3.381, 1.267],
      [x, z, h, 0.975],
    ]);
    crown(a, x, z, h, k, i);
    if (i === 1 || i === 4) a.section();
  });
  a.section();
  // A fringe of old forest sets off the silhouette of the hero tree.
  for (let i = 0; i < 29; i++) {
    if (i && i % 5 === 0) a.section();
    const t = (i * tau) / 29 + 0.064 * Math.sin(i);
    if (Math.abs(Math.sin(t)) < 0.19 && Math.cos(t) > 0) continue;
    const radius = i % 2 ? 41.3 : 35.9;
    const x = Math.sin(t) * radius,
      z = Math.cos(t) * radius,
      y = 11 + ((i * 13) % 16);
    if (a.onRoad(x, z, 2.6)) continue;
    a.post(x, z, 1.97, y, 0.823);
    tree.limb([
      [x, z, -2.33, 2.39],
      [x + 0.921, z + 0.34, y * 0.441, 1.76],
      [x - 0.756, z - 0.704, y * 0.743, 1.374],
      [x, z, y, 0.75],
    ]);
    crown(a, x, z, y, i % 3 === 1 ? 1.468 : 1.162, i);
  }
  a.section();
  tree.finish();
}

function nursery(a: Art) {
  const rnd = randomStream(42);
  const patches = Array.from({ length: 6 }, () => new Paint(true));
  for (let i = 0; i < 167; i++) {
    const angle = rnd() * tau;
    const distance = 8 + 25 * rnd(),
      x = Math.sin(angle) * distance,
      z = Math.cos(angle) * distance;
    if (Math.abs(x) < 3 && z > 8) continue;
    const p = patches[Math.floor((angle * patches.length) / tau)];
    p.base.copy(a.here(x, z, 0, angle, 0.48 + rnd() * 0.62).base);
    for (let k = -1; k <= 1; k++) {
      const h = 0.35 + (1 + Math.sin(k + i)) * 0.14;
      p.add("plume", k === 0 ? 0x349143 : leaf, 0.136 * k, 0.225, 0, 0.145, h, 0.081, 0, 0, -k * 0.618);
    }
    if (i % 3 === 1) {
      const hue = i % 2 ? 0xfd576a : 0xffb222;
      p.add("stick", milk, 0.3, 0.262, 0.261, 0.107, 0.51, 0.097)
        .add("cap", hue, 0.304, 0.594, 0.24, 0.39, 0.421, 0.372)
        .add("bead", milk, 0.34, 0.822, 0.17, 0.093);
    } else if (i % 3 === 2) rosette(p, 0.37, 0.07, 0.15, 0.413, 0xfc6c96);
  }
  for (const patch of patches) a.group.add(patch.bake("soft"));
  a.align(seedPatch);
  rosette(a.solid, 0, 0.039, 0, 2.122, leaf);
  a.light.add("ring", sun, 0, 0.122, 0, 2.236, 2.236, 0.69, half);
  a.here(17, -4, 11.24);
  for (let i = 0; i < 6; i++) {
    const r = 0.883 * Math.sin(((i + 1) * Math.PI) / 7) + 0.295;
    a.solid.add("orb", i % 2 ? 0xe4942f : gold, 2.48, 1.04 + i * 0.489, 0, r, 0.45, r);
  }
  a.solid.add("orb", ink, 2.48, 1.427, 0.994, 0.334, 0.313, 0.106);
  a.here(-24.45, 11.14, 12.28, 0.264);
  for (let j = 0; j < 2; j++) {
    a.solid
      .add("tile", j ? 0x19a8a5 : 0xe74045, -1.4, 0.153 + j * 0.327, -0.8, 1.102, 0.351, 1.363, 0, j * 0.35)
      .add("box", milk, -1.42, 0.144 + j * 0.327, -0.747, 1.124, 0.18, 1.416, 0, j * 0.35);
  }
  // Warm strings of lights draw the eye across to the branches at dusk.
  for (const [x, z, h, dx, dz, dy] of [
    [-13, 8, 12.5, -14, -6, 17.3],
    [14, 1, 31.2, 11, 10, 35.3],
    [-6, -15, 22.3, 5, -16, 25.49],
    [-6, 23, 5, 6, 23, 5],
  ]) {
    const m = new T.Vector3();
    const q = new Paint();
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      const v = a.pos(x + (dx - x) * t, z + (dz - z) * t, h + (dy - h) * t - 1.37 * Math.sin(t * Math.PI));
      if (j) q.rod(cedar, m.toArray(), v.toArray(), 0.038);
      m.copy(v);
      if (j % 2 === 1) {
        a.align(v);
        lantern(a.solid, a.light, 0, -0.344, 0, 0.648);
      }
    }
    a.group.add(q.bake("soft"));
  }
}

export function canopy(a: Art) {
  // The fringe, the crown above the last hut and the forest floor almost
  // never fit in frame together. The lodges have individual bounds.
  a.section();
  trunk(a);
  nursery(a);
  a.section();
  drift(a, a.pos(0, 0), 0xffdd94, "petal", 30, 38, 225, 0.105, 0.099);
  cottage(a, -13.84, 8.312, 9.32, 2.11, rose, 0.785);
  cottage(a, -9.91, -13.33, 18.98, 0.651, 0xe74952, 0.913);
  cottage(a, -4.99, -16.16, 19.11, -0.311, 0x137a67, 0.74);
  cottage(a, 14.73, -2.941, 27.13, -1.186, 0xec5837, 0.915);
  cottage(a, 12.237, 10.623, 32.04, -2.48, 0x207c82, 0.779);
  cottage(a, 2.717, -2.322, 39.55, -0.67, 0xf44555, 1.04);
  cottage(a, -21, -16.7, 6.17, 0, 0x128264, 0.81);
  for (const s of sides) {
    a.here(s * 6, 23);
    a.solid
      .add("barrel", cedar, 0, 2.498, 0, 0.173, 5.29, 0.173)
      .add("cap", rose, 0, 5.116, 0, 0.659, 0.675, 0.659);
    // Path markers use the shape of Mossbell's bud.
    a.here(s * 3.6, 17);
    a.solid
      .add("barrel", cedar, 0, 0.648, 0, 0.237, 1.42, 0.237)
      .add("plume", leaf, 0.173, 1.533, 0, 0.164, 0.493, 0.211, 0, 0, -0.667);
    a.light.add("plume", gold, 0, 1.681, 0, 0.274, 0.648, 0.277);
  }
}

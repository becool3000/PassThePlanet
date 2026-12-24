// The headland, sea cliffs and bridges.
// Bake small painted details by neighbourhood and keep physics in world.ts.
import * as T from "three";
import { sandCrabs } from "./crabs";
import { point, gates, pickups } from "./atlas";
import { Paint, anchored, clearView, hard, randomStream } from "./models";
import { direction, R, sprayShelf } from "./world";

const gold = 0xffc653,
  ivory = 0xfff1ce,
  dark = 0x523f57,
  cedar = 0xb86441,
  pine = 0x148177;
const teal = 0x109d9b,
  salmon = 0xff675e,
  stone = 0x917c83,
  sand = 0xffdfae;
const half = Math.PI / 2,
  PI = Math.PI;
type Random = () => number;

function tree(p: Paint, rand: Random, blush: boolean) {
  const leaf = blush ? [0xb8484f, 0xdb6a50, 0xec8f56, 0xf2b96a] : [0x1c6455, 0x2b8159, 0x57a355, 0x8abb60];
  p.rod(cedar, [0, -0.55, 0], [-0.17, 1.79, 0], 0.27).rod(cedar, [-0.17, 1.7, 0], [0.31, 3.79, 0.17], 0.183);
  for (let i = 0; i < 4; i++) {
    const x = Math.sin(i * half),
      z = Math.cos(i * half);
    p.rod(cedar, [0, 0.37, 0], [x * 0.79, -0.11, z * 0.65], 0.151)
      .rod(0xa65744, [-0.11, 1.52 + i * 0.22, 0], [x * 1.19, 2.81 + i * 0.24, z * 0.86], 0.136)
      .add("crown", leaf[i > 1 ? 1 : 0], x * 1.22, 2.93 + i * 0.18, z * 1.11, 1.36, 1.02, 1.29, 0.2, i, 0.04)
      .add("crown", leaf[(i % 2) + 1], x * 1.19, 3.63 + i * 0.18, z * 1.18, 1.42, 1.19, 1.31, 0.26, i, 0.31)
      .add("crown", leaf[3], x * 1.28, 4.25 + i * 0.18, z * 1.38, 0.65, 0.58, 0.76, 0, i, 0.31);
    for (let j = 0; j < 3; j++) {
      const b = i * half + 0.72 * rand() - 0.36,
        r = 1.65 + rand() * 0.38;
      p.add(
        "bloom",
        blush ? 0xffde79 : rand() > 0.52 ? salmon : 0xffbc46,
        r * Math.sin(b),
        2.29 + i * 0.18 + rand() * 0.18,
        r * Math.cos(b),
        0.15,
        0.19,
        0.15,
      );
    }
  }
  p.add("crown", leaf[2], 0, 4.53, 0, 1.82, 1.54, 1.78, 0.19, 0.6).add(
    "crown",
    leaf[3],
    0.47,
    5.47,
    0.18,
    1.07,
    0.82,
    1.03,
    0.2,
    0.7,
    0.3,
  );
}
function flower(p: Paint, c: number) {
  p.add("stick", pine, 0, 0.19, 0, 0.026, 0.42, 0.026)
    .add("leaf", 0x4fba62, -0.074, 0.19, 0, 0.18, 0.057, 0.106, 0, 0, -0.5)
    .add("leaf", 0x24aa64, 0.114, 0.17, 0, 0.224, 0.078, 0.098, 0, 0, 0.47);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5;
    p.add(
      "bloom",
      c,
      0.101 * Math.cos(a),
      0.43 + 0.058 * Math.sin(a),
      0.089 * Math.sin(a),
      0.109,
      0.057,
      0.107,
      -0.54,
    );
  }
  p.add("bloom", gold, 0, 0.467, 0, 0.089, 0.087, 0.077);
}
function grass(p: Paint, rand: Random) {
  for (let i = 0; i < 4; i++) {
    const a = 1.54 * i,
      r = 0.062 + rand() * 0.07,
      y = rand() * 0.16 + 0.152;
    p.add(
      "leaf",
      i % 2 ? 0x54a64b : 0x9ccf47,
      Math.sin(a) * r,
      y * 0.42,
      Math.cos(a) * r,
      0.074,
      y,
      0.052,
      0.242 + rand() * 0.54,
      a,
    );
  }
}
function yard() {
  const p = new Paint(),
    g = new T.Group(),
    rand = randomStream(972);
  const grove = [
    [-7.05, -0.91, 1.05],
    [-11.8, -3.8, 1.19],
    [6.83, -2.5, 0.93],
    [10.8, -2.4, 1.4],
    [-17, 7, 1.15],
    [11, 6, 1.21],
    [-10, 15, 1.03],
    [19, 2, 1.34],
    [23, -7, 0.91],
    [-24, -5, 1.3],
    [-28, 0, 0.89],
    [-6, 20, 1.15],
    [14, 21, 1.22],
    [-27, -12, 0.94],
    [35, -7, 1.35],
    [37, -12, 0.86],
    [-14, 26, 1.13],
    [23, 24, 1.1],
  ];
  for (let i = 0; i < grove.length; i++) {
    const [x, z, s] = grove[i];
    tree(p.at(point("meadow", x, z), rand() * 6, s), rand, i % 4 === 1);
  }
  g.add(hard(g, p.bake()));
  // Sunny flower banks frame the empty patch on which Drip starts.
  const banks = [
    [-4.4, 0.4],
    [-3.3, 1.5],
    [-7, -2.5],
    [3.81, 0.85],
    [4.02, -0.7],
    [6.86, -3.5],
    [-5.53, -4],
    [-8.7, -7.3],
    [4.56, -7.8],
    [-12.7, -7.5],
    [-11, 3.3],
    [1, 5],
    [-4, 8.8],
    [11, 6.5],
    [7, 10.8],
    [12, -10.75],
    [17, -6],
    [-18, 6],
    [-21, -1.81],
    [-20, -12],
    [18, -10],
    [10, 21],
    [31, -11],
  ];
  const paint = [ivory, salmon, 0xffb820, 0xff8f9f, 0xfff0d8];
  for (const [u, v] of banks) {
    const c = paint[Math.floor(rand() * 5)];
    for (let j = 0; j < 19; j++) {
      const a = j * 2.39,
        r = 0.71 * Math.sqrt(j) * rand(),
        x = u + Math.cos(a) * r,
        z = v + Math.sin(a) * r;
      if (Math.hypot(x, z) < 2.7) continue;
      p.at(point("meadow", x, z), rand() * 6, rand() * 0.54 + 0.71);
      if (j < 6) flower(p, j % 3 ? c : ivory);
      else grass(p, rand);
    }
    p.at(point("meadow", u, v), rand() * 5)
      .add("stone", 0x788c68, 0, 0.11, 0, 0.58, 0.434, 0.52)
      .add("stone", 0x89ba46, 0.19, 0.28, 0, 0.393, 0.31, 0.38);
  }
  for (let i = 0; i < 250; i++) {
    const x = rand() * 54 - 27,
      z = rand() * 35 - 15;
    if (Math.hypot(x, z) < 2.67) continue;
    grass(p.at(point("meadow", x, z), rand() * 5, 0.45 + rand() * 0.79), rand);
  }
  g.add(hard(g, p.bake("soft")));
  // Worn stone paths point to each mentor. Individual stones keep the
  // silhouette of the hill and are spaced to leave a clean main trail.
  for (const [x, z, c] of [
    [0, -10, 0xffe7bd],
    [-9, -17, 0xffe3ad],
    [8, 14, 0xffbe65],
  ]) {
    const length = Math.hypot(x, z);
    for (let i = 2.5; i < length - 0.9; i += 0.66 + rand() * 0.54) {
      const k = i / length,
        w = (rand() - 0.5) * 1.24;
      const u = x * k + w,
        v = z * k + rand() * 0.26;
      p.at(point("meadow", u, v), rand() * 0.61).add(
        "stone",
        c,
        0,
        0.009,
        0,
        0.195 + 0.36 * rand(),
        0.074,
        0.176 + rand() * 0.133,
        0.173,
      );
    }
  }
  // A few beach stones and tide pools.
  for (let i = 0; i < 95; i++) {
    const x = rand() * 47 - 24,
      z = -14 - rand() * 7;
    const pos = point("meadow", x, z);
    if (pos.length() - R < -0.24) continue;
    p.at(pos, rand() * PI, rand() * 0.53 + 0.2).add("stone", i % 2 ? sand : 0xfca67c, 0, 0, 0, 0.53, 0.306, 0.397);
  }
  g.add(p.bake("soft"));
  return g;
}

function banner(color: number, symbol: number) {
  const g = new T.Group(),
    p = new Paint();
  p.add("rock", stone, 0, 0, 0, 0.436, 0.334, 0.4)
    .add("column", cedar, 0, 1.41, 0, 0.067, 3.32, 0.067)
    .add("column", gold, 0, 2.79, 0, 0.109, 0.18, 0.109)
    .add("leaf", gold, 0, 3.11, 0, 0.173, 0.347, 0.173)
    .add("box", dark, 0.542, 2.77, 0, 1.49, 0.086, 0.086);
  for (const s of [-1, 1]) {
    p.add("bead", ivory, 0.539 + s * 0.51, 2.769, 0, 0.088, 0.082, 0.081);
  }
  g.add(p.bake());
  p.add("box", color, 0.623, -0.56, 0, 0.97, 1.123, 0.035)
    .add("leaf", color, 0.623, -1.109, 0, 0.48, 0.36, 0.037)
    .add("box", gold, 0.623, -0.066, 0, 0.99, 0.073, 0.07);
  if (symbol === 0)
    p.add("bead", ivory, 0.623, -0.711, 0, 0.178, 0.189, 0.078).add(
      "spire",
      ivory,
      0.623,
      -0.523,
      0,
      0.191,
      0.408,
      0.082,
    );
  else if (symbol === 1)
    for (let i = 0; i < 3; i++)
      p.add("leaf", ivory, 0.529 + i * 0.11, -0.738 + i * 0.139, 0, 0.124, 0.286, 0.051, 0, 0, -1.03);
  else
    p.add("diamond", ivory, 0.623, -0.601, 0, 0.289, 0.339, 0.047).add(
      "leaf",
      color,
      0.623,
      -0.601,
      0,
      0.156,
      0.213,
      0.072,
    );
  const silk = p.bake();
  silk.position.y = 2.772;
  g.add(silk);
  return g;
}

function shelf() {
  const p = new Paint(),
    g = new T.Group();
  anchored(g, sprayShelf);
  p.add("rock", 0x6d6478, 0, -2.91, 0, 2.51, 2.82, 2.18, 0, 0.22)
    .add("column", 0xc08365, 0, -0.61, 0, 2.72, 1.05, 2.72)
    .add("column", sand, 0, -0.16, 0, 2.88, 0.25, 2.88)
    .add("column", 0x9cc950, 0, -0.04, 0, 2.74, 0.081, 2.74);
  for (const s of [-1, 1])
    p.add("rock", stone, 1.55 * s, -3.09, 0.7, 1.42, 2.67, 1.29).add(
      "rock",
      0x409477,
      1.67 * s,
      -0.49,
      -1,
      0.67,
      0.946,
      0.62,
    );
  p.add("column", cedar, 1.515, 0.55, 0.33, 0.072, 1.11, 0.072).add(
    "box",
    0xff4d51,
    1.78,
    0.98,
    0.33,
    0.568,
    0.334,
    0.081,
  );
  // A one-way landing with rules of its own: a spout lifts a diver up through it.
  g.add(p.bake());
  return g;
}
function seaArch() {
  const g = new T.Group(),
    p = new Paint();
  // The upper arch can be seen from spawn. Deep columns form the first
  // underwater gateway. Align the two halves with the gold current.
  anchored(g, direction(-7, -28).multiplyScalar(R), 0.056);
  for (const s of [-1, 1]) {
    const y = s > 0 ? 0.91 : 0.29;
    p.add("column", 0x437382, s * 5.2, y - 6, 0, 0.71, 13, 0.82)
      .add("column", 0x97d1b0, s * 5.2, y + 0.39, 0, 0.871, 0.72, 0.953)
      .add("column", gold, s * 5.2, y + 0.03, 0, 0.819, 0.138, 0.84);
    for (let k = 0; k < 4; k++)
      p.add("column", k % 2 ? 0x54aaad : gold, s * 5.2, y - 3.8 - k * 0.31, 0, 0.821, 0.191, 0.841);
    p.add("rock", 0x62a89d, s * 5.2, y - 10, 0, 1.85, 3, 1.82);
    for (let i = 0; i < 4; i++) {
      const a = 0.288 * i;
      const x = s * 5.18 * Math.cos(a),
        h = 5.07 * Math.sin(a) + y + 0.53;
      p.add("box", i % 2 ? 0x82cec2 : 0xa6e0c9, x, h, 0, 1.31, 1.32, 1.55, 0, 0, s * a).add(
        "box",
        0x3a9884,
        x,
        h + 0.37,
        -0.07,
        1.31,
        1,
        1.54,
        0,
        0,
        s * a,
      );
    }
    for (let i = 0; i < 5; i++) {
      const x = (3.18 + 0.34 * i) * s,
        h = 5 - (x * x - 10) * 0.12 + (s === 1 ? 0.48 : 0);
      p.add("leaf", i % 2 ? salmon : 0xff9772, x, h, -0.24, 0.162, 0.4 + 0.147 * i, 0.18, 0, 0, -0.13 * i * s);
    }
  }
  g.add(hard(g, p.bake()));
  return g;
}
function workshop() {
  const g = new T.Group(),
    p = new Paint();
  anchored(g, point("meadow", -8, 26), 2.87);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) p.add("column", cedar, s * 2.12, 1.47, z * 1.7, 0.12, 3.85, 0.12);
    p.add("box", salmon, s * 1.34, 3.69, 0, 3.07, 0.261, 4.32, 0, 0, -0.36 * s)
      .add("box", ivory, s * 1.34, 3.67, 2.12, 3.09, 0.214, 0.136, 0, 0, -0.36 * s)
      .add("box", dark, s * 2.11, 1.09, 0, 0.119, 0.078, 3.58)
      .add("box", gold, s * 2.11, 0.769, 0, 0.111, 0.078, 3.58);
  }
  p.add("box", 0x7b503e, 0, 1.235, -1.75, 4.32, 2.96, 0.231)
    .add("box", ivory, 0, 1.66, -1.588, 2.98, 1.72, 0.111)
    .add("orb", teal, -0.871, 1.59, -1.411, 0.479)
    .add("rock", 0x87cb62, -0.799, 1.795, -1.071, 0.286, 0.216, 0.163)
    .add("ring", gold, -0.86, 1.59, -1.06, 0.554, 0.554, 0.71, 0.81, 0, 0.46)
    .add("leaf", gold, 0.025, 1.73, -1.308, 0.178, 0.59, 0.103, 0, 0, -0.51)
    .add("bead", 0xffc365, 0.921, 1.558, -1.31, 0.317, 0.287, 0.294)
    .add("spire", 0xff9760, 0.922, 1.94, -1.31, 0.275, 0.548, 0.217);
  g.add(hard(g, p.bake()));
  return g;
}

function waterfall() {
  const p = new Paint(),
    g = new T.Group();
  anchored(g, point("meadow", 38, -20), -1.14);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = (2.53 + i * 0.155) * s,
        y = 5.09 - i * 1.44;
      p.add("rock", i % 2 ? stone : 0x856576, x, y, 1.2 - i * 0.15, 1.65, 1.59, 1.688, 0.13 * i, 0.27 * i).add(
        "rock",
        0x51985c,
        x,
        y + 1.07,
        1.27 - i * 0.14,
        1.43,
        0.83,
        1.412,
      );
    }
    p.add("rock", stone, s * 2.2, 1, -1.87, 2.51, 5.99, 2.21).add(
      "rock",
      0x537d54,
      s * 1.82,
      6.78,
      -1.82,
      2.2,
      1.47,
      2.39,
    );
  }
  p.add("rock", 0x705a73, 0, 2.54, -2.32, 3.52, 4.45, 1.13)
    .add("rock", 0x998587, 0, 5.85, 0.45, 4.5, 1.54, 3.12)
    .add("rock", 0x10afc4, 0, 0.052, 2.63, 2.88, 0.24, 2.31)
    .add("rock", 0x38cbcc, 0, 6.818, 1.621, 2.45, 0.25, 1.53);
  for (let j = 0; j < 17; j++)
    p.add(
      "bead",
      j % 2 ? 0xa6edf1 : ivory,
      Math.cos((6.31 * j) / 17) * 1.76,
      0.37,
      2.88 + 0.65 * Math.sin((6.31 * j) / 17),
      0.466,
      0.424,
      0.381,
    );
  g.add(hard(g, p.bake()));
  const fade = clearView(
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.54, depthWrite: false, vertexColors: true }),
  );
  for (let i = -6; i <= 6; i++) {
    p.add(
      "box",
      i % 2 ? 0xa0f6f0 : 0x4bd5da,
      i * 0.24,
      3.56,
      2.84,
      0.257,
      6.85 - Math.abs(i * 0.031),
      0.29,
      -0.043,
    ).add("bead", 0xc6fff7, i * 0.25, 6.81, 2.57, 0.261, 0.254, 0.543);
  }
  const water = p.bake("glow");
  water.material = fade;
  g.add(water);
  for (let j = 0; j < 8; j++)
    p.add(
      "leaf",
      0xc7ffff,
      Math.sin(j * 12.1 + 1) * 1.276,
      0.5 - (j % 4) * 0.43,
      0,
      0.047,
      j % 2 ? 0.34 : 0.65,
      0.053,
    );
  const foam = p.bake("glow");
  g.add(foam);
  return { g, foam };
}

function gull() {
  const p = new Paint();
  const g = new T.Group();
  p.add("orb", ivory, 0, 0, 0, 0.14, 0.134, 0.415)
    .add("orb", ivory, 0, 0.054, 0.302, 0.144, 0.146, 0.176)
    .add("bead", gold, 0, 0.036, 0.497, 0.074, 0.049, 0.152);
  for (const s of [-1, 1]) {
    p.add("bead", dark, s * 0.109, 0.082, 0.384, 0.032, 0.047, 0.035).add(
      "bead",
      ivory,
      s * 0.058,
      0.076,
      -0.38,
      0.061,
      0.044,
      0.179,
      0.287,
      s * 0.312,
    );
  }
  g.add(p.bake("soft"));
  for (const s of [-1, 1]) {
    p.add("bead", ivory, s * 0.408, 0.021, 0, 0.516, 0.081, 0.211, 0, 0, s * 0.076);
    for (let j = 0; j < 3; j++)
      p.add(
        "plume",
        j === 0 ? ivory : dark,
        s * (0.857 - 0.096 * j),
        -0.046,
        0.039 - 0.12 * j,
        0.053,
        0.337,
        0.079,
        0,
        s * (0.21 + j * 0.246),
        -s * 1.914,
      );
    g.add(p.bake("soft"));
  }
  return g;
}
// Floating foothills of Wingdian Heights, seen across the inlet.
// Their spires echo the rooftops players visit after riding up from Kite Peak.
function tideGardens() {
  const p = new Paint(),
    r = randomStream(88361);
  for (const [x, y, z, size] of [
    [-42, 16, -87, 0.86],
    [31, 14, -84, 0.77],
    [56, 17, -75, 0.45],
    [-21, 18, -98, 0.32],
  ]) {
    p.at(new T.Vector3(x, R + y, z), 0, size);
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628,
        d = 6 + r() * 2;
      const u = Math.cos(a) * d,
        v = Math.sin(a) * d * 0.72;
      const h = 4 + r() * 7;
      p.add("hill", i % 2 ? 0x596883 : 0x747696, u, -h * 0.5, v, 3.6, h, 3.1, 0, a, PI).add(
        "pebble",
        0x72c53e,
        u,
        -0.18,
        v,
        3.69,
        0.71,
        3.39,
      );
      if (i % 2 === 1) p.add("spire", 0x278064, u, 0.98, v, 1.2, 3.4, 1.19);
    }
    p.add("column", 0x92d13e, 0, 0, 0, 8, 0.62, 6);
    for (let i = -1; i < 2; i++) {
      const h = i === 0 ? 6.1 : 3.7,
        u = i * 3.27;
      p.add("column", 0xffedc9, u, h * 0.49, 0, 1.85, h, 1.85)
        .add("column", gold, u, h - 0.3, 0, 1.95, 0.31, 1.95)
        .add("spire", i === 0 ? 0xff5185 : 0xf57999, u, h + 1.53, 0, 2.64, 3.6, 2.6)
        .add("bud", gold, u, h + 3.35, 0, 0.32, 0.55, 0.32)
        .add("bud", 0x245299, u, h * 0.59, 1.78, 0.45, 0.8, 0.22);
    }
    for (let i = 0; i < 4; i++) {
      const h = 10 + i * 2.36;
      p.add("box", i % 2 ? 0x78eafa : 0x48b7f9, 2.2 + i * 0.64, -h / 2, 8, 0.71, h, 0.28).add(
        "leaf",
        0xb7faff,
        2.2 + i * 0.64,
        -h,
        8,
        0.44,
        3.5,
        0.29,
      );
    }
    for (let i = 0; i < 5; i++) p.add("bead", 0xfffcf6, 2 + i * 1.57, -13 - r() * 3, 7, 3, 1.5, 2.39);
  }
  return p.bake("soft");
}

// Keep a quiet lane through the flowers so gems stay readable.
function verge() {
  const p = new Paint(),
    r = randomStream(91317);
  const trail = pickups.filter((gem) => gem.region === "meadow");
  for (let i = 0; i < 650; i++) {
    const z = 3.5 - r() * 17,
      x = (r() < 0.5 ? -1 : 1) * (1.25 + r() * 11) + z * 0.17;
    if (Math.abs(x - z * 0.52) < 0.9 || Math.abs(x) < 1.28) continue;
    const pos = point("meadow", x, z);
    // Preserve the seeded spacing while leaving clearance for gem bobbing.
    const low = trail.some((gem) => gem.pos.distanceToSquared(pos) < 1.42);
    p.at(pos, r() * 6, (0.55 + r() * 0.94) * (low ? 0.32 : 1));
    if (i % 13 === 0) flower(p, [0xff77a9, ivory, 0xffc52f, 0xfff8ef][i % 4]);
    else
      for (let j = 0; j < 3; j++) {
        const h = 0.09 + r() * 0.25;
        p.add(
          "leaf",
          j % 2 ? 0xa4d435 : 0x61b334,
          (j - 1) * 0.088,
          0.52 * h,
          0.1 * r(),
          0.046,
          h,
          0.028,
          0.34,
          j * 2,
          (j - 1) * -0.54,
        );
      }
  }
  return p.bake("soft");
}
export function coast(scene: T.Scene) {
  const shore = new T.Group(),
    falls = waterfall(),
    arch = seaArch();
  const standards = [
    banner(teal, 0),
    banner(teal, 0),
    banner(0x6883c3, 1),
    banner(0x6883c3, 1),
    banner(0xdc633e, 2),
    banner(0xdc633e, 2),
    banner(0x985cae, 1),
  ];
  const spots = [
    [-9.31, -9.06, 0.61],
    [-12.59, -14.78, 0.45],
    [2.77, -8.19, -0.296],
    [-2.99, -9.72, 0.184],
    [6, 8.55, -2.51],
    [11.55, 12.86, -2.83],
  ];
  for (let i = 0; i < spots.length; i++) {
    anchored(standards[i], point("meadow", spots[i][0], spots[i][1]), spots[i][2]);
  }
  anchored(standards[6], gates[1].pos.clone().add(new T.Vector3(-2.41, 0, 0)), 0.21);
  const original = gull();
  const flock = Array.from({ length: 5 }, () => original.clone());
  const origin = point("meadow", 0, 0);
  shore.add(hard(shore, verge()), tideGardens(), yard(), shelf(), falls.g, workshop(), ...standards, ...flock);
  const crabs = sandCrabs(shore);
  scene.add(shore, arch);
  // @frame-begin
  function frame(t: number, active: boolean, pos: T.Vector3, dt: number, reduced: boolean) {
    arch.visible = active && pos.distanceToSquared(origin) < 120 * 120;
    shore.visible = arch.visible && pos.length() > R - 9;
    if (!shore.visible) return;
    crabs(dt, t, pos, reduced);
    for (let i = 0; i < standards.length; i++) {
      const fabric = standards[i].children[1];
      fabric.rotation.x = 0.22 + Math.sin(t * 2.7 + i) * 0.14 + 0.074 * Math.sin(t * 5.51);
      fabric.rotation.y = 0.035 * Math.sin(t * 4.22 + i);
    }
    falls.foam.position.set(0.13 * Math.sin(t * 4.32), 6.21 - ((t * 9.2) % 5.04), 3.07);
    for (let i = 0; i < flock.length; i++) {
      const o = flock[i],
        a = t * 0.24 + 0.39 * i,
        flap = 0.12 + Math.sin(t * 4 + i) * 0.39;
      o.position.set(Math.sin(a) * 25 - 3, R + 8 + Math.sin(t * 0.31 + i) * 1.37, Math.cos(a) * 14 - 28 - i);
      o.rotation.y = a + half;
      o.rotation.z = 0.21 * Math.cos(a);
      o.children[1].rotation.z = -flap;
      o.children[2].rotation.z = flap;
    }
  }
  // @frame-end
  function warmup(on: boolean) {
    shore.visible = arch.visible = on;
  }
  return { frame, warmup };
}

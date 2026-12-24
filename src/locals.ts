// Original painted NPCs. Each silhouette carries a clue about its lesson.
import { mossbell, saffra, skell, orra } from "./guides";
import { tint } from "./forms";
import * as T from "three";
import { areaOf, mentors, schools, teachers, villagers, secrets, type Element } from "./atlas";
import { emptied } from "./blight";
import { Paint, anchored, marker, outlined } from "./models";
import type { Area } from "./motion";
import type { Progress } from "./progress";

const ink = 0x242243,
  white = 0xfffaf0,
  gold = 0xffbb42,
  coral = 0xff6164,
  lagoon = 0x107d9b;
const signs = [-1, 1];
const half = Math.PI / 2;

function queen() {
  const p = new Paint(),
    e = new Paint(),
    trim = new Paint(),
    fin = new Paint(),
    wing = new Paint(),
    // The sceptre in one hand, its pearl, and the other hand.
    staff = new Paint(),
    pearl = new Paint(),
    palm = new Paint();
  // A curving tail and a mantle of scallop fins.
  p.add("orb", 0x173988, 0, 0.92, -0.22, 0.52, 0.59, 0.52, -0.43)
    .add("orb", lagoon, 0, 1.48, 0, 0.44, 0.69, 0.4)
    .add("bead", 0x96fff6, 0, 1.39, 0.28, 0.32, 0.52, 0.14, 0.15)
    .add("clay", 0x173988, 0, 2.53, -0.2, 0.99, 1.04, 0.82)
    .add("clay", 0x5cdad3, 0, 2.38, 0.04, 0.83, 0.8, 0.77)
    .add("clay", 0xaaffe3, 0, 2.19, 0.33, 0.69, 0.51, 0.5);
  for (const s of signs) {
    // Fin ears, curled locks, pearl drops, and cheek marks.
    for (let j = 0; j < 3; j++)
      p.add(
        "plume",
        j === 1 ? 0x32c8bb : 0x69f1cf,
        s * (0.95 + j * 0.024),
        2.61 - j * 0.2,
        -0.19,
        0.17,
        0.61 - j * 0.09,
        0.13,
        0,
        -0.4 * s,
        (0.71 - j * 0.52 - half) * s,
      );
    p.add("orb", 0x195fa4, s * 0.72, 2.25, -0.23, 0.38, 0.87, 0.49, 0, 0, s * 0.18)
      .add("orb", lagoon, s * 0.79, 1.69, -0.46, 0.33, 0.48, 0.35, -0.2, 0, -s * 0.52)
      .add("orb", 0x11458b, s * 0.37, 2.97, 0.46, 0.56, 0.34, 0.31, 0, 0, -s * 0.56)
      .add("ring", gold, s * 0.87, 2.12, 0.3, 0.13, 0.19, 0.15)
      .add("bead", white, s * 0.87, 1.96, 0.3, 0.094)
      .add("bead", 0xdb6488, s * 0.48, 2.19, 0.694, 0.115, 0.048, 0.032, 0, 0.55 * s)
      .add("bead", 0xca5eb4, s * 0.47, 1.29, -0.16, 0.21, 0.6, 0.33, 0, 0, 0.61 * s)
      .add("bead", gold, s * 0.36, 1.58, 0.05, 0.26, 0.19, 0.36);
    for (let j = 0; j < 3; j++) {
      trim.add("bead", white, s * (0.49 + 0.052 * j), 2.32 + 0.06 * j, 0.68 - j * 0.055, 0.032);
      wing.add(
        "plume",
        j % 2 ? 0x5898fa : 0x52dfec,
        s * (0.4 + 0.24 * j),
        1.16 - 0.12 * j,
        -0.71,
        0.19,
        0.81 - 0.07 * j,
        0.32,
        -0.62,
        0,
        -s * (0.43 + 0.23 * j),
      );
    }
    e.add("orb", ink, 0.293 * s, 0, 0.776, 0.109, 0.165, 0.053, 0, 0.34 * s)
      .add("bead", white, 0.293 * s + 0.018, 0.056, 0.835, 0.034)
      .add("bead", ink, 0.381 * s, 0.098, 0.769, 0.1, 0.03, 0.029, 0, 0.4 * s, 0.51 * s)
      .add("bead", ink, 0.29 * s, 0.243, 0.734, 0.117, 0.034, 0.03, 0, 0.4 * s, -0.27 * s);
    // Branch the crown in coral with small white tips.
    p.rod(gold, [0, 2.73, 0.84], [s * 0.57, 3.19, 0.58], 0.044)
      .rod(coral, [s * 0.34, 3.04, 0.42], [s * 0.55, 3.65, 0.37], 0.086)
      .rod(coral, [s * 0.46, 3.34, 0.41], [s * 0.8, 3.53, 0.39], 0.061)
      .rod(coral, [s * 0.8, 3.53, 0.39], [s * 0.87, 3.78, 0.35], 0.062)
      .rod(coral, [s * 0.55, 3.61, 0.37], [s * 0.45, 3.86, 0.32], 0.063)
      .add("bead", 0xffad91, s * 0.87, 3.78, 0.35, 0.078)
      .add("bead", white, s * 0.45, 3.88, 0.32, 0.082)
      .add("leaf", gold, s * 0.22, 3.37, 0.62, 0.16, 0.34, 0.12, 0, 0, -s * 0.29);
    fin.add("plume", 0x30c6bd, s * 0.29, 0.23, -0.38, 0.24, 0.65, 0.15, -0.53, 0, -s * 0.81);
  }
  p.add("ring", gold, 0, 3.19, 0, 0.745, 0.73, 1.9, half)
    .add("leaf", gold, 0, 3.5, 0.72, 0.26, 0.5, 0.14)
    .add("orb", white, 0, 3.49, 0.8, 0.142)
    .add("leaf", gold, 0, 2.86, 0.84, 0.114, 0.152, 0.085)
    .add("leaf", 0xf65d7b, 0, 2.86, 0.904, 0.065, 0.092, 0.054)
    .add("bead", ink, 0, 2.186, 0.833, 0.116, 0.056, 0.031)
    .add("bead", 0x9cfde0, 0, 2.221, 0.845, 0.137, 0.044, 0.029);
  staff
    .add("bead", 0x55e3d1, -0.76, 1.42, 0.36, 0.4, 0.14, 0.16, 0, 0, -0.21)
    .add("bead", 0xb5ffea, -1.06, 1.47, 0.45, 0.193, 0.21, 0.18);
  palm
    .add("bead", 0x67dfdb, 0.78, 1.3, 0.22, 0.18, 0.37, 0.16, 0, 0, 0.32)
    .add("bead", 0xb5ffea, 0.901, 1.1, 0.42, 0.173, 0.22, 0.17);
  for (let i = -4; i <= 4; i++)
    p.add(
      "bead",
      i === 0 ? coral : white,
      i * 0.112,
      1.458 + i * i * 0.013,
      0.46 - i * i * 0.013,
      i === 0 ? 0.11 : 0.069,
    );
  // The pearl inside the sceptre also lights the way at night.
  staff
    .rod(gold, [-1.08, 0.04, 0.54], [-1.19, 2.69, 0.54], 0.049)
    .add("leaf", gold, -1.19, 2.53, 0.54, 0.101, 0.26, 0.09)
    .add("band", gold, -1.21, 2.91, 0.54, 0.353, 0.39, 0.321)
    .add("leaf", gold, -1.21, 3.31, 0.54, 0.091, 0.21, 0.083);
  pearl.add("orb", 0xa5fffc, -1.21, 2.92, 0.54, 0.227).add("orb", white, -1.16, 2.98, 0.732, 0.051);
  fin.add("orb", 0x2066c5, 0, 0.18, 0.11, 0.32, 0.29, 0.69, -0.46);
  // Mother-of-pearl scales follow the swing of the tail. The little gold
  // scallop beneath the pearl catches the light from the other side too.
  for (const s of signs) {
    for (let i = 0; i < 4; i++)
      fin.add(
        "bead",
        i % 2 ? 0x89edec : 0x4cb0e1,
        s * (0.168 + 0.021 * i),
        0.24 + 0.036 * i,
        -0.12 - 0.102 * i,
        0.07 - i * 0.006,
        0.116,
        0.041,
        -0.37,
        0,
        s * 0.46,
      );
    for (let i = 0; i < 3; i++)
      staff.add(
        "plume",
        i === 2 ? 0xff955b : gold,
        -1.21 + s * (0.079 + 0.078 * i),
        2.62 + i * 0.046,
        0.58,
        0.045,
        0.144,
        0.047,
        0,
        0,
        -s * (0.36 + 0.326 * i),
      );
    p.add("ring", gold, s * 0.314, 1.88, -0.647, 0.196, 0.314, 0.57, 0, s * 0.31, -s * 0.45).add(
      "orb",
      0xffefcf,
      s * 0.382,
      1.629,
      -0.72,
      0.096,
    );
  }
  const shell = new Paint();
  for (let i = -5; i <= 5; i++) {
    shell
      .add(
        "bead",
        i % 2 ? 0xffe2b5 : 0xffb9a3,
        i * 0.25,
        0.12,
        0.07,
        0.28,
        0.26,
        1.47 - i * i * 0.023,
        0,
        0.08 * i,
      )
      .add(
        "bead",
        i % 2 ? 0xff9e9c : 0xffddbc,
        i * 0.28,
        1.08 - i * i * 0.027,
        -1.04,
        0.31,
        1.48 - i * i * 0.031,
        0.28,
        -0.37,
        0,
        -i * 0.136,
      );
  }
  shell.add("rock", 0xa36392, 0, -0.16, 0, 1.6, 0.42, 1.65);
  return { p, e, trim, fin, wing, shell, eyeY: 2.376, scale: 0.9, h: 4.45, hands: { staff, pearl, palm } };
}

function zephyr() {
  const p = new Paint(),
    e = new Paint(),
    trim = new Paint(),
    fin = new Paint(),
    wing = new Paint();
  const plum = 0x7a5ba7,
    buff = 0xffedbd,
    red = 0xd74d5d;
  p.add("orb", plum, 0, 1, 0, 0.49, 0.7, 0.49)
    .add("orb", buff, 0, 1, 0.22, 0.4, 0.55, 0.39)
    .add("clay", buff, 0, 1.89, 0, 0.67, 0.68, 0.64)
    .add("orb", ink, 0, 1.94, 0.27, 0.69, 0.25, 0.47)
    .add("orb", 0xe46837, 0, 1.731, 0.716, 0.134, 0.061, 0.182)
    .add("orb", gold, 0, 1.818, 0.751, 0.181, 0.102, 0.268, 0.117)
    .add("orb", red, 0, 1.375, 0, 0.63, 0.169, 0.58)
    .add("leaf", gold, 0, 1.36, 0.56, 0.104, 0.15, 0.07);
  for (const s of signs) {
    p.add("bead", ink, s * 0.219, 0.24, 0.072, 0.15, 0.305, 0.18)
      .add("bead", gold, s * 0.22, 0.12, 0.169, 0.183, 0.115, 0.31)
      .add(
        "bead",
        s === 1 ? gold : plum,
        s * 0.082,
        2.58,
        -0.06,
        0.091,
        s === 1 ? 0.42 : 0.32,
        0.21,
        -0.66,
        0,
        s * -0.19,
      )
      .add("ring", gold, 0.275 * s, 1.96, 0.692, 0.212, 0.203, 0.55, 0, s * 0.41);
    p.add("orb", 0xfff7dc, s * 0.275, 1.958, 0.614, 0.212, 0.188, 0.126, 0, 0.389 * s)
      .add("bead", 0xff8b78, s * 0.428, 1.774, 0.544, 0.101, 0.035, 0.04, 0, s * 0.41)
      .add("bead", plum, s * 0.274, 2.201, 0.556, 0.124, 0.037, 0.044, 0, s * 0.36, s * 0.17)
      .add("plume", buff, s * 0.572, 2.273, 0.022, 0.156, 0.283, 0.19, -0.42, 0, -s * 0.91)
      .add("bud", red, s * 0.231, 1.191, -0.482, 0.112, 0.425, 0.066, 0.45, 0, -s * 0.49);
    e.add("orb", ink, s * 0.251, 0, 0.751, 0.096, 0.139, 0.027, 0, s * 0.29).add(
      "bead",
      white,
      s * 0.254 - 0.016,
      0.046,
      0.779,
      0.033,
    );
    for (let j = 0; j < 4; j++) {
      wing.add(
        "plume",
        j % 2 ? plum : buff,
        s * (0.591 + 0.167 * j),
        0.067 - j * 0.102,
        0.031,
        0.136,
        0.486,
        0.119,
        0,
        0,
        -s * (0.66 + j * 0.294),
      );
    }
    for (let j = 0; j < 4; j++)
      wing.add(
        "plume",
        j % 2 ? 0xffc485 : gold,
        (0.75 + j * 0.235) * s,
        0.15 - j * 0.09,
        -0.18,
        0.233,
        0.74,
        0.24,
        0.11,
        0,
        -s * (0.35 + j * 0.31),
      );
    trim.add("bead", white, s * 0.38, 1.98, 0.69, 0.038);
    fin.add("plume", plum, 0.104 * s, 0.18, -0.32, 0.18, 0.14, 0.59, 0.37, 0, -s * 0.35);
  }
  return { p, e, trim, fin, wing, shell: null, eyeY: 1.96, scale: 1, h: 3.53 };
}
function mica() {
  const palm = new Paint(),
    p = new Paint(),
    e = new Paint(),
    trim = new Paint(),
    fin = new Paint(),
    wing = new Paint();
  const fur = 0xa05e43,
    cream = 0xffd096;
  p.add("orb", fur, 0, 0.86, 0, 0.66, 0.68, 0.57)
    .add("clay", cream, 0, 0.804, 0.26, 0.474, 0.488, 0.355)
    .add("clay", fur, 0, 1.61, 0, 0.85, 0.73, 0.776)
    .add("clay", ink, 0, 1.65, 0.32, 0.828, 0.255, 0.53)
    .add("orb", 0xfb8791, 0, 1.47, 0.73, 0.232, 0.17, 0.25)
    .add("orb", lagoon, 0, 2.06, -0.019, 0.814, 0.449, 0.749)
    .add("orb", 0x57d8bd, 0, 2.055, 0, 0.95, 0.104, 0.876)
    .add("orb", 0xec7040, 0, 1.244, 0, 0.718, 0.157, 0.627)
    .add("plume", 0xffa242, -0.427, 1.049, 0.548, 0.137, 0.276, 0.078, Math.PI, 0, -0.506)
    .add("orb", 0xffb15e, -0.392, 1.189, 0.563, 0.124)
    .add("orb", 0x135f7b, 0, 2.17, 0.011, 0.104, 0.361, 0.684)
    .add("ring", 0x913c34, 0, 2.22, 0.796, 0.248, 0.248, 0.949)
    .add("arch", ink, 0, 1.274, 0.749, 0.106, 0.064, 0.087, 0, 0, Math.PI)
    .add("column", gold, 0, 2.22, 0.68, 0.25, 0.19, 0.25, half);
  trim
    .add("diamond", 0x74e9e9, 0, 2.22, 0.819, 0.219, 0.223, 0.149)
    .add("diamond", 0xfff6ac, 0, 2.227, 0.899, 0.174, 0.196, 0.084)
    .add("bead", white, -0.054, 2.283, 0.976, 0.049);
  for (const s of signs) {
    p.add("bead", ink, s * 0.264, 0.197, 0.161, 0.216, 0.24, 0.31);
    // One hand comes up to wave.
    (s > 0 ? palm : p)
      .add("bead", fur, s * 0.64, 1.04, 0.19, 0.216, 0.38, 0.23, 0, 0, s * 0.28)
      .add("bead", cream, s * 0.727, 0.8, 0.24, 0.19, 0.23, 0.23)
      .add("bead", 0x30c7b8, s * 0.748, 0.934, 0.243, 0.229, 0.104, 0.222, 0, 0, s * 0.24);
    p.add("orb", cream, 0.282 * s, 1.417, 0.606, 0.253, 0.18, 0.19, 0, s * 0.489)
      .add("bead", 0xb44558, s * 0.093, 1.45, 0.959, 0.044, 0.035, 0.02, 0, s * 0.373)
      .add("bead", 0xf38864, s * 0.5, 1.494, 0.632, 0.105, 0.049, 0.033, 0, s * 0.562)
      .add("orb", 0x42314b, s * 0.265, 0.138, 0.234, 0.243, 0.147, 0.331)
      .add("ring", gold, s * 0.315, 1.718, 0.805, 0.185, 0.171, 0.61, 0, s * 0.265)
      .add("bead", gold, s * 0.636, 2.153, 0.491, 0.059)
      .add("plume", 0x64dccc, s * 0.239, 0.911, -0.586, 0.084, 0.551, 0.071, 0.337, 0, -s * 0.2);
    e.add("orb", 0xffe6a6, 0.315 * s, 0.024, 0.819, 0.145, 0.129, 0.068, 0, s * 0.291)
      .add("orb", ink, 0.306 * s, 0.021, 0.878, 0.087, 0.113, 0.041)
      .add("bead", white, 0.305 * s - 0.024, 0.054, 0.918, 0.026);
    wing.add("leaf", s === 1 ? 0xffb546 : 0xff6b55, 0.328 * s, 0.23, -0.55, 0.32, 0.83, 0.31, -0.45, 0, -s * 0.35);
  }
  fin
    .add("barrel", 0x5e3f59, 0, 0.384, -0.391, 0.576, 0.941, 0.365)
    .add("barrel", 0xa35d3e, 0, 0.492, -0.407, 0.579, 0.462, 0.371)
    .add("tile", gold, 0, 0.362, -0.786, 0.17, 0.181, 0.075)
    .add("barrel", 0xa85d37, 0, -0.131, -0.389, 0.128, 1.073, 0.147, 0, 0, half);
  return { p, e, trim, fin, wing, shell: null, eyeY: 1.687, scale: 1, h: 3.08, hands: { palm } };
}
const makers = { water: queen, air: zephyr, rock: mica, forest: mossbell, fire: saffra, ice: skell, star: orra };

// Nymara away from her shell, with hands that move. She faces along z.
export function regent() {
  const { p, e, trim, fin, wing, eyeY, scale, hands } = queen(),
    g = new T.Group(),
    body = new T.Group(),
    eyes = e.bake("glow"),
    tail = outlined(fin.bake("enamel")),
    cape = outlined(wing.bake("enamel"));
  tail.position.set(0, 0.39, -0.44);
  eyes.position.y = eyeY;
  body.scale.setScalar(scale);
  // Each hand turns about its shoulder.
  const arm = (x: number, y: number, z: number, ...parts: T.Object3D[]) => {
    const pivot = new T.Group();
    pivot.position.set(x, y, z);
    pivot.userData.y = y;
    for (const part of parts) part.position.set(-x, -y, -z);
    if (parts.length) pivot.add(...parts);
    return pivot;
  };
  const arms = [
    arm(-0.5, 1.5, 0.3, outlined(hands.staff.bake("enamel")), hands.pearl.bake("glow")),
    arm(0.6, 1.5, 0.15, outlined(hands.palm.bake("enamel"))),
  ];
  body.add(outlined(p.bake("enamel")), eyes, trim.bake("glow"), cape, tail, ...arms);
  g.add(body);
  return { g, body, eyes, tail, cape, arms, pearl: new T.Vector3(-0.71, 1.42, 0.24) };
}

// How each of them waves: the side of the hand, its shoulder, how far it lifts,
// how wide it swings and how far it reaches out past a round head. Orra has both wings to do it with.
const hello: Record<Element, { side: number; at: [number, number]; lift: number; swing: number; reach: number }> = {
  water: { side: 1, at: [0.6, 1.5], lift: 1.95, swing: 0.3, reach: 0.16 },
  air: { side: 1, at: [0.45, 0.02], lift: 0.62, swing: 0.36, reach: 0 },
  rock: { side: 1, at: [0.56, 1.2], lift: 1.65, swing: 0.36, reach: 0.3 },
  forest: { side: 1, at: [0.62, 0.12], lift: 1.7, swing: 0.36, reach: 0.34 },
  fire: { side: -1, at: [0.6, 0.12], lift: 1.65, swing: 0.36, reach: 0.34 },
  ice: { side: 1, at: [0.62, -0.02], lift: 1.9, swing: 0.32, reach: 0.06 },
  star: { side: 0, at: [0.34, 0.3], lift: 0.1, swing: 0.42, reach: 0 },
};
// Hangs a part from a shoulder, so that it turns there.
function hinge(x: number, y: number, part: T.Object3D) {
  const pivot = new T.Group();
  pivot.position.set(x, y, 0);
  part.position.set(-x, -y, 0);
  return pivot.add(part);
}
// The two sides of a pair of sleeves or wings, sharing one set of points.
function pair(whole: T.Mesh, x: number, y: number) {
  const index = whole.geometry.index!.array,
    at = whole.geometry.getAttribute("position"),
    both = new T.Group();
  const sides = signs.map((s) => {
    const mine: number[] = [];
    for (let i = 0; i < index.length; i += 3)
      if ((at.getX(index[i]) + at.getX(index[i + 1]) + at.getX(index[i + 2])) * s > 0) mine.push(index[i], index[i + 1], index[i + 2]);
    const geo = new T.BufferGeometry();
    for (const name of ["position", "normal", "color"]) geo.setAttribute(name, whole.geometry.getAttribute(name));
    geo.setIndex(mine);
    geo.computeBoundingSphere();
    const half = new T.Mesh(geo, whole.material);
    half.castShadow = whole.castShadow;
    half.receiveShadow = whole.receiveShadow;
    return hinge(s * x, y, outlined(half));
  });
  both.add(...sides);
  return { both, sides };
}

export function teacher(f: Element) {
  const g = new T.Group(),
    body = new T.Group();
  const made = makers[f](),
    { p, e, trim, fin, wing, shell, eyeY, scale, h } = made;
  const eyes = e.bake("glow"),
    tail = fin.bake("enamel"),
    greet = hello[f],
    sleeves = f === "water" ? null : pair(wing.bake("enamel"), ...greet.at),
    cape = sleeves?.both ?? outlined(wing.bake("enamel"));
  // Whatever moves when this one waves.
  let hands = sleeves ? sleeves.sides.filter((_, i) => signs[i] !== -greet.side) : [];
  tail.position.set(0, f === "water" ? 0.39 : 0.73, -0.44);
  if (f !== "water") cape.position.y = 1.28;
  eyes.position.y = eyeY;
  body.scale.setScalar(scale);
  body.add(outlined(p.bake("enamel")), eyes, trim.bake("glow"), cape, outlined(tail));
  if ("hands" in made) {
    const { staff, pearl, palm } = made.hands as Record<string, Paint>;
    hands = [hinge(greet.side * greet.at[0], greet.at[1], outlined(palm.bake("enamel")))];
    body.add(...hands);
    if (staff) body.add(outlined(staff.bake("enamel")), pearl.bake("glow"));
  }
  // Leaning back to look up goes with the way they face.
  body.rotation.order = "YXZ";
  const icon = marker(
    "!",
    f === "water" ? "#5deeff" : f === "air" ? "#ffd562" : "#" + tint[f].toString(16).padStart(6, "0"),
    1.05,
  );
  const store = marker("✦", "#ffda65", 0.9);
  if (shell) g.add(shell.bake());
  g.add(body, icon, store);
  anchored(g, mentors[f]);
  const inv = g.quaternion.clone().invert();
  const base = f === "air" ? -1.3 : f === "water" ? 0.45 : 1.1;
  body.rotation.y = base;
  const area = areaOf(teachers[f].region);
  return { f, g, inv, base, body, eyes, tail, cape, icon, store, h, area, greet, hands, home: area, cheer: 0 };
}

export function local(i: number) {
  const p = new Paint(),
    fin = new Paint();
  const color = [0xff985a, 0xfb6590, 0x9a84ef][i];
  const g = new T.Group(),
    body = new T.Group();
  p.add("clay", color, 0, 0.86, 0, 0.67, 0.66, 0.58)
    .add("clay", 0xffeac7, 0, 0.67, 0.225, 0.567, 0.472, 0.42)
    .add("orb", color, 0, 0.13, -0.16, 0.385, 0.51, 0.48, 0.43)
    .add("bead", ink, 0, 0.607, 0.654, 0.102, 0.074, 0.032)
    .add("bead", coral, 0, 0.572, 0.689, 0.061, 0.029, 0.015);
  for (const s of signs) {
    p.add("bead", ink, 0.251 * s, 0.833, 0.578, 0.095, 0.139, 0.052, 0, s * 0.33)
      .add("bead", white, 0.251 * s, 0.87, 0.635, 0.034)
      .add("plume", color, 0.72 * s, 1.04, 0, 0.155, 0.395, 0.122, 0, 0, -s * 1.146)
      .add("plume", 0xffed9b, 0.728 * s, 0.91, -0.026, 0.087, 0.262, 0.078, 0, 0, -s * 1.59)
      .add("orb", 0xf68a87, 0.373 * s, 0.714, 0.538, 0.082, 0.035, 0.033, 0, s * 0.52)
      .add("bead", gold, 0.62 * s, 0.842, 0.061, 0.096)
      .add("bead", 0xffd88b, 0.39 * s, 0.141, 0, 0.17, 0.33, 0.189, 0, 0, s * 0.57);
    fin.add("plume", color, s * 0.23, 0, 0, 0.192, 0.45, 0.11, 0, 0, -s * 0.77);
  }
  for (const s of signs) p.add("orb", 0xffeac7, s * 0.226, 0.848, 0.44, 0.224, 0.226, 0.138, 0, s * 0.32);
  if (i === 0) {
    // Oona carries her little shell broom.
    p.add("orb", 0xffd88b, 0.634, 0.539, 0.421, 0.143, 0.198, 0.165, -0.19, 0, 0.48)
      .add("orb", color, 0.562, 0.506, 0.197, 0.139, 0.207, 0.245, -0.481, 0, 0.276)
      .rod(0xbb7045, [0.544, 0.794, 0.388], [0.967, -0.062, 0.462], 0.034)
      .add("bead", gold, 0.889, 0.092, 0.451, 0.086);
    for (let j = 0; j < 4; j++)
      p.add(
        "bud",
        j % 2 ? 0xffd56f : 0xffb453,
        0.92 + j * 0.062,
        -0.055,
        0.46,
        0.051,
        0.192,
        0.074,
        0,
        0,
        0.21 + j * 0.201,
      );
    p.add("cap", 0xffeed5, 0, 1.469, 0.016, 0.431, 0.374, 0.269, 0, 0, -0.226).add(
      "orb",
      coral,
      0.247,
      1.468,
      0.205,
      0.094,
    );
  } else if (i === 1) {
    p.add("plume", 0xffefaa, -0.051, 1.557, 0, 0.138, 0.373, 0.241, -0.41, 0, 0.196).add(
      "plume",
      coral,
      0.105,
      1.518,
      0,
      0.127,
      0.297,
      0.232,
      -0.59,
      0,
      -0.368,
    );
    for (const s of signs) p.add("ring", gold, s * 0.241, 0.829, 0.623, 0.194, 0.18, 0.821, 0, 0.352 * s);
  } else {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.2566;
      p.add(
        "bud",
        k % 2 ? 0xf56a96 : 0xff977f,
        -0.272 + 0.155 * Math.sin(a),
        1.432 + 0.155 * Math.cos(a),
        0.114,
        0.089,
        0.163,
        0.072,
        0,
        0,
        -a,
      );
    }
    p.add("bead", 0xfff3a8, -0.272, 1.432, 0.172, 0.107);
  }
  const tail = fin.bake("enamel");
  tail.position.set(0, -0.25, -0.52);
  const icon = marker("…", "#b1ffff", 0.72);
  icon.position.y = 2.38;
  body.add(outlined(p.bake("enamel")), outlined(tail), icon);
  g.add(body);
  anchored(g, villagers[i].pos);
  return { g, body, tail, inv: g.quaternion.clone().invert() };
}

export function residents(scene: T.Scene, progress: Progress) {
  const tutors = schools.map(teacher),
    people = villagers.map((_, i) => local(i));
  // The pearls summon Nymara's reflection in the palace. Share the actual
  // meshes, keeping the beach available to learn or buy another lesson.
  const audience = anchored(new T.Group(), secrets.find((s) => s.id === "crown")!.pos);
  audience.translateX(-1.55).translateZ(-0.23);
  const inv = audience.quaternion.clone().invert();
  const nymara = tutors.find((t) => t.f === "water")!;
  const reflection = nymara.body.clone();
  const eyes = reflection.children[nymara.body.children.indexOf(nymara.eyes)];
  const tail = reflection.children[nymara.body.children.indexOf(nymara.tail)];
  reflection.scale.setScalar(0.72);
  audience.add(reflection);
  scene.add(audience);
  const delta = new T.Vector3();
  for (const t of [...tutors, ...people]) scene.add(t.g);
  // On the last flight everybody is out on the ground, waving at the lens. The two who
  // live above and below it come to meet it there.
  let waving = false;
  function parade(on: boolean, out: Partial<Record<Element, T.Vector3>> = {}) {
    waving = on;
    for (const o of tutors) {
      const pos = out[o.f];
      if (!pos && o.area === o.home) continue;
      anchored(o.g, pos ?? mentors[o.f]);
      o.inv.copy(o.g.quaternion).invert();
      o.area = pos ? "meadow" : o.home;
    }
  }
  // @frame-begin
  function frame(dt: number, t: number, area: Area | "hidden", pos: T.Vector3, eye: T.Vector3) {
    const seen = waving ? eye : pos;
    for (let i = 0; i < tutors.length; i++) {
      const o = tutors[i],
        d = pos.distanceToSquared(o.g.position);
      o.g.visible = o.area === area && d < 62 * 62 && !emptied(o.g.position);
      if (!o.g.visible) continue;
      const sway = Math.sin(t * 2.6 + i),
        near = waving || d < 10 * 10,
        water = o.f === "water";
      const rel = delta.copy(seen).sub(o.g.position).applyQuaternion(o.inv);
      const yaw = near ? Math.atan2(rel.x, rel.z) : o.base;
      const diff = yaw - o.body.rotation.y;
      o.body.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 5));
      o.body.position.y = water ? 0.34 + sway * 0.07 : o.f === "air" ? 0.09 + 0.078 * sway : 0;
      o.body.rotation.z = 0.032 * sway;
      const blink = Math.abs(((t + i * 0.41) % 5.21) - 0.076);
      o.eyes.scale.y = 0.052 + 0.948 * T.MathUtils.smoothstep(blink, 0.015, 0.083);
      const breath = 1 + 0.018 * Math.sin(t * 3.4 + i);
      const size = water ? 0.9 : 1;
      o.body.scale.set(size / Math.sqrt(breath), size * breath, size / Math.sqrt(breath));
      o.tail.rotation.y = sway * 0.39;
      o.cape.rotation.x = Math.cos(t * 2.4 + i) * (o.f === "air" ? 0.38 : 0.082);
      o.icon.visible = !waving && !progress.learned(o.f);
      o.store.visible = !waving && !o.icon.visible;
      if (waving || o.cheer > 0.001) {
        o.cheer += ((waving && rel.lengthSq() < 55 * 55 ? 1 : 0) - o.cheer) * (1 - Math.exp(-dt * 3.5));
        const beat = Math.sin(t * 7.4 + i);
        o.body.rotation.x = -0.13 * o.cheer;
        if (!water) o.body.position.y += o.cheer * 0.2 * Math.abs(Math.sin(t * 3.7 + i));
        for (let j = 0; j < o.hands.length; j++) {
          const hand = o.hands[j],
            way = hand.position.x < 0 ? -1 : 1;
          hand.position.x = way * (o.greet.at[0] + o.greet.reach * o.cheer);
          hand.rotation.z = way * o.cheer * (o.greet.lift + o.greet.swing * beat);
          if (o.f === "star") hand.rotation.y = -way * o.cheer * 0.5 * beat;
        }
      }
      o.icon.position.y = o.store.position.y = o.h + 0.08 * sway;
    }
    audience.visible =
      area === "meadow" && progress.pearls === 5 && pos.distanceToSquared(audience.position) < 28 * 28 && !emptied(audience.position);
    if (audience.visible) {
      const rel = delta.copy(pos).sub(audience.position).applyQuaternion(inv);
      const diff = Math.atan2(rel.x, rel.z) - reflection.rotation.y;
      reflection.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 5));
      reflection.position.y = 0.21 + Math.sin(t * 1.9) * 0.073;
      reflection.rotation.z = Math.sin(t * 2.6) * 0.043;
      eyes.scale.y = (t + 0.18) % 5.21 < 0.13 ? 0.07 : 1;
      tail.rotation.y = Math.sin(t * 2.6) * 0.44;
    }
    for (let i = 0; i < people.length; i++) {
      const o = people[i];
      o.g.visible = area === "meadow" && pos.distanceToSquared(o.g.position) < (waving ? 3600 : 1024) && !emptied(o.g.position);
      if (!o.g.visible) continue;
      const rel = delta.copy(seen).sub(o.g.position).applyQuaternion(o.inv);
      const yaw = Math.atan2(rel.x, rel.z) - o.body.rotation.y;
      o.body.rotation.y += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (1 - Math.exp(-dt * 6));
      o.body.rotation.z = 0.048 * Math.cos(t * 2.2 + i);
      o.body.position.y = Math.sin(2 * t + i) * 0.15 + (waving ? 0.35 * Math.abs(Math.sin(t * 4.3 + i)) : 0);
      o.tail.rotation.y = 0.56 * Math.cos(5 * t + i);
    }
  }
  // @frame-end
  function warmup(on: boolean) {
    for (const o of [...tutors, ...people]) o.g.visible = on;
    for (const o of tutors) o.icon.visible = o.store.visible = on;
  }
  return { frame, parade, warmup, audience: audience.position };
}

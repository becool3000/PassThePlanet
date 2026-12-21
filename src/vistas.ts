// Landmarks above the playable paths in the two villages. The tracks and
// lanterns go in the village's fixed batches. Only the train and balloons
// need a moving transform.
import * as T from "three";
import { Paint, randomStream } from "./models";
import { MOLE } from "./moleconfig";

const brass = 0xe59138,
  honey = 0xffbc38,
  cream = 0xffedba,
  ink = 0x2f2747,
  jade = 0x1abca7,
  cherry = 0xe84248;
const half = Math.PI * 0.5;
const tau = Math.PI * 2;
const track = MOLE.cavern.domeRadius - 4.68;
const railY = 6.375;

// A narrow gauge railway above the bandstand. Two rails stand on stone
// corbels hewn out of the cavern wall. Scale the wall to the mine dome.
function gallery(p: Paint, light: Paint) {
  const rnd = randomStream(554728);
  const spans = 84;
  const radius = MOLE.cavern.domeRadius;
  const change = tau / spans;
  p.base.identity();
  for (let i = 0; i < spans; i++) {
    const a = i * change;
    for (const s of [-1, 1]) {
      const r = track + s * 0.478;
      p.rod(
        0xb79086,
        [r * Math.sin(a), railY, r * Math.cos(a)],
        [r * Math.sin(a + change), railY, r * Math.cos(a + change)],
        0.097,
      );
    }
  }
  for (let i = 0; i < spans; i++) {
    const a = i * change,
      r = Math.sin(a),
      s = Math.cos(a);
    const base = radius - 1.05 + rnd() * 0.724;
    p.base.makeRotationY(a).setPosition(base * r, 0, base * s);
    light.base.copy(p.base);
    const high = 7 + rnd() * 6;
    const twist = rnd() * 0.22 - 0.11;
    const tone = [0x634475, 0x494379, 0x503967, 0x694572, 0x333755][i % 5];
    // The rock behind the dig face stays clear of the stage.
    if (s > -0.73 || Math.abs(r) > 0.61) {
      p.add("rock", tone, 0, 0.95, 0, 1.663 + rnd() * 0.92, high, 1.1 + rnd() * 0.88, 0, twist, twist).add(
        "rock",
        0x363154,
        0,
        10.5,
        0,
        2.23,
        3 + rnd() * 4,
        1.79,
        0,
        0.43,
        -twist,
      );
      if (i % 3 === 1) {
        const h = 2 + rnd() * 4.23;
        p.add("leaf", 0x5593b9, 0, h * 0.371, -1.625, 0.964, h, 0.842, 0.19, a, 0.24);
        light.add("leaf", 0x70ebf3, 0, h * 1.03, -1.844, 0.327, 0.899, 0.379, 0.17, a, 0.24);
      }
      if (i % 4 === 2) {
        p.add("arch", brass, 0, 2.196, -1.85, 0.912, 0.974, 0.5).add(
          "column",
          ink,
          0,
          2.089,
          -1.72,
          0.958,
          0.246,
          0.991,
          half,
        );
        light.add("orb", 0xffcc62, 0, 2.204, -1.946, 0.56, 0.669, 0.163);
        p.add("box", ink, 0, 2.244, -2.073, 1.254, 0.092, 0.104).add(
          "box",
          ink,
          0,
          2.32,
          -2.053,
          0.078,
          1.619,
          0.176,
        );
      }
    }
    p.base.setPosition(r * track, 0, s * track);
    light.base.copy(p.base);
    p.add("box", i % 2 ? 0x8f5353 : 0x6c4455, 0, railY - 0.224, 0.02, 1.25, 0.236, 1.784);
    if (i % 3 === 0) {
      p.add("box", ink, 0, railY - 0.495, 1.557, 0.432, 0.513, 5.216)
        .add("stick", 0xba7043, 0, railY - 2.003, 1.56, 0.179, 5.173, 0.179, -0.978)
        .add("column", brass, 0, railY - 0.8, -0.683, 0.306, 0.209, 0.306);
      light.add("leaf", i % 2 ? 0xffcc65 : 0xfc9e52, 0, railY - 1.156, -0.683, 0.242, 0.443, 0.242);
    }
  }
  p.base.identity();
  light.base.identity();
}

function oreTrain() {
  const cars = new T.Group(),
    p = new Paint(),
    lamps = new Paint();
  for (let i = 0; i < 4; i++) {
    const a = -i * 0.105;
    p.base.makeRotationY(a).setPosition(track * Math.sin(a), railY, track * Math.cos(a));
    lamps.base.copy(p.base);
    p.add("box", ink, 0, 0.623, 0, 2.68, 0.223, 1.326)
      .add("box", honey, 0, 0.761, 0, 2.79, 0.121, 1.371)
      .add("box", ink, -1.45, 0.46, 0, 0.51, 0.145, 0.168);
    for (const s of [-1, 1]) {
      for (const x of [-0.809, 0.809]) {
        p.add("column", ink, x, 0.357, s * 0.494, 0.353, 0.208, 0.353, half)
          .add("column", cherry, x, 0.357, s * 0.599, 0.251, 0.07, 0.251, half)
          .add("bead", honey, x, 0.357, s * 0.66, 0.109);
      }
    }
    if (i > 0) {
      p.add("box", i % 2 ? 0x188a86 : 0x2a6ba1, 0, 1.084, 0, 2.297, 0.78, 1.258).add(
        "box",
        brass,
        0,
        1.494,
        0,
        2.461,
        0.132,
        1.355,
      );
      for (let j = -1; j <= 1; j++) {
        p.add(
          "leaf",
          j === 0 ? 0xe680f5 : 0x79e5ef,
          j * 0.57,
          1.543,
          0.123,
          0.467,
          j === 0 ? 0.842 : 0.535,
          0.418,
          0.23,
          0.5,
          -j * 0.429,
        );
        lamps.add(
          "leaf",
          j === 0 ? 0xffaeeb : 0x6cfef4,
          j * 0.704,
          1.773,
          0.191,
          0.287,
          0.425,
          0.287,
          0.21,
          0.5,
          -j * 0.396,
        );
      }
    } else {
      p.add("barrel", cherry, 0.527, 1.295, 0, 0.637, 1.688, 0.637, 0, 0, half)
        .add("column", brass, 1.337, 1.287, 0, 0.612, 0.184, 0.612, 0, 0, half)
        .add("column", ink, 1.442, 1.287, 0, 0.466, 0.131, 0.466, 0, 0, half)
        .add("column", ink, 0.931, 2.064, 0, 0.23, 0.744, 0.23)
        .add("column", cherry, 0.931, 2.361, 0, 0.337, 0.222, 0.337)
        .add("box", cherry, -0.725, 1.416, 0, 1.018, 1.555, 1.388)
        .add("box", jade, -0.725, 2.385, 0, 1.54, 0.319, 1.712)
        .add("box", honey, -0.725, 2.205, 0, 1.509, 0.094, 1.667);
      lamps
        .add("bead", cream, 1.5, 1.297, 0, 0.244, 0.395, 0.395)
        .add("box", 0xffd858, -0.727, 1.79, 0, 0.669, 0.611, 1.418);
    }
  }
  cars.add(p.bake("flat"), lamps.bake("glow"));
  return cars;
}
export function railway(root: T.Group, p: Paint, light: Paint) {
  gallery(p, light);
  const cars = oreTrain();
  root.add(cars);
  return cars;
}

// Big striped lift bags travel outside the walkable rim. Six little
// skiffs float at different heights. The small race markers stay clear.
export function flotilla(root: T.Group) {
  const boats = [];
  for (let j = 0; j < 6; j++) {
    const p = new Paint(),
      color = [cherry, jade, 0x8c72ec, 0xf275b2, 0xf46a2b, 0x1486cb][j];
    for (let k = 0; k < 12; k++) {
      const a = (tau * k) / 12;
      p.base.makeRotationY(a);
      p.add("bud", k % 2 ? 0xfff5e2 : color, 0, 3.14, 1.099, 0.516, 2.254, 0.93, 0.147, 0).add(
        "bead",
        honey,
        0,
        2.48,
        1.847,
        0.143,
      );
      if (k % 3 === 0) p.rod(0xa35e37, [0, 1.408, 0.995], [0, 0.366, 0.635], 0.046);
    }
    p.base.identity();
    p.add("orb", color, 0, 3.96, 0, 1.351, 1.568, 1.351)
      .add("column", honey, 0, 5.421, 0, 0.514, 0.162, 0.514)
      .add("bead", honey, 0, 5.622, 0, 0.257)
      .add("ring", honey, 0, 2.519, 0, 1.867, 1.867, 1, half)
      .add("roof", ink, 0, -0.012, 0, 0.541, 0.89, 0.541, Math.PI)
      .add("column", brass, 0, 0.071, 0, 0.707, 0.678, 0.707)
      .add("column", color, 0, 0.274, 0, 0.746, 0.132, 0.746)
      .add("column", honey, 0, 0.412, 0, 0.785, 0.14, 0.785);
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++) {
        p.add(
          "leaf",
          cream,
          0,
          0.285 - k * 0.132,
          (1.18 - k * 0.072) * s,
          0.15,
          0.19,
          0.716,
          -s * (0.59 - k * 0.29),
        );
      }
    const b = p.bake("flat");
    b.scale.setScalar(0.851 + (j % 3) * 0.204);
    root.add(b);
    boats.push(b);
  }
  return boats;
}

// The shortcut test uses radial distance. Match it with a round opening
// on both faces, a contrasting lip and a pair of Wingdian feathers.
export function raceWindow(p: Paint, r: number, cap: number, tint: number, track: number) {
  const enamel = [0x32b8ac, 0xe65282, 0x7953c6][track];
  const trim = 0x604b97;
  p.add("porthole", tint, 0, 0, 0, r, r, 2.32);
  p.add("ring", trim, 0, 0, 0, r * 2.12, r * 2.12, 3.42);
  for (const side of [-1, 1]) {
    const z = side * 1.147;
    p.add("ring", trim, 0, 0, z, r * 1.258, r * 1.258, 1.992)
      .add("ring", honey, 0, 0, z, r * 1.113, r * 1.113, 3.52)
      .add("ring", cream, 0, 0, z, r * 1.88, r * 1.88, 1.8);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI * 0.25,
        x = -Math.sin(a) * r * 1.561,
        y = Math.cos(a) * r * 1.561;
      p.add("leaf", i % 2 ? cream : enamel, x, y, z, i % 2 ? 0.176 : 0.4, i % 2 ? 0.304 : 0.55, 0.242, 0, 0, a);
    }
    for (let j = 0; j < 3; j++) {
      const y = 1.322 - j * 1.163,
        x = (r * 2.08 - j * 0.195) * side;
      p.add(
        "plume",
        j === 1 ? cream : enamel,
        x,
        y,
        0,
        0.725,
        1.56 - j * 0.197,
        0.51,
        0,
        0,
        (j * -0.231 - 0.918) * side,
      );
    }
  }
  const base = r * 2.07;
  if (cap > base) {
    p.add("column", tint, 0, (cap + base) / 2, 0, 0.93, cap - base, 0.93);
  } else {
    p.add("roof", enamel, 0, base + 0.325, 0, 1.41, 1.02, 1.41).add("bead", honey, 0, base + 1.071, 0, 0.48);
  }
  p.add("roof", trim, 0, -base - 0.25, 0, 1.28, 0.883, 1.28, Math.PI)
    .add("column", honey, 0, -base - 0.77, 0, 0.854, 0.218, 0.854)
    .add("leaf", enamel, 0, -base - 1.726, 0, 0.72, 1.142, 0.72);
}

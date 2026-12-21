// The two original decks share their layout with the house trim and
// approaches. Moving scenery stays with the village during exploration.
import * as T from "three";
import { point } from "./atlas";
import { CONFIG } from "./config";
import type { Area } from "./motion";
import { MOLE } from "./moleconfig";
import { nests, burrows } from "./neighborhoods";
import { flotilla, railway } from "./vistas";
import { anchored, Paint, randomStream } from "./models";

const half = Math.PI / 2,
  turn = 4 * half;
const gold = 0xffbe46,
  honey = 0xd07938,
  cream = 0xfff4df,
  ink = 0x39365b;

// These pieces are flush with the pavement. They are below Drip and
// should never dissolve when the camera rises over a ledge.
const pavement = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
function laid(p: Paint) {
  const floor = p.bake("flat");
  floor.material = pavement;
  floor.receiveShadow = true;
  return floor;
}
function heights() {
  const g = new T.Group(),
    p = new Paint(),
    light = new Paint();
  anchored(g, point("sky", 0, 0));
  const blue = 0x5c88bc;
  const candy = [0xe45384, 0x51b1c5, 0x8d64c4, 0xf38559];
  for (const [i, { cx, cz, h, face }] of nests.entries()) {
    const distance = h * 0.98,
      color = candy[i % 4];
    // Recess the dark door in a little iced dormer facing the spire.
    p.base.makeRotationY(face).setPosition(cx, 0, cz);
    p.add("column", color, 0, 0.74, distance - 0.68, 0.77, 1.38, 0.77, half)
      .add("ring", cream, 0, 0.75, distance + 0.07, 0.71, 0.71, 1.8)
      .add("ring", gold, 0, 0.75, distance + 0.105, 0.56, 0.56, 0.86)
      .add("bead", gold, 0.34, 0.71, distance + 0.145, 0.09)
      .add("bead", cream, 0, 0.02, distance + 0.16, 1.04, 0.13, 0.69);
    for (const s of [-1, 1]) {
      // Wings either side of a little golden portlight.
      for (let n = 0; n < 3; n++)
        p.add(
          "leaf",
          cream,
          s * (0.48 - 0.08 * n),
          1.94 - 0.102 * n,
          distance - 0.23,
          0.37,
          0.104,
          0.12,
          0,
          0,
          s * (0.62 - 0.16 * n),
        );
    }
    p.add("column", color, 0, 1.99, distance - 0.89, 0.37, 1.19, 0.37, half).add(
      "band",
      gold,
      0,
      1.99,
      distance - 0.28,
      0.32,
      0.32,
      0.42,
    );
    light.base.copy(p.base);
    light.add("column", 0xfff1ac, 0, 1.99, distance - 0.31, 0.31, 0.12, 0.31, half);
    for (let j = 0; j < 3; j++)
      p.add(
        "ring",
        j === 1 ? cream : color,
        0,
        h * 1.55 + 0.27 + j * 0.45,
        0,
        0.8 - j * 0.23,
        0.8 - j * 0.23,
        1.26,
        half,
      );
    p.add("bead", gold, 0, h * 1.55 + 1.82, 0, 0.21);
    // The first view from the ferry is the back of a house. A ribbon
    // of icing and four tiny round windows lead round to the front door.
    const edge = h * 0.865;
    p.add("ring", color, 0, h * 0.715, 0, edge, edge, 2.86, half).add(
      "ring",
      cream,
      0,
      h * 0.764,
      0,
      edge * 0.99,
      edge * 0.99,
      1.664,
      half,
    );
    for (let k = 0; k < 16; k++) {
      p.base.makeRotationY(face + (k * turn) / 16).setPosition(cx, 0, cz);
      p.add(
        "leaf",
        k % 2 === 0 ? cream : gold,
        0,
        h * 0.66,
        edge + 0.037,
        0.14,
        k % 2 === 0 ? 0.294 : 0.206,
        0.108,
      );
    }
    for (let j = 1; j < 5; j++) {
      p.base.makeRotationY(face + (j * turn) / 5).setPosition(cx, 0, cz);
      light.base.copy(p.base);
      const y = h * 0.425,
        z = h * 0.93;
      p.add("column", color, 0, y, z - 0.14, 0.689, 0.48, 0.689, half)
        .add("band", cream, 0, y, z + 0.088, 0.574, 0.574, 0.868)
        .add("band", honey, 0, y, z + 0.144, 0.447, 0.447, 0.64)
        .add("box", honey, 0, y, z + 0.191, 0.063, 0.834, 0.06)
        .add("box", honey, 0, y + 0.067, z + 0.191, 0.832, 0.067, 0.06)
        .add("bead", cream, 0, y - 0.59, z + 0.083, 0.775, 0.114, 0.391);
      for (const sign of [-1, 1]) {
        p.add("leaf", gold, sign * 0.712, y + 0.09, z - 0.008, 0.202, 0.338, 0.13, 0, 0, -sign * 0.78).add(
          "leaf",
          cream,
          sign * 0.707,
          y - 0.168,
          z - 0.033,
          0.144,
          0.279,
          0.138,
          0,
          0,
          -sign * 1.281,
        );
      }
      light.add("column", j % 2 ? 0xffdb76 : 0xffefb6, 0, y, z + 0.131, 0.44, 0.073, 0.44, half);
    }
  }
  p.base.identity();
  // Wind rose cut into the cloud. Follow the paving stones to the race gates.
  p.add("column", 0xffdeb2, 0, -0.119, 0, 4.65, 0.262, 4.65)
    .add("ring", gold, 0, 0.027, 0, 4.5, 4.5, 0.164, half)
    .add("column", cream, 0, -0.09, 0, 3.99, 0.22, 3.99)
    .add("column", honey, 0, 0.16, 0, 2.63, 0.46, 2.63)
    .add("roof", gold, 0, 0.68, 0, 2.68, 0.64, 2.68)
    .add("ring", gold, 0, 3.67, 0, 2, 2, 4.4, half)
    .add("ring", blue, 0, 4.28, 0, 1.99, 1.99, 2.73, half)
    .add("ring", gold, 0, 10.07, 0, 1.62, 1.62, 4.51, half)
    .add("roof", blue, 0, 21.82, 0, 1.96, 1.21, 1.96)
    .add("leaf", gold, 0, 23.36, 0, 0.91, 1.44, 0.91);
  for (let i = 0; i < 12; i++) {
    p.base.makeRotationY((i * turn) / 12);
    p.add("leaf", i % 3 ? 0x95c2d8 : blue, 0, 0.038, 3.16, 0.51, 0.018, i % 3 ? 0.75 : 1.13).add(
      "leaf",
      gold,
      0,
      3.56,
      1.95,
      0.37,
      0.75,
      0.22,
    );
    if (i % 3 === 0)
      p.add("band", cream, 0, 6.66, 1.74, 0.94, 0.94, 1.09)
        .add("column", blue, 0, 6.66, 1.68, 0.89, 0.4, 0.89, half)
        .add("leaf", gold, 0, 6.66, 1.97, 0.38, 0.67, 0.24);
  }
  p.base.identity();
  const stones = new Paint();
  for (const [i, [x, z]] of CONFIG.city.gates.entries()) {
    const stripe = [0x71c6ce, 0xef97b8, 0xa5a2df][i];
    for (let j = 1; j <= (i === 0 ? 12 : 5); j++) {
      stones.add("bead", stripe, x - j * 1.33, 0.015, z + 0.27 * Math.sin(j * 1.64), 0.45, 0.033, 0.32);
    }
    for (const s of [-1, 1]) {
      // Bunting follows the sides of each gate, leaving the opening clear.
      const side = z + s * 3.42;
      p.add("stick", honey, x, 2.57, side, 0.075, 5.27, 0.075)
        .add("bead", gold, x, 5.24, side, 0.17)
        .add("roof", blue, x, 0.24, side, 0.41, 0.57, 0.41)
        .add("leaf", stripe, x + 0.61, 4.69, side, 0.97, 0.48, 0.067, 0, 0.21);
      for (let k = 0; k <= 3; k++) p.add("column", cream, x, 1.36 + k * 0.96, side, 0.094, 0.54, 0.094);
    }
  }
  // Blue landing pad. The scalloped line stays outside the auto-ride
  // radius and the chevrons point up from both approaches.
  stones.base.makeTranslation(CONFIG.city.home[0], 0.094, CONFIG.city.home[1]);
  stones
    .add("ring", blue, 0, 0.016, 0, 2.11, 2.11, 0.724, half)
    .add("ring", cream, 0, 0.027, 0, 1.78, 1.78, 0.433, half);
  for (const s of [-1, 1])
    for (let j = 0; j < 2; j++) {
      const d = 0.695 - j * 0.936;
      stones.add("leaf", blue, -s * 0.38, 0.031, d, 0.191, 0.036, 0.826, 0, -s * 0.71);
      stones.add("leaf", cream, -s * 0.38, 0.044, d, 0.094, 0.03, 0.724, 0, -s * 0.71);
    }
  g.add(p.bake("flat"), light.bake("glow"), laid(stones));
  return g;
}

function lampSquare() {
  const g = new T.Group(),
    p = new Paint(),
    light = new Paint();
  anchored(g, point("cave", 0, 0));
  const { ledges, paths, pathWidth } = MOLE.cavern;
  const rng = randomStream(112685),
    plum = 0x665075,
    oak = 0xac6a49,
    brass = 0xe99b48;
  // The glowing edge strips still define the collision width of the bridges.
  for (const [a, b] of paths) {
    const [ax, az, ar] = ledges[a],
      [bx, bz, br] = ledges[b];
    const span = Math.hypot(bx - ax, bz - az) - ar - br;
    if (span < 1) continue;
    const n = Math.ceil(span / 0.57),
      length = span / n;
    p.base.makeRotationY(Math.atan2(bx - ax, bz - az)).setPosition(ax, 0, az);
    light.base.copy(p.base);
    for (let j = 0; j < n; j++) {
      const z = ar + (j + 0.5) * length;
      p.add("box", j % 2 ? oak : 0xc98756, 0, -0.06, z, pathWidth - 0.12, 0.176, length - 0.054);
      for (const s of [-1, 1]) p.add("box", ink, s * 0.46, 0.033, z, 0.077, 0.024, 0.08);
    }
    for (let j = 0; j <= n; j += Math.ceil(n / 2)) {
      const z = ar + j * length;
      for (const s of [-1, 1]) {
        p.add("box", ink, s * 0.76, -0.63, z, 0.22, 2.16, 0.22).add(
          "roof",
          brass,
          s * 0.76,
          0.47,
          z,
          0.19,
          0.14,
          0.19,
        );
        light.add("diamond", 0xffde78, s * 0.76, 0.59, z, 0.085, 0.12, 0.085);
      }
    }
  }
  p.base.identity();
  light.base.identity();
  for (const [x, z, r] of [...ledges.slice(0, 6), ledges[9]]) {
    p.add("column", plum, x, -0.19, z, r * 0.974, 0.399, r * 0.974)
      .add("ring", brass, x, 0.011, z, r * 0.9, r * 0.9, 0.185, half)
      .add("ring", ink, x, -0.57, z, r * 0.97, r * 0.97, 3.84, half);
    for (let i = 0; i < 16; i++) {
      const a = (i * turn) / 16;
      p.add(
        "leaf",
        i % 2 ? 0xcd8458 : 0xffc765,
        x + r * 0.82 * Math.cos(a),
        0.024,
        z + r * 0.82 * Math.sin(a),
        0.17,
        0.026,
        0.29,
        0,
        -a,
      );
    }
  }
  p.add("ring", brass, 0, 0.023, 0, 1.57, 1.57, 0.18, half);
  for (let i = 0; i < 8; i++)
    p.add(
      "leaf",
      0xdd9b5d,
      0.86 * Math.cos((i * turn) / 8),
      0.027,
      0.86 * Math.sin((i * turn) / 8),
      0.62,
      0.015,
      0.29,
      0,
      (-i * turn) / 8,
    );

  g.add(laid(p));
  // The lift is a little wooden gantry with a pulley and the same blue
  // chevrons as the way home in Wingdian Heights. Leave the cabin open.
  const [liftX, liftZ] = MOLE.cavern.lift;
  p.base.makeTranslation(liftX, 0, liftZ);
  light.base.copy(p.base);
  for (const s of [-1, 1]) {
    p.add("box", oak, s, 1.56, 0, 0.208, 3.17, 0.225)
      .add("column", ink, s, 0.21, 0, 0.269, 0.458, 0.269)
      .add("column", brass, s, 0.427, 0, 0.311, 0.109, 0.311)
      .add("box", brass, s, 2.92, 0, 0.255, 0.232, 0.262)
      .add("barrel", ink, s, 3.54, 0, 0.241, 0.274, 0.241)
      .add("roof", brass, s, 3.96, 0, 0.313, 0.289, 0.313)
      .add("stick", brass, s * 0.761, 6.35, 0, 0.021, 6, 0.021);
    light.add("orb", 0x96fdff, s, 3.61, 0, 0.218, 0.361, 0.218);
    for (let j = 0; j < 2; j++) {
      light.add("leaf", 0x88e3ff, -s * 0.21, 0.039, 0.231 - j * 0.474, 0.116, 0.026, 0.432, 0, -s * 0.716);
    }
  }
  p.add("box", ink, 0, 3.195, 0, 2.77, 0.311, 0.351)
    .add("box", brass, 0, 3.335, 0, 2.802, 0.091, 0.365)
    .add("column", honey, 0, 3.39, 0, 0.513, 0.466, 0.513, half)
    .add("band", brass, 0, 3.39, 0.214, 0.464, 0.464, 0.825)
    .add("band", brass, 0, 3.39, -0.214, 0.464, 0.464, 0.825);
  light.add("leaf", 0x80faff, 0, 3.39, 0, 0.175, 0.317, 0.387);

  // Small ovens with copper flues, round windows and warm door lintels.
  for (const { x, z, ang } of burrows) {
    p.base.makeRotationY(ang).setPosition(x, 0, z);
    p.add("arch", brass, 0, 1.19, -0.04, 0.65, 0.67, 0.91)
      .add("column", ink, 0, 1.21, -0.142, 0.537, 0.26, 0.537, half)
      .add("band", brass, 0.88, 1.65, -0.277, 0.39, 0.39, 0.57)
      .add("box", brass, 0.88, 1.65, -0.188, 0.055, 0.66, 0.079)
      .add("box", brass, 0.88, 1.65, -0.188, 0.66, 0.055, 0.079)
      .add("bead", gold, 0.31, 0.66, 0.029, 0.087)
      .add("column", brass, 0, 3.89, -2.94, 0.62, 0.29, 0.62)
      .add("column", ink, 0, 4.03, -2.94, 0.39, 0.059, 0.39);
    for (const s of [-1, 1]) {
      p.add("box", oak, 0.61 * s, 0.62, -0.063, 0.17, 1.26, 0.22).add(
        "rock",
        plum,
        s * 1.23,
        0.22,
        -0.55,
        0.56,
        0.39,
        0.52,
      );
    }
    light.base.copy(p.base);
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * (i + 0.5)) / 5;
      light.add(
        "leaf",
        0xffcf69,
        0.63 * Math.cos(a),
        1.2 + 0.68 * Math.sin(a),
        0.143,
        0.079,
        0.093,
        0.06,
        0,
        0,
        a - half,
      );
    }
  }
  light.base.identity();
  p.base.identity();
  // Violet quartz rising from the pit. Keep tips below foot level along the route.
  for (let i = 0; i < 50; i++) {
    const a = turn * rng(),
      r = 7 + 24 * rng(),
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    const h = 1.05 + rng() * (r > 24 ? 9 : 4.7);
    for (let j = -1; j <= 1; j++) {
      const t = h * (j ? 0.64 : 1);
      p.add(
        "leaf",
        j ? 0x6953a2 : 0x9f66c8,
        x + j * 0.84,
        -7 + t * 0.31,
        z,
        0.56,
        t * 0.69,
        0.62,
        0.11,
        a,
        j * 0.35,
      );
      light.add(
        "leaf",
        j ? 0x9063c5 : 0xd498f5,
        x + j * 0.86,
        -7 + t * 0.79,
        z,
        0.21,
        t * 0.17,
        0.25,
        0.11,
        a,
        j * 0.35,
      );
    }
  }
  // Constellations of hanging lamps between the stalactites.
  for (let i = 0; i < 43; i++) {
    const a = i * 2.4,
      r = 5 + 24 * rng(),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const y = 6 + 5 * rng();
    p.add("stick", 0x5a3946, x, y + 4, z, 0.026, 8, 0.026)
      .add("roof", brass, x, y + 0.3, z, 0.31, 0.19, 0.31)
      .add("column", ink, x, y - 0.29, z, 0.17, 0.12, 0.17);
    light.add("rock", i % 3 ? 0xffc151 : 0xffecae, x, y, z, 0.215, 0.3, 0.215);
  }
  const train = railway(g, p, light);
  g.add(p.bake("flat"), light.bake("glow"));
  return { cave: g, train };
}

export function villages(scene: T.Scene) {
  const { cave, train } = lampSquare(),
    sky = heights();
  const boats = flotilla(sky);
  scene.add(cave, sky);
  // @frame-begin
  function frame(area: Area | "hidden", time = 0, reduced = false) {
    cave.visible = area === "cave";
    sky.visible = area === "sky";
    const t = reduced ? 0 : time;
    if (cave.visible) train.rotation.y = t * 0.191 + 0.773;
    if (sky.visible)
      for (let i = 0; i < boats.length; i++) {
        const a = (turn * i) / boats.length + t * 0.028 + 0.161;
        const r = 42 + 8 * (i % 3);
        const b = boats[i];
        b.position.set(r * Math.sin(a), 3.51 + (i % 3) * 2.42 + 1.84 * Math.sin(0.524 * t + i), r * Math.cos(a));
        b.rotation.set(0.033 * Math.sin(t + i), a, 0.058 * Math.sin(t * 0.761 + i));
      }
  }
  // @frame-end
  function warmup(on: boolean) {
    cave.visible = sky.visible = on;
  }
  return { frame, warmup };
}

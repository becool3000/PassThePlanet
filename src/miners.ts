// Lamp Square characters share the same snout, headlamp and work boots.
// The concert crowd uses the same meshes split at the two shoulders,
// so the player can follow every pick stroke from across the chamber.
import * as T from "three";
import { Paint } from "./models";
import { MOLE } from "./moleconfig";
const { cream, fur, snout, gold } = MOLE.colors;
const ink = 0x2c2039,
  copper = 0xc56939,
  honey = 0xffcc58,
  brass = 0xef922d;
const sides = [-1, 1],
  half = Math.PI / 2;
const white = 0xffffff;
function coat(p: Paint, color: number) {
  p.add("orb", color, 0, 0.738, 0, 0.476, 0.511, 0.391).add("orb", color, 0, 1.441, 0.013, 0.571, 0.475, 0.512);
  for (const s of sides) p.add("bead", color, 0.443 * s, 1.65, -0.088, 0.16, 0.193, 0.13);
}
function face(p: Paint) {
  p.add("orb", cream, 0, 0.745, 0.187, 0.338, 0.401, 0.271)
    .add("orb", 0xa36650, 0, 1.283, 0.266, 0.435, 0.284, 0.33)
    .add("orb", ink, 0, 1.531, 0.144, 0.543, 0.207, 0.414)
    .add("arch", ink, 0, 1.203, 0.585, 0.084, 0.055, 0.066, 0, 0, Math.PI)
    .add("orb", snout, 0, 1.359, 0.567, 0.193, 0.133, 0.146)
    .add("bead", 0xffdeb0, -0.049, 1.417, 0.692, 0.046, 0.016, 0.014)
    .add("cap", brass, 0, 1.873, 0.004, 0.556, 0.405, 0.485)
    .add("orb", gold, 0, 1.735, 0.049, 0.604, 0.079, 0.6)
    .add("bead", 0xffde7d, 0, 1.919, 0.053, 0.063, 0.155, 0.461)
    .add("bead", ink, 0, 1.903, 0.475, 0.212, 0.213, 0.094)
    .add("bead", honey, 0, 1.903, 0.519, 0.178, 0.177, 0.082)
    .add("bead", 0xfff7c1, 0, 1.903, 0.567, 0.136, 0.137, 0.075)
    .add("bead", white, -0.033, 1.94, 0.618, 0.073, 0.071, 0.033);
  for (const s of sides) {
    p.add("bead", copper, 0.498 * s, 1.635, -0.009, 0.091, 0.117, 0.082)
      .add("bead", ink, 0.223 * s, 0.171, 0.037, 0.193, 0.193, 0.267)
      .add("bead", 0x493452, 0.223 * s, 0.108, 0.154, 0.21, 0.109, 0.243)
      .add("bead", cream, 0.203 * s, 1.296, 0.467, 0.177, 0.111, 0.156, 0, 0.266 * s)
      .add("bead", 0xb35159, 0.079 * s, 1.353, 0.693, 0.036, 0.027, 0.015, 0, 0.34 * s)
      .add("bead", 0xf17c67, 0.359 * s, 1.341, 0.438, 0.069, 0.043, 0.033, 0, 0.496 * s)
      .add("bead", cream, 0.216 * s, 1.537, 0.508, 0.075, 0.094, 0.041, 0, 0.186 * s)
      .add("bead", ink, 0.216 * s, 1.539, 0.534, 0.052, 0.083, 0.034, 0, 0.186 * s)
      .add("bead", white, 0.212 * s - 0.015, 1.57, 0.567, 0.019);
  }
}
function kerchief(p: Paint, color: number) {
  p.add("orb", color, 0, 1.059, 0, 0.502, 0.127, 0.431)
    .add("bud", color, -0.207, 0.909, 0.414, 0.129, 0.214, 0.046, -0.087, 0, -0.339)
    .add("bead", color, -0.303, 1.046, 0.361, 0.13, 0.105, 0.101);
}

function sleeve(p: Paint, color: number) {
  p.add("bead", color, 0, -0.204, 0, 0.173, 0.283, 0.186)
    .add("bead", cream, 0, -0.486, 0.087, 0.148, 0.137, 0.161)
    .add("bead", copper, 0, -0.363, 0.045, 0.178, 0.083, 0.177);
}
function pick(p: Paint) {
  p.add("barrel", copper, 0, -0.495, 0.297, 0.055, 1.081, 0.055, half).add(
    "bead",
    honey,
    0,
    -0.499,
    0.818,
    0.103,
    0.086,
    0.084,
  );
  for (const s of sides)
    p.add("plume", 0xc4ebf6, 0, -0.482 + 0.177 * s, 0.782, 0.068, 0.299, 0.069, s > 0 ? -0.38 : Math.PI + 0.38);
}
function tankard(p: Paint) {
  p.add("barrel", 0xde7933, 0, 0, 0, 0.247, 0.452, 0.241)
    .add("band", honey, -0.224, 0.022, 0, 0.141, 0.156, 0.374)
    .add("bead", cream, 0, 0.234, 0, 0.249, 0.091, 0.249)
    .add("bead", white, 0.073, 0.283, -0.054, 0.124, 0.064, 0.123);
  for (const s of sides) p.add("ring", gold, 0, 0.168 * s, 0, 0.242, 0.242, 0.361, half);
}

// Each surface colour or moving tool becomes one instanced draw, independent
// of the number of performers. White fabric and fur get a per-figure dye.
export function concertParts(compact = false) {
  const body = new Paint(compact),
    bib = new Paint(compact),
    features = new Paint(compact),
    arm = new Paint(compact),
    tool = new Paint(compact),
    cup = new Paint(compact);
  coat(body, white);
  kerchief(bib, white);
  face(features);
  sleeve(arm, 0x754c40);
  pick(tool);
  cup.base.makeTranslation(0, -0.49, 0.218);
  tankard(cup);
  return [body, features, bib, arm, tool, cup].map((p) => p.bake("satin"));
}

export function miner(withPick = false, color = 0x3ac9ba, withCup = false) {
  const g = new T.Group(),
    arm = new T.Group(),
    left = new T.Group(),
    p = new Paint();
  coat(p, fur);
  kerchief(p, color);
  face(p);
  const body = p.bake("satin");
  g.add(body, arm, left);
  arm.position.set(0.44, 1.25, 0.05);
  left.position.set(-0.44, 1.25, 0.05);
  sleeve(p, fur);
  if (withPick) pick(p);
  arm.add(p.bake("satin"));
  sleeve(p, fur);
  if (withCup) {
    p.base.makeTranslation(0, -0.49, 0.218);
    tankard(p);
  }
  left.add(p.bake("satin"));
  return { g, arm, left, body };
}

// Readable silhouettes for the two moving note lanes. Keep the gold load
// separate from the bucket so scoring can flash its own material.
export function waiter() {
  const p = new Paint();
  coat(p, fur);
  face(p);
  kerchief(p, 0x70dcd6);
  p.add("bead", cream, -0.35, 0.83, 0.256, 0.162, 0.116, 0.184)
    .add("bead", fur, 0.506, 1.57, 0.079, 0.156, 0.47, 0.177)
    .add("bead", cream, 0.554, 1.923, 0.135, 0.173, 0.148, 0.166);
  p.base.makeTranslation(0.544, 2.108, 0.154);
  tankard(p);
  return p.bake("satin");
}
export function oreCart() {
  const p = new Paint();
  p.add("tile", MOLE.colors.digLane, 0, 0.552, 0, 1, 0.561, 1.067)
    .add("tile", copper, 0, 0.771, 0, 1.102, 0.124, 1.174)
    .add("tile", ink, 0, 0.309, 0, 1.012, 0.127, 1.118)
    .add("leaf", honey, 0, 0.531, 0.562, 0.152, 0.136, 0.056);
  for (const s of sides) {
    p.add("tile", gold, s * 0.336, 0.55, 0.542, 0.074, 0.469, 0.04);
    for (const j of sides) {
      p.add("barrel", ink, s * 0.505, 0.228, j * 0.326, 0.215, 0.174, 0.215, 0, 0, half)
        .add("orb", honey, s * 0.602, 0.228, j * 0.326, 0.031, 0.117, 0.117)
        .add("bead", 0xffd699, s * 0.333, 0.543 + 0.092 * j, 0.568, 0.035);
    }
  }
  return p.bake("satin");
}

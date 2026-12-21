// Under the bay: buildings follow the curve of the seafloor. Luminous inlays
// use a fogged unlit pass so the city can be read from the dark entrance.
import * as T from "three";
import { point, temple as firstDrop } from "./atlas";
import { templeDoor } from "./temple";
import { Paint, anchored } from "./models";
import type { Progress } from "./progress";
import { R } from "./world";

const aqua = 0x1fc3bf,
  reef = 0x1a9799,
  moss = 0x39948b,
  gold = 0xfdb84c,
  cream = 0xffd9b1,
  dark = 0x252e54,
  stone = 0x557ca3,
  blue = 0x215789,
  rose = 0xfa7e82,
  light = 0xffea8f;
const half = Math.PI / 2,
  signs = [-1, 1];
const sea = (x: number, z: number, h = 0) => point("sea", x, z, h);

function windowLight(p: Paint, l: Paint, x: number, y: number, z: number, r: number) {
  p.add("bead", dark, x, y, z, r * 0.51, r * 0.82, r * 0.19).add(
    "band",
    gold,
    x,
    y,
    z + 0.021,
    r * 0.518,
    r * 0.764,
    r * 0.5,
  );
  l.add("bead", light, x, y, z + 0.059, r * 0.398, r * 0.653, r * 0.179);
}
function house(p: Paint, l: Paint, roof: number) {
  p.add("roof", moss, 0, -0.916, 0, 2.15, 2.73, 2.15)
    .add("column", cream, 0, 1.061, 0, 1.467, 2.19, 1.467)
    .add("column", reef, 0, 0.18, 0, 1.579, 0.27, 1.579)
    .add("column", blue, 0, 2.16, 0, 1.73, 0.24, 1.73)
    .add("column", gold, 0, 2.291, 0, 1.81, 0.098, 1.81)
    .add("cap", roof, 0, 2.991, 0, 1.765, 1.727, 1.765, 0, 0.32)
    .add("barrel", gold, 0, 3.735, 0, 0.55, 0.125, 0.55)
    .add("orb", dark, 0, 0.531, 1.312, 0.643, 1.28, 0.287)
    .add("orb", 0x9d4d52, 0, 0.49, 1.377, 0.503, 1.16, 0.287)
    .add("diamond", gold, 0.346, 0.79, 1.61, 0.093)
    .add("column", roof, 0, 3.89, 0, 0.271, 0.35, 0.271)
    .add("leaf", gold, 0, 4.279, 0, 0.216, 0.416, 0.216);
  for (const s of signs) {
    windowLight(p, l, s * 1.073, 1.284, 0.966, 0.52);
    p.add("bead", reef, s * 1.137, 0.27, 1.12, 0.468, 0.554, 0.351);
    for (let j = 0; j < 3; j++)
      p.add(
        "leaf",
        j % 2 ? rose : 0xff9168,
        s * (1.073 + 0.139 * j),
        0.678,
        1.139,
        0.108,
        0.423 - j * 0.042,
        0.162,
        0,
        0,
        -s * (0.085 + j * 0.367),
      );
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    p.add("stone", j % 2 ? cream : roof, 1.58 * Math.sin(a), 2.35, 1.58 * Math.cos(a), 0.491, 0.277, 0.252, 0, a);
  }
  l.add("bead", 0xa7fffd, 0, 3.892, 0, 0.278);
}
function pillar(p: Paint, l: Paint, x: number, y: number, z: number, h: number, w: number) {
  p.add("column", blue, x, y + h / 2, z, w * 0.54, h, w * 0.54)
    .add("roof", stone, x, y + 0.36, z, w * 1.03, 1.386, w * 1.03)
    .add("column", cream, x, y + h - 0.186, z, w * 0.81, 0.267, w * 0.81)
    .add("column", gold, x, y + h - 0.471, z, w * 0.617, 0.118, w * 0.617)
    .add("column", gold, x, y + 1.035, z, w * 0.7, 0.123, w * 0.7);
  l.add("leaf", 0xa0fff1, x, y + h * 0.531, z + w * 0.49, w * 0.23, h * 0.234, 0.124);
}
function palace() {
  const p = new Paint(),
    l = new Paint(),
    g = new T.Group();
  anchored(g, sea(-7, -56));
  // Low tiers, with the memorial basin open to swimmers from three sides.
  for (let j = 0; j < 5; j++)
    p.add(
      "column",
      j === 0 ? moss : j % 2 ? blue : 0xe9cba4,
      0,
      0.213 * j - 0.082,
      0,
      4.81 - j * 0.438,
      0.441,
      4.81 - j * 0.438,
    );
  p.add("column", aqua, 0, 0.931, 0, 2.98, 0.293, 2.98)
    .add("ring", gold, 0, 1.099, 0, 2.4, 2.4, 0.85, half)
    .add("arch", blue, 0, 3.98, -2.029, 3.68, 3.52, 4.63)
    .add("arch", aqua, 0, 3.953, -1.72, 3.85, 3.59, 1.62)
    .add("arch", gold, 0, 3.953, -1.399, 3.79, 3.54, 0.62);
  for (const s of signs) {
    pillar(p, l, 3.61 * s, -0.28, -1.67, 4.42, 1.061);
    for (let j = 0; j < 2; j++) {
      const x = (4.76 + j * 1.7) * s,
        h = 7.62 - j * 2.53;
      const z = -2.83 + j * 1.58;
      p.add("roof", stone, x, -0.87, z, 2.15, 4.17, 2.15)
        .add("column", cream, x, h * 0.49, z, 1.03, h, 1.03)
        .add("column", blue, x, h - 0.27, z, 1.359, 0.511, 1.359)
        .add("column", gold, x, h, z, 1.45, 0.137, 1.45)
        .add("orb", j ? reef : 0x319bba, x, h + 0.65, z, 1.38, 1.57, 1.38)
        .add("spire", gold, x, h + 2.369, z, 0.428, 1.53, 0.43);
      for (let k = 0; k < 2; k++) windowLight(p, l, x, h - 1.5 - 1.914 * k, z + 0.92, 0.89);
      l.add("orb", 0xffffcf, x, h + 3.159, z, 0.26);
    }
  }
  // The crown repeats the scallop motif of Nymara's throne on shore.
  for (let i = -6; i <= 6; i++) {
    const angle = i * 0.193;
    const y = 6.593 + 2.54 * Math.cos(angle) - i * i * 0.022;
    const x = 4.76 * Math.sin(angle);
    p.add(
      "bead",
      i % 2 ? 0xff987e : 0xffdae1,
      x,
      y,
      -3.845,
      0.874,
      3.57 - i * i * 0.033,
      0.619,
      -0.27,
      0,
      -i * 0.147,
    );
    l.add(
      "leaf",
      i % 2 ? 0xffca98 : 0xffeded,
      x,
      y,
      -3.367,
      0.204,
      2.75 - i * i * 0.023,
      0.179,
      -0.27,
      0,
      -i * 0.147,
    );
  }
  p.add("band", gold, 0, 8.288, -1.84, 1.356)
    .add("leaf", gold, 0, 10, -1.74, 0.291, 0.86, 0.27)
    .add("ring", gold, 0, 8.238, -1.93, 1.78);
  l.add("orb", 0xfbfff7, 0, 8.278, -1.84, 1.066);
  const pearls = Array.from({ length: 5 }, (_, i) => {
    const angle = (i - 2) * 0.486;
    const x = 2.46 * Math.sin(angle),
      y = 3.336 + 1.84 * Math.cos(angle),
      z = -0.56;
    p.add("band", gold, x, y, z, 0.424);
    const bead = new Paint().add("orb", 0xc2ffff, x, y, z, 0.34).bake("glow");
    g.add(bead);
    return bead;
  });
  g.add(p.bake("soft"), l.bake("glow"));
  return { g, pearls };
}
function town() {
  const g = new T.Group(),
    p = new Paint(),
    l = new Paint();
  const cottages = [
    [-16.4, -44, 0.85, 0.91, rose],
    [-15.8, -49, 0.78, 0.94, aqua],
    [-1.1, -48, -0.76, 0.82, 0x936cc7],
    [-3.4, -40, 2.6, 0.77, 0x4fbfa8],
    [3, -46.7, -0.43, 0.72, rose],
    [-12.5, -59, 1.65, 0.947, 0xd877ab],
  ];
  for (const [x, z, a, r, c] of cottages) {
    const pos = sea(x, z);
    house(p.at(pos, a, r), l.at(pos, a, r), c);
  }
  // Lanterns trace the climb from the gardens to the courtyard.
  for (const [x, z] of [
    [-13, -38],
    [-12, -42],
    [-6, -42],
    [-10, -46],
    [-4, -49],
    [-10, -54],
    [0, -52],
    [2, -51],
    [5, -54],
    [9, -56],
    [12, -59],
  ]) {
    const pos = sea(x, z);
    p.at(pos)
      .add("roof", stone, 0, 0, 0, 0.431, 0.729, 0.424)
      .add("column", gold, 0, 1.12, 0, 0.055, 1.842, 0.054)
      .add("band", gold, 0, 2.284, 0, 0.299)
      .add("spire", blue, 0, 2.73, 0, 0.4, 0.372, 0.4);
    l.at(pos).add("bead", 0xffdb82, 0, 2.204, 0, 0.228, 0.286, 0.223);
  }
  // Three arches, one already crumbling into the trench.
  for (const [x, z, a, k, h] of [
    [-8, -38, 0.19, 3.16, 5.7],
    [-20, -36, 1.18, 2.34, 2.67],
    [8, -54, -0.91, 2.93, 7.42],
  ]) {
    const v = sea(x, z);
    p.at(v, a);
    l.at(v, a);
    for (const s of signs) pillar(p, l, s * k, -1.057, 0, h + 1.065, 0.874);
    p.add("arch", stone, 0, h, 0, k, k, 3.36).add("arch", aqua, 0, h, 0.406, k, k, 1.23);
    for (let i = 0; i <= 8; i++) {
      const b = (i * Math.PI) / 8;
      p.add(
        "box",
        i === 4 ? gold : cream,
        k * Math.cos(b),
        h + k * Math.sin(b),
        0.65,
        0.598,
        0.484,
        0.418,
        0,
        0,
        b,
      );
    }
  }
  g.add(p.bake("soft"), l.bake("glow"));
  return g;
}

function wreck() {
  const g = new T.Group(),
    p = new Paint();
  anchored(g, sea(5, -40), -0.56);
  const oak = 0x9e504a;
  // Broken hull. Leave a wide gap in front for the captain's last log.
  for (const s of signs) {
    for (let x = -4; x < 5; x++) {
      if (s === 1 && x > -2 && x < 3) continue;
      const z = (2.15 - x * x * 0.075) * s,
        h = 1.52 + x * x * 0.091;
      p.add("box", x % 2 ? 0xc16a4c : oak, x, h * 0.228, z, 1.025, h, 0.272, s * 0.29, x * s * 0.152).add(
        "box",
        dark,
        x,
        h * 0.866 - 0.139,
        z + 0.184 * s,
        1.071,
        0.169,
        0.244,
        0,
        x * s * 0.155,
      );
      if (x % 2 === 0) p.add("ring", gold, x, h * 0.327, z + 0.164 * s, 0.291, 0.294, 0.619);
    }
  }
  p.add("tile", 0x6e3738, -3.73, 1.28, 0, 1.58, 0.32, 3.13)
    .add("tile", 0x83473f, 3.73, 1.37, 0, 1.58, 0.32, 3.36)
    .rod(oak, [-0.92, 0, -1.2], [1.39, 11.31, -2.04], 0.168)
    .rod(cream, [-2.9, 9.1, -1.89], [4.35, 7.8, -1.93], 0.113)
    .add("column", dark, 1.11, 9.921, -1.932, 0.953, 0.417, 0.953, -0.117, 0, -0.197)
    .add("box", rose, 2.1, 10.95, -1.99, 1.565, 0.679, 0.117, 0, 0, -0.141);
  for (let i = -4; i < 5; i++) {
    const x = i * 0.701,
      h = 5.841 - i * 0.116 + Math.abs(i) * 0.17;
    p.add(
      "box",
      i % 3 ? cream : 0xffc591,
      x + 0.136,
      h,
      -1.64 + 0.344 * Math.cos(i * 0.49),
      0.731,
      4.74 - Math.abs(i) * 0.382,
      0.082,
      -0.129,
      0,
      -0.216,
    );
  }
  p.add("ring", blue, 0.134, 6.46, -0.924, 0.678).add("leaf", blue, 0.132, 6.473, -0.915, 0.39, 0.557, 0.079);
  for (let j = 0; j < 4; j++) {
    const x = j % 2 ? 2.63 : -2.15,
      z = j % 2 ? 1.766 : 2.15;
    p.add("column", oak, x + j * 0.23, 0.536, z + j * 0.356, 0.431, 1.183, 0.431, 0, j * 1.6, 0.23 * j).add(
      "column",
      dark,
      x + j * 0.23,
      0.842,
      z + j * 0.356,
      0.469,
      0.157,
      0.469,
      0,
      j * 1.6,
      0.23 * j,
    );
  }
  g.add(p.bake("soft"));
  return g;
}

// The coloured sockets mirror the three feats on the World page.
// Face out across the level part of the trench, with a swimmable
// approach on both sides of the pillars.
export const templeCentre = firstDrop.pos.clone().setLength(firstDrop.pos.length() + 1.14);
function temple() {
  const p = new Paint(),
    l = new Paint(),
    g = new T.Group();
  anchored(g, templeCentre, -2.23);
  p.add("column", blue, 0, -1.35, 0, 3.859, 1.019, 3.85)
    .add("column", dark, 0, -0.777, 0, 3.917, 0.267, 3.917)
    .add("ring", aqua, 0, -0.63, 0, 2.823, 2.823, 0.645, half);
  for (const s of signs) {
    pillar(p, l, 2.74 * s, -1.65, -1.85, 6.62, 1.024);
    p.add("rock", stone, s * 3.48, 1.728, -2.16, 1.15, 4.84, 1.341, 0, 0, 0.153 * s).add(
      "leaf",
      0x7154a2,
      s * 2.67,
      5.88,
      -1.847,
      0.457,
      1.55,
      0.457,
    );
  }
  p.add("tile", blue, 0, 5.09, -1.855, 6.96, 0.787, 1.44).add("leaf", stone, 0, 5.58, -1.837, 4.107, 1.716, 1.221);
  for (let i = -3; i <= 3; i++) {
    const y = 5.6 - 0.117 * Math.abs(i);
    p.add("leaf", gold, i * 0.779, y, -0.932, 0.276, 0.395 - 0.032 * Math.abs(i), 0.21);
    l.add("leaf", 0x77ffeb, i * 0.779, y, -0.809, 0.16, 0.287 - 0.034 * Math.abs(i), 0.134);
  }
  g.add(p.bake("soft"), l.bake("glow"));
  return { g, door: templeDoor(g) };
}
export function aletia(scene: T.Scene, progress: Progress) {
  const court = palace(),
    shrine = temple(),
    city = new T.Group();
  const rest = [town(), wreck()];
  city.add(court.g, shrine.g, ...rest);
  scene.add(city);
  const origin = sea(-6, -50, 4);
  // @frame-begin
  function frame(dt: number, active: boolean, pos: T.Vector3, lit: number) {
    city.visible = active && pos.distanceToSquared(origin) < 62 * 62 && pos.length() < R + 2;
    if (!city.visible) return -1;
    for (let i = 0; i < 5; i++) court.pearls[i].visible = i < progress.pearls;
    const distance = pos.distanceToSquared(templeCentre);
    shrine.g.visible = distance < 39 * 39;
    if (!shrine.g.visible) return -1;
    return shrine.door.update(dt, lit, distance < 10 * 10, progress.found.has("temple"), progress.data.reduced);
  }
  // @frame-end
  function warmup(on: boolean) {
    city.visible = shrine.g.visible = on;
    for (const o of court.pearls) o.visible = on;
    shrine.door.warmup(on);
  }
  return { frame, warmup };
}

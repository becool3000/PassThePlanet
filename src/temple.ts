// The door remembers the three seals in the same order as the Journal.
// Separate each carving from its dark backing so a player without colour
// vision can read both the shape and whether the seal is lit.
import * as T from "three";
import { Paint, marker, clearView } from "./models";
import { beat } from "./trials";

const brass = 0xdb9447,
  gold = 0xffd575,
  lapis = 0x215187,
  ink = 0x16204c;
const signs = [-1, 1];
const notes = [0.035, beat / 2 + 0.035, beat + 0.035];

function carving(i: number) {
  const p = new Paint();
  if (i === 0) {
    // The tide
    p.add("orb", 0x49ffff, 0, -0.084, 0, 0.302, 0.299, 0.16)
      .add("spire", 0x49ffff, 0, 0.203, 0, 0.288, 0.62, 0.14)
      .add("orb", 0xf3ffff, -0.132, -0.069, 0.14, 0.062, 0.11, 0.03, 0, 0, -0.39);
  } else if (i === 1) {
    // The wings
    for (const s of signs) {
      for (let j = 0; j < 3; j++)
        p.add(
          "orb",
          0xe5fcff,
          (0.243 - j * 0.049) * s,
          0.195 - 0.169 * j,
          0,
          0.274 - 0.054 * j,
          0.087,
          0.084,
          0,
          0,
          s * 0.52,
        );
    }
    p.add("leaf", gold, 0, -0.037, 0.109, 0.11, 0.228, 0.097);
  } else {
    // The mountains
    p.add("spire", 0xff8147, -0.156, 0.053, 0, 0.294, 0.733, 0.19)
      .add("spire", 0xffbf68, 0.188, -0.045, 0.076, 0.29, 0.538, 0.197)
      .add("spire", 0xfff2b4, -0.156, 0.309, 0, 0.099, 0.244, 0.075);
  }
  return p.bake("glow");
}

function panels() {
  return signs.map((s) => {
    const p = new Paint();
    p.add("box", 0x23356d, s * 1.035, 1.614, -1.076, 2.07, 5.154, 0.304)
      .add("box", ink, s * 1.04, 1.8, -0.894, 1.74, 4.473, 0.089)
      .add("box", brass, s * 0.086, 1.8, -0.817, 0.14, 4.811, 0.148)
      .add("box", gold, s * 1.924, 1.8, -0.879, 0.086, 4.811, 0.086)
      .add("leaf", 0x2b798a, s * 0.58, 1.83, -0.774, 0.334, 0.76, 0.14);
    for (let i = 0; i < 3; i++) {
      p.rod(
        i === 0 ? gold : lapis,
        [s * 0.17, 3.124 + i * 0.38, -0.809],
        [s * 1.863, 1.92 + i * 0.38, -0.809],
        0.056,
      ).rod(
        i === 0 ? gold : lapis,
        [s * 0.17, 0.536 - i * 0.38, -0.809],
        [s * 1.863, 1.74 - i * 0.38, -0.809],
        0.056,
      );
    }
    return p.bake("flat");
  });
}

function memory() {
  const p = new Paint();
  p.add("orb", 0xffbf60, 0, -0.069, 0, 0.511, 0.518, 0.398)
    .add("spire", 0xffbf60, 0.056, 0.41, 0, 0.501, 0.953, 0.387, 0, 0, -0.14)
    .add("orb", 0xffdc82, 0.221, 0.78, 0, 0.196, 0.078, 0.089, 0, 0, -0.04)
    .add("orb", 0xffefbb, -0.103, -0.074, 0.12, 0.382, 0.412, 0.277);
  for (const s of signs) {
    p.add("orb", ink, s * 0.168, -0.067, 0.413, 0.049, 0.092, 0.038)
      .add("bead", 0xfffffa, s * 0.168 - 0.011, -0.036, 0.443, 0.019)
      .add("bead", 0xff854b, s * 0.272, -0.136, 0.365, 0.045, 0.036, 0.04);
  }
  p.add("orb", 0xffffff, -0.211, 0.218, 0.355, 0.056, 0.092, 0.026, 0, 0, -0.56).add(
    "arch",
    ink,
    0,
    -0.144,
    0.437,
    0.069,
    0.046,
    0.046,
    0,
    0,
    Math.PI,
  );
  return p.bake("glow");
}

export function templeDoor(root: T.Group) {
  const frame = new Paint();
  for (const s of signs)
    frame
      .add("box", lapis, s * 2.162, 1.927, -0.68, 0.31, 4.521, 0.451)
      .add("column", gold, s * 2.166, 3.82, -0.68, 0.33, 0.15, 0.33);
  frame
    .add("box", ink, 0, 1.53, -1.761, 4.193, 5.462, 0.219)
    .add("box", brass, 0, 4.207, -0.83, 5.1, 0.185, 0.63)
    .add("box", lapis, 0, 4.535, -0.87, 5.69, 0.616, 0.88)
    .add("column", ink, 0, 0.007, -0.14, 1.02, 1.395, 1)
    .add("column", gold, 0, 0.64, -0.14, 1.124, 0.179, 1.124);
  const altar = new Paint()
    .add("ring", 0xffd99e, 0, 2.07, -1.419, 1.275)
    .add("ring", 0x77ffe5, 0, 2.07, -1.487, 1.555, 1.555, 0.42)
    .add("ring", 0x78ffe5, 0, 0.745, -0.142, 0.98, 0.98, 0.51, Math.PI / 2);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    altar.add(
      "leaf",
      i % 2 ? 0x7ff4ff : 0xffd778,
      1.544 * Math.cos(a),
      2.07 + 1.544 * Math.sin(a),
      -1.294,
      i % 2 ? 0.152 : 0.258,
      0.093,
      0.075,
      0,
      0,
      a,
    );
  }
  const slots = [-1.63, 0, 1.63].map((x, i) => {
    const y = i === 1 ? 4.11 : 3.65;
    frame
      .add("column", ink, x, y, -0.479, 0.734, 0.389, 0.734, Math.PI / 2)
      .add("band", brass, x, y, -0.258, 0.672, 0.672, 0.618)
      .add("ring", gold, x, y, -0.18, 0.632, 0.632, 0.59);
    const glyph = carving(i);
    glyph.material = clearView(glyph.material.clone());
    glyph.position.set(x, y, -0.14);
    const spark = new Paint().add("ring", 0xfffcb6, 0, 0, 0, 0.694, 0.694, 0.535).bake("glow");
    spark.position.set(x, y, -0.183);
    root.add(glyph, spark);
    return { glyph, spark };
  });
  const halves = panels(),
    drop = memory(),
    ring = altar.bake("glow");
  const sign = marker("?", "#ffdd91", 0.774);
  sign.position.set(0, 1.878, -0.448);
  root.add(frame.bake("flat"), ring, drop, sign, ...halves);
  let elapsed = -1;
  // @frame-begin
  function update(dt: number, lit: number, near: boolean, claimed: boolean, reduced: boolean) {
    const prior = elapsed;
    if (claimed) elapsed = 2.6;
    else if (lit !== 7) elapsed = -1;
    else if (near || prior >= 0) elapsed = Math.max(0, prior) + dt;
    let answer = -1;
    for (let i = 0; i < 3; i++) {
      const { glyph, spark } = slots[i];
      const age = elapsed - notes[i];
      if (prior < notes[i] && age >= 0 && !claimed) answer = i;
      const echo = reduced || age < 0 || age > 0.48 ? 0 : Math.sin((Math.PI * age) / 0.48);
      const litUp = claimed || !!(lit & (1 << i));
      glyph.material.color.setScalar(litUp ? 1 : 0.095);
      glyph.scale.setScalar(1 + 0.31 * echo);
      spark.visible = litUp && age >= 0 && age < 0.48;
      spark.scale.setScalar(1 + 0.41 * echo);
    }
    const open = T.MathUtils.smoothstep(elapsed, 0.72, reduced ? 0.96 : 1.57);
    halves[0].position.x = -2.084 * open;
    halves[1].position.x = 2.084 * open;
    drop.visible = ring.visible = open > 0;
    sign.visible = !claimed && open === 0;
    drop.position.set(0, 1.809 + (reduced ? 0 : Math.sin(elapsed * 3.7) * 0.08), -1.21 + open * 1.14);
    drop.scale.setScalar(open);
    return answer;
  }
  // @frame-end
  function warmup(on: boolean) {
    for (const { spark } of slots) spark.visible = on;
    ring.visible = drop.visible = on;
  }
  return { update, warmup };
}

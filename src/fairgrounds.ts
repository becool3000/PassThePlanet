import * as T from "three";
import { Art, half, ink, milk, cedar, gold, coral, sides, sun, tau, teal, zAxis } from "./fieldPaint";
import { bells, dial } from "./excursions";
import { Paint, randomStream } from "./models";
import { relay } from "./relay";
import { mill } from "./windwork";
import { drift } from "./drift";

const honey = 0xf8af34,
  pink = 0xf36786,
  bark = 0x653849,
  plum = 0x6f3c79,
  jade = 0x147e69;

// Three islands carry the same orchard from spring through harvest. Keep
// the first bend of the trail open so the beacon is visible from the game.
function orchard(a: Art, tree: number, fruit: number) {
  const rng = randomStream(tree);
  for (let j = 0; j < 15; j++) {
    const t = (j * tau) / 15;
    if (j === 0 || (a.site === "morning" && j > 6 && j < 9) || (a.site === "picnic" && j > 4 && j < 8)) continue;
    const r = 17.926 + 2.7 * rng();
    const x = Math.sin(t) * r,
      z = Math.cos(t) * r;
    const h = 3.881 + rng() * 2.329;
    a.here(x, z, 0, t, 0.811 + 0.356 * rng());
    a.post(x, z, 0.522, h);
    const p = a.distant;
    p.add("barrel", bark, 0, 0.411 * h, 0, 0.627, h, 0.61, 0, 0, -0.084)
      .add("stone", tree, 0, h - 0.41, 0, 2.769, 1.817, 2.698)
      .add("pebble", tree, 0, h + 1.155, 0, 2.357, 1.941, 2.418);
    for (let k = 0; k < 5; k++) {
      const theta = (k * tau) / 5;
      const xx = 1.948 * Math.sin(theta),
        zz = 1.948 * Math.cos(theta);
      p.add("stone", k % 3 ? tree : fruit, xx, h + 0.641, zz, 1.411, 1.21, 1.481)
        .add("orb", fruit, 1.243 * xx, h - 1.187, 1.14 * zz, 0.441, 0.523, 0.425)
        .add("plume", jade, 1.243 * xx + 0.153, h - 0.671, 1.14 * zz, 0.175, 0.354, 0.113, 0, 0, -0.851);
    }
  }
}
function teapot(a: Art) {
  a.post(8.19, -12.693, 3.95, 8.17, 3.39);
  const p = a.here(8.19, -12.693, 0, -0.265);
  p.add("barrel", milk, 0, 3.541, 0, 4.182, 7.442, 3.884)
    .add("column", teal, 0, 1.159, 0, 4.041, 1.887, 3.828)
    .add("ring", gold, 0, 6.797, 0, 3.69, 3.436, 3.628, half)
    .add("cap", coral, 0, 7.46, 0, 3.925, 1.871, 3.831)
    .add("orb", gold, 0, 8.748, 0, 0.897, 0.725, 0.753)
    .add("band", teal, 4.198, 4.096, 0, 2.318, 2.666, 4.211, 0, -0.117)
    .rod(milk, [-3.1, 3.461, 0], [-6.411, 5.261, 0], 1.069)
    .rod(milk, [-6.411, 5.261, 0], [-7.456, 7.926, 0], 0.944)
    .add("orb", milk, -6.411, 5.261, 0, 1.016)
    .add("column", gold, -7.479, 7.81, 0, 1.167, 0.447, 1.17, 0, 0, 0.39);
  for (let j = 0; j < 14; j++) {
    const t = (j * tau) / 14;
    p.add(
      "orb",
      coral,
      4.052 * Math.sin(t),
      4.242 + 0.211 * (j % 2),
      3.781 * Math.cos(t),
      0.547,
      0.524,
      0.327,
      0,
      t,
    ).add("orb", milk, 3.832 * Math.sin(t), 1.327, 3.631 * Math.cos(t), 0.298, 0.298, 0.365, 0, t);
  }
  drift(a, new T.Vector3(-7.461, 7.983, 0).applyMatrix4(p.base), milk, "steam", 0.661, 7.426, 19, 0.84, 0.375);
}

function picnic(a: Art) {
  // Patch the cloth to the curve of the hill instead of laying a flat mesh
  // over the spherical lawn. The fringe catches the light at the seams.
  for (let i = -7; i <= 7; i++)
    for (let j = -4; j <= 4; j++) {
      const u = i * 1.441,
        v = 4.332 + j * 1.44;
      const hue = i & 1 && j & 1 ? 0xd7435d : i & 1 || j & 1 ? 0xff98a1 : milk;
      a.here(u, v, 0.042).add("box", hue, 0, 0, 0, 1.506, 0.064, 1.504);
      if (Math.abs(j) === 4) a.distant.add("leaf", hue, 0, -0.01, 0.87 * Math.sign(j), 0.61, 0.331, 0.068, half);
    }
  teapot(a);
  orchard(a, 0x54ae55, coral);
  const p = a.here(6.747, 2.621, 0, -0.86);
  p.add("carved", cedar, 0, 1.369, 0, 4.551, 2.835, 3.159)
    .add("arch", honey, 0, 2.278, 0, 2.031, 2.488, 1.893)
    .add("tile", milk, 0, 2.693, 0, 4.961, 0.236, 3.241)
    .add("tile", coral, 0, 2.951, 0, 4.863, 0.191, 3.24);
  for (let k = 0; k < 5; k++) p.add("tile", k % 2 ? honey : 0xf68a39, 0, 0.257 + 0.47 * k, 0, 4.579, 0.408, 3.298);
  for (let k = 0; k < 4; k++)
    p.add("orb", k % 2 ? gold : coral, -1.314 + k * 0.907, 3.271, 0.66 * Math.cos(2 * k), 0.614, 0.697, 0.641).add(
      "plume",
      jade,
      -1.091 + 0.912 * k,
      3.995,
      0.66 * Math.cos(2 * k),
      0.215,
      0.523,
      0.208,
      0,
      0,
      -0.964,
    );
  const table = a.here(9.12, -3.274);
  for (let j = 0; j < 4; j++)
    table
      .add("column", honey, 0, 0.287 + j * 0.406, 0, 1.615, 0.388, 1.615)
      .add("column", milk, 0, 0.406 + j * 0.399, 0, 1.624, 0.115, 1.628);
  table.add("orb", coral, 0.627, 1.848, 0.217, 0.409);
  drift(a, a.pos(0, 0), 0xffd374, "petal", 16, 13, 91, 0.109, 0.181);
}

function belfry(a: Art) {
  const tones = [0xe45b43, teal, 0x6a67d7];
  orchard(a, 0xe89632, 0xffd453);
  bells.forEach((centre, i) => {
    const yaw = i === 0 ? 0.541 : i === 1 ? 0 : -0.521;
    const p = a.align(centre, yaw);
    // One, two and three inlaid brass dots distinguish the three pitches.
    p.add("column", bark, 0, 0.108, 0, 2.222, 0.218, 2.222)
      .add("column", gold, 0, 0.198, 0, 1.986, 0.144, 1.986)
      .add("column", tones[i], 0, 0.26, 0, 1.653, 0.099, 1.651);
    for (let j = 0; j <= i; j++) p.add("column", milk, (j - i * 0.5) * 0.746, 0.322, 0, 0.248, 0.049, 0.247);
    for (const s of sides) {
      p.add("barrel", bark, s * 2.69, 3.691, -1.941, 0.46, 7.741, 0.456)
        .add("column", gold, s * 2.69, 1.369, -1.941, 0.522, 0.879, 0.517)
        .add("column", gold, s * 2.69, 6.041, -1.941, 0.554, 0.578, 0.566)
        .add("barrel", cedar, s * 2.69, 0.44, -1.941, 0.787, 1.296, 0.791)
        .add("leaf", tones[i], s * 2.695, 8.393, -1.941, 0.477, 0.922, 0.477)
        .rod(cedar, [s * 2.694, 5.261, -1.941], [s * 1.107, 7.253, -1.941], 0.231);
    }
    p.add("tile", cedar, 0, 7.226, -1.941, 7.291, 0.78, 1.2)
      .add("tile", tones[i], 0, 7.673, -1.941, 7.273, 0.437, 2.119)
      .add("barrel", bark, 0, 6.696, -1.941, 0.203, 0.912, 0.201)
      .add("ring", gold, 0, 6.476, -1.941, 0.442, 0.443, 0.973);
    const bell = new Paint(),
      w = 1.723 - 0.218 * i;
    bell
      .add("cap", gold, 0, -1.128, 0, w, 1.354, w)
      .add("roof", honey, 0, -2.273, 0, w + 0.278, 2.048, w + 0.279)
      .add("ring", tones[i], 0, -2.218, 0, w - 0.064, w - 0.064, 2.11, half)
      .add("barrel", gold, 0, -3.169, 0, w + 0.364, 0.668, w + 0.366)
      .add("column", bark, 0, -3.443, 0, w + 0.031, 0.139, w + 0.031)
      .add("orb", gold, 0, -3.584, 0, 0.586);
    const chime = a.place(bell.bake("satin"), new T.Vector3(0, 6.453, -1.941).applyMatrix4(p.base), yaw);
    const origin = chime.quaternion.clone(),
      turn = new T.Quaternion();
    const flash = new Paint();
    flash.add("ring", sun, 0, 0.372, 0, 1.953, 1.953, 1.482, half);
    for (let j = 0; j < 7; j++) {
      const t = (j * tau) / 7;
      flash.add("leaf", sun, 2.037 * Math.sin(t), 0.555, 2.038 * Math.cos(t), 0.106, 0.262, 0.115);
    }
    const ring = a.place(flash.bake("glow"), centre);
    a.animate(({ game, motion, progress }) => {
      const active = game.state.note === i ? game.state.flash : 0;
      chime.quaternion.copy(origin);
      if (active)
        chime.quaternion.multiply(
          turn.setFromAxisAngle(zAxis, Math.sin(active * 13) * active * (motion.reduced ? 0.096 : 0.75)),
        );
      ring.visible = active > 0 || progress.solved("carillon");
      ring.scale.setScalar(1 + active * 0.139);
    });
  });
  for (let j = 0; j < 7; j++) {
    const p = a.here(-9.291 + j * 3.027, -14.532, 0, 0, 1);
    const h = 4.783 + Math.sin((j * Math.PI) / 6) * 7.61;
    p.add("column", cedar, 0, h * 0.46, 0, 1.186, h, 1.183)
      .add("column", gold, 0, h - 0.786, 0, 1.281, 0.77, 1.28)
      .add("cap", coral, 0, h + 0.35, 0, 1.512, 1.841, 1.516)
      .add("orb", gold, 0, h + 1.31, 0, 0.314)
      .add("orb", ink, 0, h - 2.443, 1.089, 0.511, 1.025, 0.306);
  }
  drift(a, a.pos(0, 0), gold, "petal", 18, 15, 124, 0.126, 0.143);
}
function whistle(a: Art) {
  relay(a);
  mill(a, 14.862, -10.655, -0.986, 0.859, teal, true);
  mill(a, -13.44, -12.36, 1.261, 0.728, 0x507cad, true);
  const rng = randomStream(300);
  for (let i = 0; i < 40; i++) {
    const t = (tau * i) / 40;
    const x = 18.19 * Math.sin(t),
      z = 18.16 * Math.cos(t);
    if (Math.abs(x) < 3 || (z < 0 && Math.abs(x) > 9)) continue;
    a.here(x, z, 0, t, 0.781 + 0.793 * rng());
    const p = a.distant;
    p.add("rock", 0x2d7971, 0, -0.423, 0, 2.742, 1.996, 2.29).add(
      "stone",
      0x8fd345,
      0,
      0.631,
      0,
      2.61,
      1.178,
      2.246,
    );
    for (let j = 0; j < 4; j++)
      p.add(
        "plume",
        j % 2 ? milk : 0xc7e383,
        Math.sin(j),
        1.981 + 0.743 * rng(),
        Math.cos(j),
        0.367,
        1.541,
        0.352,
        0.335,
        1.477,
        j * 0.113,
      );
  }
  for (const s of sides) {
    a.here(s * 5.221, -1.078, 0, -s * 0.316);
    a.solid
      .add("stick", cedar, 0, 2.331, 0, 0.147, 4.944, 0.147)
      .add("band", gold, 0, 4.641, 0, 0.783, 0.784, 0.849, 0, half)
      .add("barrel", gold, 0, 0.413, 0, 0.334, 1.182, 0.337);
    for (let i = 0; i < 6; i++)
      a.solid.add(
        "column",
        i % 2 ? milk : teal,
        s * (i + 0.52) * 0.674,
        4.691 + 0.182 * Math.sin(i * 1.173),
        0,
        0.751 - i * 0.084,
        0.735,
        0.751 - i * 0.084,
        0,
        0,
        half,
      );
  }
  drift(a, a.pos(0, 0), milk, "petal", 17, 11, 146, 0.144, 0.266);
}

function morning(a: Art) {
  orchard(a, 0xde618e, 0xffb160);
  const p = a.here(0, 0);
  p.add("column", plum, 0, 0.061, 0, 3.116, 0.139, 3.116).add(
    "ring",
    gold,
    0,
    0.091,
    0,
    2.961,
    2.961,
    0.984,
    half,
  );
  for (let i = 0; i < 60; i++) {
    const angle = (tau * i) / 60;
    a.here(11.263 * Math.sin(angle), 11.263 * Math.cos(angle), 0, angle).add(
      "tile",
      i % 5 ? milk : plum,
      0,
      0.079,
      0,
      i % 5 ? 0.142 : 0.423,
      0.176,
      i % 5 ? 0.781 : 1.556,
    );
    for (let k = 0; k < 2; k++) a.distant.add("tile", gold, 0, 0.072, k ? -0.982 : 0.973, 1.363, 0.14, 0.113);
  }
  dial.forEach((v, i) => {
    const face = a.align(v),
      sunny = i < 2,
      metal = sunny ? gold : 0xd0eeff;
    face
      .add("column", plum, 0, 0.083, 0, 2.486, 0.192, 2.487)
      .add("column", sunny ? 0x842651 : 0x433373, 0, 0.161, 0, 2.118, 0.111, 2.119)
      .add("ring", metal, 0, 0.174, 0, 2.267, 2.267, 1.283, half);
    if (i % 2) {
      face
        .add("ring", metal, 0, 0.239, 0, 1.625, 1.625, 0.914, half)
        .rod(metal, [0, 0.273, 0], [0, 0.273, -1.413], 0.136)
        .rod(metal, [0, 0.273, 0], [1.078, 0.273, 0.623], 0.129)
        .add("orb", metal, 0, 0.281, 0, 0.262, 0.111, 0.28);
    } else {
      face.add("column", metal, 0, 0.234, 0, sunny ? 0.917 : 1.391, 0.076, sunny ? 0.917 : 1.391);
      if (i === 0) {
        for (let j = 0; j < 10; j++) {
          const t = (tau * j) / 10;
          face.add("leaf", gold, 1.361 * Math.sin(t), 0.245, 1.361 * Math.cos(t), 0.176, 0.437, 0.121, half, t);
        }
      } else face.add("column", 0x433373, 0.719, 0.311, -0.404, 1.154, 0.056, 1.154);
    }
    const bright = a.place(
      new Paint().add("ring", sunny ? sun : 0xa4f3ff, 0, 0.239, 0, 2.377, 2.377, 1.517, half).bake("glow"),
      v,
    );
    a.animate(({ night, game }) => {
      bright.visible = i % 2 === 1 ? night === sunny : game.has("sunrise", i / 2);
    });
  });
  // A distant freestanding clock leaves the centre of the dial clear.
  a.here(0, -17.631);
  p.add("column", plum, 0, 7.295, 0, 5.71, 1.872, 5.714, half)
    .add("column", milk, 0, 7.295, 0.984, 5.156, 0.339, 5.156, half)
    .add("ring", gold, 0, 7.295, 1.144, 5.092, 5.092, 3.195)
    .add("band", gold, 0, 14.056, 0, 1.346, 1.287, 2.031)
    .add("barrel", gold, 0, 12.832, 0, 1.273, 1.248, 1.259);
  for (const s of sides) {
    p.add("barrel", plum, s * 2.432, 2.089, 0, 0.814, 5.669, 0.817).add(
      "column",
      gold,
      s * 2.424,
      1.111,
      0,
      0.977,
      0.772,
      0.977,
    );
    for (let j = 0; j < 4; j++)
      p.add(
        "plume",
        j % 2 ? pink : milk,
        s * (5.487 + j * 0.643),
        5.382 + j * 1.38,
        0,
        0.877,
        2.46,
        0.396,
        0,
        0,
        -s * 1.163,
      );
  }
  for (let i = 0; i < 12; i++) {
    const t = (tau * i) / 12;
    p.add("leaf", plum, 4.288 * Math.sin(t), 7.289 + 4.288 * Math.cos(t), 1.177, 0.208, 0.748, 0.18, 0, 0, -t);
  }
  const hands = new Paint();
  hands
    .rod(plum, [0, 0, 0], [0, 3.212, 0], 0.196)
    .rod(coral, [0, 0, 0], [2.038, 0.938, 0], 0.176)
    .add("orb", gold, 0, 0, 0.131, 0.487, 0.494, 0.248);
  const pointer = a.place(hands.bake("satin"), new T.Vector3(0, 7.291, 1.513).applyMatrix4(p.base));
  const base = pointer.quaternion.clone(),
    turn = new T.Quaternion();
  let aim = 0;
  a.animate(({ night }) => {
    aim += ((night ? -1.681 : 1.681) - aim) * 0.105;
    pointer.quaternion.copy(base).multiply(turn.setFromAxisAngle(zAxis, aim));
  });
  drift(a, a.pos(0, 0), 0xffc3cc, "petal", 17, 16, 183, 0.117, 0.16);
}
export function fair(a: Art) {
  switch (a.site) {
    case "picnic":
      picnic(a);
      break;
    case "bells":
      belfry(a);
      break;
    case "whistle":
      whistle(a);
      break;
    case "morning":
      morning(a);
  }
}

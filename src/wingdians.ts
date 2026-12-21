// The deck and the flight share one family of birds. Their old colours,
// crest, eye mask and gold beak survive on a softer, pear-shaped body.
import * as T from "three";
import { Paint, satin } from "./models";

const ink = 0x262043,
  milk = 0xfff4d6,
  white = 0xfffbef;
const gold = 0xffb535,
  orange = 0xe87435,
  rose = 0xff8277;
const half = Math.PI / 2;
const sides = [-1, 1];

export function plumage(p: Paint, body: number, wing: number, id: string) {
  const pilot = id === "pilot",
    flying = pilot || id === "carrier";
  const scarf =
    id === "w0" ? 0x3966ac : id === "w1" ? 0x254a66 : id === "w7" ? 0xe7525c : id === "shop" ? 0xf45648 : wing;
  // A low centre of gravity, shared with Drip. Build the back too. The
  // player spends most of the race behind these little fliers.
  p.add("bud", body, 0, 0.81, 0, 0.471, 0.647, 0.42, Math.PI)
    .add("orb", milk, 0, 0.731, 0.186, 0.367, 0.475, 0.289)
    .add("orb", scarf, 0, 1.17, 0, 0.495, 0.142, 0.461)
    .add("bead", gold, 0, 1.137, 0.456, 0.074)
    .add("plume", scarf, -0.27, 1.01, -0.397, 0.132, 0.343, 0.062, 0.28, 0.35, -0.416)
    .add("clay", body, 0, 1.591, -0.023, 0.55, 0.522, 0.504)
    .add("orb", ink, 0, 1.637, 0.138, 0.483, 0.253, 0.397);
  for (const s of sides) {
    // Mask, warm face disk, bright catches in each eye and an apricot toe.
    p.add("orb", milk, s * 0.198, 1.606, 0.373, 0.237, 0.224, 0.191, 0, s * 0.21)
      .add("orb", ink, s * 0.189, 1.655, 0.54, 0.083, 0.119, 0.042, 0, s * 0.23)
      .add("bead", white, s * 0.184 - 0.016, 1.692, 0.582, 0.026)
      .add("bead", 0x826693, s * 0.201 + 0.008, 1.612, 0.575, 0.012)
      .add("bead", rose, s * 0.329, 1.52, 0.513, 0.072, 0.035, 0.018, 0, s * 0.48)
      .add("bud", wing, s * 0.376, 1.896, -0.029, 0.168, 0.293, 0.183, 0.68, 0, -s * 0.68)
      .add("orb", ink, s * 0.212, 0.173, 0.012, 0.165, 0.175, 0.198)
      .add("orb", orange, s * 0.219, 0.113, 0.144, 0.182, 0.113, 0.251, 0, s * 0.13)
      .add("plume", wing, s * 0.12, 0.604, -0.444, 0.154, 0.424, 0.098, -1.99, s * 0.38)
      .add("bead", wing, s * 0.259, 1.978, 0.247, 0.116, 0.041, 0.054, 0.29, 0, s * 0.23);
    if (!flying) {
      p.add("bud", wing, s * 0.442, 0.849, -0.032, 0.17, 0.421, 0.329, 0.26, 0, s * 0.135);
      for (let j = 0; j < 3; j++)
        p.add(
          "bud",
          j === 1 ? body : wing,
          s * (0.493 - j * 0.009),
          0.697,
          -0.209 + j * 0.177,
          0.131,
          0.292 - j * 0.03,
          0.112,
          0.411,
          0,
          s * 0.106,
        );
    }
    if (pilot || id === "w1" || id === "w8") {
      p.add("ring", orange, s * 0.215, 1.981, 0.341, 0.189, 0.147, 0.886, -0.555, s * 0.219)
        .add("orb", 0x27456a, s * 0.215, 1.981, 0.343, 0.18, 0.145, 0.066, -0.555, s * 0.219)
        .add("bead", 0xbdfaff, s * 0.205 - 0.039, 2.002, 0.399, 0.051, 0.028, 0.016, -0.51, s * 0.19, -0.39);
    }
    if (id === "w0" || id === "w5") p.add("ring", gold, s * 0.201, 1.628, 0.55, 0.157, 0.153, 0.81, 0, s * 0.222);
  }
  p.add("orb", orange, 0, 1.459, 0.563, 0.118, 0.061, 0.142, -0.242)
    .add("orb", gold, 0, 1.534, 0.568, 0.135, 0.078, 0.18, 0.119)
    .add("bead", 0xffed93, -0.039, 1.577, 0.693, 0.041, 0.013, 0.017, 0.28)
    .add("plume", wing, -0.082, 2.134, -0.019, 0.152, 0.331, 0.168, -0.535, 0, 0.396)
    .add("plume", body, 0.074, 2.11, -0.099, 0.117, 0.274, 0.169, -0.767, 0, -0.207);
  if (id === "w0" || id === "w5") {
    for (const s of sides)
      p.add("plume", white, s * 0.135, 1.384, 0.462, 0.117, 0.185, 0.074, 0.07, 0, -s * 0.916);
    p.add("plume", white, 0, 1.218, 0.391, 0.179, 0.249, 0.097, Math.PI);
  } else if (id === "shop" || id === "w6") {
    // Wren pins a red bow to one crest. Puffa wears a cloud-blue one.
    for (const s of sides)
      p.add(
        "bud",
        scarf,
        -0.331 + s * 0.11,
        2.048 - s * 0.035,
        0.315,
        0.085,
        0.148,
        0.078,
        0,
        0,
        -s * 1.11 - 0.22,
      );
    p.add("bead", gold, -0.331, 2.046, 0.396, 0.074);
  } else if (id === "w2" || id === "w4" || id === "w7") {
    p.add("cap", wing, 0, 2.013, -0.035, 0.497, 0.269, 0.484, 0, 0, -0.147)
      .add("orb", scarf, 0, 1.968, 0.224, 0.487, 0.054, 0.43, 0, 0, -0.108)
      .add("bead", gold, 0.087, 2.161, -0.026, 0.069);
  }
}

// Fold the secondaries under the primaries. The curved leading edge and
// sweep of the tips read from both above and below the carrier.
export function wingdian(body: number, wing: number, pilot = false) {
  const group = new T.Group(),
    shell = new Paint();
  plumage(shell, body, wing, pilot ? "pilot" : "carrier");
  group.add(shell.bake("satin"));
  const wingMat = satin(),
    wings: T.Group[] = [],
    tips: T.Mesh[] = [];
  wingMat.emissive.setHex(0);
  for (const s of sides) {
    const axis = new T.Group();
    axis.position.set(0.318 * s, 1.123, -0.015);
    const shoulder = new Paint(),
      primaries = new Paint();
    shoulder.add("orb", wing, s * 0.521, 0.025, -0.043, 0.746, 0.171, 0.426, 0, s * 0.045, s * 0.113);
    for (let j = 0; j < 4; j++) {
      shoulder.add(
        "plume",
        j === 3 ? body : wing,
        s * (0.469 + j * 0.078),
        0.073,
        0.129 - j * 0.149,
        0.147,
        0.514 - j * 0.067,
        0.152,
        0,
        s * (0.307 + j * 0.233),
        -s * 1.694,
      );
      primaries.add(
        "plume",
        j === 1 ? body : wing,
        s * (0.51 - j * 0.084),
        0.037 - j * 0.034,
        0.211 - j * 0.19,
        0.103,
        0.729 - j * 0.053,
        0.153,
        0,
        s * (0.035 + j * 0.121),
        -s * (1.43 + j * 0.084),
      );
    }
    const outer = primaries.bake("satin"),
      inner = shoulder.bake("satin");
    outer.position.set(0.726 * s, 0.031, -0.054);
    outer.material = inner.material = wingMat;
    axis.add(outer, inner);
    group.add(axis);
    wings.push(axis);
    tips.push(outer);
  }
  function beat(phase: number, force: number) {
    const swing = (Math.sin(phase) + 0.102 * Math.sin(2 * phase - 0.49)) * force;
    const curl = Math.sin(phase - 1.04) * force * 0.64;
    const turn = Math.cos(phase) * 0.36 * force;
    for (let i = 0; i < 2; i++) {
      const sign = 1 - 2 * i;
      wings[i].rotation.set(turn, 0, sign * swing);
      tips[i].rotation.z = sign * curl;
    }
  }
  return { group, wingMat, wingColor: wing, beat };
}

export function wingStall(p: Paint, wood: number, awning: number) {
  p.add("tile", wood, 0, 0.572, 1.3, 3.2, 1.103, 0.92)
    .add("tile", gold, 0, 1.127, 1.3, 3.354, 0.14, 1.058)
    .add("tile", milk, 0, 1.212, 1.3, 3.305, 0.077, 1.038)
    .add("cap", awning, 0, 3.307, 0.595, 2.473, 0.994, 1.781)
    .add("bead", gold, 0, 3.882, 0.59, 0.171);
  for (const s of sides) {
    p.add("column", wood, s * 1.475, 1.59, 1.3, 0.077, 3.18, 0.077)
      .add("barrel", gold, s * 1.475, 2.345, 1.3, 0.103, 0.113, 0.103)
      .add("barrel", gold, s * 1.475, 1.339, 1.3, 0.103, 0.113, 0.103);
    for (let j = 0; j < 3; j++)
      p.add(
        "plume",
        milk,
        s * (0.373 + 0.241 * j),
        0.62 - j * 0.111,
        1.77,
        0.105,
        0.444 - j * 0.068,
        0.05,
        0,
        0,
        -s * 1.112,
      );
  }
  p.add("leaf", gold, 0, 0.661, 1.798, 0.224, 0.309, 0.107);
  for (let k = 0; k < 18; k++) {
    const a = (k * Math.PI) / 9;
    p.add(
      "orb",
      k % 2 ? milk : awning,
      2.269 * Math.sin(a),
      2.825,
      0.595 + 1.63 * Math.cos(a),
      0.47,
      0.254,
      0.274,
      0,
      a,
    );
  }
}

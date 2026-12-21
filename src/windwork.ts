import * as T from "three";
import { Art, banner, cedar, coral, gold, half, milk, sides, sun, tau, teal, zAxis } from "./fieldPaint";
import { Paint, randomStream } from "./models";
import { drift } from "./drift";
import { fieldGems, kites } from "./excursions";

const slate = 0x405a84,
  brown = 0x783a30,
  winds = 0x008999,
  straw = 0xffb44a;

// A tower may have four cloth sails on the highlands or six feathered
// ones on the windy island. Only the axle and the sails need to turn.
export function mill(a: Art, x: number, z: number, yaw: number, k: number, hue = coral, feathers = false) {
  a.post(x, z, 2.743 * k, 10.17 * k, 1.444 * k);
  const p = a.here(x, z, 0, yaw, k);
  p.add("roof", milk, 0, 3.872, 0, 2.739, 8.74, 2.739)
    .add("column", slate, 0, 0.549, 0, 2.814, 1.126, 2.814)
    .add("cap", hue, 0, 9.201, 0, 2.369, 2.614, 2.369)
    .add("ring", gold, 0, 8.371, 0, 2.228, 2.228, 1.642, half)
    .add("spire", hue, 0, 10.67, 0, 1.163, 2.071, 1.162)
    .add("orb", gold, 0, 11.742, 0, 0.351)
    .add("orb", brown, 0, 1.165, 2.514, 0.852, 1.621, 0.367)
    .add("band", cedar, 0, 1.338, 2.631, 0.894, 1.528, 1.316)
    .add("orb", gold, 0.355, 1.23, 2.873, 0.117)
    .add("column", brown, 0, 7.731, 1.922, 0.326, 2.808, 0.326, half);
  for (const s of sides) {
    p.add("band", slate, s * 1.506, 3.561, 1.52, 0.444, 0.616, 0.603, 0, s * 0.769).add(
      "cap",
      hue,
      s * 1.677,
      4.211,
      1.637,
      0.686,
      0.547,
      0.639,
    );
    a.light.add("orb", sun, s * 1.49, 3.561, 1.513, 0.457, 0.589, 0.288, 0, s * 0.769);
  }
  const sail = new Paint();
  sail.add("orb", gold, 0, 0, 0.152, 0.72, 0.72, 0.409).add("orb", hue, 0, 0, 0.428, 0.458, 0.473, 0.257);
  const count = feathers ? 6 : 4;
  for (let i = 0; i < count; i++) {
    const t = (tau * i) / count,
      s = Math.sin(t),
      c = Math.cos(t);
    sail.rod(brown, [0, 0, 0], [s * 6.326, c * 6.326, 0], 0.112);
    if (feathers) {
      sail.add(
        "plume",
        i % 2 ? milk : 0xb5e864,
        s * 3.987,
        c * 3.987,
        0.065,
        0.891,
        2.417,
        0.173,
        0,
        0.24,
        -t + 0.079,
      );
      sail.add("leaf", winds, s * 4.494, c * 4.494, 0.229, 0.281, 1.559, 0.127, 0, 0, -t + 0.066);
    } else {
      sail
        .add("tile", milk, s * 4.183 + c * 0.575, c * 4.183 - s * 0.575, 0, 1.204, 4.258, 0.133, 0, 0.119, -t)
        .add("tile", hue, s * 5.723 + c * 0.575, c * 5.723 - s * 0.575, 0.047, 1.235, 0.468, 0.203, 0, 0, -t)
        .add("tile", gold, s * 5.113 + c * 0.575, c * 5.113 - s * 0.575, 0.047, 1.238, 0.214, 0.217, 0, 0, -t);
      for (let j = 0; j < 5; j++) {
        const v = 2.13 + j * 1.039;
        sail.rod(cedar, [s * v, c * v, 0.108], [s * v + c * 1.224, c * v - s * 1.224, 0.118], 0.05);
      }
    }
  }
  const pos = new T.Vector3(0, 7.731, 3.119).applyMatrix4(p.base);
  const rotor = a.place(sail.bake("satin"), pos, yaw);
  rotor.scale.setScalar(k);
  a.landmarks.add(rotor);
  const q = rotor.quaternion.clone(),
    spin = new T.Quaternion();
  a.animate(({ time }) => {
    rotor.quaternion.copy(q).multiply(spin.setFromAxisAngle(zAxis, time * (feathers ? 1.114 : 0.757) + x));
  });
}
function kite(a: Art, x: number, z: number, height: number, hue: number) {
  const at = a.pos(x, z, height);
  const p = new Paint();
  p.add("leaf", hue, 0, 0, 0, 1.906, 2.848, 0.209)
    .add("leaf", milk, 0, 0.382, 0.045, 1.283, 1.746, 0.217)
    .add("stick", gold, 0, 0, 0.193, 0.052, 5.761, 0.051)
    .add("stick", gold, 0, 0, 0.193, 0.044, 3.867, 0.044, 0, 0, half);
  for (let j = 0; j < 4; j++) {
    const q = 0.55 * j;
    p.rod(cedar, [Math.sin(q), -2.842 - 1.18 * j, 0], [Math.sin(q + 0.55), -4.022 - 1.18 * j, 0], 0.04);
    for (const s of sides)
      p.add(
        "leaf",
        j % 2 ? hue : gold,
        Math.sin(q + 0.55) + s * 0.26,
        -4.022 - 1.18 * j,
        0,
        0.377,
        0.256,
        0.136,
        0,
        0,
        s * 0.182,
      );
  }
  const paper = a.place(p.bake("soft"), at);
  const base = paper.quaternion.clone(),
    axis = at.clone().normalize(),
    q = new T.Quaternion();
  a.animate(({ time }) => {
    const pulse = time * 1.729 + x;
    paper.quaternion.copy(base).multiply(q.setFromAxisAngle(zAxis, 0.26 * Math.sin(pulse)));
    paper.position.copy(at).addScaledVector(axis, 0.584 * Math.cos(0.916 * pulse));
  });
}
function pennants(a: Art) {
  const p = a.here(-6.312, 13.87);
  banner(p, -1, coral);
  const line = a.paint;
  line.base.identity();
  let start = a.pos(-6.312, 13.87, 0.591);
  for (const k of kites) {
    const end = k.centre.clone().addScaledVector(k.normal, -0.617);
    const mid = start.clone().lerp(end, 0.5).addScaledVector(k.normal, -0.771);
    line.rod(cedar, start.toArray(), mid.toArray(), 0.038).rod(cedar, mid.toArray(), end.toArray(), 0.038);
    start = end;
    if (k.order % 2 === 1) {
      a.align(k.centre);
      for (const s of sides) a.solid.add("leaf", gold, s * 1.112, 0.05, 0, 0.225, 0.038, 0.671);
    }
  }
}

function highMeadow(a: Art) {
  const rng = randomStream(98);
  const p = a.distant;
  for (let j = 0; j < 296; j++) {
    const t = tau * rng(),
      r = 6.175 + 20 * rng(),
      x = r * Math.sin(t),
      z = r * Math.cos(t);
    const v = a.pos(x, z, 0.83);
    if (a.onRoad(x, z, 0.3) || fieldGems.some((g) => v.distanceToSquared(g.pos) < 1.74)) continue;
    a.here(x, z, 0, t, rng() * 0.632 + 0.595);
    for (let k = -1; k <= 1; k++) {
      const h = 0.39 + 0.162 * (k + 1);
      p.add("leaf", k ? 0xe69a4c : 0xc48636, k * 0.183, h * 0.354, 0, 0.143, h * 0.66, 0.106, 0, 0, -0.241 * k);
      if ((j + k) % 3 === 0) p.add("bud", straw, k * 0.276, h * 0.977, 0, 0.125, 0.227, 0.112, 0, 0, -0.24 * k);
    }
  }
  for (let i = 0; i < 18; i++) {
    const t = (tau * i) / 18 + 0.293,
      d = 28.3 + 3.73 * rng(),
      x = Math.sin(t) * d,
      z = Math.cos(t) * d;
    if (a.onRoad(x, z, 2.8)) continue;
    a.here(x, z, 0, t, 1 + rng() * 0.479);
    const base = 3.142 + rng() * 2.73;
    p.add("rock", 0x87617c, 0, 0, 0, 2.675, base, 2.868)
      .add("rock", 0xa67983, -1.862, 0.213, 0.46, 1.579, base * 0.623, 1.289)
      .add("stone", 0xe9ae5b, 0.02, base * 0.78, 0.354, 1.825, 0.811, 2.027);
  }
}

function boarding(a: Art) {
  // The blue pad is the live meeting zone from the original sky trip.
  // A pair of feather beacons and an upward chevron separate it from the
  // gold trail around the foot of the hills.
  const p = a.here(0, 0);
  for (const s of sides) {
    p.add("barrel", slate, s * 1.742, 1.734, -1.93, 0.146, 3.663, 0.146)
      .add("column", gold, s * 1.742, 0.25, -1.93, 0.272, 0.559, 0.265)
      .add("orb", gold, s * 1.742, 3.649, -1.93, 0.244);
    for (let j = 0; j < 3; j++)
      p.add(
        "plume",
        j === 1 ? 0x50c5ef : milk,
        s * (2.03 + j * 0.114),
        2.519 + j * 0.331,
        -1.939,
        0.218,
        0.741,
        0.169,
        0,
        0,
        -s * 0.978,
      );
  }
  a.light.add("ring", 0x6efbff, 0, 0.083, 0, 1.764, 1.764, 0.976, half);
  const sign = new Paint();
  for (let j = 0; j < 2; j++)
    for (const s of sides)
      sign.rod(j ? milk : 0x63deff, [0, 3.621 + j * 0.558, 0], [s * 0.701, 3.146 + j * 0.558, 0], 0.14);
  const arrows = a.place(sign.bake("glow"), a.pos(0, 0));
  a.animate(({ time, motion }) => {
    arrows.scale.y = 1 + (motion.reduced ? 0 : 0.051 * Math.sin(time * 4.2));
  });
}
export function highlands(a: Art) {
  boarding(a);
  highMeadow(a);
  mill(a, 9.63, -7.086, -0.88, 0.957);
  mill(a, 20.84, 6.42, -1.612, 0.872, winds);
  mill(a, -5.1, -22.65, -0.14, 1.18, slate);
  mill(a, -24.452, 11.661, 0.985, 0.89);
  kite(a, -13, 12.75, 13.115, teal);
  kite(a, 4.762, -13.228, 20.373, coral);
  kite(a, 13.67, 4.471, 14.539, slate);
  kite(a, -19.679, -15.616, 15.812, 0xff8828);
  pennants(a);
  drift(a, a.pos(0, 0), 0xffe7a1, "petal", 28, 14, 109, 0.102, 0.181);
}

import * as T from "three";
import { Art, half, gold, ink, milk, sides, sun, tau, zAxis } from "./fieldPaint";
import { Paint, randomStream } from "./models";
import { drift } from "./drift";
import { openValve, pressurePeriod, valves } from "./excursions";

const rust = 0xae4b34,
  slate = 0x413545,
  brick = 0x762f36,
  terracotta = 0xd56538,
  copper = 0xec8948,
  oxidised = 0x168e89,
  red = 0xff4435,
  green = 0x39ff91;

function valvesOfCopper(a: Art) {
  valves.forEach((pos, i) => {
    const yaw = [1.571, 1.16, 0.69][i];
    const p = a.align(pos, yaw);
    p.add("column", slate, 0, 0.092, 0, 2.163, 0.182, 2.163)
      .add("column", copper, 0, 0.156, 0, 2.001, 0.112, 2.001)
      .add("column", oxidised, 0, 0.235, 0, 1.647, 0.082, 1.647)
      .add("column", gold, 0, 0.285, 0, 1.381, 0.041, 1.381);
    for (let j = 0; j < 12; j++) {
      p.add("bead", slate, Math.sin((j * tau) / 12) * 1.826, 0.181, Math.cos((j * tau) / 12) * 1.826, 0.103);
    }
    // The needle swings like a metronome and reaches the upper half of
    // the dial for exactly the duration of the landing window.
    p.rod(slate, [0, 0, -1.748], [0, 0, -2.938], 0.203)
      .add("barrel", slate, 0, 0.857, -2.838, 0.637, 1.912, 0.638)
      .add("column", rust, 0, 2.843, -2.838, 0.215, 3.852, 0.215)
      .add("column", slate, 0, 3.867, -2.838, 1.258, 0.566, 1.258, half)
      .add("ring", gold, 0, 3.867, -2.542, 1.189, 1.188, 0.954)
      .add("column", milk, 0, 3.867, -2.531, 1.129, 0.091, 1.129, half);
    for (const side of sides) {
      p.add(
        "arc",
        side < 0 ? red : 0x1caa5e,
        0,
        3.867,
        -2.476,
        0.962,
        0.962,
        0.822,
        0,
        0,
        side === -1 ? Math.PI : 0,
      );
      p.add("barrel", brick, side * 1.21, 0.691, -2.712, 0.318, 1.687, 0.32).add(
        "ring",
        copper,
        side * 1.21,
        1.479,
        -2.712,
        0.363,
        0.363,
        0.89,
        half,
      );
    }
    const needle = new Paint().add("leaf", ink, 0.431, 0, 0, 0.576, 0.106, 0.102).add("orb", rust, 0, 0, 0, 0.189);
    const centre = new T.Vector3(0, 3.867, -2.353).applyMatrix4(p.base);
    const hand = a.place(needle.bake("satin"), centre, yaw);
    const facing = hand.quaternion.clone(),
      turn = new T.Quaternion();
    const go = new Paint(),
      wait = new Paint();
    for (const object of [go, wait]) {
      const col = object === go ? green : red;
      object
        .add("ring", col, 0, 0.27, 0, 2.079, 2.079, 1.527, half)
        .add("barrel", col, 0, 1.854, -2.84, 0.471, 0.652, 0.466)
        .add("orb", col, 0, 5.213, -2.83, 0.361);
    }
    // Marks remain legible without colour.
    for (const side of sides) wait.add("box", red, 0, 0.321, 0, 0.199, 0.047, 2.173, 0, side * 0.785);
    go.rod(green, [-0.833, 0.328, 0], [-0.265, 0.328, 0.68], 0.123).rod(
      green,
      [-0.265, 0.328, 0.68],
      [0.912, 0.328, -0.545],
      0.123,
    );
    const open = a.place(go.bake("glow"), pos, yaw);
    const shut = a.place(wait.bake("glow"), pos, yaw);
    const steam = drift(
      a,
      new T.Vector3(0, 1.284, -2.852).applyMatrix4(p.base),
      milk,
      "steam",
      1.542,
      3.317,
      14,
      0.339,
      0.797,
    );
    const pennant = a.place(
      new Paint().add("leaf", sun, 0, 6.211, -2.83, 0.482, 0.748, 0.393).bake("glow"),
      pos,
      yaw,
    );
    a.animate(({ game }) => {
      const done = game.has("pressure", i),
        clock = game.state.time;
      const ready = done || openValve(clock, i);
      open.visible = ready;
      shut.visible = !ready;
      pennant.visible = done;
      steam.visible = ready && !done;
      const phase = (clock + i * 0.84) % pressurePeriod;
      const angle = phase < 1.32 ? (phase * Math.PI) / 1.32 : Math.PI + ((phase - 1.32) * Math.PI) / 1.2;
      hand.quaternion.copy(facing).multiply(turn.setFromAxisAngle(zAxis, done ? half : angle));
    });
  });
}
function pipes(a: Art) {
  const run = [
    [-16.15, 8.71],
    [-19.931, 3.2],
    [-20.441, -2.8],
    [-15.933, -10.832],
    [-8.92, -15.23],
    [-6.788, -21.288],
  ];
  const p = a.paint;
  p.base.identity();
  let prev = a.pos(run[0][0], run[0][1], 0.307);
  for (let j = 1; j < run.length; j++) {
    const joint = a.pos(run[j][0], run[j][1], 0.307);
    p.rod(0xb85938, prev.toArray(), joint.toArray(), 0.309).add("orb", slate, joint.x, joint.y, joint.z, 0.533);
    for (let k = 0; k < 6; k++) {
      const s = prev.clone().lerp(joint, (k + 0.431) / 6),
        e = s.clone().lerp(joint, 0.039);
      p.rod(k % 2 ? gold : oxidised, s.toArray(), e.toArray(), 0.39);
    }
    prev = joint;
  }
}
function engine(a: Art, x: number, z: number, yaw: number, size: number) {
  a.post(x, z, 2.115 * size, 8.76 * size, 2.01 * size);
  const p = a.here(x, z, 0, yaw, size);
  p.add("tile", slate, 0, 0.426, 0, 7.51, 1.128, 5.648)
    .add("barrel", terracotta, 0, 3.69, 0, 2.119, 7.678, 2.219)
    .add("cap", oxidised, 0, 7.982, 0, 2.489, 2.191, 2.483)
    .add("column", slate, 0, 8.814, 0, 1.162, 3.861, 1.161)
    .add("cap", gold, 0, 10.611, 0, 1.366, 1.15, 1.364)
    .add("band", slate, 0, 4.252, 2.229, 1.426, 1.426, 1.336)
    .add("column", gold, 0, 4.252, 2.144, 1.316, 0.286, 1.316, half);
  for (let j = 0; j < 4; j++)
    p.add("ring", j % 2 ? slate : rust, 0, 1.321 + j * 1.966, 0, 2.091, 2.091, 2.431, half);
  for (const s of sides) {
    const h = s > 0 ? 10.27 : 8.51;
    p.add("barrel", brick, s * 2.47, 3.653, 0, 1.42, 6.521, 1.454)
      .add("roof", rust, s * 2.473, h * 0.516, 0, 0.933, h, 0.933)
      .add("column", slate, s * 2.477, h, 0, 0.887, 0.872, 0.872)
      .add("column", copper, s * 2.476, h - 0.642, 0, 0.938, 0.466, 0.941)
      .add("column", copper, s * 2.476, h + 0.421, 0, 0.938, 0.431, 0.941)
      .add("stick", oxidised, s * 3.549, 1.864, 1.741, 0.28, 3.838, 0.28)
      .add("arch", oxidised, s * 2.624, 3.764, 1.741, 0.966, 1.012, 1.504);
    drift(
      a,
      new T.Vector3(s * 2.47, h + 0.291, 0).applyMatrix4(p.base),
      milk,
      "steam",
      0.421 * size,
      8.155 * size,
      16,
      1.184 * size,
      0.379,
    );
  }
  const rotor = new Paint();
  for (let k = 0; k < 8; k++)
    rotor.add(
      "leaf",
      slate,
      0.87 * Math.sin((k * tau) / 8),
      0.87 * Math.cos((k * tau) / 8),
      0,
      0.314,
      0.642,
      0.167,
      0,
      0,
      (-k * tau) / 8,
    );
  rotor.add("orb", oxidised, 0, 0, 0, 0.627, 0.628, 0.342);
  const fan = a.place(rotor.bake("satin"), new T.Vector3(0, 4.252, 2.534).applyMatrix4(p.base), yaw);
  fan.scale.setScalar(size);
  a.landmarks.add(fan);
  const axis = fan.quaternion.clone(),
    q = new T.Quaternion();
  a.animate(({ time }) => {
    fan.quaternion.copy(axis).multiply(q.setFromAxisAngle(zAxis, 1.318 * time));
  });
}

function terraces(a: Art) {
  const rng = randomStream(247);
  for (let j = 0; j < 42; j++) {
    const theta = (j * tau) / 42;
    const r = 24.44 + 4.377 * rng(),
      x = r * Math.sin(theta),
      z = r * Math.cos(theta);
    if (a.onRoad(x, z, 4.13)) continue;
    const h = 4.18 + rng() * 6.413;
    a.here(x, z, 0, theta, 0.876 + 0.324 * rng());
    const p = a.distant;
    for (let k = 0; k < 5; k++) {
      const radius = 4.231 - k * 0.392;
      p.add(
        "roof",
        k === 1 || k === 3 ? copper : k === 4 ? rust : brick,
        0,
        h * (0.171 * k - 0.117),
        0,
        radius,
        h * 0.393,
        radius,
      );
    }
    for (let k = 0; k < 5; k++)
      p.add("rock", k % 2 ? rust : slate, 1.478 * k - 2.848, 0.177, -3.476, 1.382, 1.294 + 0.848 * rng(), 1.283);
  }
  a.here(19.866, 13.076, 0, -1.466);
  for (let j = 0; j < 11; j++) {
    for (let i = 0; i < 3; i++) {
      a.solid.add(
        "rock",
        i === 1 ? copper : brick,
        j * 0.755 - 3.779,
        i * 0.984,
        -1.93 + 0.521 * i,
        0.968,
        0.968,
        0.932,
        0.092,
        j * 0.43,
      );
    }
    a.solid.add("leaf", j % 2 ? oxidised : gold, j * 0.744 - 3.739, 1.19, 0.021, 0.3, 0.827, 0.221, 0, 0, 0.378);
  }
}
export function copperworks(a: Art) {
  valvesOfCopper(a);
  pipes(a);
  engine(a, -9.912, -20.271, 0.638, 0.975);
  engine(a, 9.751, -21.673, -0.719, 1.218);
  engine(a, 17.875, -15.842, -0.978, 0.827);
  terraces(a);
}

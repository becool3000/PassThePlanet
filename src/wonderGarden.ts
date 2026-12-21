import type { Landmark } from "./wonderArt";
import { Paint } from "./models";
import { gold, milk, sun, ink, teal, leaf, cedar, coral, sides, tau, half, rosette } from "./fieldPaint";

const sky = 0x83e5ff,
  shell = 0xffdcc0,
  green = 0x21834d;
export function dandelion(a: Landmark) {
  const p = a.solid;
  // Bend over the target so that Spring Bloom carries Drip up the stem.
  const bent = [
    [-3.55, -0.33, -1.45],
    [-3.19, 2.66, -1.48],
    [-2.34, 4.31, -0.96],
    [-0.12, 6.667, -0.31],
  ];
  a.support(-3.45, -1.45, 0.34, 4, 0.216);
  for (let i = 0; i < 3; i++) p.rod(i === 2 ? leaf : green, bent[i], bent[i + 1], 0.26 - i * 0.057);
  rosette(p, -3.44, 0.21, -1.47, 2.59, green);
  rosette(p, 0, 0.14, 0, 2.21, leaf);
  for (let j = 0; j < 4; j++) {
    const f = j % 2 ? 1 : -1;
    p.add(
      "plume",
      j === 2 ? leaf : green,
      -3.28 + 0.26 * j + f * 0.68,
      1.5 + j * 0.62,
      -1.41,
      0.36,
      1.25,
      0.212,
      -0.15,
      j * 0.3,
      -f * 0.862,
    );
  }
  const fluff = new Paint();
  fluff.add("orb", gold, 0, 0, 0, 0.828);
  for (let i = 0; i < 48; i++) {
    const t = i * 2.39996;
    const y = (i + 0.5) / 27.2 - 0.77,
      k = Math.sqrt(1 - y * y);
    const x = k * Math.sin(t),
      z = k * Math.cos(t);
    const r = 1.987 + 0.28 * Math.cos(t * 7);
    fluff
      .rod(milk, [0.53 * x, 0.53 * y, 0.53 * z], [r * x, r * y, r * z], 0.035)
      .add("pebble", i % 5 ? 0xfffaee : 0xffe9bd, r * x, r * y, r * z, 0.442, 0.385, 0.456);
  }
  const blossom = fluff.bake("soft");
  blossom.position.set(-0.1, 6.755, -0.31);
  a.landmarks.add(blossom);
  const seed = new Paint().add("bud", gold, 0, 4.797, 0, 0.216, 0.576, 0.216, 0, 0, 0.23);
  for (let i = 0; i < 8; i++) {
    const t = (i * tau) / 8;
    seed.add("bud", milk, Math.sin(t) * 0.37, 5.4, Math.cos(t) * 0.37, 0.134, 0.457, 0.105, 1.087, t);
  }
  const tuft = seed.bake("glow");
  a.group.add(tuft);
  a.animate(({ progress, time, motion }) => {
    const caught = progress.found.has(a.wonder.id);
    tuft.visible = !caught;
    if (!motion.reduced) {
      blossom.rotation.y = 0.07 * time;
      blossom.rotation.z = 0.086 * Math.sin(time * 1.533);
      tuft.rotation.y = -time;
      tuft.position.y = 0.18 * Math.sin(time * 2.384);
    }
  });
}

export function whale(a: Landmark) {
  const p = a.solid;
  // A rib cage big enough to swim through, with branching coral breaking the surface.
  for (const s of sides) {
    const x = 4.84 * s;
    a.support(x, -1.94, 0.88, 9.35, 0.491);
    p.add("plume", coral, x, 3.669, -1.94, 0.93, 5.98, 0.976, 0, 0, -0.026 * s);
    for (let j = 0; j < 5; j++) {
      const d = s * (j % 2 ? -1 : 1),
        xx = x + d * (1.15 + j * 0.149),
        y = 1.08 + j * 1.21;
      p.rod(coral, [x, y, -1.94], [xx, y + 1.35, -2], 0.29)
        .add("bud", j % 2 ? 0xff9977 : coral, xx, y + 1.877, -2, 0.366, 1.14, 0.357)
        .add("bead", milk, xx, y + 2.91, -2, 0.238);
    }
    p.add("bud", 0xffd198, 1.718 * s, 0.311, -5.731, 1.814, 0.833, 1.116, 0.3, 0, -0.38 * s);
    for (let j = 0; j < 5; j++) {
      const z = j * 1.553 - 3.264,
        x = (2.41 + 0.559 * Math.sin(j * 0.73)) * s;
      a.support(x, z, 0.267, 2.89, 0.169);
      p.add("pebble", shell, x, 0.053, z, 0.577, 0.434, 0.667);
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = i * 1.553 - 3.264,
      k = Math.sin(i * 0.73);
    p.add("arch", i % 2 ? milk : shell, 0, 0, z, 2.41 + k * 0.559, 3.417 + k * 1.49, 1.712).add(
      "pebble",
      0xfff2db,
      0,
      3.8 + 1.524 * k,
      z,
      0.675,
      0.519,
      1.039,
    );
  }
  // Twin flukes and a short spine at the far end of the tunnel.
  p.add("plume", milk, 0, 1.421, -5.216, 0.56, 2.933, 0.616, -0.58).add(
    "pebble",
    shell,
    0,
    3.529,
    -6.797,
    0.862,
    0.516,
    0.62,
  );
  for (const s of sides) p.add("plume", milk, s * 1.447, 4.083, -6.98, 0.939, 2.056, 0.378, -0.23, 0, -1.14 * s);
  const pearl = new Paint();
  for (let i = 0; i < 9; i++) {
    const t = i * 2.39996;
    pearl.add(
      "bead",
      i % 2 ? sky : milk,
      1.361 * Math.sin(t),
      0.4 + i * 0.36,
      1.24 * Math.cos(t),
      0.088 + i * 0.009,
    );
  }
  const tune = pearl.bake("glow");
  a.group.add(tune);
  a.animate(({ progress, time, motion }) => {
    const loud = progress.found.has(a.wonder.id);
    tune.rotation.y = motion.reduced ? 0 : time * 0.684;
    tune.position.y = motion.reduced ? 0.1 : 0.36 * Math.sin(time * 1.49) + (loud ? 1.65 : 0);
    tune.scale.setScalar(loud ? 1.205 : 1);
  });
}

export function stormWheel(a: Landmark) {
  const p = a.solid;
  for (const s of sides) {
    a.support(4.07 * s, 0, 0.626, 7.32, 0.39);
    p.add("roof", cedar, 4.07 * s, 3.591, 0, 0.68, 7.79, 0.68)
      .add("spire", coral, 4.07 * s, 8.42, 0, 0.891, 2.05, 0.891)
      .add("orb", gold, 4.07 * s, 9.48, 0, 0.275);
    for (let j = 0; j < 4; j++)
      p.add("barrel", milk, 4.07 * s, 0.445 + 1.98 * j, 0, 0.739 - 0.069 * j, 0.402, 0.739 - 0.069 * j);
  }
  const cloud = new Paint();
  cloud.add("ring", gold, 0, 0, 0, 3.06, 3.06, 3.06);
  for (let i = 0; i < 22; i++) {
    const t = (i * tau) / 22;
    cloud.add(
      "pebble",
      i % 3 ? 0xfcfffc : 0xc7e8ff,
      3.074 * Math.sin(t),
      3.074 * Math.cos(t),
      -0.213,
      0.62 + 0.637 * (i % 2),
      0.8,
      1.13,
      0,
      0,
      -t,
    );
    if (i % 2) {
      const x = 2.995 * Math.sin(t),
        y = 2.995 * Math.cos(t);
      cloud.add("plume", i % 3 ? 0xff7865 : 0xffbd38, x, y, 0.866, 0.54, 1.326, 0.384, 0.27, 0, -t + 0.652);
    }
  }
  const turbine = cloud.bake("satin");
  turbine.position.y = 3.27;
  a.landmarks.add(turbine);
  a.animate(({ progress, time, motion }) => {
    if (!motion.reduced) turbine.rotation.z = -time * (progress.found.has(a.wonder.id) ? 1.223 : 0.179);
  });
}

export function beehive(a: Landmark) {
  const p = a.solid;
  // The hive hangs from two bent saplings, leaving a clear run under it.
  for (const s of sides) {
    const x = s * 3.981;
    a.support(x, -2.06, 0.876, 7.6, 0.385);
    p.add("hill", cedar, x, 3.58, -2.06, 1, 8.43, 0.918, 0, 0, 0.054 * s)
      .rod(cedar, [x, 4, -2], [2.4 * s, 8, -1], 0.436)
      .rod(cedar, [2.4 * s, 8, -1], [0, 8.13, 0], 0.301);
    for (let j = 0; j < 4; j++) {
      const y = j * half + 0.62;
      p.add(
        "pebble",
        j % 2 ? leaf : green,
        x + Math.sin(y) * 1.27,
        8.15 + j * 0.474,
        -2 + Math.cos(y),
        2.3,
        1.548,
        2.28,
      );
      p.add(
        "bud",
        j % 2 ? coral : sun,
        s * (3.6 + 0.35 * Math.cos(y)),
        6.751 + j * 0.304,
        -0.47 + Math.sin(y),
        0.245,
        0.369,
        0.246,
      );
    }
    rosette(p, x, 0.173, -2, 1.83, leaf);
  }
  const hive = new Paint();
  for (let j = 0; j < 6; j++) {
    const r = 2.131 - 0.158 * (j - 2.25) ** 2;
    hive.add("barrel", j % 2 ? 0xf39129 : 0xffc237, 0, 4.473 + j * 0.602, 0, r, 0.935, r);
  }
  hive
    .add("orb", ink, 0, 5.686, 2.081, 0.558, 0.567, 0.174)
    .add("ring", sun, 0, 5.686, 2.18, 0.552, 0.552, 1.723)
    .add("bud", 0xffe363, 0, 3.87, 0, 0.35, 0.75, 0.35, 0, 0, Math.PI);
  const nest = hive.bake("satin");
  a.landmarks.add(nest);
  const drop = new Paint()
    .add("bud", gold, 0, 0, 0, 0.416, 0.68, 0.416)
    .add("bead", milk, -0.115, 0.114, 0.341, 0.071, 0.153, 0.073)
    .bake("satin");
  a.group.add(drop);
  const bees = new Paint();
  for (let j = 0; j < 3; j++) {
    const t = (j * tau) / 3,
      x = Math.sin(t) * 2.75,
      z = Math.cos(t) * 2.75,
      y = 4.878 + Math.sin(2 * t);
    bees
      .add("orb", gold, x, y, z, 0.316, 0.243, 0.244, 0, t)
      .add("barrel", ink, x, y, z, 0.26, 0.179, 0.241, 0, t, half)
      .add("bead", ink, x + 0.31 * Math.cos(t), y, z - 0.31 * Math.sin(t), 0.145);
    for (const s of sides) bees.add("bud", milk, x, y + 0.211, z + s * 0.108, 0.069, 0.28, 0.138, s * 0.521, t);
  }
  const swarm = bees.bake("soft");
  a.group.add(swarm);
  a.animate(({ progress, motion, time }) => {
    const fixed = progress.found.has(a.wonder.id);
    drop.position.y = motion.reduced || fixed ? 2.97 : 3.75 - 3.37 * ((time * 0.713) % 1) ** 3;
    drop.visible = fixed || drop.position.y > 0.56;
    if (!motion.reduced) {
      nest.rotation.y = 0.191 * Math.sin(time * 1.431);
      swarm.rotation.y = 0.883 * time;
      swarm.position.y = 0.398 * Math.sin(3.158 * time);
    }
  });
  const crystal = new Paint()
    .add("diamond", sky, 0, 2.952, 0, 0.564, 0.77, 0.563)
    .add("ring", milk, 0, 2.931, 0, 0.67, 0.67, 0.722, half)
    .bake("glow");
  a.group.add(crystal);
  a.animate(({ progress, time, motion }) => {
    crystal.visible = progress.found.has(a.wonder.id);
    if (crystal.visible) drop.visible = false;
    if (!motion.reduced) crystal.rotation.y = time;
  });
}

export function sailboat(a: Landmark) {
  const p = a.solid;
  // The hull becomes a planter. The hook sits in front of the canvas.
  a.support(0, -3.54, 0.411, 12.04, 0.243);
  p.add("barrel", cedar, 0, 5.904, -3.54, 0.332, 12.416, 0.332)
    .add("orb", gold, 0, 12.218, -3.54, 0.49)
    .add("plume", coral, 1.541, 11.839, -3.54, 0.58, 1.738, 0.116, -0.21, 0, -half - 0.06)
    .add("roof", cedar, 0, 0.918, -3.74, 4.681, 2.531, 1.361, 0, 0, Math.PI)
    .add("barrel", 0x225071, 0, 2.112, -3.74, 4.862, 0.513, 1.54)
    .add("barrel", gold, 0, 2.38, -3.74, 4.962, 0.162, 1.584);
  for (const s of sides) {
    a.support(2.87 * s, -3.67, 1.056, 2.42, 1.164);
    for (let j = 0; j < 2; j++) {
      const x = s * (1.15 + j * 1.789);
      p.add("orb", ink, x, 1.454, -2.665, 0.376, 0.382, 0.32).add(
        "ring",
        gold,
        x,
        1.454,
        -2.353,
        0.321,
        0.327,
        0.866,
      );
    }
    rosette(p, 3.86 * s, 2.441, -3.73, 1.22, leaf);
    rosette(p, 1.18 * s, 2.408, -3.73, 0.893, green);
    p.rod(milk, [4.369 * s, 2.357, -3.64], [0, 11.953, -3.54], 0.053);
  }
  for (let j = 0; j < 9; j++) {
    const h = 3.285 + j * 0.824,
      w = 3.342 - 0.258 * j;
    p.add(
      "tile",
      j === 1 || j === 7 ? coral : milk,
      0.46,
      h,
      -2.88 + 0.199 * Math.sin(j * 0.649),
      2 * w,
      0.953,
      0.44,
      -0.04,
      0,
      -0.033,
    );
  }
  p.rod(cedar, [0, 10.91, -3.64], [0, 10.911, 0], 0.124).rod(leaf, [0, 10.91, 0], [0, 10.244, 0], 0.109);
  const sprout = new Paint();
  for (const s of sides) sprout.add("plume", leaf, 0.49 * s, 0.15, 0, 0.312, 0.662, 0.175, 0, 0, -1.07 * s);
  sprout
    .add("bud", gold, 0, 0.1, 0, 0.614, 0.863, 0.605, 0, 0, Math.PI)
    .add("band", sun, 0, 0, 0, 0.79, 0.79, 0.688, half);
  const hook = sprout.bake("glow");
  hook.position.y = 10.25;
  a.landmarks.add(hook);
  a.animate(({ time, motion }) => {
    if (!motion.reduced) hook.rotation.y = -time * 1.2;
  });
}

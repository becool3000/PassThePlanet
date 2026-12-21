import type { Landmark } from "./wonderArt";
import { Paint } from "./models";
import { gold, milk, sun, ink, teal, cedar, coral, sides, tau, half, flareStar } from "./fieldPaint";

const blue = 0x224575,
  frost = 0x97ecff,
  bronze = 0xcf7136,
  biscuitBrown = 0xdf8a47,
  berry = 0xf33e62;
export function engine(a: Landmark) {
  const p = a.solid;
  // A little switchyard. The arch gives Drip room to dash between the wheels.
  p.add("arch", bronze, 0, 0.272, 0, 3.184, 4.389, 4.317)
    .add("arch", ink, 0, 0.18, 1.31, 3.152, 4.438, 1.12)
    .add("carved", blue, 0, 5.097, 0, 7.5, 0.6, 3.44)
    .add("tile", gold, 0, 4.782, 0, 7.831, 0.248, 3.724)
    .add("barrel", bronze, 0, 6.692, 0, 1.53, 3.761, 1.53, half)
    .add("barrel", ink, 0, 6.692, 1.874, 1.337, 0.265, 1.337, half)
    .add("band", gold, 0, 6.692, 2.026, 1.196, 1.196, 1.18)
    .add("orb", teal, 0, 6.692, 2.038, 0.688, 0.688, 0.175)
    .add("roof", blue, 0, 8.71, 0.682, 0.746, 2.28, 0.746, Math.PI)
    .add("barrel", ink, 0, 9.85, 0.682, 0.907, 0.406, 0.907)
    .add("column", gold, 0, 9.393, 0.682, 0.742, 0.258, 0.742);
  for (const s of sides) {
    const x = s * 3.259;
    a.support(x, 0, 1.068, 5.327, 0.482);
    p.add("barrel", blue, x, 2.245, 0, 0.904, 4.892, 0.904)
      .add("barrel", bronze, s * 2.527, 5.961, -0.206, 0.398, 1.782, 0.418)
      .add("cap", gold, s * 2.527, 6.888, -0.206, 0.557, 0.8, 0.557);
    for (const d of sides) {
      p.add("barrel", ink, x, 1.31, d * 1.133, 1.496, 0.611, 1.496, half)
        .add("band", coral, x, 1.31, d * 1.489, 1.222, 1.222, 0.798)
        .add("orb", gold, x, 1.31, d * 1.559, 0.491, 0.491, 0.185);
      for (let i = 0; i < 10; i++) {
        const t = (i * tau) / 10;
        p.rod(
          bronze,
          [x, 1.31, d * 1.518],
          [x + 1.139 * Math.sin(t), 1.31 + 1.139 * Math.cos(t), d * 1.518],
          0.107,
        );
      }
    }
    for (let i = 0; i < 4; i++)
      p.add("orb", sun, s * (0.37 + 0.22 * i), 6.694 + (i % 2 ? 0.344 : -0.344), 2.077, 0.077);
  }
  const steam = new Paint();
  for (let i = 0; i < 6; i++)
    steam.add(
      "pebble",
      i % 2 ? milk : 0xdbe8ff,
      0.69 * Math.sin(i * 1.16),
      i * 0.67,
      0.36 * Math.cos(i),
      0.72 + i * 0.062,
    );
  const cloud = steam.bake("soft");
  a.group.add(cloud);
  a.animate(({ time, progress, motion }) => {
    cloud.visible = progress.found.has(a.wonder.id);
    cloud.position.y = 10.812 + (motion.reduced ? 0 : 0.44 * Math.sin(time * 3.334));
    cloud.rotation.z = motion.reduced ? -0.26 : -0.363 + 0.175 * Math.sin(time * 2.43);
    cloud.position.z = 0.678;
  });
}

export function furnaceGlass(a: Landmark) {
  const p = a.solid,
    l = a.light;
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = s * [3.12, 4.59, 5.71, 4.269][i],
        z = [0.076, -1.265, 1.013, 2.257][i],
        r = i === 1 ? 1.415 : 1.053,
        h = [5.087, 11.164, 8.77, 3.714][i] + 0.59 * s;
      p.add("hill", 0x29213c, x, h * 0.5 - 0.3, z, r, h + 0.6, r).add(
        "rock",
        0x402643,
        x,
        h - 0.019,
        z,
        r * 0.66,
        0.54,
        r * 0.621,
      );
      a.support(x, z, r, h, 0.58 * r);
      for (let j = 0; j < 3; j++) {
        const y = h - 1.87 + j * 0.418;
        l.add("column", j === 2 ? gold : 0xff5635, x, y, z, r * (0.651 - 0.024 * j), 0.2, r * (0.651 - 0.024 * j));
      }
      l.add("spire", 0xff7847, x, h + 0.633, z, 0.376, 1.415, 0.376);
    }
  }
  p.add("band", ink, 0, 2.114, 0, 2.824, 2.26, 2.751);
  const red = new Paint().add("ring", 0xff502f, 0, 2.114, 0, 2.637, 2.075, 2.683);
  const cool = new Paint().add("ring", teal, 0, 2.114, 0, 2.637, 2.075, 2.683);
  for (let i = 0; i < 12; i++) {
    const t = (tau * i) / 12,
      x = 2.684 * Math.sin(t),
      y = 2.114 + 2.136 * Math.cos(t);
    red.add("rock", i % 2 ? gold : 0xfa5c1b, x, y, 0.37, 0.283, 0.536, 0.269, 0, 0, -t);
    cool.add("pebble", i % 2 ? milk : frost, x, y, 0.37, 0.254);
  }
  const before = red.bake("glow"),
    after = cool.bake("glow");
  a.group.add(before, after);
  a.animate(({ progress }) => {
    after.visible = progress.found.has(a.wonder.id);
    before.visible = !after.visible;
  });
}

export function thawBell(a: Landmark) {
  const p = a.solid;
  for (const s of sides) {
    const x = 4.21 * s;
    a.support(x, -0.191, 1.44, 11.169, 0.523);
    for (let j = 0; j < 4; j++) {
      const y = 1.92 + j * 1.131;
      p.add("hill", j % 2 ? frost : 0x3381cf, x, y, -0.191, 1.736 - j * 0.241, y * 2 + 0.6, 1.736 - j * 0.241);
    }
    p.add("spire", milk, x, 11.852, -0.19, 0.783, 2.859, 0.783)
      .add("barrel", blue, x, 10.615, -0.19, 1.027, 0.8, 1.027)
      .add("band", gold, x, 10.151, -0.19, 0.977, 0.977, 0.938, half);
    for (let i = 0; i < 3; i++) {
      const xx = s * (2.56 - 1.22 * i);
      p.add("spire", frost, xx, 9.357, 0.17, 0.362, 0.916 + 0.4 * (i % 2), 0.367, Math.PI);
    }
  }
  p.add("carved", blue, 0, 10.318, 0, 9.18, 0.892, 1.248)
    .add("carved", milk, 0, 10.769, 0, 9.1, 0.341, 1.396)
    .add("band", bronze, 0, 9.654, 0, 0.793, 0.793, 1.345);
  const q = new Paint()
    .add("cap", gold, 0, -1.441, 0, 1.431, 2.072, 1.431)
    .add("roof", gold, 0, -2.347, 0, 1.991, 2.234, 1.991)
    .add("barrel", bronze, 0, -3.23, 0, 1.754, 0.61, 1.754)
    .add("barrel", sun, 0, -3.43, 0, 2.128, 0.517, 2.128)
    .add("orb", ink, 0, -3.671, 0, 0.552);
  flareStar(q, 0, -2.238, 1.584, 0.686, milk);
  const body = q.bake("satin");
  body.position.y = 9.381;
  const locked = new Paint()
    .add("diamond", frost, 0, 5.43, 0, 0.786, 1.316, 0.786)
    .add("leaf", milk, 0, 5.255, 0.609, 0.21, 0.552, 0.069)
    .bake("glow");
  a.group.add(locked);
  a.landmarks.add(body);
  a.animate(({ progress, motion, time }) => {
    locked.visible = !progress.found.has(a.wonder.id);
    body.rotation.z = motion.reduced || locked.visible ? 0 : 0.334 * Math.sin(time * 3.78);
  });
}

export function biscuit(a: Landmark) {
  const p = a.solid;
  // Jam, cream and an extra-thick helping of icing. A float at each end
  // keeps the sandwich recognisable when seen from the shore.
  for (const s of sides) {
    const x = 3.242 * s;
    p.add("barrel", berry, x, 0.137, 0, 1.344, 1.044, 1.344)
      .add("barrel", milk, x, 0.228, 0, 1.37, 0.305, 1.37)
      .add("orb", berry, x, 0.94, 0.729, 0.473)
      .add("stick", cedar, x + 0.092 * s, 1.527, 0.764, 0.075, 0.693, 0.075, 0, 0, -0.326 * s);
    a.support(x, 0, 1.263, 1.049);
  }
  p.add("arch", milk, 0, 0.463, 0, 3.15, 4.274, 8.741).add("arch", berry, 0, 0.463, 0, 3.51, 4.77, 7.937);
  for (const s of sides) p.add("arch", biscuitBrown, 0, 0.463, 0.955 * s, 3.176, 4.338, 3.846);
  for (let i = 0; i <= 16; i++) {
    const t = (i * Math.PI) / 16,
      x = Math.cos(t),
      y = Math.sin(t);
    const top = [milk, 0xff9aba, milk, 0xffebbe];
    for (const s of sides) {
      p.add("pebble", top[i % 4], 3.676 * x, 0.451 + 4.981 * y, 0.826 * s, 0.492, 0.44, 0.625, 0, 0, t).add(
        "bead",
        i % 3 ? 0x863f2e : 0xffc660,
        3.148 * x,
        0.458 + 4.245 * y,
        1.684 * s,
        0.148,
        0.17,
        0.098,
      );
    }
    p.add("bead", i % 4 === 0 ? berry : milk, 3.807 * x, 0.476 + 5.174 * y, 0, 0.349);
  }
  p.add("orb", berry, 0, 6.123, 0, 0.74)
    .rod(cedar, [0, 6.721, 0], [0.537, 7.829, 0], 0.078)
    .add("plume", 0x86c445, -0.374, 7.453, 0, 0.376, 0.787, 0.184, 0, 0, 1.233);
}

export function drums(a: Landmark) {
  const p = a.solid;
  p.add("column", bronze, 0, 0.011, 0, 2.49, 0.12, 2.49).add("column", milk, 0, 0.067, 0, 2.28, 0.079, 2.28);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 4.015,
      z = i === 1 ? -5.19 : -1.033,
      r = i === 1 ? 2.61 : 1.59,
      h = [4.646, 8.837, 6.484][i];
    const c = [teal, coral, blue][i];
    a.support(x, z, r * 0.93, h, r);
    p.add("barrel", c, x, h * 0.5, z, r, h, r)
      .add("barrel", milk, x, h - 0.264, z, r * 0.97, 0.687, r * 0.97)
      .add("barrel", bronze, x, 0.173, z, r * 1.14, 0.674, r * 1.14)
      .add("barrel", gold, x, h - 0.464, z, r * 1.083, 0.423, r * 1.083);
    for (let j = 0; j < 12; j++) {
      const u = (j * tau) / 12,
        v = ((j + 1) * tau) / 12;
      const xj = x + 1.033 * r * Math.sin(u),
        zj = z + r * 1.033 * Math.cos(u);
      const y = j % 2 ? h - 0.704 : 0.53;
      p.rod(
        milk,
        [xj, y, zj],
        [x + r * 1.033 * Math.sin(v), j % 2 ? 0.53 : h - 0.704, z + r * 1.033 * Math.cos(v)],
        0.063,
      ).add("bead", gold, xj, y, zj, 0.183);
    }
    const stick = new Paint()
      .rod(cedar, [0, 0, 0], [0, 0.274, 2.256], [0.132, 0.166, 0.132][i])
      .add("orb", gold, 0, 0.31, 2.214, 0.421)
      .add("bead", milk, 0, 0.317, 2.206, 0.435, 0.336, 0.449)
      .bake("satin");
    stick.position.set(x, h + 0.61, z - 2.129);
    a.group.add(stick);
    a.animate(({ motion, time, progress }) => {
      stick.rotation.x =
        !motion.reduced && progress.found.has(a.wonder.id)
          ? -0.15 - 0.351 * Math.sin(5.766 * time + 2 * i)
          : -0.245;
    });
  }
}

export function moonBowl(a: Landmark) {
  const p = a.solid,
    l = a.light;
  p.add("barrel", 0x3c214d, 0, 0, 0, 2.794, 0.121, 2.794).add(
    "ring",
    0xca78f7,
    0,
    0.044,
    0,
    2.746,
    2.746,
    0.937,
    half,
  );
  for (let i = 0; i < 19; i++) {
    const t = (i * tau) / 19,
      r = 4.129 + 0.61 * Math.cos(t * 7);
    if (Math.cos(t) > 0.69) continue;
    const x = Math.sin(t) * r,
      z = Math.cos(t) * r,
      h = 0.831 + Math.max(0, -Math.cos(t)) * 2.544;
    p.add("stone", i % 3 ? 0x62378d : 0x3c285d, x, h * 0.25, z, 1.28, h, 1.29, 0, t);
    a.support(x, z, 0.893, h, 0.543);
    if (i % 2) l.add("spire", i % 3 ? frost : 0xff94cf, x, h * 0.99, z, 0.519, h * 1.37, 0.519, 0, 0, 0.271);
  }
  // A crescent formed from tapered gold segments. A cutout stays open
  // against the changing sky even when approached from the other coast.
  for (let i = 0; i < 26; i++) {
    const t = -0.481 + (4.129 * i) / 25,
      k = 0.138 + 1.114 * Math.sin((i * Math.PI) / 25);
    l.add("orb", i % 7 ? sun : gold, -Math.sin(t) * 3.16, 7.706 + Math.cos(t) * 3.16, -3.219, k, k, 0.826 * k);
  }
  flareStar(l, 0.647, 7.9, -3.32, 1.112, milk);
  for (let i = 0; i < 13; i++) {
    const t = i * 2.39996;
    l.add(
      "bead",
      i % 2 ? milk : frost,
      4.936 * Math.sin(t),
      5.816 + 2.971 * Math.cos(t * 3),
      -3.33 + 1.181 * Math.cos(t),
      0.107,
    );
  }
}

export function wakingSun(a: Landmark) {
  const p = a.solid;
  p.add("carved", blue, 0, 1.09, -3.84, 8.662, 0.944, 3.9)
    .add("carved", milk, 0, 2.11, -3.84, 8.42, 1.733, 4.363)
    .add("orb", 0xf3c6ff, 0, 3.026, -3.631, 3.97, 1.23, 2.227);
  for (const s of sides) {
    for (const d of sides) {
      const x = s * 4.359,
        z = -3.868 + d * 1.541;
      p.add("column", cedar, x, 1.891, z, 0.312, 4.41, 0.311).add("orb", gold, x, 4.38, z, 0.531);
      a.support(x, z, 0.336, 4.729);
    }
    a.support(1.524 * s, -3.8, 1.769, 3.972, 1.493);
  }
  for (let j = 0; j < 5; j++) p.add("ring", 0xf2a6d1, (j - 2) * 1.406, 2.114, -1.634, 0.411, 0.39, 0.606);
  const face = new Paint()
    .add("orb", gold, 0, 0, 0, 2.747, 2.692, 1.911)
    .add("orb", 0xffcc47, 0, 0, 0.44, 2.418, 2.312, 1.552);
  for (let j = 0; j < 14; j++) {
    const t = (j * tau) / 14;
    face.add(
      "plume",
      j % 2 ? gold : 0xff7638,
      Math.sin(t) * 2.982,
      Math.cos(t) * 2.982,
      -0.45,
      0.597,
      1.026,
      0.515,
      0,
      0,
      -t,
    );
  }
  for (const s of sides) {
    face
      .add("arch", ink, s * 0.918, 0, 1.867, 0.412, 0.269, 0.566, 0, 0, Math.PI)
      .add("orb", 0xff8d54, s * 1.56, -0.519, 1.591, 0.479, 0.288, 0.132, 0, s * 0.402);
  }
  face
    .add("orb", ink, 0, -0.734, 1.945, 0.171, 0.22, 0.149)
    .add("band", milk, 0, 2.29, 0.281, 2.107, 1.929, 1.729, half, -0.2, -0.09)
    .add("spire", 0x7261b5, -0.381, 3.165, -0.036, 2, 2.583, 1.897, -0.11, -0.11, 0.439)
    .add("orb", milk, -1.063, 4.401, -0.262, 0.548);
  const object = face.bake("satin");
  object.position.set(0, 6.262, -3.7);
  a.landmarks.add(object);
  a.animate(({ time, motion, progress }) => {
    if (!motion.reduced) {
      const dreaming = progress.found.has(a.wonder.id);
      object.rotation.z = dreaming ? 0.242 : -0.152;
      object.position.y = 6.272 + 0.151 * Math.sin(time * (dreaming ? 1.563 : 2.544));
    }
  });
}

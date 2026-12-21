import * as T from "three";
import { Art, gold, sun, half, milk, sides, tau, yAxis, flareStar, orient } from "./fieldPaint";
import { Paint, randomStream } from "./models";
import { crescent, finaleKeys, suns, taskTreasures } from "./excursions";
import { basin } from "./basin";
import { drift } from "./drift";

const space = 0x22214f,
  iris = 0x5c3b95,
  heliotrope = 0xbb76ff,
  blue = 0x4352a4,
  sky = 0x83e7ff,
  berry = 0xff659f,
  indigo = 0x393067;
const nightGlass = `
  float l=log(1.+r*.62);
  float a=pt.x/(.03+r);
  float b=pt.y/(.03+r);
  float spiral=sin(l*8.+t*.39)*(a*a-b*b)+cos(l*8.+t*.39)*2.*a*b;
  float spark=hash(floor(pt*3.));
  float pin=1.-smoothstep(.04,.17,length(fract(pt*3.)-.5));
  float flake=smoothstep(.93,1.,spark)*pin;
  float line=1.-smoothstep(.03,.129,abs(mod(r,3.41)-1.76));
  col=mix(vec3(.023,.014,.104),vec3(.117,.03,.289),spiral*.5+.5);
  col+=vec3(.015,.063,.134)*pow(.5+.5*spiral,6.);
  col+=line*vec3(.02,.12,.21)+vec3(.69,.88,1.)*flake*(.74+.24*cos(spark*190.+t));
  col+=fresnel*vec3(.076,.036,.145);
  col=mix(col,vec3(.279,.096,.503),rim);
`;
const hues = [0xffbc45, 0x82e8ff, 0xff918b, 0xb489ff, 0x86f575, 0xff5544, 0x8ef0ff, 0xffd556];

function scope(a: Art, x: number, z: number, angle: number) {
  const p = a.here(x, z, 0, angle),
    l = a.light;
  p.add("column", indigo, 0, 0.097, 0, 2.131, 0.284, 2.131)
    .add("ring", gold, 0, 0.272, 0, 1.798, 1.798, 1.068, half)
    .add("column", space, 0, 2.268, 0, 0.392, 1.376, 0.392)
    .add("orb", gold, 0, 2.574, 0, 0.693);
  for (let j = 0; j < 3; j++) {
    const t = (tau * j) / 3;
    p.rod(gold, [0, 2.053, 0], [1.31 * Math.sin(t), 0.233, 1.31 * Math.cos(t)], 0.163);
  }
  const theta = 1.115;
  function section(offset: number, y: number, r: number, hue: number, q = p) {
    q.add("column", hue, 0, 3.374 + Math.cos(theta) * offset, Math.sin(theta) * offset, r, y, r, theta);
  }
  section(0, 4.96, 0.714, blue);
  section(-2.668, 0.644, 0.402, gold);
  section(-3.002, 0.374, 0.48, space);
  section(1.727, 1.906, 0.976, indigo);
  for (const j of [-2, -0.831, 0.83, 2.433]) section(j, 0.264, j < 0.82 ? 0.796 : 1.115, gold);
  section(2.708, 0.139, 1.244, gold);
  section(2.791, 0.114, 1.06, sky, l);
  p.add("ring", gold, 0, 3.377, 0, 1.654, 1.654, 1.31, 0, half)
    .add("orb", gold, 0.757, 3.337, 0, 0.371)
    .add("orb", gold, -0.757, 3.337, 0, 0.371);
}

function telescope(a: Art) {
  // A brass semaphore around the old telescope shows which of the eight
  // memories still lie over the horizon.
  scope(a, -12.566, 22.588, 1.204);
  const origin = taskTreasures.northlight.pos;
  const p = a.align(origin);
  p.add("column", space, 0, 0.089, 0, 2.78, 0.176, 2.78)
    .add("ring", gold, 0, 0.138, 0, 2.74, 2.74, 1.28, half)
    .add("ring", gold, 0, 0.162, 0, 1.891, 1.891, 1.017, half);
  for (let i = 0; i < 8; i++) {
    const t = (tau * i) / 8;
    const x = 2.315 * Math.sin(t),
      z = 2.315 * Math.cos(t);
    p.add("ring", gold, x, 0.182, z, 0.289, 0.289, 0.619, half).add("orb", indigo, x, 0.167, z, 0.25, 0.11, 0.25);
    const gem = a.place(new Paint().add("orb", hues[i], x, 0.187, z, 0.256, 0.192, 0.256).bake("glow"), origin);
    a.animate(({ progress }) => {
      gem.visible = progress.found.has(finaleKeys[i]);
    });
  }
  const rainbow = new Paint();
  for (let k = 0; k < 8; k++) {
    const w = 5.494 + k * 0.409;
    rainbow.add("arc", hues[k], 0, 1.7, -3.46, w, w * 1.54, 3.286);
    flareStar(
      rainbow,
      Math.cos((k * tau) / 8) * 5.731,
      5.72 + Math.sin((k * tau) / 8) * 3.68,
      -3.486,
      0.647,
      hues[k],
    );
  }
  const arch = a.place(rainbow.bake("glow"), origin, 0.293);
  const lights = drift(a, origin, sun, "twinkle", 4.562, 12, 91, 0.135, 0.209);
  a.animate(({ progress }) => {
    lights.visible = arch.visible = progress.found.has("northlight");
  });
}
function studio(a: Art) {
  // Wingdian chart. Each point glows when the city chart has been read.
  const p = a.here(26.77, -11.87, 0, -1.064);
  p.add("barrel", space, 0, 1.368, 0, 0.582, 3.26, 0.525)
    .add("column", indigo, 0, 3.659, 0, 2.962, 0.822, 2.972, half)
    .add("ring", gold, 0, 3.653, 0.411, 2.822, 2.822, 2.133);
  for (const s of sides) {
    p.add("barrel", blue, 3.448 * s, 2.785, 0, 0.347, 6.168, 0.351).add(
      "band",
      gold,
      3.45 * s,
      5.73,
      0,
      0.496,
      0.511,
      0.548,
    );
    a.light.add("orb", berry, 3.445 * s, 5.763, 0, 0.278);
  }
  const pts = [
    [-1.636, 3.073],
    [0.312, 5.351],
    [1.72, 3.13],
    [-0.486, 2.184],
  ];
  const stars = new Paint();
  pts.forEach(([x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    p.rod(milk, [x, y, 0.423], [x2, y2, 0.423], 0.047);
    flareStar(p, x, y, 0.454, 0.438, i ? gold : milk);
    flareStar(stars, x, y, 0.512, 0.511, sun);
  });
  const lit = a.place(stars.bake("glow"), a.pos(26.77, -11.87), -1.064);
  a.animate(({ progress }) => {
    lit.visible = progress.found.has("star");
  });
}

function observatory(a: Art) {
  a.post(9.33, -35.91, 6.2, 15.8, 5.72);
  const p = a.here(9.33, -35.91, 0, -0.56);
  p.add("barrel", space, 0, 4.119, 0, 6.663, 10.212, 6.616)
    .add("column", iris, 0, 8.591, 0, 6.921, 0.617, 6.921)
    .add("ring", gold, 0, 8.683, 0, 6.817, 6.817, 2.13, half)
    .add("cap", blue, 0, 12.47, 0, 6.583, 7.852, 6.583)
    .add("cap", 0x624bb5, 0, 13.261, 0, 6.261, 6.842, 6.268)
    .add("stick", gold, 0, 17.42, 0, 0.227, 2.932, 0.226);
  a.light
    .add("leaf", sun, 0, 19.278, 0, 0.95, 1.884, 0.813)
    .add("ring", sun, 0, 18.748, 0, 1.456, 1.456, 0.993, half + 0.281);
  for (let j = 0; j < 14; j++) {
    const t = (j * tau) / 14,
      x = Math.sin(t),
      z = Math.cos(t);
    p.add("stick", gold, x * 6.445, 4.632, z * 6.445, 0.118, 7.879, 0.118).add(
      "arch",
      gold,
      x * 6.516,
      6.257,
      z * 6.516,
      0.758,
      1.144,
      0.975,
      0,
      t,
    );
    a.light.add("orb", j % 3 ? sky : 0xffb8d9, x * 6.487, 5.322, z * 6.487, 0.601, 1.912, 0.315, 0, t);
    p.rod(gold, [0, 16.649, 0], [x * 4.949, 15.458, z * 4.949], 0.083).rod(
      gold,
      [x * 4.949, 15.458, z * 4.949],
      [x * 6.413, 12.382, z * 6.413],
      0.083,
    );
  }
  const lens = 1.016;
  for (const [d, w, len, c] of [
    [5.722, 1.273, 5.34, space],
    [7.042, 1.382, 0.501, gold],
    [9.412, 1.932, 3.466, blue],
    [11.064, 2.033, 0.477, gold],
    [11.441, 1.874, 0.327, sky],
  ]) {
    const obj = c === sky ? a.light : p;
    obj.add("column", c, 0, 11.817 + Math.cos(lens) * d, Math.sin(lens) * d, w, len, w, lens);
  }
}
function orrery(a: Art) {
  // Three independently turning arms and one planet for each memory.
  const pt = a.pos(-15.99, -23.337, 16.316);
  const p = a.here(-15.99, -23.337);
  p.add("column", space, 0, 1.128, 0, 2.871, 2.582, 2.871)
    .add("roof", blue, 0, 4.862, 0, 2.459, 5.233, 2.459)
    .add("column", gold, 0, 7.321, 0, 1.549, 0.54, 1.549)
    .add("leaf", gold, 0, 8.543, 0, 1.164, 1.504, 1.161);
  a.align(pt);
  a.light
    .add("clay", 0xffae38, 0, 0, 0, 2.828)
    .add("ring", gold, 0, 0, 0, 3.455, 3.455, 2.41, -0.149, -0.249)
    .add("ring", gold, 0, 0, 0, 3.423, 3.423, 2.42, 0, 1.104);
  for (let i = 0; i < 3; i++) {
    const rotor = new Paint(),
      r = 5.344 + i * 1.933;
    rotor.add("arc", gold, 0, 0, 0, r, r, 0.894, half).add("arc", gold, 0, 0, 0, r, r, 0.894, half, 0, Math.PI);
    for (let j = i; j < hues.length; j += 3) {
      const x = Math.sin((j * tau) / 8) * r,
        z = Math.cos((j * tau) / 8) * r,
        size = 0.937 + 0.173 * (j % 3);
      rotor
        .add("orb", hues[j], x, 0, z, size)
        .add("ring", milk, x, 0, z, size * 1.456, size * 1.456, 0.813, half + 0.34, j);
    }
    const frame = a.place(rotor.bake("satin"), pt);
    a.landmarks.add(frame);
    const q = orient(a.site, pt).multiply(
      new T.Quaternion().setFromEuler(new T.Euler(0.548 - i * 0.565, i * 0.472, i * 0.47 - 0.531)),
    );
    const yaw = new T.Quaternion();
    a.animate(({ time }) => {
      frame.quaternion.copy(q).multiply(yaw.setFromAxisAngle(yAxis, time * (0.197 - i * 0.041)));
    });
  }
}
function stones(a: Art) {
  const random = randomStream(782);
  for (let j = 0; j < 32; j++) {
    const angle = (j * tau) / 32;
    const r = 32.54 + random() * 6.56;
    const x = Math.sin(angle) * r,
      z = Math.cos(angle) * r;
    if (a.onRoad(x, z, 2.577) || (z < -23 && Math.abs(x) < 21)) continue;
    const y = 1.674 + random() * 10.66,
      h = random() * 4.811 + 2.323;
    a.here(x, z, y, angle, 0.737 + 0.444 * random());
    const p = a.distant;
    p.add("leaf", indigo, 0, -h * 0.483, 0, 2.621, h * 0.74, 2.449)
      .add("stone", j % 3 === 0 ? iris : blue, 0, 0, 0, 2.877, 1.699, 2.742)
      .add("leaf", heliotrope, 0, -h, 0, 0.603, 1.565, 0.727);
    if (j % 3 === 1) {
      p.add("orb", hues[j % 8], 0, h * 0.696, 0, 1.641).add(
        "ring",
        milk,
        0,
        h * 0.696,
        0,
        2.489,
        2.489,
        1.66,
        half + 0.306,
      );
    } else {
      for (let k = -1; k <= 1; k++)
        p.add("leaf", k ? heliotrope : sky, k * 0.726, 1.281, 0, 0.58, k ? 1.982 : 2.893, 0.612, 0, 0, -k * 0.341);
    }
  }
  for (let j = 0; j < 148; j++) {
    const d = 17 + random() * 14.7,
      t = tau * random();
    const x = d * Math.sin(t),
      z = d * Math.cos(t);
    if (a.onRoad(x, z, 1.61)) continue;
    a.here(x, z, 0, t, 0.537 + random() * 0.473);
    const p = a.distant;
    p.add("stone", iris, 0, 0.076, 0, 0.422, 0.26, 0.399);
    if (j % 4 === 1) p.add("leaf", sky, 0.151, 0.456, 0.141, 0.128, 0.557, 0.15, 0, 0, -0.36);
    if (j % 4 === 2) {
      p.add("stick", heliotrope, 0, 0.366, 0, 0.047, 0.816, 0.045);
      flareStar(p, 0, 0.832, 0, 0.321, gold);
    }
  }
}

function stars(a: Art) {
  a.align(crescent);
  const p = a.solid;
  p.add("column", space, 0, 0.079, 0, 2.251, 0.162, 2.258).add(
    "ring",
    gold,
    0,
    0.122,
    0,
    2.228,
    2.228,
    1.432,
    half,
  );
  // Pierced crescent laid into the paving.
  a.light.add("column", sun, 0, 0.184, 0, 1.238, 0.041, 1.238);
  p.add("column", space, 0.574, 0.22, -0.23, 1.066, 0.054, 1.064);
  for (let j = 0; j < 9; j++) {
    const y = (tau * j) / 9;
    a.light.add("leaf", sky, Math.sin(y) * 1.852, 0.176, Math.cos(y) * 1.852, 0.096, 0.162, 0.084, half, y);
  }
  suns.forEach((star, i) => {
    const v = star.pos.clone().setLength(star.pos.length() - [7.52, 8.25, 8.31][i] + 0.154);
    const ring = new Paint();
    ring.add("ring", 0xffd276, 0, 0, 0, 3.393, 3.393, 0.583, half);
    for (let n = 0; n < 3; n++) {
      const t = (tau * n) / 3;
      ring.add("leaf", sun, 3.374 * Math.sin(t), 0, 3.374 * Math.cos(t), 0.538, 0.062, 0.246, 0, t);
    }
    const disc = a.place(ring.bake("glow"), v);
    const start = orient(a.site, v),
      turn = new T.Quaternion();
    const line = new Paint();
    const centre = a.pos(0, 0, 1.123);
    for (let j = 1; j < 12; j++) {
      const pp = star.pos.clone().lerp(centre, j / 12);
      line.add("bead", hues[5 + i], pp.x, pp.y, pp.z, 0.096);
    }
    const lit = line.bake("glow");
    a.group.add(lit);
    a.animate(({ time, game }) => {
      disc.quaternion.copy(start).multiply(turn.setFromAxisAngle(yAxis, time * 0.331));
      lit.visible = game.has("constellation", i);
      disc.visible = !lit.visible;
    });
  });
}
export function starfall(a: Art) {
  basin(a, 16.79, nightGlass);
  stars(a);
  observatory(a);
  orrery(a);
  studio(a);
  telescope(a);
  stones(a);
  drift(a, a.pos(0, 0), sun, "twinkle", 34, 22, 241, 0.116, 0.104);
}

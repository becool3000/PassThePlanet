// Repeating landmarks between settlements. One compact mesh per shape,
// shared over the entire planet. All placement is seeded in surface space.
import * as T from "three";
import { Paint, randomStream } from "./models";
import { caps, stacks, sunHeight } from "./outcrops";
import { silhouettes } from "./horizon";
import { treeColour, type Climate } from "./climate";
import { climateAt, onCrossing, height, onRift, R, terrainSites } from "./world";
import { connections, roadEnds } from "./roads";
import { pickups, secrets, areaOf } from "./atlas";

const white = 0xf5ffff,
  pale = 0xffefc9,
  dark = 0x332443,
  gold = 0xfcad2f,
  sage = 0x359b71,
  lime = 0xa1d84a,
  red = 0xfa514a,
  bark = 0x79412f;
const tau = 2 * Math.PI;
function leaves(p: Paint, tone: number, high: number) {
  for (let j = 0; j < 5; j++) {
    const y = (j * tau) / 5;
    p.add(
      "leaf",
      j % 2 ? tone : high,
      Math.sin(y) * 0.61,
      0.357,
      Math.cos(y) * 0.61,
      0.37,
      0.977,
      0.181,
      1.172,
      y,
    );
  }
}
// A flower, a reed or a three-lobed shrub breaks up the grass on long runs.
// Tiny clustered pieces keep the repeated shape legible near the camera.
function grass(p: Paint, flower: boolean) {
  for (let k = 0; k < 5; k++) {
    const x = k * 0.66 - 1.229,
      z = Math.sin(k * 2.641) * 0.927;
    p.add(
      "leaf",
      k % 2 ? 0xbfffad : 0xffffff,
      x,
      0.233,
      z,
      0.14,
      0.34 + 0.094 * (k % 3),
      0.123,
      0.2,
      0,
      Math.sin(k * 1.317) * 0.83,
    );
    if (flower && k % 2 === 1) p.add("diamond", 0xffe7bf, x - 0.173, 0.457, z, 0.255, 0.169, 0.177);
  }
}
function waterLily(p: Paint) {
  p.add("column", 0x1b826f, 0, 0.008, 0, 2.62, 0.141, 2.62).add(
    "column",
    0x4dc985,
    -2.512,
    0.067,
    -1.326,
    1.128,
    0.163,
    1.118,
  );
  leaves(p, 0x88df57, 0x39a54d);
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6;
    p.add(
      "leaf",
      j % 2 ? 0xff7499 : 0xffb6ca,
      0.29 * Math.sin(a),
      0.536,
      0.29 * Math.cos(a),
      0.317,
      0.667,
      0.268,
      0.76,
      a,
    );
  }
  p.add("orb", gold, 0, 0.699, 0, 0.425, 0.281, 0.422);
}
function coral(p: Paint, colour: number) {
  p.add("rock", 0x346584, 0, -0.28, 0, 2.137, 1.273, 1.706);
  for (let i = 0; i < 4; i++) {
    const x = i * 0.771 - 1.117,
      h = 1.233 + Math.sin(i * 0.931) * 1.417;
    p.add("stick", colour, x, h * 0.48, 0, 0.21, h, 0.224)
      .add("diamond", colour, x, h, 0, 0.284)
      .rod(colour, [x, h * 0.56, 0], [x + 0.48, h * 0.79, 0.56], 0.179)
      .add("diamond", 0xffb46e, x + 0.51, h * 0.812, 0.591, 0.258);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k * tau) / 5;
    p.add(
      "leaf",
      k % 2 ? 0x13b798 : 0x54e2a2,
      Math.sin(a) * 1.471,
      0.822,
      Math.cos(a) * 1.278,
      0.22,
      0.807 + 0.252 * (k % 2),
      0.116,
      0.441,
      a,
    );
  }
}

function specimen(p: Paint, id: Climate) {
  switch (id) {
    case "meadow":
      p.add("stone", 0x4b7b72, 0, 0.22, 0, 1.58, 1.512, 1.526).add(
        "stone",
        0x94cd4a,
        0,
        1.061,
        0,
        1.442,
        0.816,
        1.379,
      );
      for (let k = 0; k < 9; k++) {
        const a = (tau * k) / 9;
        p.add(
          "bloom",
          k % 2 ? pale : white,
          Math.sin(a) * 0.721,
          1.837,
          Math.cos(a) * 0.721,
          0.309,
          0.622,
          0.163,
          1.324 + 0.122 * (k % 2),
          a,
        );
      }
      p.add("orb", gold, 0, 1.946, 0, 0.57, 0.161, 0.563);
      for (let k = 0; k < 5; k++) {
        const a = (tau * k) / 5;
        p.add("leaf", lime, Math.sin(a) * 1.052, 1.071, Math.cos(a) * 1.052, 0.348, 0.722, 0.189, 0.908, a);
      }
      break;
    case "sea":
      coral(p, 0xeb646a);
      break;
    case "highlands":
      p.add("rock", 0x986c80, 0, 0.628, 0, 2.648, 3.806, 2.645)
        .add("stone", 0xe8a85c, 0, 3.654, 0, 2.028, 0.736, 1.974)
        .add("column", 0xfda44b, 0, 3.91, 0, 1.543, 0.427, 1.532)
        .add("stick", bark, 0, 5.813, 0, 0.081, 3.946, 0.081)
        .add("leaf", red, 1.482, 6.917, 0, 1.817, 0.774, 0.113, 0, 0, -0.116)
        .add("box", red, 0.812, 7.01, 0, 1.572, 1.344, 0.15, 0, 0, -0.116)
        .add("leaf", 0xf94e29, 1.043, 6.276, 0.04, 1.181, 0.14, 0.08, 0, -0.173, -0.237)
        .add("leaf", pale, 0.953, 7.063, 0, 0.597, 0.464, 0.207)
        .add("diamond", gold, 0, 7.887, 0, 0.216)
        .add("rock", 0xc98059, -1.797, 0, 0.118, 1.784, 1.546, 1.864);
      for (const s of [-1, 1])
        for (let k = 0; k < 2; k++) {
          p.add(
            "leaf",
            pale,
            s * 0.434,
            0.975 + k * 0.624,
            2.254 - 0.132 * k,
            0.642,
            0.212,
            0.197,
            0,
            0,
            -0.43 * s,
          );
        }
      break;
    case "copper":
      p.add("roof", bark, 0, 0.827, 0, 3.724, 4.029, 3.541)
        .add("roof", 0xff8949, 0, 2.955, 0, 2.566, 1.557, 2.381)
        .add("roof", 0x873947, 0, 4.226, 0, 2.457, 1.796, 2.393)
        .add("column", 0xf69650, 0, 5.126, 0, 1.401, 0.394, 1.398)
        .add("column", 0x703744, 0, 5.327, 0, 1.568, 0.316, 1.557)
        .add("column", 0xffcb78, 0, 5.474, 0, 1.248, 0.09, 1.234)
        .add("bloom", 0xc3663b, 0, 5.523, 0, 0.682, 0.032, 0.694);
      // Copper crystals hug the side of the drum, leaving the skin clear.
      for (let j = 0; j < 6; j++) {
        const a = j * 0.339 - 1.914;
        p.add(
          "leaf",
          j % 2 ? 0x079487 : 0x72dda5,
          Math.sin(a) * 2.217,
          2.68,
          Math.cos(a) * 2.217,
          0.472,
          1.169 + (j % 3) * 0.523,
          0.452,
          0.25,
          a,
          0.261 - j * 0.126,
        );
      }
      break;
    case "forest":
      for (const [k, { r, h, x, z }] of caps.entries()) {
        p.add("column", 0xffd898, x, h * 0.362, z, 0.37 * r, h * 1.33, 0.37 * r)
          .add("hill", 0xffefc1, x, h - 0.282 * r, z, r, 0.344 * r, r, Math.PI)
          .add("dome", k === 1 ? gold : red, x, h + r * 0.072, z, r, r * 0.746, r)
          .add("bloom", pale, x + 0.168 * r, h + 0.424 * r, z, 0.392 * r, 0.114 * r, 0.406 * r);
        for (let j = 0; j < 6; j++) {
          const a = (tau * j) / 6;
          const d = j % 2 ? 0.191 * r : 0.146 * r;
          p.add(
            "bloom",
            pale,
            x + 0.734 * r * Math.sin(a),
            h + r * 0.166,
            z + 0.734 * r * Math.cos(a),
            d,
            d * 0.84,
            d,
          );
        }
      }
      leaves(p, 0x0c874c, lime);
      break;
    case "fire":
      // Flared basalt overhangs the rim. These used to be two nearly
      // coincident cylinders. The inset is a target seen from above.
      for (const { x, z, h } of stacks) {
        const top = h * 1.053 + 0.388;
        const band = top - 0.623;
        p.add("roof", 0x71304a, x, band * 0.5 - 0.349, z, 1.989, band + 0.698, 1.981)
          .add("column", 0xff642c, x, band + 0.123, z, 1.038, 0.292, 1.034)
          .add("hill", dark, x, top - 0.208, z, 1.319, 0.402, 1.329, Math.PI)
          .add("bloom", 0xff6a23, x, top - 0.03, z, 0.937, 0.062, 0.91)
          .add("leaf", 0xffde63, x, top + 0.042, z, 0.442, 0.017, 0.479);
      }
      p.add("rock", 0x5b344d, 0, 0.052, 0, 2.31, 1.442, 2.142);
      break;
    case "ice":
      p.add("stone", 0x79c7fc, 0, -0.611, 0, 4.227, 1.289, 3.826).add(
        "stone",
        white,
        0,
        0.276,
        0,
        3.724,
        0.852,
        3.46,
      );
      for (let j = 0; j < 3; j++)
        p.add(
          "leaf",
          j % 2 ? 0x64b7f6 : 0xc7fffd,
          -1.721 + j * 1.613,
          0.785,
          0,
          1.061,
          j % 2 ? 4.61 : 2.762,
          1.263,
          0,
          0,
          0.371 - j * 0.311,
        );
      for (let k = 0; k < 7; k++) {
        const a = (tau * k) / 7;
        p.add(
          "leaf",
          k % 2 ? 0x4da4e5 : 0x9beeff,
          Math.sin(a) * 2.274,
          -0.68,
          Math.cos(a) * 2.468,
          0.38,
          1.228 + 0.535 * (k % 3),
          0.453,
          0.138,
          a,
        );
        p.add("leaf", 0x5eb6e8, Math.sin(a) * 2.297, 0.721, Math.cos(a) * 2.197, 0.256, 0.192, 0.225);
      }
      break;
    case "star":
      p.add("leaf", 0x65459e, 0, 0.821, 0, 2.262, 3.726, 2.244)
        .add("leaf", 0xc67eff, 0, 2.718, 0, 1.246, 2.847, 1.24)
        .add("ring", 0xe4cdff, 0, 4.71, 0, 1.49, 1.49, 0.72, 1.235, 0, 0.26)
        .add("leaf", 0xffc2f7, 0, 6.451, 0, 0.323, 0.692, 0.308)
        .add("leaf", 0xffede6, 0, 7.882, 0, 0.216, 0.337, 0.221)
        .add("orb", 0xffdf6e, 0, sunHeight, 0, 0.709)
        .add("ring", 0xffb234, 0, sunHeight, 0, 1.232, 1.232, 0.82, Math.PI / 2 + 0.279);
      for (let j = 0; j < 8; j++) {
        const y = (tau * j) / 8;
        p.add(
          "leaf",
          gold,
          0.901 * Math.sin(y),
          sunHeight + 0.901 * Math.cos(y),
          0,
          0.138,
          0.246,
          0.134,
          0,
          0,
          -y,
        );
      }
      p.add("orb", dark, 0.204, sunHeight + 0.033, 0.657, 0.068, 0.125, 0.066)
        .add("orb", dark, -0.204, sunHeight + 0.033, 0.657, 0.068, 0.125, 0.066)
        .add("orb", dark, 0, sunHeight - 0.109, 0.706, 0.079, 0.044, 0.043);
      for (let j = 0; j < 4; j++)
        p.add(
          "leaf",
          0xe9d2ff,
          Math.cos(1.546 * j) * 2.168,
          1.82,
          Math.sin(1.546 * j) * 2.206,
          0.379,
          0.689,
          0.376,
        );
      break;
    case "picnic":
      p.add("stone", 0x74b041, 0, 0.161, 0, 2.47, 1.302, 2.372);
      for (let j = 0; j < 5; j++) {
        const t = (tau * j) / 5,
          x = 1.471 * Math.sin(t),
          z = 1.572 * Math.cos(t);
        p.add("stone", j % 2 ? red : 0xff8428, x, 0.862, z, 0.62, 0.722, 0.627).add(
          "leaf",
          sage,
          x + 0.176,
          1.536,
          z,
          0.266,
          0.514,
          0.158,
          0,
          0,
          -0.897,
        );
        for (const d of [-1, 1]) {
          p.add(
            "leaf",
            pale,
            x + 0.496 * Math.sin(t + 0.486 * d),
            1.175,
            z + 0.496 * Math.cos(t + 0.486 * d),
            0.074,
            0.105,
            0.089,
          ).add(
            "leaf",
            d > 0 ? 0x3e984e : 0x68bc41,
            x + 0.231 * d,
            1.388,
            z,
            0.269,
            0.534,
            0.261,
            0,
            t,
            d * 1.331,
          );
        }
      }
      break;
    case "bells":
      p.add("rock", bark, 0, 0.051, 0, 2.132, 1.376, 2.084);
      for (let k = 0; k < 3; k++) {
        const h = 3.542 + Math.sin(1.848 * k) * 1.745,
          z = 0.53 * Math.sin(3.21 * k + 0.741);
        p.add("stick", 0x84842c, k - 0.972, h * 0.483, z, 0.122, h, 0.122)
          .add("roof", gold, k - 0.97, h, z, 0.831, 0.945, 0.846)
          .add("column", 0xffd650, k - 0.97, h - 0.433, z, 0.908, 0.216, 0.895)
          .add("bloom", 0xbd5a28, k - 0.941, h - 0.613, z, 0.323, 0.37, 0.321)
          .add("leaf", sage, k - 0.636, h * 0.448, z, 0.271, 0.722, 0.162, 0, 0, -1.029)
          .add("leaf", 0xbed24c, k - 0.577, h + 0.433, z, 0.223, 0.817, 0.227, 0, 0, -0.837);
      }
      break;
    case "whistle":
      p.add("rock", 0x388972, 0, 0.114, 0, 2.679, 1.773, 2.394).add(
        "stone",
        0xa6e052,
        0,
        1.373,
        0,
        2.312,
        0.698,
        2.176,
      );
      // Show the tailwind with a little bank of swept feathers.
      for (let j = -1; j <= 1; j++) {
        const a = 0.69 - j * 0.27,
          h = 2.94 - Math.abs(j) * 0.54;
        const ds = Math.sin(a),
          dy = Math.cos(a),
          x = j * 0.46,
          z = j * 0.926;
        p.add("leaf", 0x6adcc7, x + ds * h * 0.44, 1.644 + dy * h * 0.44, z, 0.107, h * 0.613, 0.082, 0, 0, -a);
        for (let i = 0; i < 3; i++)
          for (const s of [-1, 1]) {
            const stem = h * (0.269 + i * 0.256),
              q = s * (0.306 - i * 0.04);
            p.add(
              "leaf",
              i === 2 || j % 2 ? white : 0xf2ffab,
              x + ds * stem + dy * q,
              1.68 + dy * stem - ds * q,
              z,
              0.246,
              h * 0.28,
              0.128,
              0,
              0,
              -a - s * 0.546,
            );
          }
      }
      break;
    case "morning":
      p.add("rock", plum, 0, 0.11, 0, 2.732, 1.431, 2.221)
        .add("column", 0xf0ac81, 0, 2.118, 0, 0.489, 3.84, 0.49)
        .add("roof", pale, 0, 4.414, 0, 1.462, 1.164, 1.426, Math.PI)
        .add("leaf", 0xff5d9a, 0, 5.752, 0, 0.836, 2.616, 0.836);
      p.add("column", 0xe5866e, 0, 4.271, 0, 1.245, 0.157, 1.24)
        .add("column", gold, 0, 4.917, 0, 1.557, 0.193, 1.56)
        .add("leaf", 0xffdea1, 0, 5.921, 0, 0.276, 2.662, 0.269);
      for (let k = 0; k < 12; k++) {
        const a = (tau * k) / 12;
        p.add(
          "leaf",
          k % 3 ? plum : pale,
          1.193 * Math.sin(a),
          5.046,
          1.194 * Math.cos(a),
          k % 3 ? 0.077 : 0.166,
          0.089,
          0.239,
          0,
          a,
        );
      }
      for (let j = 0; j < 4; j++) p.add("bloom", 0xf6a8af, Math.cos(j * 1.571), 1.429, Math.sin(j * 1.571), 0.883);
      break;
  }
}
const plum = 0x804268;

// Keep a visible column from each rocky skerry down to the seabed. The
// floating ice and water lilies can be approached from underneath instead.
// Shared vertical scale runs from the bottom (0) to the highest ledge (1).
const bedrock: Partial<Record<Climate, [number, number]>> = {
  sea: [1.097, 0x95d3c1],
  highlands: [2.11, 0xaba6cb],
  copper: [2.53, 0xffab82],
  fire: [3.42, 0xc75861],
  star: [1.72, 0xb689f6],
  bells: [1.63, 0xffc568],
  whistle: [1.87, 0x57bdb7],
  morning: [1.93, 0xff99ce],
};
function crag(p: Paint) {
  p.add("roof", 0x6374a2, 0, 0.304, 0, 1.07, 0.638, 1.014)
    .add("column", 0x9daac2, 0, 0.255, 0, 0.897, 0.081, 0.88)
    .add("column", 0xcce0e4, 0, 0.327, 0, 0.842, 0.026, 0.819)
    .add("column", 0x96adaf, 0, 0.722, 0, 0.73, 0.556, 0.717)
    .add("roof", 0x7480a0, 0, 0.848, 0, 0.951, 0.298, 0.912, Math.PI)
    .add("column", 0xaabbb8, 0, 0.908, 0, 0.871, 0.052, 0.841);
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7;
    p.add(
      "stone",
      i % 2 ? 0x9dc5d6 : 0x879aba,
      Math.sin(a) * 0.711,
      0.098,
      Math.cos(a) * 0.721,
      0.34,
      0.19 + 0.09 * Math.sin(i),
      0.311,
      0,
      a,
    );
    p.add(
      "leaf",
      i % 2 ? 0xb5f6c8 : 0xfa9aa9,
      0.84 * Math.sin(a),
      0.554 + 0.108 * Math.sin(i),
      0.85 * Math.cos(a),
      0.11,
      0.085,
      0.126,
      0,
      a,
    );
  }
}
type Formation = Climate | "lily" | "reef" | "violet" | "grass" | "flowers" | "kelp" | "stack";
function shape(type: Formation) {
  const p = new Paint(true);
  if (type === "stack") crag(p);
  else if (type === "lily") waterLily(p);
  else if (type === "reef" || type === "violet") coral(p, type === "reef" ? 0x30be9c : 0x955cc3);
  else if (type === "grass" || type === "flowers") grass(p, type === "flowers");
  else if (type === "kelp") {
    leaves(p, sage, 0x2ba798);
    for (let j = 0; j < 5; j++)
      p.add(
        "leaf",
        j % 2 ? 0x18957b : 0x71cc81,
        j * 0.472 - 0.979,
        0.952,
        0,
        0.241,
        1.48 + 0.448 * (j % 3),
        0.197,
        0.327,
        0,
        0.29 - j * 0.16,
      );
  } else specimen(p, type);
  return p.bake("soft");
}
type Spot = { position: T.Vector3; size: number; angle: number; scale: number; tint: number };
const exclusion = {
  grass: 1.65,
  flowers: 1.65,
  lily: 4.12,
  ice: 4.21,
  fire: 4.366,
  copper: 3.73,
  highlands: 3.76,
  forest: 3.74,
  star: 2.8,
};
const footprint = (s: Formation) => (exclusion as Partial<Record<Formation, number>>)[s] ?? 2.81;
export function wildSpots() {
  const types = new Map<Formation, Spot[]>();
  const crossings = connections.map(([from, to]) => {
    const a = roadEnds[from],
      b = roadEnds[to];
    const plane = new T.Vector3().crossVectors(a, b).normalize();
    return { a, b, plane, cos: a.dot(b) };
  });
  const reserves = terrainSites.filter((s) => s.extent >= 6);
  const treasure = [...pickups, ...secrets]
    .filter((g) => areaOf(g.region) === "meadow")
    .map((g) => g.pos.clone().normalize());
  const p = new T.Vector3();
  const rng = randomStream(132115);
  function clear(r: number, small: boolean) {
    if (!small)
      for (const { plane, a, b, cos } of crossings) {
        if (Math.abs(p.dot(plane)) < (r + 2.2) / R && p.dot(a) > cos && p.dot(b) > cos) return false;
      }
    for (let i = 0; i < reserves.length; i++) {
      const o = reserves[i];
      if (p.distanceToSquared(o.dir) < ((r + o.extent) / R) ** 2) return false;
    }
    for (let i = 0; i < treasure.length; i++)
      if (treasure[i].distanceToSquared(p) < ((r + 1.33) / R) ** 2) return false;
    return true;
  }
  function put(type: Formation, h: number, k: number, tint = 0xffffff, small = false) {
    if (!clear(footprint(type) * k, small)) return;
    // Draw the same random numbers either way, so a rift moves nothing else.
    const bare = !small && onRift(p);
    const layer = types.get(type) ?? [];
    const angle = rng() * tau;
    const rise = (0.87 + 0.29 * rng()) * k;
    if (!bare) layer.push({
      position: p.clone().multiplyScalar(R + h),
      angle,
      size: k,
      scale: type === "star" ? T.MathUtils.clamp(rise, 1, 1.065) : rise,
      tint,
    });
    types.set(type, layer);
  }
  // A jittered golden spiral covers the distant oceans too. Every island
  // and puzzle ground has a separate hand-authored set of details.
  const count = 3550;
  for (let i = 0; i < count; i++) {
    p.setFromSphericalCoords(
      1,
      Math.acos(1 - (2 * (i + 0.16 + 0.68 * rng())) / count),
      2.3999632297 * i + (rng() - 0.5) * 0.056,
    );
    if (p.y > 0.973) continue;
    const id = climateAt(p),
      h = height(p),
      k = 0.54 + 1.063 * rng();
    if (h >= 0) {
      put(id, h - 0.325, k);
    } else {
      if (h < -0.8 && rng() > 0.36) {
        if (id === "forest" || id === "picnic" || id === "meadow") put("lily", 0, k);
        else if (id === "sea") put("sea", -0.61, k * 0.784);
        else put(id, -0.529, k * 0.884);
      }
      if (h < -2.9) put(i % 3 === 1 ? "reef" : i % 3 === 2 ? "violet" : "kelp", h - 0.222, 0.511 + 0.339 * k);
    }
  }
  for (let j = 0; j < 7900; j++) {
    p.setFromSphericalCoords(1, Math.acos(2 * rng() - 1), tau * rng());
    const h = height(p);
    if (h < 0.5 || p.y > 0.989) continue;
    const c = climateAt(p);
    const sprigs = c !== "fire" && c !== "ice" && c !== "star" && c !== "copper";
    put(sprigs && j % 4 === 1 ? "flowers" : "grass", h - 0.064, 0.546 + 0.764 * rng(), treeColour(c), true);
  }
  for (const [id, group] of types)
    types.set(id, group.filter((o) => !onCrossing(p.copy(o.position).normalize())));
  const stacks: Spot[] = [];
  for (const [id, group] of types) {
    const shape = bedrock[id as Climate];
    if (!shape) continue;
    for (const o of group) {
      if (o.position.length() > R - 0.49) continue;
      p.copy(o.position).normalize();
      const bottom = height(p) - 1.9;
      const column = o.position.length() - R - bottom;
      if (column < 0.52) continue;
      stacks.push({
        angle: o.angle,
        position: p.clone().multiplyScalar(R + bottom),
        size: o.size * shape[0],
        scale: column,
        tint: shape[1],
      });
    }
  }
  types.set("stack", stacks);
  return types;
}

export type Landscape = ReturnType<typeof wildSpots>;
export function habitats(scene: T.Scene, landscape: Landscape = wildSpots()) {
  const s = new T.Group();
  s.name = "Beyond the paths";
  const dummy = new T.Object3D(),
    up = new T.Vector3(),
    north = new T.Vector3(0, 1, 0),
    colour = new T.Color();
  const patches = Array.from(landscape, ([id, list]) => {
    const asset = shape(id);
    const batch = new T.InstancedMesh(asset.geometry, asset.material, list.length);
    batch.name = id + " landmarks";
    list.forEach(({ position, angle, size, scale, tint }, i) => {
      dummy.position.copy(position);
      dummy.quaternion.setFromUnitVectors(north, up.copy(position).normalize());
      dummy.rotateY(angle);
      dummy.scale.set(size, scale, size);
      dummy.updateMatrix();
      batch.setMatrixAt(i, dummy.matrix);
      batch.setColorAt(i, colour.setHex(tint).multiplyScalar(0.92 + 0.08 * Math.sin(i * 0.9)));
    });
    s.add(batch);
    const small = id === "grass" || id === "flowers";
    const update =
      id === "stack"
        ? silhouettes([batch], R - 20, 23, 94)
        : silhouettes([batch], R - 5, small ? 2 : 13, small ? 62 : 157);
    return { batch, update, small };
  });
  scene.add(s);
  // @frame-begin
  function frame(camera: T.Camera, active: boolean, submerged: boolean, full: boolean) {
    s.visible = active;
    if (!active) return;
    for (let j = 0; j < patches.length; j++) {
      const p = patches[j];
      if (p.small && !full) {
        p.batch.visible = false;
        continue;
      }
      p.update(camera, submerged);
      p.batch.visible = p.batch.count > 0;
    }
  }
  // @frame-end
  return frame;
}

// Twelve little silhouettes share eye and wing joints. The same drawings
// appear on the coast, at Drip's shoulder and in the Journal.
import * as T from "three";
import { Paint, clearView } from "./models";
import type { Climate } from "./climate";
import { wildlife } from "./wildlife";

// The travelling animal stays at the edge of the player silhouette. It
// needs an unbroken face even when its nose peeks past Drip's shoulder.
// Wild animals can fly between the camera and Drip, so keep their mask.
function animalFur(wild: boolean) {
  const fur = new T.MeshLambertMaterial({ vertexColors: true });
  if (wild) clearView(fur);
  const previous = fur.onBeforeCompile;
  fur.customProgramCacheKey = () => (wild ? "flower-fur" : "friend-fur");
  fur.onBeforeCompile = (shader, renderer) => {
    previous.call(fur, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight=mix(outgoingLight,diffuseColor.rgb,.24);\n#include <opaque_fragment>",
    );
  };
  return fur;
}
const travelling = animalFur(false),
  outdoor = animalFur(true);
const ink = new T.MeshBasicMaterial({ vertexColors: true });
export function localCoat(body: T.Group) {
  for (const i of [0, 2, 3]) (body.children[i] as T.Mesh).material = outdoor;
}
export function unmasked(mesh: T.Mesh) {
  mesh.material = ink;
  return mesh;
}

const dark = 0x302241,
  white = 0xfff8da,
  ice = 0xd1fcff,
  rose = 0xff8079,
  gold = 0xffbc26,
  leaf = 0x67bd33,
  jade = 0x168759;
const sides = [-1, 1];
const half = Math.PI / 2;
const keys: Record<Climate, number> = {
  meadow: 0xffc135,
  sea: 0x0bb7cc,
  highlands: 0x264355,
  copper: 0x79434b,
  forest: 0xd87636,
  fire: 0xff5a20,
  ice: 0x2183cc,
  star: 0x8056dc,
  picnic: 0xe73747,
  bells: 0xb7522d,
  whistle: 0x119d9a,
  morning: 0xf58d91,
};

function markings(p: Paint, k: Climate, a: number) {
  const colour = keys[k];
  switch (k) {
    case "meadow":
      // A black and yellow pollen pannier behind each cheek.
      p.add("orb", dark, 0, -0.017, -0.209, 0.421, 0.348, 0.348)
        .add("orb", gold, 0, -0.027, -0.356, 0.365, 0.291, 0.317)
        .add("bud", dark, 0, -0.017, -0.639, 0.087, 0.173, 0.078, -half);
      for (const s of sides)
        p.add("orb", 0xff9936, s * 0.277, -0.301, 0.027, 0.137, 0.116, 0.134)
          .rod(dark, [s * 0.12, 0.24, 0.052], [s * 0.23, 0.504, 0.026], 0.027)
          .add("bead", dark, s * 0.23, 0.514, 0.026, 0.069);
      break;
    case "sea":
      p.add("clay", ice, 0, -0.083, 0.024, 0.513, 0.172, 0.42)
        .add("plume", colour, 0, 0.008, -0.698, 0.095, 0.693, 0.081, -1.41)
        .add("diamond", a, 0, 0.17, -1.31, 0.092, 0.069, 0.182);
      for (const s of sides) {
        p.add("bud", ice, s * 0.36, -0.068, 0.3, 0.082, 0.193, 0.072, 1.289, 0, -s * 0.431);
        for (let i = 0; i < 3; i++)
          p.add("bead", white, s * (0.271 - 0.048 * i), 0.163 + i * 0.018, -0.094 - i * 0.084, 0.036);
      }
      break;
    case "highlands":
      p.add("clay", white, 0, -0.103, 0.158, 0.351, 0.289, 0.304)
        .add("bud", a, 0, 0.33, -0.104, 0.138, 0.291, 0.094, -1.06)
        .add("orb", 0xee4035, 0, -0.208, 0.402, 0.134, 0.077, 0.06);
      for (const s of sides)
        p.add("plume", colour, s * 0.118, -0.097, -0.677, 0.098, 0.481, 0.068, -1.766, -0.163 * s)
          .add("diamond", a, s * 0.195, -0.183, -1.023, 0.125, 0.113, 0.128)
          .add("bead", white, s * 0.206, -0.212, -1.119, 0.054);
      break;
    case "copper":
      for (const s of sides)
        p.add("bud", colour, s * 0.266, 0.356, 0.016, 0.235, 0.349, 0.113, 0, 0, -s * 0.493)
          .add("plume", a, s * 0.282, 0.382, 0.123, 0.128, 0.223, 0.025, 0.075, 0, -s * 0.493)
          .add("plume", white, s * 0.086, -0.161, 0.387, 0.032, 0.085, 0.035, 3.196);
      p.add("column", dark, 0, 0.303, 0.194, 0.105, 0.109, 0.105, 1.161)
        .add("column", gold, 0, 0.323, 0.236, 0.102, 0.054, 0.102, 1.161)
        .add("orb", white, 0, 0.337, 0.258, 0.078, 0.07, 0.064);
      break;
    case "forest":
      p.add("clay", white, 0, -0.105, 0.181, 0.386, 0.297, 0.296)
        .add("orb", colour, 0, 0.046, -0.549, 0.311, 0.435, 0.289, -0.14)
        .add("orb", 0xfaa33d, 0, 0.364, -0.518, 0.348, 0.291, 0.314)
        .add("orb", white, 0, 0.382, -0.414, 0.279, 0.192, 0.238)
        .add("orb", colour, 0, 0.342, -0.408, 0.206, 0.14, 0.197);
      for (const s of sides)
        p.add("orb", colour, s * 0.296, 0.24, 0.05, 0.172, 0.202, 0.105)
          .add("bead", rose, s * 0.306, 0.25, 0.132, 0.106, 0.13, 0.046)
          .add("plume", jade, s * 0.336, 0.296, -0.086, 0.097, 0.296, 0.069, 0, 0, -s * 0.64);
      p.add("orb", dark, 0, -0.052, 0.482, 0.064, 0.037, 0.023);
      break;
    case "fire":
      p.add("clay", 0xffc128, 0, -0.055, 0.143, 0.365, 0.331, 0.315);
      for (const s of sides)
        p.add("plume", colour, s * 0.112, 0.334, 0.032, 0.138, 0.254, 0.144, -0.45, 0, -s * 0.45);
      p.add("plume", 0xff8a18, 0, 0.426, 0.072, 0.182, 0.31, 0.16, -0.42)
        .add("plume", white, 0.01, 0.401, 0.216, 0.087, 0.182, 0.059, -0.375)
        .add("bud", gold, 0, -0.116, -0.49, 0.17, 0.284, 0.126, -1.04);
      break;
    case "ice":
      p.add("orb", white, 0, -0.13, 0.103, 0.35, 0.337, 0.34)
        .add("clay", 0xfa5060, 0, -0.235, 0.018, 0.416, 0.079, 0.47)
        .add("bud", 0xff4557, -0.289, -0.296, 0.314, 0.1, 0.236, 0.057, 0, 0, -0.49)
        .add("orb", 0x083f79, 0, 0.291, 0.057, 0.096, 0.277, 0.075, -0.66, 0, -0.264);
      for (const s of sides) p.add("orb", ice, s * 0.165, 0.051, 0.286, 0.196, 0.228, 0.136, 0, s * 0.151);
      break;
    case "star":
      p.add("orb", 0xd89bfb, 0, -0.16, 0, 0.491, 0.123, 0.465)
        .add("orb", 0x614eb4, 0, -0.16, 0, 0.442, 0.113, 0.415)
        .add("leaf", white, 0, 0.325, 0.225, 0.069, 0.166, 0.081, 0.3)
        .add("leaf", white, 0, 0.33, 0.228, 0.122, 0.063, 0.058, 0.3);
      for (let j = 0; j < 5; j++) {
        const angle = j * 2.513;
        p.add("orb", a, 0.194 * Math.sin(angle), 0.312, 0.127 * Math.cos(angle) - 0.027, 0.061, 0.059, 0.066);
      }
      break;
    case "picnic":
      p.add("clay", dark, 0, -0.111, 0.157, 0.406, 0.3, 0.316);
      for (let j = 0; j < 6; j++) {
        const angle = j * 1.047;
        p.add(
          "plume",
          j % 2 ? leaf : jade,
          0.156 * Math.sin(angle),
          0.34,
          0.156 * Math.cos(angle),
          0.107,
          0.262,
          0.056,
          1.64,
          angle,
        );
      }
      p.add("bud", leaf, 0.043, 0.425, 0, 0.064, 0.136, 0.046, 0, 0, -0.28);
      for (const s of sides) p.add("bead", white, s * 0.202, 0.229, 0.294, 0.046, 0.062, 0.046);
      break;
    case "bells":
      p.add("orb", 0xf1a934, 0, -0.083, 0.066, 0.379, 0.318, 0.356);
      for (const s of sides) {
        p.add("bud", colour, s * 0.255, 0.308, 0.06, 0.127, 0.223, 0.092, 0, 0, -s * 0.62)
          .add("orb", white, s * 0.181, 0.051, 0.281, 0.198, 0.207, 0.163)
          .add("orb", 0x855048, s * 0.182, 0.051, 0.392, 0.143, 0.143, 0.081);
      }
      p.add("dome", gold, 0, -0.286, 0.315, 0.13, 0.234, 0.139).add("bead", dark, 0, -0.405, 0.315, 0.066);
      break;
    case "whistle":
      for (let j = 0; j < 6; j++)
        p.add(
          "orb",
          j % 2 ? jade : a,
          0,
          0.009 * j,
          -0.362 - j * 0.143,
          0.143 - j * 0.009,
          0.147 - j * 0.011,
          0.161,
        );
      p.add("orb", gold, 0, 0.089, -1.176, 0.117);
      for (const s of sides)
        p.add("bead", a, s * 0.205, 0.006, 0.126, 0.258, 0.261, 0.186).add(
          "orb",
          ice,
          s * 0.199,
          0.006,
          0.194,
          0.213,
          0.203,
          0.164,
        );
      break;
    case "morning":
      p.add("orb", 0xffd876, 0, -0.133, 0, 0.338, 0.286, 0.322);
      for (const s of sides)
        p.rod(0x793859, [s * 0.078, 0.2, 0.065], [s * 0.184, 0.484, 0.126], 0.022)
          .add("bud", 0x7f3f6d, s * 0.217, 0.491, 0.121, 0.059, 0.119, 0.038, 0, 0, -s * 0.62)
          .add("bead", gold, s * 0.263, 0.563, 0.131, 0.048)
          .add("orb", white, s * 0.186, -0.228, 0.072, 0.178, 0.173, 0.172);
      break;
  }
}

function wing(k: Climate) {
  const p = new Paint(),
    c = keys[k],
    a = wildlife[k].colour;
  switch (k) {
    case "meadow":
    case "whistle":
      for (let j = 0; j < 2; j++)
        p.add(
          "plume",
          j ? 0x9debff : white,
          0.265,
          j ? -0.072 : 0.121,
          -0.093 - j * 0.159,
          0.136,
          0.439 - j * 0.092,
          0.065,
          -0.345,
          0.25 + j * 0.42,
          j ? -1.831 : -1.136,
        );
      break;
    case "sea":
      p.add("bud", c, 0.245, 0, -0.097, 0.315, 0.542, 0.108, -0.04, 0.221, -1.41).add(
        "plume",
        a,
        0.549,
        0.044,
        -0.106,
        0.095,
        0.271,
        0.074,
        -0.014,
        0.22,
        -1.22,
      );
      for (let j = 0; j < 3; j++)
        p.add("bead", white, 0.134 + 0.12 * j, 0.096 + 0.014 * j, -0.033, 0.035 - j * 0.005);
      break;
    case "forest":
      p.add("plume", leaf, 0.252, 0.052, -0.012, 0.235, 0.462, 0.076, -0.111, 0.068, -1.29).rod(
        jade,
        [0, 0, 0.013],
        [0.578, 0.148, -0.055],
        0.023,
      );
      break;
    case "copper":
      for (let j = 0; j < 3; j++)
        p.add(
          "bud",
          j % 2 ? 0xdf8957 : 0xc46944,
          0.153 + j * 0.182,
          0.065 + j * 0.077,
          -0.122,
          0.139,
          0.33,
          0.07,
          0.55,
          0,
          -1.1 + j * 0.11,
        );
      p.rod(dark, [0, 0, 0], [0.482, 0.346, 0.008], 0.037).rod(
        dark,
        [0.482, 0.346, 0.008],
        [0.723, 0.19, -0.056],
        0.033,
      );
      break;
    case "star":
      for (let j = 0; j < 3; j++)
        p.add(
          "bud",
          j === 1 ? 0x77cbee : 0xc782ff,
          0.108 * j - 0.134,
          -0.294,
          j * 0.124 - 0.114,
          0.057,
          0.24 + 0.103 * j,
          0.059,
          -0.41,
          0,
          0.148 * j,
        ).add("bead", 0xffe3fb, 0.121 * j - 0.124, -0.479 - 0.092 * j, 0.184 + j * 0.152, 0.057);
      break;
    case "morning":
      for (let j = 0; j < 2; j++)
        p.add(
          "plume",
          j ? 0xf27faa : 0xb25db5,
          0.344,
          0.196 - 0.47 * j,
          -0.111,
          0.253,
          0.495 - j * 0.122,
          0.069,
          0,
          0,
          -1.007 - j * 0.663,
        )
          .add("bead", j ? a : 0xffb642, 0.452, 0.217 - 0.491 * j, -0.04, 0.159, 0.159, 0.063)
          .add("orb", white, 0.467, 0.218 - 0.491 * j, 0.01, 0.082, 0.09, 0.023);
      break;
    case "picnic":
      p.add("plume", c, 0.182, 0.046, -0.064, 0.281, 0.292, 0.093, 0.27, -0.82, -1.11);
      for (const [x, y] of [
        [0.227, 0.029],
        [0.257, 0.185],
        [0.041, 0.137],
      ])
        p.add("bead", white, x, y, 0.041, 0.043, 0.044, 0.037);
      break;
    case "ice":
      p.add("plume", 0x136394, 0.103, -0.07, -0.05, 0.129, 0.28, 0.092, -0.31, 0, -2.14);
      break;
    default:
      for (let j = 0; j < 3; j++)
        p.add(
          "bud",
          j === 2 ? a : c,
          0.203 + 0.055 * j,
          0.098 - j * 0.124,
          -0.101 * j,
          0.126,
          0.394 - j * 0.059,
          0.087,
          -0.34,
          -0.114,
          -1.111 - j * 0.256,
        );
  }
  return p.bake("soft");
}

export function critter(key: Climate) {
  const c = keys[key];
  const lean = key === "whistle" || key === "morning",
    ray = key === "sea",
    jelly = key === "star";
  const w = ray ? 0.53 : lean ? 0.323 : 0.431,
    h = ray ? 0.205 : key === "ice" ? 0.452 : lean ? 0.326 : 0.364,
    d = lean ? 0.298 : 0.407;
  const p = new Paint();
  p.add("clay", c, 0, 0, 0, w, h, d);
  markings(p, key, wildlife[key].colour);
  const e = new Paint();
  const face =
    key === "bells"
      ? 0.481
      : key === "picnic"
        ? 0.441
        : key === "whistle"
          ? 0.409
          : key === "highlands" || key === "fire" || key === "forest"
            ? 0.42
            : key === "ice"
              ? 0.428
              : ray
                ? 0.387
                : d * 0.942;
  const spacing = key === "whistle" || key === "bells" ? 0.183 : w * 0.36;
  const y = ray ? 0.019 : key === "picnic" ? -0.018 : 0.058;
  for (const s of sides) {
    const x = spacing * s;
    e.add("orb", dark, x, 0, face, 0.059, ray ? 0.068 : 0.096, 0.034, 0, 0.29 * s).add(
      "bead",
      0xffffff,
      x - 0.008,
      0.029,
      face + 0.032,
      0.023,
    );
    p.add("bead", rose, x * 1.441, y - 0.082, face - 0.037, 0.064, 0.034, 0.036, 0, 0.443 * s);
    if (!ray && !jelly && key !== "whistle" && key !== "morning")
      p.add("orb", key === "forest" ? 0x623a37 : gold, s * 0.154, -h * 0.897, 0.063, 0.103, 0.095, 0.141);
  }
  if (["bells", "highlands", "ice", "fire"].includes(key))
    p.add("bud", gold, 0, -0.038, 0.461, 0.084, 0.124, 0.052, 1.765);
  else
    p.add(
      "arc",
      key === "picnic" ? white : dark,
      0,
      key === "forest" ? -0.088 : y - 0.081,
      key === "forest"
        ? 0.483
        : key === "whistle"
          ? 0.318
          : ray
            ? 0.465
            : key === "star"
              ? 0.436
              : Math.max(face + 0.026, d + 0.011),
      0.057,
      0.036,
      0.234,
      0,
      0,
      Math.PI,
    );
  const left = wing(key);
  left.position.set(
    jelly ? 0.149 : w * 0.719,
    jelly ? -0.122 : key === "meadow" ? 0.169 : 0,
    key === "meadow" ? -0.21 : 0,
  );
  const right = left.clone();
  right.scale.x = -1;
  right.position.x = -left.position.x;
  const body = new T.Group(),
    eyes = e.bake("glow");
  eyes.position.y = y;
  const coat = p.bake("soft");
  left.material = right.material = coat.material = travelling;
  body.add(coat, eyes, left, right);
  body.name = wildlife[key].name;
  return body;
}

// Wings rotate about the shoulder instead of shearing the body. The jelly's
// wrists are below the bell and sweep on the downbeat.
export function flap(body: T.Group, key: Climate, t: number, energy: number, rest: boolean) {
  const beat = wildlife[key].beat,
    angle = t * beat * 6.2832;
  const sweep = rest ? 0.11 : Math.sin(angle) * (0.42 + 0.21 * energy);
  const lift = key === "sea" ? 0.62 : key === "star" ? 0.37 : key === "ice" ? 0.66 : key === "morning" ? 0.41 : 1;
  const blink = t % 4.13;
  body.children[1].scale.y = !rest && blink < 0.126 ? 0.08 + 0.92 * Math.abs(blink / 0.063 - 1) : 1;
  body.children[2].rotation.z = sweep * lift;
  body.children[3].rotation.z = -sweep * lift;
  const nod = rest ? 0 : Math.cos(angle) * 0.062;
  body.rotation.x = nod + 0.09 * energy;
  body.rotation.z = rest ? 0 : Math.sin(t * 3.651) * 0.067;
}

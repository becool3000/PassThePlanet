import { Art, gold, coral, half, milk, sides, tau, sun } from "./fieldPaint";
import { Paint, randomStream } from "./models";
import { basin } from "./basin";
import { drift } from "./drift";
import { relay, envelope } from "./relay";
import { mirrorworks } from "./mirrorworks";
import { fountain } from "./excursions";

const indigo = 0x39539d,
  fir = 0x11567e,
  mint = 0x5fced3,
  blue = 0x528df2,
  ice = 0x94dcfc,
  white = 0xf8fdff;
const rink = `
  vec2 p=pt;
  p.x+=sin(.213*p.y)*.364;
  float fracture=1.-smoothstep(.012,.034,seam(p*.261));
  float glint=.5+.5*cos(pt.x*.7+pt.y*.89+t*.45);
  float streak=smoothstep(.951,.966,glint);
  float band=smoothstep(.748,.851,glint);
  float lift=fresnel*.69+.27*pow(abs(sin(pt.x*.13-pt.y*.24+t*.18)),4.);
  vec3 frost=mix(vec3(.033,.293,.717),vec3(.13,.711,.91),.5+.5*sin(.68*r+.31*t));
  col=mix(frost,vec3(.631,.971,1.),clamp(lift+fracture*.243+band*.112+streak*.237,0.,1.));
  col=mix(col,vec3(.71,.914,1.),rim*.77);
  col=mix(col,col*vec3(.4,.286,.528),night);
`;
function postOffice(a: Art, x: number, z: number, yaw: number) {
  a.post(x, z, 3.116, 6.097);
  const p = a.here(x, z, 0, yaw);
  p.add("carved", blue, 0, 2.351, 0, 7.745, 5.313, 5.684)
    .add("carved", indigo, 0, 0.523, 0, 8.017, 1.376, 6.124)
    .add("tile", white, 0, 4.808, 0, 8.381, 0.77, 6.12)
    .add("tile", indigo, 0, 5.213, 0, 8.72, 1.101, 6.463)
    .add("carved", white, 0, 5.807, 0, 8.973, 0.819, 6.634)
    .add("cap", blue, 0, 6.343, 0, 2.731, 2.352, 2.754)
    .add("cap", white, 0, 6.834, 0, 2.49, 2.261, 2.493)
    .add("orb", gold, 0, 8.12, 0, 0.464)
    .add("stick", indigo, 0, 9.535, 0, 0.138, 3.297, 0.138)
    .add("leaf", coral, 1.157, 10.35, 0, 1.861, 0.932, 0.19, 0, 0, -0.111)
    .add("orb", indigo, 0, 1.084, 2.791, 1.184, 1.999, 0.38)
    .add("band", mint, 0, 1.154, 3.056, 1.084, 1.853, 1.03)
    .add("barrel", gold, 0, 1.091, 3.232, 0.142, 1.944, 0.132)
    .add("tile", coral, 0, 4.11, 3.302, 3.499, 1.659, 0.633);
  envelope(p, 0, 4.141, 3.693, 0.964);
  for (const s of sides) {
    p.add("barrel", mint, 2.426 * s, 2.55, 2.967, 0.981, 1.843, 0.311)
      .add("stick", indigo, 2.419 * s, 2.55, 3.561, 0.081, 1.457, 0.086)
      .add("tile", white, 2.415 * s, 1.879, 3.165, 2.128, 0.285, 0.639)
      .add("tile", white, 2.415 * s, 3.359, 3.129, 2.108, 0.268, 0.645)
      .add("column", coral, 3.513 * s, 2.397, 2.787, 0.336, 4.792, 0.336);
    a.light.add("tile", sun, 2.415 * s, 2.636, 3.225, 1.571, 1.393, 0.347);
    for (let k = 0; k < 7; k++) p.add("column", white, 3.513 * s, 0.37 + 0.673 * k, 2.787, 0.357, 0.316, 0.357);
  }
  for (let j = -7; j <= 7; j++) {
    p.add("leaf", ice, j * 0.546, 5.112, 3.167, 0.159, 0.449 + 0.147 * (Math.abs(j) % 3), 0.151);
  }
}
function lighthouse(a: Art) {
  a.post(-23.05, 25.1, 1.36, 5.42, 1.93);
  const p = a.here(-23.05, 25.1, 5.57);
  // The lighthouse hangs by its foot. The lamp shines below the ice floe.
  p.add("roof", white, 0, -2.113, 0, 1.944, 3.114, 1.944)
    .add("roof", coral, 0, -1.674, 0, 1.816, 0.862, 1.816)
    .add("column", indigo, 0, -3.621, 0, 1.55, 0.312, 1.55)
    .add("cap", coral, 0, -5.129, 0, 1.52, 0.951, 1.52, Math.PI)
    .add("ring", gold, 0, -4.739, 0, 1.328, 1.328, 1.331, half);
  a.light.add("barrel", sun, 0, -4.211, 0, 1.206, 1.124, 1.206);
  for (let j = 0; j < 8; j++)
    p.add(
      "stick",
      indigo,
      Math.sin((tau * j) / 8) * 1.159,
      -4.193,
      Math.cos((tau * j) / 8) * 1.159,
      0.086,
      1.166,
      0.086,
    );
  p.add("stick", fir, 1.75, 1.111, 0.061, 0.074, 2.336, 0.073).add(
    "leaf",
    coral,
    2.521,
    1.848,
    0.061,
    1.031,
    0.516,
    0.082,
  );
}
function spring(a: Art) {
  const p = a.align(fountain);
  p.add("column", indigo, 0, 0.157, 0, 2.74, 0.216, 2.74)
    .add("ring", gold, 0, 0.232, 0, 2.582, 2.582, 1.632, half)
    .add("column", 0x3ce2f3, 0, 0.239, 0, 2.411, 0.073, 2.411);
  for (let j = 0; j < 12; j++) {
    const t = (j * tau) / 12;
    p.add("stick", indigo, Math.sin(t) * 2.502, 0.254, Math.cos(t) * 2.502, 0.22, 0.691, 0.222).add(
      "orb",
      j % 2 ? ice : white,
      Math.sin(t) * 2.502,
      0.639,
      Math.cos(t) * 2.502,
      0.289,
    );
  }
  const drops = drift(a, fountain, 0xa8fff9, "ember", 1.32, 4.347, 73, 0.1, 0.716);
  const frozen = new Paint();
  for (let j = 0; j < 6; j++) {
    const t = (j * tau) / 6;
    frozen.add(
      "leaf",
      j % 2 ? white : ice,
      Math.sin(t) * 1.956,
      1.283,
      Math.cos(t) * 1.956,
      0.486,
      2.034 + (j % 3) * 0.391,
      0.399,
      0.182,
      t,
    );
  }
  frozen.add("ring", 0xdcffff, 0, 3.645, 0, 2.412, 2.412, 0.681, half);
  const crystal = a.place(frozen.bake("satin"), fountain);
  a.animate(({ progress }) => {
    crystal.visible = progress.solved("snowglobe");
    drops.visible = !crystal.visible;
  });
}
function castle(a: Art) {
  // High ice spires rise out of the far shore, catching the gold in the
  // mirror chain. The central spire has a clock and two little bell towers.
  for (const [x, z, y, k] of [
    [-3, -40, 15, 1],
    [3, -39, 10, 0.789],
    [-9, -39, 11, 0.793],
    [-13, -37, 7, 0.74],
    [8, -37, 8, 0.68],
  ]) {
    const p = a.here(x, z, 0, -x * 0.031);
    const w = k * 3.672;
    a.post(x, z, w, y + 0.45);
    p.add("column", ice, 0, y * 0.444, 0, w, y * 1.181, w)
      .add("column", indigo, 0, y - 0.855, 0, w + 0.265, 0.79, w + 0.265)
      .add("column", white, 0, y - 0.033, 0, w + 0.545, 0.931, w + 0.545)
      .add("spire", 0x3184cc, 0, y + w, 0, w * 1.18, w * 2.211, w * 1.18)
      .add("spire", white, 0, y + w * 1.49, 0, w * 0.773, w * 1.559, w * 0.773)
      .add("leaf", gold, 0, y + 2.387 * w, 0, 0.474, 1.2, 0.472);
    for (let i = -1; i <= 1; i++) {
      const t = (i * tau) / 10;
      p.add("column", blue, Math.sin(t) * w, 0.443 * y, Math.cos(t) * w, 0.149, y * 0.976, 0.162);
    }
    for (const s of sides) {
      p.add("orb", indigo, s * 0.971 * k, y - 3.898, w * 0.941, 0.517 * k, 1.596, 0.392);
      a.light.add("orb", sun, s * 0.971 * k, y - 3.61, w * 1.006, 0.328 * k, 1.114, 0.274);
    }
    if (k === 1)
      p.add("orb", white, 0, 7.43, w, 2.331, 2.331, 0.396)
        .add("ring", gold, 0, 7.431, w + 0.23, 2.312, 2.312, 1.461)
        .rod(indigo, [0.688, 8.532, w + 0.417], [0, 7.43, w + 0.417], 0.142)
        .rod(indigo, [0, 7.43, w + 0.417], [-1.52, 7.921, w + 0.417], 0.127);
  }
}
function shore(a: Art) {
  const rand = randomStream(300);
  for (let i = 0; i < 85; i++) {
    const t = (tau * i) / 85;
    const r = 36.91 + rand() * 7.52;
    const x = Math.sin(t) * r,
      z = Math.cos(t) * r;
    if (
      (x < -18 && z > 8 && z < 30 && r < 40.62) ||
      a.onRoad(x, z, 2.61) ||
      (Math.abs(x) < 16 && z < 0) ||
      (x > 8 && x < 22 && z > 19)
    )
      continue;
    a.here(x, z, 0, t, rand() * 0.731 + 0.815);
    const p = a.distant;
    if (i % 6 < 2) {
      p.add("leaf", 0x80acf2, 0, 1.328, 0, 2.763, 6.41, 2.761, 0.069)
        .add("leaf", ice, 2.068, 1.884, 0, 1.683, 4.367, 1.728, 0, 0, -0.216)
        .add("leaf", white, -1.637, 0.92, 0, 1.619, 3.51, 1.479, 0, 0, 0.23);
    } else {
      p.add("column", fir, 0, 1.981, 0, 0.389, 4.961, 0.389);
      for (let k = 0; k < 3; k++) {
        const w = 2.293 - 0.437 * k;
        p.add("spire", k % 2 ? 0x298791 : fir, 0, 2.726 + 1.771 * k, 0, w, 3.912, w).add(
          "spire",
          white,
          0,
          3.217 + 1.766 * k,
          0,
          w * 0.956,
          3.694,
          w * 0.956,
        );
      }
    }
    p.add("stone", white, 0, -0.078, 0, 2.691, 1.061, 2.67);
  }
  for (let i = 0; i < 78; i++) {
    const t = tau * rand(),
      r = 27.8 + rand() * 6.364;
    const x = Math.sin(t) * r,
      z = Math.cos(t) * r;
    if (Math.abs(x) < 4 && z > 0) continue;
    a.here(x, z, 0, t, 0.417 + rand() * 0.774);
    const p = a.distant;
    p.add("stone", white, 0, 0, 0, 0.658, 0.212, 0.624);
    if (i % 4 === 0) {
      p.add("leaf", mint, 0.298, 0.387, 0, 0.14, 0.439, 0.161, 0, 0, -0.457).add(
        "leaf",
        blue,
        0,
        0.436,
        0,
        0.211,
        0.636,
        0.196,
      );
    }
  }
}
export function mirrorfrost(a: Art) {
  basin(a, 27.31, rink);
  relay(a);
  mirrorworks(a);
  lighthouse(a);
  spring(a);
  postOffice(a, 13.56, 32.672, -1.79);
  castle(a);
  shore(a);
  drift(a, a.pos(0, 0), white, "snow", 46, 25, 518, 0.097, 0.114);
}

import * as T from "three";
import type { Climate } from "./climate";

// Sky top, horizon, evening, reflected ground light, sunlight and mist.
// The sky follows the same spherical regions as the terrain, with a broad
// blend at the borders so crossing a strait never cuts to a new sky.
const light: Record<Climate, number[]> = {
  meadow: [0x2a84de, 0xffeccf, 0x263560, 0xffe0b5, 0xfff0c8, 0.0062],
  sea: [0x298ee8, 0xcff7f2, 0x21507a, 0xbfe9e4, 0xfff4d0, 0.0056],
  highlands: [0x4c7fe8, 0xffeedc, 0x4c4d89, 0xedd5cf, 0xffeed9, 0.0050],
  copper: [0x347cc1, 0xffdea0, 0x583653, 0xffc391, 0xffe2b4, 0.0068],
  forest: [0x369bb2, 0xd8f5c4, 0x1e4852, 0xc5e49d, 0xffefa8, 0.0080],
  fire: [0x793c7b, 0xff9653, 0x812644, 0xff9766, 0xffbd7a, 0.0092],
  ice: [0x347bdf, 0xc7faff, 0x275086, 0xc0eeff, 0xe5f3ff, 0.0074],
  star: [0x251962, 0xb468bd, 0x553180, 0xc0a2e9, 0xffddff, 0.0072],
  picnic: [0x3ca8ea, 0xffefc6, 0x453465, 0xe8e59d, 0xffe8c6, 0.0060],
  bells: [0x4373cc, 0xffcb80, 0x74395c, 0xffbc68, 0xffdaaa, 0.0066],
  whistle: [0x3496c4, 0xd6fff2, 0x225578, 0xbae8be, 0xe6f6ff, 0.0056],
  morning: [0x8b5bc0, 0xffba94, 0x673e84, 0xffbcc8, 0xffddc4, 0.0078],
};
// Colour below the surface also follows the crossings. Amber silt around
// the copper terraces, snowy meltwater and violet starlight stay legible
// without colouring Drip or obscuring the actual gem materials.
const water: Record<Climate, [number, number]> = {
  meadow: [0x32b5be, 0x0d6484],
  sea: [0x23b3c8, 0x065987],
  highlands: [0x51cada, 0x315891],
  copper: [0x469e9b, 0x334f65],
  forest: [0x32b194, 0x125b67],
  fire: [0xb86878, 0x502459],
  ice: [0x77d5f7, 0x275f9b],
  star: [0x6d83ce, 0x392375],
  picnic: [0x42c4ac, 0x116e8f],
  bells: [0x62b599, 0x0f676b],
  whistle: [0x51c6cc, 0x166a8a],
  morning: [0xa590de, 0x544489],
};
type Node = { dir: T.Vector3; key: Climate };
export function skylight(sites: Node[]) {
  const hues = sites.map(({ dir, key }) => {
    const [sky, haze, dark, ground, sun, density] = light[key];
    return {
      dir,
      key,
      reef: new T.Color(water[key][0]),
      deep: new T.Color(water[key][1]),
      sky: new T.Color(sky),
      haze: new T.Color(haze),
      dark: new T.Color(dark),
      ground: new T.Color(ground),
      sun: new T.Color(sun),
      density,
    };
  });
  const gaps = sites.map(({ dir }) => sites.map((s) => Math.max(0.001, dir.distanceTo(s.dir) * 0.091)));
  const reef = new T.Color(),
    deep = new T.Color();
  const sky = new T.Color(),
    haze = new T.Color(),
    night = new T.Color(),
    ground = new T.Color(),
    sunlight = new T.Color();
  const glow = new T.Color(0xffc2a5),
    twilight = new T.Color(0x101e4c),
    starlit = new T.Color(0x100d32);
  const scores = new Float32Array(sites.length);
  const scratch = new T.Color();
  const skyFx = { value: new T.Vector3() };
  // @frame-begin
  function colour(up: T.Vector3, day: number, zenith: T.Color, horizon: T.Color) {
    let best = 0;
    for (let i = 0; i < hues.length; i++) {
      scores[i] = hues[i].dir.dot(up);
      if (scores[i] > scores[best]) best = i;
    }
    reef.setRGB(0, 0, 0);
    deep.setRGB(0, 0, 0);
    sky.setRGB(0, 0, 0);
    haze.setRGB(0, 0, 0);
    night.setRGB(0, 0, 0);
    ground.setRGB(0, 0, 0);
    sunlight.setRGB(0, 0, 0);
    let sum = 0,
      density = 0,
      galaxy = 0,
      aurora = 0;
    for (let i = 0; i < scores.length; i++) {
      const gap = scores[best] - scores[i];
      if (gap >= gaps[best][i]) continue;
      const w = 1 - T.MathUtils.smoothstep(gap, 0, gaps[best][i]);
      const c = hues[i];
      sum += w;
      reef.add(scratch.copy(c.reef).multiplyScalar(w));
      deep.add(scratch.copy(c.deep).multiplyScalar(w));
      sky.add(scratch.copy(c.sky).multiplyScalar(w));
      haze.add(scratch.copy(c.haze).multiplyScalar(w));
      night.add(scratch.copy(c.dark).multiplyScalar(w));
      ground.add(scratch.copy(c.ground).multiplyScalar(w));
      sunlight.add(scratch.copy(c.sun).multiplyScalar(w));
      density += c.density * w;
      if (c.key === "star") galaxy = w;
      if (c.key === "ice") aurora = w;
    }
    const scale = 1 / sum;
    galaxy *= scale;
    aurora *= scale;
    reef.multiplyScalar(scale);
    deep.multiplyScalar(scale);
    sky.multiplyScalar(scale);
    haze.multiplyScalar(scale);
    night.multiplyScalar(scale);
    ground.multiplyScalar(scale);
    sunlight.multiplyScalar(scale);
    skyFx.value.x = galaxy;
    skyFx.value.y = aurora;
    zenith.copy(twilight).lerp(starlit, galaxy).lerp(sky, day);
    horizon
      .copy(night)
      .lerp(glow, (1 - galaxy * 0.71) * Math.min(1, day * 2.2))
      .lerp(haze, Math.max(0, day * 2 - 1));
    return density * scale;
  }
  // @frame-end
  return { colour, skyFx, sunlight, ground, reef, deep };
}

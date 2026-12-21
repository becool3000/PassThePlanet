import * as T from "three";
import type { Climate } from "./climate";

// Sky top, horizon, evening, reflected ground light, sunlight and mist.
// The sky follows the same spherical regions as the terrain, with a broad
// blend at the borders so crossing a strait never cuts to a new sky.
const light: Record<Climate, number[]> = {
  meadow: [0x298eff, 0xb0edff, 0x283560, 0xffdbbd, 0xffebc6, 0.0077],
  sea: [0x2f9af0, 0xadf8fa, 0x23537c, 0xb5e5e4, 0xfff6d4, 0.0065],
  highlands: [0x5d84e9, 0xe3fbff, 0x545189, 0xe8cfcd, 0xffeddb, 0.0057],
  copper: [0x347cc1, 0xffdea0, 0x583653, 0xffc391, 0xffe2b4, 0.0074],
  forest: [0x41a6b9, 0xb6f8bb, 0x1e4852, 0xbfdf9b, 0xffeda9, 0.0091],
  fire: [0x793c7b, 0xff9653, 0x812644, 0xff9766, 0xffbd7a, 0.0098],
  ice: [0x347bdf, 0xc7faff, 0x275086, 0xc0eeff, 0xe5f3ff, 0.0081],
  star: [0x251962, 0xb468bd, 0x553180, 0xc0a2e9, 0xffddff, 0.0076],
  picnic: [0x46b4ed, 0xffedbc, 0x453465, 0xe5e298, 0xffe6c5, 0.0068],
  bells: [0x4373cc, 0xffc573, 0x74395c, 0xffbc68, 0xffdaaa, 0.0072],
  whistle: [0x3a9ac7, 0xc2fff0, 0x225578, 0xb6e6bd, 0xe0f4ff, 0.0061],
  morning: [0x935dbe, 0xffaf84, 0x673e84, 0xffb7c4, 0xffd8be, 0.0085],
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

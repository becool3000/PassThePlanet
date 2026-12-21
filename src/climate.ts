// One colour key for the planet and the travelling journal. The outer
// islands have their own coastal palettes even where they share a chapter.
import * as T from "three";
export const uplands = ["forest", "fire", "ice", "star"] as const;
export type Upland = (typeof uplands)[number];
export type Surface = "meadow" | "sea" | "highlands" | "copper" | "wild" | Upland;
export type Climate = Exclude<Surface, "wild"> | "picnic" | "bells" | "whistle" | "morning";
export const provinces: Record<Climate, Surface> = {
  meadow: "meadow",
  sea: "sea",
  highlands: "highlands",
  copper: "copper",
  forest: "forest",
  fire: "fire",
  ice: "ice",
  star: "star",
  picnic: "wild",
  bells: "wild",
  whistle: "wild",
  morning: "wild",
};
export const titlesByClimate = {
  meadow: "Sunrise Headland",
  sea: "Aletian Waters",
  highlands: "Kite Highlands",
  copper: "Copper Bluffs",
  forest: "Bramblebell Wood",
  fire: "Cinder Caldera",
  ice: "Mirrorfrost Sound",
  star: "Starfall Basin",
  picnic: "The Long Picnic",
  bells: "Three Bells",
  whistle: "Whistler’s Rest",
  morning: "The Other Morning",
} as const;
// Open water, lagoon, shore, lowlands, foothills, summits, foliage.
const hues: Record<Climate, number[]> = {
  meadow: [0x176288, 0x2e9894, 0xffdb9e, 0xb9dc68, 0x59b979, 0x268a6b, 0x75ce54],
  sea: [0x184a80, 0x17b9b7, 0xffdfb2, 0x8fe3a5, 0x43bd8f, 0x3a837d, 0x38b694],
  highlands: [0x2f6bb0, 0x62c5cc, 0xf8ebbe, 0xe4ee9a, 0x9ec47c, 0xb4a0c0, 0xf4ac77],
  copper: [0x264969, 0x459ea6, 0xffdca7, 0xf2a968, 0xc36843, 0x774756, 0xe5964d],
  forest: [0x133c61, 0x1c9486, 0xacee98, 0x70bf5e, 0x298055, 0x184064, 0x6ed64e],
  fire: [0x481d50, 0xad5263, 0xf09a4b, 0x915060, 0x5a354c, 0x35243d, 0xf26238],
  ice: [0x173f83, 0x64c9f0, 0xc7faff, 0xf2fcff, 0xaacfee, 0x7b8ed1, 0xc5eafa],
  star: [0x211853, 0x4e63b2, 0xb7aae8, 0x765fb3, 0x51408a, 0x2f275a, 0x8776de],
  picnic: [0x1b5b79, 0x30b5a5, 0xffda90, 0xb9dd5d, 0x85ba59, 0x397755, 0xed8186],
  bells: [0x225e78, 0x48c1ae, 0xffd784, 0xd4cc61, 0xa2b244, 0xb07448, 0xffc45c],
  whistle: [0x255688, 0x4da5b8, 0xffebd4, 0x9adfae, 0x55b599, 0x7275a5, 0x6cbebe],
  morning: [0x293665, 0x649fd6, 0xffdec6, 0xf0bca3, 0xbd7198, 0x895785, 0xe88fb3],
};
const paints = Object.fromEntries(
  Object.entries(hues).map(([k, v]) => [k, v.map((hex) => new T.Color(hex))]),
) as Record<Climate, T.Color[]>;
const limits = [-19, -3.9, 0.05, 1.9, 6, 14];
export function tintTerrain(out: T.Color, id: Climate, h: number) {
  const a = paints[id];
  let j = 0;
  while (j < 4 && h > limits[j + 1]) j++;
  return out.copy(a[j]).lerp(a[j + 1], T.MathUtils.smoothstep(h, limits[j], limits[j + 1]));
}
export const treeColour = (id: Climate) => hues[id][6];
export function atlasColour(id: Climate, h: number) {
  const col = hues[id];
  return col[h < -6 ? 0 : h < 0 ? 1 : h < 0.94 ? 2 : h < 4 ? 3 : h < 11 ? 4 : 5];
}

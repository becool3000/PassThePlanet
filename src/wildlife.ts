// Favourite resting places of the small local animals. The coordinates are
// in the same bearing chart as the districts, across the *gaps* between roads.
// The gem at the centre is an ordinary, portable part of the existing save.
import type { Pickup } from "./atlas";
import { provinces, type Climate } from "./climate";
import { bearing, height, outside, terrainSites } from "./world";

type FieldNotes = {
  name: string;
  note: string;
  sites: [number, number][];
  colour: number;
  beat: number;
};
export const wildlife: Record<Climate, FieldNotes> = {
  meadow: {
    name: "Bumblebean",
    note: "Carries pollen in two very full pockets. Sneezes at daisies.",
    sites: [
      [209.7, 128.2],
      [182.2, 112.4],
      [272.1, 135.3],
    ],
    colour: 0xffc725,
    beat: 5.3,
  },
  sea: {
    name: "Ribbon ray",
    note: "Sews a thread of blue light through the waves at dusk.",
    sites: [
      [344.6, 267.6],
      [357.9, 151.2],
      [337.7, 243.5],
    ],
    colour: 0x36f9ed,
    beat: 1.36,
  },
  highlands: {
    name: "Kite swift",
    note: "Every autumn the little swifts build nests from lost kite string.",
    sites: [
      [28.6, 382.5],
      [57.3, 280],
      [44.3, 228.5],
    ],
    colour: 0xf54e51,
    beat: 3.28,
  },
  copper: {
    name: "Penny bat",
    note: "Likes the ring of copper. Sleeps upside down in the empty boilers.",
    sites: [
      [127.2, 173.8],
      [170.4, 252.4],
      [171.5, 147.5],
    ],
    colour: 0xe68149,
    beat: 3.95,
  },
  forest: {
    name: "Acorn glider",
    note: "Keeps an emergency leaf behind each ear for steep descents.",
    sites: [
      [291.2, 452.5],
      [345.1, 350.2],
      [321.5, 232.5],
    ],
    colour: 0xbbec39,
    beat: 2.9,
  },
  fire: {
    name: "Coal chick",
    note: "The first little flame to hatch from a warm stone each spring.",
    sites: [
      [117.8, 464.5],
      [46.3, 396.3],
      [55.1, 467.6],
    ],
    colour: 0xff5825,
    beat: 4.28,
  },
  ice: {
    name: "Skipper",
    note: "Has never learned to brake. Chooses the fluffiest snowbank instead.",
    sites: [
      [200.9, 696],
      [178.2, 626.3],
      [282.7, 756],
    ],
    colour: 0x6bd6ff,
    beat: 3.73,
  },
  star: {
    name: "Comet jelly",
    note: "A very small night sky that gets lonely on cloudy evenings.",
    sites: [
      [291.8, 672.7],
      [271.7, 636.4],
      [310.2, 651.2],
    ],
    colour: 0xc584ff,
    beat: 1.15,
  },
  picnic: {
    name: "Berry beetle",
    note: "Disguises itself as dessert until somebody brings a spoon.",
    sites: [
      [63, 549.8],
      [43.6, 594.9],
      [130.1, 655.4],
    ],
    colour: 0xff4871,
    beat: 4.27,
  },
  bells: {
    name: "Belfry owl",
    note: "Folds its wings a moment before the bells. It knows every tune.",
    sites: [
      [177.3, 538.3],
      [169.9, 417.8],
      [134.4, 476.6],
    ],
    colour: 0xf7ad3c,
    beat: 2.86,
  },
  whistle: {
    name: "Whistlewing",
    note: "Each wing hums a different pitch. A flock sounds like a tiny band.",
    sites: [
      [215, 454.2],
      [227.7, 518.1],
      [266.8, 499.9],
    ],
    colour: 0x4cdb9b,
    beat: 5.69,
  },
  morning: {
    name: "Sunrise moth",
    note: "Keeps one eye on dawn, the other on the moon.",
    sites: [
      [22.1, 570.1],
      [340.1, 427.9],
      [14.1, 390],
    ],
    colour: 0xff97c0,
    beat: 1.88,
  },
};
export const species = Object.keys(wildlife) as Climate[];
export function roostId(key: Climate, index: number) {
  return "nest-" + key + "-" + index;
}
export function sightings(found: ReadonlySet<string>, key: Climate) {
  let n = 0;
  for (let i = 0; i < wildlife[key].sites.length; i++) if (found.has(roostId(key, i))) n++;
  return n;
}
export function animalGems(items: Pickup[]) {
  for (const key of species) {
    wildlife[key].sites.forEach(([a, d], i) => {
      const dir = bearing(a, d),
        wet = height(dir) < 0;
      const gem: Pickup = {
        id: roostId(key, i),
        region: provinces[key],
        pos: outside(dir, wet ? 0.68 : 0.97),
        tier: [3, 2, 1][i],
        animal: key,
      };
      items.push(gem);
      terrainSites.push({ dir, extent: 4.6 });
    });
  }
}

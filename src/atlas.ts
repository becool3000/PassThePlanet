// Authored exploration routes. Coordinates are metres in the starting chart,
// the existing village decks, or explicit surface directions for distant islands.
import * as T from "three";
import { CONFIG } from "./config";
import { MOLE } from "./moleconfig";
import {
  R,
  deckPoint,
  landmarkPoint,
  direction,
  height,
  islandSites,
  steppingStones,
  lightBridge,
  bridgeValue,
  type Landing,
  districts,
  districtPoint,
  districtKeys,
} from "./world";
import type { Area, Power } from "./motion";
import type { Form } from "./drip";
import { titlesByClimate, type Climate } from "./climate";
import { roadStones } from "./roads";
import { sideTrails, wonders } from "./wonders";
import { animalGems } from "./wildlife";
import { fieldGems, fieldSecrets } from "./excursions";

export const regions = ["meadow", "sea", "sky", "cave", ...districtKeys, "wild"] as const;
export type Region = (typeof regions)[number];
export const titles: Record<Region | Climate, string> = {
  ...titlesByClimate,
  sky: "Wingdian Heights",
  cave: "Lamp Square",
  wild: "Far Shores",
};
export const clues: Record<Region, string> = {
  meadow: "Look past the three paths at the crest. Try a leap from the stone arch.",
  sea: "Follow the turquoise stones down the left side of the beach.",
  sky: "Follow rubies and red kites to Kite Peak. A Wingdian waits in the blue circle.",
  cave: "Follow emeralds and mine lamps past Lantern Strand to the copper mine.",
  highlands: "Above the painted foothills, red kites count the gusts. The blue circle leads to the sky city.",
  copper: "Follow the steam on the copper terraces. The miners’ lift leads down to Lamp Square.",
  forest: "Look for the hollow tree west of the first beach. Follow pink caps up to the treetop houses.",
  fire: "East beyond the copper ridge, follow the black spires. The lava rises and falls like a breath.",
  ice: "Skate the far pole. Follow the reflections of the blue arches on the ice.",
  star: "Search beyond the last sunrise for a bowl of indigo hills. Little suns wait above the old observatory.",
  wild: "Cross the open sea. Gold beacons mark islands on the far side of the planet.",
};
export type Element = Exclude<Form, "base">;
export const schools: Element[] = ["water", "air", "rock", "forest", "fire", "ice", "star"];
export const teachers = {
  water: {
    name: "Queen Nymara",
    region: "sea",
    title: "Keeper of the tide",
    intro:
      "Before there were rivers, Light met Darkness. One stray spark of Jamference slipped away. And here you are, standing upon my shore.",
    gift: "Breathe as the Aletians do. Swim beneath the silver arches and find the five pearls our city lost.",
    hint: "Follow the shells down to the palace. The last pearl lies below the blue, where the sleeping giant dreams.",
  },
  air: {
    name: "Zephyr Quill",
    region: "sky",
    title: "Cloud shepherd",
    intro:
      "My first lesson was from a feather. It took all afternoon to hit the ground. A beautiful waste of time.",
    gift: "Take a breath and let the wind carry you. Try the wisps rising from the edge of the deck.",
    hint: "The old racing flags are still up on the western rim. Jump and Wind Dash through all three without landing.",
  },
  rock: {
    name: "Mica",
    region: "cave",
    title: "Stone listener",
    intro:
      "Down here we learn the names of rocks by the notes they sing. That one goes BONK. Quite a lovely name.",
    gift: "Borrow the weight of the mountain. Strike cracked ground from above to hear what is buried underneath.",
    hint: "Send a Tremor into the drum on the south ledge. Jump, then pound with the beat. Listen for three notes.",
  },
  forest: {
    name: "Mossbell",
    region: "forest",
    title: "Orchard owl",
    intro:
      "I built my house on the ground. That was three hundred rings ago. I should have known better than to put the kettle in a sapling.",
    gift: "Hold Action by a gold bud. Your vine will reel you up and toss you into the leaves. Let go to catch another.",
    hint: "Our great tree has three sleeping flowers. Touch their hearts, from the roots to the rooftops. The pink caps will lend you a bounce.",
  },
  fire: {
    name: "Saffra",
    region: "fire",
    title: "Keeper of the kiln",
    intro: "The mountain and I share a heartbeat. Put a cheek on the ground. Hear it? Oh, mind the hot bits.",
    gift: "As Fire you can walk on lava. Dash through a coal basket with Action and send a spark up its chimney.",
    hint: "Light the three braziers on the inner ring. When the tide of fire drops, the white vents will carry you up to the rim.",
  },
  ice: {
    name: "Skell",
    region: "ice",
    title: "Polar postmaster",
    intro:
      "A letter for a young wanderer! No address, just a picture of a straw hat in the wind. I’ve asked every snowdrift from here to the morning.",
    gift: "Hold Action to skate. Lean into a turn early, and let go to brake. The sea will hold you up as long as you slide.",
    hint: "Carve a single line through the blue arches, in order. Start by the striped pole. A burst of frost can stop a gloop in its tracks.",
  },
  star: {
    name: "Orra",
    region: "star",
    title: "Lamplighter of the stars",
    intro:
      "When Light and Darkness danced at Jamference, they dropped a stitch. Look inside yourself. See the whole sky peeping through?",
    gift: "Hold Action near a little sun to swing around it. Let go to fly off along the curve, then catch the next one.",
    hint: "Swing round all three suns at the observatory. High over the hill where you woke, there’s a thread I never did tie off.",
  },
} as const;

// The twelve peoples of Jamference. A people is known once Caelumbra has learned
// from one of them. The last three are only rumours, left for later turns.
export const peoples: { name: string; tutor?: Element; line: string }[] = [
  { name: "Guardians", line: "Giants of the stone core. Nobody has ever seen one move." },
  { name: "Humans", line: "They stood up on the open shore, where Light and Darkness touched alike." },
  { name: "Aletians", tutor: "water", line: "People of the sea. Their city sank, and their Queen did not." },
  { name: "Molepeople", tutor: "rock", line: "They woke in the deep earth, and sing to it so that it sings back." },
  { name: "Kilnborn", tutor: "fire", line: "They rose where fire first touched stone. Nothing is broken, they say, only waiting to be made again." },
  { name: "Rimefolk", tutor: "ice", line: "They learned to listen in the long polar night. They carry messages and keep promises." },
  { name: "Lampwings", tutor: "star", line: "They unfolded from the first fallen star. They tend small lights in great darkness." },
  { name: "Rootwardens", tutor: "forest", line: "Owl-folk of the first forest. Each plants a tree at birth, and the wood remembers for them." },
  { name: "Wingdian", tutor: "air", line: "They live in the high air, where Light struck first, and race the winds they were born on." },
];
export const rumours: [name: string, line: string][] = [
  ["The people of the bells", "Made of sound, it is said. No one has ever seen one."],
  ["The people of the far shore", "They follow the tide. Wherever you arrive, they have only just left."],
  ["The Twelfth", "Every people counts twelve. Not one of them can name the last."],
];

export type Unlock = Power | "tidegate" | "windway" | "tunnel";
export interface Lesson {
  id: Unlock;
  name: string;
  price: number;
  text: string;
  control: string;
}
export const lessons: Record<Element, Lesson[]> = {
  water: [
    {
      id: "dive",
      name: "Ocean’s Blessing",
      price: 0,
      text: "Breathe freely under the waves. Follow the bubble trails.",
      control: "Sink / Rise",
    },
    {
      id: "jet",
      name: "Tidal Dash",
      price: 12,
      text: "Surge through brittle coral and scatter gloops.",
      control: "Action",
    },
    {
      id: "spout",
      name: "Water Spout",
      price: 18,
      text: "Launch out of the water at the surface.",
      control: "Hold Jump",
    },
    {
      id: "echo",
      name: "Echo Pulse",
      price: 10,
      text: "Reveal the shape of hidden things beneath the water.",
      control: "Pulse",
    },
    { id: "skim", name: "Water Walking", price: 14, text: "Race across the waves in Water form.", control: "Run" },
    {
      id: "tidegate",
      name: "Twin tide gates",
      price: 20,
      text: "Open a two-way current from the beach to the palace.",
      control: "Use gate",
    },
  ],
  air: [
    {
      id: "glide",
      name: "Glide",
      price: 0,
      text: "Fall slowly as Air. Hold Jump to drift even further.",
      control: "Hold Jump",
    },
    { id: "gust", name: "Gust Jump", price: 14, text: "Catch a second jump in the air.", control: "Jump again" },
    { id: "wind", name: "Wind Dash", price: 16, text: "Shoot through the air once per leap.", control: "Action" },
    {
      id: "lift",
      name: "Updraft",
      price: 10,
      text: "Float higher in the spiralling columns of wind.",
      control: "Ride wind",
    },
    {
      id: "windway",
      name: "The sky ferry",
      price: 20,
      text: "Open the ferry from the hilltop to a far island.",
      control: "Use gate",
    },
  ],
  rock: [
    {
      id: "pound",
      name: "Ground Pound",
      price: 0,
      text: "Strike cracked seals. Gloops scatter on impact.",
      control: "Drop",
    },
    {
      id: "dig",
      name: "Burrow",
      price: 12,
      text: "Tunnel under soft earth to uncover caches.",
      control: "Action",
    },
    {
      id: "sense",
      name: "Tremor",
      price: 10,
      text: "Send a pulse through rock to uncover buried things.",
      control: "Pulse",
    },
    {
      id: "push",
      name: "Stone Strength",
      price: 16,
      text: "Move boulders with the weight of a mountain.",
      control: "Interact",
    },
    {
      id: "tunnel",
      name: "The salt passage",
      price: 20,
      text: "Unseal the passage between Lamp Square and the reef.",
      control: "Use gate",
    },
  ],
  forest: [
    {
      id: "vine",
      name: "Vine Sling",
      price: 0,
      text: "Reel up to a gold bud and spring past it. Release before catching the next.",
      control: "Hold Action",
    },
    {
      id: "bloom",
      name: "Spring Bloom",
      price: 18,
      text: "Grow a spring flower under your feet for a towering jump from solid ground.",
      control: "Pulse",
    },
  ],
  fire: [
    {
      id: "kindle",
      name: "Cinder Dash",
      price: 0,
      text: "Cross molten rock safely as Fire. Dash to light braziers and scatter gloops.",
      control: "Action",
    },
    {
      id: "flare",
      name: "Flare",
      price: 22,
      text: "Kick off a rising pillar of fire, even in midair. Land to recharge.",
      control: "Pulse",
    },
  ],
  ice: [
    {
      id: "skate",
      name: "Rime Skates",
      price: 0,
      text: "Skate across land and water. Ease off to dig in your heels.",
      control: "Hold Action",
    },
    {
      id: "freeze",
      name: "Cold Snap",
      price: 16,
      text: "Freeze nearby gloops and cool hot stones in the caldera.",
      control: "Pulse",
    },
  ],
  star: [
    {
      id: "orbit",
      name: "Orbit",
      price: 0,
      text: "Swing around a little sun. Release to launch along the tangent.",
      control: "Hold Action",
    },
    {
      id: "starlight",
      name: "Starlight",
      price: 25,
      text: "Uncover hidden star steps and slow your fall in a pool of moonlight.",
      control: "Pulse",
    },
  ],
};
export const gems = [
  { name: "Ruby", color: 0xff3358, value: 1 },
  { name: "Emerald", color: 0x1fe693, value: 2 },
  { name: "Sapphire", color: 0x328bff, value: 5 },
  { name: "Amethyst", color: 0xbb5aff, value: 10 },
  { name: "Sunstone", color: 0xffac18, value: 25 },
  { name: "Prism", color: 0xd1ffff, value: 50 },
];

const city = new T.Vector3(...CONFIG.city.dir).normalize();
const cave = new T.Vector3(...MOLE.cavern.dir).normalize();
export function point(zone: Region, x: number, z: number, above = 0) {
  if (zone === "sky") return deckPoint(city, CONFIG.city.deckAlt + above, x, z);
  if (zone === "cave") return deckPoint(cave, MOLE.cavern.floorAlt + above, x, z);
  if (zone in districts) return districtPoint(zone as keyof typeof districts, x, z, above);
  const p = direction(x, z);
  return p.multiplyScalar(R + height(p) + above);
}
export const areaOf = (r: Region): Area => (r === "sky" || r === "cave" ? r : "meadow");
export const arrivals = {
  air: point("meadow", R * CONFIG.meet.dir[0], R * CONFIG.meet.dir[2]),
  rock: point("meadow", R * MOLE.cave.dir[0], R * MOLE.cave.dir[2]),
};
export const exits = {
  sky: point("sky", ...CONFIG.city.home),
  cave: point("cave", ...MOLE.cavern.lift),
};
export const mentors = {
  water: point("sea", -9, -17.6),
  air: point("sky", -11, 0),
  rock: point("cave", -3.65, -2.12),
  forest: point("forest", 0, 27),
  fire: point("fire", 0, 34),
  ice: point("ice", 0, 32),
  star: point("star", 0, 26),
};

export const villagers = [
  {
    id: "oona",
    name: "Oona",
    pos: point("sea", -13, -44, 1.25),
    line: "Our palace used to stand above the clouds. I still sweep the sand off the steps every morning, out of habit.",
  },
  {
    id: "bram",
    name: "Bram",
    pos: point("sea", 0, -43, 1.2),
    line: "I saw a striped fish in the west garden. Swim close. It waits for you when you fall behind.",
  },
  {
    id: "iri",
    name: "Iri",
    pos: point("sea", -2, -56, 2.1),
    line: "My mother swears she heard three notes before the kingdom sank. Sometimes I hear them near the temple, east of here.",
  },
];

export interface Pickup {
  id: string;
  region: Region;
  pos: T.Vector3;
  tier: number;
  platform?: Landing;
  requires?: number;
  container?: "pot" | "crate";
  animal?: Climate;
}
export const pickups: Pickup[] = [];
type Mark = [number, number, number?, number?, Pickup["container"]?];
function route(region: Region, name: string, points: Mark[], tier = 0) {
  points.forEach(([x, z, value = tier, h = 0.87, container], i) =>
    pickups.push({ id: name + i, region, pos: point(region, x, z, h), tier: value, container }),
  );
}
route(
  "meadow",
  "tide",
  [
    [-1.8, -3.5, 2],
    [-3.6, -6],
    [-5, -8.5],
    [-6.6, -11],
    [-8, -14, 1],
  ],
  2,
);
route(
  "meadow",
  "breeze",
  [
    [1.7, -3.4],
    [2.5, -5.6],
    [1.6, -7.8, 2],
  ],
  0,
);
route(
  "meadow",
  "lamp",
  [
    [1.5, 1.8],
    [3, 3.6],
    [4.5, 5.4],
    [5.7, 7.3],
    [7.41, 9.24],
    [8.04, 10.44],
  ],
  1,
);
route("meadow", "bank", [
  [4.93, -9, 0, 1.125],
  [8, -6.5],
  [11, -5],
  [14, -5.6, 1, 1.02, "pot"],
  [17, -7],
  [20, -9, 2, 1.15],
  [22, -12, 0, 1.08, "crate"],
  [23, -15],
  [24, -18, 2],
]);
route("meadow", "hop", [
  [-6, 2],
  [-9, 2.2, 0, 1.8],
  [-12, 3, 2, 2.6],
  [-15, 4, 0, 1.8],
  [-18, 5, 1],
  [-21, 7],
  [-24, 10, 2, 1.02, "pot"],
]);
route(
  "meadow",
  "hill",
  [
    [1, 10],
    [0, 14],
    [-3, 18],
    [-6, 22],
    [-10.83, 24.5, 3],
    [-15, 27, 1, 1.08, "crate"],
    [-20, 25],
    [-25, 22, 2],
  ],
  1,
);
route(
  "meadow",
  "spindrift",
  [
    [-16, -11],
    [-20, -10],
    [-24, -8],
    [-28, -6],
    [-31, -3, 3, 1.08, "crate"],
    [-32, 1],
  ],
  0,
);
route(
  "meadow",
  "lookout",
  [
    [12, 12],
    [15, 15],
    [17.52, 17.32, 1],
    [21, 21, 0, 1.02, "pot"],
    [24, 24, 2],
    [27.96, 25.55],
    [27, 30, 3],
  ],
  0,
);
route("meadow", "rim", [
  [-34, -43, 2],
  [-33.7, -48],
  [-37, -50],
  [-41, -51, 3],
  [-45, -54],
  [-48, -58, 1],
]);
route(
  "meadow",
  "ridge",
  [
    [37, -6, 1, 1.02, "pot"],
    [40, -10],
    [43, -14],
    [45, -18],
    [42, -22, 3],
  ],
  1,
);
route("sea", "dive", [
  [-9, -21, 1, 1.4],
  [-9, -23, 1, 2.1],
  [-9, -25, 1, 3.2],
  [-9, -27, 1, 4.8],
  [-9, -29, 2, 6],
  [-9, -31, 2, 6.6],
  [-9, -34, 2, 7],
  [-9, -37, 2, 6],
]);
route(
  "sea",
  "garden",
  [
    [-12, -30],
    [-15, -31],
    [-18, -32, 2],
    [-21.82, -33.43],
    [-23, -36, 1],
    [-24, -39, 3],
  ],
  1,
);
route(
  "sea",
  "home",
  [
    [-15, -39],
    [-13, -42],
    [-10, -45],
    [-7, -46, 2],
    [-4, -46],
    [-1, -45],
    [1.82, -45.15, 2, 1.3],
    [5.47, -44.5],
  ],
  0,
);
route("sea", "court", [
  [-7, -49, 1, 2],
  [-7, -52, 1, 2],
  [-7, -55, 2, 3],
  [-7, -58, 3, 4],
]);
route(
  "sea",
  "wreck",
  [
    [-3, -30],
    [0, -32],
    [3, -34, 2],
    [6, -36, 1, 1.08, "crate"],
    [8.2, -35.55],
    [12, -40, 3, 1.08, "crate"],
  ],
  1,
);
route("sea", "drop", [
  [1, -50, 2, 4],
  [4, -52, 2, 5],
  [6.52, -53.25, 2, 8],
  [10, -56, 2, 10],
  [13, -58, 2, 10],
  [13.3, -61.5, 3, 5],
]);
route(
  "sea",
  "floor",
  [
    [10, -64],
    [12, -67],
    [15, -68, 2],
    [18, -67],
    [20, -64, 1, 1.12],
    [22, -59.45, 3, 1.27],
  ],
  1,
);
route("sky", "cloud", [
  [-15, 0],
  [-12, 2],
  [-9, 3, 1],
  [-6, 3],
  [-3, 2],
  [-1.45, 3.6, 2],
  [2.68, 2.25],
  [6, 0],
  [9, 0],
  [13, 0, 2],
  [16, 0],
  [19, 0, 3],
]);
route(
  "sky",
  "wind",
  [
    [-17, -3],
    [-18.69, -5.02],
    [-19, -9],
    [-18, -13],
    [-16, -16, 2],
    [-12, -19],
    [-8, -22],
    [-3, -23, 2],
    [2, -22],
    [6, -22],
    [11, -21, 3],
  ],
  1,
);
route("sky", "loop", [
  [-12.1, 6.67],
  [-13, 10],
  [-12, 14],
  [-10, 18],
  [-6, 21, 2],
  [-2, 23],
  [3, 23],
  [7, 21],
  [11, 19.6],
  [14, 17],
  [17, 14, 2],
]);
route("sky", "plume", [
  [4, 8, 2, 2],
  [6, 9, 2, 3],
  [8, 10, 3, 4],
  [9, 12, 2, 3],
]);
route("cave", "west", [
  [-5, -2.33],
  [-8, -3.73],
  [-11, -5.13, 1],
  [-14, -6],
  [-15, -3],
  [-15.3, 0, 2],
  [-15.6, 4],
  [-15.8, 7],
  [-15.05, 10.23, 2],
]);
route(
  "cave",
  "south",
  [
    [-12, 12],
    [-8, 14],
    [-4, 16],
    [0, 17.4, 2],
    [4, 15.75],
    [8, 13.5],
    [12, 11.25],
    [15, 10, 2],
  ],
  1,
);
route("cave", "east", [
  [15.6, 5.4],
  [15.2, 1.8],
  [14.8, -1.8],
  [14.4, -5.4],
  [13, -8, 2],
  [10, -6.43],
  [7, -4.5],
  [4, -2.57, 1],
]);
route(
  "cave",
  "ore",
  [
    [0, -4],
    [0, -7],
    [0, -10, 2],
    [0, -13],
    [0, -16],
    [0, -18, 3],
  ],
  1,
);

// The final platform of each run carries a secret instead of a loose gem.
function skyTrail(name: string, trail: Landing[], cuts: number[], requires = 0) {
  cuts.forEach((tier, i) => {
    const platform = trail[i];
    const pos = platform.centre.clone().addScaledVector(platform.normal, 0.92);
    pickups.push({ id: name + i, region: "meadow", pos, tier, platform, requires });
  });
}
skyTrail("skip", steppingStones, [1, 1, 2, 1, 2, 3]);
skyTrail("bridge", lightBridge, [2, 1, 2, 1, 3, 4], bridgeValue);

export const islands = [
  { name: titlesByClimate.picnic },
  { name: titlesByClimate.bells },
  { name: titlesByClimate.whistle },
  { name: titlesByClimate.morning },
];
export const beacons = islandSites.map(({ dir, anchor }, i) => {
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
  // A crescent across the camp leaves the beacon, tent and host visible.
  for (let n = 0; n < 7; n++) {
    // Curve the last stones around the Three Bells Guardian's right side.
    const bend = i === 1 ? Math.max(0, n - 3) * 0.94 : 0;
    const d = new T.Vector3((n - 3) * 2.8, R, 1.4 + 2.6 * Math.sin((Math.PI * n) / 6) + bend)
      .applyQuaternion(q)
      .normalize();
    pickups.push({
      id: "isle" + i + "-" + n,
      region: "wild",
      pos: d.multiplyScalar(R + Math.max(0, height(d)) + 0.87),
      tier: n === 3 ? 3 : 1,
    });
  }
  return anchor;
});

export type Requirement =
  | "pound"
  | "dig"
  | "push"
  | "jet"
  | "echo"
  | "sense"
  | "night"
  | "trinity"
  | "fish"
  | "current"
  | "stars"
  | "unseen"
  | "pearl"
  | "spout"
  | "lift"
  | "wind"
  | "skim"
  | "challenge"
  | "wonder"
  | "summit"
  | "none";
export type Reward = "pearl" | "relic" | "chest";
export interface Secret {
  id: string;
  region: Region;
  pos: T.Vector3;
  title: string;
  hint: string;
  text: string;
  needs: Requirement;
  reward: Reward;
  tier: number;
  requires?: number;
}
export const secrets: Secret[] = [];
function secret(
  id: string,
  region: Region,
  x: number,
  z: number,
  needs: Requirement,
  reward: Reward,
  title: string,
  hint: string,
  text: string,
  tier = 3,
  y = 0,
) {
  secrets.push({ id, region, pos: point(region, x, z, y), title, hint, text, needs, reward, tier });
}
secret(
  "bell",
  "meadow",
  13,
  -8,
  "pound",
  "relic",
  "The buried bell",
  "Slam onto the cracked seal east of the red kite sign.",
  "A little brass bell. When you shake it, a much bigger bell answers from the water.",
);
secret(
  "pots",
  "meadow",
  -22,
  6,
  "dig",
  "chest",
  "A gardener’s purse",
  "Burrow through the soft earth west of the hill.",
  "Somebody buried their lunch money with the flower bulbs.",
);
secret(
  "palm",
  "meadow",
  26,
  27,
  "push",
  "chest",
  "Rolling stone",
  "Move the boulder on the hill above the cave.",
  "A perfectly round stone. A perfectly round hole. A suspiciously square box.",
);
secret(
  "foot",
  "meadow",
  // Leave a clear lane towards the player for the first Guardian to
  // separate two quarrelling villagers on this ridge.
  -45.83,
  -46.74,
  "unseen",
  "relic",
  "A very big sandal",
  "Mark the print on the first Guardian’s ridge. Walk away without looking back.",
  "It would fit the entire village. Beneath the waves a row of stone toes points out to sea.",
);
secret(
  "leap",
  "meadow",
  14,
  -29,
  "spout",
  "chest",
  "Over the spray",
  "Dive east of the gold hoops. Dash through the coral, ride a spout through the skylight and glide to the flag.",
  "The first person to stand here left a towel.",
  4,
  4.4,
);
secret(
  "dev",
  "meadow",
  -8,
  26,
  "none",
  "relic",
  "The workshop",
  "Look for a little shelter on the rear hill.",
  "A globe by becool3000. A feather and pick from vendatta77. A little drop left here by azzaisme.",
);
secret(
  "falls",
  "meadow",
  38,
  -20,
  "none",
  "chest",
  "Through the curtain",
  "A glint behind running water on the eastern beach.",
  "Inside the cave, a beetle is waiting for the rain to stop.",
);
secrets.push({
  id: "skipChest",
  region: "meadow",
  pos: steppingStones[steppingStones.length - 1].centre,
  title: "The skipping stone",
  hint: "Jump across the flat rocks in the western shallows.",
  text: "There’s a pebble inside. Its owner managed seven skips. You did too.",
  needs: "summit",
  reward: "chest",
  tier: 3,
});
secrets.push({
  id: "crest",
  region: "meadow",
  pos: lightBridge[lightBridge.length - 1].centre,
  title: "The sun crown",
  hint: "At " + bridgeValue + " gem value, cross the Light Bridge from the flag above the bay.",
  text: "A little crown, warm as sunlight. Nymara made it so a single drop could carry the morning. Wear it from Treasure.",
  needs: "summit",
  reward: "relic",
  tier: 4,
  requires: bridgeValue,
});
secret(
  "statue",
  "sea",
  -20,
  -48,
  "echo",
  "relic",
  "The listening stone",
  "Pulse beside the statue west of the palace. Follow its gaze.",
  "A tiny chest between enormous toes. Inside is a star chart, still warm from a journey through the clouds.",
  3,
  2.74,
);
secret(
  "old",
  "sea",
  5,
  -40,
  "none",
  "relic",
  "The last log",
  "Search for a broken mast above the sand.",
  "The captain wrote, “The bells rang once. Every light went out. When they came back, our rooftops were reefs.”",
);
secret(
  "clam",
  "sea",
  -17,
  -32,
  "night",
  "pearl",
  "Moon pearl",
  "The giant clam in the gardens opens at night.",
  "The moon looks small enough to put in your pocket.",
);
secret(
  "fish",
  "sea",
  -24,
  -40,
  "fish",
  "pearl",
  "Following pearl",
  "Follow the striped fish through the western garden.",
  "It turns back for a moment, as if to make sure you found the gift.",
);
secret(
  "coral",
  "sea",
  9,
  -38,
  "jet",
  "pearl",
  "Breaker pearl",
  "Dash through the coral beside the shipwreck.",
  "Inside the coral is the faint sound of a wooden ship.",
);
secret(
  "rings",
  "sea",
  -5,
  -48,
  "current",
  "pearl",
  "Current pearl",
  "Swim through the three gold hoops from the bay to the palace.",
  "Even the smallest current remembers where it came from.",
);
secret(
  "abyss",
  "sea",
  16,
  -66,
  "none",
  "pearl",
  "Midnight pearl",
  "A sleeping creature guards a light in the trench.",
  "The enormous shape overhead is breathing. Each breath stirs the whole sea.",
  4,
);
secret(
  "temple",
  "sea",
  18,
  -61,
  "trinity",
  "relic",
  "The first spark",
  "Three seals protect the temple. Follow the current, fly through the wing gates and wake the Choir Stone.",
  "In the cradle where Light met Darkness, one spark remained. Its reflection wears your smile.",
  5,
);
secret(
  "crown",
  "sea",
  -7,
  -56,
  "pearl",
  "relic",
  "The Queen’s memory",
  "Carry five Royal Pearls to the Pearl Palace.",
  "Nymara opens her palm. Five pearls show the same night from five windows. In each, a Guardian reaches down to catch the sinking city.",
  4,
  1.1,
);
secret(
  "wake",
  "sea",
  3,
  -32,
  "skim",
  "chest",
  "Walking on ripples",
  "Skim across the surface east of the tide gate.",
  "A little shell skims ahead and skips seven times.",
  3,
  -height(direction(3, -32)),
);
secret(
  "star",
  "sky",
  0,
  -24,
  "stars",
  "relic",
  "Sailor’s constellation",
  "The chart at the north rim shows three stars. Touch their lights around the city.",
  "The Wingdians and Aletians drew the same three stars. One map shows the sky, the other its reflection.",
);
secret(
  "gust",
  "sky",
  8,
  10,
  "lift",
  "chest",
  "The upper air",
  "Look up from the updraft south of the gates.",
  "A kite string tied to nothing at all.",
  4,
  6,
);
secret(
  "race",
  "sky",
  -18,
  12,
  "wind",
  "chest",
  "The Wind Box",
  "Jump and Wind Dash through the three winged gates in one flight. Start at the north end of the western rim.",
  "An old ribbon from the very first flight school.",
);
const [drumX, drumZ] = MOLE.cavern.ledges[9];
secret(
  "dig",
  "cave",
  drumX,
  drumZ,
  "sense",
  "relic",
  "Choir Stone",
  "Wake the round drum on the south ledge with Tremor. Ground Pound three times to the rhythm.",
  "There is a small silence between every two notes. In that space a second choir sings.",
);
secret(
  "cache",
  "cave",
  16,
  7,
  "dig",
  "chest",
  "The buried loaf",
  "Burrow near the house on the southeast ledge.",
  "It is hard enough to use as a hammer.",
);
secret(
  "wall",
  "cave",
  -17,
  -5,
  "push",
  "chest",
  "A pinch of salt",
  "Push the stone beside the northwest house.",
  "Sea salt, forty metres below the mine. There must be a passage.",
  4,
);
for (let i = 0; i < beacons.length; i++)
  secrets.push({
    id: "beacon" + i,
    region: "wild",
    pos: beacons[i],
    title: islands[i].name,
    hint: "Look for a golden beacon. Use the rotating globe to find your bearing.",
    needs: "none",
    reward: "relic",
    tier: 4,
    text: [
      "An islander offers you tea. “I put the kettle on when I saw your first jump.”",
      "Three tiny bells. Each sounds like a different place you have been.",
      "A little wind keeps trying to whistle with a blade of grass.",
      "A scrap of map, with room for another explorer to draw the next coastline.",
    ][i],
  });
// Keep the ferry off the islander’s front step, including on a sloped shore.
const ferry = beacons[0].clone().normalize();
ferry.addScaledVector(new T.Vector3(0, 0, -1).projectOnPlane(ferry).normalize(), 6 / R).normalize();
ferry.multiplyScalar(R + Math.max(-0.85, height(ferry)));
export const gates = [
  {
    id: "tidegate",
    title: "Tide gate",
    region: "sea",
    pos: point("sea", -15, -17),
    dest: point("sea", -11, -50, 0.3),
  },
  { id: "windway", title: "Sky ferry", region: "meadow", pos: point("meadow", 19, 20), dest: ferry },
  {
    id: "tunnel",
    title: "Salt passage",
    region: "cave",
    pos: point("cave", 12.65, -11.64),
    dest: point("sea", -19, -41, 0.3),
  },
] as const;
export const currents = [point("sea", -9, -27, 5), point("sea", -9, -34, 7), point("sea", -8, -42, 5)];
// One set of bearings for the lights and both navigators' charts.
export const starSites = [
  [-18, -7],
  [1, 22],
  [15, -18],
] as const;
export const stars = starSites.map(([x, z]) => point("sky", x, z, 1.1));
export const skyChart = secrets.find((s) => s.id === "star")!;
export const listeningStone = secrets.find((s) => s.id === "statue")!;
export const idol = point("sea", -20, -50),
  footBase = point("sea", -27, -47),
  footYaw = 1.24;
export const toeChest = landmarkPoint(footBase, footYaw, 0.65, 0.43, 2.54);
export const vents = [point("sky", 8, 10), point("meadow", -16, 15), point("meadow", 12, -23, 1.8)];

// The launch lane stays clear of the original return circle at (-20, 0).
export const launchFlag = point("sky", -23.75, -9.55);
export const wingGates = [
  point("sky", -23.85, -5.4, 2.12),
  point("sky", -23.88, 1, 2.42),
  point("sky", -23.38, 7.4, 1.98),
];
export const templeSeals = [
  {
    form: "water",
    id: "rings",
    name: "Current pearl",
    region: "sea",
    pos: currents[0],
    clue: "Swim through the three gold hoops and open the shell.",
  },
  {
    form: "air",
    id: "race",
    name: "The Wind Box",
    region: "sky",
    pos: launchFlag,
    clue: "Jump at the chequered flag. Wind Dash through all three rings in one flight.",
  },
  {
    form: "rock",
    id: "dig",
    name: "Choir Stone",
    region: "cave",
    pos: secrets.find((s) => s.id === "dig")!.pos,
    clue: "Wake the drum with Tremor, then Ground Pound on the beat.",
  },
] as const;
export const temple = secrets.find((s) => s.id === "temple")!;
export const printSite = secrets.find((s) => s.id === "foot")!;
export const windBox = secrets.find((s) => s.id === "race")!;

// Keep the original collection recognisable when a traveller brings
// their first Turn 3 save into the wider world.
export const firstAtlas = [...pickups, ...secrets];
roadStones(pickups);
pickups.push(...fieldGems);
sideTrails(pickups);
secrets.push(...fieldSecrets, ...wonders);
animalGems(pickups);

// The first 38 metres around spawn are already off limits to the heads.
// Keep their next steps clear of the rest of the outdoor collection too.
const spawnAxis = new T.Vector3(0, 1, 0);
export const clearings = [...pickups, ...secrets]
  .filter((s) => areaOf(s.region) === "meadow" && spawnAxis.angleTo(s.pos) * R > 36 && s.pos.length() > R + 1)
  .map((s) => s.pos.clone().normalize());

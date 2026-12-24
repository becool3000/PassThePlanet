// The eight rifts: where the Hollow has torn the planet, who guards each tear,
// how its heart fights back and what the people nearby have to say.
import type * as T from "three";
import { point, type Element, type Region } from "./atlas";
import { riftGrounds } from "./world";

export const shardCount = 8;
export type Foe = [size: number, blows: number];
export type Line = [who: string, words: string];
export type Site = {
  title: string;
  pos: T.Vector3;
  radius: number;
  // Its guards dress for the country they climbed out into.
  region: Region;
  // The form that belongs to this land strikes the Hollow twice as hard.
  form?: Element;
  waves: Foe[][];
  // Thorns that hold the heart out of reach until they are cut.
  thorns: number;
  // Rings of cold that roll out over the ground, to be jumped.
  surge?: { every: number; count: number; gap: number };
  // Once bare, the heart circles the rift at this radius and speed.
  drift?: { radius: number; speed: number };
  hint: string;
  closed: Line[];
};

export const elder = "Headland Guardian";
export const hollow = "The Hollow";
const ground = (i: number) => riftGrounds[i].anchor;
export const sites: Site[] = [
  {
    title: "The torn headland",
    pos: point("meadow", 26, -6),
    radius: 23,
    region: "meadow",
    waves: [
      [
        [1, 1],
        [1, 1],
        [1.1, 1],
      ],
      [
        [1, 1],
        [1.15, 2],
        [1, 1],
        [1.15, 2],
      ],
      [
        [2, 5],
        [1, 1],
        [1, 1],
      ],
    ],
    thorns: 0,
    hint: "Strike its heart.",
    closed: [
      [elder, "The colour comes home. Look, the grass remembers how to stand."],
      [elder, "That is a shard of the planet’s heart, Solen. The Hollow broke it into eight."],
      [elder, "Seven more rifts, and each one leads down. Close them all and the way to the core will open."],
    ],
  },
  {
    title: "The broken wind",
    pos: ground(1),
    radius: 23,
    region: "highlands",
    form: "air",
    waves: [
      [
        [1, 1],
        [1, 1],
        [1, 1],
        [1, 1],
      ],
      [
        [1.3, 2],
        [1.3, 2],
        [1, 1],
      ],
    ],
    thorns: 0,
    drift: { radius: 4.4, speed: 0.62 },
    hint: "The wind has taken its heart. Follow it round.",
    closed: [
      ["Zephyr Quill", "There. The wind remembers which way it was going."],
      ["Zephyr Quill", "It took my first feather, you know. The one that fell all afternoon. I would like to see it land."],
    ],
  },
  {
    title: "The silent seam",
    pos: ground(2),
    radius: 23,
    region: "copper",
    form: "rock",
    waves: [
      [
        [1.3, 2],
        [1.3, 2],
      ],
      [
        [2, 5],
        [1.2, 2],
        [1.2, 2],
      ],
    ],
    thorns: 3,
    hint: "Nothing holds it now. Strike its heart.",
    closed: [
      ["Mica", "Listen. The stone is singing again. It had gone quiet all the way down."],
      ["Mica", "My old fork fell in when the ground tore. I tune the mountain by it."],
    ],
  },
  {
    title: "The hungry root",
    pos: ground(3),
    radius: 24,
    region: "forest",
    form: "forest",
    waves: [
      [
        [0.8, 1],
        [0.8, 1],
        [0.8, 1],
        [0.8, 1],
        [0.8, 1],
      ],
      [
        [0.8, 1],
        [0.8, 1],
        [1.4, 3],
        [0.8, 1],
        [0.8, 1],
        [1.4, 3],
      ],
    ],
    thorns: 4,
    hint: "The roots have let go. Strike its heart.",
    closed: [
      ["Mossbell", "Three hundred rings, and I never heard the wood hold its breath before."],
      ["Mossbell", "My kettle went down with the sapling. I had only just grown used to where it was."],
    ],
  },
  {
    title: "The drowned chord",
    pos: ground(4),
    radius: 23,
    region: "wild",
    form: "water",
    waves: [
      [
        [1, 1],
        [1.2, 2],
        [1, 1],
        [1.2, 2],
      ],
      [
        [1.6, 3],
        [1.6, 3],
        [1.6, 3],
      ],
    ],
    thorns: 0,
    surge: { every: 6.4, count: 3, gap: 0.95 },
    hint: "Three waves, then quiet. Jump them and strike in the quiet.",
    closed: [
      ["Queen Nymara", "Three notes, out of an empty sky. I heard them on the night our city sank."],
      ["Queen Nymara", "They rang from this island. I thought they were mourning us. They were a warning."],
      ["Queen Nymara", "I lost my mother’s comb that night. The sea never gave it back."],
    ],
  },
  {
    title: "The cold ember",
    pos: ground(5),
    radius: 24,
    region: "fire",
    form: "fire",
    waves: [
      [
        [1.2, 2],
        [1.2, 2],
        [1.2, 2],
      ],
      [
        [2, 5],
        [2, 5],
      ],
    ],
    thorns: 2,
    surge: { every: 3.6, count: 1, gap: 1 },
    hint: "Jump the waves and strike its heart.",
    closed: [
      ["Saffra", "The mountain missed a beat. Did you feel it? There. It has found it again."],
      ["Saffra", "I fired one cup before all the others. It held the first coal. The Hollow does love a warm thing."],
    ],
  },
  {
    title: "The still snow",
    pos: ground(6),
    radius: 24,
    region: "ice",
    form: "ice",
    waves: [
      [
        [1, 1],
        [1.3, 2],
        [1, 1],
        [1.3, 2],
        [1, 1],
      ],
      [
        [2.4, 7],
        [1.2, 2],
        [1.2, 2],
      ],
    ],
    thorns: 0,
    drift: { radius: 5.6, speed: 0.98 },
    hint: "It slides like a stone on ice. Cut across its path.",
    closed: [
      ["Skell", "The snow is falling again. It had stopped halfway down and simply stayed there."],
      ["Skell", "There was a letter in my bag when the ice opened. No name on it at all. I should have read it sooner."],
    ],
  },
  {
    title: "The unlit sky",
    pos: ground(7),
    radius: 25,
    region: "star",
    form: "star",
    waves: [
      [
        [1.3, 2],
        [1.3, 2],
        [1.3, 2],
        [1.3, 2],
      ],
      [
        [2.4, 7],
        [1, 1],
        [1, 1],
        [1.6, 3],
      ],
    ],
    thorns: 3,
    surge: { every: 5.2, count: 2, gap: 0.9 },
    drift: { radius: 3.6, speed: 0.7 },
    hint: "It has nothing left to hide behind.",
    closed: [
      ["Orra", "There. They are coming back, one at a time. I counted."],
      ["Orra", "My thread rolled into the dark. The one for the stitch they dropped at Jamference. I was saving it."],
    ],
  },
];

// The rifts can be closed in any order, so the larger story follows the number
// of shards Solen carries.
export const beats: Record<number, Line[]> = {
  2: [[elder, "Two shards. The planet turned over in its sleep just now. Did you feel it?"]],
  3: [[elder, "Three. It knows your step, Solen. It has begun to listen for you."]],
  4: [
    [hollow, "Little spark."],
    [hollow, "You slipped away when the light met the dark. I am the place you left."],
    [elder, "In all the ages I have stood here, it has never spoken."],
  ],
  5: [
    ["Queen Nymara", "I remember now. On the night our city sank, the ground beneath it was opening."],
    ["Queen Nymara", "The Guardian did not push us under. It laid our city over the wound, like a hand."],
  ],
  6: [
    [hollow, "Every tear you mend is a window I was looking through."],
    [hollow, "It is very quiet where I am."],
  ],
  7: [[elder, "One rift left. I have stood against the Hollow since the first morning, and never asked what it wanted."]],
  8: [
    [elder, "Eight shards. The heart is whole, and it is beating."],
    [hollow, "Come down, little spark."],
    [elder, "The way to the core is waking. Rest while you can."],
  ],
};

// What each rift swallowed when it opened, and who is missing it. The place in
// the list matches the rift. Every second return earns another heart.
export type Lost = { part: string; name: string; owner: Element; thanks: string };
export const belongings: (Lost | null)[] = [
  null,
  {
    part: "feather",
    name: "The first feather",
    owner: "air",
    thanks: "Ah. Watch. There it goes. Still in no hurry at all.",
  },
  {
    part: "fork",
    name: "The tuning fork",
    owner: "rock",
    thanks: "Hear that? That is the note the whole planet hangs from.",
  },
  {
    part: "kettle",
    name: "The high kettle",
    owner: "forest",
    thanks: "Still warm. Sit with me a moment. The roof is far away, but the tea is good.",
  },
  {
    part: "comb",
    name: "The pearl comb",
    owner: "water",
    thanks: "She wore this on the night of the three notes. Thank you. I shall wear it now.",
  },
  {
    part: "cup",
    name: "The first cup",
    owner: "fire",
    thanks: "First cup, first coal. Take the warmth with you. It was always meant to be carried.",
  },
  {
    part: "letter",
    name: "The nameless letter",
    owner: "ice",
    thanks: "Shall I read it? “To whoever finds the way back.” I believe it was for you all along.",
  },
  {
    part: "spool",
    name: "The last thread",
    owner: "star",
    thanks: "That is the very thread. When you reach the dark, Solen, follow it home.",
  },
];

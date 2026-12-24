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
  // Its guards dress for the country they climbed out into.
  region: Region;
  // The form the Hollow fears here strikes it twice as hard. Freeing one
  // teacher always helps with somebody else's land.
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
      [elder, "And listen. The people it took are coming back with their land."],
      [elder, "That is a shard of the planet’s heart, Caelumbra. The Hollow broke it into eight."],
      [elder, "Seven more rifts, and each one leads down. But the other lands are adrift now, and no one can leap so far."],
      [elder, "Help the people here. The light they give you will hold. Three kindnesses will reach the Copper Bluffs."],
    ],
  },
  {
    title: "The broken wind",
    pos: ground(1),
    region: "highlands",
    form: "forest",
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
    drift: { radius: 4.4, speed: 0.7 },
    hint: "The wind has taken its heart. Follow it round.",
    closed: [
      ["Zephyr Quill", "There. The wind remembers which way it was going."],
      ["Zephyr Quill", "It took my first feather, you know. The one that fell all afternoon. I would like to see it land."],
    ],
  },
  {
    title: "The silent seam",
    pos: ground(2),
    region: "copper",
    form: "water",
    waves: [
      [
        [1.3, 2],
        [1.3, 2],
      ],
      [
        [1.7, 4],
        [1.2, 2],
        [1.2, 2],
      ],
    ],
    thorns: 2,
    hint: "Nothing holds it now. Strike its heart.",
    closed: [
      ["Mica", "Listen. The stone is singing again. It had gone quiet all the way down."],
      ["Mica", "My old fork fell in when the ground tore. I tune the mountain by it."],
    ],
  },
  {
    title: "The hungry root",
    pos: ground(3),
    region: "forest",
    form: "fire",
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
    region: "wild",
    form: "rock",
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
    region: "fire",
    form: "water",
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
    region: "ice",
    form: "fire",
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
    region: "star",
    form: "ice",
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
    drift: { radius: 3.6, speed: 0.7 },
    hint: "It has nothing left to hide behind.",
    closed: [
      ["Orra", "There. They are coming back, one at a time. I counted."],
      ["Orra", "My thread rolled into the dark. The one for the stitch they dropped at Jamference. I was saving it."],
    ],
  },
];

// The larger story follows the number of shards Caelumbra carries.
export const beats: Record<number, Line[]> = {
  2: [[elder, "Two shards. The planet turned over in its sleep just now. Did you feel it?"]],
  3: [[elder, "Three. It knows your step, Caelumbra. It has begun to listen for you."]],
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
    [elder, "The way to the core is waking. Do what you can for the Highlands first. It will hold you up."],
  ],
};

// What each rift swallowed when it opened, and who is missing it. The place in
// the list matches the rift. Every second return earns another heart.
// What Nymara says as she raises the bridge out of each land, in the same order.
export const raising: string[] = [
  "Three threads of light, freely given. Stand beside me, Caelumbra, and watch the dark.",
  "",
  "Copper remembers every hand that warmed it. Let us see whether light does too.",
  "One bridge more, and the highest. Look up, little drop. That is where the wind went.",
  "Three notes sank my city. Now they will carry us.",
  "Fire behind us, the dark below us, and only this between. Hold steady.",
  "The ice kept its promise and held. So will this.",
  "The stars have leaned in to see. We must not keep them waiting.",
];
// Said when a land's bridge stands. The place in the list matches
// the rift.
export const spanned: Line[][] = [
  [[elder, "There. Light, all the way across. Tread softly, and do not look down for too long."]],
  [
    ["Zephyr Quill", "Every land is home. Do you feel it? The wind can go all the way round again."],
    [elder, "The heart is ready, and so are you. The way down is open, in the ring of stones above the bay."],
  ],
  [["Mica", "I knocked on it. It rings true. The caldera is up there, and it has stopped breathing."]],
  [["Mossbell", "Up you go. The wind lives there. It has been waiting a long time for a visitor."]],
  [[elder, "The bells have built you a road, one note at a time. There is only snow at the end of it."]],
  [["Saffra", "Warm underfoot, is it not? It leads to the bells. I miss them in the evenings."]],
  [["Skell", "I have walked every road on this planet but that one. It goes to where the stars land."]],
  [["Orra", "I can see the wood from here. It is holding its breath. Go gently."]],
];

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
    thanks: "That is the very thread. When you reach the dark, Caelumbra, follow it home.",
  },
];

// Under the ground. Nobody down here is a monster, only a place that was left.
export const descent: Line[] = [
  [hollow, "You came."],
  [hollow, "I kept the shape you left me. Look. It still fits you."],
];
export const echoLines: Line[][] = [
  [[hollow, "This is how you fell. I watched you go."]],
  [[hollow, "Every day you got up again, and I was still here."]],
  [[hollow, "Then be as large as what you left behind."]],
];
export const giantLines: Line[][] = [
  [[hollow, "The dark was a whole thing once. Then there was light, and I was only the rest."]],
  [[hollow, "Do you know how quiet it is, to be the rest?"]],
];
export const emptyLines: Line[] = [
  [elder, "Caelumbra, stop. Your blade goes through because there is nothing there to cut."],
  [elder, "It has never been full. Not once. Bring it the light."],
];
// What it says as each shard comes home to it, from the first to the last.
export const giving: Line[] = [
  [hollow, "What is that?"],
  [hollow, "It is warm."],
  [hollow, "Wait. I do not know how to hold it."],
  [hollow, "You are not taking anything. Why are you not taking anything?"],
  [hollow, "I can hear them. All of them, up there."],
  [hollow, "Was it always this bright?"],
  [hollow, "I was only ever the place you left."],
  [hollow, "There is one space still. It is just your size."],
];
// Whoever got their belonging back speaks as Caelumbra picks up their land's shard.
export const helpers: (Line | null)[] = [
  null,
  ["Zephyr Quill", "Here. It has come a long way down, and in no hurry at all."],
  ["Mica", "The note still holds, all the way under the world. Listen."],
  ["Mossbell", "I walked. It took a while. This is the wood’s share."],
  ["Queen Nymara", "For the city, and for the hand that covered it."],
  ["Saffra", "First cup, first coal. Carry it carefully. It is warm."],
  ["Skell", "One delivery. There was no name on it. I knew who it was for."],
  ["Orra", "I have hold of the other end of the thread, Caelumbra. Go on."],
];
export const filled: Line[] = [
  [hollow, "Oh."],
  [hollow, "So this is what you saw, when you left."],
  [hollow, "Go up and look at it for both of us. I will keep the heart warm."],
];
// Said along the last flight, in the order of its stops. See farewell.ts.
export const flowering: Line[] = [
  [elder, "Caelumbra. Look. Look at all of it."],
  [elder, "I stood guard all those ages against something that was only lonely."],
  ["Mica", "Feel that, through your feet? The whole mountain is humming. Nobody has to hold it up any more."],
  ["Saffra", "Flowers, in the ash. All my years at the fire, and I never once thought to plant any."],
  ["Queen Nymara", "Three notes, out of an empty sky. Only this time they are going up."],
  ["Skell", "Post for everyone today. It only says, come outside and look."],
  ["Orra", "There is the stitch. I knew I had been saving that thread for something."],
  ["Mossbell", "Three hundred rings. This one will be the widest."],
  ["Zephyr Quill", "There goes my feather again. It has decided to take the long way round."],
  ["Queen Nymara", "Old one. All those years I believed that you had pushed us under."],
  [elder, "I put my hand out to catch you. I have always been slow."],
  ["Queen Nymara", "You were in time. Thank you."],
];
export const visits: Line[][] = [
  [[hollow, "You came back. Nobody has ever come back."]],
  [[hollow, "I can feel them walking about, up there. It tickles the roof."]],
  [[hollow, "Mossbell sent tea. I am not sure where it goes, but it is a kind thing to hold."]],
  [[hollow, "Tell me what the sky did today."]],
];

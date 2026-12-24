// Authored climb, vent, skating and orbital lines. Metres are measured from
// each district's own tangent frame. The same placements drive the meshes,
// one-way collision, goal markers, treasure tracker and campaign checks.
import * as T from "three";
import { R, fieldPoint, fields, direction, outside, type Field, type Landing } from "./world";
import type { Anchor } from "./tethers";
import type { Pickup, Secret } from "./atlas";
import { provinces } from "./climate";

export type Site = Field | "meadow";
export const sites = Object.keys(fields) as Field[];
export function at(site: Site, x: number, z: number, h = 0) {
  return site === "meadow" ? outside(direction(x, z), h) : fieldPoint(site, x, z, h);
}
export type Perch = Landing & {
  site: Site;
  x: number;
  z: number;
  h: number;
  kind: "branch" | "leaf" | "cap" | "pool" | "basalt" | "cold" | "floe" | "gemstone" | "night" | "kite" | "cup";
  order: number;
};
export const perches: Perch[] = [];
export const anchors: Anchor[] = [];
export const fieldGems: Pickup[] = [];
export const fieldSecrets: Secret[] = [];
type Mark = [number, number, number?, number?];
function loop(site: Site, name: string, marks: Mark[]) {
  marks.forEach(([x, z, tier = 1, h = 0.91], i) =>
    fieldGems.push({ id: name + "-" + i, pos: at(site, x, z, h), tier, region: provinces[site] }),
  );
}
function perch(
  site: Site,
  kind: Perch["kind"],
  x: number,
  z: number,
  h: number,
  radius: number,
  tier = -1,
): Perch {
  const centre = at(site, x, z, h),
    normal = centre.clone().normalize();
  const order = perches.filter((p) => p.site === site && p.kind === kind).length;
  const platform = { site, kind, x, z, h, radius, centre, normal, altitude: centre.length() - R, order };
  perches.push(platform);
  if (tier >= 0)
    fieldGems.push({
      id: site + "-" + kind + "-" + order,
      pos: centre.clone().addScaledVector(normal, 0.94),
      tier,
      platform,
      region: provinces[site],
    });
  return platform;
}
function hook(site: Site, id: string, x: number, z: number, h: number) {
  const node: Anchor = { kind: site === "forest" ? "forest" : "star", id, pos: at(site, x, z, h) };
  anchors.push(node);
  return node;
}
function prize(
  site: Site,
  id: string,
  x: number,
  z: number,
  h: number,
  title: string,
  hint: string,
  text: string,
  tier = 3,
  needs: Secret["needs"] = "none",
) {
  const sec: Secret = {
    id,
    pos: at(site, x, z, h),
    region: provinces[site],
    title,
    hint,
    text,
    needs,
    tier,
    reward: needs === "challenge" ? "relic" : "chest",
  };
  fieldSecrets.push(sec);
  return sec;
}

// Bramblebell. A 40 m spiral with two side loops and an alternate way in
// from the hollow roots. Heights are relative to the forest floor.
loop("forest", "root", [
  [0, 35],
  [0, 31, 0],
  [-1, 23, 0],
  [0, 20, 0],
  [-6, 22],
  [-11, 20],
  [-17, 19, 2],
  [-23, 15],
  [-21.1, 8.2],
  [-27, 4],
  [-26, -3],
  [-24, -9],
  [6, 22],
  [10, 21],
  [14, 19],
  [20, 18, 2],
  [25, 15],
  [27, 9],
  [27, 2, 3],
  [24, -5],
  [22, -11],
  [18, -16],
  [14, -21],
  [8, -23, 2],
  [1, -24],
  [-6, -24],
  [-12, -22],
  [-18, -19, 2],
]);
perch("forest", "cap", 0, 16.5, 0.33, 2.38);
const firstFlower = perch("forest", "branch", -3.4, 12.9, 4.86, 3.08, 1);
hook("forest", "bud0", -10, 7.52, 10.7);
perch("forest", "branch", -11.6, 5.9, 9.3, 3.73, 2);
perch("forest", "cap", -14.9, 2.02, 9.58, 2.07);
const secondFlower = perch("forest", "branch", -14.38, -3.55, 14.36, 3.42, 2);
hook("forest", "bud1", -9, -9, 20.72);
perch("forest", "branch", -7.91, -11, 18.97, 3.55, 2);
perch("forest", "leaf", -3.6, -12.8, 20.05, 1.98, 0);
perch("forest", "leaf", 0.85, -11.8, 21.08, 2, 0);
perch("forest", "leaf", 5, -10.3, 22.14, 2, 0);
perch("forest", "cap", 9, -7.4, 22.44, 2.31);
perch("forest", "branch", 12, -1.9, 27.14, 3.71, 3);
hook("forest", "bud2", 10, 6, 33.68);
const thirdFlower = perch("forest", "branch", 9, 7.7, 32.03, 3.43, 2);
perch("forest", "leaf", 4.62, 9.85, 33.08, 1.96, 0);
perch("forest", "leaf", 0.37, 9.07, 34.1, 1.96, 1);
perch("forest", "cap", -3.72, 6.45, 34.44, 2.38);
perch("forest", "branch", 0, 0, 39.55, 4.37);
export const buds = [firstFlower, secondFlower, thirdFlower].map((o) => o.centre);
prize(
  "forest",
  "canopy",
  0,
  0,
  39.55,
  "The tree remembers",
  "Wake three flowers from roots to rooftops, then visit the highest branch.",
  "A raindrop waits inside a ring of bark. Mossbell remembers the cloud it fell from.",
  5,
  "challenge",
);
// East bough and the beehive above the orchard.
perch("forest", "cap", 17, 13, 0.29, 2.18);
perch("forest", "leaf", 19, 8, 4.87, 2.4, 1);
perch("forest", "leaf", 20, 3.5, 6.05, 2.25, 1);
hook("forest", "orchardBud", 18, -2, 12.94);
perch("forest", "branch", 17, -4, 11.24, 3.78);
prize(
  "forest",
  "honey",
  17,
  -4,
  11.24,
  "Breakfast for a hundred",
  "Climb the eastern mushrooms and catch the hanging bud.",
  "The hive is full of tiny amber windows. A bee offers a spoon of honey and a clean leaf.",
  4,
);
perch("forest", "cap", 14, -7.97, 11.52, 2.01);
perch("forest", "branch", 10, -12, 16.36, 3.22, 3);
perch("forest", "cap", 7.05, -14.83, 16.77, 1.93);
perch("forest", "leaf", 5, -12.86, 22.18, 1.73);
perch("forest", "leaf", -16, 7.83, 10.31, 2.18, 1);
perch("forest", "leaf", -20, 10.24, 11.26, 2.03, 1);
perch("forest", "branch", -24.45, 11.14, 12.28, 3.12);
prize(
  "forest",
  "swingseat",
  -24.45,
  11.14,
  12.28,
  "Mossbell’s reading nook",
  "Take the small leaves west from the first treehouse.",
  "There’s a pressed fern on the last page. Its shadow looks exactly like a little forest.",
  4,
);
prize(
  "forest",
  "hollow",
  -5.86,
  -4.36,
  0,
  "The root cellar",
  "Slip between the roots on the shady side of the great tree.",
  "Inside a tiny cupboard are three acorns, a bent key and a very small pair of socks.",
);
perch("forest", "branch", -21, -14, 6.18, 3.41);
prize(
  "forest",
  "garden",
  -21,
  -14,
  6.18,
  "Seed vault",
  "Grow a Spring Bloom at the green rosette under the western seed vault.",
  "All the seeds have tiny wings. They take off one by one, circling Caelumbra on the way to a new home.",
  4,
  "challenge",
);

// Cinder. A moving lava table fills the depression. The nearest stones are
// low enough to touch on foot, and the three cold chimneys reach a high shelf.
loop("fire", "scoria", [
  [0, 38, 0],
  [0, 29, 0],
  [0, 25, 0],
  [-5, 24, 0],
  [-10, 23],
  [-16, 20],
  [-20, 17, 2],
  [-23, 11, 0],
  [-24, 4, 0],
  [-24, -3, 0],
  [-18.5, -13.3],
  [-18, -17],
  [-12, -22, 2],
  [-5, -24],
  [2, -25],
  [9, -24, 2],
  [16, -20],
  [20, -15],
  [21.5, -11.77],
  [25, 0, 0],
  [24, 8, 0],
  [21, 14, 0],
  [17, 19],
  [11, 22],
  [6, 24, 0],
]);
export const braziers = [
  [-12, 8],
  [-2, -14],
  [13, 6],
].map(([x, z]) => at("fire", x, z, 0.85));
export const ventsOfFire = [
  [0, 16.8],
  [-16.2, -6.35],
  [17, -4.5],
].map(([x, z]) => at("fire", x, z, 0.28));
for (const [x, z, h, r, t] of [
  [-7, 13, 1.52, 2.47, 0],
  [-12, 8, 0.98, 2.94, -1],
  [-14, 2, 1.91, 2.29, 0],
  [-12, -4, 2.8, 2.52, 1],
  [-9, -10, 2.03, 2.76, 0],
  [-2, -14, 0.96, 3.05, -1],
  [5, -13, 1.74, 2.4, 0],
  [11, -10, 2.34, 2.77, 1],
  [13, -5, 1.67, 2.1, 0],
  [13, 6, 0.98, 2.9, -1],
  [10, 12, 1.83, 2.47, 0],
  [5, 15, 2.67, 2.29, 2],
])
  perch("fire", "basalt", x, z, h, r, t);
perch("fire", "basalt", 0, 0, 4.74, 4.6);
prize(
  "fire",
  "kiln",
  0,
  0,
  4.74,
  "A heart of coal",
  "Cinder Dash through all three coal baskets. The black chimney at the centre holds the prize.",
  "Three pipes sing together. Deep below, the mountain hums in reply.",
  5,
  "challenge",
);
export const chimneys = [
  [-6, 6, 2.1],
  [0.2, 8.1, 3.31],
  [6, 6, 4.42],
].map(([x, z, h]) => perch("fire", "cold", x, z, h, 2.45));
prize(
  "fire",
  "quench",
  6,
  6,
  4.42,
  "Obsidian lace",
  "Cool the three orange chimneys with Tidal Dash or Cold Snap. Black glass holds a memory of water.",
  "The stone has set in the shape of a wave. In its crest is the mark of Nymara’s hand.",
  4,
  "challenge",
);
perch("fire", "basalt", -21, -8, 4.68, 3.35, 2);
perch("fire", "basalt", -23.6, -12.23, 7.42, 2.51, 2);
perch("fire", "basalt", -26.17, -16.42, 9.65, 3.16);
prize(
  "fire",
  "furnace",
  -26.17,
  -16.42,
  9.65,
  "Up the flue",
  "Look for the white steam in the west when the lava falls.",
  "A soot-covered kettle. Its lid rattles to the rhythm of the rising lava.",
  4,
);
perch("fire", "basalt", 21, -4.84, 5.47, 3.23, 3);
perch("fire", "basalt", 24.93, -7.21, 11.26, 3.08);
prize(
  "fire",
  "sulfur",
  24.93,
  -7.21,
  11.26,
  "Hot air mail",
  "Ride the eastern vent and Flare to the high shelf.",
  "A paper aeroplane sits on the updraft. Someone has written ‘For Skell’ on the wing.",
  4,
  "challenge",
);
prize(
  "fire",
  "geode",
  9.6,
  -31.66,
  0,
  "The last hot spring",
  "Look behind the northern ridge and strike the split rock.",
  "Inside, the last bath of the day is still warm. A very small towel is folded beside it.",
  3,
  "pound",
);

// Mirrorfrost. The arches have enough turning radius for a full-speed
// skate. Off the circuit, three adjustable mirrors light the post office.
export const arches = [
  [-9, 22],
  [-21, 13],
  [-25, -3],
  [-17, -19],
  [0, -25],
  [19, -17],
  [25, 0],
  [19, 15],
  [8, 22],
].map(([x, z]) => at("ice", x, z));
for (let i = 0; i < arches.length; i++) {
  const pos = arches[i].clone().setLength(arches[i].length() + 0.87);
  fieldGems.push({ id: "post-" + i, region: "ice", pos, tier: i === 8 ? 3 : i % 2 ? 1 : 2 });
}
export const mirrors = [
  [-8, 6],
  [-8, -7],
  [7, -7],
].map(([x, z]) => at("ice", x, z));
export const beamEnds = [at("ice", -2.4, 6), ...mirrors, at("ice", 7, 5.5)];
prize(
  "ice",
  "mail",
  6,
  28,
  0,
  "Express delivery",
  "Keep skating from the striped pole through all nine blue arches, in order. Release to brake or start again.",
  "Skell stamps the letter. The address reads ‘Caelumbra, wherever the wind carries you’.",
  5,
  "challenge",
);
prize(
  "ice",
  "mirror",
  7,
  5.5,
  0,
  "Letters in light",
  "Turn the three mirrors on the rink. Aim each beam at the next mirror, then at the silver letter box.",
  "For a moment the frozen surface reflects the sky from the night of Jamference.",
  4,
  "challenge",
);
loop("ice", "snow", [
  [0, 38, 0],
  [0, 27, 0],
  [-5, 24, 0],
  [0, 20],
  [0, 16],
  [0, 12],
  [0, 8, 2],
  [-3, -1],
  [-12, -9],
  [22, -23, 2],
  [12, -29],
  [5, -32],
  [-6, -32],
  [-13, -32, 2],
  [-22, -25, 1],
  [-26, -19],
  [-31, 5],
  [30, 7],
  [25, 24],
  [19, 28, 2],
]);
perch("ice", "floe", -29, 11, 1.01, 2.14, 1);
perch("ice", "floe", -31.9, 14.7, 2.18, 2.14, 2);
perch("ice", "floe", -30.65, 19.21, 3.34, 2.05, 1);
perch("ice", "floe", -27.45, 22.81, 4.45, 2.29, 3);
perch("ice", "floe", -23.05, 25.1, 5.57, 3.31);
prize(
  "ice",
  "icehouse",
  -23.05,
  25.1,
  5.57,
  "The upside-down lighthouse",
  "Leap across the western ice shelves to where the beacon points down.",
  "The light has been guiding the fish. One flashes a greeting in return.",
  4,
);
prize(
  "ice",
  "snowglobe",
  -2,
  -15.3,
  0,
  "A snow day",
  "Send a Cold Snap through the fountain inside the rink.",
  "A snow globe, with a tiny Caelumbra standing beneath falling stars.",
  4,
  "challenge",
);

// Starfall. Each anchor is high enough that the lowest tangent clears
// the basin. The secret path is visible only under Starlight.
export const suns = [
  hook("star", "northSun", -8, 11, 7.52),
  hook("star", "eastSun", -9, -8, 8.25),
  hook("star", "westSun", 10, -5.9, 8.31),
];
loop("star", "stardust", [
  [0, 31],
  [0, 21, 2],
  [-4, 17],
  [-10, 12, 3],
  [-13, 5],
  [-11, -1],
  [-10, -8, 3],
  [-4, -12],
  [3, -12],
  [10, -7.5, 3],
  [14, -1],
  [12, 6, 2],
  [7, 11],
  [-17, 19],
  [19, 18],
  [22, 11],
  [23, 4],
  [-21, -13],
  [-18, -19, 3],
  [-13, -22],
  [-7, -25],
  [-1, -26, 2],
]);
perch("star", "gemstone", 0, 0, 1.17, 3.91);
prize(
  "star",
  "constellation",
  0,
  0,
  1.17,
  "A little gravity",
  "Hold Orbit for at least a quarter turn around each of the three little suns.",
  "The three suns draw a drop against the night. Orra points to a fourth light over the hill where you woke.",
  5,
  "challenge",
);
for (const [x, z, h, t] of [
  [13, -15, 1.2, 2],
  [16, -18.5, 2.33, 1],
  [19.6, -21.6, 3.43, 2],
  [18.3, -25.91, 4.55, 1],
  [14.51, -28.15, 5.64, 3],
])
  perch("star", "night", x, z, h, 2.18, t);
perch("star", "gemstone", 9.77, -27.71, 6.73, 3.12);
prize(
  "star",
  "afterglow",
  9.77,
  -27.71,
  6.73,
  "The invisible staircase",
  "Use Starlight at the crescent on the north rim. Follow the glittering steps.",
  "One step is still warm. Someone else came looking for the first spark.",
  4,
  "challenge",
);
perch("star", "gemstone", -19, 3, 8.2, 3.36);
prize(
  "star",
  "meteor",
  -19,
  3,
  8.2,
  "A stone that never fell",
  "Release an Orbit as you rise. Look west of the first sun.",
  "The little stone thinks your curl is a very fine orbit indeed.",
  4,
);
prize(
  "star",
  "almanac",
  23,
  -10,
  0,
  "Between two charts",
  "The astronomers in Wingdian Heights have a matching star chart. Compare the two.",
  "The map from the sky city fits inside the old stone frame. Both maps leave a space the size of a drop.",
  4,
  "challenge",
);
export const homeSun = hook("meadow", "homeSun", -29, 9, 7.9);
perch("meadow", "gemstone", -38, 7, 10.21, 3.26);
prize(
  "meadow",
  "homecoming",
  -38,
  7,
  10.21,
  "The loose thread",
  "Return to the hill with Star. Orbit the little sun west of the stone arch to reach the floating island.",
  "A soft thread stitches the sky to the grass. It feels just like the curl on top of your head.",
  5,
  "challenge",
);

// The exposed hills at the two village entrances have their own routes.
// Leave the original blue boarding circle and mine forecourt clear.
export const kites = [
  [-8, 12, 1.19],
  [-12, 9, 2.36],
  [-16, 6, 3.51],
  [-17, 1.5, 4.66],
  [-16, -3, 5.81],
  [-13, -7, 6.96],
  [-9, -10, 8.11],
].map(([x, z, h], i) => perch("highlands", "kite", x, z, h, i === 6 ? 2.74 : 2.13, i === 6 ? -1 : i % 2 ? 1 : 0));
prize(
  "highlands",
  "kite",
  -9,
  -10,
  8.11,
  "A string of good luck",
  "Land on each of the three striped kites. A broken string starts by the red pennant.",
  "From the last kite you can see the path of the cloud city’s shadow. Zephyr has tied a wish to its string.",
  4,
  "challenge",
);
prize(
  "highlands",
  "windsock",
  14,
  -11,
  0,
  "Pocket weather",
  "Follow the orange grass behind the windmills.",
  "One bright morning, folded into a square. Unfold it on the next rainy day.",
);
loop("highlands", "pennant", [
  [-4, 19],
  [-6, 16],
  [3, 20, 0],
  [6, 16, 0],
  [9, 11],
  [13, 7],
  [17, 1],
  [16, -5, 2],
  [18, -13],
  [11, -17, 2],
  [4, -18],
  [-2, -17, 2],
]);
export const valves = [
  [-12, 9],
  [-17, -2],
  [-8, -13],
].map(([x, z]) => at("copper", x, z));
loop("copper", "pipe", [
  [3, 19],
  [5, 15],
  [10, 12],
  [15, 6],
  [16, 0, 2],
  [15, -6],
  [11, -12],
  [6, -16, 2],
  [0, -17],
  [-4, -16],
  [-14, -9],
  [-15, 4, 2],
  [-9, 13],
  [-5, 18],
]);
prize(
  "copper",
  "pressure",
  -19,
  7,
  0,
  "Full steam ahead",
  "Jump and land on each copper piston while its green band is high. A bad beat only resets that piston.",
  "The last pipe hisses and the lift bell rings. The miners cheer through the speaking tube.",
  4,
  "challenge",
);
prize(
  "copper",
  "strata",
  18,
  12,
  0,
  "Fossil of a footprint",
  "Dig by the exposed copper seam on the eastern terrace.",
  "A small round heel-print, next to the print of an enormous toe.",
  3,
  "dig",
);

// Each old beacon leads to a different fairground. The cups test landing
// control, the bells remember a tune, the wind track tests sprinting, and
// the sundial asks for a change of light.
export const cups = [
  [-6, 9, 1.17],
  [-10, 6, 2.31],
  [-11, 1, 3.47],
  [-8, -3, 4.62],
  [-4, -6, 5.79],
  [1, -8, 6.94],
  [6, -7, 8.11],
].map(([x, z, h], i) => perch("picnic", "cup", x, z, h, i === 6 ? 2.94 : 2.27, i === 6 ? -1 : i === 5 ? 3 : 1));
prize(
  "picnic",
  "tea",
  6,
  -7,
  8.11,
  "Tea for two",
  "Fill all six floating cups by landing on them, then leap to the high saucer.",
  "The host pours a cup for you, one for the wind, and a third for whoever comes next.",
  4,
  "challenge",
);
export const bells = [
  [-8, 0],
  [0, -6],
  [8, 0],
].map(([x, z]) => at("bells", x, z));
prize(
  "bells",
  "carillon",
  -1.5,
  9.5,
  0,
  "One tune, three islands",
  "Listen at the chest. Play the pattern by stepping on the bells’ gold pedals.",
  "For one brief second, all three notes arrive at the starting hill together.",
  4,
  "challenge",
);
export const gustGates = [
  [-7, 10],
  [-11, 2],
  [-6, -8],
  [4, -10],
  [11, -3],
  [9, 7],
  [1, 12],
].map(([x, z]) => at("whistle", x, z));
prize(
  "whistle",
  "crosswind",
  0,
  0,
  0,
  "The wind’s shortcut",
  "Start at the striped green arch. Run the seven gates in order before the wind dies.",
  "At last the wind catches its breath. It gives you a small, perfect whistle.",
  4,
  "challenge",
);
export const dial = [
  [-8, 0],
  [-3.2, -7.45],
  [8, 0],
  [3.2, 7.45],
].map(([x, z]) => at("morning", x, z));
prize(
  "morning",
  "sunrise",
  0,
  0,
  0,
  "A day in two steps",
  "Light the rising sun by day and the crescent by night. Step on the clock pads to turn time.",
  "The sundial points beyond morning, straight towards a violet bowl of stars.",
  4,
  "challenge",
);
for (const [i, site] of (["picnic", "bells", "whistle", "morning"] as const).entries()) {
  const [x, z] = [
    [9, 6],
    [-9, -9],
    [11, -9],
    [10, -8],
  ][i];
  prize(
    site,
    "parcel" + i,
    x,
    z,
    0,
    ["Tucked in the blanket", "The silent bell", "A bottled breeze", "Last night’s star"][i],
    [
      "There’s a fold in the picnic rug by the orchard.",
      "Under the golden leaves behind the lowest bell.",
      "Check behind the spinning mill.",
      "Look beside the peach trees east of the sundial.",
    ][i],
    [
      "A recipe for cloud jam, written in tiny cursive.",
      "The still bell is home to a sleeping caterpillar.",
      "The bottle is empty. A warm breeze tugs at Caelumbra’s hat.",
      "A star small enough to slip into a pocket.",
    ][i],
    3,
  );
  loop(site, "fair" + i, [
    [-4, 13],
    [6, 13],
    [13, 3],
    [i === 2 ? 11.25 : 13, -4],
    [i === 0 ? 3.43 : 6, i === 0 ? -9.85 : -12, 2],
    [-2, -13],
    [-12, -7],
    [-13, 3, 2],
  ]);
}
prize(
  "star",
  "northlight",
  -9,
  22,
  0,
  "The far side of morning",
  "Light every golden beacon and bring the forest, fire, ice and star relics to the old telescope.",
  "Seven colours lean into one. For a heartbeat, Jamference is here again. Then the whole sky smiles back.",
  5,
  "challenge",
);
export const finaleKeys = ["beacon0", "beacon1", "beacon2", "beacon3", "canopy", "kiln", "mail", "constellation"];

export const goals = {
  canopy: 7,
  kiln: 7,
  quench: 7,
  garden: 1,
  sulfur: 1,
  mail: 1,
  mirror: 1,
  snowglobe: 1,
  constellation: 7,
  afterglow: 1,
  homecoming: 1,
  kite: 7,
  pressure: 7,
  tea: 63,
  carillon: 1,
  crosswind: 1,
  sunrise: 3,
};
export type Task = keyof typeof goals;
export const taskKeys = Object.keys(goals) as Task[];
export const taskTreasures = Object.fromEntries(
  fieldSecrets.filter((s) => s.needs === "challenge").map((s) => [s.id, s]),
) as Record<Task | "northlight" | "almanac", Secret>;
export const chimePattern = [0, 2, 1, 0];
export const pressurePeriod = 2.52;
export function openValve(clock: number, i: number) {
  return (clock + i * 0.84) % pressurePeriod < 1.32;
}
export function magmaLevel(clock: number) {
  return 0.24 + 2.08 * T.MathUtils.smootherstep(Math.sin(clock * 0.62), -0.71, 0.84);
}
export const kettleTime = 7;
export const footholds = perches.filter((p) => p.kind === "cap" || p.kind === "leaf" || p.kind === "branch");
export const seedPatch = at("forest", -21, -14);
export const fountain = at("ice", -2, -15.3);
export const crescent = at("star", 10, -12);

// Every named place on the globe can be selected with a pad, a tap or a
// pointer. The four islands keep their shared Far Shores badge and save IDs.
import type * as T from "three";
import { clues, mentors, beacons, point, pickups, secrets, titles, type Region, type Secret } from "./atlas";
import { goals, finaleKeys, type Task } from "./excursions";
import { provinces, type Climate } from "./climate";
import { islandSites } from "./world";
import type { Progress } from "./progress";

export type Place = Climate | "sky" | "cave";
const shoreClues = {
  picnic: "Above the gingham blanket, someone has laid a tea table for the clouds.",
  bells: "Listen for three pitches. The gold pedals turn the island into an instrument.",
  whistle: "A fair wind curls around the cape. Chase the flags before it dies away.",
  morning: "A day lasts as long as you like here. Look for two dials in the garden.",
};
// The same local trick works on repeated silhouettes right out to the
// edge of the district. Reveal it with the field notes, away from the run.
export const landmarkNames: Record<Climate, string> = {
  meadow: "Giant daisy",
  sea: "Coral fan",
  highlands: "Pennant",
  copper: "Copper drum",
  forest: "Mushroom",
  fire: "Chimney",
  ice: "Ice crystals",
  star: "Little sun",
  picnic: "Berry bush",
  bells: "Bellflowers",
  whistle: "Plume rock",
  morning: "Sundial",
};
const trailTip: Record<Place, string> = {
  meadow: "Stand on a giant daisy and jump for a little extra height.",
  sea: "Swim through the red coral fans beyond the gardens to catch a fast current.",
  highlands: "Try Air by a red pennant on a stone tower. The wind will hold you up.",
  copper: "Learn Ground Pound from Mica. Slam onto the round top of a copper drum to bounce.",
  sky: "Hold Jump to float on a rising current. Wind Dash once you’re clear of the rooftops.",
  cave: "The gold line leads to the dig face. Talk to Mother Ore to spend your ore.",
  forest: "The small red and yellow caps out in the wood bounce you just like the ones in the village.",
  fire: "In Fire form, jump from the glowing centre of a chimney for a high launch.",
  ice: "Skate close to the blue crystals on the floating ice to pick up speed.",
  star: "The little suns above the purple spires work as swings, too. Let go on the way up.",
  picnic: "Look for a heart above a ripe berry bush when you’re hurt. Brush past to heal.",
  bells: "The yellow bellflowers on the hills sing as you run by. Each cluster plays one note.",
  whistle: "Take a running jump off a rock with white plumes to catch a tailwind.",
  morning: "Cast Starlight beside a pink sundial out on the hills to switch between day and night.",
};
export const shoreNames = Object.keys(shoreClues) as (keyof typeof shoreClues)[];
export function locality(region: Region, up: T.Vector3): Place {
  if (region !== "wild") return region;
  // A stone right on a mainland border can round to the other climate
  // when normalised again. Keep it on the closest of the four islands.
  let nearest = 0;
  for (let i = 1; i < islandSites.length; i++)
    if (up.dot(islandSites[i].dir) > up.dot(islandSites[nearest].dir)) nearest = i;
  return shoreNames[nearest];
}
function stop(key: Place, pos: T.Vector3, stamp: string) {
  const island = shoreNames.findIndex((k) => k === key);
  const region = key === "sky" || key === "cave" ? key : provinces[key];
  const id = island < 0 ? "loc-" + key : "isle-" + island;
  const clue = island < 0 ? clues[region] : shoreClues[shoreNames[island]];
  const notes = secrets.filter((s) => locality(s.region, s.pos) === key);
  const stones = pickups.filter((g) => locality(g.region, g.pos) === key);
  return { key, id, pos, stamp, region, island, name: titles[key], clue, trick: trailTip[key], notes, stones };
}
export const destinations = [
  stop("meadow", point("meadow", 0, 0), "sun"),
  stop("sea", mentors.water, "water"),
  stop("highlands", point("highlands", -5, 15), "kite"),
  stop("copper", point("copper", -5, 15), "rock"),
  stop("sky", mentors.air, "wings"),
  stop("cave", mentors.rock, "lamp"),
  stop("forest", mentors.forest, "forest"),
  stop("fire", mentors.fire, "fire"),
  stop("ice", mentors.ice, "ice"),
  stop("star", mentors.star, "star"),
  ...shoreNames.map((key, i) => stop(key, beacons[i], ["cup", "bell", "air", "moon"][i])),
];
export type Destination = (typeof destinations)[number];
export function nearestChapter(region: Region, up: T.Vector3) {
  const k = locality(region, up);
  return destinations.find((p) => p.key === k)!;
}
// A destination is a subset of a saved region. Deriving the counts from
// stable find IDs keeps old badges and merged backups intact.
export function tally(progress: Progress, stop: Destination) {
  let loose = 0,
    secrets = 0;
  for (const g of stop.stones) if (progress.found.has(g.id)) loose++;
  for (const s of stop.notes) if (progress.found.has(s.id)) secrets++;
  const left = stop.stones.length - loose;
  return {
    loose,
    secrets,
    left,
    compass: left * 4 <= stop.stones.length,
    complete: !left && secrets === stop.notes.length,
  };
}
export function findStop(id: string) {
  return destinations.find((p) => p.id === id);
}
export function puzzles(place: Destination) {
  // Treasure chests, parcels and other hiding places stay off the globe.
  return place.notes.filter(
    (s) =>
      s.needs === "wonder" ||
      s.needs === "challenge" ||
      ["foot", "rings", "race", "star", "dig", "fish"].includes(s.id),
  );
}
function count(n: number) {
  let total = 0;
  for (; n; n >>= 1) total += n & 1;
  return total;
}
export function taskNote(progress: Progress, s: Secret) {
  if (progress.found.has(s.id)) return "Collected";
  if (s.id === "northlight") {
    const lit = finaleKeys.filter((k) => progress.found.has(k)).length;
    return lit === finaleKeys.length ? "Ready to collect" : lit + " / " + finaleKeys.length + " lights";
  }
  if (s.id === "almanac") return progress.found.has("star") ? "Ready to collect" : "Needs the sky chart";
  if (s.id === "star")
    return progress.data.stars === 7 ? "Ready to collect" : count(progress.data.stars) + " / 3 stars";
  if (s.id in goals) {
    const task = s.id as Task;
    if (progress.solved(task)) return "Ready to collect";
    const total = count(goals[task]);
    if (total > 1) return count(progress.data.marks[task] || 0) + " / " + total;
  }
  return "Guide me";
}

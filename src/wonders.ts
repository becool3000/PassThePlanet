// Each climate hides a larger-than-life object well away from its settlement.
// A successful trick itself counts. No separate key, new currency or order.
import type { Pickup, Secret } from "./atlas";
import type { Anchor } from "./tethers";
import type { Motion } from "./motion";
import { provinces, type Climate } from "./climate";
import { arcPoint, climateAt, height, hideaways, outside, R, terrainSites } from "./world";

export const sailBud: Anchor = {
  kind: "forest",
  id: "sailbud",
  pos: hideaways.whistle.anchor.clone().setLength(R + hideaways.whistle.floor + 10.25),
};

type Test = (move: Motion, rise: number, night: boolean) => boolean;
type Riddle = [string, string, string, string, Test];
const pulse = (m: Motion, kind: Motion["pulseKind"]) => m.pulseKind === kind && m.pulse > 0.87;
const riddles: Record<Climate, Riddle> = {
  meadow: [
    "One wish left",
    "Reach the last seed",
    "Find a dandelion taller than a house. Use Spring Bloom on the green rosette to catch the last seed.",
    "It has two tiny boots and a suitcase. You wish it a good journey.",
    (m, h) => pulse(m, "forest") && h > 3.52,
  ],
  sea: [
    "The deep choir",
    "Wake the whale",
    "Dive between the white ribs under the two coral spires. Call with an Echo Pulse close to the sand.",
    "The song travels down your toes. From very far away, a calf sings the next part.",
    (m, h) => m.swimming && h < 2.26 && pulse(m, "water"),
  ],
  highlands: [
    "Weather vane",
    "Start the wind",
    "Leap into the big white cloud ring and Wind Dash through its centre before you land.",
    "One little raincloud falls out. It has been spinning around in there since Tuesday.",
    (m, h) => m.dash && m.boost > 0 && m.form === "air" && !m.grounded && h > 1.11 && h < 3.92,
  ],
  copper: [
    "Hot wheels",
    "Stoke the furnace",
    "The old copper engine has run out of coal. Cinder Dash through the arch between its wheels.",
    "A whistle, a puff, and the smell of toast. It was a breakfast train!",
    (m, h) => m.dash && m.boost > 0 && m.form === "fire" && h < 1.92,
  ],
  forest: [
    "A drop of summer",
    "Save a drop of honey",
    "Stand beneath the striped hive. Catch the honey with Cold Snap before it soaks into the moss.",
    "Inside the amber is a little green leaf. You remember growing that one.",
    (m, h) => m.grounded && pulse(m, "ice"),
  ],
  fire: [
    "Black glass",
    "Crack the lava glass",
    "Follow the orange tips under the sea. Tidal Dash through the red eye at the foot of the black spires.",
    "You find a grain of sand that used to be part of a mountain. It still feels warm.",
    (m, h) => m.swimming && m.dash && m.boost > 0 && m.form === "water" && h < 3.2,
  ],
  ice: [
    "The thaw bell",
    "Melt the clapper",
    "Jump between the twin icicles, then use Flare near the top of your jump to reach the frozen bell.",
    "The bell rings once. Spring pokes its head above the snow, looks around, and goes back to bed.",
    (m, h) => pulse(m, "fire") && h > 4.76,
  ],
  star: [
    "The far side",
    "Find the moon’s shadow",
    "Burrow into the dark circle under the crescent moon at night. Examine the crater to wait for moonrise.",
    "The moon has been sewing silver linings onto clouds. A spare thimble fits you perfectly.",
    (m, h, night) => night && m.burrow > 0 && h < 0.4,
  ],
  picnic: [
    "Sugar rush",
    "Skate under the biscuit",
    "Build up speed over the water on Rime Skates. Pass under the frosted biscuit at full tilt.",
    "You shear off a curl of icing. The fish below are delighted.",
    (m, h) => m.skating && m.grounded && m.horizontal.lengthSq() > 14 * 14,
  ],
  bells: [
    "The fourth note",
    "Play the buried drum",
    "The bronze drums are listening. Stand on the drumskin between them and play a Tremor.",
    "There’s a fourth drum underground. A family of moles is practising for the festival.",
    (m, h) => m.grounded && pulse(m, "rock"),
  ],
  whistle: [
    "A sailor’s knot",
    "Untie the sail",
    "A ship has taken root on the cape. Hold Vine Sling to reach the gold bud at the top of its sail.",
    "A sail catches the wind for the first time in years. The whole hill leans towards the sea.",
    (m, h) => m.tether.hook === sailBud && h > 8.35,
  ],
  morning: [
    "Five more minutes",
    "Tuck in the sun",
    "Give the sleepy sun a patch of night with Starlight in daylight. Examine its pillow to wait for dawn.",
    "The sun rolls over and asks you to wake it yesterday. Time is funny on this shore.",
    (m, h, night) => !night && pulse(m, "star") && h < 1.63,
  ],
};

export type Wonder = Secret & { key: Climate; prompt: string; test: Test };
export const wonders: Wonder[] = (Object.keys(riddles) as Climate[]).map((key) => {
  const [title, prompt, hint, text, test] = riddles[key];
  const { dir, floor } = hideaways[key];
  const lift = key === "picnic" ? 0 : floor + (key === "fire" ? 1.24 : 0);
  return {
    id: "wonder-" + key,
    key,
    region: provinces[key],
    title,
    prompt,
    hint,
    text,
    test,
    needs: "wonder",
    reward: "relic",
    tier: 4,
    pos: dir.clone().multiplyScalar(R + lift),
  };
});
const byId = new Map(wonders.map((w) => [w.id, w]));
export const riddle = (s: Secret) => byId.get(s.id)!;
export function waitForLight(s: Secret, night: boolean) {
  const key = riddle(s).key;
  return (key === "star" && !night) || (key === "morning" && night);
}
export function promptForWonder(s: Secret, night: boolean) {
  if (waitForLight(s, night)) return night ? "Wait for sunrise" : "Wait for moonrise";
  return riddle(s).prompt;
}

// A long vertical trick stays inside the same target column all the way
// up. Keep the ground hint and the arrival radius independent of its height.
export function wonderDistance(s: Secret, distance2: number, altitude: number) {
  const rise = altitude - (s.pos.length() - R);
  if (rise < -0.67 || rise > 10.6) return distance2;
  const key = riddle(s).key;
  const high = key === "meadow" || key === "ice" || key === "whistle" ? 10.6 : key === "highlands" ? 4.2 : 0;
  return rise <= high ? Math.max(0, distance2 - rise * rise) : distance2;
}

// Each trail is pegged to an existing crossing. Both ends of a trail can
// be found without opening a menu. The last stone sits one clearing away.
const fork: Record<Climate, string> = {
  meadow: "meadow-copper-6",
  sea: "sea-forest-5",
  highlands: "highlands-morning-5",
  copper: "copper-fire-5",
  forest: "forest-morning-5",
  fire: "highlands-fire-12",
  ice: "whistle-ice-12",
  star: "forest-star-11",
  picnic: "bells-ice-9",
  bells: "bells-whistle-7",
  whistle: "forest-whistle-5",
  morning: "highlands-morning-13",
};
export function sideTrails(items: Pickup[]) {
  for (const { key } of wonders) {
    const { dir } = hideaways[key];
    const start = items
      .find((g) => g.id === "road-" + fork[key])!
      .pos.clone()
      .normalize();
    const n = Math.ceil((R * start.angleTo(dir)) / 25);
    for (let i = 0; i < n - 1; i++) {
      const p = arcPoint(start, dir, (i + 0.67) / n);
      items.push({
        id: "trail-" + key + "-" + i,
        region: provinces[climateAt(p)],
        pos: outside(p, height(p) < -0.15 ? 0.646 : 0.91),
        tier: i === n - 2 ? 3 : 2,
      });
      terrainSites.push({ dir: p, extent: 3.9 });
    }
  }
}

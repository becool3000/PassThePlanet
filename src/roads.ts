// Great-circle crossings connect the settlements, not just the starting hill.
// The same lines drive the map, gem chains and the coastal waymarkers.
import * as T from "three";
import type { Pickup } from "./atlas";
import { provinces, type Climate } from "./climate";
import {
  arcPoint,
  climateAt,
  direction,
  districts,
  fairgrounds,
  height,
  islandSites,
  outside,
  R,
  terrainSites,
} from "./world";

export const roadEnds = {
  meadow: direction(0, 0),
  sea: direction(-5, -81),
  highlands: districts.highlands.dir,
  copper: districts.copper.dir,
  forest: districts.forest.dir,
  fire: districts.fire.dir,
  ice: districts.ice.dir,
  star: districts.star.dir,
  picnic: islandSites[0].dir,
  bells: islandSites[1].dir,
  whistle: islandSites[2].dir,
  morning: islandSites[3].dir,
};
export const connections: [Climate, Climate][] = [
  ["meadow", "highlands"],
  ["meadow", "copper"],
  ["meadow", "forest"],
  ["meadow", "whistle"],
  ["sea", "highlands"],
  ["sea", "forest"],
  ["highlands", "fire"],
  ["highlands", "morning"],
  ["forest", "morning"],
  ["forest", "whistle"],
  ["forest", "star"],
  ["copper", "bells"],
  ["copper", "fire"],
  ["copper", "whistle"],
  ["fire", "picnic"],
  ["fire", "bells"],
  ["bells", "whistle"],
  ["bells", "ice"],
  ["whistle", "ice"],
  ["morning", "star"],
  ["morning", "picnic"],
  ["picnic", "ice"],
  ["star", "ice"],
  ["picnic", "star"],
];
const gems: Record<Climate, number> = {
  meadow: 0,
  sea: 2,
  highlands: 0,
  copper: 1,
  forest: 1,
  fire: 0,
  ice: 2,
  star: 3,
  picnic: 0,
  bells: 1,
  whistle: 2,
  morning: 3,
};
const guides: T.Vector3[] = [];
export const milestones: { pos: T.Vector3; forward: T.Vector3; zone: Climate; wet: boolean; speed: boolean }[] =
  [];
const bases = Object.values(districts);
const games = Object.values(fairgrounds);
function occupied(n: T.Vector3) {
  return (
    n.y > Math.cos(52 / R) ||
    bases.some((s) => s.dir.angleTo(n) * R < s.flat - 2) ||
    games.some((s) => s.dir.angleTo(n) * R < 18) ||
    islandSites.some((s) => s.dir.angleTo(n) * R < 12)
  );
}
function safe(pos: T.Vector3) {
  return guides.every((other) => pos.distanceToSquared(other) > 4.25 ** 2);
}

export function roadStones(pickups: Pickup[]) {
  for (const item of pickups) guides.push(item.pos);
  function leg(a: T.Vector3, b: T.Vector3, label: string, tier: number, spacing: number, spur = false) {
    const normal = new T.Vector3().crossVectors(a, b).normalize();
    const intervals = Math.ceil((R * a.angleTo(b)) / spacing);
    for (let i = 1; i < intervals; i++) {
      const n = arcPoint(a, b, i / intervals);
      if (!spur && occupied(n)) continue;
      const zone = climateAt(n),
        wet = height(n) < -0.15;
      const pos = outside(n, wet ? 0.646 : 0.91);
      if (!safe(pos)) continue;
      const t = i % 6 === 0 ? Math.min(tier + 1, 3) : tier;
      const region = provinces[zone];
      pickups.push({ id: "road-" + label + "-" + i, pos, region, tier: t });
      guides.push(pos);
      terrainSites.push({ dir: n, extent: 3.9 });
      if (spur || i % 2 === 1) {
        // A pair of chimes beside the trail. On a long strait the buoy
        // becomes a two-way speed gate centred on the swimming line.
        const forward = new T.Vector3().crossVectors(normal, n).normalize();
        const speed = wet && height(n) < -1.65;
        const beside = n
          .clone()
          .addScaledVector(normal, ((i % 4 === 1 ? -1 : 1) * 2.58) / R)
          .normalize();
        const site = speed ? n : beside;
        const base = outside(site);
        if (speed || safeProp(base)) milestones.push({ pos: base, forward, zone, wet: height(site) < 0, speed });
      }
    }
  }
  const safeProp = (p: T.Vector3) => guides.every((q) => q.distanceToSquared(p) > 1.62 ** 2);
  for (const [from, to] of connections)
    leg(
      roadEnds[from],
      roadEnds[to],
      from + "-" + to,
      gems[to],
      from === "meadow" ? 14 : from === "sea" ? 17 : 24.5,
    );
  Object.entries(fairgrounds).forEach(([name, site], i) => {
    leg(islandSites[i].dir, site.dir, "camp-" + name, i % 3, 7.5, true);
  });
  // Some of the later crossings approach the early mileposts from behind.
  for (let i = milestones.length - 1; i >= 0; i--) {
    const item = milestones[i];
    if (!item.speed && !safeProp(item.pos)) milestones.splice(i, 1);
  }
}

import * as T from "three";
import { adrift, borderAt, beyond, breadth, layFaults, order, outlook, sideOf, tornGLSL } from "./faults";
import { blightUniforms, drainAt, drainedGLSL, witherGLSL, witherTone } from "./blight";
import { dabGLSL } from "./cel";
import { clearView, randomStream } from "./models";
import { horizon, silhouettes } from "./horizon";
import { forestLayers } from "./orchard";
import { CONFIG } from "./config";
import { MOLE } from "./moleconfig";
import { soil } from "./ground";
import { skylight } from "./skylight";
import { tintTerrain, type Climate } from "./climate";
import { underside } from "./underside";
import { buildShell } from "./terrain";
import { createNoise3D } from "simplex-noise";
export const R = 282;
const noise = createNoise3D(randomStream(731));
function terrainHeight(p: T.Vector3) {
  const { x, y, z } = p;
  const n = (s: number) => noise(x * s, y * s, z * s);
  const h = 17 * n(3) + 5 * n(8) + 1.1 * n(21);
  const original = T.MathUtils.lerp(4 + 60 * z + 1.4 * n(9), h, T.MathUtils.smoothstep(1 - y, 0.002, 0.022));
  if (y < 0.9) return original;
  // Nymara's basin, just beyond the original beach. Keep the headland and
  // the Guardian's starting ridge. The trench curves right of the palace.
  const dx = (R * x) / y,
    dz = (R * z) / y;
  const bay = Math.hypot(dx + 7, dz + 48);
  const deep = Math.hypot(dx - 15, dz + 64);
  const basin = (1 - T.MathUtils.smoothstep(bay, 13, 30)) * 18;
  const trench = (1 - T.MathUtils.smoothstep(deep, 5, 23)) * 34;
  const shelf = Math.min(0, original * 0.25) + 0.65 * n(24);
  // A sharp max leaves a crease under the descent trail. Blend only where
  // the two basins overlap and taper the blend to zero at the shoreline.
  const depth = Math.max(basin, trench);
  const shoulder = Math.max(1 - T.MathUtils.smoothstep(bay, 19, 32), 1 - T.MathUtils.smoothstep(deep, 13, 31));
  if (shoulder <= 0) return original;
  const blend = depth * 0.46;
  const channel = depth === 0 ? 0 : depth + Math.max(0, blend - Math.abs(basin - trench)) ** 2 / (4 * blend);
  // Ease high land down to the rim over a wider shoulder than the trench.
  // This keeps an uphill swim from stepping several metres onto dry land.
  return Math.min(original, T.MathUtils.lerp(original, shelf, shoulder) - channel);
}
// Small level camps at the four distant beacons. Find their sites before
// grading the terrain so the same coordinates survive a save and reload.
const farShoreDirections = [
  [0.7, -0.7, 0],
  [0.5, 0.3, 0.8],
  [-1, 0.42, 0.36],
  [-0.3, -0.55, -1],
];
export const islandSites = farShoreDirections.map(([x, y, z], i) => {
  const start = new T.Vector3(x, y, z).normalize(),
    dir = start.clone();
  for (let j = 0; j < 600; j++) {
    const a = j * 2.39996,
      r = 0.017 * Math.sqrt(j + 1);
    dir
      .copy(start)
      .addScaledVector(new T.Vector3(Math.cos(a), Math.sin(a), Math.cos(3 * a)), r)
      .normalize();
    if (terrainHeight(dir) > 2 && (i > 1 || dir.distanceTo(start) * R > 7)) break;
  }
  const floor = terrainHeight(dir);
  return { dir, floor, anchor: dir.clone().multiplyScalar(R + floor) };
});

// Longitude is measured clockwise from the headland's initial view. At
// every destination local +Z points back to the headland. That frame also
// works past the equator, where the original x/R,z/R chart turns over.
const pole = new T.Vector3(0, 1, 0);
export function bearing(degrees: number, metres: number) {
  const a = (degrees * Math.PI) / 180,
    f = metres / R;
  return new T.Vector3(Math.sin(a) * Math.sin(f), Math.cos(f), -Math.cos(a) * Math.sin(f));
}
export function siteFrame(dir: T.Vector3) {
  const north = pole.clone().projectOnPlane(dir);
  if (north.lengthSq() < 1e-7) north.set(0, 0, 1).projectOnPlane(dir);
  north.normalize();
  const right = new T.Vector3().crossVectors(dir, north).normalize();
  const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right, dir, north));
  return { dir, right, back: north, q };
}
function site(dir: T.Vector3, flat: number, fade: number, floor = terrainHeight(dir)) {
  return { ...siteFrame(dir), floor, flat, fade, anchor: dir.clone().multiplyScalar(R + floor) };
}
export const districts = {
  highlands: site(new T.Vector3(...CONFIG.meet.dir).normalize(), 25, 42),
  copper: site(new T.Vector3(...MOLE.cave.dir).normalize(), 25, 42),
  forest: site(bearing(296, 277), 40, 69, 6.4),
  fire: site(bearing(96, 380), 43, 72, 8.65),
  ice: site(bearing(210, 854), 43, 79, 4.2),
  star: site(bearing(337, 696), 34, 55, 11.6),
};
export type District = keyof typeof districts;
export const districtKeys = Object.keys(districts) as District[];
const islandGame = (i: number, degrees: number, h: number) => {
  const home = islandSites[i].dir,
    angle = (degrees * Math.PI) / 180;
  const dir = chartDirection(siteFrame(home), Math.sin(angle) * 47, Math.cos(angle) * 47);
  const game = site(dir, 17.5, 38, h);
  game.back.copy(home).projectOnPlane(dir).normalize();
  game.right.crossVectors(dir, game.back).normalize();
  game.q.setFromRotationMatrix(new T.Matrix4().makeBasis(game.right, dir, game.back));
  return game;
};
export const fairgrounds = {
  picnic: islandGame(0, 85, 11.5),
  bells: islandGame(1, 49, 12),
  whistle: islandGame(2, 272, 4.7),
  morning: islandGame(3, 131, 7.1),
};
export const fields = { ...districts, ...fairgrounds };
export type Field = keyof typeof fields;
// Quiet places beyond the gem crossings. Grade only the small patch under
// each sculpture, including the seabed where a whale and a lava tube rest.
const nook = (angle: number, metres: number) => site(bearing(angle, metres), 6.4, 17);
export const hideaways = {
  meadow: nook(100.2, 124.6),
  sea: nook(343.2, 205.9),
  highlands: nook(40.5, 313),
  copper: nook(107.2, 204.7),
  forest: nook(329.7, 312.3),
  fire: nook(68.4, 408.6),
  ice: nook(201.5, 562.1),
  star: nook(282, 558.1),
  picnic: nook(126.3, 557.5),
  bells: nook(189.5, 433.8),
  whistle: nook(275.6, 408.4),
  morning: nook(37.2, 484.6),
} satisfies Record<Climate, ReturnType<typeof site>>;
const lawns = [
  ...Object.values(fields),
  ...islandSites.map((s) => site(s.dir, 7.5, 21, s.floor)),
  ...Object.values(hideaways),
];
// Where Caelumbra stands on the title, at the lip of the headland. The camera is
// low there, so the ground is drawn as finely as at a landmark.
export const knoll = new T.Vector3(0.3133, 0.9359, -0.161).normalize();
// The bare hill above the bay, where a ring of stones waits for the planet's
// heart. Its top is level, so the ring stands true and is easy to walk into.
export const summit = site(direction(43, -52), 8.4, 23, 8.9);
export const terrainSites = [
  ...lawns.map(({ dir, flat }) => ({ dir, extent: Math.max(12, flat + 3) })),
  { dir: knoll, extent: 16 },
  { dir: summit.dir, extent: 12 },
];
const climates: { dir: T.Vector3; key: Climate }[] = [
  { dir: pole, key: "meadow" },
  { dir: direction(-5, -88), key: "sea" },
  ...districtKeys.map((key) => ({ dir: districts[key].dir, key })),
  ...islandSites.map((spot, i) => ({
    dir: spot.dir,
    key: (["picnic", "bells", "whistle", "morning"] as const)[i],
  })),
];

// A spherical Voronoi partition. The coast at home follows the original
// inlet so the palace, trench and first beach remain a single district.
const previousColour = new T.Color(),
  runnerUp = new T.Color();
type Blend = { other: Climate; distance: number };
const mix: Blend = { other: "meadow", distance: 1 };
export function climateAt(p: T.Vector3, blend?: Blend): Climate {
  if (p.y > 0.963) {
    const sea = p.z < -0.056 && Math.abs(p.x) < 0.13;
    if (blend) blend.distance = 1;
    return sea ? "sea" : "meadow";
  }
  let top = -2,
    next = -2,
    id: Climate = "meadow",
    second: Climate = "meadow";
  for (let i = 0; i < climates.length; i++) {
    const node = climates[i],
      v = node.dir.dot(p);
    if (v > top) {
      second = id;
      next = top;
      id = node.key;
      top = v;
    } else if (v > next) {
      second = node.key;
      next = v;
    }
  }
  if (blend) {
    blend.other = second;
    blend.distance = top - next;
  }
  return id;
}
const earth=soil(fields,R);
const unseen = new T.Color();
// How far a place is worn down to a path, from 0 to 1.
export const worn = (p: T.Vector3) => earth(unseen, p);
function districtShade(out: T.Color, p: T.Vector3, h: number) {
  const id = climateAt(p, mix);
  if (p.y > 0.923 && h < 0) return;
  const fade = T.MathUtils.smoothstep(p.y, 0.913, 0.963);
  if (fade >= 1) return;
  previousColour.copy(out);
  tintTerrain(out, id, h);
  if (mix.distance < 0.019)
    out.lerp(tintTerrain(runnerUp, mix.other, h), 0.5 * (1 - T.MathUtils.smoothstep(mix.distance, 0, 0.019)));
  if (fade) out.lerp(previousColour, fade);
  if(h>0.3)earth(out,p);
}
// Leave a rocky lip above the highest tide. The waterline in the crater
// recedes up to three metres as steam lifts wake on the inner slope.
export const craterRadius=22.6;
function craterRim(d:number) {
  return 2.89*T.MathUtils.smoothstep(d,17.67,craterRadius)*
   (1-T.MathUtils.smoothstep(d,craterRadius,30.1));
}
const beside = new Map<object, { dir: T.Vector3; flat: number; clear: number }>();
export function height(p: T.Vector3) {
  let h = terrainHeight(p);
  if (p.y > 0.949) {
    const d = p.distanceTo(summit.dir) * R;
    return d < summit.fade ? T.MathUtils.lerp(summit.floor, h, T.MathUtils.smoothstep(d, summit.flat, summit.fade)) : h;
  }
  for (let i = 0; i < lawns.length; i++) {
    const area = lawns[i],
      d = p.distanceToSquared(area.dir);
    if (d < (area.fade / R) ** 2) {
      const dist = Math.sqrt(d) * R;
      // Taper both shoulders where neighbouring clearings meet. An early
      // return at a fade boundary would cut a vertical step into the next one.
      let keep = T.MathUtils.smoothstep(dist, area.flat, area.fade);
      // The shoulder of a rift stops short of the village green beside it.
      const near = beside.get(area);
      if (near) keep = Math.max(keep, 1 - T.MathUtils.smoothstep(p.distanceTo(near.dir) * R, near.flat, near.clear));
      h = T.MathUtils.lerp(area.floor, h, keep);
      if(area===districts.fire && dist<30.1)h+=craterRim(dist);
    }
  }
  return h;
}
// The Hollow tears the planet open on eight pieces of ground: the headland,
// one by each district and one beyond the bells. The seven far ones are levelled
// so nobody has to fight on a slope, and no tree or rock grows in any of them.
const tornGround: [ReturnType<typeof siteFrame>, number, number][] = [
  [siteFrame(direction(26, -6)), 0, 0],
  [districts.highlands, 20.5, -35.5],
  [districts.copper, -39.2, 46.7],
  [districts.forest, 39.8, 33.4],
  [siteFrame(islandSites[1].dir), -24.5, -20.6],
  [districts.fire, 54.2, 9.6],
  [districts.ice, 47.6, 27.5],
  [districts.star, -57.1, 10.1],
];
export const riftGrounds = tornGround.map(([frame, x, z], i) => {
  const dir = chartDirection(frame, x, z);
  return site(dir, i ? 10 : 0, i ? 26 : 0, height(dir));
});
riftGrounds.slice(1).forEach((ground) => {
  lawns.push(ground);
  for (const key of districtKeys) {
    const { dir, flat } = districts[key],
      gap = dir.distanceTo(ground.dir) * R;
    if (gap < flat + 40) beside.set(ground, { dir, flat, clear: Math.min(gap - 10, flat + 12) });
  }
});
// The picnic isle and the great dandelion stand close to where two lands meet.
// The borders bend round them, so neither is lost when the ground tears.
layFaults(
  riftGrounds.map((g) => g.dir),
  [
    { dir: islandSites[0].dir, land: 5, force: 0.14 },
    { dir: fairgrounds.picnic.dir, land: 5, force: 0.05 },
    { dir: hideaways.picnic.dir, land: 5, force: 0.05 },
    { dir: hideaways.meadow.dir, land: 0, force: 0.05 },
  ],
);
export const onSummit = (p: T.Vector3) => summit.dir.distanceToSquared(p) < (7.4 / R) ** 2;
export const onRift = (p: T.Vector3) => onSummit(p) || riftGrounds.some((s) => s.dir.distanceToSquared(p) < (11 / R) ** 2);
// Where a bridge of light climbs from each mended land to the next one adrift.
// It starts well inland, so the climb is gentle, and spans the tear at a place
// with dry, level ground on both sides that is close to the straight way over.
const runUp = 46,
  runOut = 9,
  // How high a bridge may bow to clear the ground, in metres.
  arches = [1.8, 3, 4.5, 6, 7.5];
export type Crossing = ReturnType<typeof crossing>;
// Metres above the resting sea at a point along the walk, with the far land
// afloat.
function climb(t: number, low: number, high: number, arch: number) {
  const s = 0.45 * t + 0.55 * t * t * (3 - 2 * t);
  return low + (high + adrift - low) * s + arch * Math.sin(Math.PI * t) + 0.05 * (1 - t);
}
function crossing(from: number, to: number) {
  const a = riftGrounds[from].dir,
    b = riftGrounds[to].dir,
    middle = a.clone().add(b).normalize(),
    along = new T.Vector3().crossVectors(a, b).normalize(),
    way = new T.Vector3(),
    p = new T.Vector3(),
    q = new T.Vector3();
  const place = (seam: T.Vector3, metres: number) => q.copy(seam).addScaledVector(way, metres / R).normalize();
  let best = Infinity,
    found = middle.clone(),
    foot = 0,
    head = 0,
    arch = arches[0];
  for (let k = -260; k <= 260; k += 4) {
    p.copy(middle).addScaledVector(along, Math.tan(Math.max(-1.45, Math.min(1.45, k / R)))).normalize();
    way.copy(b).sub(a).projectOnPlane(p).normalize();
    for (let i = 0; i < 6; i++) p.addScaledVector(way, sideOf(p, from, to) / R).normalize();
    way.copy(b).sub(a).projectOnPlane(p).normalize();
    // Another land may hold this stretch.
    borderAt(p);
    if (beyond.gap > 3 || ![from, to].includes(beyond.here) || ![from, to].includes(beyond.land)) continue;
    const half = breadth(p),
      h0 = height(place(p, -half - runUp)),
      h1 = height(place(p, half + runOut));
    let cost = 0.35 * (a.angleTo(p) + b.angleTo(p)) * R + 3 * Math.abs(h1 - h0);
    for (const m of [-half - runUp, -half - 3, half + 2, half + runOut, half + runOut + 5]) {
      const h = height(place(p, m));
      if (h < 1) cost += 60 + 20 * Math.min(6, 1 - h);
      cost += 2 * Math.abs(h - (m < 0 ? h0 : h1));
    }
    // The ground must stay under the bridge the whole way up.
    const all = 2 * half + runUp + runOut;
    let bow = arches[0],
      buried = Infinity;
    for (const tall of arches) {
      let rough = 12 * (tall - arches[0]);
      for (let t = 0.04; t < 1; t += 0.04) {
        const over = height(place(p, t * all - half - runUp)) + (t * all > runUp + half ? adrift : 0) - climb(t, h0, h1, tall);
        if (over > -0.15) rough += 40 + 40 * over;
      }
      if (rough < buried) {
        buried = rough;
        bow = tall;
      }
    }
    cost += buried;
    for (const lawn of lawns) {
      const near = Math.min(...[-half - runUp, -half - runUp / 2, half + runOut].map((m) => lawn.dir.distanceTo(place(p, m)) * R));
      if (near < lawn.flat + 5) cost += 90;
    }
    // Dry feet most of the way to it, and on to the next rift.
    for (const end of [a, b])
      for (let i = 1; i < 10; i++) if (height(q.copy(p).lerp(end, i / 10).normalize()) < -0.8) cost += 7;
    if (cost < best) {
      best = cost;
      arch = bow;
      found = p.clone();
      foot = -half - runUp;
      head = half + runOut;
    }
  }
  p.copy(found);
  way.copy(b).sub(a).projectOnPlane(p).normalize();
  const length = head - foot,
    start = place(p, foot).clone(),
    end = place(p, head).clone(),
    low = height(start),
    high = height(end);
  return {
    from,
    to,
    start,
    end,
    length,
    way: way.clone(),
    // Which side of the walk a place is on.
    beside: new T.Vector3().crossVectors(way, p).normalize(),
    middle: p.clone(),
    foot,
    // Where the drop begins and ends, from 0 to 1 along the walk.
    lip: (runUp + 1) / length,
    shore: (length - runOut - 1) / length,
    low,
    high,
    cost: best,
    rise: (t: number) => climb(t, low, high, arch),
    // A place on the walk, in metres to its right.
    at(t: number, side: number, out: T.Vector3) {
      return out.copy(this.middle).addScaledVector(this.way, Math.tan((foot + t * length) / R)).addScaledVector(this.beside, side / R).normalize();
    },
  };
}
export const crossings = order.slice(1).map((to, i) => crossing(order[i], to));
// No tree or rock stands where a bridge comes down.
export const onCrossing = (p: T.Vector3) =>
  crossings.some((c) => {
    if (c.middle.distanceToSquared(p) > (75 / R) ** 2) return false;
    const along = Math.atan2(p.dot(c.way), p.dot(c.middle)) * R - c.foot;
    return along > -5 && along < c.length + 7 && Math.abs(p.dot(c.beside)) * R < 4.6;
  });
export function chartDirection(frame: ReturnType<typeof siteFrame>, x: number, z: number) {
  const dist = Math.hypot(x, z);
  if (dist < 0.00001) return frame.dir.clone();
  const k = Math.sin(dist / R) / dist;
  return frame.dir
    .clone()
    .multiplyScalar(Math.cos(dist / R))
    .addScaledVector(frame.right, x * k)
    .addScaledVector(frame.back, z * k)
    .normalize();
}
export function outside(dir: T.Vector3, lift = 0) {
  return dir.clone().multiplyScalar(R + Math.max(0, height(dir)) + lift);
}
export function fieldPoint(key: Field, x: number, z: number, h = 0) {
  return outside(chartDirection(fields[key], x, z), h);
}
export function districtPoint(zone: District, x = 0, z = 0, lift = 0) {
  return outside(chartDirection(districts[zone], x, z), lift);
}
export function arcPoint(a: T.Vector3, b: T.Vector3, t: number) {
  const start = a.clone().normalize(),
    end = b.clone().normalize();
  const turn = new T.Quaternion().setFromUnitVectors(start, end);
  return start.applyQuaternion(new T.Quaternion().slerp(turn, t)).normalize();
}

export function direction(x: number, z: number) {
  return new T.Vector3(x, R, z).normalize();
}

// Transform a location on a landmark into world space with the same
// tangent frame as the painted model. Only needed when laying out a site.
// A circuit is a closed curve of directions. Sample it once by surface
// distance, then lift each sample over the hills. The safety envelope
// looks ahead and behind, so a climb starts well before the obstacle.
export function scenicLoop(stops: T.Vector3[]) {
  const segment = new T.CatmullRomCurve3(stops, true, "centripetal");
  segment.arcLengthDivisions = stops.length * 98;
  const rawLength = segment.getLength() * R;
  const samples = Math.ceil(rawLength / 1.65);
  const guide = segment.getSpacedPoints(samples);
  guide.pop(); // the last point of a closed curve duplicates the first
  const weights = Array.from({ length: 31 }, (_, i) => (1 - Math.cos((2 * Math.PI * i) / 30)) / 30);
  // Round the corners of the tour before measuring the travelled distance.
  // A hard reversal at a tiny flower can otherwise whip the camera around.
  const points = guide.map((_, i) => {
    const p = new T.Vector3();
    for (let j = 0; j < weights.length; j++)
      p.addScaledVector(guide[(i + j - 15 + samples) % samples], weights[j]);
    return p.normalize();
  });
  const soft = new T.CatmullRomCurve3(points, true, "centripetal");
  soft.arcLengthDivisions = 2 * samples;
  const length = soft.getLength() * R;
  const n = Math.ceil(length / 1.65);
  const path = soft.getSpacedPoints(n);
  const minimum = path.map((dir) => {
    dir.normalize();
    const trees = Math.max(0, height(dir)) + 18;
    const canopy = dir.distanceTo(districts.forest.dir) * R;
    return Math.max(trees, T.MathUtils.lerp(67, 20, T.MathUtils.smoothstep(canopy, 53, 87)));
  });
  const look = Math.ceil((94 * n) / length);
  const lift = minimum.map((_, i) => {
    let safe = 20;
    for (let j = -look; j <= look; j++)
      safe = Math.max(safe, minimum[(i + j + n) % n] - (0.53 * Math.abs(j) * length) / n);
    return safe;
  });
  for (let i = 0; i <= n; i++) {
    let h = 0;
    for (let j = 0; j < weights.length; j++) h += weights[j] * lift[(i + j - 15 + n) % n];
    path[i].multiplyScalar(R + h + 3.6);
  }
  function nearest(dir: T.Vector3) {
    let best = -1,
      index = 0;
    for (let i = 0; i < n; i++) {
      const dot = path[i].dot(dir) / path[i].length();
      if (dot > best) {
        best = dot;
        index = i;
      }
    }
    return (index / n) * length;
  }
  // @frame-begin
  function sample(distance: number, out: T.Vector3) {
    const u = distance / length;
    const k = (u - Math.floor(u)) * n;
    const i = Math.min(n - 1, Math.floor(k));
    return out.lerpVectors(path[i], path[i + 1], k - i);
  }
  // @frame-end
  return { length, nearest, sample };
}
export function landmarkPoint(base: T.Vector3, yaw: number, x: number, y: number, z: number) {
  const turn = new T.Quaternion().setFromUnitVectors(Y, base.clone().normalize());
  return new T.Vector3(x, y, z).applyAxisAngle(Y, yaw).applyQuaternion(turn).add(base);
}

// The guide follows the shorter arc around the planet. Include the radial
// separation so a marker above a trench can still show the remaining descent.
export function routeDistance(from: T.Vector3, to: T.Vector3) {
  const a = from.length(),
    b = to.length();
  return Math.hypot(from.angleTo(to) * (a + b) * 0.5, a - b);
}

// The visual caps and the contact planes use the same local tangent frames.
// These are one-way ledges. Swim under them or launch through them from below.
function landing(x: number, z: number, altitude: number, radius: number) {
  const normal = direction(x, z);
  return { normal, altitude, radius, centre: normal.clone().multiplyScalar(R + altitude) };
}
const spray = landing(14, -29, height(direction(14, -29)) + 4.4, 2.73);
export const sprayShelf = spray.centre;
// One tangent frame for the submerged arches, coral collision and shaft.
// Local -Z points through the opening toward the ledge.
function passage() {
  const up = direction(3, -31.2),
    ahead = sprayShelf.clone().projectOnPlane(up).normalize();
  const right = new T.Vector3().crossVectors(ahead, up).normalize();
  const origin = up.clone().multiplyScalar(R - 4.65);
  const rotation = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(right, up, ahead.clone().negate()),
  );
  const point = (z: number, h = 0) => origin.clone().addScaledVector(ahead, -z).addScaledVector(up, h);
  return { up, ahead, right, origin, rotation, wall: point(3.64), mouth: point(6.66), jet: point(0, 4.64) };
}
export const blowhole = passage();
export type Landing = ReturnType<typeof landing>;
export const steppingStones = [
  landing(-22, -16, 1.23, 2),
  landing(-25.2, -18.8, 2.18, 1.9),
  landing(-28.4, -21.7, 3.12, 1.76),
  landing(-28.7, -26.1, 2.42, 2.06),
  landing(-32.2, -28.8, 3.33, 1.78),
  landing(-35.5, -32.3, 4.39, 1.81),
  landing(-37, -36.9, 5.48, 2.48),
];
export const bridgeValue = 500;
export const lightBridge = [
  landing(11, -32.4, 3.7, 1.91),
  landing(6.7, -34.6, 4.73, 1.87),
  landing(2.2, -36.8, 5.8, 1.83),
  landing(-2.6, -37.9, 6.74, 1.73),
  landing(-7.43, -36.55, 7.62, 1.92),
  landing(-9.23, -32.04, 8.61, 1.82),
  landing(-7, -28, 9.64, 2.5),
];
const ledges = [spray, ...steppingStones, ...lightBridge];

export function shelfFloor(up: T.Vector3, alt: number, floor: number, bright = false) {
  if (up.y < 0.97 || alt < 1) return floor;
  const n = bright ? ledges.length : ledges.length - lightBridge.length;
  for (let i = 0; i < n; i++) {
    const platform = ledges[i],
      dot = up.dot(platform.normal);
    if (dot < 0.99994) continue;
    const r = (R + platform.altitude) / dot;
    if (alt >= r - R - 0.09 && r * r * (1 - dot * dot) < platform.radius ** 2) floor = Math.max(floor, r - R);
  }
  return floor;
}

// Estimate the normal in metres around a surface direction. Contact marks
// follow a hillside without tilting the player's up axis or camera.
const across = new T.Vector3(),
  along = new T.Vector3(),
  probe = new T.Vector3(),
  Z = new T.Vector3(0, 0, 1);
function difference(up: T.Vector3, tangent: T.Vector3, radius: number) {
  const delta = 0.4 / radius;
  const a = height(probe.copy(up).addScaledVector(tangent, delta).normalize());
  const b = height(probe.copy(up).addScaledVector(tangent, -delta).normalize());
  return (a - b) / 0.8;
}
export function surfaceNormal(up: T.Vector3, floor: number, out: T.Vector3) {
  if (up.y >= 0.97 && floor > 1)
    for (let i = 0; i < ledges.length; i++) {
      const pad = ledges[i],
        dot = up.dot(pad.normal);
      if (dot > 0.99994 && Math.abs((R + floor) * dot - (R + pad.altitude)) < 0.01) return out.copy(pad.normal);
    }
  across.crossVectors(up, Math.abs(up.y) > 0.95 ? Z : Y).normalize();
  along.crossVectors(up, across);
  const r = R + floor;
  const dx = difference(up, across, r),
    dz = difference(up, along, r);
  return out.copy(up).addScaledVector(across, -dx).addScaledVector(along, -dz).normalize();
}

// Seat a tuft in the ground as it is drawn. The triangles of the open country are
// three metres wide and cut under the crests, so take the lowest chord. The foot
// leans with the slope while the blades still grow straight up.
const aside = new T.Vector3(),
  onward = new T.Vector3();
export function rootTuft(out: T.Matrix4, up: T.Vector3, h: number, turn: number, wide: number, tall: number) {
  aside.crossVectors(up, Math.abs(up.y) > 0.95 ? Z : Y).normalize();
  onward.crossVectors(up, aside);
  const step = 1.3 / R,
    a = height(probe.copy(up).addScaledVector(aside, step).normalize()),
    b = height(probe.copy(up).addScaledVector(aside, -step).normalize()),
    c = height(probe.copy(up).addScaledVector(onward, step).normalize()),
    d = height(probe.copy(up).addScaledVector(onward, -step).normalize()),
    base = R - 0.05 + Math.max(h - 0.3, Math.min(h, (a + b) / 2, (c + d) / 2)),
    dx = T.MathUtils.clamp((a - b) / 2.6, -0.9, 0.9),
    dz = T.MathUtils.clamp((c - d) / 2.6, -0.9, 0.9),
    x = Math.cos(turn) * wide,
    z = Math.sin(turn) * wide,
    e = out.elements;
  // Two sides along the slope, and one straight up.
  probe.copy(aside).multiplyScalar(x).addScaledVector(onward, z).addScaledVector(up, dx * x + dz * z);
  e[0] = probe.x;
  e[1] = probe.y;
  e[2] = probe.z;
  probe.copy(up).multiplyScalar(tall);
  e[4] = probe.x;
  e[5] = probe.y;
  e[6] = probe.z;
  probe.copy(aside).multiplyScalar(z).addScaledVector(onward, -x).addScaledVector(up, dx * z - dz * x);
  e[8] = probe.x;
  e[9] = probe.y;
  e[10] = probe.z;
  probe.copy(up).multiplyScalar(base);
  e[12] = probe.x;
  e[13] = probe.y;
  e[14] = probe.z;
  e[3] = e[7] = e[11] = 0;
  e[15] = 1;
  return out;
}

// Points on the sky and cavern decks use metres in their own local planes.
export function deckPoint(up: T.Vector3, alt: number, x: number, z: number) {
  const q = new T.Quaternion().setFromUnitVectors(Y, up);
  return new T.Vector3(x, R + alt, z).applyQuaternion(q);
}
const Y = new T.Vector3(0, 1, 0);
export function place(obj: T.Object3D, p: T.Vector3, offset = 0) {
  obj.position.copy(p).multiplyScalar(R + height(p) + offset);
  obj.quaternion.setFromUnitVectors(Y, p);
}

// A walk of 14 metres in any direction stays within the last query's
// margin. This lets the 60 Hz contact check use a handful of local objects,
// including after crossing the poles, the date line or a travel portal.
export class Vicinity<T extends {axis: T.Vector3}> {
  private readonly centre = new T.Vector3();
  private readonly cache: T[] = [];
  private size = -1;
  private readonly reach: number;
  constructor(private readonly all: readonly T[], radius: number) {
    this.reach = ((radius + 14) / R) ** 2;
  }
  // @frame-begin
  near(up: T.Vector3): readonly T[] {
    if (this.size !== this.all.length || this.centre.distanceToSquared(up) > (14 / R) ** 2) {
      this.centre.copy(up);
      this.size = this.all.length;
      this.cache.length = 0;
      for (let j = 0; j < this.size; j++) {
        const item = this.all[j];
        if (this.centre.distanceToSquared(item.axis) <= this.reach) this.cache.push(item);
      }
    }
    return this.cache;
  }
  // @frame-end
}

// Round walls follow their local vertical on the sphere. A broad skirt can
// narrow into a turret. Tops have one-way contact, like other landing pads.
// A graze only removes the part of the horizontal speed pointing into a wall.
type Post = {
  axis: T.Vector3;
  bottom: number;
  top: number;
  width: number;
  tip: number;
  range: number;
};
const bodyRadius = 0.438;
export class Obstacles {
  readonly posts: Post[] = [];
  private side = new T.Vector3();
  private nearby = new Vicinity(this.posts, 22);
  private wide = false;
  add(pos: T.Vector3, width: number, height: number, tip = width) {
    const bottom = pos.length() - R;
    const range = (Math.max(width, tip) + bodyRadius + .1) / (R + bottom - 2);
    if (range * R >= 21) this.wide = true;
    this.posts.push({ axis: pos.clone().normalize(), bottom, top: bottom + height, width, tip, range: range * range });
  }
  join(other: Obstacles) {
    if (other.wide) this.wide = true;
    for (const post of other.posts) this.posts.push(post);
  }
  // Whether a place is already inside a post.
  covers(up: T.Vector3, altitude: number) {
    const list = this.wide ? this.posts : this.nearby.near(up);
    return list.some((t) => {
      if (altitude < t.bottom || altitude > t.top) return false;
      const share = (altitude - t.bottom) / (t.top - t.bottom);
      return up.distanceTo(t.axis) * R < t.width + share * (t.tip - t.width) + 0.15;
    });
  }
  // @frame-begin
  // An outcrop can sit in otherwise deep water. Decide whether Down means
  // a dive or a slam from the visible surface before horizontal movement.
  support(up:T.Vector3,altitude:number,ground:number){
    if(ground>=-.92||altitude<-.34)return ground;
    const list=this.wide||this.posts.length<32?this.posts:this.nearby.near(up);
    const span=R+altitude;
    for(let j=0;j<list.length;j++){
      const t=list[j];
      if(t.top<=ground||altitude<t.top-.045)continue;
      if(t.axis.distanceToSquared(up)*span*span < (t.tip+.08)**2)ground=t.top;
    }
    return ground;
  }
  contact(up: T.Vector3, altitude: number, velocity: T.Vector3) {
    let floor = -Infinity;
    const list = this.wide || this.posts.length < 32 ? this.posts : this.nearby.near(up);
    for (let i = 0; i < list.length; i++) {
      const post = list[i];
      const gap = up.distanceToSquared(post.axis);
      if (gap > post.range || altitude < post.bottom - 1.22) continue;
      const span = R + altitude;
      const d = span * Math.sqrt(gap);
      if (altitude >= post.top - 0.045) {
        if (d < post.tip + 0.08) floor = Math.max(floor, post.top);
        continue;
      }
      const t = Math.max(0, (altitude - post.bottom) / (post.top - post.bottom));
      // Taper contact near the lip. Walking off a tower should not snag a foot.
      const clearance = bodyRadius * T.MathUtils.smoothstep(post.top - altitude, 0, 0.63);
      const edge = post.width + t * (post.tip - post.width) + clearance;
      if (d >= edge) continue;
      const side = this.side.copy(up).sub(post.axis).projectOnPlane(post.axis);
      if (side.lengthSq() < 1e-14) {
        side.copy(velocity).negate().projectOnPlane(post.axis);
        if (side.lengthSq() < 1e-14) {
          if (Math.abs(post.axis.y) > .9) side.set(1, 0, 0);
          else side.set(0, 1, 0);
          side.projectOnPlane(post.axis);
        }
      }
      side.normalize();
      up.copy(post.axis).addScaledVector(side, Math.tan(edge / span)).normalize();
      side.projectOnPlane(up).normalize();
      const inward = velocity.dot(side);
      if (inward < 0) velocity.addScaledVector(side, -inward);
    }
    return floor;
  }
  // @frame-end
}

// Short tapered strokes that lean together, as drawn grass does.
const bladeGLSL = `
float blades(vec2 q){
  vec2 c=floor(q);
  float ink=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 at=c+vec2(float(i),float(j));
    vec3 h=fract(sin(vec3(dot(at,vec2(127.1,311.7)),dot(at,vec2(269.5,183.3)),dot(at,vec2(419.2,371.9))))*43758.5453);
    vec2 d=q-at-h.xy;
    float a=(h.z-.5)*1.7,s=sin(a),k=cos(a);
    d=vec2(k*d.x-s*d.y,s*d.x+k*d.y);
    float along=d.y/(.45+.5*h.x);
    if(along<0.||along>1.)continue;
    d.x+=(h.y-.5)*.7*along*along;
    float wide=.062*(1.-along);
    ink=max(ink,1.-smoothstep(wide*.7,wide+.012,abs(d.x)));
  }
  vec2 w=fwidth(q);
  return ink*(1.-smoothstep(.05,.22,max(w.x,w.y)));
}
`;

export function landscape(scene: T.Scene) {
  const obstacles = new Obstacles();
  const world = new T.Group();
  scene.add(world);

  const p = new T.Vector3(),
    clock = { value: 0 },
    // Painted light in the shaders below fades with the sun.
    daylight = { value: 1 };
  const groundMaterial = new T.MeshLambertMaterial({ vertexColors: true, flatShading: false });
  groundMaterial.customProgramCacheKey = () => "gouache-terrain";
  groundMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = clock;
    shader.uniforms.daylight = daylight;
    blightUniforms(shader);
    shader.vertexShader =
      "varying vec3 coast;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncoast=position;",
      );
    shader.fragmentShader =
      "varying vec3 coast; uniform float coastTime,daylight;\n" +
      drainedGLSL +
      witherGLSL +
      dabGLSL +
      bladeGLSL +
      tornGLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    // Where the planet has come apart there is no ground.
    float border=1e5;
    vec4 rent=vec4(1e5,0.,0.,0.);
    if(gape>.5){rent=rift(coast,border);if(rent.x<0.)discard;}
    float depth=282.-length(coast);
    // Gouache ground. Sun and shade are two flat planes that meet along
    // the edge of loose dabs, and shade leans to teal instead of grey.
    vec3 face=abs(coast);
    vec2 sheet=face.y>max(face.x,face.z)?coast.xz:face.x>face.z?coast.yz:coast.xy;
    float broad=dabs(sheet*.42),small=dabs(sheet*1.15+7.);
    float dab=broad*.6+small*.4;
    float lit=smoothstep(.36,.42,celSun+.16*dab);
    vec3 pigmented=diffuseColor.rgb*(1.+.11*dab);
    outgoingLight=mix(pigmented*vec3(.62,.86,.95)+vec3(0.,.01,.02)*daylight,pigmented*vec3(1.08,1.04,.88),lit)
      *(celGrey*mix(1.28,1.,lit)+sunHue*RECIPROCAL_PI*.88*lit);
    if(depth<-.08){
      vec3 d=coast;
      float u=dot(d,vec3(.87,.51,-.34));
      float v=dot(d,vec3(-.37,.93,.64));
      float w=dot(d,vec3(.22,-.46,.91));
      float fleck=sin(u*3.87+cos(w*5.33)+1.1*sin(3.31*v))*sin(4.26*v+cos(2.69*w));
      float brush=cos(v*.836+.63*sin(1.673*u))*sin(1.357*w+.934*cos(.76*u));
      float cloudDrift=sin(u*.095+coastTime*.075)*cos(w*.082-coastTime*.055);
      float sunpatch=smoothstep(-.22,.72,brush+.22*fleck+.34*cloudDrift);
      float pigment=smoothstep(.36,.46,brush+.072*fleck)-.46*smoothstep(.24,.31,-brush);
      float grain=small;
      outgoingLight*=1.+(.06*pigment+.02*fleck)*smoothstep(.12,2.6,-depth);
      float lawn=smoothstep(.008,.15,diffuseColor.g-diffuseColor.r);
      // Sun-dappled Ghibli meadow washes and rolling soft cloud shadows.
      outgoingLight=mix(outgoingLight*vec3(.86,.94,1.06),outgoingLight*1.12+vec3(.040,.046,.004)*mix(.25,1.,daylight),lawn*lit*smoothstep(.42,.5,sunpatch+.12*dab));
      // Keep the lawn a deep painted green, even in full sun.
      outgoingLight*=mix(vec3(1.),vec3(.66,.88,.72),lawn);
      // Blades laid over the wash with the tip of the brush, dark then light.
      float dark1=max(blades(sheet*1.7),blades(sheet*2.9+11.)),light1=blades(sheet*2.5+31.);
      float deepGrass=smoothstep(-.35,.5,broad+.5*brush);
      outgoingLight*=mix(vec3(1.),vec3(.50,.76,.80),lawn*dark1*(.55+.4*deepGrass));
      outgoingLight*=mix(vec3(1.),vec3(1.42,1.26,.98),lawn*light1*(.4+.45*(1.-deepGrass))*(.35+.65*lit));
      // Bare ground is dragged with a dry brush. Clay and cinders crack, and
      // the cracks of the caldera still hold a little fire.
      float snow=smoothstep(.45,.7,min(diffuseColor.r,diffuseColor.b));
      float clay=smoothstep(.05,.14,diffuseColor.r-diffuseColor.g)*(1.-snow)*(1.-lawn);
      float bare=clay+.35*(1.-lawn)*(1.-clay);
      float drag1=blades(sheet.yx*vec2(.62,1.5)+9.),drag2=blades(sheet*vec2(1.3,.7)+47.);
      outgoingLight*=mix(vec3(1.),vec3(.70,.66,.80),bare*drag1*.7);
      outgoingLight*=mix(vec3(1.),vec3(1.24,1.10,1.02),bare*drag2*.45);
      if(clay>.01){
        vec2 bent=sheet*.33+.16*broad+vec2(sin(sheet.y*.31),cos(sheet.x*.27))*.6;
        float seam1=abs(sin(bent.x*2.1+1.7*sin(bent.y*1.3))),seam2=abs(sin(bent.y*2.3+1.5*cos(bent.x*1.7)));
        float thin=.03+fwidth(bent.x)*1.2;
        float crack=max(1.-smoothstep(thin*.5,thin,seam1),1.-smoothstep(thin*.5,thin,seam2))*(1.-smoothstep(.05,.2,fwidth(bent.x)));
        crack*=clay*smoothstep(-.9,-.2,broad+.5*sin(u*.21+v*.17));
        float cinder=1.-smoothstep(.06,.16,diffuseColor.g);
        cinder*=smoothstep(.02,.05,diffuseColor.b);
        outgoingLight=mix(outgoingLight,mix(outgoingLight*vec3(.52,.44,.56),vec3(.80,.13,.02)*(.8+.2*sin(coastTime*1.1+u*.6)),cinder*.8),crack);
      }
      // Tiny hand-painted meadow wildflower flecks on sunny grassy hills.
      float blossom=smoothstep(.945,.992,sin(u*7.1+cos(w*9.3))*cos(w*6.7+sin(v*8.2)));
      float flowerKind=fract(sin(floor(u*2.2)*12.9+floor(w*2.2)*78.2)*437.5);
      vec3 petal=flowerKind<.45?vec3(1.,.96,.82):flowerKind<.76?vec3(1.,.56,.44):vec3(1.,.88,.34);
      outgoingLight=mix(outgoingLight,petal*mix(.28,1.,daylight),lawn*blossom*.34*smoothstep(.7,3.2,-depth));
      // Warm damp sand hugging the shoreline.
      float wetSand=(1.-smoothstep(-.55,.12,depth))*(1.-lawn);
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.78,.72,.68)+vec3(.015,.028,.038),wetSand*.58);
      if(coast.y>264.) {
        float path=abs(coast.x+.38*sin(.76*coast.z))+.07*grain+.09*fleck;
        float trail=(1.-smoothstep(1.03,1.65,path))*(1.-smoothstep(3.,5.,coast.z))*smoothstep(-13.,-8.,coast.z);
        outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.52,.98,.70)+vec3(.24,.048,.018),.84*trail);
      }
    }
    if(depth>-.18){
      vec2 uv=coast.xz*1.65;
      float wav=sin(uv.x+cos(uv.y*1.36+coastTime)+coastTime)+cos(uv.y+cos(uv.x*.8+coastTime*.7));
      float ray=pow(max(1.-abs(wav)*.62,0.),5.);
      outgoingLight+=vec3(.18,.62,.58)*(.46*ray+.10)*(1.-smoothstep(10.,34.,depth));
    }
    outgoingLight=wither(outgoingLight,drained(coast));
    if(gape>.5){
      outgoingLight*=mix(vec3(1.),vec3(.50,.46,.58),rent.y*(1.-smoothstep(.2,2.4,rent.x+dab*.8)));
      // Light runs along the seams of a land that has just come home.
      outgoingLight+=vec3(1.5,.92,.30)*rent.w*(exp(-border*.5)*1.6+exp(-border*.06)*.45);
    }
    #include <opaque_fragment>
    // The ink pass draws the brow of a hill, but no folds in the lawn.
    gl_FragColor.a=.5;`,
      );
  };
  const seaMat = new T.MeshPhongMaterial({
    color: 0x16c5d4,
    flatShading: false,
    shininess: 68,
    specular: 0xfff3d4,
    transparent: true,
    opacity: 0.88,
    side: T.DoubleSide,
    depthWrite: false,
  });
  seaMat.forceSinglePass = true;
  seaMat.customProgramCacheKey = () => "ghibli-sea-v1";
  seaMat.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = clock;
    shader.uniforms.daylight = daylight;
    blightUniforms(shader);
    shader.vertexShader =
      "attribute float seaDepth; attribute vec3 oceanPaint; varying float shelf; varying vec3 coast,waterTone;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncoast=position; shelf=seaDepth; waterTone=oceanPaint;",
      );
    shader.fragmentShader =
      "varying float shelf; varying vec3 coast,waterTone; uniform float coastTime,daylight;\n" +
      drainedGLSL +
      witherGLSL +
      tornGLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      float border=1e5;
      vec4 rent=vec4(1e5,0.,0.,0.);
      if(gape>.5){rent=rift(coast,border);if(rent.x<0.)discard;}
      float w=sin(dot(coast,vec3(.78,.53,1.52))+coastTime*1.05+sin(coast.x*1.25+coastTime*.8));
      float w2=cos(dot(coast,vec3(.39,.21,2.24))-coastTime*.82+sin(coast.z*.95));
      float glitter=smoothstep(.82,.985,w*w2);
      float ribbon=smoothstep(.64,.82,sin(dot(coast,vec3(.31,.14,.86))+coastTime*.58+w*.38))*.11;
      float f=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6);
      // Ponyo-style emerald shallows into vibrant cerulean-cobalt depths.
      float depthTint=smoothstep(.8,9.5,shelf);
      vec3 shallows=vec3(.13,.76,.74);
      vec3 deep=mix(waterTone,vec3(.07,.32,.62),.45);
      vec3 waterCol=mix(shallows,deep,depthTint);
      float glow=mix(.36,1.,daylight);
      float lightAmt=.52*glow+.48*dot(outgoingLight,vec3(.33,.47,.2));
      outgoingLight=mix(waterCol*lightAmt,outgoingLight,.28);
      outgoingLight+=(vec3(1.,.96,.84)*glitter*.88+vec3(.38,.86,.96)*ribbon+vec3(.24,.56,.78)*f*.62)*glow;
      float foam=0.;
      if(shelf<2.45){
        float lacing=sin(dot(coast,vec3(1.65,2.05,1.75))+coastTime*1.65);
        float d=shelf+.115*w+.09*lacing;
        float line=.30+.13*sin(1.65*coastTime+lacing*.45);
        foam=(1.-smoothstep(.02,.105,abs(d-line)))*.74;
        foam+=.52*(1.-smoothstep(.02,.14,abs(d-line*2.1-.12)))*smoothstep(-.75,.65,w);
        foam+=.58*(1.-smoothstep(.04,.38,d));
      }
      // The sea whitens as it reaches the edge.
      foam=max(foam,rent.y*(1.-smoothstep(.3,4.,rent.x+.8*w+.5*w2)));
      outgoingLight=mix(outgoingLight,vec3(.99,.97,.90)*mix(vec3(.38,.44,.56),vec3(1.),daylight),clamp(foam,0.,1.));
      diffuseColor.a=gl_FrontFacing?min(.98,.58+.34*f+glitter*.09+foam*.58):.42;
      outgoingLight=wither(outgoingLight,drained(coast));
      if(gape>.5)outgoingLight+=vec3(1.5,.92,.30)*rent.w*(exp(-border*.5)*1.6+exp(-border*.06)*.45);
      #include <opaque_fragment>`,
      );
  };
  const terrainParts: T.Mesh[] = [],
    limits: number[] = [];
  // Allow a margin below sea level for visible shallows. Underwater fog
  // limits visibility sooner than the geometric horizon.
  const solid = R - 5;
  // Cull by geographic patch rather than submitting the back of the planet.
  for (const ocean of [false, true])
    for (const geometry of buildShell(R, height, ocean, terrainSites, districtShade)) {
      if (ocean) {
        const position = geometry.getAttribute("position");
        const colours = new Uint8Array(position.count * 3);
        const sample = new T.Color();
        for (let i = 0; i < position.count; i++) {
          p.fromBufferAttribute(position, i).normalize();
          const id = climateAt(p, mix);
          tintTerrain(sample, id, -5);
          if (mix.distance < 0.019)
            sample.lerp(
              tintTerrain(runnerUp, mix.other, -5),
              0.5 * (1 - T.MathUtils.smoothstep(mix.distance, 0, 0.019)),
            );
          colours[3 * i] = Math.round(sample.r * 255);
          colours[3 * i + 1] = Math.round(sample.g * 255);
          colours[3 * i + 2] = Math.round(sample.b * 255);
        }
        geometry.setAttribute("oceanPaint", new T.BufferAttribute(colours, 3, true));
      }
      const mesh = new T.Mesh(geometry, ocean ? seaMat : groundMaterial);
      mesh.receiveShadow = !ocean;
      world.add(mesh);
      terrainParts.push(mesh);
      const position = geometry.getAttribute("position");
      let outer = R;
      if (!ocean)
        for (let i = 0; i < position.count; i++)
          outer = Math.max(outer, p.fromBufferAttribute(position, i).length());
      limits.push(horizon(outer, solid) + 12);
    }
  // This is the original scenery seed after generating noise and face tints.
  // A future change to triangle count should not move the trees or clouds.
  const random = randomStream(1152093200);
  const trees: T.Object3D[] = [];

  function batch(geo: T.BufferGeometry, color: number, count: number) {
    const mesh = new T.InstancedMesh(geo, clearView(new T.MeshLambertMaterial({ color })), count);
    mesh.castShadow = true;
    world.add(mesh);
    return mesh;
  }
  for (let i = 0; i < 2200; i++) {
    p.setFromSphericalCoords(1, Math.acos(2 * random() - 1), random() * 6.283);
    if (i < 5) p.set([-8, 9, -13, 15, 6][i], R, [-3, -6, -13, -10, 3][i]).normalize();
    if (p.y > 0.98 && Math.abs(p.x * R) < 18 && p.z * R > -18 && p.z * R < 15) continue;
    if (
      islandSites.some((site) => site.dir.distanceToSquared(p) < (10 / R) ** 2) ||
      terrainHeight(p) < 1.35 ||
      p.y > 0.99985 ||
      (Math.abs(p.x) < 0.016 && p.y > 0.998)
    )
      continue;
    // Consume the size draw even inside a clearing, so opening a path
    // doesn't relocate the rest of the world.
    const scale = 0.65 + random() * 0.8;
    if (height(p) < 1.35 || lawns.some((s) => s.dir.distanceToSquared(p) < ((s.flat + 3) / R) ** 2)) continue;
    if (terrainSites.some((s) => s.extent < 6 && s.dir.distanceToSquared(p) < (3 / R) ** 2)) continue;
    if (onRift(p) || onCrossing(p)) continue;
    const tree = new T.Object3D();
    place(tree, p, -0.35);
    tree.scale.setScalar(scale);
    tree.rotateY(i * 2.39996);
    tree.updateMatrix();
    trees.push(tree);
    obstacles.add(tree.position, 0.321 * scale, 2.61 * scale, 0.215 * scale);
  }
  const wind = { value: 0 };
  const forest = forestLayers(trees, wind, climateAt);
  world.add(...forest);
  const dummy = new T.Object3D();
  // Painted Ghibli cumulus puffs: warm sunlit cream tops over soft lavender-blue undersides.
  const cloudMat = new T.MeshLambertMaterial({ color: 0xfff8eb });
  cloudMat.customProgramCacheKey = () => "torn-cloud";
  cloudMat.onBeforeCompile = (shader) => {
    shader.uniforms.daylight = daylight;
    shader.vertexShader =
      "varying vec3 cloudAt;varying float cloudSeed;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncloudAt=position;cloudSeed=floor(mod(instanceMatrix[3].x*.7+instanceMatrix[3].z*.3,40.));",
      );
    shader.fragmentShader =
      "varying vec3 cloudAt;varying float cloudSeed; uniform float daylight;\n" +
      dabGLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      // Gouache cloud: a torn edge and three flat washes, laid on in dabs.
      vec2 round1=vec2(atan(cloudAt.x,cloudAt.z)*2.4+cloudSeed,cloudAt.y*2.6+cloudSeed*3.);
      float tear=dabs(round1)*.65+dabs(round1*2.3+5.)*.35;
      float rim=abs(dot(normalize(vNormal),normalize(vViewPosition)));
      if(rim<.32+.24*tear)discard;
      float puff=cloudAt.y*.5+celSun*.42+tear*.2+.16*(1.-daylight);
      float dusk=smoothstep(0.,.35,daylight)*(1.-smoothstep(.55,.95,daylight));
      vec3 under=mix(mix(vec3(.035,.05,.13),vec3(.46,.58,.82),daylight),vec3(.27,.23,.42),dusk*.6);
      vec3 middle=mix(mix(vec3(.10,.12,.18),vec3(.80,.86,.95),daylight),vec3(.74,.49,.46),dusk*.6);
      vec3 bright=mix(mix(vec3(.52,.35,.12),vec3(1.,.965,.88),daylight),vec3(1.,.68,.33),dusk*.8);
      outgoingLight=mix(mix(under,middle,smoothstep(-.12,-.04,puff)),bright,smoothstep(.30,.38,puff));
      #include <opaque_fragment>
      // Clouds are painted without a line.
      gl_FragColor.a=0.;`,
      );
  };
  const clouds = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), cloudMat, 320);
  clouds.castShadow = false;
  world.add(clouds);
  for (let i = 0; i < 320; i++) {
    if (i % 5 === 0) p.setFromSphericalCoords(1, Math.acos(random() * 2 - 1), random() * 6.28);
    const tier = i % 5;
    const arch = Math.sin((tier / 4) * Math.PI);
    dummy.position
      .copy(p)
      .multiplyScalar(342 + arch * 3.8)
      .addScaledVector(new T.Vector3().crossVectors(p, Y).normalize(), (tier - 2) * 7.2);
    dummy.quaternion.setFromUnitVectors(Y, p);
    dummy.scale.set(8.5 + random() * 5.5, 3.8 + arch * 3.2 + random() * 4.2, 8.2 + arch * 2.5);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }

  const visibleTrees = silhouettes(forest, solid, 10);
  const visibleClouds = silhouettes([clouds], solid, 17);

  const localLight=skylight(climates);
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: new T.Color() },
        zenith: { value: new T.Color() },
        up: { value: Y.clone() },
        sun: { value: Y.clone() },
        day: { value: 1 },
        biome: localLight.skyFx,
        drain: { value: 0 },
        space: { value: 0 },
      },
      vertexShader: `
      varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec3 dir;
      uniform vec3 horizon,zenith,up,sun,biome;
      uniform float day,drain,space;
      float puff(vec3 p){
        // Whole-number hashing, so neighbouring cells always agree on a corner.
        vec3 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        ivec3 i=ivec3(cell);
        uvec4 k=uvec4(ivec4(0,1,0,1)+i.x)*1597334673u^uvec4(ivec4(0,0,1,1)+i.y)*3812015801u;
        uvec4 near1=k^uint(i.z)*2798796415u,far1=k^uint(i.z+1)*2798796415u;
        near1=(near1^(near1>>15u))*2246822519u;far1=(far1^(far1>>15u))*2246822519u;
        vec4 lo=vec4(near1>>8u)/16777215.,hi=vec4(far1>>8u)/16777215.,m=mix(lo,hi,f.z);
        return mix(mix(m.x,m.y,f.x),mix(m.z,m.w,f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(dir);
        float h=dot(ray,up);
        float disc=clamp(dot(ray,sun),0.,1.);
        // Luminous Ghibli sky gradient: warm cream horizon, crisp cerulean zenith.
        vec3 warmEdge=mix(horizon,vec3(1.,.80,.62),smoothstep(.05,.4,day)*(1.-smoothstep(.55,.95,day))*.65);
        vec3 col=mix(warmEdge,zenith,smoothstep(-.14,.52,h));
        float sunGlow=pow(disc,8.)*.44+pow(disc,64.)*.62+smoothstep(.9962,.9969,disc)*1.35;
        col+=vec3(1.,.84,.52)*day*sunGlow;
        // Clouds as a brush leaves them: torn edges and three flat washes, white
        // over blue by day, amber at dusk, and lamplit gold over navy at night.
        float cover=0.;
        if(h>0.&&space<1.){
          vec3 q=(ray-up*h)/(h+.16)*1.25+up*1.5+vec3(.006,0.,.0045)*biome.z;
          vec3 toSun=sun-up*dot(sun,up);
          toSun/=max(.2,length(toSun));
          float n=puff(q)*.5+puff(q*2.07+3.1)*.25+puff(q*4.3+7.7)*.125+puff(q*8.9+1.9)*.07+puff(q*18.3+4.3)*.035;
          vec3 l=q+toSun*.17;
          float beyond=puff(l)*.5+puff(l*2.07+3.1)*.25+puff(l*4.3+7.7)*.125;
          float thick=n+.26*(puff(q*.5+9.)-.5)-.53;
          cover=smoothstep(0.,.03,thick)*smoothstep(.012,.13,h);
          float value=.42+(n-.05-beyond)*2.6-thick*1.1+.13*(1.-day);
          float dusk=smoothstep(0.,.35,day)*(1.-smoothstep(.55,.95,day));
          vec3 under=mix(mix(vec3(.030,.045,.12),vec3(.42,.55,.80),day),vec3(.25,.22,.42),dusk*.6);
          vec3 middle=mix(mix(vec3(.17,.16,.17),vec3(.80,.87,.96),day),vec3(.72,.48,.46),dusk*.6);
          vec3 bright=mix(mix(vec3(.66,.45,.15),vec3(1.,.965,.88),day),vec3(1.,.66,.30),dusk*.8);
          vec3 cloud=mix(mix(under,middle,smoothstep(.30,.38,value)),bright,smoothstep(.50,.58,value));
          col=mix(col,mix(warmEdge,cloud,smoothstep(0.,.24,h)),cover*.95);
        }
        vec3 grid=floor(ray*375.);
        float star=fract(sin(dot(grid,vec3(213.2,18.57,71.321)))*10972.);
        float galaxy=biome.x, frost=biome.y;
        float visibleStars=max(1.-day,galaxy);
        vec3 starHue=mix(vec3(.38,.95,.92),vec3(1.,.95,.84),step(.45,fract(star*5701.)));
        col+=starHue*step(.998-galaxy*.004,star)*visibleStars*smoothstep(-.11,.391,h)*(1.-cover);
        // Aurora curtains are fixed to the sky. Turning the camera reveals
        // different folds, while the low-frequency wind drifts along them.
        if(frost+galaxy>.001 && h>0.){
          float t=biome.z*.084;
          vec3 direction=ray-up*h;
          float x=dot(direction,vec3(6.,-3.,4.));
          float z=dot(direction,vec3(3.,1.,-5.));
          float v=.24+.13*sin(x+t)+.068*cos(1.8*z-.75*t);
          float arc=h-v;
          float curtain=smoothstep(-.021,.044,arc)*(1.-smoothstep(.06,.314,arc));
          float raylet=.6+.283*sin(x*10.2+2.*t)+.117*cos(z*6.-t);
          col+=mix(vec3(.013,.65,.485),vec3(.2,.145,.71),smoothstep(.014,.17,arc))
            *raylet*curtain*(1.-day*.966)*frost*smoothstep(0.,.1,h);
          float cloud=pow(max(0.,1.-abs(h-.43-.22*sin(x*.47-.5*t)-.096*sin(z*.66))*3.63),2.);
          col+=galaxy*(.86-.33*day)*cloud*mix(vec3(.034,.177,.23),vec3(.293,.037,.28),.5+.5*sin(z))*(.81+.19*raylet);
          col+=vec3(1.,.81,.57)*galaxy*smoothstep(.987,.994,star)*cloud;
        }
        // Over drained land the sky holds its breath too.
        col=mix(col,dot(col,vec3(.3,.55,.15))*vec3(.63,.57,.82)+vec3(.012,.006,.035),drain);
        // From high orbit there is no air left, only the dark and its stars.
        vec3 far=vec3(.013,.010,.043)+vec3(.045,.020,.095)*pow(max(0.,sin(ray.x*2.1+ray.y*1.3)*sin(ray.z*1.7-ray.y)),2.);
        far+=mix(vec3(.75,.85,1.),vec3(1.,.86,.66),fract(star*91.))*step(.9972,star);
        col=mix(col,far,space);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.material.userData.still = cloudMat.userData.still = true;
  const below = underside(R, height, clock, daylight);
  world.add(below.group);
  sky.renderOrder = -10;
  world.add(sky);
  const uniforms = sky.material.uniforms;
  const tint = new T.Color();
  const deepest = new T.Color(0x0a1949);
  // @frame-begin
  function update(
    time: number,
    day: number,
    cam: T.Camera,
    up: T.Vector3,
    light: T.Vector3,
    underwater: number,
    cave: boolean,
    fog: T.FogExp2,
    reduced = false,
    space = 0,
  ) {
    world.visible = !cave;
    if (cave) return;
    clock.value = time;
    daylight.value = day;
    if (!reduced) wind.value = time;
    sky.position.copy(cam.position);
    uniforms.up.value.copy(up);
    uniforms.sun.value.copy(light).sub(cam.position).normalize();
    uniforms.day.value = day;
    uniforms.space.value = space;
    localLight.skyFx.value.z=reduced?0:time;
    fog.density=localLight.colour(up,day,uniforms.zenith.value,uniforms.horizon.value);
    const drain = drainAt(up);
    uniforms.drain.value = drain * 0.92;
    witherTone(localLight.sunlight, drain * 0.7);
    witherTone(localLight.ground, drain * 0.8);
    witherTone(localLight.reef, drain);
    witherTone(localLight.deep, drain);
    const immersion = T.MathUtils.smoothstep(underwater, 0, 0.67);
    sky.visible = immersion < 1;
    fog.color.copy(uniforms.horizon.value);
    witherTone(fog.color, drain * 0.92);
    if (underwater > 0) {
      tint
        .copy(localLight.reef)
        .lerp(localLight.deep, Math.min(1, underwater / 14))
        .lerp(deepest, T.MathUtils.smoothstep(underwater, 15, 32));
      fog.color.lerp(tint, immersion);
      fog.density = T.MathUtils.lerp(fog.density, 0.033 + 0.00057 * underwater, immersion);
      uniforms.zenith.value.lerp(tint, immersion);
      uniforms.horizon.value.copy(fog.color);
      uniforms.day.value *= 1 - immersion;
    }
    below.frame(fog, uniforms.sun.value);
    const reach = horizon(cam.position.length(), solid) + outlook();
    cam.updateMatrixWorld();
    visibleTrees(cam, immersion === 1);
    visibleClouds(cam, immersion === 1);
    for (let i = 0; i < terrainParts.length; i++) {
      const tile = terrainParts[i],
        bound = tile.geometry.boundingSphere!;
      const sight = immersion === 1 ? 100 : reach + limits[i];
      tile.visible = bound.center.distanceToSquared(cam.position) < (sight + bound.radius) ** 2;
    }
  }
  // @frame-end
  function warmup() {
    world.visible = sky.visible = true;
    for (const o of terrainParts) o.visible = true;
  }
  return { update, warmup, localLight, obstacles };
}

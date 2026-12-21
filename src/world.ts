import * as T from "three";
import { clearView, randomStream } from "./models";
import { horizon, silhouettes } from "./horizon";
import { forestLayers } from "./orchard";
import { CONFIG } from "./config";
import { MOLE } from "./moleconfig";
import { soil } from "./ground";
import { skylight } from "./skylight";
import { tintTerrain, type Climate } from "./climate";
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
export const terrainSites = lawns.map(({ dir, flat }) => ({ dir, extent: Math.max(12, flat + 3) }));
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
export function height(p: T.Vector3) {
  let h = terrainHeight(p);
  if (p.y > 0.949) return h;
  for (let i = 0; i < lawns.length; i++) {
    const area = lawns[i],
      d = p.distanceToSquared(area.dir);
    if (d < (area.fade / R) ** 2) {
      const dist = Math.sqrt(d) * R;
      // Taper both shoulders where neighbouring clearings meet. An early
      // return at a fade boundary would cut a vertical step into the next one.
      h = T.MathUtils.lerp(area.floor, h, T.MathUtils.smoothstep(dist, area.flat, area.fade));
      if(area===districts.fire && dist<30.1)h+=craterRim(dist);
    }
  }
  return h;
}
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

export function landscape(scene: T.Scene) {
  const obstacles = new Obstacles();
  const world = new T.Group();
  scene.add(world);

  const p = new T.Vector3(),
    clock = { value: 0 };
  const groundMaterial = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  groundMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = clock;
    shader.vertexShader =
      "varying vec3 coast;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ncoast=position;");
    shader.fragmentShader =
      "varying vec3 coast; uniform float coastTime;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    float depth=282.-length(coast);
    // Irregular bands of paint soften the broad flats. World-coordinate
    // noise has no texture seam at a pole or between neighbouring tiles.
    if(depth<-.15){
      vec3 d=coast;
      float u=dot(d,vec3(.87,.51,-.34));
      float v=dot(d,vec3(-.37,.93,.64));
      float w=dot(d,vec3(.22,-.46,.91));
      float fleck=sin(u*3.87+cos(w*5.33)+1.1*sin(3.31*v))*sin(4.26*v+cos(2.69*w));
      float brush=cos(v*.836+.63*sin(1.673*u))*sin(1.357*w+.934*cos(.76*u));
      float pigment=smoothstep(.416,.465,brush+.072*fleck)-.51*smoothstep(.257,.306,-brush);
      float grain=sin(13.*u+2.*cos(w*8.))*cos(18.*w+sin(v*14.));
      float sunpatch=smoothstep(-.3,.8,brush+.18*fleck);
      outgoingLight*=1.+(.143*pigment+.062*fleck+.037*grain)*smoothstep(.18,2.8,-depth);
      float lawn=smoothstep(.01,.16,diffuseColor.g-diffuseColor.r);
      outgoingLight+=lawn*sunpatch*vec3(.113,.057,.004);
      if(coast.y>264.) {
        float path=abs(coast.x+.38*sin(.76*coast.z))+.07*grain+.09*fleck;
        float trail=(1.-smoothstep(1.03,1.65,path))*(1.-smoothstep(3.,5.,coast.z))*smoothstep(-13.,-8.,coast.z);
        outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.8,.96,.63)+vec3(.33,.028,.017),.84*trail);
      }
    }
    if(depth>-.18){
      vec2 uv=coast.xz*1.65;
      float wav=sin(uv.x+cos(uv.y*1.36+coastTime)+coastTime)+cos(uv.y+cos(uv.x*.8+coastTime*.7));
      float ray=pow(max(1.-abs(wav)*.65,0.),6.);
      outgoingLight+=vec3(.16,.52,.49)*(.38*ray+.08)*(1.-smoothstep(10.,32.,depth));
    }
    #include <opaque_fragment>`,
      );
  };
  const seaMat = new T.MeshPhongMaterial({
    color: 0x0fbcdc,
    flatShading: true,
    shininess: 49,
    specular: 0x98e7ff,
    transparent: true,
    opacity: 0.85,
    side: T.DoubleSide,
    depthWrite: false,
  });
  seaMat.forceSinglePass = true;
  seaMat.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = clock;
    shader.vertexShader =
      "attribute float seaDepth; attribute vec3 oceanPaint; varying float shelf; varying vec3 coast,waterTone;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncoast=position; shelf=seaDepth; waterTone=oceanPaint;",
      );
    shader.fragmentShader =
      "varying float shelf; varying vec3 coast,waterTone; uniform float coastTime;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      float w=sin(dot(coast,vec3(.8,.53,1.6))+coastTime+sin(coast.x*1.3+coastTime));
      float glitter=smoothstep(.89,.99, w*cos(dot(coast,vec3(.43,.23,2.36))-coastTime*.85));
      float f=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
      outgoingLight=mix(outgoingLight,waterTone*(.33+.47*dot(outgoingLight,vec3(.33,.47,.2))),.71*(1.-smoothstep(258.,273.,coast.y)));
      outgoingLight+=vec3(.95,.97,.90)*glitter+vec3(.12,.23,.29)*f+vec3(.02,.08,.11);
      float foam=0.;
      if(shelf<1.85){
        float lacing=sin(dot(coast,vec3(1.7,2.1,1.8))+coastTime*1.7);
        float d=shelf+.104*w+.086*lacing;
        float line=.32+.125*sin(1.8*coastTime+lacing*.48);
        foam=(1.-smoothstep(.022,.106,abs(d-line)))*.54;
        foam+=.36*(1.-smoothstep(.02,.15,abs(d-line*2.-.1)))*smoothstep(-.8,.64,w);
        foam+=.41*(1.-smoothstep(.05,.43,d));
      }
      outgoingLight+=foam*vec3(.78,.88,.74);
      diffuseColor.a=gl_FrontFacing?min(.98,.57+.36*f+glitter*.075+foam*.53):.40;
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
  const clouds = batch(new T.SphereGeometry(1, 9, 6), 0xfffaff, 320);
  clouds.castShadow = false;
  for (let i = 0; i < 320; i++) {
    if (i % 5 === 0) p.setFromSphericalCoords(1, Math.acos(random() * 2 - 1), random() * 6.28);
    dummy.position
      .copy(p)
      .multiplyScalar(343)
      .addScaledVector(new T.Vector3().crossVectors(p, Y).normalize(), (i % 5) * 7);
    dummy.quaternion.setFromUnitVectors(Y, p);
    dummy.scale.set(8 + random() * 5, 3 + random() * 5, 8);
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
      },
      vertexShader: `
      varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec3 dir;
      uniform vec3 horizon,zenith,up,sun,biome;
      uniform float day;
      void main(){
        vec3 ray=normalize(dir);
        float h=dot(ray,up);
        float disc=clamp(dot(ray,sun),0.,1.);
        vec3 col=mix(horizon,zenith,smoothstep(-.17,.46,h));
        col+=vec3(1.,.76,.36)*day*(.38*pow(disc,12.)+smoothstep(.996,.9966,disc)*1.5);
        // Layers of high sunlit cloud behind the solid foreground clouds.
        if (h>.01 && h<.64 && day>.01) {
          vec3 q=(ray-up*h)/(h+.19);
          float x=dot(q,vec3(5.2,1.7,2.5))+.024*biome.z;
          float z=dot(q,vec3(-1.3,3.1,5.1));
          float roll=sin(x+.43*cos(z))+cos(z+sin(x*1.71))+.42*sin(x*3.12+z*2.47)+.11*sin(7.*z+2.3*x);
          float high=smoothstep(.62,1.33,roll)*smoothstep(.01,.16,h)*(1.-smoothstep(.27,.64,h));
          col=mix(col,vec3(1.,.932,.883),high*day*.63);
        }
        vec3 grid=floor(ray*375.);
        float star=fract(sin(dot(grid,vec3(213.2,18.57,71.321)))*10972.);
        float galaxy=biome.x, frost=biome.y;
        float visibleStars=max(1.-day,galaxy);
        col+=vec3(.8,.95,1.)*step(.998-galaxy*.004,star)*visibleStars*smoothstep(-.11,.391,h);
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
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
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
  ) {
    world.visible = !cave;
    if (cave) return;
    clock.value = time;
    if (!reduced) wind.value = time;
    sky.position.copy(cam.position);
    uniforms.up.value.copy(up);
    uniforms.sun.value.copy(light).sub(cam.position).normalize();
    uniforms.day.value = day;
    localLight.skyFx.value.z=reduced?0:time;
    fog.density=localLight.colour(up,day,uniforms.zenith.value,uniforms.horizon.value);
    const immersion = T.MathUtils.smoothstep(underwater, 0, 0.67);
    sky.visible = immersion < 1;
    fog.color.copy(uniforms.horizon.value);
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
    const reach = horizon(cam.position.length(), solid);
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

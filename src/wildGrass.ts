// Painted grass for the whole planet. It is planted in patches ahead of Solen
// and lifted behind them, so one small bed covers every country. A patch always
// grows back the same way. Purely decorative, with no collision.
import * as T from "three";
import { mentors, villagers } from "./atlas";
import type { Climate } from "./climate";
import type { Spring } from "./meadowGrass";
import { climateAt, craterRadius, districts, height, hideaways, onRift, R, worn, type Obstacles } from "./world";

// How thickly it grows, how tall, its tint, and how often it flowers.
const countries: Record<Climate, [number, number, number, number, number, number]> = {
  meadow: [1, 1, 1, 1, 1, 0.16],
  sea: [0.8, 1, 0.85, 1.08, 1.1, 0.14],
  highlands: [0.9, 1.1, 1.12, 1.02, 0.92, 0.2],
  copper: [0.45, 0.85, 1.75, 1.02, 0.62, 0.06],
  forest: [1, 1.2, 0.72, 0.95, 0.9, 0.1],
  fire: [0.3, 0.8, 1.5, 0.55, 0.75, 0.04],
  ice: [0.35, 0.7, 1.35, 1.45, 2, 0.05],
  star: [0.7, 1, 0.95, 0.72, 1.9, 0.16],
  picnic: [1, 1, 1.1, 1.08, 0.9, 0.3],
  bells: [0.9, 1, 1.35, 1.08, 0.75, 0.22],
  whistle: [1, 1.15, 0.8, 1.12, 1.25, 0.12],
  morning: [0.75, 1, 1.55, 0.9, 1.25, 0.25],
};
// Six faces of a cube laid over the sphere, each cut into squares of about
// fourteen metres.
const across = 32,
  patches = 96,
  each = 112,
  reach = 50,
  ahead = 58,
  headland = 62;

export function wildGrass(scene: T.Scene, shape: T.BufferGeometry, paint: (spring: Spring) => T.Material) {
  const spring: Spring = { value: new T.Vector4(0, 0, 0, reach) },
    geo = shape.clone(),
    card = new T.InstancedBufferAttribute(new Float32Array(patches * each * 2), 2);
  geo.setAttribute("card", card);
  const bed = new T.InstancedMesh(geo, paint(spring), patches * each),
    tint = new T.InstancedBufferAttribute(new Float32Array(patches * each * 3), 3),
    seats = bed.instanceMatrix;
  bed.instanceColor = tint;
  bed.receiveShadow = true;
  bed.frustumCulled = false;
  (seats.array as Float32Array).fill(0);
  scene.add(bed);

  // Places to look for bare patches, nearest first.
  const looks: [number, number][] = [];
  for (let x = -ahead; x <= ahead; x += 7)
    for (let z = -ahead; z <= ahead; z += 7) if (Math.hypot(x, z) <= ahead) looks.push([x / R, z / R]);
  looks.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const keys = new Int32Array(patches).fill(-1),
    middles = Array.from({ length: patches }, () => new T.Vector3()),
    people = [...Object.values(mentors), ...villagers.map((v) => v.pos)].map((p) => p.clone().normalize()),
    nooks = Object.values(hideaways);
  let walls: Obstacles[] = [];
  const Y = new T.Vector3(0, 1, 0),
    here = new T.Vector3(),
    last = new T.Vector3(),
    side = new T.Vector3(),
    front = new T.Vector3(),
    look = new T.Vector3(),
    up = new T.Vector3(),
    spot = new T.Vector3(),
    size = new T.Vector3(),
    turn = new T.Quaternion(),
    spin = new T.Quaternion(),
    seat = new T.Matrix4(),
    near = new Int32Array(160),
    nearWall = new Int32Array(160);
  let settled = false,
    seed = 1;

  // @frame-begin
  function chance() {
    seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d);
    seed = Math.imul(seed ^ (seed >>> 12), 0x297a2d39) + 0x6d2b79f5;
    seed ^= seed >>> 15;
    return (seed >>> 0) / 4294967296;
  }
  function patchAt(p: T.Vector3) {
    const x = Math.abs(p.x),
      y = Math.abs(p.y),
      z = Math.abs(p.z);
    let face = 0,
      a = 0,
      b = 0;
    if (y >= x && y >= z) {
      face = p.y > 0 ? 0 : 1;
      a = p.x / y;
      b = p.z / y;
    } else if (x >= z) {
      face = p.x > 0 ? 2 : 3;
      a = p.y / x;
      b = p.z / x;
    } else {
      face = p.z > 0 ? 4 : 5;
      a = p.x / z;
      b = p.y / z;
    }
    const i = Math.min(across - 1, Math.floor(((Math.atan(a) * 4) / Math.PI + 1) * 0.5 * across)),
      j = Math.min(across - 1, Math.floor(((Math.atan(b) * 4) / Math.PI + 1) * 0.5 * across));
    return (face * across + i) * across + j;
  }
  function pointIn(key: number, u: number, v: number, out: T.Vector3) {
    const j = key % across,
      i = Math.floor(key / across) % across,
      face = Math.floor(key / (across * across));
    const a = Math.tan((((i + u) / across) * 2 - 1) * Math.PI * 0.25),
      b = Math.tan((((j + v) / across) * 2 - 1) * Math.PI * 0.25),
      way = face % 2 ? -1 : 1;
    if (face < 2) out.set(a, way, b);
    else if (face < 4) out.set(way, a, b);
    else out.set(a, b, way);
    return out.normalize();
  }
  // Paths, people, trunks, walls, lava and the Hollow's ground stay clear.
  function blocked(p: T.Vector3, posts: number) {
    if (p.y > 0 && Math.hypot(p.x, p.z) * R < headland) return true;
    if (onRift(p) || worn(p) > 0.12) return true;
    if (p.distanceTo(districts.fire.dir) * R < craterRadius + 3) return true;
    for (let i = 0; i < nooks.length; i++) if (p.distanceToSquared(nooks[i].dir) < (7 / R) ** 2) return true;
    for (let i = 0; i < people.length; i++) if (p.distanceToSquared(people[i]) < (2.2 / R) ** 2) return true;
    for (let i = 0; i < posts; i++) {
      const post = walls[nearWall[i]].posts[near[i]];
      if (p.distanceToSquared(post.axis) < ((post.width + 0.45) / R) ** 2) return true;
    }
    return false;
  }
  function put(at: number, cell: number, wide: number, tall: number, r: number, g: number, b: number, h: number) {
    turn.setFromUnitVectors(Y, up).multiply(spin.setFromAxisAngle(Y, chance() * Math.PI * 2));
    seat.compose(spot.copy(up).multiplyScalar(R + h - 0.05), turn, size.set(wide, tall, wide));
    seat.toArray(seats.array, at * 16);
    card.setXY(at, cell % 4, cell >> 2);
    const light = 0.9 + chance() * 0.16;
    tint.setXYZ(at, r * light, g * light, b * light);
  }
  function grow(slot: number, key: number) {
    keys[slot] = key;
    const middle = pointIn(key, 0.5, 0.5, middles[slot]);
    seed = Math.imul(key + 11, 0x9e3779b1);
    let posts = 0;
    for (let w = 0; w < walls.length; w++) {
      const list = walls[w].posts;
      for (let i = 0; i < list.length && posts < near.length; i++) {
        if (middle.distanceToSquared(list[i].axis) > ((12 + list[i].width) / R) ** 2) continue;
        near[posts] = i;
        nearWall[posts++] = w;
      }
    }
    const from = slot * each;
    let n = 0;
    for (let i = 0; i < each && n < each - 1; i++) {
      pointIn(key, chance(), chance(), up);
      const roll = chance(),
        h = height(up);
      if (h < 1.05 || h > 19 || blocked(up, posts)) continue;
      const land = climateAt(up),
        [thick, tall, r, g, b, bloom] = countries[land];
      // Open lawn lies between broad drifts of deep grass. It thins toward
      // the sand and the bare tops.
      const x = up.x * R,
        y = up.y * R,
        z = up.z * R,
        drift = Math.sin(x * 0.17 + 1.3 * Math.sin(z * 0.11 + y * 0.07)) + Math.sin(z * 0.21 - x * 0.07 + y * 0.13);
      let keep = thick * Math.min(1, (h - 0.6) / 1.6) * (1 - T.MathUtils.smoothstep(h, 12, 19));
      if (drift < -0.7) keep *= 0.3;
      if (roll > keep) continue;
      const s = (0.52 + chance() * 0.36 + Math.max(0, drift) * 0.1) * tall,
        kind = chance();
      put(from + n++, kind < 0.4 ? 0 : kind < 0.74 ? 1 : kind < 0.88 ? 2 : 3, s * 1.15, s * (kind > 0.88 ? 1.25 : 0.95), r, g, b, h);
      const swell = Math.max(0, Math.sin(x * 0.31 + y * 0.23 + 2) * Math.cos(z * 0.27 - y * 0.19 - 0.6));
      if (chance() > bloom * (0.5 + swell * 2.4)) continue;
      const pick = chance(),
        patch = Math.sin(x * 0.12 - z * 0.09 + y * 0.1),
        f = 0.5 + chance() * 0.3;
      let cell = patch > -0.1 ? (pick < 0.5 ? 4 : pick < 0.82 ? 5 : 6) : pick < 0.6 ? 6 : pick < 0.86 ? 7 : 4;
      if (land === "ice") cell = 7;
      if (land === "fire") cell = 4;
      if (land === "star") put(from + n++, cell, f, f * 1.12, 0.8, 0.76, 1.5, h);
      else put(from + n++, cell, f, f * 1.12, 1, 1, 1, h);
    }
    (seats.array as Float32Array).fill(0, (from + n) * 16, (from + each) * 16);
    seats.addUpdateRange(from * 16, each * 16);
    card.addUpdateRange(from * 2, each * 2);
    tint.addUpdateRange(from * 3, each * 3);
    seats.needsUpdate = card.needsUpdate = tint.needsUpdate = true;
  }
  // Two patches a frame at most, so a warp fills in over a moment.
  function follow(pos: T.Vector3) {
    spring.value.set(pos.x, pos.y, pos.z, reach);
    here.copy(pos).normalize();
    if (settled && here.distanceToSquared(last) < (2 / R) ** 2) return;
    last.copy(here);
    side.set(1, 0, 0);
    if (Math.abs(here.x) > 0.9) side.set(0, 0, 1);
    side.projectOnPlane(here).normalize();
    front.crossVectors(here, side);
    let grown = 0;
    settled = false;
    for (let i = 0; i < looks.length; i++) {
      look.copy(here).addScaledVector(side, looks[i][0]).addScaledVector(front, looks[i][1]).normalize();
      const key = patchAt(look);
      let slot = 0;
      while (slot < patches && keys[slot] !== key) slot++;
      if (slot < patches) continue;
      if (grown === 2) return;
      slot = 0;
      while (slot < patches && keys[slot] >= 0 && middles[slot].distanceTo(here) * R < ahead + 12) slot++;
      if (slot === patches) break;
      grow(slot, key);
      grown++;
    }
    settled = true;
  }
  // @frame-end

  return {
    bed,
    follow,
    // Plant round these once the villages and rocks are standing.
    avoid(list: Obstacles[]) {
      walls = list;
      keys.fill(-1);
      settled = false;
    },
  };
}

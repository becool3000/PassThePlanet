// What is drawn is what is solid. Builders place round posts by hand for the
// trunks and towers that need an exact shape. Everything else that stands on the
// ground is measured here from its own model, once, as the world loads: walls,
// crates, pipes and rocks fill small columns, and each becomes a post that stops a
// body and holds up a foot. Leaves, flowers, hoops, ropes and lights stay soft.
import * as T from "three";
import { beacons, mentors, pickups, secrets, villagers } from "./atlas";
import { arches, at, bells, braziers, buds, dial, fountain, gustGates, mirrors, perches, seedPatch, valves, ventsOfFire } from "./excursions";
import { height, Obstacles, R } from "./world";

// A column is this wide, and its height is kept in slices this deep.
const cell = 0.5,
  slice = 0.4,
  slices = 30,
  // Things lower than a step are walked over, and things that begin above the
  // waist are walked under.
  step = 0.5,
  waist = 1.2,
  round = 0.29;

type Column = { ground: number; high: Float32Array; bits: number; top: number; low: number; axis: T.Vector3; i: number; j: number };

export function solids(scene: T.Object3D, placed: Obstacles) {
  const out = new Obstacles(),
    // Room to stand is kept round everything that has to be reached.
    clear = [
      ...[...pickups, ...secrets].map((p) => p.pos),
      ...[beacons, arches, bells, braziers, buds, dial, fountain, gustGates, mirrors, seedPatch, valves, ventsOfFire].flat(),
      ...Object.values(mentors),
      ...villagers.map((v) => v.pos),
      // The way in between the roots of the great tree.
      ...[0, 1, 2, 3, 4].map((i) => at("forest", -5.86 - 0.9 * i, -4.36 - 0.67 * i, 0.4)),
    ].map((p) => ({ axis: p.clone().normalize(), alt: p.length() - R }));
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o.userData.hard) harden(o.userData.hard as T.Mesh[], placed, clear, out);
  });
  return out;
}

function harden(meshes: T.Mesh[], placed: Obstacles, clear: { axis: T.Vector3; alt: number }[], out: Obstacles) {
  const middle = new T.Vector3();
  for (const m of meshes) middle.add(m.geometry.boundingSphere!.center.clone().applyMatrix4(m.matrixWorld));
  const up = middle.normalize(),
    right = new T.Vector3(0, 0, 1);
  if (Math.abs(up.z) > 0.9) right.set(1, 0, 0);
  right.projectOnPlane(up).normalize();
  const back = new T.Vector3().crossVectors(right, up),
    columns = new Map<number, Column>(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    p = new T.Vector3();
  const key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048;
  function mark() {
    const r = p.length(),
      deep = p.dot(up);
    if (deep < r * 0.5) return;
    const i = Math.round((R * p.dot(right)) / deep / cell),
      j = Math.round((R * p.dot(back)) / deep / cell);
    if (Math.abs(i) > 2000 || Math.abs(j) > 2000) return;
    let col = columns.get(key(i, j));
    if (!col) {
      const axis = up
        .clone()
        .addScaledVector(right, (i * cell) / R)
        .addScaledVector(back, (j * cell) / R)
        .normalize();
      col = { ground: height(axis), high: new Float32Array(slices), bits: 0, top: -Infinity, low: Infinity, axis, i, j };
      columns.set(key(i, j), col);
    }
    const h = r - R - col.ground,
      n = Math.floor(h / slice);
    if (n < 0 || n >= slices) return;
    col.bits |= 1 << n;
    col.high[n] = Math.max(col.high[n], h);
  }
  for (const m of meshes) {
    const at = m.geometry.getAttribute("position"),
      index = m.geometry.index!.array,
      ranges = (m.userData.firm as number[] | undefined) ?? [0, index.length];
    for (let k = 0; k < ranges.length; k += 2)
      for (let t = ranges[k]; t < ranges[k + 1]; t += 3) {
        a.fromBufferAttribute(at, index[t]).applyMatrix4(m.matrixWorld);
        b.fromBufferAttribute(at, index[t + 1]).applyMatrix4(m.matrixWorld);
        c.fromBufferAttribute(at, index[t + 2]).applyMatrix4(m.matrixWorld);
        const cuts = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.3));
        for (let x = 0; x <= cuts; x++)
          for (let y = 0; y <= cuts - x; y++) {
            p.copy(a)
              .multiplyScalar(cuts - x - y)
              .addScaledVector(b, x)
              .addScaledVector(c, y)
              .divideScalar(cuts);
            mark();
          }
      }
  }
  // The unbroken run of each column that starts at the ground.
  for (const col of columns.values()) {
    let n = 0;
    while (n < slices && !((col.bits >> n) & 1)) n++;
    if (n * slice > waist) continue;
    col.low = n * slice;
    // The top is the true one, so that a foot rests on the paint.
    for (; n < slices && ((col.bits >> n) & 1 || (col.bits >> (n + 1)) & 1); n++) col.top = Math.max(col.top, col.high[n]);
  }
  const walled = (i: number, j: number) => (columns.get(key(i, j))?.top ?? 0) > 1.6;
  // Under a roof with a wall on every side is inside, and is filled in, so that
  // nobody who lands on the roof drops into the house.
  for (const col of columns.values()) {
    if (col.top > 0 || !col.bits) continue;
    let sides = 0;
    for (let s = 0; s < 8; s++) {
      const di = [1, 1, 0, -1, -1, -1, 0, 1][s],
        dj = [0, 1, 1, 1, 0, -1, -1, -1][s];
      for (let n = 1; n < 18; n++)
        if (walled(col.i + di * n, col.j + dj * n)) {
          sides++;
          break;
        }
    }
    if (sides < 8) continue;
    col.low = 0;
    col.top = col.high[31 - Math.clz32(col.bits)];
  }
  const foot = new T.Vector3(),
    ledges = perches.filter((o) => o.normal.dot(up) > 0.8);
  for (const col of columns.values()) {
    if (col.top < step) continue;
    const bottom = col.ground;
    let top = col.ground + col.top;
    // A perch catches feet by its own rules. The wall below it stops short of the
    // lip, which leaves room to climb the last of it.
    for (const o of ledges) if (o.normal.distanceToSquared(col.axis) < ((o.radius + 0.75) / R) ** 2) top = Math.min(top, o.altitude - 0.42);
    if (top < bottom + step) continue;
    if (placed.covers(col.axis, col.ground + Math.min(1, col.top / 2))) continue;
    if (clear.some((k) => k.alt < top + 0.1 && k.alt > bottom - 1.6 && k.axis.distanceToSquared(col.axis) < (1.05 / R) ** 2)) continue;
    out.add(foot.copy(col.axis).multiplyScalar(R + bottom), round, top - bottom);
  }
}

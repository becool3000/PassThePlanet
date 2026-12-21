// Real model and saving code in Node. The controller tour separately visits
// each flower from a fresh save and invites, dismisses, then changes friends.
import { strict as assert } from "node:assert";
import { createServer } from "vite";
import * as T from "three";
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  optimizeDeps: { noDiscovery: true, include: [] },
});
const { R, climateAt, height, siteFrame, surfaceNormal } = await vite.ssrLoadModule("/src/world.ts");
const { pickups, secrets, areaOf, gems } = await vite.ssrLoadModule("/src/atlas.ts");
const { wildlife, species, sightings } = await vite.ssrLoadModule("/src/wildlife.ts");
const { roosts } = await vite.ssrLoadModule("/src/roosts.ts");
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
const { Progress } = await vite.ssrLoadModule("/src/progress.ts");
await vite.close();

const sites = pickups.filter((g) => g.animal),
  field = [...pickups, ...secrets].filter((g) => areaOf(g.region) === "meadow");
assert.equal(sites.length, species.length * 3);
assert.equal(new Set(species.map((k) => wildlife[k].name)).size, species.length);
const motion = new Motion(),
  scene = new T.Scene();
const book = new Progress();
const { frame, friend, homes } = roosts(scene, book, motion);
let far = 0,
  original = 0;
const outside = field.filter((g) => !g.animal).map((g) => g.pos.clone().normalize());
const extras = sites.map((g) => g.pos.clone().normalize());
const p = new T.Vector3();
for (let i = 0; i < 120000; i++) {
  p.setFromSphericalCoords(1, Math.acos((i + 0.5) / 60000 - 1), i * 2.399963229728653);
  let v = 0;
  for (const n of outside) v = Math.max(v, p.dot(n));
  original = Math.max(original, R * Math.acos(v));
  for (const n of extras) v = Math.max(v, p.dot(n));
  far = Math.max(far, R * Math.acos(v));
}
assert.ok(far < 90, "Remote headlands have a reason to visit");
console.log(
  "PASS · Maximum sampled distance to a find at 120,000 points",
  original.toFixed(1),
  "m before flowers,",
  far.toFixed(1),
  "m now",
);

let frames = 0;
for (const key of species) {
  assert.equal(book.invite(key), false);
  const cohort = sites.filter((g) => g.animal === key);
  assert.equal(cohort.length, 3);
  let n = 0;
  for (const g of cohort) {
    const up = g.pos.clone().normalize(),
      y = height(up);
    const home = homes.find((h) => h.id === g.id);
    assert.equal(climateAt(up), key);
    assert.equal(home.wet, y < 0);
    assert.ok(
      outside.every((v) => R * v.angleTo(up) > 27),
      "Separate finds",
    );
    const normal = y > 0 ? surfaceNormal(up, y, new T.Vector3()) : up;
    assert.ok(home.pad.getWorldDirection(p).dot(normal) < 0.01);
    const actual = new T.Vector3(0, 1, 0).applyQuaternion(home.pad.getWorldQuaternion(new T.Quaternion()));
    assert.ok(normal.dot(actual) > 0.999);
    const spot = home.root.position;
    const axis = siteFrame(up).back;
    const eye = spot.clone().addScaledVector(axis, -8).addScaledVector(up, 3);
    frame(1, 1 / 60, "meadow", spot, axis, eye);
    assert.equal(home.root.visible, true);
    assert.equal(home.known, false);
    book.collect(g.id);
    assert.equal(sightings(book.found, key), ++n);
    if (n === 1) assert.ok(book.invite(key));
    for (let i = 0; i < 80; i++) {
      axis.applyAxisAngle(up, 0.213);
      motion.horizontal.copy(axis).multiplyScalar(i % 12 === 0 ? 0 : 24);
      motion.reduced = i >= 66;
      const centre = spot.clone().addScaledVector(up, 2.71 * Math.sin((Math.PI * i) / 80));
      frame(1 + i / 60, 1 / 60, "meadow", centre, axis, eye);
      scene.updateMatrixWorld();
      assert.ok(home.known && friend.visible);
      assert.equal(friend.children.at(-1).visible, n === 3);
      assert.equal(friend.children.filter((g) => g.visible && g.isGroup).length, 1);
      assert.ok(Math.abs(friend.quaternion.length() - 1) < 1e-6);
      const delta = friend.position.clone().sub(centre);
      assert.ok(delta.dot(up) > 1.28 && delta.dot(up) < 2.69, "vertical clearance");
      assert.ok(delta.projectOnPlane(up).length() >= 1.41999, "clear of the player");
      assert.ok(home.body.matrixWorld.elements.every(Number.isFinite));
      frames++;
    }
    frame(4, 0.017, "hidden", spot, axis, eye);
    assert.equal(home.root.visible, false);
    assert.equal(friend.visible, false);
    const saved = new Progress(undefined, false, book.data);
    assert.equal(saved.data.companion, key);
    assert.equal(sightings(saved.found, key), n);
  }
}
console.log("PASS ·", sites.length, "flowers, 12 families and gold stars,", frames, "frames of turns and jumps");
const backup = new Progress();
assert.ok(backup.review(book.backup()).apply());
assert.equal(backup.data.companion, "");
assert.ok(backup.invite("fire"));
assert.ok(backup.invite("fire"));
assert.equal(backup.data.companion, "");
assert.equal(new Progress(undefined, false, { companion: "fire" }).data.companion, "");
const legacy = {
  ribbons: 0,
  found: [...pickups, ...secrets].filter((item) => !item.animal).map((item) => item.id),
};
const old = new Progress(undefined, false, legacy);
assert.ok(gems.every((_, i) => old.finishedCut(i)));
const fresh = new Progress(undefined, false, { ...legacy, edition: 2 });
for (const gem of sites) assert.ok(!fresh.finishedCut(gem.tier));
console.log("PASS · Previous prizes, local choices and shared discoveries");

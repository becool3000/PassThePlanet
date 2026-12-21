// Simulate every departure with the live controller and scenery. Include
// the last bend back to the original flower and both kinds of dismount.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const v = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const load = (id) => v.ssrLoadModule("/src/" + id + ".ts");
const { SkyRide, itinerary } = await load("flights");
const { Motion } = await load("motion");
const { Progress, flightPrice } = await load("progress");
const { species, roostId, wildlife } = await load("wildlife");
const { landscape, Vicinity, R, height, bearing, hideaways } = await load("world");
const { outcrops } = await load("outcrops"),
  { wildSpots } = await load("habitats");
const { wonders } = await load("wonders"),
  { buildWonder } = await load("wonderArt");
const { sites } = await load("excursions"),
  { buildDistrict } = await load("fieldArt");
const { pickups, secrets } = await load("atlas");
const { roosts } = await load("roosts");
const { CONFIG } = await load("config");
await v.close();
const { obstacles } = landscape(new T.Scene());
obstacles.join(outcrops(wildSpots()).obstacles);
for (const w of wonders) obstacles.join(buildWonder(w).obstacles);
for (const key of sites) obstacles.join(buildDistrict(key).obstacles);
const nearby = new Vicinity(obstacles.posts, 19);
const city = new T.Vector3(...CONFIG.city.dir).normalize();
const p = { forward: new T.Vector3(), up: new T.Vector3(), altitude: 0, velocity: 0 };
const motion = new Motion(),
  ride = new SkyRide(p, motion);
const previous = new T.Vector3(),
  pos = new T.Vector3(),
  eye = new T.Vector3(),
  axis = new T.Vector3();
const book = new Progress();
const scene = new T.Scene();
const pets = roosts(scene, book, motion, ride);
const board = scene.getObjectByName("Wild sky ride");
const inventory = board.children.length;
const sign = scene.getObjectByName("Sky ride stop");
const clock = 1 / 60;
let frames = 0,
  rides = 0,
  nearest = 100,
  low = 100,
  maximum = 0,
  turn = 0,
  deck = 100,
  miss = 0;
for (const key of species) {
  const path = itinerary(key);
  const directions = wildlife[key].sites.map((a) => bearing(...a));
  directions.push(hideaways[key].dir);
  for (const [i, stop] of path.stops.entries()) {
    const d = path.sample(stop, pos).angleTo(directions[i]) * R;
    miss = Math.max(miss, d);
    assert.ok(d < 3.4, key + " flyby " + i);
  }
  for (let n = 0; n < 3; n++) {
    motion.reduced = n === 1;
    ride.board(key, n);
    assert.ok(motion.onKite);
    const seen = new Set();
    previous.copy(p.forward);
    pos.copy(p.up).multiplyScalar(R + p.altitude);
    let steps = 0;
    while (motion.onKite) {
      assert.ok(++steps < 7800, key + " loop finishes");
      frames++;
      const dist = ride.metres;
      const controls = { actionHeld: steps > 270 && steps < 393, run: true };
      ride.step(clock, controls, n - 1, 1, 0);
      assert.ok(ride.metres >= dist && Math.abs(motion.bank) < 0.7);
      assert.equal(ride.overlook, 0, "Leave the camera alone while boosting");
      // Rotate the camera separately in the exit test.
      turn = Math.max(turn, (previous.angleTo(p.forward) * 60 * 180) / Math.PI);
      previous.copy(p.forward);
      assert.ok(Math.abs(p.forward.dot(p.up)) < 1e-6);
      if (ride.next >= 0 && ride.remaining < 3) seen.add(ride.next);
      const off = axis.copy(p.up).multiplyScalar(p.altitude + R);
      maximum = Math.max(maximum, pos.distanceTo(off) * 60);
      pos.copy(off);
      const floor = Math.max(0, height(p.up));
      low = Math.min(low, p.altitude - floor);
      if (city.distanceTo(p.up) * R < CONFIG.city.deckRadius + 4)
        deck = Math.min(deck, CONFIG.city.deckAlt - p.altitude);
      for (const o of nearby.near(p.up)) {
        if (o.axis.distanceTo(p.up) * R > Math.max(o.width, o.tip) + 2.28) continue;
        nearest = Math.min(nearest, p.altitude - o.top);
        assert.ok(p.altitude > o.top + 1, key + " clearance at " + Math.round(dist) + " m");
      }
      if (steps % 6 === 0) {
        eye.copy(pos).addScaledVector(p.forward, -11).addScaledVector(p.up, 5);
        pets.frame(frames / 60, 0.05, "meadow", pos, p.forward, eye);
        assert.equal(board.visible, motion.onKite);
        assert.equal(board.children.length, inventory);
        assert.ok(Number.isFinite(board.quaternion.w));
      }
    }
    assert.equal(seen.size, 3, key + " visits both other flowers and the landmark");
    assert.ok(
      !seen.has(n) && seen.has(3) && ride.next === -1 && ride.remaining === 0,
      "No false stops at the start or at the seam",
    );
    assert.ok(directions[n].distanceTo(p.up) * R < 0.1, "Returns to flower " + n);
    assert.ok(!motion.grounded && motion.horizontal.length() < 0.01);
    rides++;
  }
  // Hands off the stick. The sign should give the player advance
  // notice and a long enough window for a deliberate downward exit.
  motion.reduced = false;
  ride.board(key, 0);
  const observed = new Set();
  const windows = [0, 0, 0, 0];
  book.collect(roostId(key, 1));
  let seconds = 0;
  while (motion.onKite) {
    assert.ok(seconds < 180);
    ride.step(clock, {}, 0, 0, 0);
    seconds += clock;
    const { next, remaining } = ride;
    if (next < 0) continue;
    if (Math.abs(remaining) <= 4.4) {
      windows[next]++;
      assert.ok(ride.speed <= 9.25, "Unhurried stop");
      assert.ok(ride.overlook >= 0.53, "Look down when the flower passes under the sail");
    }
    // One flower is only 41 metres beyond the whale. Its sign takes
    // over after the first drop window, before the next approach.
    if (!observed.has(next) && remaining < 35) {
      assert.ok(remaining > 34, key + " sign before approach");
      observed.add(next);
      pos.copy(p.up).multiplyScalar(R + p.altitude);
      eye.copy(pos).addScaledVector(p.forward, -10).addScaledVector(p.up, 5);
      pets.frame(seconds, clock, "meadow", pos, p.forward, eye);
      assert.ok(sign.visible && sign.position.angleTo(directions[next]) * R < 0.001);
      assert.equal(sign.children.filter((c) => c.visible).length, 1);
      assert.ok(sign.children[next === 3 ? 1 : next === 1 ? 2 : 0].visible, "Correct tick, star or flower");
    }
  }
  assert.equal(observed.size, 3);
  assert.ok(
    windows.slice(1).every((n) => n >= 56),
    key + " has at least 0.93 s to drop at each sign",
  );
  pets.frame(seconds, clock, "meadow", pos, p.forward, eye);
  assert.ok(!board.visible && !sign.visible);
  for (const reduce of [true, false]) {
    ride.board(key, 0);
    motion.reduced = reduce;
    while (ride.metres < path.length && ride.remaining > 2) {
      ride.step(clock, {}, 0, 0, 0, reduce ? 0 : 0.01);
      assert.equal(ride.overlook, 0, "No automatic tilt with reduced motion or manual look");
    }
  }
  for (const jump of [false, true]) {
    motion.reduced = false;
    ride.board(key, 2);
    for (let j = 0; j < 300; j++) ride.step(clock, { run: true }, 0.4, 1, j > 190 ? -0.021 : 0);
    assert.ok(p.forward.dot(ride.heading) < 0.15, "Free look");
    ride.step(clock, { jump, down: !jump }, 0, 0, 0);
    assert.ok(!motion.onKite && !motion.grounded);
    assert.ok(
      jump
        ? p.velocity > 9 && motion.horizontal.length() > 7
        : p.velocity < 0 && motion.horizontal.length() < 0.01,
    );
    assert.ok(Math.abs(p.forward.dot(p.up)) < 1e-6);
  }
}
assert.ok(deck > 12 && turn < 50 && maximum < 45 && low > 2);
console.log("PASS ·", rides, "routes", frames, "steps", obstacles.posts.length, "contact shapes");
console.log({ nearest, low, maximum, turn, deck, miss });
console.log("PASS · 12 leisurely tours, 36 signs and drop windows, both kinds of exit");
// Passes are permanent and transferable. No fake visits or negative purses.
const full = new Progress();
for (const g of [...pickups, ...secrets]) full.collect(g.id);
const old = JSON.parse(full.backup());
delete old.flights;
const fromOld = new Progress();
assert.ok(fromOld.review(JSON.stringify(old)).apply());
for (const key of species) {
  assert.ok(!book.pass(key));
  assert.ok(full.pass(key));
  assert.ok(!full.pass(key));
}
assert.equal(full.wallet, full.lifetime - species.length * flightPrice);
const review = fromOld.review(full.backup());
assert.equal(review.unlocks, 12);
assert.ok(review.apply());
assert.equal(fromOld.wallet, full.wallet);
assert.equal(fromOld.review(full.backup()).unlocks, 0);
const restored = JSON.parse(full.backup());
for (const flights of [12, ["night"], ["forest", "forest"]])
  assert.throws(() => book.review(JSON.stringify({ ...restored, flights })));
const initial = new Progress();
for (let i = 0; i < 2; i++) initial.collect(roostId(species[i], 1));
for (const g of pickups) if (initial.wallet < flightPrice && !g.animal) initial.collect(g.id);
const branch = new Progress(undefined, false, initial.data);
assert.ok(!branch.pass("forest"), "Can't buy before a sighting");
assert.ok(initial.pass(species[0]) && branch.pass(species[1]));
assert.ok(!initial.review(branch.backup()).apply(), "No double spend when merging saves");
assert.equal(initial.data.flights.length, 1);
console.log("PASS · 12 passes, one payment each, previous exports, malformed purchases and merge conflicts");

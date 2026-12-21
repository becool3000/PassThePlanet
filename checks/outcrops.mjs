// Launch and walk over concrete wild spots on the live sphere. Run after
// npm ci with node checks/outcrops.mjs. No awards or test flags in game code.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const v = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const mod = (key) => v.ssrLoadModule("/src/" + key + ".ts");
const { Motion } = await mod("motion"),
  { Progress } = await mod("progress"),
  { height, R, routeDistance, siteFrame, Vicinity } = await mod("world");
const { wildSpots } = await mod("habitats"),
  { outcrops, wildTrails } = await mod("outcrops"),
  { landmarkNames } = await mod("itinerary"),
  { wildEffects } = await mod("wildfx");
await v.close();
const terrain = outcrops(wildSpots());
const f = terrain.features;
const posts = terrain.obstacles.posts;
const far = new Vicinity(posts, 22);
const p = { forward: new T.Vector3(), up: new T.Vector3(), altitude: 0, velocity: 0 },
  m = new Motion(),
  record = new Progress();
const effects = [],
  clocks = [];
const game = wildTrails(
  terrain,
  p,
  m,
  record,
  (pos, rgb) => effects.push(rgb),
  (sun) => clocks.push(sun),
);
const delta = 1 / 60;
const rig = (item, alt = item.top) => {
  p.up.copy(item.axis);
  p.forward.copy(siteFrame(item.axis).right);
  p.altitude = alt;
  p.velocity = 0;
  m.reset(p, "meadow");
  m.choose("base");
  m.skills = {
    orbit: true,
    glide: true,
    lift: true,
    kindle: true,
    vine: true,
    dive: true,
    skate: true,
    pound: true,
    starlight: true,
  };
  game.reset();
  item.last = -100;
  record.hearts = 3;
  effects.length = clocks.length = 0;
};
const move = new T.Vector3();
function step(buttons = {}, run = false, night = false) {
  m.vent = false;
  game.wind();
  move.set(0, 0, 0);
  if (run) move.copy(p.forward);
  m.begin(delta, p, move, buttons, terrain.obstacles.support(p.up, p.altitude, height(p.up)));
  const roof = terrain.obstacles.contact(p.up, p.altitude, m.horizontal);
  p.forward.projectOnPlane(p.up).normalize();
  const floor = terrain.floor(p, Math.max(roof, m.seaFloor(height(p.up), buttons)));
  m.finish(delta, p, floor);
  const msg = game.step(delta, night);
  assert.ok(Number.isFinite(p.altitude + p.velocity + m.horizontal.length()));
  assert.ok(Math.abs(p.up.length() - 1) < 1e-8);
  return msg;
}
function spot(kind, offset = 0, test = () => true) {
  for (const q of f) {
    if (q.kind !== kind || !test(q)) continue;
    const axis = q.axis
      .clone()
      .addScaledVector(siteFrame(q.axis).right, (offset * q.radius) / R)
      .normalize();
    if (height(axis) > q.top - 0.1) continue;
    const alt = q.top + 1;
    const at = axis.clone();
    const roof = terrain.obstacles.contact(at, alt, move.set(0, 0, 0));
    if (at.distanceToSquared(axis) > 1e-11 || roof > q.top + 0.03) continue;
    terrain.floor({ up: axis, altitude: alt }, roof);
    if (terrain.standing() !== q) continue;
    rig(q);
    p.up.copy(axis);
    return q;
  }
  assert.fail("No launch site for " + kind);
}
// Teleport to the far pole or move less than 14 m within the same query.
// In both cases every obstacle close enough to touch must be present.
const check = new T.Vector3();
let tests = 0;
for (let i = 0; i < f.length; i += 9) {
  const { axis } = f[i];
  const { right } = siteFrame(axis);
  for (const slide of [0, 3, 13.98, 14.01]) {
    check
      .copy(axis)
      .addScaledVector(right, slide / R)
      .normalize();
    const set = far.near(check);
    for (const post of posts) {
      if (post.axis.distanceToSquared(check) < post.range) assert.ok(set.includes(post), "culled an active wall");
    }
    tests++;
  }
}
console.log("PASS ·", tests, "local and long-distance changes of viewpoint with", posts.length, "contacts");
spot("meadow");
step();
step({ jump: true, held: true });
assert.ok(m.popped && p.velocity >= 14, "Daisy jump");
spot("forest");
step();
assert.ok(m.popped && p.velocity > 17, "Mushroom rebound");
spot("fire");
step();
m.choose("fire");
step({ jump: true, held: true });
assert.ok(m.popped && p.velocity > 20, "Chimney jump");
spot("copper", 0, (q) => height(q.axis) < -1.2);
step();
m.choose("rock");
step({ jump: true, held: true });
for (let i = 0; i < 6; i++) step({ held: true });
for (let i = 0; i < 30 && !m.popped; i++) step({ down: i === 0 });
assert.ok(m.popped && p.velocity > 18, "Ground Pound on a drum over deep water");
spot("whistle");
step();
m.horizontal.copy(p.forward).multiplyScalar(8);
step({ jump: true, held: true }, true);
assert.ok(m.horizontal.length() > 19, "Tailwind");
spot("highlands");
m.choose("air");
const start = p.altitude;
for (let i = 0; i < 37; i++) step();
assert.ok(m.vent && p.altitude > start + 3.5, "Air rides the pennant wind");
const glide = spot("ice", 0.68, (q) => q.radius > 2.25);
assert.equal(game.nearest("ice"), glide.pos);
m.choose("ice");
step({ action: true, actionHeld: true }, true);
assert.ok(m.current > 2, "Glacier");
assert.equal(game.activated(), glide.pos);
assert.notEqual(game.nearest("ice"), glide.pos);
const sea = f.find((q) => q.kind === "sea" && height(q.axis) < -1.1);
rig(sea, -0.87);
assert.equal(game.nearest("sea"), sea.pos);
m.horizontal.copy(p.forward).multiplyScalar(6);
step({}, true);
assert.ok(m.current > 1, "Current through the fan");
assert.notEqual(game.nearest("sea"), sea.pos);
const lily = spot("lily", 0.37);
step();
assert.equal(m.floor, lily.top);
p.altitude = -1.3;
assert.equal(terrain.floor(p, -2), -2, "Pass under a lily");
const bush = spot("picnic");
assert.equal(game.nearest("picnic"), bush.pos);
record.hearts = 1;
for (let i = 0; i < 127; i++) step();
assert.equal(record.hearts, 2, "Berry bush restores one heart and rests");
assert.notEqual(game.nearest("picnic"), bush.pos);
spot("bells");
for (let i = 0; i < 224; i++) step();
assert.equal(effects.length, 1, "Each brush of the flowers makes one note");
spot("morning", 0.83, (q) => q.radius > 1.7);
m.choose("star");
step();
step({ pulse: true }, false, true);
assert.deepEqual(clocks, [true], "Starlight at night brings the dawn");
assert.ok(terrain.suns.length > 10);
let fixed = 0,
  first = 0,
  free = 0;
const missed = [];
for (const node of terrain.suns) {
  const axis = node.pos.clone().normalize();
  const { right } = siteFrame(axis);
  let complete = false;
  // A shoulder on one side can be several metres lower than the sun's base.
  // Test all eight approaches. Require a clean catch and release on every sun.
  for (let i = 0; i < 8; i++) {
    const target = axis
      .clone()
      .addScaledVector(right.clone().applyAxisAngle(axis, (i * Math.PI) / 4), -5 / R)
      .normalize();
    const marker = { axis: target, top: Math.max(height(target), -0.87) };
    rig(marker);
    m.choose("star");
    p.forward.copy(axis).projectOnPlane(target).normalize();
    step({ action: true, actionHeld: true }, true);
    if (m.tether.hook !== node) continue;
    if (!i) fixed++;
    let landed = false;
    for (let j = 0; j < 85; j++) {
      step({ actionHeld: true });
      if (j > 18 && m.grounded) landed = true;
    }
    assert.ok(m.tether.angle > Math.PI / 2, "Travel around " + node.id);
    step();
    assert.ok(m.tether.launched);
    if (!complete) first++;
    complete = true;
    if (!landed) {
      free++;
      break;
    }
  }
  if (!complete) missed.push(node.id);
}
console.log(
  "Scattered little suns",
  terrain.suns.length,
  "from first direction",
  fixed,
  "any",
  first,
  "clear release",
  free,
);
assert.deepEqual(missed, [], "All suns reachable");
assert.equal(free, terrain.suns.length, "All suns have room for an orbit");
console.log("PASS · Wild movement and contact effects in all twelve climates");

// Walk the actual surface centres. Each signal must have a finite home
// at the landing, the coral or the sun that controls the move.
record.hearts = 2;
const marks = wildEffects(new T.Scene(), terrain, record);
const { geometry: geo } = marks.mesh;
const { anchor, shape, tint } = geo.attributes;
let peak = 0;
const sites = [...f.filter((s) => s.kind !== "lily"), ...terrain.suns];
const up = new T.Vector3(),
  streak = new T.Vector3();
const designs = new Set();
for (const [j, s] of sites.entries()) {
  up.copy(s.pos).normalize();
  // Ready every feature, including positions already used by the movement tests.
  const clock = game.elapsed() + 55.638 + j * 0.109;
  marks.frame(up, s.pos, clock, true, j % 2 === 0);
  assert.ok(marks.mesh.visible);
  assert.ok(geo.instanceCount < anchor.count);
  peak = Math.max(peak, geo.instanceCount);
  let local = false;
  for (let i = 0; i < geo.instanceCount; i++) {
    streak.fromBufferAttribute(anchor, i);
    assert.ok(Number.isFinite(streak.lengthSq()) && shape.getX(i) > 0 && shape.getY(i) > 0);
    assert.ok(tint.getW(i) >= 0 && tint.getW(i) <= 1);
    if (streak.distanceTo(s.pos) < 10) local = true;
    designs.add(anchor.getW(i));
  }
  assert.ok(local, "Signal at " + (s.id || s.kind));
}
assert.equal(designs.size, 6);
const fruit = f.find((it) => it.kind === "picnic");
const showsHeart = (time, hurt) => {
  record.hearts = hurt ? 2 : 3;
  marks.frame(fruit.axis, fruit.pos, time, true, false);
  for (let i = 0; i < geo.instanceCount; i++) {
    if (anchor.getW(i) === 4 && streak.fromBufferAttribute(anchor, i).distanceTo(fruit.pos) < 6) return true;
  }
  return false;
};
fruit.last = game.elapsed();
assert.equal(showsHeart(fruit.last + 1, true), false);
assert.equal(showsHeart(fruit.last + 34, false), false);
assert.equal(showsHeart(fruit.last + 34, true), true);
record.data.detail = false;
record.data.reduced = true;
assert.equal(showsHeart(fruit.last + 31, true), false);
assert.equal(showsHeart(fruit.last + 34, true), true);
const still = anchor.array.slice(0, 4 * geo.instanceCount);
assert.equal(showsHeart(fruit.last + 38, true), true);
assert.deepEqual(still, anchor.array.slice(0, 4 * geo.instanceCount));
marks.frame(fruit.axis, fruit.pos, game.elapsed(), false, false);
assert.equal(marks.mesh.visible, false);
console.log("PASS · Wild signals at", sites.length, "sites, peak", peak, "of", anchor.count, "sprites");

// Check the shortest route even when the destination is on another side
// of the globe. Compare every candidate from thirteen different starts.
for (const site of f) site.last = -100;
const keys = Object.keys(landmarkNames);
assert.equal(keys.length, 12);
for (let i = 0; i < 13; i++) {
  p.up.setFromSphericalCoords(1, Math.acos(1 - i / 6), i * 2.39996);
  p.altitude = Math.max(0, height(p.up));
  const pos = p.up.clone().multiplyScalar(R + p.altitude);
  for (const key of keys) {
    const aim = game.nearest(key);
    assert.ok(aim, key + " guide");
    const all = key === "star" ? terrain.suns : f.filter((o) => o.kind === key);
    assert.ok(
      all.some((v) => v.pos === aim),
      key + " correct family",
    );
    const distance = routeDistance(pos, aim);
    for (const candidate of all) {
      const valid =
        key === "star" ||
        (key === "sea" ? height(candidate.axis) <= -0.8 : height(candidate.axis) < candidate.top - 0.101);
      if (valid) assert.ok(distance <= routeDistance(pos, candidate.pos) + 0.0001, key + " closest");
    }
  }
}
console.log("PASS · 156 guides across the globe and three recovery timers");

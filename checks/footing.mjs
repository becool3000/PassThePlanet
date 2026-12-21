// Contact against the sides of real landmarks, including the opposite pole.
import { strict as assert } from "node:assert";
import { createServer } from "vite";
import * as T from "three";
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const { landscape, R, siteFrame, Obstacles, fieldPoint } = await vite.ssrLoadModule("/src/world.ts");
const { wildSpots } = await vite.ssrLoadModule("/src/habitats.ts");
const { outcrops } = await vite.ssrLoadModule("/src/outcrops.ts");
const { buildDistrict } = await vite.ssrLoadModule("/src/fieldArt.ts");
const { wonders } = await vite.ssrLoadModule("/src/wonders.ts");
const { buildWonder } = await vite.ssrLoadModule("/src/wonderArt.ts");
const { sites, buds, braziers, arches, valves, bells, mirrors, dial, gustGates, perches } =
  await vite.ssrLoadModule("/src/excursions.ts");
const { pickups, secrets, beacons, mentors, stars, point, wingGates } = await vite.ssrLoadModule("/src/atlas.ts");
const { villageWalls, burrows, nests } = await vite.ssrLoadModule("/src/neighborhoods.ts");
const { Paint } = await vite.ssrLoadModule("/src/models.ts");
const { raceWindow } = await vite.ssrLoadModule("/src/vistas.ts");
const { cloudDeck } = await vite.ssrLoadModule("/src/cloudDeck.ts");
const { CONFIG } = await vite.ssrLoadModule("/src/config.ts");
const { MOLE } = await vite.ssrLoadModule("/src/moleconfig.ts");
await vite.close();
const { obstacles } = landscape(new T.Scene());
const trees = obstacles.posts.length;
const wild = outcrops(wildSpots());
obstacles.join(wild.obstacles);
const rocks = wild.obstacles.posts.length;
for (const k of sites) {
  const art = buildDistrict(k);
  obstacles.join(art.obstacles);
  const full = art.near.children.reduce((n, c) => n + (c.geometry?.index?.count || 0), 0);
  if (art.skyline) assert.ok(art.skyline.geometry.index.count < full * 0.6, "Simpler skyline at " + k);
}
const v = new T.Vector3(),
  at = new T.Vector3();
const failures = [];
for (const w of wonders) {
  const art = buildWonder(w);
  obstacles.join(art.obstacles);
  art.group.traverse((mesh) => {
    if (mesh.isMesh)
      assert.ok(Number.isFinite(mesh.geometry.boundingSphere.radius), w.title + " has finite geometry");
  });
  // Check both sides of a through route, and the front of a shrine.
  // The drum, sail, headboard and basalt wall have solid backs.
  const through = ["sea", "highlands", "copper", "fire", "picnic"].includes(w.key);
  for (let i = through ? -5 : -1.75; i <= 6; i += 0.25) {
    const pos = art.group.localToWorld(new T.Vector3(0, 0, i));
    verify(w.title + " approach", pos);
  }
}
function verify(name, pos, altitude = pos.length() - R) {
  const axis = pos.clone().normalize();
  at.copy(axis);
  v.set(0, 0, 0);
  const floor = obstacles.contact(at, altitude, v);
  const diff = at.distanceTo(axis) * R;
  if (diff > 0.01 || floor > altitude + 0.12) failures.push(name + " " + diff.toFixed(2));
}
for (const [id, pos] of Object.entries(mentors)) if (!["air", "rock"].includes(id)) verify(id, pos);
for (const g of pickups) {
  if (g.region === "sky" || g.region === "cave") continue;
  verify(g.id, g.pos, g.pos.length() - R - 0.83);
}
for (const s of secrets) if (s.region !== "sky" && s.region !== "cave") verify(s.id, s.pos);
for (const [name, pts] of Object.entries({
  buds,
  braziers,
  arches,
  valves,
  bells,
  mirrors,
  dial,
  gustGates,
  beacons,
}))
  pts.forEach((p, i) => verify(name + i, p));
for (const p of perches) verify(p.site + "-" + p.kind + "-" + p.order, p.centre);
for (let i = -5; i < 5; i += 0.25) verify("root arch " + i, fieldPoint("forest", 0, i));
console.log("Tree, outcrop and district contacts", trees, rocks, obstacles.posts.length - trees - rocks, failures);
assert.equal(failures.length, 0, "Keep the collection, challenges and hollow trunk unobstructed");
for (const post of obstacles.posts) {
  const table = new Obstacles();
  table.posts.push(post);
  const { axis, bottom, top, tip } = post;
  const { right, back } = siteFrame(axis);
  at.copy(axis);
  v.copy(right).multiplyScalar(-8);
  const y = top - 0.68;
  table.contact(at, y, v);
  assert.ok(at.distanceTo(axis) * R > 0.06);
  assert.ok(Math.abs(at.length() - 1) < 1e-10);
  assert.ok(v.length() < 1, "No velocity into a post");
  v.copy(right).multiplyScalar(-9).addScaledVector(back, 7);
  at.copy(axis)
    .addScaledVector(right, 0.1 / R)
    .normalize();
  table.contact(at, bottom + 0.45, v);
  assert.ok(Math.abs(v.dot(back) - 7) < 1e-7, "Keep the tangential component");
  at.copy(axis)
    .addScaledVector(right, (tip * 0.25) / R)
    .normalize();
  assert.equal(table.contact(at, top + 1, v), top, "Can land from above");
  at.copy(axis);
  assert.equal(table.contact(at, bottom - 2, v), -Infinity);
  assert.deepEqual(at, axis, "Can pass below a treehouse");
}
console.log("PASS · Solid trunks and buildings, roof landings and glancing hits across the planet");

// Walk the village decks on their own tilted planes. Check the wall at
// foot height as well as the landing from above and every treasure site.
const towns = villageWalls();
for (const [area, houses] of [
  ["cave", burrows],
  ["sky", nests],
]) {
  const wall = towns[area];
  const centre = point(area, 0, 0);
  const level = centre.length(),
    vertical = centre.normalize();
  const indoors =
    area === "sky"
      ? [mentors.air, ...stars, ...wingGates, ...CONFIG.city.gates.map((g) => point("sky", ...g))]
      : [mentors.rock, point("cave", ...MOLE.cavern.lift), point("cave", ...MOLE.cavern.digSpot)];
  const walkSites = [...pickups, ...secrets].filter((it) => it.region === area).map((it) => it.pos);
  for (const pos of indoors.concat(walkSites)) {
    const u = pos.clone().normalize();
    at.copy(u);
    v.set(0, 0, 0);
    const ground = level / u.dot(vertical) - R;
    assert.equal(wall.contact(at, ground, v), -Infinity);
    assert.ok(at.distanceTo(u) * level < 0.04, "Clear walk to " + area + " destination");
  }
  for (const { cx, cz } of houses) {
    const pos = point(area, cx, cz),
      u = pos.clone().normalize();
    at.copy(u);
    v.set(0, 0, 0);
    wall.contact(at, pos.length() - R, v);
    assert.ok(at.distanceTo(u) * level > 2.2, "Wall contact in " + area);
    at.copy(u);
    const floor = wall.contact(at, pos.length() - R + 12, v);
    assert.ok(floor > pos.length() - R + 3, "Land on a roof in " + area);
  }
}
const deck = cloudDeck().geometry;
const pos = deck.getAttribute("position"),
  normal = deck.getAttribute("normal");
let surface = 0;
for (let j = 0; j < pos.count; j++) {
  const p = at.fromBufferAttribute(pos, j),
    n = v.fromBufferAttribute(normal, j);
  assert.ok(Math.abs(n.length() - 1) < 0.00001);
  const r = Math.hypot(p.x, p.z);
  if (n.y > 0.98) {
    surface = Math.max(surface, r);
    assert.equal(p.y, 1.5);
  }
  if (n.y < -0.98) assert.equal(p.y, -1.5);
}
assert.ok(Math.abs(surface - CONFIG.city.deckRadius) < 0.0001);
console.log("PASS · 13 solid houses with landable roofs, clear village destinations and flush cloud deck");

// Aim through the real mesh just inside and just outside the radius tested
// by the racing rules. Check both directions and the window under the deck.
for (const [i, track] of CONFIG.race.tracks.entries()) {
  for (const cap of i ? [0] : [0, 9]) {
    const p = new Paint();
    raceWindow(p, track.gapRadius, cap, CONFIG.race.gapColor, i);
    const window = p.bake();
    const ray = new T.Raycaster();
    for (const face of [-1, 1]) {
      ray.ray.direction.set(0, 0, -face);
      for (let j = 0; j < 64; j++) {
        const angle = (j * Math.PI) / 32;
        for (const margin of [-0.002, 0.025]) {
          const r = track.gapRadius + margin;
          ray.ray.origin.set(Math.cos(angle) * r, Math.sin(angle) * r, 3 * face);
          const hit = ray.intersectObject(window).length > 0;
          assert.equal(hit, margin > 0, `Track ${i}, shortcut edge at ${angle.toFixed(3)} rad`);
        }
      }
    }
  }
}
console.log("PASS · Race windows match the pass radius from either side on all three courses");

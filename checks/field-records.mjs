import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const { Progress } = await vite.ssrLoadModule("/src/progress.ts");
const { goals, taskKeys, fieldSecrets, fieldGems, perches, taskTreasures, magmaLevel } =
  await vite.ssrLoadModule("/src/excursions.ts");
const { climateAt, fields, R, height, chartDirection, craterRadius } = await vite.ssrLoadModule("/src/world.ts");
const { exploreFields } = await vite.ssrLoadModule("/src/fieldwork.ts");
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
const { destinations, puzzles, taskNote, tally, findStop, nearestChapter } =
  await vite.ssrLoadModule("/src/itinerary.ts");
const { secrets, pickups, areaOf } = await vite.ssrLoadModule("/src/atlas.ts");
const { wonders, waitForLight, sailBud } = await vite.ssrLoadModule("/src/wonders.ts");
const { dial, braziers, cups, mirrors, finaleKeys } = await vite.ssrLoadModule("/src/excursions.ts");
const { provinces, titlesByClimate } = await vite.ssrLoadModule("/src/climate.ts");
await vite.close();
const store = {
  value: "",
  getItem() {
    return this.value || null;
  },
  setItem(_, s) {
    this.value = s;
  },
};
const run = new Progress(store);
for (const key of taskKeys) {
  assert.equal(taskTreasures[key].needs, "challenge", key);
  assert.ok(!run.solved(key));
  for (let i = 1; i <= goals[key]; i *= 2) {
    assert.ok(run.mark(key, i));
    assert.ok(!run.mark(key, i));
    const restored = new Progress(store);
    assert.deepEqual(restored.data.marks, run.data.marks);
  }
  assert.ok(run.solved(key));
}
const other = new Progress();
other.mark("canopy", 4);
const fresh = new Progress();
fresh.mark("canopy", 3);
assert.ok(fresh.review(other.backup()).apply());
assert.ok(fresh.solved("canopy"));
const transfer = fresh.review(run.backup());
assert.ok(transfer.apply());
for (const key of taskKeys) assert.ok(fresh.solved(key));
assert.throws(() => fresh.review(JSON.stringify({ ...JSON.parse(fresh.backup()), marks: { canopy: 8 } })));
for (const item of [...fieldGems, ...fieldSecrets])
  assert.equal(provinces[climateAt(item.pos.clone().normalize())], item.region, item.id + " regional home");
const p = { up: new T.Vector3(), forward: new T.Vector3(), altitude: 0, velocity: 0 };
const m = new Motion();
const noop = () => {};
const record = new Progress();
const field = exploreFields(p, m, record, noop, noop, noop, noop);
assert.equal(destinations.length, 14);
assert.equal(new Set(destinations.map((d) => d.id)).size, 14);
const catalog = destinations.flatMap((d) => d.notes);
assert.equal(catalog.length, secrets.length);
assert.equal(new Set(catalog).size, secrets.length);
for (const place of destinations) {
  assert.equal(findStop(place.id), place);
  assert.equal(nearestChapter(place.region, place.pos.clone().normalize()), place);
  assert.ok(puzzles(place).length, place.name + " has its own activity");
  if (place.island >= 0) {
    assert.equal(place.notes.length, 4);
    assert.ok(place.notes.some((s) => s.id === "beacon" + place.island));
    assert.ok(place.notes.some((s) => s.id === "parcel" + place.island));
  }
}
// Every climate gets a different find well outside its main route. A
// direction-only guide is optional. Check that a player can spot the
// next gem without the journal and reach the destination from the trail.
assert.equal(wonders.length, Object.keys(titlesByClimate).length);
assert.ok(m.tether.anchors.includes(sailBud));
const offRoad = new Progress();
const mainRoutes = [...pickups, ...secrets].filter(
  (s) => areaOf(s.region) === "meadow" && !s.animal && !s.id.startsWith("trail-") && !s.id.startsWith("wonder-"),
);
for (const key of Object.keys(titlesByClimate)) {
  const w = wonders.find((s) => s.key === key);
  assert.ok(w, key);
  assert.equal(w.region, provinces[key]);
  const up = w.pos.clone().normalize();
  assert.equal(climateAt(up), key);
  assert.ok(
    mainRoutes.every((s) => s.pos.angleTo(up) * R > 72),
    w.title + " is away from the main crossings",
  );
  const stop = destinations.find((s) => s.key === key);
  assert.ok(puzzles(stop).includes(w));
  const side = pickups.filter((s) => s.id.startsWith("trail-" + key + "-"));
  assert.ok(side.length >= 3);
  assert.ok(mainRoutes.some((s) => s.pos.angleTo(side[0].pos) * R < 18));
  assert.equal(side.at(-1).tier, 3);
  for (let i = 0; i < side.length; i++) {
    const gem = side[i],
      axis = gem.pos.clone().normalize();
    assert.equal(provinces[climateAt(axis)], gem.region);
    assert.ok(gem.pos.angleTo(side[i + 1]?.pos ?? up) * R < 34);
    offRoad.collect(gem.id);
  }
  for (const night of [true, false]) {
    assert.ok(!w.test(m, 0, night), "Walking up to " + key + " is not enough");
    if (!waitForLight(w, night)) continue;
    const closest = 48 * Math.hypot(up.x, up.y);
    const z = 25 * up.z;
    assert.ok(night ? closest + z > 6 : z - closest < -6, "A local change of hour is possible at " + w.title);
  }
  offRoad.collect(w.id);
}
const transferTrails = new Progress();
assert.ok(transferTrails.review(offRoad.backup()).apply());
assert.deepEqual(transferTrails.found, offRoad.found);
console.log("PASS · Every climate has its own remote puzzle, a reachable trail and a saved reward");
for (const key of taskKeys) {
  const s = taskTreasures[key];
  assert.ok(
    destinations.some((place) => puzzles(place).includes(s)),
    key,
  );
  assert.equal(taskNote(run, s), "Ready to collect");
}
assert.equal(field.next(taskTreasures.kiln, false), braziers[0]);
record.mark("kiln", 1);
record.mark("kiln", 4);
assert.equal(taskNote(record, taskTreasures.kiln), "2 / 3");
assert.equal(field.next(taskTreasures.kiln, false), braziers[1]);
record.mark("kiln", 2);
assert.equal(field.next(taskTreasures.kiln, false), taskTreasures.kiln.pos);
record.mark("tea", 3);
assert.equal(field.next(taskTreasures.tea, false), cups[2].centre);
assert.equal(field.next(taskTreasures.sunrise, false), dial[0]);
assert.equal(field.next(taskTreasures.sunrise, true), dial[1]);
record.mark("sunrise", 1);
assert.equal(field.next(taskTreasures.sunrise, false), dial[3]);
assert.equal(field.next(taskTreasures.sunrise, true), dial[2]);
field.state.beam = 2;
assert.equal(field.next(taskTreasures.mirror, false), mirrors[2]);
assert.equal(taskNote(record, taskTreasures.northlight), "0 / 8 lights");
for (const k of finaleKeys) record.collect(k);
assert.equal(taskNote(record, taskTreasures.northlight), "Ready to collect");
assert.equal(taskNote(record, taskTreasures.kiln), "Collected");
console.log("PASS · 14 separate destinations with local clues and guides for unfinished puzzle steps");
field.state.tide = 0.24;
for (const o of perches) {
  p.up.copy(o.normal);
  p.altitude = o.altitude;
  m.grounded = false;
  m.moonlight = 0;
  field.state.quenched.fill(0);
  const floor = height(p.up);
  assert.ok(o.altitude >= floor + 0.2, o.site + " platform sits above terrain");
  if (o.kind === "night" || o.kind === "cold")
    assert.ok(field.floor(floor) < o.altitude - 0.1, o.kind + " hidden without power");
  m.moonlight = 2;
  field.state.quenched.fill(1);
  const top = field.floor(floor);
  assert.ok(Math.abs(top - o.altitude) < 1e-5, o.site + " " + o.kind + o.order + " reachable on top");
  p.altitude -= 0.23;
  assert.ok(field.floor(floor) < o.altitude - 0.1, "can jump through " + o.site + " " + o.kind + o.order);
}
// The crest should hold the highest possible tide everywhere. The
// inward face must not dip and trap players walking out of the basin.
const crest = Array.from({ length: 1024 }, (_, i) => magmaLevel(i / 80)).reduce((n, x) => Math.max(n, x));
for (const [name, entry] of Object.entries(fields)) {
  for (let a = 0; a < 360; a += 7) {
    const ray = (a * Math.PI) / 180;
    let h = entry.floor;
    for (let r = 1; r < entry.fade + 2; r += 0.25) {
      const n = height(chartDirection(entry, Math.sin(ray) * r, Math.cos(ray) * r));
      const rim = name === "fire" && r >= 17.65 && r <= 30.15;
      if (rim) {
        assert.ok(n >= entry.floor && n < entry.floor + 3);
        if (Math.abs(r - craterRadius) < 0.16) assert.ok(n > entry.floor + crest + 0.43, "dry crater rim");
        else if (r < craterRadius) assert.ok(n >= h - 1e-6, "continuous ascent from the pool");
        else assert.ok(n <= h + 1e-6, "continuous descent to town");
      } else if (r < entry.flat - 0.4) assert.ok(Math.abs(n - entry.floor) < 0.001, "flat grade for " + name);
      assert.ok(Math.abs(h - n) < 0.86, "continuous shoulder " + name + " at " + r + ", " + a + "°");
      h = n;
    }
  }
}
console.log(
  "PASS · All " +
    taskKeys.length +
    " field records survive reload and backup. Every raised landing matches its local ground and all ten approaches are continuous.",
);

// The four islands share the old Far Shores badge. The World page still
// needs an exact partition, including the gem on the mainland seam.
const identified = new Set();
const islands = new Progress();
for (const stop of destinations) {
  const journey = new Progress();
  for (const g of [...stop.notes, ...stop.stones]) {
    assert.ok(!identified.has(g.id), "Only one home for " + g.id);
    identified.add(g.id);
    assert.equal(nearestChapter(g.region, g.pos), stop);
    if (stop.island >= 0) islands.collect(g.id);
  }
  for (const s of stop.notes) journey.collect(s.id);
  for (const [index, g] of stop.stones.entries()) {
    const r = tally(journey, stop);
    assert.equal(r.loose, index);
    assert.equal(r.secrets, stop.notes.length);
    assert.equal(r.compass, index >= 0.75 * stop.stones.length);
    assert.ok(!r.complete);
    journey.collect(g.id);
  }
  assert.ok(tally(journey, stop).complete);
  for (const next of destinations) if (next !== stop) assert.equal(tally(journey, next).loose, 0);
}
assert.equal(identified.size, secrets.length + pickups.length);
assert.deepEqual(islands.data.badges, ["wild"]);
assert.ok(destinations.find((d) => d.key === "morning").stones.some((g) => g.id === "road-highlands-morning-10"));
console.log("PASS · Each gem and secret belongs to one chapter, with 14 local compasses and a shared island badge");

import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { Progress, loot, beaconValue } = await vite.ssrLoadModule("/src/progress.ts");
const { pickups, secrets, lessons, schools, regions, gems, beacons, point, stars, gates, firstAtlas } =
  await vite.ssrLoadModule("/src/atlas.ts");
const { R, height, shelfFloor, routeDistance, surfaceNormal, lightBridge, steppingStones, bridgeValue } =
  await vite.ssrLoadModule("/src/world.ts");
const { nests, burrows } = await vite.ssrLoadModule("/src/neighborhoods.ts");
const { MOLE } = await vite.ssrLoadModule("/src/moleconfig.ts");
const { CONFIG } = await vite.ssrLoadModule("/src/config.ts");
await vite.close();

// A pickup can pass the distance test while buried in a building. Check solid footprints too.
for (const reg of ["sky", "cave"]) {
  const base = point(reg, 0, 0);
  const rot = new T.Quaternion().setFromUnitVectors(base.clone().normalize(), new T.Vector3(0, 1, 0));
  const walls =
    reg === "sky"
      ? [
          ...nests.map((g) => [g.cx, g.cz, g.h * 0.94]),
          [0, 0, 2.2],
          ...CONFIG.villagers.list.map((g) => [...g.at, 0.61]),
        ]
      : [
          ...burrows.map((g) => [g.cx, g.cz, 2.2]),
          ...MOLE.village.npcs.map((g) => [...g.at, MOLE.village.bodyRadius]),
        ];
  const hidden = stars.map((pos, i) => ({ id: "star" + i, region: "sky", pos }));
  for (const it of [...pickups, ...secrets, ...gates, ...hidden]) {
    if (it.region !== reg) continue;
    const { x, z } = it.pos.clone().sub(base).applyQuaternion(rot);
    for (const [a, b, r] of walls)
      assert.ok(Math.hypot(a - x, b - z) > r + 0.46, it.id + " needs space beside the houses");
  }
}
const store = {
  getItem() {
    return this.value;
  },
  setItem(k, v) {
    this.value = v;
  },
};
assert.equal(loot.size, pickups.length + secrets.length);
assert.equal(secrets.filter((s) => s.reward === "pearl").length, 5);
const lessonsTotal = Object.values(lessons)
  .flat()
  .reduce((n, l) => n + l.price, 0);
const openGround = pickups
  .filter(
    (v) =>
      (v.region === "meadow" && !v.requires) ||
      v.region === "cave" ||
      (v.region === "sky" && v.id.indexOf("plume") < 0),
  )
  .reduce((sum, v) => sum + gems[v.tier].value, 0);
console.log({ lessonsTotal, openGround, pickups: pickups.length, secrets: secrets.length });
assert.ok(openGround >= lessonsTotal, "all paid content must be affordable even before the dive");
for (const pos of beacons) {
  assert.ok(pos.length() > R + 1);
  const facing = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), pos.clone().normalize());
  for (const [x, z] of [
    [0, -2.64],
    [3.41, 0],
    [-1.43, 1.15],
    [-2.25, 0],
    [2.25, 0],
  ]) {
    const local = new T.Vector3(x, R, z).applyQuaternion(facing).normalize();
    assert.ok(Math.abs(height(local) + R - pos.length()) < 0.04, "level ground for the campsite");
  }
  for (const gem of pickups.filter((g) => g.region === "wild")) assert.ok(gem.pos.distanceTo(pos) > 2.8);
}
const sailed = new Progress(store);
sailed.collect("beacon0");
assert.ok(!sailed.beaconOpen(0));
for (const it of pickups) {
  if (sailed.lifetime >= beaconValue) break;
  assert.ok(!sailed.beaconOpen(0), "no early beacon travel");
  sailed.collect(it.id);
}
assert.ok(sailed.beaconOpen(0));
assert.ok(!sailed.beaconOpen(1), "cannot reach an unlit beacon from the book");
for (const it of pickups) {
  if (sailed.wallet >= lessonsTotal) break;
  sailed.collect(it.id);
}
for (const school of schools) for (const l of lessons[school]) assert.ok(sailed.purchase(l.id));
assert.ok(sailed.wallet < beaconValue && new Progress(store).beaconOpen(0), "spending never erases travel");
store.value = null;
const preBridge = [...loot.values()]
  .filter((i) => !i.requires)
  .reduce((value, g) => value + gems[g.tier].value, 0);
assert.ok(preBridge >= bridgeValue, "the bridge can unlock before collecting its rewards");
for (const platform of [...steppingStones, ...lightBridge]) {
  const { normal, altitude } = platform,
    floor = height(normal);
  const locked = lightBridge.includes(platform);
  assert.ok(Math.abs(shelfFloor(normal, altitude, floor, true) - altitude) < 0.001);
  assert.equal(shelfFloor(normal, altitude - 0.3, floor, true), floor, "can rise through a ledge");
  if (locked)
    assert.equal(shelfFloor(normal, altitude, floor, false), floor, "bridge stays intangible before it appears");
}
for (const g of pickups) {
  const up = g.pos.clone().normalize(),
    n = surfaceNormal(up, height(up), up.clone());
  assert.ok(Math.abs(n.length() - 1) < 1e-6 && n.dot(up) > 0, "contact normal points outwards");
}
const pole = beacons[0].clone().setLength(R);
assert.ok(Math.abs(routeDistance(pole, pole.clone().negate()) - Math.PI * R) < 1e-6);
assert.ok(Math.abs(routeDistance(pole, pole.clone().setLength(R - 12)) - 12) < 1e-6);
for (const r of regions) {
  const guide = new Progress();
  const pool = pickups.filter((p) => p.region === r);
  for (const it of secrets.filter((it) => it.region === r)) guide.collect(it.id);
  assert.equal(guide.compass(r), false, "treasure rewards cannot trigger a trail guide");
  for (const [n, gem] of pool.entries()) {
    assert.equal(guide.loose(r), pool.length - n);
    assert.equal(guide.compass(r), n >= pool.length * 0.75);
    guide.collect(gem.id);
  }
  assert.equal(guide.loose(r), 0);
}
for (const it of [...pickups, ...secrets]) {
  assert.ok(Number.isFinite(it.pos.length()));
  if (it.animal || it.id.startsWith("road-") || it.id.startsWith("trail-")) {
    const land = height(it.pos.clone().normalize()),
      altitude = it.pos.length() - R;
    const contact = Math.max(-0.87, land) + 0.83;
    assert.ok(Math.abs(altitude - contact) < 1, "Road stone reachable at sea level or on foot: " + it.id);
  } else if (it.region === "meadow") {
    const normal = it.pos.clone().normalize();
    assert.ok(shelfFloor(normal, it.pos.length() - R, height(normal), true) >= 0, it.id + " needs dry ground");
  }
  if (it.region === "sky")
    assert.ok(
      it.pos
        .clone()
        .projectOnPlane(point("sky", 0, 0).normalize())
        .length() < 27,
      "inside the relocated deck",
    );
  if (it.region === "sea") assert.ok(it.pos.length() >= R + height(it.pos.clone().normalize()) - 0.01);
}
for (const a of schools)
  for (const b of schools) {
    if (b === a) continue;
    store.value = null;
    const p = new Progress(store);
    assert.equal(p.purchase("spout"), false);
    for (const f of [a, b, ...schools.filter((s) => s !== a && s !== b)]) {
      assert.equal(p.purchase(lessons[f][0].id), true);
      assert.ok(p.learned(f));
    }
    for (const it of pickups) {
      assert.ok(p.collect(it.id));
      assert.ok(!p.collect(it.id));
    }
    const initial = p.lifetime;
    for (const key of [a, b, ...schools.filter((s) => s !== a && s !== b)])
      for (const { id } of lessons[key].slice(1).reverse()) {
        assert.ok(p.purchase(id));
        assert.ok(!p.purchase(id));
      }
    assert.equal(p.wallet, initial - lessonsTotal);
    assert.equal(p.lifetime, initial);
    for (const it of secrets) assert.ok(p.collect(it.id));
    const restored = new Progress(store);
    assert.ok(restored.complete);
    assert.equal(restored.wallet, p.wallet);
    assert.deepEqual(restored.owned, p.owned);
    assert.equal(restored.pearls, 5);
    for (const r of regions) assert.equal(restored.counts[r].gems, restored.counts[r].maxGems);
  }
store.value = JSON.stringify({ badges: regions, found: pickups.map((g) => g.id) });
const expanded = new Progress(store);
assert.equal(expanded.complete, false, "badges alone do not imply a new region is finished");
assert.deepEqual(expanded.data.badges, regions, "keep credit from earlier turns");
store.value = null;
const collection = new Progress(store);
collection.wear(0);
assert.equal(collection.data.trail, -1, "no incomplete trail");
collection.data.seals = 2;
collection.data.stars = 3;
for (let i = 0; i < gems.length; i++) {
  for (const it of loot.values()) if (it.tier === i) collection.collect(it.id);
  assert.ok(collection.finishedCut(i));
  collection.wear(i);
  const copy = new Progress(store);
  assert.equal(copy.data.trail, i);
  assert.equal(copy.data.seals, 2);
  assert.equal(copy.data.stars, 3);
  copy.wear(i);
  assert.equal(copy.data.trail, -1);
}
store.value = "{broken";
assert.equal(new Progress(store).saved, false);
store.value = JSON.stringify({ found: [pickups[0].id, pickups[0].id, "bogus"], purchases: ["jet", "foo"] });
const p = new Progress(store);
assert.equal(p.found.size, 1);
assert.ok(!p.owned.jet);
assert.equal(
  new Progress({
    getItem() {
      throw Error();
    },
  }).saved,
  false,
);
const first = new Progress(undefined, false, {
  found: firstAtlas.map((g) => g.id),
  trail: 0,
  badges: ["sea", "wild"],
});
assert.equal(first.data.trail, 0);
assert.ok(gems.every((_, i) => first.finishedCut(i)));
const moved = new Progress();
assert.ok(moved.review(first.backup()).apply());
assert.ok(gems.every((_, i) => moved.finishedCut(i)));
assert.ok(!moved.complete);
console.log(
  "PASS • all 42 opening pairs and legacy trails, purchases, unique ids, collection, reload, unavailable storage",
);

{
  // Two devices spend the same fifteen gems differently. The preview
  // cannot silently remove either purchase, duplicate a gem or allow debt.
  store.value = null;
  const local = new Progress(store, true),
    other = new Progress();
  for (const save of [local, other]) {
    for (let i = 0; i < 3; i++) save.collect("tide" + i);
    assert.equal(save.wallet, 15);
    save.purchase("dive");
  }
  local.purchase("jet");
  other.purchase("echo");
  local.data.stars = 2;
  other.data.stars = 5;
  other.data.seals = 3;
  other.meet("oona");
  other.meet("unknown");
  const original = local.backup(),
    file = other.backup();
  const conflict = local.review(file);
  assert.equal(conflict.wallet, -7);
  assert.equal(conflict.apply(), false);
  assert.equal(local.backup(), original);
  const invalid = JSON.parse(file);
  invalid.found.push("not-a-pickup");
  for (const bad of ["", "{broken", "0", "x".repeat(65537), '{"format":"wrong"}', JSON.stringify(invalid)]) {
    assert.throws(() => local.review(bad));
    assert.equal(local.backup(), original);
  }
  other.collect("tide3");
  other.collect("tide4");
  const combined = local.review(other.backup());
  assert.equal(combined.finds, 2);
  assert.equal(combined.unlocks, 1);
  assert.equal(combined.wallet, 0);
  assert.equal(local.backup(), original, "preview does not apply the union");
  assert.ok(combined.apply());
  assert.equal(combined.apply(), false, "stale preview");
  assert.ok(local.review(other.backup()).apply());
  const reloaded = new Progress(store);
  assert.equal(reloaded.found.size, 5);
  assert.equal(reloaded.wallet, 0);
  assert.equal(reloaded.data.reduced, true, "do not import preferences");
  assert.equal(reloaded.data.stars, 7);
  assert.equal(reloaded.data.seals, 3);
  assert.deepEqual(reloaded.data.met, ["oona"]);
  assert.ok(reloaded.owned.jet && reloaded.owned.echo);
  assert.ok(!("volume" in JSON.parse(reloaded.backup())));
  console.log(
    "PASS · Backup rejects bad files and debt, preserves both collections, lessons, stories and local settings",
  );
}
// Original activities unlock optional keepsakes. They cannot displace a
// worn item unless explicitly selected, even when merging saves.
{
  store.value = null;
  const game = new Progress(store, true);
  const old = JSON.parse(game.backup());
  delete old.keepsakes;
  assert.equal(new Progress().review(JSON.stringify(old)).unlocks, 0);
  for (const k of ["wings", "lamp", "crown"]) assert.equal(game.dress(k), false);
  assert.equal(game.award("wings"), true);
  assert.equal(game.award("wings"), false);
  assert.equal(game.dress("wings"), true);
  assert.equal(game.award("lamp"), true);
  assert.equal(new Progress(store).data.accessory, "wings");
  game.collect("crest");
  assert.ok(game.dress("crown"));
  assert.equal(game.data.accessory, "");
  assert.ok(new Progress(store).data.crown);
  assert.ok(game.dress("lamp"));
  assert.equal(game.data.crown, false);
  assert.equal(new Progress(store).data.accessory, "lamp");
  game.dress("lamp");
  assert.equal(game.data.accessory, "");
  const member = new Progress();
  member.award("wings");
  member.dress("wings");
  const incoming = member.review(game.backup());
  assert.equal(incoming.unlocks, 1);
  assert.ok(incoming.apply());
  assert.equal(member.data.accessory, "wings");
  assert.ok(member.dress("lamp"));
  assert.equal(member.review(game.backup()).unlocks, 0);
  for (const bad of [["sun"], ["lamp", "lamp"], 0]) {
    assert.throws(() => member.review(JSON.stringify({ ...old, keepsakes: bad })));
  }
  console.log("PASS · Keepsakes, crown, old backups, duplicates and existing outfit");
}
{
  for (const a of [0, 1, 2])
    for (const b of [0, 1, 2]) {
      if (a === b) continue;
      const c = 3 - a - b;
      store.value = null;
      const player = new Progress(store);
      assert.equal(player.dress("band"), false);
      assert.equal(player.remember(a), true);
      assert.equal(player.remember(a), false);
      assert.equal(player.remember(-1), false);
      assert.equal(player.remember(3), false);
      assert.equal(player.remember(b), true);
      assert.equal(player.hasAccessory("band"), false);
      const second = new Progress();
      second.remember(c);
      const combination = player.review(second.backup());
      assert.equal(combination.unlocks, 1);
      assert.ok(combination.apply());
      assert.ok(player.dress("band"));
      const copy = new Progress(store);
      assert.equal(copy.data.accessory, "band");
      assert.equal(copy.data.memories, 7);
      assert.equal(copy.remember(c), false);
      assert.equal(copy.review(player.backup()).unlocks, 0);
      const old = JSON.parse(copy.backup());
      delete old.keepsakes;
      delete old.memories;
      assert.equal(copy.review(JSON.stringify(old)).unlocks, 0);
      assert.throws(() => copy.review(JSON.stringify({ ...old, memories: 9 })));
    }
  console.log("PASS · Six Guardian orders, no duplicate rewards, merged memories, pre-Guardian saves");
}

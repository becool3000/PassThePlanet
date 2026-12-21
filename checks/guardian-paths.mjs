// Exercise the original walker against the new blanket of landmarks.
// Leave all three unseen for this stress run. bot-guardian also covers a
// watched head, furrows, collisions and quarrels in the rendered game.
import { strict as assert } from "node:assert";
import { createServer } from "vite";
import * as T from "three";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { R, height } = await vite.ssrLoadModule("/src/world.ts");
const { createGuardians } = await vite.ssrLoadModule("/src/guardian.ts");
const { GUARDIAN: G } = await vite.ssrLoadModule("/src/guardianconfig.ts");
const { clearings } = await vite.ssrLoadModule("/src/atlas.ts");
await vite.close();
const camera = new T.PerspectiveCamera(57, 1, 0.05, 650);
camera.position.set(0, R + 9, 5);
camera.lookAt(0, R, 0);
function walk(positions, quarrelAt = -1) {
  return createGuardians(new T.Scene(), camera, {
    clearings,
    positions,
    quarrelAt,
    mutate: false,
    peace: quarrelAt >= 0,
    dayLength: quarrelAt < 0 ? 0.5 : 360,
    glideTime: 0.25,
  });
}
const live = walk(),
  initial = live.positions();
const here = new T.Vector3();
let minimum = Infinity,
  samples = 0;
function inspect(walker) {
  for (const head of walker.positions()) {
    here.fromArray(head);
    assert.ok(height(here) >= G.minLand - 0.05, "a head went into the sea");
    assert.ok(Math.abs(here.length() - 1) < 1e-8);
    for (const site of clearings) minimum = Math.min(minimum, here.distanceTo(site) * R);
    samples++;
  }
}
const dt = 1 / 60;
inspect(live);
for (let f = 0; f < 300 * 60; f++) {
  live.step(dt);
  inspect(live);
}
assert.ok(
  live.stats().heads.every((head) => head.steps > 595),
  "a head became trapped",
);
const meeting = walk(null, 1);
for (let f = 0; f < 40 * 60; f++) {
  meeting.step(dt);
  meeting.frame();
  inspect(meeting);
  if (f === 65) {
    const { quarrel, heads } = meeting.stats();
    const pos = new T.Vector3().fromArray(quarrel.centre);
    const guardian = new T.Vector3().fromArray(heads[0].dir);
    assert.equal(quarrel.state, "quarrel");
    assert.ok(
      pos.angleTo(guardian) * R < G.peace.spotRange,
      "The first Guardian has a clear lane to the villagers",
    );
    assert.ok(
      pos.angleTo(camera.position) < guardian.angleTo(camera.position),
      "The quarrel is on the near side of the ridge",
    );
  }
}
assert.equal(meeting.stats().quarrel.interventions, 1);
assert.ok(minimum > G.blockRadius + 1, "a head covered a treasure");
console.log(
  "PASS · 600 days of walking and one peacekeeping scene,",
  samples,
  "head positions, closest treasure",
  minimum.toFixed(2),
  "m",
);
const saved = JSON.parse(JSON.stringify(live.positions()));
assert.notDeepEqual(saved, initial);
const restored = walk(saved);
assert.ok(restored.positions().every((h, i) => h.every((n, j) => Math.abs(n - saved[i][j]) < 1e-9)));
assert.equal(restored.stats().day, 0);
restored.step(dt);
restored.frame();
assert.equal(restored.stats().violations, 0);
const bad = walk([
  [0, 1, 0, 1, 0, 0],
  [0, 0, 0, 0, 1, 1],
  [0, 1, 0, 0, 1, 0],
]);
assert.deepEqual(bad.positions(), initial);
assert.deepEqual(walk([[0, 1, 0]]).positions(), initial);
assert.deepEqual(walk([null, [Infinity, 0, 0, 0, 1, 0], "bad"]).positions(), initial);
console.log("PASS · position and heading survive a reload, damaged and blocked coordinates fall back to start");

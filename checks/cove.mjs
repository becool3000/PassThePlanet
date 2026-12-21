// Sweep the actual three-dimensional passage with ordinary controller commands.
// Also ensure the ledge supports a creative landing without opening the wall.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { R, blowhole, sprayShelf, height, shelfFloor } = await vite.ssrLoadModule("/src/world.ts");
const { idol, listeningStone, toeChest, point } = await vite.ssrLoadModule("/src/atlas.ts");
const { CoralDoor } = await vite.ssrLoadModule("/src/blowhole.ts");
const { starCharts } = await vite.ssrLoadModule("/src/constellation.ts");
const { Progress } = await vite.ssrLoadModule("/src/progress.ts");
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
await vite.close();

const { wall, ahead, up, right } = blowhole;
const dt = 1 / 60;
function swim(pos, skills) {
  const p = {
    up: pos.clone().normalize(),
    altitude: pos.length() - R,
    forward: sprayShelf.clone().projectOnPlane(pos.clone().normalize()).normalize(),
    velocity: 0,
  };
  const m = new Motion(),
    gate = new CoralDoor(),
    zero = new T.Vector3();
  m.reset(p, "meadow");
  m.skills = skills;
  const centre = new T.Vector3();
  function step(buttons = {}, forward = true) {
    m.begin(dt, p, forward ? p.forward : zero, buttons, shelfFloor(p.up, p.altitude, height(p.up)));
    p.forward.projectOnPlane(p.up).normalize();
    m.finish(dt, p, shelfFloor(p.up, p.altitude, m.seaFloor(height(p.up), buttons)));
    centre.copy(p.up).multiplyScalar(R + p.altitude + 0.83);
    const broke = gate.contact(p, m, centre);
    centre.copy(p.up).multiplyScalar(R + p.altitude + 0.83);
    assert.ok(Math.abs(p.up.lengthSq() - 1) < 1e-8 && Math.abs(p.forward.dot(p.up)) < 1e-6);
    return broke;
  }
  function onShelf() {
    const spot = p.up.clone().multiplyScalar(R + p.altitude);
    return (
      m.grounded && Math.abs(p.altitude - (sprayShelf.length() - R)) < 0.14 && spot.distanceTo(sprayShelf) < 2.5
    );
  }
  return { p, m, centre, gate, step, onShelf };
}
for (const face of [-1, 1]) {
  const start = wall.clone().addScaledVector(ahead, face * 2.5);
  const { p, step, centre, gate } = swim(start.setLength(start.length() - 0.83), { dive: true });
  if (face > 0) p.forward.negate();
  for (let i = 0; i < 128; i++) {
    assert.equal(step({ downHeld: i === 0 }), false);
    assert.ok(centre.clone().sub(wall).dot(ahead) * face > 0.93, "normal swim must stay on its side of wall");
  }
  assert.equal(gate.open, false);
}
let runs = 0;
for (const offset of [-0.74, 0, 0.74])
  for (const depth of [4.76, 5.4, 6.1])
    for (const delay of [0, 6, 14]) {
      const start = point("sea", -3.68, -32.54)
        .setLength(R - depth)
        .addScaledVector(right, offset);
      const { p, m, step, gate, onShelf } = swim(start, { dive: true, glide: true, jet: true, spout: true });
      for (let i = 0; i < 31 + delay; i++) step({ downHeld: i === 0 });
      assert.equal(gate.open, false);
      assert.ok(step({ action: true }), "dash can break the coral on contact");
      for (let i = 0; i < 37; i++) assert.equal(step({}, i < 3), false, "only one break event");
      assert.ok(p.up.angleTo(up) * R < 1.3, "coast to the skylight");
      let emerged = false;
      for (let i = 0; i < 72; i++) {
        step({ held: true, jump: i === 0 }, false);
        if (m.spouted) emerged = true;
        if (p.altitude > 0) break;
      }
      assert.ok(emerged && p.altitude > 0, "launch from the top of the shaft");
      let glided = false;
      for (let i = 0; i < 110; i++) {
        step({ held: true });
        if (m.form === "air") glided = true;
      }
      for (let i = 0; i < 42 && !onShelf(); i++) step({}, false);
      assert.ok(glided && onShelf(), "glide into a landing");
      runs++;
    }
console.log("PASS ·", runs, "dash, spout and glide approaches, unbroken wall resists both ways");

const direct = swim(point("sea", 10, -29).setLength(R - 0.87), { dive: true, spout: true });
direct.m.choose("water");
for (let i = 0; i < 135 && !direct.onShelf(); i++) direct.step({ held: true, jump: i === 0 }, i < 47);
assert.ok(direct.onShelf() && !direct.gate.open, "a Water-only player can land on the flag");
console.log("PASS · alternate Water Spout landing without Air, jet or a broken gate");

for (const stars of [0, 1, 3, 7])
  for (const reduced of [false, true]) {
    const progress = new Progress();
    progress.data.stars = stars;
    progress.data.reduced = reduced;
    const chart = starCharts(new T.Scene(), progress);
    assert.equal(chart.location(), listeningStone.pos);
    assert.equal(chart.listen(toeChest), false);
    assert.equal(chart.listen(listeningStone.pos), true);
    assert.equal(chart.listen(idol), false);
    assert.equal(chart.location(), toeChest);
    const notes = [];
    for (let i = 0; i < 180; i++) {
      const note = chart.frame(dt, i * dt, "meadow", idol);
      if (note >= 0) notes.push(note);
    }
    assert.deepEqual(notes, [0, 1, 2]);
    assert.equal(progress.data.stars, stars);
    assert.equal(progress.found.has("statue"), false);
    assert.ok(progress.collect("statue"));
    const resumed = starCharts(new T.Scene(), new Progress(undefined, false, progress.data));
    assert.equal(resumed.location(), toeChest);
    assert.equal(resumed.listen(idol), false);
    assert.equal(resumed.frame(dt, 0, "meadow", idol), -1);
  }
console.log("PASS · underwater star chart, three-note reply and saved chest with or without sky progress");

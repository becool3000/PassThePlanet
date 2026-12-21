// The short outdoor games use the same 60 Hz motion, not the race/dig bots.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { WingRun, Choir, Footprint, phrase, beat } = await vite.ssrLoadModule("/src/trials.ts");
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
const { Progress } = await vite.ssrLoadModule("/src/progress.ts");
const { R } = await vite.ssrLoadModule("/src/world.ts");
const { point, launchFlag, wingGates, templeSeals } = await vite.ssrLoadModule("/src/atlas.ts");
const { CONFIG } = await vite.ssrLoadModule("/src/config.ts");
await vite.close();
const dt = 1 / 60;

// Stand by the same flag as a player using a digital direction.
// Simulate a normal held jump and a single Wind Dash. No steering assist.
function launch(start, dashAt, offset = 0, heading = 0) {
  const pos = point("sky", -23.75 + offset, start);
  const m = new Motion(),
    run = new WingRun();
  const floor = CONFIG.city.deckAlt;
  const up = pos.clone().normalize();
  const forward = point("sky", -23.75 + offset + heading, start + 16)
    .projectOnPlane(up)
    .normalize();
  const p = { up, forward, altitude: floor, velocity: 0 },
    centre = new T.Vector3();
  const blue = point("sky", ...CONFIG.city.home);
  m.reset(p, "sky");
  m.skills = { glide: true, wind: true };
  m.choose("air");
  let near = Infinity;
  for (let i = 0; i < 150; i++) {
    m.begin(dt, p, forward, { jump: i === 0, held: true, action: i === dashAt, run: true }, 0);
    forward.projectOnPlane(up).normalize();
    m.finish(dt, p, floor);
    centre.copy(up).multiplyScalar(R + p.altitude + 0.83);
    near = Math.min(near, blue.clone().normalize().angleTo(up) * (R + floor));
    run.step(centre, !m.grounded, m.form === "air", m.dash);
    if (m.grounded || run.complete) break;
  }
  assert.ok(near > CONFIG.city.homeRadius, "the original ride down stays clear of the gates");
  return run.complete;
}
const gates = new WingRun();
for (const pos of wingGates) gates.step(pos, false, true, true);
assert.equal(gates.cleared, 0, "walking under a gate does not count");
gates.step(wingGates[1], true, true, true);
assert.equal(gates.cleared, 0, "gates are ordered");
gates.step(wingGates[0], true, true, false);
gates.step(wingGates[1], false, true, false);
assert.equal(gates.cleared, 0, "interrupted run resets");
for (const pos of wingGates) gates.step(pos, true, true, false);
assert.equal(gates.complete, false, "the last ring needs Wind Dash");
gates.step(wingGates[2], true, true, true);
assert.equal(gates.complete, true);
let clean = 0;
for (const start of [-10.25, -9.55, -8.85])
  for (const dash of [9, 14, 19, 24])
    for (const dx of [-0.4, 0, 0.4]) {
      const ok = launch(start, dash, dx);
      if (ok) clean++;
      else console.log("Miss", start, dash, dx);
    }
console.log("Straight jumps cleared", clean, "/ 36");
assert.equal(clean, 36);
assert.ok(!launch(-9.55, -1), "no flight reward without dashing");
assert.ok(launchFlag.distanceTo(wingGates[0]) < 6);

const song = new Choir();
assert.equal(2 * beat, phrase);
assert.equal(phrase, 1.2);
song.step(dt, true);
assert.equal(song.hits, 0, "strike before Tremor");
song.start();
song.step(dt, true);
song.step(0.38, true);
assert.ok(song.window > 0.3 && song.hits === 0, "ease the timing after two misses");
song.step(phrase - 0.28 - song.time, true);
song.step(0.18, true);
assert.equal(song.hits, 1, "one hit per beat");
song.step(0.52, true);
assert.equal(song.hits, 1, "a miss preserves earlier lights");
song.start();
song.step(phrase, true);
song.step(phrase, true);
assert.equal(song.complete, true);
song.step(phrase, true);
assert.equal(song.hits, 3);
for (const offset of [-0.2, -0.05, 0, 0.16, 0.2]) {
  const echo = new Choir();
  echo.start();
  echo.step(phrase + offset, true);
  echo.step(phrase, true);
  echo.step(phrase, true);
  assert.equal(echo.complete, true);
}
const print = new Footprint();
print.step(3, false);
assert.equal(print.complete, false);
print.marked = true;
print.step(30, true);
print.step(0.7, false);
print.step(dt, true);
print.step(0.7, false);
assert.equal(print.complete, false, "stay out of sight for the entire step");
print.step(0.1, false);
print.step(1, true);
assert.equal(print.complete, true);

for (const start of [0, 1, 2])
  for (const direction of [1, -1]) {
    const found = new Progress();
    let mask = 0;
    for (let i = 0; i < 3; i++) {
      const n = (start + direction * i + 3) % 3;
      const id = templeSeals[n].id;
      assert.ok(found.collect(id));
      assert.ok(!found.collect(id), "no duplicate rewards");
      mask |= 1 << n;
      assert.equal(found.seals, mask);
      assert.equal(new Progress(undefined, false, found.data).seals, mask);
    }
  }
const past = new Progress(undefined, false, { seals: 2, found: ["rings"] });
assert.equal(past.seals, 3, "honour earlier manual seals");
past.collect("dig");
assert.equal(past.seals, 7);
console.log("PASS · wing gates, choir meter, unseen footprint and six orders of temple seals");

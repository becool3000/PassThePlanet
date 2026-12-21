// Run with node checks/motion.mjs. Test the actual fixed-step locomotion independent of GPU timing.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
await vite.close();
function rig(y = 0) {
  const p = { forward: new T.Vector3(0, 0, -1), up: new T.Vector3(0, 1, 0), altitude: y, velocity: 0 };
  const m = new Motion();
  m.reset(p, "meadow");
  const dt = 1 / 60;
  function step(cmd = {}, floor = 0, sea = floor, forward = 0) {
    const move = new T.Vector3(0, 0, -forward).projectOnPlane(p.up).normalize();
    m.begin(dt, p, move, cmd, sea);
    p.forward.projectOnPlane(p.up).normalize();
    m.finish(dt, p, floor === null ? m.seaFloor(sea, cmd) : floor);
    assert.ok(Math.abs(p.up.length() - 1) < 1e-8);
    assert.ok(Math.abs(m.horizontal.dot(p.up)) < 1e-7);
    assert.ok(Number.isFinite(p.altitude + p.velocity + m.horizontal.length()));
  }
  return { p, m, step };
}
function jump(held) {
  const { m, step, p } = rig();
  let top = 0,
    apex = 0;
  for (let i = 0; i < 100; i++) {
    step({ jump: i === 0, held });
    if (i === 0) assert.ok(p.velocity > 0, "jump is immediate");
    if (p.altitude > top) {
      top = p.altitude;
      apex = i + 1;
    }
    if (m.grounded) {
      assert.ok(i + 1 - apex < apex + 2, "the fall should be quicker than the rise");
      console.log(
        held ? "Held" : "Tap",
        top.toFixed(2),
        "m",
        apex,
        "frames up,",
        i + 1 - apex,
        "down",
        m.justLanded.toFixed(2),
        "m/s impact",
      );
      return top;
    }
  }
  assert.fail("jump didn't land");
}
assert.ok(jump(true) > jump(false) * 2);
for (const run of [false, true]) {
  const { m, step } = rig(-4);
  m.skills = { dive: true, jet: true };
  m.choose("water");
  step({ downHeld: true }, null, -20, 1);
  let distance = 0;
  for (let i = 0; i < 36; i++) {
    step({ action: i === 0, run }, null, -20, 1);
    const v = m.horizontal.length();
    distance += v / 60;
    if (i < 12) assert.ok(v > 20 && m.dash, "jet starts at full speed");
  }
  assert.ok(distance > 7 && distance < 11, "a jet stays within the reef");
  assert.ok(Math.abs(m.horizontal.length() - (run ? 8.6 : 5.9)) < 0.01, "a held stick returns to swim speed");
}
{
  const { m, p, step } = rig();
  m.skills = { dive: true, skim: true, spout: true };
  m.choose("water");
  const ocean = (cmd) => step(cmd, null, -15, 1);
  for (let i = 0; i < 40; i++) ocean({ run: true });
  assert.ok(m.skimming && p.altitude === 0 && m.horizontal.length() > 12);
  for (let i = 0; i < 26; i++) {
    const y = p.altitude;
    ocean({ run: true, down: i === 0, downHeld: true });
    assert.ok(
      m.swimming && !m.skimming && p.altitude < y && y - p.altitude < 0.12,
      "hold Sink while sprinting for a smooth, uninterrupted descent",
    );
  }
  assert.ok(p.altitude < -2);
  ocean({ run: true });
  assert.ok(m.swimming, "running underwater doesn't drag Drip back to the top");
  for (let i = 0; i < 50 && !m.spouted; i++) ocean({ run: true, held: true });
  assert.ok(m.spouted && p.velocity > 16);
  let launches = 1;
  for (let i = 0; i < 130; i++) {
    ocean({ run: true, held: true });
    launches += Number(m.spouted);
  }
  assert.ok(m.skimming && launches === 1, "holding Jump can't loop a spout");
  ocean({ run: true });
  ocean({ run: true, jump: true, held: true });
  assert.ok(m.spouted && !m.skimming && p.velocity > 16, "spout straight out of a skim");
}
{
  const { m, step } = rig();
  m.skills = { dive: true, skim: true };
  m.choose("water");
  let splashes = 0;
  for (let i = 0; i < 80; i++) {
    step({ run: i < 30 }, null, -12, 1);
    splashes += Number(m.splash);
  }
  assert.equal(splashes, 1, "one splash for a single entry, even over several falling ticks");
}
{
  const { m, step, p } = rig();
  for (let i = 0; i < 180; i++) step({ jump: i === 0, held: true });
  assert.equal(p.altitude, 0, "a held jump never auto-repeats");
  step({}, -4);
  for (let i = 0; i < 4; i++) step({}, -4);
  step({ jump: true, held: true }, -4);
  assert.ok(p.velocity > 8, "grace period at ledges");
  for (let i = 0; i < 90; i++) {
    if (p.altitude < -3.3 && p.velocity < 0) break;
    step({}, -4);
  }
  step({ jump: true }, -4);
  for (let i = 0; i < 8 && !m.popped; i++) step({}, -4);
  assert.ok(m.popped && p.velocity > 10, "early press buffers a charged bounce");
}
{
  const { m, step, p } = rig();
  for (let i = 0; i < 30; i++) step({ run: true }, 0, 0, 1);
  assert.ok(m.horizontal.length() > 10.8);
  step({ run: true }, 0, 0, -1);
  assert.ok(m.skid > 0);
  for (let i = 0; i < 9; i++) step({ run: true }, 0, 0, -1);
  assert.ok(m.horizontal.z > 0);
  step({ action: true }, 0, 0, -1);
  assert.ok(m.roll > 0);
  step({ jump: true }, 0, 0, -1);
  assert.ok(!m.roll && p.velocity > 0);
  step({ action: true }, 0, 0, -1);
  assert.ok(m.dive > 0);
  m.skills.pound = true;
  step({ down: true });
  assert.ok(m.slam || m.justLanded > 0);
  for (let i = 0; i < 20 && !m.grounded; i++) step();
  const hit = m.impact;
  assert.ok(hit > 0 && hit < 0.16, "toes touch before full compression");
  for (let i = 0; i < 3; i++) {
    const previous = m.impact;
    step();
    assert.ok(m.impact > previous, "smooth compression through the first three ticks");
  }
  assert.ok(m.impact > 0.85, "heavy pancake");
  step({ jump: true });
  assert.ok(m.popped);
}
{
  const { m, step, p } = rig();
  assert.equal(m.choose("air"), false);
  m.skills = { glide: true, gust: true, lift: true, pound: true, dive: true, jet: true };
  m.choose("air");
  step({ jump: true, held: true });
  for (let i = 0; i < 35; i++) step({ held: true });
  assert.ok(!m.grounded && p.velocity >= -1.71);
  step({ jump: true, held: true });
  assert.ok(p.velocity > 7);
  m.choose("rock");
  m.choose("air");
  for (let i = 0; i < 15; i++) step();
  step({ jump: true });
  assert.ok(p.velocity < 6, "switching doesn't recharge Gust Jump");
  m.vent = true;
  for (let i = 0; i < 30; i++) step();
  assert.ok(p.velocity > 0);
}
{
  const { m, p, step } = rig(-0.87);
  m.skills = { dive: true, jet: true, spout: true };
  for (let i = 0; i < 60; i++) step({ downHeld: true }, -12, -12);
  assert.ok(m.swimming && p.altitude < -5);
  step({ action: true }, -12, -12, 1);
  assert.ok(m.horizontal.length() > 18);
  for (let i = 0; i < 100 && !m.jumped; i++) step({ held: true }, -12, -12);
  assert.ok(m.jumped && p.velocity > 16);
}
{
  const { m, p, step } = rig(2.5);
  m.skills = { pound: true, dive: true, glide: true };
  step({ jump: true, held: true }, 2.5, 2.5);
  for (let i = 0; i < 8; i++) step({ held: true }, 2.5, 2.5);
  step({ down: true }, 2.5, 2.5);
  assert.ok(m.slam && m.form === "rock", "a ledge over water can take a Ground Pound");
  for (let i = 0; i < 9 && !m.grounded; i++) step({}, 2.5, 2.5);
  assert.ok(m.struck);
  step({ jump: true, held: true }, 2.5, 2.5);
  assert.ok(p.velocity > 12);
  m.reset(p, "cave");
  assert.equal(p.velocity, 0, "a warp cancels radial momentum");
  assert.equal(m.horizontal.lengthSq(), 0);
  assert.equal(m.slam, false);
  assert.ok(!m.boost && !m.impact && !m.splash);
}
console.log("Movement checks passed");

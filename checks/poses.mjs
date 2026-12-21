// Use the real model, motion and springs at different render cadences.
import assert from "node:assert/strict";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
const { createDrip } = await vite.ssrLoadModule("/src/drip.ts");
await vite.close();
const north = new T.Vector3(0, 0, -1),
  right = new T.Vector3(1, 0, 0),
  yAxis = new T.Vector3(0, 1, 0);

function test(hz, reduced = false) {
  const actor = new T.Group(),
    drip = createDrip(actor),
    motion = new Motion();
  drip.warmup(false);
  const P = { up: yAxis.clone(), forward: north.clone(), altitude: 0, velocity: 0 };
  const move = new T.Vector3();
  const dt = 1 / 60;
  motion.reset(P, "meadow");
  motion.skills = {};
  motion.reduced = reduced;
  let t = 0,
    remaining = 0,
    frames = 0;
  function draw() {
    t += 1 / hz;
    drip.animate(t, 1 / hz, motion, right, north, true);
    frames++;
    for (const entry of Object.values(drip.pose)) assert.ok(Number.isFinite(entry));
    assert.ok(Math.abs(drip.pose.curl) < 0.97, "stable curl at " + hz);
    assert.ok(Math.abs(drip.pose.tilt) < 1.3, "stable tilt at " + hz);
    assert.ok(drip.pose.height >= 0.27 && drip.pose.height < 1.5, "bounded deformation");
    assert.equal(actor.scale.y, 1, "the mount is rigid");
  }
  function tick(cmd = {}, direction = 0, floor = 0, terrain = 0) {
    move.copy(north).multiplyScalar(direction).projectOnPlane(P.up).normalize();
    motion.begin(dt, P, move, cmd, terrain);
    P.forward.projectOnPlane(P.up).normalize();
    motion.finish(dt, P, floor);
    remaining += hz;
    while (remaining >= 60) {
      draw();
      remaining -= 60;
    }
  }
  for (let i = 0; i < 35; i++) tick();
  let lo = 1,
    hi = 1,
    apex = 1,
    peak = 0,
    rest = 0;
  for (let i = 0; i < 86; i++) {
    tick({ jump: i === 0, held: true });
    if (P.altitude > peak) {
      peak = P.altitude;
      apex = drip.pose.height;
    }
    if (i < 24) hi = Math.max(hi, drip.pose.height);
    if (i > 46) lo = Math.min(lo, drip.pose.height);
    if (lo < 0.95 && i > 49) rest = Math.max(rest, drip.pose.height);
  }
  assert.ok(lo < 0.92 && lo > 0.48 && hi > 1.08 && apex <= 1.06);
  assert.ok(rest > 1 && rest < 1.15, "one small settle after contact");
  for (let i = 0; i < 53; i++) tick({ run: true }, i > 25 ? -1 : 1);
  for (let i = 0; i < 158; i++) tick({ action: i === 0, actionHeld: true }, 1);
  for (let i = 0; i < 30; i++) tick();
  assert.equal(motion.spin, 0, "no residual rotation");
  for (let i = 0; i < 14; i++) tick({ jump: i === 0, held: true }, 1);
  for (let i = 0; i < 8; i++) tick({ action: i === 0 }, 1);
  let heavy = 1;
  for (let i = 0; i < 42; i++) {
    tick({ down: i === 0 }, 0, -6);
    heavy = Math.min(heavy, drip.pose.height);
  }
  assert.ok(heavy < lo, "a drop strike compresses more than a normal landing");
  motion.skills = { pound: true, dive: true, dig: true };
  assert.ok(motion.choose("rock"));
  let depth = 0;
  for (let i = 0; i < 70; i++) {
    tick({ action: i === 0 }, 1, -6);
    depth = Math.max(depth, drip.pose.buried);
  }
  assert.ok(depth > 0.95 && drip.pose.buried < 0.01);
  motion.skills.glide = true;
  motion.choose("air");
  for (let i = 0; i < 18; i++) tick({ jump: i === 0, held: true }, 1, -6);
  motion.choose("water");
  for (let i = 0; i < 240; i++) tick({ downHeld: i < 105 }, 0, -12, -12);
  motion.choose("base");
  for (let i = 0; i < 40; i++) tick({}, 0, 0.25);
  actor.updateMatrixWorld(true);
  actor.traverseVisible((o) => {
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
  });
  const line = [hi, apex, lo, rest, heavy].map((n) => n.toFixed(2)).join(" / ");
  console.log(`PASS  ${hz} Hz · ${frames} frames${reduced ? " · reduced" : ""} · ${line}`);
  return { lo, hi, heavy };
}
console.log("Body height ratio at takeoff / apex / landing / recovery / heavy landing");
const base = test(60);
for (const hz of [20, 30, 50, 90, 120, 144, 165]) test(hz);
const reduced = test(60, true);
assert.ok(reduced.lo > base.lo && reduced.hi < base.hi && reduced.heavy > base.heavy);

// The renderer can sample any fraction of a physics interval. At a 165 Hz
// refresh, a roll must not stick for two frames and then jump to the next tick.
{
  const actor = new T.Group(),
    drip = createDrip(actor),
    m = new Motion();
  const p = { up: yAxis.clone(), forward: north.clone(), altitude: 0, velocity: 0 };
  drip.warmup(false);
  m.reset(p, "meadow");
  const dt = 1 / 60;
  let time = 0;
  const tick = (input) => {
    m.begin(dt, p, north, input, 0);
    p.forward.projectOnPlane(p.up).normalize();
    m.finish(dt, p, 0);
    time += dt;
  };
  for (let i = 0; i < 12; i++) tick({ run: true });
  tick({ action: true });
  drip.animate(time, dt / 2, m, right, north, true, 0.5);
  assert.ok(Math.abs(drip.pose.rollAngle - m.spin / 2) < 1e-5, "half-frame turn");
  let angle = drip.pose.rollAngle;
  for (let i = 0; i < 80; i++) {
    tick({ actionHeld: i < 33 });
    for (let sub = 0; sub < 3; sub++) {
      drip.animate(time + (sub * dt) / 3, dt / 3, m, right, north, true, sub / 3);
      const delta = drip.pose.rollAngle - angle;
      assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 0.39, "no snap as roll angle wraps");
      angle = drip.pose.rollAngle;
    }
  }
  tick({ jump: true, held: true });
  for (let i = 0; i < 15; i++) {
    tick({ held: true });
    drip.animate(time, dt, m, right, north, true);
  }
  const before = drip.pose.depth;
  tick({ action: true });
  drip.animate(time, dt, m, right, north, true);
  const first = drip.pose.depth;
  assert.ok(first > before && first - before < 0.28, "arms fold into the dive gradually");
  for (let i = 0; i < 8; i++) {
    tick({});
    drip.animate(time, dt, m, right, north, true);
  }
  assert.ok(drip.pose.depth > 1.49, "full dive silhouette after easing in");
  console.log("PASS  sub-frame turns, roll unwind and dive blend");
}

// Deterministic mechanics. No renderer, test-only powers or alternate physics.
import assert from "node:assert/strict";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
const { R, districts, districtPoint, direction, siteFrame, chartDirection } =
  await vite.ssrLoadModule("/src/world.ts");
const { lessons, schools } = await vite.ssrLoadModule("/src/atlas.ts");
const { Progress } = await vite.ssrLoadModule("/src/progress.ts");
const { createDrip } = await vite.ssrLoadModule("/src/drip.ts");
const { formFX } = await vite.ssrLoadModule("/src/formfx.ts");
await vite.close();
const save = new Progress();
for (const f of schools) {
  const bare = new Motion();
  assert.equal(bare.choose(f), false, "No free skip for " + f);
  assert.ok(save.purchase(lessons[f][0].id));
  assert.ok(save.learned(f));
  for (const l of lessons[f].slice(1)) assert.equal(save.purchase(l.id), false, "Pay for " + l.id);
}
const dt = 1 / 60;
const v = new T.Vector3();
const p = { up: new T.Vector3(), forward: new T.Vector3(), altitude: 0, velocity: 0 };
const m = new Motion();
m.skills = Object.fromEntries(schools.flatMap((k) => lessons[k].map((l) => [l.id, true])));
let frame;
function start(form, dir, alt = 0) {
  p.altitude = alt;
  frame = siteFrame(dir);
  p.up.copy(dir);
  p.forward.copy(frame.back).negate();
  assert.ok(m.choose(form));
  m.reset(p, "meadow");
}
function tick(c = {}, heading = 0, base = 0) {
  const dir = v
    .copy(p.forward)
    .projectOnPlane(p.up)
    .normalize()
    .applyAxisAngle(p.up, heading)
    .multiplyScalar(c.rest ? 0 : 1);
  m.begin(dt, p, dir, c, base);
  p.forward.projectOnPlane(p.up).normalize();
  m.finish(dt, p, m.seaFloor(base, c));
  assert.ok(Number.isFinite(p.velocity + p.altitude + m.horizontal.length()));
  assert.ok(Math.abs(m.horizontal.dot(p.up)) < 0.00001);
  assert.ok(Math.abs(p.up.length() - 1) < 1e-8);
}
const hold = { actionHeld: true };
for (const base of [direction(0, 0), ...Object.values(districts).map((d) => d.dir), new T.Vector3(0, -1, 0)]) {
  start("forest", base);
  const pos = chartDirection(frame, 2, -8).multiplyScalar(R + 9);
  m.tether.anchors = [{ kind: "forest", id: "bud", pos }];
  tick(hold);
  assert.ok(m.tether.hook);
  for (let i = 0; i < 90 && !m.tether.launched; i++) tick(hold);
  assert.ok(m.tether.launched && p.velocity > 13 && p.altitude > 7.5);
  for (let i = 0; i < 120; i++) tick(hold);
  assert.ok(!m.tether.hook, "Release required to catch another bud");
  start("forest", base);
  tick({ pulse: true });
  assert.ok(p.velocity > 18 && m.pulseKind === "forest");
  for (let i = 0; i < 52; i++) tick();
  assert.ok(p.altitude > 7.8);
  start("star", base);
  const sun = chartDirection(frame, 0, -5).multiplyScalar(R + 7.6);
  m.tether.anchors = [{ kind: "star", id: "sun", pos: sun }];
  let frames = 0;
  while (m.tether.angle < Math.PI * 2.5 && frames++ < 240) {
    tick(hold);
    assert.ok(m.tether.hook && !m.grounded, "Swing is continuous");
    const distance = p.up
      .clone()
      .multiplyScalar(R + p.altitude + 0.82)
      .distanceTo(sun);
    if (frames > 21) assert.ok(Math.abs(distance - 5.18) < 0.04, "Orbit radius " + distance);
  }
  assert.ok(frames < 240);
  const relative = p.up
    .clone()
    .multiplyScalar(R + p.altitude + 0.82)
    .sub(sun);
  tick();
  const vel = p.up.clone().multiplyScalar(p.velocity).add(m.horizontal);
  assert.ok(m.tether.launched && vel.length() > 17 && Math.abs(vel.dot(relative.normalize())) < 0.13);
  tick({ pulse: true });
  assert.ok(m.moonlight > 6 && m.pulseKind === "star");
  start("ice", base, -0.87);
  for (let i = 0; i < 130; i++) tick(hold, 0, -7);
  assert.ok(m.skating && m.skimming && p.altitude === 0 && m.horizontal.length() > 19);
  const initial = m.horizontal.clone().normalize();
  tick({ ...hold, pulse: true }, Math.PI * 0.5, -7);
  assert.ok(m.pulseKind === "ice" && initial.angleTo(m.horizontal) < 0.08);
  for (let i = 0; i < 40; i++) tick(hold, Math.PI * 0.5, -7);
  assert.ok(initial.angleTo(m.horizontal) > 1.48);
  for (let i = 0; i < 37; i++) tick({ rest: true }, 0, -7);
  assert.ok(!m.skating && m.floating && m.horizontal.length() < 0.1);
  start("fire", base);
  tick({ action: true });
  assert.ok(m.boost && m.dash && m.form === "fire" && m.horizontal.length() > 23);
  tick({ jump: true });
  for (let i = 0; i < 24; i++) tick({ held: true });
  tick({ pulse: true });
  assert.ok(p.velocity > 16 && m.pulseKind === "fire");
  m.pulse = 0;
  tick({ pulse: true });
  assert.ok(!m.pulse, "Flare cannot climb forever");
  m.reset(p, "meadow");
  assert.ok(!m.tether.hook && !m.skating && !m.moonlight && !m.dash);
}
console.log(
  "PASS · Vine reel, release, Bloom, >450° orbital sweep, tangent launch, Starlight, ocean skating, Cold Snap, fire dash and Flare at both poles and six other latitudes",
);
// The line must follow the actual animated palm, including at the far pole.
// Compare both ends of the rendered cylinder with the two moving points.
const scene = new T.Scene(),
  actor = new T.Group(),
  hero = createDrip(actor),
  fx = formFX(scene);
hero.warmup(false);
scene.add(actor);
const line = scene.getObjectByName("Drip tether");
const right = new T.Vector3(),
  basis = new T.Matrix4();
let samples = 0,
  time = 0;
function draw() {
  right.crossVectors(p.forward, p.up);
  actor.position.copy(p.up).multiplyScalar(R + p.altitude);
  actor.quaternion.setFromRotationMatrix(basis.makeBasis(right, p.up, p.forward.clone().negate()));
  time += dt;
  hero.animate(time, dt, m, right, p.forward, true);
  fx.frame(m, p.up, p.altitude, true, hero.grip);
  assert.equal(line.visible, !!m.tether.hook);
  if (line.visible) {
    const close = line.localToWorld(new T.Vector3(0, -0.5, 0));
    const far = line.localToWorld(new T.Vector3(0, 0.5, 0));
    assert.ok(close.distanceTo(hero.grip.getWorldPosition(new T.Vector3())) < 1e-5);
    assert.ok(far.distanceTo(m.tether.hook.pos) < 1e-5);
    assert.ok(Math.abs(Math.hypot(m.tether.reachUp, m.tether.reachForward) - 1) < 1e-6);
    samples++;
  }
}
for (const direction of [districts.forest.dir, districts.star.dir, new T.Vector3(0, -1, 0)]) {
  for (const kind of ["forest", "star"]) {
    start(kind, direction);
    m.tether.anchors = [{ kind, id: "hook", pos: chartDirection(frame, 0, -6).multiplyScalar(R + 9) }];
    for (let i = 0; i < 18; i++) {
      tick(hold);
      draw();
    }
    assert.ok(hero.pose.grip > 0.99);
    for (let i = 0; i < 32; i++) {
      tick();
      draw();
    }
    assert.ok(hero.pose.grip < 0.01);
  }
  start("fire", direction);
  for (let i = 0; i < 10; i++) {
    tick({ pulse: i === 0 });
    draw();
  }
  assert.ok(hero.pose.flare > 0.92);
  start("ice", direction);
  for (let i = 0; i < 40; i++) {
    tick(hold);
    draw();
  }
  assert.ok(hero.pose.carve > 0.99);
  for (let i = 0; i < 30; i++) {
    tick({ rest: true });
    draw();
  }
  assert.ok(hero.pose.carve < 0.01);
}
console.log("PASS ·", samples, "hand-to-anchor samples, clean release, blade recovery and flare");

// Exercise a whole swim and a sweep of hillside views on the real terrain.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { Chase, followDistance, travelAngle, cameraLead } = await vite.ssrLoadModule("/src/chase.ts");
const { R, height, direction } = await vite.ssrLoadModule("/src/world.ts");
const { Motion } = await vite.ssrLoadModule("/src/motion.ts");
await vite.close();
const camera = new T.PerspectiveCamera(57, 1, 0.05, 650);
assert.ok(followDistance(1.78) > 7.7);
assert.ok(followDistance(1.78, 11 * cameraLead) > followDistance(1.78));
assert.equal(travelAngle(5.45), 0);
assert.ok(travelAngle(11) > 4);
assert.ok(travelAngle(20) <= 9);
const rig = new Chase();
const focus = new T.Vector3(),
  forward = new T.Vector3(),
  previous = new T.Vector3();
const probe = new T.Vector3(),
  n = new T.Vector3(),
  eye = camera.position;
const gap = (p) => p.length() - R - height(n.copy(p).normalize());
for (const fps of [24, 60, 120, 165])
  for (const pitch of [-0.08, 0.29, 1.15]) {
    const up = direction(-8, -45);
    forward.set(0, 0, -1).projectOnPlane(up).normalize();
    let peak = 0,
      changes = 0,
      submerged = false,
      depth = 0;
    for (let i = 0; i < fps * 5; i++) {
      const t = i / fps;
      const y = -0.87 - 6.7 * Math.max(0, Math.min(1.5, t - 0.4, 4.45 - t));
      focus.copy(up).multiplyScalar(R + y + 1.24);
      rig.follow(camera, focus, up, forward, pitch, followDistance(1.7778), y, true, i === 0, 1 / fps);
      const below = eye.length() < R;
      if (below !== submerged) changes++;
      submerged = below;
      if (t > 2 && t < 2.8) depth = Math.min(depth, eye.length() - R);
      if (i > 0) peak = Math.max(peak, eye.distanceTo(previous) * fps);
      previous.copy(eye);
      assert.ok(gap(eye) > 0.15, "lens under ground");
    }
    console.log(fps, "Hz, pitch", pitch, "max eye speed", peak.toFixed(2), "m/s, crossings", changes);
    assert.ok(depth < -1 && !submerged);
    assert.equal(changes, 2, "one crossing each way");
    assert.ok(peak < 45, "no waterline snap");
  }
let worst = Infinity,
  hits = 0,
  views = 0,
  closest = 99;
for (let x = -48; x <= 48; x += 3)
  for (let z = -70; z <= 36; z += 3) {
    const up = direction(x, z),
      ground = height(up),
      y = ground < -1 ? ground + 0.18 : Math.max(-0.87, ground);
    focus.copy(up).multiplyScalar(R + y + 1.24);
    for (let i = 0; i < 12; i++)
      for (const pitch of [-0.08, 0.29, 0.63]) {
        forward
          .set(0, 0, -1)
          .projectOnPlane(up)
          .normalize()
          .applyAxisAngle(up, (i * Math.PI) / 6);
        rig.follow(camera, focus, up, forward, pitch, followDistance(0.48, 1.4), y, true, true, 1 / 60);
        views++;
        closest = Math.min(closest, eye.distanceTo(focus));
        for (let j = 1; j <= 12; j++) {
          probe.lerpVectors(focus, eye, j / 12);
          const d = gap(probe);
          worst = Math.min(worst, d);
          if (d <= 0) hits++;
        }
      }
  }
console.log({ views, worst, hits, closest });
assert.equal(hits, 0, "no blocked sight lines");
assert.ok(closest >= 2.5, "keep Drip in frame");

// Follow actual physics over the steep sides of the trench. Include the
// lag and forward lead of the spring camera in each moving shot.
let samples = 0,
  hidden = 0,
  minimum = 100,
  maximum = 0;
for (const [x, z] of [
  [30, -47],
  [-35, -48],
  [17, -81],
  [15, -47],
  [33, -66],
  [28, -78],
  [11, -59],
  [-21, -13],
]) {
  for (let i = 0; i < 12; i++) {
    const up = direction(x, z),
      altitude = height(up) + 0.18;
    const p = {
      velocity: 0,
      altitude,
      up,
      forward: new T.Vector3(0, 0, -1)
        .projectOnPlane(up)
        .normalize()
        .applyAxisAngle(up, (i * Math.PI) / 6),
    };
    const m = new Motion();
    m.reset(p, "meadow");
    m.skills = { dive: true };
    m.swimming = p.altitude < -1;
    let camY = p.altitude;
    const lead = new T.Vector3(),
      centre = new T.Vector3();
    for (let tick = 0; tick <= 150; tick++) {
      m.begin(1 / 60, p, p.forward, { downHeld: p.altitude < -0.87, run: true }, height(up));
      p.forward.projectOnPlane(up).normalize();
      m.finish(
        1 / 60,
        p,
        m.swimming
          ? height(up) + 0.18 * T.MathUtils.smoothstep(-height(up), 0.92, 1.18)
          : Math.max(-0.87, height(up)),
      );
      const y = p.altitude;
      camY += T.MathUtils.clamp(y - camY, -2, 2) * (1 - Math.exp(-(m.grounded ? 15 : 6) / 60));
      camY = T.MathUtils.clamp(camY, y - 0.87, y + 0.85);
      lead.lerp(probe.copy(m.horizontal).multiplyScalar(cameraLead), 1 - Math.exp(-0.1));
      focus
        .copy(up)
        .multiplyScalar(R + camY + 1.24)
        .add(lead);
      centre.copy(up).multiplyScalar(R + y + 0.89);
      rig.follow(
        camera,
        focus,
        up,
        p.forward,
        0.29,
        followDistance(1.7778, lead.length()),
        y,
        true,
        tick === 0,
        1 / 60,
      );
      if (tick) maximum = Math.max(maximum, eye.distanceTo(previous));
      previous.copy(eye);
      for (let j = 1; j <= 10; j++) {
        probe.lerpVectors(centre, eye, j * 0.1);
        const d = gap(probe);
        minimum = Math.min(d, minimum);
        if (d <= 0) hidden++;
        samples++;
      }
    }
  }
}
console.log({ samples, hidden, minimum, maximum });
assert.equal(hidden, 0);
assert.ok(maximum < 0.85, "avoid sudden camera travel near steep terrain");

// At the foot of a steep wall, pitching up can move the lens *back*
// into rock as the camera swings up around Drip. Include the lower body.
let underWater = 0,
  footGap = Infinity,
  lensGap = Infinity;
for (const distance of [followDistance(1.78), followDistance(1.78, 0.75), followDistance(0.48, 1.4)])
  for (let x = 3; x <= 24; x += 1.5)
    for (let z = -52; z >= -69; z -= 1.5) {
      const up = direction(x, z),
        y = height(up) + 0.18;
      const body = up.clone().multiplyScalar(R + y + 0.24);
      focus.copy(up).multiplyScalar(R + y + 1.24);
      for (let i = 0; i < 16; i++)
        for (const pitch of [-1.05, -0.6, 0, 0.25, 0.52, 1, 1.28]) {
          forward
            .set(0, 0, -1)
            .projectOnPlane(up)
            .normalize()
            .applyAxisAngle(up, (i * Math.PI) / 8);
          rig.follow(camera, focus, up, forward, pitch, distance, y, true, true, 1 / 60);
          lensGap = Math.min(lensGap, gap(eye));
          for (let j = 1; j <= 18; j++) {
            probe.lerpVectors(body, eye, j / 18);
            footGap = Math.min(footGap, gap(probe));
          }
          underWater++;
        }
    }
console.log({ underWater, lensGap, footGap });
assert.ok(footGap > 0.06 && lensGap > 0.4, "a clear view down to Drip’s feet in the trench");

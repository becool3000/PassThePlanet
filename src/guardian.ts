// Guardians: giant stone heads, bodies buried, that creep one head-length per in-game day,
// only while unseen. Batch 2: villagers of different races quarrel; a Guardian that spots it
// moves in plain sight, rises between them and pushes them apart.
// Carved faces and their light share two instanced draws. Tuning in guardianconfig.ts.
import * as T from "three";
import { faults, lipAt } from "./faults";
import { fields, height, R } from "./world";
import { GUARDIAN as G } from "./guardianconfig";
import { Paint } from "./models";
import { miner } from "./miners";
import { plumage } from "./wingdians";
import { guardianStone } from "./sentinels";

type State = "walk" | "alert" | "surge" | "rise" | "hold" | "sink";
type Head = {
  dir: T.Vector3;
  heading: T.Vector3;
  from: T.Vector3;
  fromHeading: T.Vector3;
  to: T.Vector3;
  toHeading: T.Vector3;
  progress: number;
  moving: boolean;
  owed: number;
  steps: number;
  seen: boolean;
  seenPrev: boolean;
  drawn: T.Vector3;
  furrow: number;
  stuck: number;
  state: State;
  timer: number;
  lift: number;
  freeMove: boolean;
};

export type Guardians = ReturnType<typeof createGuardians>;

export function createGuardians(
  scene: T.Scene,
  camera: T.Camera,
  opts: {
    dayLength: number;
    glideTime: number;
    mutate: boolean;
    quarrelAt: number;
    peace: boolean;
    clearings?: readonly T.Vector3[];
    positions?: unknown;
  },
) {
  const n = G.heads.length;
  const P = G.peace;
  let seed = G.seed;
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Separate stream for quarrel rolls, so turning stays the same with quarrels on or off.
  let seedQ = G.seed + 7;
  function rndQ() {
    seedQ = (Math.imul(seedQ, 1664525) + 1013904223) >>> 0;
    return seedQ / 4294967296;
  }
  const blocked = G.blocked.map((b) => ({
    dir: new T.Vector3(...b.dir).normalize(),
    radius: b.radius,
  }));
  for (const site of Object.values(fields)) blocked.push({ dir: site.dir, radius: site.flat + 1 });
  const heads: Head[] = G.heads.map((h) => {
    const dir = new T.Vector3(...h.at).normalize();
    const heading = new T.Vector3(...h.toward)
      .sub(dir)
      .projectOnPlane(dir)
      .normalize();
    return {
      dir,
      heading,
      from: dir.clone(),
      fromHeading: heading.clone(),
      to: dir.clone(),
      toHeading: heading.clone(),
      progress: 0,
      moving: false,
      owed: 0,
      steps: 0,
      seen: false,
      seenPrev: false,
      drawn: new T.Vector3(),
      furrow: 0,
      stuck: 0,
      state: "walk" as State,
      timer: 0,
      lift: 0,
      freeMove: false,
    };
  });

  const blob = new T.DodecahedronGeometry(0.55, 0);
  const earth = new T.MeshLambertMaterial({ color: G.colors.earth, flatShading: true });
  const eye = new T.MeshLambertMaterial({ color: G.colors.eye, emissive: G.colors.eye, emissiveIntensity: G.eyeGlow });
  const [w, , d] = G.size;
  const b = 1 / 1.1;
  const { head, lamp } = guardianStone();
  const meshes = [head, lamp].map((part) => {
    const im = new T.InstancedMesh(part.geometry, part.material, n);
    im.castShadow = im.receiveShadow = part === head;
    scene.add(im);
    return im;
  });
  // Furrows: fixed pool, furrowsKept per Guardian; unused ones sit at scale zero.
  const furrows = new T.InstancedMesh(blob, earth, n * G.furrowsKept);
  furrows.receiveShadow = true;
  const zero = new T.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < furrows.count; i++) furrows.setMatrixAt(i, zero);
  const furrowLocal = new T.Matrix4().compose(
    new T.Vector3(0, 0.45, 0),
    new T.Quaternion(),
    new T.Vector3(w * 1.2 * b, 0.6 * b, d * 1.3 * b),
  );
  scene.add(furrows);

  for (const g of [...meshes, furrows]) {
    g.matrixAutoUpdate = false;
    g.updateMatrix();
  }

  // Quarrel villagers: a pooled pair (a Moleperson and a Wingdian), in the scene only while used.
  function villager(body: number, accent: number, mole: boolean) {
    const g = new T.Group();
    if (mole) {
      const person = miner(false, accent);
      person.g.scale.setScalar(.781);
      g.add(person.g);
    } else {
      const p = new Paint();
      plumage(p,body,accent,"w8");
      const bird = p.bake("satin");
      bird.scale.setScalar(.735);
      g.add(bird);
    }
    const mark = new T.Mesh(new T.CapsuleGeometry(.073,.231,3,8),eye);
    const dot = new T.Mesh(new T.SphereGeometry(.076,8,5),eye);
    mark.position.y = 2.2;
    dot.position.y = 1.89;
    g.add(mark,dot);
    return { g, mark, dot };
  }
  const vill = [
    villager(P.mole.body, P.mole.accent, true),
    villager(P.wing.body, P.wing.accent, false),
  ];
  const ringGeo = new T.RingGeometry(P.gap + 0.5, P.gap + 0.85, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new T.Mesh(
    ringGeo,
    new T.MeshBasicMaterial({ color: P.ring, side: T.DoubleSide }),
  );
  const quarrel = {
    state: "idle" as "idle" | "quarrel" | "calm",
    timer: 0,
    responder: -1,
    centre: new T.Vector3(),
    axis: new T.Vector3(),
    offset: P.gap,
    sitting: false,
    quarrels: 0,
    interventions: 0,
    skipped: 0,
    surgeAt: -1,
    inScene: false,
  };
  function showVillagers(on: boolean) {
    if (on === quarrel.inScene) return;
    quarrel.inScene = on;
    if (on) scene.add(vill[0].g, vill[1].g, ring);
    else scene.remove(vill[0].g, vill[1].g, ring);
  }

  const frustum = new T.Frustum(),
    pv = new T.Matrix4(),
    sphere = new T.Sphere(),
    tmp = new T.Vector3(),
    tmp2 = new T.Vector3(),
    tmp3 = new T.Vector3(),
    right = new T.Vector3(),
    basis = new T.Matrix4(),
    world = new T.Matrix4(),
    camPos = new T.Vector3(),
    camDir = new T.Vector3(0, 1, 0),
    facing = new T.Vector3(),
    vDir = new T.Vector3(),
    vHead = new T.Vector3();
  // Days a quarrel started on (test stats; at most a few per session, filled outside frames' hot path).
  const quarrelDays: number[] = [];
  let clock = 0,
    day = 0,
    violations = 0,
    dirty = true,
    watch = -1,
    elapsed = 0,
    quarrelTime = -1,
    lastQuarrelDay = -1e9,
    forceQuarrel = false;

  function baseRadius(dir: T.Vector3) {
    return R + height(dir) - G.sink;
  }
  function arc(a: T.Vector3, c: T.Vector3) {
    return Math.acos(T.MathUtils.clamp(a.dot(c), -1, 1)) * R;
  }
  function headMatrix(
    dir: T.Vector3,
    heading: T.Vector3,
    out: T.Matrix4,
    lift: number,
  ) {
    right.crossVectors(dir, heading).normalize();
    basis.makeBasis(right, dir, heading);
    tmp.copy(dir).multiplyScalar(baseRadius(dir) + lift);
    basis.setPosition(tmp);
    return out.copy(basis);
  }
  // Move dir along heading by metres (great circle). Writes into outDir/outHeading (may alias).
  function advance(
    dir: T.Vector3,
    heading: T.Vector3,
    metres: number,
    outDir: T.Vector3,
    outHeading: T.Vector3,
  ) {
    const a = metres / baseRadius(dir);
    const c = Math.cos(a),
      s = Math.sin(a);
    tmp2.copy(dir).multiplyScalar(c).addScaledVector(heading, s);
    tmp3.copy(heading).multiplyScalar(c).addScaledVector(dir, -s);
    outDir.copy(tmp2).normalize();
    outHeading.copy(tmp3).projectOnPlane(outDir).normalize();
  }
  // The path planner samples each metre, including the last step. Leave
  // room for the walking collider and a shoulder on either side of Drip.
  const clearings = opts.clearings ?? [];
  const maxDot = Math.cos((G.blockRadius + 1.3) / R);
  function allowed(dir: T.Vector3) {
    if (height(dir) < G.minLand || (faults.slack > 0 && lipAt(dir) < 4)) return false;
    for (const bz of blocked) if (arc(dir, bz.dir) < bz.radius + 2) return false;
    for (const site of clearings) if (dir.dot(site) > maxDot) return false;
    return true;
  }
  // Every metre of the path from dir along heading for metres is on allowed ground.
  function pathAllowed(dir: T.Vector3, heading: T.Vector3, metres: number) {
    for (let m = 1; m <= Math.ceil(metres); m++) {
      advance(dir, heading, Math.min(m, metres), probe, probeH);
      if (!allowed(probe)) return false;
    }
    return true;
  }
  const probe = new T.Vector3(),
    probeH = new T.Vector3(),
    tryHeading = new T.Vector3();
  // Pick the next step's target: straight on, else turn turnMin..turnMax degrees (seeded).
  function plan(g: Head) {
    tryHeading.copy(g.heading);
    for (let i = 0; i < 12; i++) {
      if (pathAllowed(g.dir, tryHeading, G.stepLength)) {
        g.from.copy(g.dir);
        g.fromHeading.copy(tryHeading);
        advance(g.dir, tryHeading, G.stepLength, g.to, g.toHeading);
        return true;
      }
      // After 6 failed tries, allow turning right round (90-180 degrees) so a dead end has an exit.
      const lo = i < 6 ? G.turnMin : G.turnBackMin,
        hi = i < 6 ? G.turnMax : G.turnBackMax;
      const turn =
        T.MathUtils.degToRad(lo + (hi - lo) * rnd()) * (rnd() < 0.5 ? -1 : 1);
      tryHeading.copy(g.heading).applyAxisAngle(g.dir, turn);
    }
    g.stuck++;
    return false;
  }
  function layFurrow(i: number, g: Head) {
    const slot = i * G.furrowsKept + (g.furrow % G.furrowsKept);
    headMatrix(g.from, g.fromHeading, world, 0).multiply(furrowLocal);
    furrows.setMatrixAt(slot, world);
    furrows.instanceMatrix.needsUpdate = true;
    furrows.computeBoundingSphere();
    g.furrow++;
  }
  function writeInstances() {
    for (let k = 0; k < meshes.length; k++) meshes[k].count = 0;
    for (let i = 0; i < n; i++) {
      const g = heads[i];
      headMatrix(g.dir, g.heading, world, g.lift);
      if (g.state === "alert") {
        right.crossVectors(g.dir, g.heading).normalize();
        tmp.setFromMatrixPosition(world);
        tmp.addScaledVector(right, Math.sin(g.timer * 45) * 0.1);
        world.setPosition(tmp);
      }
      for (let j = 0; j < meshes.length; j++) {
        const im = meshes[j];
        im.setMatrixAt(im.count++, world);
      }
    }
    for (let k = 0; k < meshes.length; k++) {
      meshes[k].instanceMatrix.needsUpdate = true;
      meshes[k].computeBoundingSphere();
    }
    dirty = false;
  }
  // A fresh visit starts a new day on the last patch of ground. Resume
  // direction and heading only. A half-finished peacekeeping scene, a
  // camera's visibility flags and a debt of unwatched steps stay local.
  if (Array.isArray(opts.positions) && opts.positions.length === n) {
    for (let i = 0; i < n; i++) {
      const saved = opts.positions[i];
      if (!Array.isArray(saved) || saved.length !== 6 || !saved.every(Number.isFinite)) continue;
      const at = new T.Vector3().fromArray(saved);
      const facing = new T.Vector3().fromArray(saved, 3);
      if (Math.abs(at.lengthSq() - 1) > .001 || Math.abs(facing.lengthSq() - 1) > .001) continue;
      if (Math.abs(at.dot(facing)) > .001 || !allowed(at.normalize())) continue;
      const head = heads[i];
      head.dir.copy(at);
      head.heading.copy(facing).projectOnPlane(at).normalize();
      head.from.copy(at);
      head.fromHeading.copy(head.heading);
      head.to.copy(at);
      head.toHeading.copy(head.heading);
    }
  }
  writeInstances();
  // Start a quarrel ahead of the walking Guardian nearest the camera. Returns false if no spot.
  // Try Guardians nearest the player first, then the others; for each, distances from far to
  // near and headings within quarrelSpread of the player side. Skipped only if nothing fits.
  function startQuarrel() {
    let tried = 0;
    for (let round = 0; round < n; round++) {
      let best = -1,
        bestD = 1e9;
      for (let i = 0; i < n; i++) {
        const dd = arc(heads[i].dir, camDir);
        if (!(tried & (1 << i)) && heads[i].state === "walk" && dd < bestD) {
          bestD = dd;
          best = i;
        }
      }
      if (best < 0) break;
      tried |= 1 << best;
      if (placeQuarrel(heads[best])) {
        quarrel.state = "quarrel";
        quarrel.timer = 0;
        quarrel.responder = -1;
        quarrel.offset = P.gap;
        quarrel.sitting = false;
        quarrel.surgeAt = -1;
        quarrel.quarrels++;
        return true;
      }
    }
    quarrel.skipped++;
    return false;
  }
  function placeQuarrel(g: Head) {
    // Base direction: from the Guardian toward the player, so the quarrel happens in front of
    // them (leo 2026-12-20). Falls back to the Guardian's heading when the camera is overhead.
    facing.copy(camDir).projectOnPlane(g.dir);
    if (facing.lengthSq() < 1e-10) facing.copy(g.heading);
    facing.normalize();
    const stepRad = T.MathUtils.degToRad(G.quarrelSpread) / 3;
    for (let r = 0; r < 3; r++) {
      const dist = P.distance * (1 - 0.3 * r);
      for (let k = 0; k < 7; k++) {
        tryHeading
          .copy(facing)
          .applyAxisAngle(g.dir, (k % 2 ? -1 : 1) * Math.ceil(k / 2) * stepRad);
        if (!pathAllowed(g.dir, tryHeading, dist)) continue;
        advance(g.dir, tryHeading, dist, quarrel.centre, probeH);
        quarrel.axis.crossVectors(quarrel.centre, probeH).normalize();
        if (!pathAllowed(quarrel.centre, quarrel.axis, P.gap + P.pushApart)) continue;
        quarrel.axis.negate();
        const back = pathAllowed(quarrel.centre, quarrel.axis, P.gap + P.pushApart);
        quarrel.axis.negate();
        if (back) return true;
      }
    }
    return false;
  }

  // @frame-begin
  // Fixed-step logic: day clock, owed steps, gliding only while unseen at the last render,
  // quarrels and Guardians stepping in.
  function step(dt: number) {
    const before = clock;
    clock += dt;
    if (opts.quarrelAt >= 0 && elapsed < opts.quarrelAt && elapsed + dt >= opts.quarrelAt)
      forceQuarrel = true;
    elapsed += dt;
    if (clock >= opts.dayLength) {
      clock -= opts.dayLength;
      day++;
      for (let i = 0; i < n; i++)
        heads[i].owed = Math.min(heads[i].owed + 1, G.maxOwed);
      quarrelTime = -1;
      if (
        day >= P.firstDay &&
        day - lastQuarrelDay >= P.minGapDays &&
        rndQ() < P.chancePerDay
      )
        quarrelTime =
          (P.earliest + (P.latest - P.earliest) * rndQ()) * opts.dayLength;
    }
    if (
      P.enabled &&
      opts.peace &&
      quarrel.state === "idle" &&
      (forceQuarrel || (before < quarrelTime && clock >= quarrelTime))
    ) {
      forceQuarrel = false;
      if (startQuarrel()) {
        lastQuarrelDay = day;
        quarrelDays.push(day);
      }
    }
    if (quarrel.state !== "idle") stepQuarrel(dt);
    for (let i = 0; i < n; i++) {
      const g = heads[i];
      if (g.state !== "walk") {
        stepPeace(i, g, dt);
        continue;
      }
      const free = opts.mutate || !g.seen;
      if (!free) continue;
      if (!g.moving) {
        if (g.owed <= 0 || !plan(g)) continue;
        g.moving = true;
        g.progress = 0;
      }
      g.progress = Math.min(1, g.progress + dt / opts.glideTime);
      advance(g.from, g.fromHeading, G.stepLength * g.progress, g.dir, g.heading);
      if (g.progress >= 1) {
        g.dir.copy(g.to);
        g.heading.copy(g.toHeading);
        g.moving = false;
        g.owed--;
        g.steps++;
        layFurrow(i, g);
      }
      dirty = true;
    }
  }
  function stepQuarrel(dt: number) {
    quarrel.timer += dt;
    if (quarrel.state === "quarrel" && quarrel.responder < 0) {
      if (quarrel.timer >= P.tellTime) {
        let best = -1,
          bestD = P.spotRange;
        for (let i = 0; i < n; i++) {
          const dd = arc(heads[i].dir, quarrel.centre);
          if (heads[i].state === "walk" && dd <= bestD) {
            bestD = dd;
            best = i;
          }
        }
        if (best >= 0) {
          const g = heads[best];
          quarrel.responder = best;
          g.state = "alert";
          g.timer = 0;
          g.moving = false;
          g.progress = 0;
        }
      }
      if (quarrel.timer >= P.giveUp && quarrel.responder < 0) {
        quarrel.state = "idle";
      }
    } else if (quarrel.state === "calm" && quarrel.timer >= P.sitTime) {
      quarrel.state = "idle";
    }
  }
  function stepPeace(i: number, g: Head, dt: number) {
    g.timer += dt;
    g.freeMove = true;
    dirty = true;
    if (g.state === "alert") {
      if (g.timer >= P.alertTime) {
        g.state = "surge";
        g.timer = 0;
        g.from.copy(g.dir);
        g.fromHeading.copy(g.heading);
        layFurrow(i, g);
        quarrel.surgeAt = quarrel.timer;
        g.heading.copy(quarrel.centre).projectOnPlane(g.dir).normalize();
      }
    } else if (g.state === "surge") {
      const left = arc(g.dir, quarrel.centre);
      if (left <= P.surgeSpeed * dt) {
        g.dir.copy(quarrel.centre);
        g.heading.projectOnPlane(g.dir).normalize();
        g.state = "rise";
        g.timer = 0;
      } else {
        g.heading.copy(quarrel.centre).projectOnPlane(g.dir).normalize();
        advance(g.dir, g.heading, P.surgeSpeed * dt, g.dir, g.heading);
      }
    } else if (g.state === "rise") {
      const f = Math.min(1, g.timer / P.riseTime);
      g.lift = P.riseHeight * f;
      quarrel.offset = P.gap + P.pushApart * f;
      if (f >= 1) {
        g.state = "hold";
        g.timer = 0;
        quarrel.sitting = true;
        quarrel.state = "calm";
        quarrel.timer = 0;
        quarrel.interventions++;
      }
    } else if (g.state === "hold") {
      if (g.timer >= P.holdTime) {
        g.state = "sink";
        g.timer = 0;
      }
    } else if (g.state === "sink") {
      const f = Math.min(1, g.timer / P.sinkTime);
      g.lift = P.riseHeight * (1 - f);
      if (f >= 1) {
        g.lift = 0;
        g.state = "walk";
        g.timer = 0;
      }
    }
  }
  // Keep the walking player out of each head (simple circle on the sphere).
  function collide(up: T.Vector3) {
    for (let i = 0; i < n; i++) {
      const g = heads[i];
      if (arc(up, g.dir) >= G.blockRadius) continue;
      tmp.copy(up).sub(g.dir).projectOnPlane(g.dir);
      if (tmp.lengthSq() < 1e-12) tmp.copy(g.heading);
      tmp.normalize();
      up.copy(g.dir).addScaledVector(tmp, G.blockRadius / R).normalize();
    }
  }
  // Place the two villagers: quarrelling (shoving), pushed apart, or sitting.
  function drawVillagers() {
    const on = quarrel.state !== "idle";
    showVillagers(on);
    if (!on) return;
    const t = quarrel.timer;
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1;
      tmp3.copy(quarrel.axis).multiplyScalar(s);
      advance(quarrel.centre, tmp3, quarrel.offset, vDir, vHead);
      const v = vill[k];
      vHead.negate();
      right.crossVectors(vDir, vHead).normalize();
      basis.makeBasis(right, vDir, vHead);
      v.g.quaternion.setFromRotationMatrix(basis);
      v.g.position.copy(vDir).multiplyScalar(R + height(vDir));
      const shouting = quarrel.state === "quarrel" && !quarrel.sitting;
      const shove = shouting
        ? Math.max(0, Math.sin((t * P.shoveRate + k * 0.5) * Math.PI * 2))
        : 0;
      v.g.rotateX(shove * 0.35);
      v.g.scale.set(1, quarrel.sitting ? 0.7 : 1, 1);
      v.mark.visible = v.dot.visible = shouting;
      v.mark.position.y = 2.2 + Math.abs(Math.sin(t * 6 + k)) * 0.15;
    }
    ring.visible = quarrel.state === "quarrel";
    ring.position.copy(quarrel.centre).multiplyScalar(R + height(quarrel.centre) + 0.06);
    right.crossVectors(quarrel.axis, quarrel.centre).normalize();
    basis.makeBasis(quarrel.axis, quarrel.centre, right);
    ring.quaternion.setFromRotationMatrix(basis);
  }
  // After the camera is placed, before render: update instances on change, then decide who is seen.
  function frame() {
    if (dirty) writeInstances();
    drawVillagers();
    if (watch >= 0) {
      const g = heads[watch];
      tmp.copy(g.dir).multiplyScalar(baseRadius(g.dir) + G.size[1] * 0.5);
      camera.lookAt(tmp);
    }
    camera.updateMatrixWorld();
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv);
    camPos.setFromMatrixPosition(camera.matrixWorld);
    camDir.copy(camPos).normalize();
    for (let i = 0; i < n; i++) {
      const g = heads[i];
      tmp.copy(g.dir).multiplyScalar(baseRadius(g.dir) + G.size[1] * 0.5 + g.lift);
      sphere.center.copy(tmp);
      sphere.radius = G.viewRadius;
      let seen = frustum.intersectsSphere(sphere);
      if (seen && camPos.distanceTo(tmp) > G.hideDistance) seen = false;
      if (seen && behindHorizon(camPos, g)) seen = false;
      // Invariant: outside peacekeeping, never moves between two renders in which it was seen.
      if (
        seen &&
        g.seenPrev &&
        !g.freeMove &&
        g.drawn.distanceToSquared(tmp) > 1e-10
      )
        violations++;
      g.freeMove = false;
      g.seenPrev = seen;
      g.seen = seen;
      g.drawn.copy(tmp);
    }
  }
  // Hidden if every point of the head top lies behind the sea-level sphere as seen from the camera.
  function behindHorizon(cam: T.Vector3, g: Head) {
    tmp2
      .copy(g.dir)
      .multiplyScalar(baseRadius(g.dir) + G.size[1] + G.sink + g.lift)
      .sub(cam);
    const len = tmp2.length();
    tmp2.divideScalar(len);
    const bb = cam.dot(tmp2);
    const c = cam.lengthSq() - R * R;
    const disc = bb * bb - c;
    if (disc < 0) return false;
    const t = -bb - Math.sqrt(disc);
    return t > 0 && t < len;
  }
  // @frame-end

  return {
    step,
    frame,
    collide,
    // Load-time warm-up: put the pooled villagers and ring in the scene so their shaders compile.
    warmup: (on: boolean) => {
      if (on) {
        scene.add(vill[0].g, vill[1].g, ring);
      } else {
        quarrel.inScene = true;
        showVillagers(quarrel.state !== "idle");
      }
    },
    positions: () => heads.map(g => [...g.dir.toArray(), ...g.heading.toArray()]),
    // A Tremor reads the last rendered location, never the next step.
    // Copy out so a journal guide cannot move a Guardian.
    centre(i: number, out: T.Vector3) {
      out.copy(heads[i].drawn);
    },
    // Test hook: point the camera at Guardian i every frame (-1 = off).
    watch: (i: number) => {
      watch = i;
    },
    stats: () => ({
      day,
      clock,
      violations,
      heads: heads.map((g) => ({
        dir: g.dir.toArray(),
        heading: g.heading.toArray(),
        height: height(g.dir),
        owed: g.owed,
        steps: g.steps,
        moving: g.moving,
        progress: g.progress,
        seen: g.seen,
        stuck: g.stuck,
        state: g.state,
        lift: g.lift,
        furrows: Math.min(g.furrow, G.furrowsKept),
      })),
      quarrel: {
        days: quarrelDays.slice(),
        state: quarrel.state,
        timer: quarrel.timer,
        responder: quarrel.responder,
        centre: quarrel.centre.toArray(),
        offset: quarrel.offset,
        sitting: quarrel.sitting,
        quarrels: quarrel.quarrels,
        interventions: quarrel.interventions,
        skipped: quarrel.skipped,
        surgeAt: quarrel.surgeAt,
        inScene: quarrel.inScene,
        villagers: vill.map((v) => v.g.position.toArray()),
      },
      peace: P,
      blocked: blocked.map((bz) => ({ dir: bz.dir.toArray(), radius: bz.radius })),
      R,
      stepLength: G.stepLength,
      maxOwed: G.maxOwed,
      minLand: G.minLand,
    }),
  };
}

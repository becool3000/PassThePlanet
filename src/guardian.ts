// Guardians: giant stone heads, bodies buried, that creep one head-length per in-game day,
// only while unseen. Batch 2: villagers of different races quarrel; a Guardian that spots it
// moves in plain sight, rises between them and pushes them apart.
// Box-and-shape stage (human explorer style). Tuning: src/guardianconfig.ts.
import * as T from "three";
import { height, R } from "./world";
import { GUARDIAN as G } from "./guardianconfig";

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

  // Shared geometry and materials; one InstancedMesh per part, one instance per Guardian.
  // The blob is 1.1 m across at scale 1, so blob scales below are divided by 1.1.
  const blob = new T.DodecahedronGeometry(0.55, 1),
    box = new T.BoxGeometry();
  const mat = (color: number, glow = 0) =>
    new T.MeshLambertMaterial({
      color,
      flatShading: true,
      emissive: color,
      emissiveIntensity: glow,
    });
  const stone = mat(G.colors.stone),
    ink = mat(G.colors.ink),
    band = mat(G.colors.band),
    eye = mat(G.colors.eye, G.eyeGlow),
    earth = mat(G.colors.earth);
  const [w, h, d] = G.size;
  const b = 1 / 1.1;
  // Each part: geometry, material, local placements (x, y, z, sx, sy, sz) with +z = forward.
  const parts: [T.BufferGeometry, T.Material, number[][]][] = [
    [
      blob,
      stone,
      [
        [0, h * 0.5, 0, w * b, h * b, d * b],
        [0, h * 0.5, d * 0.47, 0.75 * b, 1.9 * b, 1.0 * b],
        [0, -1.5, -0.2, w * 1.6 * b, 2.0 * b, d * 0.9 * b],
      ],
    ],
    [
      box,
      ink,
      [
        [0, h * 0.68, d * 0.4, w * 0.78, 0.4, 0.5],
        [0, h * 0.27, d * 0.43, 1.0, 0.18, 0.3],
      ],
    ],
    [
      blob,
      eye,
      [
        [-0.5, h * 0.6, d * 0.45, 0.6 * b, 0.36 * b, 0.3 * b],
        [0.5, h * 0.6, d * 0.45, 0.6 * b, 0.36 * b, 0.3 * b],
      ],
    ],
    [blob, band, [[0, h * 0.84, 0, w * 0.74 * b, 0.4 * b, d * 0.74 * b]]],
    [blob, earth, [[0, 0.15, 0, w * 1.5 * b, 0.9 * b, d * 1.5 * b]]],
  ];
  const local: T.Matrix4[] = [];
  const meshes: T.InstancedMesh[] = [];
  const partOf: number[] = [];
  const dummy = new T.Object3D();
  for (const [geo, m, list] of parts) {
    const im = new T.InstancedMesh(geo, m, n * list.length);
    im.castShadow = true;
    im.receiveShadow = true;
    meshes.push(im);
    for (const p of list) {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.scale.set(p[3], p[4], p[5]);
      dummy.updateMatrix();
      local.push(dummy.matrix.clone());
      partOf.push(meshes.length - 1);
    }
    scene.add(im);
  }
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
    const add = (
      geo: T.BufferGeometry,
      m: T.Material,
      p: [number, number, number, number, number, number],
      rz = 0,
    ) => {
      const x = new T.Mesh(geo, m);
      x.position.set(p[0], p[1], p[2]);
      x.scale.set(p[3], p[4], p[5]);
      x.rotation.z = rz;
      x.castShadow = true;
      g.add(x);
      return x;
    };
    const bm = mat(body),
      am = mat(accent);
    if (mole) {
      add(blob, bm, [0, 0.6, 0, 0.8 * b, 0.9 * b, 0.65 * b]);
      add(blob, bm, [0, 1.25, 0.05, 0.85 * b, 0.75 * b, 0.8 * b]);
      add(blob, stone, [0, 1.18, 0.42, 0.32 * b, 0.26 * b, 0.36 * b]);
      add(box, am, [0, 1.62, 0.15, 0.38, 0.18, 0.22]);
      add(blob, am, [0.42, 0.75, 0.25, 0.26 * b, 0.22 * b, 0.32 * b]);
      add(blob, am, [-0.42, 0.75, 0.25, 0.26 * b, 0.22 * b, 0.32 * b]);
    } else {
      add(blob, bm, [0, 0.65, 0, 0.62 * b, 0.95 * b, 0.52 * b]);
      add(blob, bm, [0, 1.38, 0, 0.72 * b, 0.68 * b, 0.68 * b]);
      add(blob, am, [0, 1.32, 0.38, 0.2 * b, 0.14 * b, 0.3 * b]);
      add(box, am, [0.5, 1.05, -0.15, 0.08, 0.75, 0.9], -0.5);
      add(box, am, [-0.5, 1.05, -0.15, 0.08, 0.75, 0.9], 0.5);
    }
    const mark = add(box, eye, [0, 2.2, 0, 0.13, 0.42, 0.13]);
    const dot = add(box, eye, [0, 1.88, 0, 0.13, 0.13, 0.13]);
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
    inst = new T.Matrix4(),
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
  function allowed(dir: T.Vector3) {
    if (height(dir) < G.minLand) return false;
    for (const bz of blocked) if (arc(dir, bz.dir) < bz.radius + 2) return false;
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
      for (let p = 0; p < local.length; p++) {
        const im = meshes[partOf[p]];
        inst.multiplyMatrices(world, local[p]);
        im.setMatrixAt(im.count, inst);
        im.count++;
      }
    }
    for (let k = 0; k < meshes.length; k++) {
      meshes[k].instanceMatrix.needsUpdate = true;
      meshes[k].computeBoundingSphere();
    }
    dirty = false;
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

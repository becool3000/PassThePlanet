// Wingdian meeting spot, carry flight, cloud city and the Sky Race.
import * as T from "three";
import { plumage, wingdian, wingStall } from "./wingdians";
import { clearView, Paint, satin } from "./models";
import { buildGlider } from "./glider";
import { icon, cut } from "./icons";
import { gems } from "./atlas";
import { nests } from "./neighborhoods";
import { cloudDeck, cloudProfile } from "./cloudDeck";
import { raceWindow } from "./vistas";
import { CONFIG } from "./config";
import { emptied } from "./blight";
import { height, R } from "./world";
import { play, playGem, prepareSong, prepareVoice, say, unlockAudio } from "./audio";
import { silence, voiced } from "./spoken";

export type Mode =
  | "ground"
  | "carryUp"
  | "city"
  | "carryDown"
  | "countdown"
  | "race"
  | "result";
const MODES: Mode[] = [
  "ground",
  "carryUp",
  "city",
  "carryDown",
  "countdown",
  "race",
  "result",
];

export interface Player {
  up: T.Vector3;
  forward: T.Vector3;
  altitude: number;
  velocity: number;
}
// x: right is +1 (D). y: forward is +1 (W, push the bars = dive). beat: one press. pedal: 0-1 while held.
export interface Input {
  x: number;
  y: number;
  beat: boolean;
  pedal: number;
  skip: boolean;
  // Batch 7: talk (one press) and shop pick (item index, -1 none).
  talk: boolean;
  buy: number;
}

const SC = CONFIG.school,
  PL = CONFIG.plumes,
  CM = CONFIG.comm,
  INTRO = ["intro_0", "intro_1", "intro_2"],
  G = CONFIG.glide,
  RC = CONFIG.race,
  CC = CONFIG.city,
  Y = new T.Vector3(0, 1, 0);

// Scratch objects reused every step so per-frame code allocates nothing.
const v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  v3 = new T.Vector3(),
  v4 = new T.Vector3(),
  m1 = new T.Matrix4(),
  q1 = new T.Quaternion();

class Text {
  last = "";
  constructor(public el: HTMLElement) {}
  set(s: string) {
    if (s !== this.last) {
      this.last = s;
      this.el.textContent = s;
    }
  }
}

export function createSky(scene: T.Scene, actor: T.Object3D, P: Player) {
  // ---------- build once ----------
  const C = new T.Vector3(...CC.dir).normalize();
  const cityQ = new T.Quaternion().setFromUnitVectors(Y, C);
  const E1 = new T.Vector3(1, 0, 0).applyQuaternion(cityQ),
    E2 = new T.Vector3(0, 0, 1).applyQuaternion(cityQ);
  const deckR = R + CC.deckAlt;
  // World point above local deck coordinates (x, z) at a given altitude.
  function local(x: number, z: number, alt: number, out: T.Vector3) {
    return out
      .copy(C)
      .multiplyScalar(deckR)
      .addScaledVector(E1, x)
      .addScaledVector(E2, z)
      .normalize()
      .multiplyScalar(R + alt);
  }
  const deckFloor = (d: T.Vector3) => deckR / Math.max(0.5, d.dot(C)) - R;

  const city = new T.Group();
  city.position.copy(C).multiplyScalar(deckR);
  city.quaternion.copy(cityQ);
  const deck = cloudDeck();
  deck.position.y = -1.5;
  deck.receiveShadow = true;
  city.add(deck);
  const puffs = new T.InstancedMesh(
    new T.SphereGeometry(1, 13, 9),
    new T.MeshLambertMaterial({ color: CC.deckColor }),
    18,
  );
  // Wingdian houses (owner 2026-12-19: "look like cotton candy on cloud"): pastel puff clusters, each with a
  // swirled candy top and a round door. Per-instance colours, 3 draw calls for all 8 houses.
  const HC = CC.candy;
  const houses = new T.InstancedMesh(
    new T.SphereGeometry(1, 16, 11),
    new T.MeshPhongMaterial({ specular: 0x292138, shininess: 19 }),
    8 * 4,
  );
  const roofs = new T.InstancedMesh(
    new T.LatheGeometry(
      [
        new T.Vector2(1, -0.5),
        new T.Vector2(0.934, -0.264),
        new T.Vector2(0.54, 0.056),
        new T.Vector2(0.316, 0.393),
        new T.Vector2(0, 0.523),
      ],
      14,
    ),
    new T.MeshPhongMaterial({ specular: 0x271a23 }),
    8,
  );
  const doors = new T.InstancedMesh(
    new T.CylinderGeometry(0.55, 0.55, 0.2, 12),
    new T.MeshLambertMaterial({ color: HC.door }),
    8,
  );
  const d = new T.Object3D();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    d.position.set(
      Math.cos(a) * CC.deckRadius,
      -1.5,
      Math.sin(a) * CC.deckRadius,
    );
    d.scale.set(5 + (i % 3), 3 + (i % 2), 5);
    d.rotation.set(0, a, 0);
    d.updateMatrix();
    puffs.setMatrixAt(i, d.matrix);
  }
  {
    const col = new T.Color();
    let k = 0;
    for (const [i, { a, h, cx, cz }] of nests.entries()) {
      const c = HC.colors[i % HC.colors.length];
      // Four soft puffs: a wide base, two shoulders and a crown.
      const puffsAt: [number, number, number, number][] = [
        [0, h * 0.45, 0, h * 0.75],
        [0.9, h * 0.75, 0.5, h * 0.5],
        [-0.8, h * 0.8, -0.4, h * 0.5],
        [0, h * 1.15, 0, h * 0.45],
      ];
      for (const [px, py, pz, sz] of puffsAt) {
        d.position.set(cx + px, py, cz + pz);
        d.scale.set(sz * 1.25, sz, sz * 1.25);
        d.rotation.set(0, a, 0);
        d.updateMatrix();
        houses.setMatrixAt(k, d.matrix);
        houses.setColorAt(k++, col.setHex(c));
      }
      // Candy swirl on top.
      d.position.set(cx, h * 1.55 + 0.9, cz);
      d.scale.set(0.9, 1.8, 0.9);
      d.rotation.set(0, a, 0);
      d.updateMatrix();
      roofs.setMatrixAt(i, d.matrix);
      roofs.setColorAt(i, col.setHex(HC.tops[i % HC.tops.length]));
      // Round door facing the deck centre.
      d.position.set(cx - Math.cos(a) * h * 0.98, 0.75, cz - Math.sin(a) * h * 0.98);
      d.scale.set(1, 1, 1);
      d.rotation.set(Math.PI / 2, 0, 0);
      d.lookAt(0, 0.75, 0);
      d.rotateX(Math.PI / 2);
      d.updateMatrix();
      doors.setMatrixAt(i, d.matrix);
    }
  }
  houses.castShadow = roofs.castShadow = true;
  const spire = new T.Mesh(
    new T.CylinderGeometry(1.2, 2.2, 22, 14),
    new T.MeshLambertMaterial({ color: CC.spireColor, flatShading: true }),
  );
  spire.position.y = 11;
  spire.castShadow = true;
  for (const piece of [houses, roofs, doors, spire]) clearView(piece.material);
  const gateMat = new T.MeshLambertMaterial({
      color: CC.gateColor,
      emissive: CC.gateColor,
      emissiveIntensity: 0.4,
    }),
    gateLockedMat = new T.MeshLambertMaterial({ color: CC.gateLockedColor });
  // A gate can cross the centre of the walking camera when looking
  // back from the rim. Keep the rider in sight from either side.
  clearView(gateMat);
  clearView(gateLockedMat);
  const gateGeo = new T.TorusGeometry(2.2, 0.3, 6, 20);
  // One gate per track; a locked one is dim.
  const gates = CC.gates.map(([x, z]) => {
    const g = new T.Mesh(gateGeo, gateLockedMat);
    g.position.set(x, 2.4, z);
    g.rotation.y = Math.PI / 2;
    city.add(g);
    return g;
  });
  const homeMat = new T.MeshLambertMaterial({
    color: CONFIG.meet.markColor,
    emissive: CONFIG.meet.markColor,
    emissiveIntensity: 0.6,
  });
  const homeDisc = new T.Mesh(new T.CylinderGeometry(2, 2, 0.1, 20), homeMat.clone());
  homeDisc.position.set(CC.home[0], 0.05, CC.home[1]);
  // One colourful draw for the village. Keep its material independent,
  // since leaving the deck fades the city while the racers stay visible.
  const VC = CONFIG.villagers;
  const npcPos: T.Vector3[] = [];
  let villageFigures: T.Mesh | undefined;
  if (VC.on) {
    const p = new Paint();
    for (const v of VC.list) {
      p.base.makeRotationY(Math.atan2(-v.at[0], -v.at[1])).scale(new T.Vector3(v.size,v.size,v.size))
        .setPosition(v.at[0], 0, v.at[1]);
      npcPos.push(local(v.at[0], v.at[1], CC.deckAlt, new T.Vector3()));
      plumage(p,v.body,v.wing,v.id);
      if(v.id==="shop") wingStall(p,VC.stallColor,VC.awningColor);
    }
    const npcMesh = p.bake("satin");
    npcMesh.material = satin();
    npcMesh.name = "villagers";
    city.add(npcMesh);
    villageFigures = npcMesh;
  }
  city.add(puffs, houses, roofs, doors, spire, homeDisc);
  const skyline = cloudProfile(puffs, houses, roofs);
  skyline.position.copy(city.position);
  skyline.quaternion.copy(city.quaternion);
  skyline.updateMatrix();
  skyline.matrixAutoUpdate = false;
  scene.add(city, skyline);
  city.updateMatrixWorld(true);
  city.traverse((o) => (o.matrixAutoUpdate = false));
  // City fade while racing: every city material is transparent from load so fading never recompiles a shader.
  const cityMats: T.Material[] = [];
  city.traverse((o) => {
    const m = (o as T.Mesh).material as T.Material | undefined;
    if (m && !cityMats.includes(m)) cityMats.push(m);
  });
  if (!cityMats.includes(gateMat)) cityMats.push(gateMat);
  if (!cityMats.includes(gateLockedMat)) cityMats.push(gateLockedMat);
  for (const m of cityMats) m.transparent = true;
  let cityAlpha = 1;
  function setCityAlpha(a: number) {
    cityAlpha = a;
    for (let i = 0; i < cityMats.length; i++) cityMats[i].opacity = a;
  }

  const gatePos = CC.gates.map(([x, z]) => local(x, z, CC.deckAlt, new T.Vector3())),
    homePos = new T.Vector3();
  local(CC.home[0], CC.home[1], CC.deckAlt, homePos);

  // Meeting spot on the headland.
  const meetDir = new T.Vector3(...CONFIG.meet.dir).normalize();
  const meetPos = meetDir.clone().multiplyScalar(R + height(meetDir));
  const meetMark = new T.Mesh(
    new T.CylinderGeometry(CONFIG.meet.radius, CONFIG.meet.radius, 0.12, 20),
    homeMat,
  );
  meetMark.position.copy(meetPos);
  meetMark.quaternion.setFromUnitVectors(Y, meetDir);
  meetMark.updateMatrix();
  meetMark.matrixAutoUpdate = false;
  scene.add(meetMark);

  // Carrier Wingdian (one, reused for both flights).
  const carrier = wingdian(CONFIG.wingdian.body, CONFIG.wingdian.wing);
  const harness = new Paint();
  for (const s of [-1,1]) {
    harness.rod(0x5d3440,[s*.197,.24,0],[s*.84,-.88,.04],.044)
      .rod(0xffc24c,[s*.58,-.88,.04],[s*.875,-.88,.04],.068)
      .add("bead",0xd77d23,s*.88,-.88,.04,.084);
  }
  const straps = harness.bake("enamel");
  straps.visible=false;
  carrier.group.add(straps);
  carrier.group.traverse((o) => ((o as T.Mesh).castShadow = true));
  scene.add(carrier.group);

  const rig=buildGlider(G.gliderColor);
  const glider=rig.canopy,gliderMat=glider.material;
  actor.add(glider);

  // ---------- tracks: each one built once at load; only the active one is in the scene ----------
  const startPos = local(CC.gates[0][0] + 2, CC.gates[0][1], CC.deckAlt + 2, new T.Vector3());
  const cityCentre = new T.Vector3().copy(C).multiplyScalar(deckR);
  const matNext = new T.MeshLambertMaterial({
      color: RC.ringNext,
      emissive: RC.ringNext,
      emissiveIntensity: 0.5,
    }),
    matLater = new T.MeshLambertMaterial({ color: RC.ringLater }),
    matDone = new T.MeshLambertMaterial({ color: RC.ringDone });
  const upMat = new T.MeshBasicMaterial({
    color: RC.updraftColor,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const upGeo = new T.CylinderGeometry(RC.updraftRadius, RC.updraftRadius, 95, 14, 1, true);
  const SF = CONFIG.speedFx,
    BK = SF.banks;
  const puffGeo = new T.DodecahedronGeometry(1, 0),
    puffMat = new T.MeshLambertMaterial({ color: CC.deckColor, flatShading: true });
  // Balloons in the explorer's style: faceted blobs, flat shaded; per-instance colour.
  const balloonGeo = new T.DodecahedronGeometry(1, 1),
    balloonMat = new T.MeshLambertMaterial({ flatShading: true }),
    balloonNext = new T.Color(RC.balloons.next),
    balloonLater = new T.Color(RC.balloons.later),
    zeroM = new T.Matrix4().makeScale(0, 0, 0);
  // Distance from point p to the segment a-b.
  function segDist(p: T.Vector3, a: T.Vector3, b: T.Vector3) {
    v1.copy(b).sub(a);
    const t = T.MathUtils.clamp(v2.copy(p).sub(a).dot(v1) / Math.max(1e-6, v1.lengthSq()), 0, 1);
    return v2.copy(a).addScaledVector(v1, t).distanceTo(p);
  }
  // Deck-local (x, z) of a world point, for the minimap.
  function toLocal(p: T.Vector3, out: { x: number; z: number }) {
    v3.copy(p).sub(cityCentre);
    out.x = v3.dot(E1);
    out.z = v3.dot(E2);
  }
  const mapDpr = Math.min(2, window.devicePixelRatio || 1),
    mapPx = Math.round(RC.mapSize * mapDpr);

  function buildTrack(def: (typeof RC.tracks)[number], ti: number) {
    const n = def.course.length;
    const group = new T.Group();
    const ringPos: T.Vector3[] = def.course.map(([x, z, alt]) => local(x, z, alt, new T.Vector3()));
    const pathPts = [startPos, ...ringPos];
    const ringGeo = new T.TorusGeometry(def.ringRadius, 0.35, 6, 24);
    // Each ring's facing: you pass it by crossing its plane inside the ring, from either side.
    const ringNormal: T.Vector3[] = [];
    const rings: T.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const ring = new T.Mesh(ringGeo, matLater);
      const prev = pathPts[i],
        next = i + 2 < pathPts.length ? pathPts[i + 2] : pathPts[i + 1];
      ring.position.copy(ringPos[i]);
      ringNormal.push(next.clone().sub(prev).normalize());
      m1.lookAt(prev, next, ringPos[i].clone().normalize());
      ring.quaternion.setFromRotationMatrix(m1);
      ring.updateMatrix();
      ring.matrixAutoUpdate = false;
      rings.push(ring);
      group.add(ring);
    }
    // Updraft columns.
    const updrafts: T.Vector3[] = [];
    for (const i of def.updraftsAfter) {
      const dir = ringPos[i].clone().add(ringPos[(i + 1) % n]).normalize();
      updrafts.push(dir);
      const col = new T.Mesh(upGeo, upMat);
      col.position.copy(dir).multiplyScalar(R + G.floorAlt + 47);
      col.quaternion.setFromUnitVectors(Y, dir);
      col.updateMatrix();
      col.matrixAutoUpdate = false;
      group.add(col);
    }
    // Shortcut gaps: a tight window in a cloud-stone column on the straight line past the skipped ring.
    const gapAt = new Int8Array(n).fill(-1);
    const gaps = def.gaps.map((gd, gi) => {
      const a = pathPts[gd.skip],
        b = pathPts[gd.skip + 2];
      const pos = gd.pos
        ? local(gd.pos[0], gd.pos[1], gd.pos[2], new T.Vector3())
        : a.clone().add(b).multiplyScalar(0.5);
      gapAt[gd.skip] = gi;
      const alt = pos.length() - R;
      v3.copy(pos).sub(cityCentre);
      // A gap under the deck edge hangs from the city like a spire.
      const top = Math.hypot(v3.dot(E1), v3.dot(E2)) < CC.deckRadius + 4 && alt < CC.deckAlt ? CC.deckAlt - 1 - alt : 0;
      return { skip: gd.skip, pos, normal: b.clone().sub(a).normalize(), a, b, top };
    });
    if (gaps.length) {
      const windows = new Paint();
      for (const gp of gaps) {
        v3.copy(gp.pos).normalize();
        windows.base.lookAt(gp.pos, v1.copy(gp.pos).add(gp.normal), v3).setPosition(gp.pos);
        raceWindow(windows, def.gapRadius, gp.top, RC.gapColor, ti);
      }
      group.add(windows.bake());
    }
    // Rivals follow one spline through the start and every ring.
    const curve = new T.CatmullRomCurve3(pathPts, false, "centripetal");
    const curveLength = curve.getLength();
    // Arc length along the course at the start and at each ring, for the player's progress.
    const pathArc: number[] = [];
    {
      const N = 2000,
        lens = curve.getLengths(N),
        q = new T.Vector3();
      for (const pt of pathPts) {
        let bi = 0,
          bd = Infinity;
        for (let k = 0; k <= N; k++) {
          const dd = curve.getPoint(k / N, q).distanceToSquared(pt);
          if (dd < bd) {
            bd = dd;
            bi = k;
          }
        }
        pathArc.push(lens[bi]);
      }
    }
    // Cloud puffs beside the course so speed reads against something close, kept off the shortcut lines.
    // Scattered puffs (off by owner choice) or cloud banks under the racing line.
    // Bank legs: the longest legs that do not climb more than maxClimb, never two side by side, no gap legs.
    const bankAt: number[] = [];
    if (BK.on) {
      const order: number[] = [];
      for (let k = 0; k + 1 < pathPts.length; k++)
        if (pathPts[k + 1].length() - pathPts[k].length() <= BK.maxClimb && gaps.every((g) => g.skip !== k && g.skip !== k - 1))
          order.push(k);
      order.sort((a, b) => pathArc[b + 1] - pathArc[b] - (pathArc[a + 1] - pathArc[a]));
      const used: number[] = [];
      for (const k of order) {
        if (used.length >= def.banks) break;
        if (used.some((u) => Math.abs(u - k) < 2)) continue;
        used.push(k);
      }
      used.sort((a, b) => a - b);
      for (const k of used) bankAt.push((pathArc[k] + BK.legAt * (pathArc[k + 1] - pathArc[k])) / curveLength);
    }
    const nb0 = bankAt.length,
      nPuffs = SF.puffsOn ? SF.puffs : nb0 * BK.puffs;
    const coursePuffs = new T.InstancedMesh(puffGeo, puffMat, Math.max(1, nPuffs));
    const puffC = new Float32Array(Math.max(1, nPuffs) * 3),
      puffR = new Float32Array(Math.max(1, nPuffs)),
      bankC = new Float32Array(Math.max(1, nb0) * 3),
      bankR = new Float32Array(Math.max(1, nb0));
    if (!SF.puffsOn)
      for (let b = 0; b < nb0; b++) {
        for (let k = 0; k < BK.puffs; k++) {
          const i = b * BK.puffs + k,
            u = T.MathUtils.clamp(bankAt[b] + ((k - (BK.puffs - 1) / 2) * BK.spacing) / curveLength, 0, 1),
            sz = BK.size[0] + ((k * 7 + b * 3) % 5) * 0.25 * (BK.size[1] - BK.size[0]);
          curve.getPointAt(u, v1);
          curve.getPointAt(Math.min(1, u + 0.005), v2);
          v3.copy(v1).normalize();
          v2.sub(v1).normalize().cross(v3).normalize();
          const p = v4
            .copy(v1)
            .addScaledVector(v3, -(sz * 1.1 + BK.topGap))
            .addScaledVector(v2, (b % 2 ? -1 : 1) * BK.side);
          if (p.length() - R < G.floorAlt + 4) p.setLength(R + G.floorAlt + 4);
          const d = new T.Object3D();
          d.position.copy(p);
          // Taller than the scattered puffs so the skim sphere (radius sz * 1.1) matches the visible top.
          d.scale.set(sz * 1.6, sz * 1.1, sz * 1.4);
          d.quaternion.setFromUnitVectors(Y, v3);
          d.updateMatrix();
          coursePuffs.setMatrixAt(i, d.matrix);
          puffC[i * 3] = p.x;
          puffC[i * 3 + 1] = p.y;
          puffC[i * 3 + 2] = p.z;
          puffR[i] = sz * 1.1;
          bankC[b * 3] += p.x / BK.puffs;
          bankC[b * 3 + 1] += p.y / BK.puffs;
          bankC[b * 3 + 2] += p.z / BK.puffs;
          bankR[b] = Math.max(bankR[b], sz * 1.1);
        }
      }
    {
      let seed = 4242 + ti * 131;
      const rnd = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const d = new T.Object3D();
      for (let i = 0; i < (SF.puffsOn ? nPuffs : 0); i++) {
        const sz = SF.puffSize[0] + rnd() * (SF.puffSize[1] - SF.puffSize[0]);
        for (let tries = 0; tries < 8; tries++) {
          const u = (i + rnd() * 0.8) / SF.puffs;
          curve.getPointAt(u, v1);
          curve.getPointAt(Math.min(1, u + 0.01), v2);
          v2.sub(v1).normalize();
          v3.copy(v1).normalize();
          v4.crossVectors(v2, v3).normalize();
          const ang = rnd() * Math.PI * 2,
            dist = SF.puffNear + rnd() * (SF.puffFar - SF.puffNear);
          d.position
            .copy(v1)
            .addScaledVector(v4, Math.cos(ang) * dist)
            .addScaledVector(v3, Math.sin(ang) * dist * 0.6);
          if (d.position.length() - R < G.floorAlt + 4) d.position.setLength(R + G.floorAlt + 4 + rnd() * 6);
          let clear = true;
          for (const gp of gaps) if (segDist(d.position, gp.a, gp.b) < sz * 1.6 + 8) clear = false;
          if (clear) break;
        }
        d.scale.set(sz * 1.6, sz * 0.7, sz * 1.3);
        d.quaternion.setFromUnitVectors(Y, v3.copy(d.position).normalize());
        d.updateMatrix();
        coursePuffs.setMatrixAt(i, d.matrix);
        puffC[i * 3] = d.position.x;
        puffC[i * 3 + 1] = d.position.y;
        puffC[i * 3 + 2] = d.position.z;
        puffR[i] = sz * 1.6;
      }
    }
    coursePuffs.computeBoundingSphere();
    if (nPuffs > 0) group.add(coursePuffs);
    // Balloon line (owner 2026-12-19): small balloons along the racing line so you can see where to climb and dive.
    const BL = RC.balloons,
      nb = Math.floor(curveLength / BL.spacing);
    const balloons = new T.InstancedMesh(balloonGeo, balloonMat, nb);
    const bShow = new Float32Array(nb * 16),
      bPos = new Float32Array(nb * 3),
      bLeg = new Int16Array(nb),
      bLegStart = new Int32Array(n + 2).fill(nb);
    {
      const d = new T.Object3D();
      let leg = 0;
      for (let k = 0; k < nb; k++) {
        const sArc = (k + 0.5) * BL.spacing;
        while (leg < n - 1 && sArc > pathArc[leg + 1]) leg++;
        bLeg[k] = leg;
        if (bLegStart[leg] === nb) bLegStart[leg] = k;
        curve.getPointAt(sArc / curveLength, d.position);
        d.quaternion.setFromUnitVectors(Y, v3.copy(d.position).normalize());
        d.scale.set(BL.size, BL.size * 1.2, BL.size);
        d.updateMatrix();
        d.matrix.toArray(bShow, k * 16);
        d.position.toArray(bPos, k * 3);
        balloons.setMatrixAt(k, d.matrix);
        balloons.setColorAt(k, balloonNext);
      }
    }
    // A leg with no balloons starts where the next one does.
    for (let L = n; L >= 0; L--) if (bLegStart[L] > bLegStart[L + 1]) bLegStart[L] = bLegStart[L + 1];
    balloons.computeBoundingSphere();
    group.add(balloons);
    group.updateMatrixWorld(true);
    group.traverse((o) => (o.matrixAutoUpdate = false));
    // Minimap base: the course drawn once; the race only adds dots on top.
    const map = document.createElement("canvas");
    map.width = map.height = mapPx;
    const lp = { x: 0, z: 0 };
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const p of pathPts) {
      toLocal(p, lp);
      x0 = Math.min(x0, lp.x);
      x1 = Math.max(x1, lp.x);
      z0 = Math.min(z0, lp.z);
      z1 = Math.max(z1, lp.z);
    }
    const pad = 10 * mapDpr,
      scale = (mapPx - 2 * pad) / Math.max(x1 - x0, z1 - z0),
      mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2;
    // Map: up on screen is +x (the way you leave the gate).
    const proj = { scale, mx, mz, half: mapPx / 2 };
    {
      const c = map.getContext("2d")!;
      const sx = (p: T.Vector3) => (toLocal(p, lp), proj.half + (lp.z - mz) * scale);
      const sy = (p: T.Vector3) => (toLocal(p, lp), proj.half - (lp.x - mx) * scale);
      c.fillStyle = "rgba(10,20,40,0.45)";
      c.beginPath();
      c.arc(mapPx / 2, mapPx / 2, mapPx / 2 - 1, 0, Math.PI * 2);
      c.fill();
      // City deck.
      c.fillStyle = "rgba(244,247,255,0.35)";
      c.beginPath();
      c.arc(sx(cityCentre), sy(cityCentre), CC.deckRadius * scale, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = RC.mapLine;
      c.lineWidth = 2 * mapDpr;
      c.beginPath();
      for (let k = 0; k <= 200; k++) {
        curve.getPointAt(k / 200, v4);
        const X = sx(v4),
          Yy = sy(v4);
        if (k === 0) c.moveTo(X, Yy);
        else c.lineTo(X, Yy);
      }
      c.stroke();
      c.strokeStyle = RC.mapGap;
      c.setLineDash([4 * mapDpr, 3 * mapDpr]);
      for (const gp of gaps) {
        c.beginPath();
        c.moveTo(sx(gp.a), sy(gp.a));
        c.lineTo(sx(gp.b), sy(gp.b));
        c.stroke();
      }
      c.setLineDash([]);
      c.fillStyle = "rgba(255,255,255,0.8)";
      for (const p of ringPos) {
        c.beginPath();
        c.arc(sx(p), sy(p), 2.2 * mapDpr, 0, Math.PI * 2);
        c.fill();
      }
    }
    return {
      def,
      pathPts,
      n,
      group,
      ringPos,
      ringNormal,
      rings,
      updrafts,
      gaps,
      gapAt,
      curve,
      curveLength,
      pathArc,
      puffC,
      puffR,
      nPuffs,
      bankC,
      bankR,
      nBanks: nb0,
      bankAt,
      map,
      proj,
      balloons,
      bShow,
      bPos,
      bLeg,
      bLegStart,
      popped: new Uint8Array(nb),
    };
  }
  const tracks = RC.tracks.map(buildTrack);
  type Track = (typeof tracks)[number];
  let tr: Track = tracks[0],
    ti = 0,
    nRings = tr.n,
    ringPos = tr.ringPos,
    ringNormal = tr.ringNormal,
    rings = tr.rings,
    updrafts = tr.updrafts,
    curve = tr.curve,
    curveLength = tr.curveLength,
    pathArc = tr.pathArc,
    puffC = tr.puffC,
    puffR = tr.puffR,
    nPuffs = tr.nPuffs;
  // Put one track in the scene (the others stay built and detached).
  function useTrack(i: number) {
    scene.remove(tr.group);
    ti = i;
    tr = tracks[i];
    nRings = tr.n;
    ringPos = tr.ringPos;
    ringNormal = tr.ringNormal;
    rings = tr.rings;
    updrafts = tr.updrafts;
    curve = tr.curve;
    curveLength = tr.curveLength;
    pathArc = tr.pathArc;
    puffC = tr.puffC;
    puffR = tr.puffR;
    nPuffs = tr.nPuffs;
    scene.add(tr.group);
    mapDirty = true;
  }
  scene.add(tr.group);
  let mapDirty = true;
  // Show the balloons of the leg you are on (bright) and the next legs (pale); hide the rest. Only on ring change.
  function showBalloons(from: number) {
    const b = tr.balloons;
    for (let k = 0; k < tr.bLeg.length; k++) {
      const leg = tr.bLeg[k];
      if (leg >= from && leg < from + RC.balloons.legsAhead && !tr.popped[k]) {
        m1.fromArray(tr.bShow, k * 16);
        b.setMatrixAt(k, m1);
        b.setColorAt(k, leg === from ? balloonNext : balloonLater);
      } else b.setMatrixAt(k, zeroM);
    }
    b.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
    balloonLeg = from;
  }
  let balloonLeg = -1;

  // Guide arrow pointing to the next ring.
  const arrow = new T.Mesh(
    new T.ConeGeometry(0.35, 1.2, 6),
    new T.MeshBasicMaterial({ color: RC.ringNext }),
  );
  arrow.visible = false;
  scene.add(arrow);

  const rivals = CONFIG.rivals.speeds.map((speed, i) => {
    const w = wingdian(
      CONFIG.wingdian.rivalBodies[i],
      CONFIG.wingdian.rivalWings[i], true,
    );
    scene.add(w.group);
    return {
      ...w,
      base: speed,
      speed,
      s: 0,
      f: 1,
      finishT: 0,
      done: false,
      windT: 0,
      attackT: 0,
      coolT: 0,
      glow: false,
    };
  });
  let rngSeed = 777;
  const rng = () => {
    rngSeed = (Math.imul(rngSeed, 1664525) + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };
  // Cloud floor just under the fall line.
  const floorPuffs = new T.InstancedMesh(
    new T.SphereGeometry(1, 13, 9),
    new T.MeshLambertMaterial({ color: CC.deckColor }),
    RC.floorPuffs,
  );
  {
    let seed = 9191;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < RC.floorPuffs; i++) {
      const a = rnd() * Math.PI * 2,
        r = Math.sqrt(rnd()) * RC.floorSpread;
      local(Math.cos(a) * r, Math.sin(a) * r, G.floorAlt - 3 - rnd() * 2, d.position);
      v3.copy(d.position).normalize();
      d.quaternion.setFromUnitVectors(Y, v3);
      const sz = 7 + rnd() * 7;
      d.scale.set(sz * 1.5, 3 + rnd() * 2, sz * 1.3);
      d.updateMatrix();
      floorPuffs.setMatrixAt(i, d.matrix);
    }
  }
  floorPuffs.computeBoundingSphere();
  scene.add(floorPuffs);

  // HUD, built once; text only written when it changes.
  const hud = document.createElement("div");
  hud.id = "sky";
  hud.innerHTML =
    '<div id="skycourse">'+icon("wings")+'<span></span></div>'+
    '<div id="skyhint"></div><div id="skyline"></div><div id="skybig"></div>';
  document.body.append(hud);
  const hint = new Text(hud.querySelector("#skyhint")!),
    course = new Text(hud.querySelector("#skycourse span")!),
    line = new Text(hud.querySelector("#skyline")!),
    big = new Text(hud.querySelector("#skybig")!);
  // Minimap: course from the active track's base canvas, dots redrawn at mapRate.
  const mapEl = document.createElement("canvas");
  mapEl.id = "skymap";
  mapEl.width = mapEl.height = mapPx;
  document.body.append(mapEl);
  const mapCtx = mapEl.getContext("2d")!;
  const mapLp = { x: 0, z: 0 };
  const rivalCss = CONFIG.wingdian.rivalWings.map((c) => "#" + c.toString(16).padStart(6, "0"));
  let mapT = 0,
    mapShown = false,
    mapDraws = 0,
    frames = 0,
    frameClock = 0;
  const touch = matchMedia("(pointer: coarse)").matches;
  let usingPad = false;
  const padSchool = CONFIG.TEXT.schoolStepsTouch.map(line => line.replace("Hold Pedal", "Hold A to pedal"));
  const button = new Text(document.querySelector("button")!);

  addEventListener("keydown", unlockAudio);
  addEventListener("pointerdown", unlockAudio);

  // ---------- state ----------
  let mode: Mode = "ground",
    carryT = 0,
    timer = 0,
    raceTime = 0,
    finishTime = 0,
    place = 0,
    ring = 0,
    speed = G.baseSpeed,
    vy = 0,
    pitch = 0,
    lift = 0,
    boostT = 0,
    drafting = false,
    stalled = false,
    nearRival = false,
    lastSide = 0,
    boosts = 0,
    chain = 0,
    chainMax = 0,
    skim = 0,
    skimBoosts = 0,
    sling = 0,
    slings = 0,
    wasDrafting = false,
    shortcuts = 0,
    clips = 0,
    lastGapSide = 0,
    blocks = 0,
    attacks = 0,
    misses = 0,
    ringClosest = Infinity,
    nearTime = 0,
    draftTime = 0,
    minAlt = 1e9,
    maxAlt = -1e9,
    charges = G.beatCharges,
    refill = 0,
    rpm = 0,
    // Flight School: this run is the practice, its step, how long A/D has been held, and whether it is done or skipped.
    schoolRun = false,
    schoolStep = 0,
    steerT = 0,
    schoolDone = false,
    // Plumes: total kept between visits, and earned this race.
    plumes = 0,
    racePlumes = 0,
    // Inside a cloud bank now, and how many times you went in this race.
    inCloud = false,
    cloudDips = 0,
    bank = 0,
    warn = false,
    warnBeep = 0,
    msgT = 0,
    respawns = 0,
    armed = true,
    nearGate = -1,
    lockedHits = 0,
    pops = 0,
    shownGate = -2,
    lastTenths = -1,
    lastSec = -1,
    // Commentator: intro time left before the countdown, current leader (-1 = you, -2 = not set), pending leader and
    // how long it has held, whether "last rings" and the winner were called.
    introT = 0,
    leader = -2,
    pendLead = -2,
    pendT = 0,
    lastCalled = false,
    winCalled = false,
    best = 0,
    open = 1,
    unlockedNow = -1;
  // Best time per track and how many tracks are open, kept between visits.
  const bests = new Float64Array(tracks.length);
  try {
    const sv = JSON.parse(localStorage.getItem("wingdianTracks") || "{}");
    open = Math.max(1, Math.min(tracks.length, Number(sv.open) || 1));
    if (Array.isArray(sv.best)) for (let i = 0; i < tracks.length; i++) bests[i] = Number(sv.best[i]) || 0;
    if (!bests[0]) bests[0] = Number(localStorage.getItem("wingdianBest")) || 0;
  } catch {
    open = 1;
  }
  try {
    schoolDone = localStorage.getItem("wingdianSchool") === "1";
    plumes = Number(localStorage.getItem("wingdianPlumes")) || 0;
  } catch {
    /* storage blocked */
  }
  function saveSmall() {
    try {
      localStorage.setItem("wingdianSchool", schoolDone ? "1" : "0");
      localStorage.setItem("wingdianPlumes", String(plumes));
    } catch {
      /* storage blocked: kept for this visit only */
    }
  }
  // Test only: ?track=N opens every track and sends the bot to that gate.
  const params = new URLSearchParams(location.search);
  const forceTrack = params.has("track")
    ? Math.floor(T.MathUtils.clamp(Number(params.get("track")) || 0, 0, tracks.length - 1))
    : -1;
  if (forceTrack >= 0) open = tracks.length;
  // Test hook: bot runs skip Flight School unless ?school asks for it.
  if (params.has("bot") && !params.has("school")) schoolDone = true;
  const skipEl = document.querySelector<HTMLElement>("#skip");
  if (skipEl) skipEl.textContent = touch ? CONFIG.TEXT.skipTouch : CONFIG.TEXT.skipKeys;
  // ?skipschool: the bot skips the practice once it has seen the second step.
  const botSkipSchool = params.has("skipschool");
  function saveTracks() {
    try {
      localStorage.setItem("wingdianTracks", JSON.stringify({ open, best: Array.from(bests) }));
    } catch {
      /* storage blocked: progress lives for this visit only */
    }
  }
  // Gate looks and labels follow which tracks are open.
  const gateLabel: string[] = [];
  function refreshGates() {
    for (let i = 0; i < gates.length; i++) {
      gates[i].material = i < open ? gateMat : gateLockedMat;
      gateLabel[i] =
        CONFIG.TEXT.trackNames[i] +
        " " +
        (i < open
          ? CONFIG.TEXT.trackGate + (bests[i] ? " · " + CONFIG.TEXT.best + " " + bests[i].toFixed(1) + " s" : "")
          : "· " + CONFIG.TEXT.locked);
    }
  }
  refreshGates();

  // ---------- villagers and Wren's stall (batch 7) ----------
  const SH = CONFIG.shop.items,
    TX = CONFIG.TEXT;
  const owned = new Uint8Array(SH.length);
  owned[0] = 1;
  let wear = 0,
    nearNpc = -1,
    talking = -1,
    shopOpen = false,
    shownTalk = -2,
    talks = 0,
    buys = 0,
    poorTries = 0,
    pendingBuy = -1,
    pendingClose = false,
    shopNote = "";
  const talked = new Uint8Array(VC.list.length);
  const shopIdx = VC.list.findIndex((v) => v.id === "shop");
  try {
    const sv = JSON.parse(localStorage.getItem("wingdianShop") || "{}");
    if (Array.isArray(sv.own)) for (let i = 1; i < SH.length; i++) owned[i] = sv.own[i] ? 1 : 0;
    const w = Number(sv.wear) || 0;
    if (w > 0 && w < SH.length && owned[w]) wear = w;
  } catch {
    /* storage blocked */
  }
  gliderMat.color.setHex(SH[wear].color);
  rig.wear(wear);
  function saveShop() {
    try {
      localStorage.setItem("wingdianShop", JSON.stringify({ own: Array.from(owned), wear }));
    } catch {
      /* storage blocked: kept for this visit only */
    }
  }
  // Lines come from CONFIG; on touch "Space" reads as the pedal button.
  const lineFor = (i: number) => {
    const v = VC.list[i],
      t = TX.villagerLines[v.id] || "";
    return v.name + ": " + (usingPad ? t.replaceAll("Space", "A") : touch ? t.split("Space").join(TX.pedalButton) : t);
  };
  const talkEl = document.createElement("div");
  talkEl.id = "skytalk";
  hud.append(talkEl);
  const talkText = new Text(talkEl);
  const talkBtn = document.querySelector<HTMLElement>("#talk");
  if (talkBtn) talkBtn.textContent = TX.talkButton;
  // Shop panel, built once; its text is rewritten only when it opens or something is bought.
  const shopEl = document.createElement("div");
  shopEl.id = "shop";
  shopEl.innerHTML = "<b></b><p></p><div></div><small></small>";
  const shopHead = shopEl.querySelector("b")!,
    shopPl = shopEl.querySelector("p")!,
    shopList = shopEl.querySelector("div")!,
    shopHelp = shopEl.querySelector("small")!;
  shopHead.textContent = TX.shopTitle;
  shopHelp.textContent = TX.shopHelp;
  const shopBtns: HTMLButtonElement[] = [];
  for (let i = 0; i < SH.length; i++) {
    const b = document.createElement("button");
    b.dataset.i = String(i);
    b.style.setProperty("--c", "#" + SH[i].color.toString(16).padStart(6, "0"));
    shopList.append(b);
    shopBtns.push(b);
  }
  const closeBtn = document.createElement("button");
  closeBtn.className = "close";
  closeBtn.textContent = TX.shopClose;
  shopEl.append(closeBtn);
  document.body.append(shopEl);
  shopEl.addEventListener("click", (e) => {
    const b = (e.target as Element).closest("button") as HTMLButtonElement | null;
    if (!b) return;
    if (b === closeBtn) pendingClose = true;
    else pendingBuy = Number(b.dataset.i);
  });
  const padPicks = ["↑", "↓", "←", "→"];
  function showGamepad(value: boolean) {
    usingPad = value;
    hudDirty = true;
    if (skipEl) skipEl.textContent = usingPad ? "Skip practice (B)" : touch ? TX.skipTouch : TX.skipKeys;
    shopHelp.textContent = usingPad ? "D-pad to buy or wear · B to close" : TX.shopHelp;
    if (shopOpen) drawShop();
    if (talking >= 0) talkText.set(lineFor(talking));
  }
  function drawShop() {
    shopPl.textContent = plumes + " " + TX.plumes + (shopNote ? " · " + shopNote : "");
    for (let i = 0; i < SH.length; i++) {
      const item = SH[i], button = shopBtns[i];
      const key = usingPad ? padPicks[i] : i + 1;
      const price = i === wear ? TX.shopWorn : owned[i] ? TX.shopOwned : item.cost + " " + TX.shopCost;
      button.setAttribute("aria-pressed", String(i === wear));
      button.innerHTML =
        `<kbd>${key}</kbd>${cut(item.charm)}<span>${item.name}<small>${gems[item.charm].name} charm</small></span><strong>${price}</strong>`;
    }
  }
  function setShop(on: boolean) {
    if (on === shopOpen) return;
    shopOpen = on;
    document.body.classList.toggle("sky-shop",on);
    shopNote = "";
    if (on) drawShop();
    shopEl.classList.toggle("on", on);
  }
  function setTalk(i: number) {
    if (i < 0 && talking >= 0) silence();
    talking = i;
    document.body.classList.toggle("sky-talk",i>=0);
    if(talkBtn)talkBtn.textContent=i>=0?"Close":TX.talkButton;
    talkText.set(i >= 0 ? lineFor(i) : "");
    talkEl.classList.toggle("on", i >= 0);
    if (i >= 0) {
      voiced(TX.villagerLines[VC.list[i].id] || "");
      talks++;
      talked[i] = 1;
    }
    setShop(i >= 0 && i === shopIdx);
  }
  function buy(i: number) {
    if (i < 0 || i >= SH.length) return;
    if (!owned[i]) {
      if (plumes < SH[i].cost) {
        poorTries++;
        play("warn");
        shopNote = TX.shopPoor;
        drawShop();
        return;
      }
      plumes -= SH[i].cost;
      owned[i] = 1;
      buys++;
      saveSmall();
      shopNote = TX.shopBought + SH[i].name;
    } else shopNote = "";
    wear = i;
    gliderMat.color.setHex(SH[i].color);
    rig.wear(i);
    playGem(SH[i].charm);
    saveShop();
    drawShop();
  }
  // Per step on the deck: nearest villager, talk, shop picks. No allocation.
  function villagers(input: Input) {
    let ni = -1,
      nd = VC.talkRadius;
    for (let i = 0; i < npcPos.length; i++) {
      const dd = playerPos.distanceTo(npcPos[i]);
      if (dd < nd) {
        nd = dd;
        ni = i;
      }
    }
    if (ni !== nearNpc) {
      nearNpc = ni;
      if (talkBtn) talkBtn.classList.toggle("on", ni >= 0);
      if (talking >= 0 && ni !== talking) setTalk(-1);
    }
    if (shopOpen) {
      // A quick choice and release can arrive in the same fixed step.
      // Apply the selection before dismissing the stall.
      if (input.buy >= 0) buy(input.buy);
      else if (pendingBuy >= 0) buy(pendingBuy);
      if (input.skip || pendingClose || input.talk) setTalk(-1);
    } else if (input.talk) {
      if (talking >= 0) setTalk(-1);
      else if (ni >= 0) setTalk(ni);
    }
    pendingBuy = -1;
    pendingClose = false;
  }
  function leaveDeck() {
    if (talking >= 0) setTalk(-1);
    if (nearNpc >= 0) {
      nearNpc = -1;
      if (talkBtn) talkBtn.classList.remove("on");
    }
  }
  const carryFrom = new T.Vector3(),
    carryMid = new T.Vector3(),
    carryTo = new T.Vector3(),
    playerPos = new T.Vector3();
  let hudDirty = true,
    camBack = 0;

  function setMode(m: Mode) {
    mode = m;
    // A boost or rival warning can arrive just before the finish. Its
    // timeout must never erase the results or Flight School summary.
    if (m === "result") msgT = 0;
    document.body.dataset.flight=m;
    straps.visible=m==="carryUp" || m==="carryDown";
    if (m !== "city" && VC.on) leaveDeck();
    // Load each song just before it is needed.
    if (m === "carryUp") prepareSong(1);
    if (m === "city") {
      prepareSong(2);
      prepareVoice();
    }
    hudDirty = true;
    glider.visible = m === "countdown" || m === "race" || m === "result";
    arrow.visible = m === "race";
    if(m==="countdown")course.set(schoolRun?"Flight School":CONFIG.TEXT.trackNames[ti]);
    if(straps.visible)course.set(m==="carryUp"?"Wingdian Heights":"Sunrise Headland");
    // Track map only in races (display written here, on mode change, never per frame).
    const showMap = m === "countdown" || m === "race" || m === "result";
    if (showMap !== mapShown) {
      mapShown = showMap;
      mapEl.style.display = showMap ? "block" : "none";
      mapDirty = true;
    }
    big.set("");
  }
  function startCarry(to: T.Vector3, m: Mode) {
    carryFrom.copy(P.up).multiplyScalar(R + P.altitude);
    carryTo.copy(to);
    carryMid
      .copy(carryFrom)
      .add(carryTo)
      .multiplyScalar(0.5)
      .normalize()
      .multiplyScalar(
        (carryFrom.length() + carryTo.length()) / 2 + CONFIG.meet.carryArc,
      );
    carryT = 0;
    P.velocity = 0;
    setMode(m);
  }
  function headToward(target: T.Vector3) {
    v1.copy(target).sub(playerPos).projectOnPlane(P.up);
    if (v1.lengthSq() > 1e-6) P.forward.copy(v1.normalize());
  }
  function placeAt(pos: T.Vector3) {
    P.up.copy(pos).normalize();
    P.altitude = pos.length() - R;
    playerPos.copy(pos);
  }
  function startRace(t: number) {
    if (t !== ti) useTrack(t);
    // First Breeze run on a fresh save is the practice.
    schoolRun = SC.on && !schoolDone && t === 0;
    schoolStep = 0;
    steerT = 0;
    racePlumes = 0;
    if (skipEl) skipEl.classList.toggle("on", schoolRun);
    best = bests[t];
    for (const r of rivals) r.speed = r.base * tr.def.rivalScale;
    placeAt(startPos);
    headToward(ringPos[0]);
    ring = 0;
    botSeen = 0;
    botWait = -1;
    raceTime = 0;
    speed = G.baseSpeed;
    vy = 0;
    pitch = lift = boostT = 0;
    drafting = stalled = nearRival = false;
    boosts = draftTime = blocks = attacks = misses = nearTime = 0;
    chain = chainMax = skim = skimBoosts = sling = slings = shortcuts = clips = lastGapSide = pops = 0;
    wasDrafting = false;
    ringClosest = Infinity;
    lastSide = 0;
    minAlt = 1e9;
    maxAlt = -1e9;
    charges = G.beatCharges;
    refill = 0;
    rpm = 0;
    inCloud = false;
    cloudDips = 0;
    respawns = 0;
    timer = RC.countdown;
    lastSec = -1;
    rngSeed = 777;
    for (const r of rivals) {
      r.done = false;
      r.s = r.finishT = r.windT = r.attackT = r.coolT = 0;
      r.f = 1;
      setGlow(r, false);
    }
    for (let i = 0; i < rings.length; i++)
      rings[i].material = i === 0 ? matNext : matLater;
    tr.popped.fill(0);
    if (RC.balloons.on) showBalloons(0);
    tr.balloons.visible = RC.balloons.on;
    setMode("countdown");
    // The commentator introduces herself and the track first; the countdown waits for her (game time).
    introT = CM.on && !schoolRun ? say(INTRO[ti] || "", null, true) : 0;
    leader = pendLead = -2;
    pendT = 0;
    lastCalled = winCalled = false;
  }
  let gapPass = false,
    gapLatN = 0;
  // Test hook: how far from the gap centre each gap-plane crossing was (last 32).
  const gapLats = new Float32Array(32);
  const chainText = ["", "", CONFIG.TEXT.chain + "2", CONFIG.TEXT.chain + "3"];
  // Shortcut gap: through the gap counts as the skipped ring; hitting the frame around it costs speed.
  function gapCheck(gp: Track["gaps"][number]) {
    v2.copy(playerPos).sub(gp.pos);
    const gs = v2.dot(gp.normal),
      crossed = (lastGapSide < 0 && gs >= 0) || (lastGapSide > 0 && gs <= 0);
    lastGapSide = gs;
    if (!crossed) return;
    const lat = Math.sqrt(Math.max(0, v2.lengthSq() - gs * gs));
    gapLats[gapLatN++ & 31] = lat;
    if (lat < tr.def.gapRadius) {
      gapPass = true;
      shortcuts++;
      racePlumes += PL.gap;
      // Batch 6 (owner: "risk reward lacking"): a clean thread pays at once, on top of the shorter path.
      speed = Math.min(G.maxSpeed, speed + RC.gapKick);
      boostT = Math.max(boostT, RC.gapBoost);
      if (CM.on) say("shortcut", null, false);
      play("boost");
      msgT = 1;
      big.set(CONFIG.TEXT.shortcut);
    } else if (lat < RC.gapClip) {
      speed = Math.max(G.minSpeed, speed * RC.clipKeep);
      clips++;
      if (CM.on) say("clip", null, false);
      play("warn");
      msgT = 1;
      big.set(CONFIG.TEXT.clipped);
    }
  }
  function respawn() {
    placeAt(ring === 0 ? startPos : ringPos[ring - 1]);
    headToward(ringPos[ring]);
    speed = G.baseSpeed;
    vy = 0;
    pitch = lift = boostT = 0;
    lastSide = 0;
    ringClosest = Infinity;
    nearTime = 0;
    chain = 0;
    skim = 0;
    sling = 0;
    lastGapSide = 0;
    raceTime += G.fallPenalty;
    respawns++;
    if (CM.on && mode === "race") say("fall", null, false);
    msgT = 1.5;
    big.set(CONFIG.TEXT.fell);
  }
  // Pop the shown balloons you fly through (current and next leg only).
  function popBalloons() {
    const r2 = RC.balloons.popRadius * RC.balloons.popRadius,
      k1 = tr.bLegStart[Math.min(ring + RC.balloons.legsAhead, nRings + 1)],
      b = tr.balloons;
    for (let k = tr.bLegStart[ring]; k < k1; k++) {
      if (tr.popped[k]) continue;
      const dx = playerPos.x - tr.bPos[k * 3],
        dy = playerPos.y - tr.bPos[k * 3 + 1],
        dz = playerPos.z - tr.bPos[k * 3 + 2];
      if (dx * dx + dy * dy + dz * dz < r2) {
        tr.popped[k] = 1;
        pops++;
        b.setMatrixAt(k, zeroM);
        b.instanceMatrix.needsUpdate = true;
        play("pop");
      }
    }
  }
  function inUpdraft() {
    for (let i = 0; i < updrafts.length; i++) {
      v1.copy(updrafts[i]).multiplyScalar(R + P.altitude);
      if (v1.distanceTo(playerPos) < RC.updraftRadius) return true;
    }
    return false;
  }

  // ---------- per-step logic ----------
  // @frame-begin
  function step(dt: number, input: Input) {
    playerPos.copy(P.up).multiplyScalar(R + P.altitude);
    if (mode === "ground") {
      if (playerPos.distanceTo(meetPos) < CONFIG.meet.radius && !emptied(meetPos))
        startCarry(local(CC.home[0] + 3, CC.home[1], CC.deckAlt + 0.1, v4), "carryUp");
    } else if (mode === "carryUp" || mode === "carryDown") {
      carryT = Math.min(1, carryT + dt / CONFIG.meet.carryTime);
      const t = carryT * carryT * (3 - 2 * carryT),
        u = 1 - t;
      v2.copy(carryFrom).multiplyScalar(u * u);
      v2.addScaledVector(carryMid, 2 * u * t).addScaledVector(carryTo, t * t);
      v3.copy(v2).sub(playerPos);
      placeAt(v2);
      if (v3.lengthSq() > 1e-8) {
        v3.projectOnPlane(P.up);
        if (v3.lengthSq() > 1e-8) P.forward.copy(v3.normalize());
      }
      if (carryT >= 1) {
        P.velocity = 0;
        if (mode === "carryUp") {
          P.altitude = deckFloor(P.up);
          armed = true;
          setMode("city");
        } else {
          P.altitude = Math.max(-0.87, height(P.up));
          setMode("ground");
          armed = false;
        }
      }
    } else if (mode === "city") {
      let gi = 0,
        dg = Infinity;
      for (let i = 0; i < gatePos.length; i++) {
        const dd = playerPos.distanceTo(gatePos[i]);
        if (dd < dg) {
          dg = dd;
          gi = i;
        }
      }
      nearGate = dg < CC.gateRadius + 5 ? gi : -1;
      if (VC.on) villagers(input);
      const dh = playerPos.distanceTo(homePos);
      if (!armed && dg > CC.gateRadius + 1 && dh > CC.homeRadius + 1)
        armed = true;
      if (armed && dg < CC.gateRadius) {
        if (gi < open) startRace(gi);
        else {
          // Locked gate: say why and wait until the player steps away.
          armed = false;
          lockedHits++;
          play("warn");
          msgT = 2;
          big.set(CONFIG.TEXT.locked);
        }
      } else if (armed && dh < CC.homeRadius)
        startCarry(
          v4
            .copy(meetDir)
            .multiplyScalar(R + height(meetDir) + 0.1)
            .addScaledVector(v1.copy(meetDir).cross(Y).normalize(), -3),
          "carryDown",
        );
    } else if (mode === "countdown" && introT > 0) {
      introT -= dt;
      advanceRivals(0, false);
    } else if (mode === "countdown") {
      timer -= dt;
      const s = Math.ceil(timer);
      if (s !== lastSec) {
        lastSec = s;
        if (s > 0) {
          big.set(String(s));
          play("tick");
        }
      }
      advanceRivals(0, false);
      if (timer <= 0) {
        setMode("race");
        big.set(CONFIG.TEXT.countdownGo);
        msgT = 0.8;
        play("ring");
        // The start call cuts in over anything still playing (it marks the start).
        if (CM.on && !schoolRun) say("go", null, true);
      }
    } else if (mode === "race") {
      raceTime += dt;
      glide(dt, input);
      advanceRivals(dt, !schoolRun);
      if (schoolRun) school(dt, input);
      else if (CM.on) commentate(dt);
      if (RC.balloons.on) popBalloons();
      if (tr.gapAt[ring] >= 0) gapCheck(tr.gaps[tr.gapAt[ring]]);
      v1.copy(playerPos).sub(ringPos[ring]);
      const side = v1.dot(ringNormal[ring]),
        crossed = (lastSide < 0 && side >= 0) || (lastSide > 0 && side <= 0);
      lastSide = side;
      const dRing = Math.sqrt(Math.max(0, v1.lengthSq() - side * side)),
        gi = tr.gapAt[ring];
      // Near the ring or near its shortcut gap both count, so circling a gap cannot go on forever either.
      const dist = gi >= 0 ? Math.min(v1.length(), playerPos.distanceTo(tr.gaps[gi].pos)) : v1.length();
      if (dist < ringClosest) ringClosest = dist;
      if (ringClosest < RC.missNear) nearTime += dt;
      const missed =
        ringClosest < RC.missNear && (dist > ringClosest + RC.missFar || nearTime > RC.missTime);
      if (missed) {
        raceTime += RC.missPenalty;
        misses++;
        msgT = 1.2;
        big.set(CONFIG.TEXT.missed);
        play("warn");
      }
      if ((crossed && dRing < tr.def.ringRadius) || missed || gapPass) {
        // Threading a gap counts as a core hit: it keeps the chain and boosts (the reward for the risk).
        const core = gapPass || (!missed && dRing < RC.coreRadius);
        gapPass = false;
        ringClosest = Infinity;
        nearTime = 0;
        if (core) {
          chain = Math.min(RC.chainMax, chain + 1);
          if (CM.on && chain === CM.chainCall) say("chain", null, false);
          if (chain > chainMax) chainMax = chain;
          if (chain >= 2) racePlumes += PL.chainLink;
          boostT = RC.boostTime * (1 + RC.chainStep * (chain - 1));
          boosts++;
          play("boost");
          msgT = 0.7;
          big.set(chain > 1 ? chainText[chain] : CONFIG.TEXT.boost);
        } else chain = 0;
        rings[ring].material = matDone;
        ringTimes[ring] = raceTime;
        ring++;
        // A new ring may bring a new gap: its side starts unknown so the first check cannot count as a crossing.
        lastGapSide = 0;
        if (!missed) {
          charges = Math.min(G.beatCharges, charges + 1);
          play("ring");
        }
        hudDirty = true;
        if (ring >= nRings) finish();
        else {
          rings[ring].material = matNext;
          if (RC.balloons.on) showBalloons(ring);
          lastSide = v1.copy(playerPos).sub(ringPos[ring]).dot(ringNormal[ring]);
        }
      } else if (P.altitude < G.floorAlt) respawn();
    } else if (mode === "result") {
      timer -= dt;
      advanceRivals(dt, false);
      if (timer <= 0 && schoolRun) {
        schoolRun = false;
        P.up.copy(gatePos[ti]).normalize();
        P.up.addScaledVector(E1, -4 / deckR).normalize();
        P.altitude = deckFloor(P.up);
        P.velocity = 0;
        armed = false;
        setMode("city");
      } else if (timer <= 0) {
        last.finishTime = finishTime;
        last.place = place;
        last.attacks = attacks;
        last.blocks = blocks;
        last.misses = misses;
        last.boosts = boosts;
        last.respawns = respawns;
        last.track = ti;
        last.chainMax = chainMax;
        last.skimBoosts = skimBoosts;
        last.slings = slings;
        last.shortcuts = shortcuts;
        last.clips = clips;
        last.pops = pops;
        for (let i = 0; i < rivals.length; i++) last.rivalTimes[i] = rivals[i].finishT;
        P.up.copy(gatePos[ti]).normalize();
        P.up.addScaledVector(E1, -4 / deckR).normalize();
        P.altitude = deckFloor(P.up);
        P.velocity = 0;
        armed = false;
        setMode("city");
      }
    }
    if (msgT > 0) {
      msgT -= dt;
      if (msgT <= 0 && !warn) big.set("");
    }
  }

  // 3D flight: the nose pitches up and down; diving trades height for speed and climbing spends it.
  function glide(dt: number, input: Input) {
    const turnK = T.MathUtils.clamp(G.baseSpeed / speed, G.turnScale[0], G.turnScale[1]);
    P.forward.applyAxisAngle(P.up, -input.x * G.turnRate * turnK * dt);
    bank += (input.x * G.bankAngle - bank) * Math.min(1, 6 * dt);
    if (input.y !== 0) pitch -= input.y * G.pitchRate * dt;
    else pitch -= Math.sign(pitch) * Math.min(Math.abs(pitch), G.pitchLevel * dt);
    stalled = speed < G.stallSpeed && pitch > -0.2;
    if (stalled) pitch -= G.stallDrop * dt;
    pitch = T.MathUtils.clamp(pitch, G.pitchMin, G.pitchMax);
    const sp = Math.sin(pitch),
      cp = Math.cos(pitch);
    speed -= G.gravity * sp * dt;
    // Drafting: a rival just ahead and in line raises cruising speed.
    drafting = false;
    nearRival = false;
    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      if (r.done) continue;
      v1.copy(r.group.position).sub(playerPos);
      const dist = v1.length();
      if (dist < CONFIG.music.intensity[5]) nearRival = true;
      const ahead = v1.dot(P.forward);
      if (ahead > 0 && ahead < G.draftLook && dist * dist - ahead * ahead < G.draftSide * G.draftSide)
        drafting = true;
    }
    if (drafting) {
      draftTime += dt;
      sling = Math.min(1, sling + dt / G.slingCharge);
    } else if (wasDrafting && sling >= G.slingMin) {
      speed += G.slingBurst * sling;
      boostT = Math.max(boostT, 0.6);
      slings++;
      sling = 0;
      play("boost");
      msgT = 0.8;
      big.set(CONFIG.TEXT.sling);
    } else sling = Math.max(0, sling - G.slingDecay * dt);
    wasDrafting = drafting;
    // Pedal: the propeller spins toward the pedal input, quick up and slower down.
    if (G.pedalOn) {
      const want = input.pedal;
      rpm += (want - rpm) * Math.min(1, (want > rpm ? G.spinUp : G.spinDown) * dt);
    }
    const cruise =
      (G.pedalOn ? G.coastCruise + rpm * (G.pedalCruise - G.coastCruise) : G.baseSpeed) *
      (drafting ? 1 + G.draftBonus : 1);
    speed += (cruise - speed) * (G.pedalOn ? G.pedalReturn : G.speedReturn) * dt;
    if (boostT > 0) {
      boostT -= dt;
      speed += RC.boostAccel * dt;
    }
    if (!G.pedalOn && input.beat && charges >= 1) {
      charges -= 1;
      lift += G.beatLift;
      speed += G.beatSpeed;
      hudDirty = true;
    }
    lift -= lift * Math.min(1, G.liftFade * dt);
    if (charges < G.beatCharges) {
      refill += dt;
      if (refill >= G.beatRefill) {
        refill = 0;
        charges += 1;
        hudDirty = true;
      }
    }
    // ?mutate breaks the speed clamp on purpose so the invariant monitor can be proven to catch it.
    if (mutate) speed += 40 * dt;
    else speed = T.MathUtils.clamp(speed, G.minSpeed, G.maxSpeed);
    vy = speed * sp - G.sink + lift + rpm * G.pedalLift + (inUpdraft() ? RC.updraftLift : 0);
    P.altitude += vy * dt;
    P.up.addScaledVector(P.forward, (speed * cp * dt) / (R + P.altitude)).normalize();
    P.forward.projectOnPlane(P.up).normalize();
    playerPos.copy(P.up).multiplyScalar(R + P.altitude);
    if (P.altitude < minAlt) minAlt = P.altitude;
    if (P.altitude > maxAlt) maxAlt = P.altitude;
    // Cloud skim: low over the floor or brushing a puff fills the meter; a full meter boosts.
    let skimming = P.altitude < G.floorAlt + G.skimBand,
      bankSkim = false,
      deep = false;
    for (let i = 0; i < nPuffs; i++) {
      const dx = playerPos.x - puffC[i * 3],
        dy = playerPos.y - puffC[i * 3 + 1],
        dz = playerPos.z - puffC[i * 3 + 2],
        d2 = dx * dx + dy * dy + dz * dz,
        r = puffR[i] + G.skimNear,
        rc = puffR[i] * BK.coreShare;
      if (d2 < r * r) {
        skimming = bankSkim = true;
        if (d2 < rc * rc) deep = true;
      }
    }
    // Inside a bank: drag, and a tell the moment you go in.
    if (deep) {
      speed -= speed * BK.drag * dt;
      if (!inCloud) {
        cloudDips++;
        big.set(CONFIG.TEXT.inCloud);
        msgT = 0.8;
        play("warn");
      }
    }
    inCloud = deep;
    if (skimming) {
      skim += (bankSkim && !deep ? BK.fill : G.skimFill) * dt;
      if (skim >= 1) {
        skim = 0;
        skimBoosts++;
        if (bankSkim) racePlumes += PL.skim;
        boostT = Math.max(boostT, bankSkim ? BK.boost : G.skimBoost);
        play("boost");
        msgT = 0.8;
        big.set(CONFIG.TEXT.skimBoost);
      }
    }
    const w = vy < 0 && (P.altitude - G.floorAlt) / -vy < G.warnTime;
    if (w !== warn) {
      warn = w;
      big.set(w ? CONFIG.TEXT.warn : "");
      warnBeep = 0;
    }
    if (warn) {
      warnBeep -= dt;
      if (warnBeep <= 0) {
        warnBeep = 0.5;
        play("warn");
      }
    }
  }

  function finish() {
    finishTime = raceTime;
    if (schoolRun) {
      endSchool(CONFIG.TEXT.schoolDone);
      return;
    }
    place = 1;
    for (const r of rivals) if (r.finishT > 0 && r.finishT <= finishTime) place++;
    if (CM.on && place === 1 && !winCalled) {
      winCalled = true;
      say("winHuman", null, true);
    }
    const isBest = !best || finishTime < best;
    if (isBest) best = bests[ti] = finishTime;
    // Placing well opens the next track.
    unlockedNow = -1;
    if (place <= RC.unlockPlace && ti + 1 < tracks.length && open < ti + 2) {
      open = ti + 2;
      unlockedNow = ti + 1;
    }
    saveTracks();
    plumes += racePlumes;
    saveSmall();
    refreshGates();
    timer = RC.resultTime;
    warn = false;
    setMode("result");
    big.set(
      CONFIG.TEXT.finished +
        " " +
        CONFIG.TEXT.place[place - 1] +
        " · " +
        finishTime.toFixed(1) +
        " s" +
        (isBest ? " · " + CONFIG.TEXT.newBest : "") +
        (unlockedNow > 0 ? " · " + CONFIG.TEXT.unlocked + CONFIG.TEXT.trackNames[unlockedNow] : "") +
        (racePlumes > 0 ? " · +" + racePlumes + " " + CONFIG.TEXT.plumes : ""),
    );
  }
  // Flight School: one move at a time, each step waits until you have done it (game conditions, not time).
  function school(dt: number, input: Input) {
    if (input.skip) {
      endSchool(CONFIG.TEXT.schoolSkipped);
      return;
    }
    let done = false;
    if (schoolStep === 0) done = rpm > 0.9;
    else if (schoolStep === 1) {
      steerT = Math.abs(input.x) > 0.5 ? steerT + dt : 0;
      done = steerT >= SC.steerHold;
    } else if (schoolStep === 2) done = pitch > SC.climbPitch;
    else if (schoolStep === 3) done = pitch < SC.divePitch;
    else if (schoolStep === 4) done = boosts > 0;
    else if (schoolStep === 5) done = pops >= SC.pops;
    else if (schoolStep === 6) done = shortcuts > 0 || clips > 0 || (tr.gaps.length > 0 && ring > tr.gaps[0].skip);
    if (done) {
      schoolStep++;
      play("ring");
      hudDirty = true;
      if (schoolStep >= (touch ? CONFIG.TEXT.schoolStepsTouch : CONFIG.TEXT.schoolSteps).length)
        endSchool(CONFIG.TEXT.schoolDone);
    }
  }
  function endSchool(text: string) {
    schoolDone = true;
    saveSmall();
    if (skipEl) skipEl.classList.remove("on");
    timer = RC.resultTime;
    warn = false;
    setMode("result");
    big.set(text);
  }

  // Commentator: who leads (a change must hold leadHold s), and the last rings.
  function commentate(dt: number) {
    let best = playerProgress(),
      who = -1;
    for (let i = 0; i < rivals.length; i++)
      if (rivals[i].s > best) {
        best = rivals[i].s;
        who = i;
      }
    if (who !== pendLead) {
      pendLead = who;
      pendT = 0;
    } else pendT += dt;
    if (pendLead !== leader && pendT >= CM.leadHold) {
      const first = leader === -2;
      leader = pendLead;
      if (!first) say(leader < 0 ? "leadHuman" : "leadWing", leader < 0 ? null : CM.names[leader], false);
    }
    // Retried each step until she is free to say it.
    if (!lastCalled && ring >= nRings - CM.lastRings) lastCalled = say("lastRings", null, false) > 0;
  }
  // The player's distance along the course: arc length to the last ring plus progress toward the next.
  function playerProgress() {
    const a = tr.pathPts[ring],
      b = tr.pathPts[Math.min(ring + 1, tr.pathPts.length - 1)];
    v1.copy(b).sub(a);
    const chord = v1.length();
    if (chord < 1e-3) return pathArc[ring];
    const t = T.MathUtils.clamp(v2.copy(playerPos).sub(a).dot(v1) / (chord * chord), 0, 1);
    return pathArc[ring] + t * (pathArc[Math.min(ring + 1, pathArc.length - 1)] - pathArc[ring]);
  }
  function setGlow(r: (typeof rivals)[number], on: boolean) {
    if (r.glow === on) return;
    r.glow = on;
    r.wingMat.emissive.setHex(on ? r.wingColor : 0x000000);
  }
  // Rivals move along the course. While racing, rubberbanding and attacks set each one's speed multiplier.
  function advanceRivals(dt: number, racing: boolean) {
    const RV = CONFIG.rivals,
      me = racing ? playerProgress() : 0;
    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      let target = 1;
      if (racing && RV.rubberband && !r.done) {
        const gap = r.s - me;
        if (gap > RV.aheadFrom)
          target -= RV.easeMax * T.MathUtils.smoothstep(gap, RV.aheadFrom, RV.aheadFull);
        if (gap > RV.aheadFull)
          target -= (RV.easeFar - RV.easeMax) * T.MathUtils.smoothstep(gap, RV.aheadFull, RV.aheadFar);
        if (gap < -RV.behindFrom)
          target += RV.surgeMax * T.MathUtils.smoothstep(-gap, RV.behindFrom, RV.behindFull);
        if (gap < -RV.behindFull)
          target += (RV.surgeFar - RV.surgeMax) * T.MathUtils.smoothstep(-gap, RV.behindFull, RV.behindFar);
        if (r.coolT > 0) r.coolT -= dt;
        if (r.windT > 0) {
          r.windT -= dt;
          if (r.windT <= 0) r.attackT = RV.attackTime;
        } else if (r.attackT > 0) {
          r.attackT -= dt;
          target += RV.attackBoost;
          if (r.attackT <= 0) r.coolT = RV.attackCool;
        } else if (
          r.coolT <= 0 &&
          r.s > attackFrom * curveLength &&
          gap < 0 &&
          gap > -RV.attackRange &&
          rng() < RV.attackChance * dt
        ) {
          r.windT = RV.attackTell;
          attacks++;
          if (CM.on) say("attack", CM.names[i], false);
          play("tick");
          msgT = 0.8;
          big.set(CONFIG.TEXT.attack);
        }
        setGlow(r, r.windT > 0 || r.attackT > 0);
        target = T.MathUtils.clamp(target, 1 - RV.easeFar, RV.maxFactor);
        // Blocking: you sit in its line just ahead, so it cannot get past you.
        if (gap < 0 && gap > -RV.blockLook) {
          v1.copy(playerPos).sub(r.group.position);
          const lat = Math.sqrt(Math.max(0, v1.lengthSq() - gap * gap));
          if (lat < RV.blockSide && target > speed / r.speed) {
            target = Math.max(1 - RV.easeFar, speed / r.speed);
            if (r.attackT > 0) {
              blocks++;
              if (CM.on) say("block", null, false);
            }
          }
        }
      } else setGlow(r, false);
      r.f += (target - r.f) * Math.min(1, RV.follow * dt);
      // In practice the rivals wait at the start.
      if (!r.done && !schoolRun) {
        r.s += r.speed * r.f * dt;
        if (r.s >= curveLength) {
          r.s = curveLength;
          r.done = true;
          if (mode === "race" || mode === "result") r.finishT = raceTime + (mode === "result" ? RC.resultTime - timer : 0);
          // First across while you are still flying: a Wingdian win, called over anything else.
          if (CM.on && mode === "race" && !winCalled) {
            winCalled = true;
            say("winWing", CM.names[i], true);
          }
        }
      }
      const u = Math.min(0.998, r.s / curveLength);
      curve.getPointAt(u, v1);
      curve.getPointAt(Math.min(1, u + 0.002), v2);
      v3.copy(v1).normalize();
      v2.sub(v1).normalize();
      v4.crossVectors(v2, v3).normalize();
      r.group.position.copy(v1).addScaledVector(v4, RV.spread * (i - 1));
      m1.makeBasis(v4, v3, v2);
      r.group.quaternion.setFromRotationMatrix(m1);
      r.group.visible = !r.done;
    }
  }

  // Visual-only work after the logic steps.
  function mapDot(p: T.Vector3, r: number, color: string) {
    toLocal(p, mapLp);
    const pr = tr.proj;
    mapCtx.fillStyle = color;
    mapCtx.beginPath();
    mapCtx.arc(pr.half + (mapLp.z - pr.mz) * pr.scale, pr.half - (mapLp.x - pr.mx) * pr.scale, r * mapDpr, 0, 6.2832);
    mapCtx.fill();
  }
  function drawMap() {
    mapDraws++;
    mapCtx.clearRect(0, 0, mapPx, mapPx);
    mapCtx.drawImage(tr.map, 0, 0);
    if (ring < nRings) {
      const gi = tr.gapAt[ring];
      if (gi >= 0) mapDot(tr.gaps[gi].pos, 3, RC.mapGap);
      mapDot(ringPos[ring], 4, RC.mapNext);
    }
    for (let i = 0; i < rivals.length; i++) if (!rivals[i].done) mapDot(rivals[i].group.position, 3, rivalCss[i]);
    mapDot(playerPos, 4.5, RC.mapPlayer);
  }
  function frame(time: number, P2: Player, reduced = false, underground = false) {
    if(glider.visible)rig.update(rpm,Math.max(0,Math.min(.05,time-frameClock)),reduced);
    const range = playerPos.distanceToSquared(cityCentre);
    // From below the deck, the houses hide its inhabitants.
    if (villageFigures) villageFigures.visible = mode !== "ground" && range < 100 * 100;
    // Give the headland an open sky. Race clouds appear above the shore.
    floorPuffs.visible = mode !== "ground" && P2.altitude > 12;
    tr.group.visible = mode !== "ground" && P2.altitude > 12;
    frames++;
    frameClock = time;
    const flap = time * Math.PI * 2 * CONFIG.wingdian.flapRate;
    const force = reduced ? .45 : 1;
    carrier.beat(flap,(mode==="ground"||mode==="city" ? .285 : .54)*force);
    for (let i = 0; i < rivals.length; i++)
      rivals[i].beat(flap + i*1.74, .41*force);
    // City fade: in races the city shows only when you are close to it.
    let wantAlpha = 1;
    if (mode === "countdown" || mode === "race" || mode === "result") {
      const dc = Math.sqrt(range);
      wantAlpha = T.MathUtils.clamp((CC.fadeFar - dc) / (CC.fadeFar - CC.fadeNear), 0, 1);
    }
    if (Math.abs(wantAlpha - cityAlpha) > 0.02 || (wantAlpha !== cityAlpha && (wantAlpha === 0 || wantAlpha === 1)))
      setCityAlpha(wantAlpha);
    // The skyline is a single opaque batch. The original city and its
    // race fade take over well before reaching the lift or flying gates.
    const distant = mode === "ground" && range > 165 * 165;
    city.visible = !underground && !distant && cityAlpha > 0.01;
    skyline.visible = !underground && distant && range < 386 * 386;
    // Track map.
    if (mapShown && (time >= mapT || mapDirty)) {
      // Keep a steady cadence (no drift to every other frame); never fall more than one period behind.
      mapT = Math.max(mapT + 1 / RC.mapRate, time - 1 / RC.mapRate);
      mapDirty = false;
      drawMap();
    }
    // Gate label when standing near a gate on the deck.
    if (mode === "city" && (nearGate !== shownGate || nearNpc !== shownTalk)) {
      shownGate = nearGate;
      shownTalk = nearNpc;
      line.set(
        nearGate >= 0
          ? gateLabel[nearGate]
          : nearNpc >= 0
            ? (touch ? TX.talkButton + ": " : TX.talkKey) + VC.list[nearNpc].name
            : "",
      );
    }
    const cg = carrier.group;
    cg.visible = mode !== "ground" || !emptied(meetPos);
    if (mode === "carryUp" || mode === "carryDown") {
      cg.position.copy(P2.up).multiplyScalar(R + P2.altitude + 2.2);
      v1.crossVectors(P2.up, P2.forward);
      m1.makeBasis(v1, P2.up, v2.copy(P2.forward));
      cg.quaternion.setFromRotationMatrix(m1);
    } else if (mode === "ground") {
      cg.position.copy(meetPos).addScaledVector(v1.copy(meetDir).cross(Y).normalize(), 2.2);
      q1.setFromUnitVectors(Y, meetDir);
      cg.quaternion.copy(q1);
    } else {
      cg.position.copy(homePos);
      v1.copy(homePos).normalize();
      cg.quaternion.setFromUnitVectors(Y, v1);
    }
    if (mode === "race") {
      v1.copy(ringPos[ring]).sub(playerPos).normalize();
      arrow.position.copy(playerPos).addScaledVector(P2.up, 3.2);
      arrow.quaternion.setFromUnitVectors(Y, v1);
    }
    if (mode === "countdown" || mode === "race" || mode === "result") {
      const tenths = Math.floor(raceTime * 10);
      if (tenths !== lastTenths || hudDirty) {
        lastTenths = tenths;
        line.set(
          CONFIG.TEXT.ringLabel +
            " " +
            Math.min(ring + 1, nRings) +
            "/" +
            nRings +
            " · " +
            raceTime.toFixed(1) +
            " s · " +
            (G.pedalOn ? CONFIG.TEXT.propLabel : CONFIG.TEXT.beatsLabel) +
            " " +
            (G.pedalOn ? Math.round(rpm * 10) * 10 + "%" : Math.floor(charges)) +
            (best ? " · " + CONFIG.TEXT.best + " " + best.toFixed(1) + " s" : "") +
            (stalled ? " · " + CONFIG.TEXT.stall : drafting ? " · " + CONFIG.TEXT.draft : "") +
            (skim > 0.05 ? " · " + CONFIG.TEXT.skim + " " + Math.round(skim * 100) + "%" : "") +
            (chain >= 2 ? " · " + CONFIG.TEXT.chainLabel + " ×" + chain : "") +
            (sling > 0.05 ? " · " + CONFIG.TEXT.slingLabel + " " + Math.round(sling * 100) + "%" : ""),
        );
      }
    }
    if (hudDirty) {
      hudDirty = false;
      shownGate = -2;
      shownTalk = -2;
      if (mode === "ground") hint.set(CONFIG.TEXT.hintGround);
      else if (mode === "carryUp") hint.set(CONFIG.TEXT.hintCarry);
      else if (mode === "carryDown") hint.set(CONFIG.TEXT.hintCarryDown);
      else if (mode === "city") hint.set(CONFIG.TEXT.hintCity);
      else if (schoolRun && mode === "race") {
        const steps = usingPad ? padSchool : touch ? CONFIG.TEXT.schoolStepsTouch : CONFIG.TEXT.schoolSteps;
        hint.set(CONFIG.TEXT.schoolStep + " " + Math.min(schoolStep + 1, steps.length) + "/" + steps.length + " · " + steps[Math.min(schoolStep, steps.length - 1)]);
      } else hint.set(usingPad ? "Hold A to pedal · Left stick to steer · Pull back to climb · Push to dive"
        : touch ? CONFIG.TEXT.hintRaceTouch : CONFIG.TEXT.hintRace);
      if (mode === "ground" || mode === "city" || mode.startsWith("carry"))
        line.set("");
      button.set(
        mode === "race" || mode === "countdown"
          ? G.pedalOn
            ? CONFIG.TEXT.pedalButton
            : CONFIG.TEXT.beatButton
          : CONFIG.TEXT.jumpButton,
      );
    }
  }

  // Ground or deck height under a walking player.
  function floor(up: T.Vector3) {
    return mode === "city" ? deckFloor(up) : Math.max(-0.87, height(up));
  }
  // Keep a walking player on the deck.
  function clampWalk(up: T.Vector3) {
    if (mode !== "city") return;
    const c = up.dot(C);
    v1.copy(up).addScaledVector(C, -c);
    const limit = (CC.walkRadius / deckR) * c;
    if (v1.length() > limit) {
      v1.setLength(limit);
      up.copy(C).multiplyScalar(c).add(v1).normalize();
    }
  }
  // Chase camera while carried or gliding; returns false when the walking camera should run.
  function cameraFor(cam: T.PerspectiveCamera, actorPos: T.Vector3) {
    if (mode === "ground" || mode === "city") return false;
    if (straps.visible) {
      // Leave room for both riders. Swing out to show the shoreline during
      // the climb, then look ahead to the landing spot on the deck.
      const arc=Math.sin(Math.PI*carryT), yaw=arc*arc*1.05;
      const boom=cam.aspect<.82?9.7:8.65;
      v2.crossVectors(P.forward,P.up);
      cam.position.copy(actorPos).addScaledVector(P.up,3.22+arc*1.75)
        .addScaledVector(v2,boom*Math.sin(yaw)).addScaledVector(P.forward,-boom*Math.cos(yaw));
      cam.up.copy(P.up);
      cam.lookAt(v1.copy(actorPos).addScaledVector(P.up,1.97).addScaledVector(P.forward,.5));
      return true;
    }
    const flying = mode === "race",
      sp = flying ? Math.sin(pitch) : 0,
      cp = flying ? Math.cos(pitch) : 1;
    v2.copy(P.forward).multiplyScalar(cp).addScaledVector(P.up, sp);
    camBack += ((boostT > 0 ? CONFIG.camera.backBoost : 0) - camBack) * 0.08;
    cam.position
      .copy(actorPos)
      .addScaledVector(v2, -(CONFIG.camera.chaseBack + camBack))
      .addScaledVector(P.up, CONFIG.camera.chaseUp);
    cam.up.copy(P.up);
    v1.copy(actorPos).addScaledVector(v2, 6).addScaledVector(P.up, 1.2);
    cam.lookAt(v1);
    return true;
  }
  // @frame-end

  // ---------- test bot (only with ?bot in the URL) ----------
  const mutate = params.has("mutate");
  // Test only: ?attackfrom=0 lets attacks start anywhere so a check can prove them.
  const attackFrom = params.has("attackfrom")
    ? Number(params.get("attackfrom"))
    : CONFIG.rivals.attackFrom;
  // Player-seat test bot with human reaction (Tiny Throttle FAIR profiles): ?bot&profile=average
  const profile = CONFIG.botProfiles[params.get("profile") ?? "expert"] ?? CONFIG.botProfiles.expert;
  let botTick = 0,
    botSeen = 0,
    botWait = -1,
    botIdle = 0,
    botPull = 0;
  const botGap = params.has("shortcut"),
    botSkim = params.has("skim"),
    botSling = params.has("sling"),
    // ?coast: the bot never pedals (pedal check).
    botCoast = params.has("coast");
  const botOut = { x: 0, y: 0, beat: false, pedal: 1, skip: false, talk: false, buy: -1 },
    botN = new T.Vector3();
  // ?gate=N walks the bot to gate N without opening it (locked-gate check).
  const botGate =
    forceTrack >= 0
      ? forceTrack
      : Math.floor(T.MathUtils.clamp(Number(params.get("gate")) || 0, 0, gatePos.length - 1));
  // The walking part of the race pilot follows the ribbon past the
  // tower, then approaches the outside gates clear of the middle gate.
  const walkLine = [
    [-3.41, 3.21],
    [3.1, 3.21],
    [8, 0],
    [14.4, 0],
  ];
  if (botGate) {
    const side = Math.sign(CC.gates[botGate][1]);
    walkLine.push([17.79, side * 1.39], [21.64, side * 3.65]);
  }
  // The running surface is a plane. Near its rim it sits more than
  // half a metre above a point at constant radial altitude.
  const approach = walkLine.map(([x, z]) => cityCentre.clone().addScaledVector(E1, x).addScaledVector(E2, z));
  let corner = 0;
  function bot(): Input {
    botTick++;
    botOut.beat = false;
    if (mode === "ground" || mode === "city") {
      if (mode === "ground") {
        corner = 0;
        headToward(meetPos);
      } else if (!armed) {
        v4.copy(gatePos[botGate]).addScaledVector(E1, -8);
        headToward(v4);
      } else {
        if (corner < approach.length && playerPos.distanceToSquared(approach[corner]) < 0.36) corner++;
        headToward(approach[corner] ?? gatePos[botGate]);
      }
      botOut.x = 0;
      botOut.y = 1;
    } else if (mode === "race") {
      // Human reaction (Tiny Throttle FAIR profiles): after each ring the bot keeps flying at the old
      // target for its reaction time before it sees the next one, and now and then notices it late.
      if (ring !== botSeen) {
        if (botWait < 0) {
          botWait = Math.max(0, profile[0] + (rng() * 2 - 1) * profile[1]);
          // Tiny Throttle's "chance to miss a threat": sometimes the next ring is noticed late.
          if (rng() < profile[2]) botWait *= 3;
        }
        botWait -= 1 / 60;
        if (botWait <= 0) {
          botSeen = ring;
          botWait = -1;
        }
      }
      // Line up like a person: aim at a point in front of the ring along its facing, closing in as it nears.
      const ri = Math.min(botSeen, nRings - 1),
        gi = botGap ? tr.gapAt[ri] : -1,
        aim = gi >= 0 ? tr.gaps[gi].pos : ringPos[ri],
        nextGap = botGap && gi < 0 && ri + 1 < nRings ? tr.gapAt[ri + 1] : -1,
        // Before a gap that needs a sharp turn (over 40°), a person crosses the ring already turning toward the gap.
        sharp = nextGap >= 0 && botN.copy(tr.gaps[nextGap].pos).sub(aim).normalize().dot(ringNormal[ri]) < 0.77,
        nrm = gi >= 0 ? tr.gaps[gi].normal : sharp ? botN : ringNormal[ri];
      v4.copy(playerPos).sub(aim);
      const lead = Math.min(15, v4.length() * 0.4) * (v4.dot(nrm) > 0 ? 1 : -1);
      const tgt = v4.copy(aim).addScaledVector(nrm, lead);
      // Through a gap a person aims off by however far their current line would miss it.
      if (gi >= 0) {
        const sn = v1.copy(aim).sub(playerPos).dot(nrm),
          fn = P.forward.dot(nrm);
        if (sn * fn > 0 && Math.abs(sn) < 45) {
          v2.copy(playerPos).addScaledVector(P.forward, sn / fn).sub(aim);
          v2.addScaledVector(nrm, -v2.dot(nrm));
          v2.addScaledVector(v3.copy(aim).normalize(), -v2.dot(v3));
          tgt.copy(aim).addScaledVector(v2, -1.5);
        }
      }
      // ?skim: on long legs, drop to just above the floor to fill the skim meter.
      // A person plans the dip: stay low only while there is room left to climb back to the ring (pitch about 0.45).
      // ?skim: a greedy player who flies the leg a little low to hug the cloud banks (and risks going in).
      if (botSkim) v4.setLength(v4.length() - 3);
      v1.copy(tgt).sub(playerPos).projectOnPlane(P.up).normalize();
      v2.crossVectors(P.forward, v1);
      const side = v2.dot(P.up),
        ahead = v1.dot(P.forward);
      botOut.x = T.MathUtils.clamp(-side * 3, -1, 1);
      if (ahead < 0) botOut.x = side > 0 ? -1 : 1;
      const dAlt = tgt.length() - R - P.altitude,
        horiz = Math.max(4, v3.copy(tgt).sub(playerPos).projectOnPlane(P.up).length());
      const want = T.MathUtils.clamp(Math.atan2(dAlt, horiz), G.pitchMin, G.pitchMax);
      botOut.y = T.MathUtils.clamp((pitch - want) * 4, -1, 1);
      botOut.beat = dAlt > 6 && speed < G.baseSpeed && charges >= 1;
      // Pedal like a player: keep spinning, ease off only in a steep fast dive.
      // Like a person on the pedals: ease off to turn tighter when the target is off to the side or behind.
      botOut.skip = botSkipSchool && schoolRun && schoolStep >= 1;
      botOut.pedal = botCoast || ahead < 0.6 || (dAlt < -10 && speed > G.pedalCruise) ? 0 : 1;
      // ?sling: with a good charge in a draft, pull out sideways to fire the slingshot.
      if (botSling && drafting && sling > 0.7) botPull = 20;
      if (botPull > 0) {
        botPull--;
        botOut.x = 1;
      }
    } else {
      botOut.x = botOut.y = 0;
    }
    return botOut;
  }

  // Always-true rules checked every step in bot runs.
  let invariantFails = 0,
    firstFail = "",
    lastRing = 0;
  function check() {
    const fail = (s: string) => {
      invariantFails++;
      if (!firstFail) firstFail = s;
    };
    if (!Number.isFinite(P.altitude) || !Number.isFinite(P.up.x)) fail("nan");
    if (Math.abs(P.up.length() - 1) > 1e-3) fail("up not unit");
    if (!MODES.includes(mode)) fail("mode");
    if (mode === "race") {
      if (ring < lastRing) fail("ring went back");
      if (speed < G.minSpeed - 1e-6 || speed > G.maxSpeed + 1e-6)
        fail("speed out of range " + speed.toFixed(2));
      if (P.altitude < G.floorAlt - 1) fail("below floor");
      if (pitch < G.pitchMin - 1e-6 || pitch > G.pitchMax + 1e-6) fail("pitch out of range");
      for (let i = 0; i < rivals.length; i++) {
        const f = rivals[i].f;
        if (f < 1 - CONFIG.rivals.easeFar - 1e-6 || f > CONFIG.rivals.maxFactor + 1e-6)
          fail("rival speed factor out of range " + f.toFixed(3));
      }
    }
    if (mode === "city" && Math.abs(P.altitude - deckFloor(P.up)) > 3)
      fail("off deck");
    lastRing = mode === "race" ? ring : 0;
  }

  const ringTimes = new Float32Array(Math.max(...RC.tracks.map((t) => t.course.length)));
  // Test hook: the last finished race, kept until the next one finishes.
  const last = {
    finishTime: 0,
    place: 0,
    attacks: 0,
    blocks: 0,
    misses: 0,
    boosts: 0,
    respawns: 0,
    track: 0,
    chainMax: 0,
    skimBoosts: 0,
    slings: 0,
    shortcuts: 0,
    clips: 0,
    pops: 0,
    rivalTimes: [0, 0, 0],
  };
  // Course geometry per track, for the check suite: ring clearance from the cloud floor and the city,
  // and what each shortcut gap saves against flying through the ring it skips.
  function courseReport() {
    const lp = { x: 0, z: 0 };
    return tracks.map((t) => {
      let floorClear = Infinity,
        cityClear = Infinity;
      for (const p of t.ringPos) {
        const alt = p.length() - R;
        floorClear = Math.min(floorClear, alt - t.def.ringRadius - G.floorAlt);
        toLocal(p, lp);
        const h = Math.hypot(lp.x, lp.z);
        // City body: deck and houses (r 34, 63-80 m) and the spire (r 3, up to 93 m).
        const box = (rr: number, lo: number, hi: number) =>
          Math.hypot(Math.max(0, h - rr), Math.max(0, lo - alt, alt - hi));
        cityClear = Math.min(cityClear, box(34, 63, 80) - t.def.ringRadius, box(3, 63, 93) - t.def.ringRadius);
      }
      const gaps = t.gaps.map((gp) => {
        const ring = t.ringPos[gp.skip];
        const via = gp.a.distanceTo(gp.pos) + gp.pos.distanceTo(gp.b),
          round = gp.a.distanceTo(ring) + ring.distanceTo(gp.b);
        return { skip: gp.skip, save: round - via, offLine: segDist(ring, gp.a, gp.b) };
      });
      return {
        rings: t.n,
        ringRadius: t.def.ringRadius,
        gapRadius: t.def.gapRadius,
        rivalScale: t.def.rivalScale,
        length: t.curveLength,
        floorClear,
        cityClear,
        gaps,
      };
    });
  }
  const fxState = {
    racing: false,
    wingRush: 0,
    share: 0,
    speed: 0,
    boost: false,
    track: 0,
    intensity: 0,
    urgency: 0,
  };
  setMode("ground");
  return {
    get mode() {
      return mode;
    },
    leaveCity() { if (mode==="city") setMode("ground"); },
    // The Planet Journal reads the race's own records and stall colour.
    // A skipped practice has no time and never counts as a finished race.
    get raced() { return bests[0] > 0 || bests[1] > 0 || bests[2] > 0; },
    get wingSet() { return wear; },
    get pedals() { return glider.visible ? rig.pose : null; },
    get riding() { return straps.visible; },
    records() {
      return { bests: Array.from(bests), open, plumes, schoolDone, colour: SH[wear].name, charm: gems[SH[wear].charm].name };
    },
    showGamepad,
    get inShop() {return shopOpen;},
    get talking() {return talking>=0;},
    get nearby() {
      return mode==="city" && nearNpc>=0 ? VC.list[nearNpc].name : "";
    },
    get gateHint() {
      return mode==="city" && nearGate>=0 ? gateLabel[nearGate] : "";
    },
    walking: () => mode === "ground" || mode === "city",
    // Show hidden pieces for the load-time warm-up draw, then hide them again.
    warmup(on: boolean) {
      glider.visible = arrow.visible = on;
      floorPuffs.visible = on;
      for (const t of tracks) t.group.visible = true;
      for (const t of tracks) if (t !== tr) (on ? scene.add(t.group) : scene.remove(t.group));
      if (!on) setMode(mode);
    },
    step,
    frame,
    floor,
    clampWalk,
    cameraFor,
    bank: () => (mode === "race" ? bank : 0),
    pitch: () => (mode === "race" ? pitch : 0),
    // Values the speed effects and music read each frame (no allocation: one shared object).
    fx() {
      fxState.racing = mode === "race";
      // The same rush of air continues in short pulses on a Wingdian ride.
      fxState.wingRush = straps.visible
        ? .44 - .21 * Math.cos(frameClock * Math.PI * 2 * CONFIG.wingdian.flapRate) : 0;
      fxState.share = mode === "race" ? (speed - G.minSpeed) / (G.maxSpeed - G.minSpeed) : 0;
      fxState.speed = mode === "race" ? speed : 0;
      fxState.boost = mode === "race" && boostT > 0;
      fxState.track =
        mode === "ground" ? 0 : mode === "countdown" || mode === "race" || mode === "result" ? 2 : 1;
      const I = CONFIG.music.intensity;
      fxState.intensity =
        mode === "race"
          ? Math.min(1, I[2] + I[3] * fxState.share + (nearRival ? I[4] : 0))
          : mode === "countdown"
            ? I[1]
            : I[0];
      fxState.urgency = mode === "race" && ring >= nRings - 3 ? 1 : 0;
      return fxState;
    },
    bot: params.has("bot") ? bot : null,
    check,
    courseReport,
    // Test hook: player position in deck coordinates.
    where() {
      const lp = { x: 0, z: 0 };
      toLocal(playerPos, lp);
      return { x: lp.x, z: lp.z, alt: P.altitude, ring, speed, pitch, t: raceTime };
    },
    // Test only: stand the explorer 2.5 m in front of villager i on the deck (city mode, gates disarmed).
    visit(i: number) {
      const v = VC.list[i];
      const k = 1 - 2.5 / Math.hypot(v.at[0], v.at[1]);
      placeAt(local(v.at[0] * k, v.at[1] * k, CC.deckAlt, v4));
      P.altitude = deckFloor(P.up);
      armed = false;
      if (mode !== "city") setMode("city");
      return v.id;
    },
    stats: () => ({
      mode,
      coursePuffs: SF.puffsOn ? nPuffs : 0,
      bankPuffs: SF.puffsOn ? 0 : nPuffs,
      cloudDips,
      schoolRun,
      schoolStep,
      schoolDone,
      plumes,
      racePlumes,
      villagers: npcPos.length,
      nearNpc: nearNpc >= 0 ? VC.list[nearNpc].id : "",
      talking: talking >= 0 ? VC.list[talking].id : "",
      talkText: talkText.last,
      talkBtnOn: !!talkBtn && talkBtn.classList.contains("on"),
      talks,
      talkedAll: talked.every((x) => x === 1),
      shopOpen,
      shopText: shopOpen ? shopPl.textContent : "",
      owned: Array.from(owned),
      wear,
      buys,
      poorTries,
      gliderColor: gliderMat.color.getHex(),
      charm: gems[SH[wear].charm].name,
      skimNow: skim,
      skimBoostsNow: skimBoosts,
      rpm,
      track: ti,
      open,
      rings: nRings,
      gaps: tr.gaps.length,
      mapDraws,
      frames,
      frameClock,
      mapShown,
      cityAlpha,
      cityVisible: city.visible,
      bests: Array.from(bests),
      lockedHits,
      balloonLeg,
      pops,
      balloonsShown: (() => {
        let c = 0;
        for (let k = 0; k < tr.bLeg.length; k++) if (tr.bLeg[k] >= balloonLeg && tr.bLeg[k] < balloonLeg + RC.balloons.legsAhead) c++;
        return c;
      })(),
      gapLats: Array.from(gapLats.subarray(0, Math.min(32, gapLatN))),
      ring,
      raceTime,
      finishTime,
      place,
      respawns,
      invariantFails,
      firstFail,
      rivalTimes: rivals.map((r) => r.finishT),
      rivalFactors: rivals.map((r) => r.f),
      rivalShare: rivals.map((r) => r.s / curveLength),
      altitude: P.altitude,
      boosts,
      chainMax,
      skimBoosts,
      slings,
      shortcuts,
      clips,
      blocks,
      attacks,
      misses,
      ringTimes: Array.from(ringTimes),
      last,
      draftTime,
      minAlt,
      maxAlt,
      pitch,
      speed,
    }),
  };
}

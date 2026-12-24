import * as T from "three";
import { point, type Pickup, areaOf, gems, pickups, secrets, type Secret } from "./atlas";
import { Paint, anchored, marker } from "./models";
import { emptied } from "./blight";
import type { Progress } from "./progress";
import type { Area } from "./motion";
import { height, R, surfaceNormal } from "./world";

import { sunCrown } from "./drip";
import { containers } from "./containers";
import { gemShimmer } from "./shimmer";
import { crystal, jewel, gemBob, gemScale, gemLight, gemShadows } from "./gems";

const gold = 0xffbe49,
  navy = 0x263957;

function buildSecret(sec: Secret) {
  const g = new T.Group(),
    p = new Paint();
  const { needs, reward, id } = sec;
  const shell = id === "clam" ? new Paint() : null;
  const pearl = id === "clam" ? new Paint() : null;
  anchored(g, sec.pos);
  // Leave a clear landing at the centre of each small island. A reward is
  // reachable on the same pad, beside Drip when they arrive from a jump.
  if (id === "leap") g.translateX(-1.5).translateZ(0.57);
  if (id === "skipChest") g.translateX(1.43);
  if (id === "crest") g.translateX(-1.47);
  const crown = id === "crest" ? sunCrown() : null;
  // Tile seals, mounds, breakable coral and boulders all read differently.
  if (needs === "pound" || needs === "dig") {
    p.add("stone", needs === "dig" ? 0xcc8153 : 0x70699d, 0, 0.02, 0, 1.56, 0.39, 1.56);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.23,
        x = Math.sin(a),
        z = Math.cos(a);
      p.rod(gold, [0, 0.43, 0], [0.62 * x, 0.38, 0.62 * z], 0.057).rod(
        gold,
        [0.62 * x, 0.38, 0.62 * z],
        [x - 0.3 * z, 0.27, z + 0.3 * x],
        0.04,
      );
    }
  } else if (needs === "push") {
    p.add("rock", 0x88757a, 0, 0.9, 0, 1.36, 1.37, 1.26);
    for (const i of [-1, 1]) p.add("box", gold, i * 0.28, 1.06, 1.17, 0.16, 0.7, 0.12, 0, 0, i * 0.89);
  } else if (needs === "jet") {
    for (let i = -2; i <= 2; i++)
      p.add("spire", i % 2 ? 0xff7362 : 0xffae7b, i * 0.53, 1, 0, 0.42, 2.6 - i * i * 0.16, 0.38, 0, 0, -i * 0.1);
    p.add("diamond", 0xfff2dc, 0, 1.14, 0.42, 0.39);
  } else if (reward === "pearl") {
    for (let i = -4; i <= 4; i++) {
      const c = i % 2 ? 0xfca5ac : 0xffdcd0;
      p.add("bead", c, i * 0.21, 0.32, 0.13, 0.2, 0.18, 0.98 - i * i * 0.025);
      (shell ?? p).add(
        "bead",
        c,
        i * 0.21,
        0.98 - i * i * 0.022,
        -0.62,
        0.2,
        1.1 - i * i * 0.026,
        0.16,
        -0.3,
        0,
        -i * 0.09,
      );
    }
    (pearl ?? p).add("orb", 0xfff9ec, 0, 0.85, 0.09, 0.46);
  } else if (reward === "relic") {
    p.add("roof", 0x55657a, 0, 0.26, 0, 0.82, 0.74, 0.82).add("column", gold, 0, 0.61, 0, 0.53, 0.15, 0.53);
    if (crown) {
      crown.scale.setScalar(1.62);
      crown.visible = true;
      crown.position.y = 1.12;
      g.add(crown);
    } else p.add("ring", gold, 0, 1.39, 0, 0.6).add("leaf", 0x74fff9, 0, 1.39, 0, 0.28, 0.45, 0.28);
  } else {
    p.add("tile", 0xa44332, 0, 0.38, 0, 1.49, 0.76, 1.06).add(
      "column",
      0xdc5340,
      0,
      0.75,
      0,
      0.52,
      1.49,
      0.52,
      0,
      0,
      Math.PI / 2,
    );
    for (const i of [-1, 1]) {
      p.add("tile", gold, i * 0.56, 0.4, 0, 0.135, 0.77, 1.13)
        .add("column", gold, i * 0.56, 0.75, 0, 0.55, 0.14, 0.55, 0, 0, Math.PI / 2)
        .add("box", navy, 0, 0.75, i * 0.53, 1.52, 0.09, 0.05)
        .add("tile", gold, 0, 0.72, i * 0.57, 0.37, 0.43, 0.09)
        .add("leaf", navy, 0, 0.73, i * 0.64, 0.08, 0.13, 0.055)
        .add("orb", 0x88fae9, 0, 0.769, i * 0.687, 0.047, 0.047, 0.028);
      for (const s of [-1, 1]) {
        p.add("bead", 0xffe685, 0.56 * s, 0.386, 0.569 * i, 0.042).add(
          "bead",
          0xffec9f,
          0.56 * s,
          0.847,
          0.538 * i,
          0.046,
        );
      }
    }
  }
  g.add(p.bake("enamel"));
  const tag = marker(crown ? "☀" : reward === "pearl" ? "◉" : reward === "chest" ? "✦" : "?", "#ffda77", 0.82);
  const tagY = needs === "pound" || needs === "dig" ? 1.46 : 2.81;
  tag.position.y = tagY;
  g.add(tag);
  const lid = shell?.bake("enamel"),
    orb = pearl?.bake("enamel");
  if (lid && orb) {
    lid.geometry.translate(0, -0.17, 0.76);
    lid.position.set(0, 0.17, -0.76);
    lid.rotation.x = 1.36;
    orb.scale.setScalar(0.01);
    g.add(lid, orb);
  }
  return { sec, g, tag, tagY, lid, orb, crown };
}

const diskAxis = new T.Vector3(0, 0, 1);
function shadowMatrix(pickup: Pickup) {
  const { region, pos, tier } = pickup;
  const obj = new T.Object3D(),
    up = pos.clone().normalize();
  if (pickup.platform) {
    const { centre, normal } = pickup.platform;
    obj.position.copy(centre).addScaledVector(normal, 0.056);
    obj.quaternion.setFromUnitVectors(diskAxis, normal);
  } else if (region === "cave" || region === "sky") {
    const normal = point(region, 0, 0);
    const plane = normal.length();
    normal.normalize();
    if (pos.dot(normal) - plane > 2) return null;
    obj.position.copy(pos).addScaledVector(normal, plane - pos.dot(normal) + 0.024);
    obj.quaternion.setFromUnitVectors(diskAxis, normal);
  } else {
    const h = height(up);
    if (pos.length() - R - h > 1.8) return null;
    obj.position.copy(up).multiplyScalar(R + h + 0.066);
    obj.quaternion.setFromUnitVectors(diskAxis, surfaceNormal(up, h, new T.Vector3()));
  }
  obj.scale.setScalar(0.68 + 0.07 * tier);
  obj.updateMatrix();
  return obj.matrix;
}

export function treasure(scene: T.Scene, progress: Progress) {
  let chain = 0,
    sincePickup = 1;
  const shimmer = gemShimmer(scene),
    boxes = containers(scene, progress);
  // These landmarks have interactive models of their own.
  const chests = secrets
    .filter((s) => s.needs !== "wonder" && s.id !== "dig" && s.id !== "foot" && s.id !== "temple" && s.id !== "statue" && s.id !== "star")
    .map((sec) => buildSecret(sec));
  for (const ch of chests) scene.add(ch.g);
  const groups = gems.map((gem, i) => {
    const list = pickups.filter((p) => p.tier === i);
    const m = new T.InstancedMesh(jewel(i), crystal(i, gem.color), list.length || 1);
    m.name = "jewel:" + gem.name;
    m.frustumCulled = false;
    scene.add(m);
    return { m, list, shadows: list.map(shadowMatrix), hue: new T.Color(gem.color) };
  });
  const shine = gemLight(pickups.length);
  const kinds = shine.geometry.getAttribute("kind");
  const shade = gemShadows(pickups.length);
  scene.add(shine, shade);
  const ray = new T.Vector3(),
    delta = new T.Vector3();
  const axis = new T.Vector3(0, 1, 0),
    up = new T.Vector3(),
    o = new T.Object3D();
  // @frame-begin
  function frame(time: number, area: Area | "hidden", pos: T.Vector3, eye: T.Vector3, dt: number, night: boolean) {
    boxes.frame(dt, area === "meadow", pos);
    let flashes = 0,
      shadowCount = 0;
    shimmer.frame(time, eye, area !== "hidden" && !progress.data.reduced);
    shine.material.uniforms.clock.value = time;
    shine.material.uniforms.strength.value = progress.data.reduced ? 0 : 1;
    const target = ray
      .copy(pos)
      .setLength(pos.length() + 1)
      .sub(eye)
      .length();
    ray.normalize();
    for (let j = 0; j < chests.length; j++) {
      const { g, sec, tag, tagY, lid, orb, crown } = chests[j];
      g.visible =
        progress.lifetime >= (sec.requires || 0) &&
        areaOf(sec.region) === area &&
        !progress.found.has(sec.id) &&
        sec.pos.distanceToSquared(pos) < 5700 &&
        !emptied(sec.pos);
      if (!g.visible) continue;
      tag.position.y = tagY + (progress.data.reduced ? 0 : Math.sin(time * 3 + j) * 0.13);
      if (crown && !progress.data.reduced) {
        crown.rotation.y = time * 1.75;
        crown.position.y = 1.14 + 0.105 * Math.sin(time * 3.3);
      }
      if (lid && orb) {
        lid.rotation.x += ((night ? 0 : 1.36) - lid.rotation.x) * (1 - Math.exp(-dt * 5));
        orb.scale.setScalar(Math.max(0.001, 1 - lid.rotation.x));
      }
    }
    for (let j = 0; j < groups.length; j++) {
      const { m, list, shadows, hue } = groups[j];
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (
          progress.lifetime < (a.requires || 0) ||
          areaOf(a.region) !== area ||
          progress.found.has(a.id) ||
          pos.distanceToSquared(a.pos) > 5100 ||
          eye.distanceToSquared(a.pos) < 3.2 ||
          // Gems are a land’s colour too. They come home with it.
          emptied(a.pos)
        )
          continue;
        // Gems on the trail behind the player should not fill the camera.
        const depth = delta.copy(a.pos).sub(eye).dot(ray);
        if (depth > 0 && depth < target && delta.lengthSq() - depth * depth < 1.31) continue;
        const t = time * (progress.data.reduced ? 0.47 : 2.4) + i * 0.93;
        up.copy(a.pos).normalize();
        o.position.copy(a.pos).addScaledVector(up, (progress.data.reduced ? 0.018 : gemBob) * Math.sin(t));
        o.quaternion.setFromUnitVectors(axis, up);
        o.rotateY(t * (0.86 - 0.042 * j));
        o.scale.setScalar(gemScale(j));
        o.updateMatrix();
        m.setMatrixAt(n++, o.matrix);
        const mark = shadows[i];
        if (mark && progress.data.detail) shade.setMatrixAt(shadowCount++, mark);
        shine.setColorAt(flashes, hue);
        kinds.setX(flashes, j);
        shine.setMatrixAt(flashes++, o.matrix);
      }
      m.count = n;
      if (n) m.instanceMatrix.needsUpdate = true;
    }
    shade.count = shadowCount;
    if (shadowCount) shade.instanceMatrix.needsUpdate = true;
    shine.count = flashes;
    if (flashes) {
      kinds.needsUpdate = true;
      shine.instanceMatrix.needsUpdate = true;
      if (shine.instanceColor) shine.instanceColor.needsUpdate = true;
    }
  }
  function note(dt: number, collect: boolean) {
    sincePickup += dt;
    if (collect) {
      chain = sincePickup < 1.22 ? (chain + 1) % 8 : 0;
      sincePickup = 0;
    }
    return chain;
  }
  // @frame-end
  function warmup(on: boolean) {
    boxes.warmup(on);
    shimmer.warmup(on);
    for (const group of groups) group.m.count = on ? 1 : 0;
    shade.count = shine.count = on ? 1 : 0;
    for (const c of chests) c.g.visible = on;
  }
  return { frame, note, warmup, crack: boxes.crack, shimmer: shimmer.pickup };
}

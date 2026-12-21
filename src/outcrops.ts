// Landmarks between the villages follow the same transforms as the painted
// meshes. The flat tops, mushroom caps and little suns have physical uses.
import * as T from "three";
import { height, Obstacles, R, routeDistance, Vicinity } from "./world";
import type { Climate } from "./climate";
import type { Motion } from "./motion";
import type { Player } from "./sky";
import type { Anchor } from "./tethers";
import type { Landscape } from "./habitats";
import { maxHearts, type Progress } from "./progress";
import { play } from "./audio";

const north = new T.Vector3(0, 1, 0);
export const sunHeight = 10.78;
export const caps = Array.from({ length: 3 }, (_, k) => ({
  r: 1.524 - k * 0.368,
  h: 2.92 - k * 0.911,
  x: k * 1.36 - 0.826,
  z: Math.cos(2 * k),
}));
export const stacks = Array.from({ length: 3 }, (_, j) => ({
  x: 2.344 * Math.sin(j * 2),
  z: 2.335 * Math.cos(j * 2),
  h: 1.7 + j * 1.848,
}));

type Species = Climate | "lily";
type Feature = {
  kind: Species;
  pos: T.Vector3;
  axis: T.Vector3;
  top: number;
  radius: number;
  scale: number;
  last: number;
  note: number;
};
type Erupt = (pos: T.Vector3, tint: number, n: number, force: number, bubbles?: boolean) => void;

// Positions are local to one landmark. Ignore thin decorations such as
// leaves, cloth and flower stalks. A lily supports a landing from above and
// lets a swimmer pass under. Vegetation never creates an underwater wall.
export function outcrops(landscape: Landscape) {
  const obstacles = new Obstacles(),
    features: Feature[] = [],
    suns: Anchor[] = [];
  const object = new T.Object3D(),
    axis = new T.Vector3(),
    base = new T.Vector3();
  let kind: Species = "meadow",
    size = 1,
    vertical = 1;
  function ledge(x: number, z: number, y: number, width: number, tip: number, usable = true) {
    const pos = new T.Vector3(x, y, z).applyMatrix4(object.matrix);
    if (width > 0) {
      base.set(x, -0.48, z).applyMatrix4(object.matrix);
      obstacles.add(base, width * size, pos.length() - base.length(), tip * size);
    }
    if (usable)
      features.push({
        kind,
        pos,
        axis: pos.clone().normalize(),
        top: pos.length() - R,
        radius: tip * size,
        scale: vertical,
        last: -100,
        note: features.length % 3,
      });
  }
  for (const [id, group] of landscape) {
    if (id === "grass" || id === "kelp" || id === "violet" || id === "reef" || id === "flowers") continue;
    if (id === "stack") {
      for (const o of group) obstacles.add(o.position, 0.922 * o.size, o.scale - 0.31, 0.728 * o.size);
      continue;
    }
    kind = id;
    for (const site of group) {
      const { position, angle } = site;
      size = site.size;
      vertical = site.scale;
      object.position.copy(position);
      object.quaternion.setFromUnitVectors(north, axis.copy(position).normalize());
      object.rotateY(angle);
      object.scale.set(size, vertical, size);
      object.updateMatrix();
      switch (kind) {
        case "meadow":
          ledge(0, 0, 1.99, 1.22, 0.83);
          break;
        case "lily":
          ledge(0, 0, 0.078, 0, 2.47);
          break;
        case "sea":
          ledge(0, 0, 0.1, 0, 2.42);
          break;
        case "highlands":
          ledge(0, 0, 4.12, 2.19, 1.5);
          ledge(-1.8, 0.18, 1.47, 1.39, 0.83, false);
          break;
        case "copper":
          ledge(0, 0, 5.526, 3.12, 1.17);
          break;
        case "forest":
          for (const c of caps) ledge(c.x, c.z, c.h + 0.489 * c.r, c.r * 0.404, c.r * 0.584);
          break;
        case "fire":
          ledge(0, 0, 1.36, 1.92, 1.05, false);
          for (const c of stacks) ledge(c.x, c.z, c.h * 1.053 + 0.388, 1.539, 1.08);
          break;
        case "ice":
          ledge(0, 0, 1.01, 3.47, 2.67);
          for (let j = 0; j < 3; j++) ledge(-1.721 + j * 1.613, 0, j === 1 ? 5.205 : 3.28, 0.943, 0.294, false);
          break;
        case "star":
          ledge(0, 0, 4.52, 1.97, 0.615, false);
          suns.push({
            kind: "star",
            id: "outcrop-" + suns.length,
            pos: new T.Vector3(0, sunHeight, 0).applyMatrix4(object.matrix),
          });
          break;
        case "picnic":
          ledge(0, 0, 1.426, 2.098, 1.62);
          break;
        case "bells":
          ledge(0, 0, 1.327, 1.83, 1.22);
          break;
        case "whistle":
          ledge(0, 0, 1.946, 2.33, 1.49);
          break;
        case "morning":
          ledge(0, 0, 1.412, 2.13, 1.52);
          ledge(0, 0, 4.991, 0.47, 0.64, false);
          break;
      }
    }
  }
  const nearby = new Vicinity(features, 22);
  let under: Feature | null = null;
  // @frame-begin
  function floor(p: Player, level: number) {
    under = null;
    const list = nearby.near(p.up);
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (it.kind === "sea" || it.top < level - 0.016 || p.altitude < it.top - 0.048) continue;
      const d2 = it.axis.distanceToSquared(p.up) * (R + p.altitude) ** 2;
      if (d2 > (it.radius + 0.08) ** 2) continue;
      level = Math.max(level, it.top);
      under = it;
    }
    return level;
  }
  // @frame-end
  return { obstacles, features, nearby, suns, floor, standing: () => under };
}

export const recharge = { sea: 2.5, ice: 2, picnic: 33 } as const;
const chimes = ["choirLow", "choirMid", "choirHigh"] as const;

// These are small movement toys. No currency or permanent puzzle state is
// attached to them. Avoid taking movement input away on the marked routes.
export function wildTrails(
  terrain: ReturnType<typeof outcrops>,
  p: Player,
  m: Motion,
  progress: Progress,
  burst: Erupt,
  clock: (sun: boolean) => void,
) {
  m.tether.anchors = [...m.tether.anchors, ...terrain.suns];
  let previous: Feature | null = null;
  let activated: T.Vector3 | null = null;
  let reminder = "",
    until = 0;
  let kiteWind = false;
  let now = 0,
    pulse = 0;
  const feet = new T.Vector3();
  function reset() {
    activated = previous = null;
    reminder = "";
    until = 0;
    pulse = m.pulse;
  }
  // Only called on request in the Journal. Guide to one usable example,
  // leaving everything else off the compass. The destination stays fixed
  // while running or sailing past other landmarks.
  function nearest(key: Climate): T.Vector3 | null {
    let aim: T.Vector3 | null = null;
    let best = Infinity;
    const origin = p.up.clone().multiplyScalar(R + p.altitude);
    function consider(pos: T.Vector3) {
      const d = routeDistance(origin, pos);
      if (d < best) {
        best = d;
        aim = pos;
      }
    }
    if (key === "star") {
      for (const sun of terrain.suns) consider(sun.pos);
    } else {
      for (const spot of terrain.features) {
        if (spot.kind !== key) continue;
        if (key === "sea" && height(spot.axis) > -0.8) continue;
        if ((key === "sea" || key === "ice" || key === "picnic") && now - spot.last <= recharge[key]) continue;
        // A drum or a lower mushroom can grow into the uphill bank.
        if (
          (key === "copper" || key === "forest" || key === "fire" || key === "whistle" || key === "meadow") &&
          height(spot.axis) > spot.top - 0.1
        )
          continue;
        consider(spot.pos);
      }
    }
    return aim;
  }
  // @frame-begin
  function wind() {
    kiteWind = false;
    const list = terrain.nearby.near(p.up);
    for (let j = 0; j < list.length; j++) {
      const q = list[j];
      if (q.kind !== "highlands") continue;
      const rise = p.altitude - q.top;
      if (rise > 9 || rise < -8 || p.up.distanceToSquared(q.axis) > ((q.radius + 2.56) / R) ** 2) continue;
      kiteWind = m.vent = true;
      m.ventHeight = rise;
      return;
    }
  }
  function answer(q: Feature, tint: number, sound: string) {
    q.last = now;
    activated = q.pos;
    burst(feet, tint, m.reduced ? 3 : 14, 1.94, m.swimming);
    play(sound);
  }
  function spring(q: Feature, speed: number, tint: number, sound: string) {
    m.rebound(p, speed);
    m.popped = true;
    answer(q, tint, sound);
  }
  function touch(dt: number, night: boolean) {
    now += dt;
    feet.copy(p.up).multiplyScalar(R + p.altitude);
    const hit = m.pulse > pulse;
    pulse = m.pulse;
    const pad = terrain.standing();
    const from = previous;
    previous = m.grounded ? pad : null;
    if (
      from &&
      m.jumped &&
      p.velocity > 0 &&
      !m.tether.hook &&
      feet.distanceToSquared(from.pos) < 17 &&
      now - from.last > 0.31
    ) {
      // A deliberate jump works even if pressed a few frames before landing.
      if (from.kind === "meadow" && p.velocity < 14) spring(from, 14.5, 0xffea8d, "sprout");
      if (from.kind === "fire" && m.selected === "fire" && p.velocity < 18) spring(from, 20.4, 0xff8736, "blaze");
      if (from.kind === "whistle" && m.horizontal.lengthSq() > 7) {
        m.horizontal.setLength(Math.max(m.horizontal.length(), 19.6));
        answer(from, 0xd5ffde, "whoosh");
      }
    }
    if (pad && previous && now - pad.last > 0.3) {
      switch (pad.kind) {
        case "forest":
          previous = null;
          spring(pad, 17.8, 0xffd55e, "sprout");
          return "Mushroom spring";
        case "copper":
          if (m.struck) {
            previous = null;
            spring(pad, 18.5, 0xf7a04a, "rumble");
          }
          return "Copper drums · Ground Pound";
        case "meadow":
          return "Daisy · Jump higher";
        case "fire":
          return "Fire · Jump on the chimney";
        case "whistle":
          return "Tailwind · Take a running jump";
      }
    }
    const list = terrain.nearby.near(p.up);
    for (let j = 0; j < list.length; j++) {
      const q = list[j];
      const r = q.radius + 1.46;
      if (feet.distanceToSquared(q.pos) > r * r) continue;
      const since = now - q.last;
      switch (q.kind) {
        case "sea":
          if (since > recharge.sea && (m.floating || m.swimming || m.skimming) && m.horizontal.lengthSq() > 3) {
            m.current = 1.98;
            answer(q, 0x56ecff, "jet");
            return "Coral current";
          }
          break;
        case "ice":
          if (since > recharge.ice && m.skating) {
            m.current = 2.24;
            answer(q, 0xbaffff, "frost");
            return "Glacier slipstream";
          }
          break;
        case "picnic":
          if (since > recharge.picnic && progress.hearts < maxHearts && m.sting <= 0) {
            progress.hearts++;
            m.delight = 0.68;
            answer(q, 0xff7368, "change");
            return "Fresh berries · Heart restored";
          }
          break;
        case "bells":
          if (since > 1.12) answer(q, 0xffdd63, chimes[q.note]);
          q.last = now;
          break;
        case "morning":
          if (hit && m.pulseKind === "star" && since > 2.26) {
            clock(night);
            answer(q, 0xffbec5, "stardust");
          }
          if (m.selected === "star" && m.skills.starlight) return "Starlight · Turn the day";
          break;
      }
    }
    return kiteWind ? "Kite wind · Glide on the updraft" : "";
  }
  // The region strip also receives impulses that last only one simulation
  // step, such as a spring launch. Leave them up long enough to read.
  function step(dt: number, night: boolean) {
    activated = null;
    const message = touch(dt, night);
    if (message) {
      reminder = message;
      until = now + 1.54;
    }
    return until > now ? reminder : "";
  }
  // @frame-end
  return { wind, step, reset, nearest, elapsed: () => now, activated: () => activated };
}

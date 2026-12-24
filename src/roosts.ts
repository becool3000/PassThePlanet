// One family in each climate. Local animals stay by their flowers. Only an
// explicit invitation from the Journal adds the smaller shoulder companion.
import * as T from "three";
import { pickups } from "./atlas";
import { emptied } from "./blight";
import { height, R, surfaceNormal } from "./world";
import { Paint, anchored } from "./models";
import { critter, flap, localCoat, unmasked } from "./critters";
import { kite } from "./kite";
import type { SkyRide } from "./flights";
import { wildlife, sightings, species } from "./wildlife";
import type { Climate } from "./climate";
import type { Progress } from "./progress";
import type { Motion, Area } from "./motion";

const turn = Math.PI * 2;
const axis = new T.Vector3(0, 1, 0);

function flower(key: Climate) {
  const paint = new Paint(),
    c = wildlife[key].colour;
  for (let j = 0; j < 10; j++) {
    const a = (j * turn) / 10,
      x = Math.sin(a),
      z = Math.cos(a);
    paint
      .add("plume", j % 2 ? 0x218f76 : 0x49b645, x * 0.868, 0.092, z * 0.868, 0.342, 0.717, 0.145, 1.522, a)
      .add("bud", j % 2 ? c : 0xfff3cb, x * 0.532, 0.211, z * 0.532, 0.232, 0.55, 0.115, 1.247, a);
  }
  paint.add("orb", 0xffbe26, 0, 0.18, 0, 0.485, 0.156, 0.485);
  return paint.bake("soft");
}
function star() {
  const p = new Paint();
  for (let i = 0; i < 5; i++) {
    const a = (i * turn) / 5;
    p.add("leaf", 0xffbf23, 0.072 * Math.sin(a), 0.072 * Math.cos(a), 0, 0.072, 0.127, 0.054, 0, 0, -a);
  }
  p.add("bead", 0xffeb79, 0, 0, 0, 0.104, 0.115, 0.085);
  return p.bake("glow");
}
export function roosts(scene: T.Scene, progress: Progress, motion: Motion, ride?: SkyRide) {
  const families = Object.fromEntries(species.map((k) => [k, critter(k)])) as Record<Climate, T.Group>;
  const pads = Object.fromEntries(species.map((k) => [k, flower(k)]));
  const tmp = new T.Vector3();
  const homes = pickups
    .filter((g) => g.animal)
    .map((g) => {
      const key = g.animal!,
        body = families[key].clone(),
        pad = pads[key].clone();
      const up = g.pos.clone().normalize(),
        ground = height(up),
        wet = ground < 0;
      const origin = up.clone().multiplyScalar(R + Math.max(ground, 0));
      const root = anchored(new T.Group(), origin);
      localCoat(body);
      body.rotation.order = "YXZ";
      if (!wet) {
        const normal = surfaceNormal(up, ground, tmp);
        pad.quaternion
          .setFromUnitVectors(up, normal)
          .multiply(root.quaternion)
          .premultiply(root.quaternion.clone().invert());
      }
      root.add(body, pad);
      root.visible = false;
      scene.add(root);
      return {
        key,
        id: g.id,
        wet,
        root,
        body,
        pad,
        back: root.quaternion.clone().invert(),
        known: progress.found.has(g.id),
        since: -10,
      };
    });
  const friend = new T.Group(),
    pin = unmasked(star());
  scene.add(friend);
  for (const k of species) {
    const a = families[k];
    unmasked(a.children[1] as T.Mesh);
    a.rotation.order = "YXZ";
    a.visible = false;
    friend.add(a);
  }
  friend.visible = false;
  friend.add(pin);
  const fly = ride ? kite(scene, motion, ride, families, progress.found) : null;
  let last: Climate | "" = "",
    rev = -1,
    since = -10,
    value = progress.lifetime;
  const normal = new T.Vector3(),
    across = new T.Vector3(),
    front = new T.Vector3(),
    goal = new T.Vector3();
  const rotation = new T.Matrix4();
  const yaw = new T.Quaternion();
  // @frame-begin
  function follow(
    t: number,
    dt: number,
    area: Area | "hidden",
    origin: T.Vector3,
    face: T.Vector3,
    eye: T.Vector3,
  ) {
    const key = progress.data.companion;
    const swap = key !== last;
    if (swap) {
      if (last) families[last].visible = false;
      if (key) families[key].visible = true;
      last = key;
    }
    const was = friend.visible;
    // The original flying and digging games use their own close cameras.
    friend.visible = !motion.onKite && !!key && area !== "hidden" && eye.distanceToSquared(origin) > 3.32 * 3.32;
    if (!key || !friend.visible) return;
    if (rev !== progress.revision || swap) {
      pin.visible = sightings(progress.found, key) === wildlife[key].sites.length;
      if (!swap && progress.lifetime !== value) since = t;
      value = progress.lifetime;
      rev = progress.revision;
    }
    const actor = families[key];
    const energy = Math.min(1, motion.horizontal.length() * 0.112);
    const quiet = motion.reduced;
    const lag = quiet ? 1 : 1 - Math.exp(-dt * 11.53);
    const cheer = quiet ? 0 : Math.sin(Math.min(1, Math.max(0, (t - since) * 1.863)) * Math.PI);
    const bob = quiet ? 0 : Math.sin(t * 3.2) * 0.092;
    normal.copy(origin).normalize();
    across.crossVectors(face, normal).normalize();
    front.crossVectors(across, normal);
    // Stay clear of the centre of the view and of wide spins. The offset
    // turns with the camera so a quick look back cannot fling a pet across Drip.
    const span = 1.52 + energy * 0.154;
    const lift = 1.587 + bob + 0.455 * cheer + 0.275 * energy;
    goal.copy(origin).addScaledVector(normal, lift).addScaledVector(across, -span).addScaledVector(front, 0.022);
    const jump = swap || !was || friend.position.distanceToSquared(goal) > 5.4 ** 2;
    if (jump || quiet) friend.position.copy(goal);
    else friend.position.lerp(goal, lag);
    tmp.copy(friend.position).sub(origin);
    const side = tmp.dot(across),
      above = tmp.dot(normal);
    // A boosted dash or a hard landing can leave a fixed world-space
    // follower under the floor or directly on top of the player.
    friend.position
      .addScaledVector(across, T.MathUtils.clamp(side, -2.32, -1.42) - side)
      .addScaledVector(normal, T.MathUtils.clamp(above, 1.29, 2.68) - above)
      .addScaledVector(front, T.MathUtils.clamp(tmp.dot(front), -0.51, 0.315) - tmp.dot(front));
    friend.quaternion.setFromRotationMatrix(rotation.makeBasis(across, normal, front));
    // Look over to Drip at rest, turn into the velocity on the move.
    goal.copy(motion.horizontal);
    const bearing = energy > 0.18 ? Math.atan2(goal.dot(across), goal.dot(front)) : 1.053;
    yaw.setFromAxisAngle(axis, bearing);
    actor.quaternion.slerp(yaw, jump ? 1 : lag);
    flap(actor, key, t, energy, quiet);
    pin.position.set(0.031, key === "star" ? 0.611 : 0.83, 0);
    if (pin.visible) pin.rotation.y = quiet ? 0 : t * 1.725;
    friend.scale.setScalar(0.702 + 0.044 * cheer);
  }
  function frame(
    t: number,
    dt: number,
    area: Area | "hidden",
    origin: T.Vector3,
    face: T.Vector3,
    eye: T.Vector3,
  ) {
    follow(t, dt, area, origin, face, eye);
    if (fly) fly(dt, t, origin, eye, area === "meadow");
    const still = motion.reduced,
      range = progress.data.detail ? 85 : 61;
    for (let i = 0; i < homes.length; i++) {
      const h = homes[i];
      const d = h.root.position.distanceToSquared(origin);
      h.root.visible = area === "meadow" && d < range * range && !emptied(h.root.position);
      if (!h.root.visible) continue;
      const known = progress.found.has(h.id);
      if (known !== h.known) {
        h.since = t;
        h.known = known;
      }
      const joy = still ? 0 : Math.sin(Math.min(1, Math.max(0, (t - h.since) * 1.133)) * Math.PI);
      const dist = Math.sqrt(d);
      const near = 1 - T.MathUtils.smoothstep(dist, 4, 14);
      const f = t + i * 1.147;
      const bob = still ? 0 : Math.sin(f * 2.43) * 0.179;
      h.pad.position.y = h.wet ? 0.054 + 0.24 * bob : 0;
      const curve = still ? 0.66 : Math.sin(f * 0.863);
      const hover = (known ? 0.969 : 2.375) + near * (known ? 0.493 : 0.166) + joy * 1.46;
      h.body.position.set(
        curve * (0.67 + near * 0.53),
        hover + bob,
        still ? -0.32 : -0.392 - 0.329 * Math.cos(f * 1.15),
      );
      tmp.copy(origin).sub(h.root.position).applyQuaternion(h.back).sub(h.body.position);
      const look = Math.atan2(tmp.x, tmp.z);
      h.body.rotation.y = look;
      const scale = (1 - T.MathUtils.smoothstep(dist, range - 11, range)) * (1.234 - 0.195 * near + 0.119 * joy);
      h.body.scale.setScalar(scale);
      h.pad.scale.setScalar(Math.min(1, scale));
      flap(h.body, h.key, f, near + 0.5 * joy, still);
    }
  }
  // @frame-end
  return { frame, friend, homes };
}

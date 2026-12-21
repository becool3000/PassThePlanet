import * as T from "three";
import { Paint } from "./models";
import { blowhole, sprayShelf } from "./world";
import type { Player } from "./sky";
import type { Motion } from "./motion";
import type { Progress } from "./progress";
import type { createHud } from "./hud";
import type { createEffects } from "./effects";
import { play } from "./audio";

const { ahead, up, origin, rotation, wall, mouth, jet } = blowhole;
const teal = 0x246f85,
  ink = 0x21476e,
  gold = 0xffbb56,
  green = 0x41bca9,
  foam = 0xa0ffff;
const half = Math.PI / 2,
  signs = [-1, 1];

// The entry arches are open at the sides. Only the fragile, striped
// coral blocks passage. Players can dive back out at any time.
function grotto() {
  const root = new T.Group(),
    stones = new Paint(),
    inlay = new Paint();
  root.position.copy(origin);
  root.quaternion.copy(rotation);
  for (let j = 0; j < 3; j++) {
    const z = 2.27 + 2.15 * j;
    stones
      .add("band", j === 1 ? teal : green, 0, 0, z, 2.31, 2.31, 2.08)
      .add("ring", gold, 0, 0, z + 0.246, 2.27, 2.27, 1.97)
      .add("arch", teal, 0, 0, z, 2.712, 2.642, 4.44);
    for (const s of signs) {
      stones
        .add("rock", ink, s * 2.57, -1.95, z, 1.03, 2.8, 1.42)
        .add("rock", teal, s * 2.24, -0.6, z, 0.65, 1.19, 1.68);
      inlay.add("leaf", gold, s * 2.38, 0.49, z + 0.48, 0.225, 0.426, 0.29);
    }
    for (let k = 0; k < 7; k++) {
      const a = (k * Math.PI) / 6;
      inlay.add("bead", foam, 2.31 * Math.cos(a), 2.31 * Math.sin(a), z + 0.422, 0.076);
    }
  }
  for (const s of signs) {
    // Converging lines point into the cave even seen from the gardens.
    stones
      .add("rock", ink, 2.296 * s, 0.66, 0.14, 0.94, 3.1, 1.93)
      .add("rock", green, s * 2.12, 2.7, 0.04, 0.611, 1.86, 1.542);
    for (let i = 0; i < 4; i++)
      inlay.rod(foam, [s * 0.6, -1.65, 2 + i * 1.58], [0, -1.65, 1.45 + i * 1.58], 0.072);
    for (let i = 0; i < 2; i++)
      inlay.rod(gold, [s * 0.485, 1.37 + i * 0.68, -1.49], [0, 1.79 + i * 0.68, -1.49], 0.076);
  }
  // Broken masonry frames the opening all the way to the surface.
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6,
      x = Math.sin(a),
      z = Math.cos(a);
    stones.add(
      "rock",
      j % 2 ? teal : green,
      x * 2.226,
      4.42,
      z * 2.226,
      0.702,
      0.354 + (j % 3) * 0.094,
      0.613,
      0,
      a,
    );
    if (j === 3 || j === 9) stones.add("rock", 0x365469, x * 2.51, 4.52, z * 2.51, 0.618, 1.027, 0.662);
    inlay.add("bead", foam, x * 1.877, 4.795, z * 1.877, 0.087);
  }
  stones.add("ring", gold, 0, 4.766, 0, 1.943, 1.943, 1.103, half);
  const coral = new Paint();
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.54,
      h = 2 * Math.sqrt(2.32 ** 2 - x * x);
    coral
      .add("rock", j % 2 ? 0xc53963 : 0xf15c64, x, 0, 3.64, 0.449, h * 0.53, 0.27, 0.033, 0, 0.01 * j)
      .add("diamond", 0xff8868, x, h * 0.42, 3.67, 0.387, 0.49, 0.322);
    if (j < 3) {
      const dx = x + 0.54,
        y = 0.16 + Math.sign(j) * 0.1 - 0.46 * (j % 2);
      for (const s of signs)
        coral.rod(0xffe7aa, [x, y, 3.64 + s * 0.24], [dx, j % 2 ? 0.296 : -0.42, 3.64 + s * 0.24], 0.064);
    }
  }
  const barrier = coral.bake("enamel");
  const lift = new Paint();
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const r = 0.61 + 0.41 * Math.sin(i * 0.92);
    lift.add(
      "bead",
      i % 2 ? 0x9ef7ff : 0xffeb9c,
      Math.sin(a) * r,
      i * 0.325 - 0.234,
      Math.cos(a) * r,
      0.066 + (i % 3) * 0.019,
    );
  }
  const bubbles = lift.bake("glow");
  const pulse = new Paint().add("ring", foam, 0, 0, 0, 1, 1, 0.58, half).bake("glow");
  root.add(stones.bake("flat"), inlay.bake("glow"), barrier, bubbles, pulse);
  return { root, barrier, bubbles, pulse };
}

// Resolve along the tunnel only. This leaves steering and vertical input
// intact, stops a slow swim at either face, and cannot displace a swimmer
// into the other side of the barrier during a fixed step.
export class CoralDoor {
  open = false;
  private delta = new T.Vector3();
  private normal = new T.Vector3();
  // @frame-begin
  contact(p: Player, m: Motion, centre: T.Vector3) {
    if (this.open || !m.swimming) return false;
    const d = this.delta.subVectors(centre, wall);
    const along = d.dot(ahead);
    if (Math.abs(along) > 0.94 || d.lengthSq() - along * along > 2.17 ** 2) return false;
    if (m.boost > 0 && m.dash && m.form === "water") {
      this.open = true;
      // Shattering a wall uses part of the dash. Releasing the stick
      // coasts to the shaft instead of sending Drip through its far side.
      m.boost = Math.min(m.boost, 0.135);
      m.horizontal.multiplyScalar(0.642);
      return true;
    }
    const side = along > 0 ? 1 : -1;
    this.normal.copy(ahead).projectOnPlane(p.up).normalize();
    p.up.addScaledVector(this.normal, (side * 0.95 - along) / centre.length()).normalize();
    const v = m.horizontal.dot(this.normal);
    if (v * side < 0) m.horizontal.addScaledVector(this.normal, -v);
    p.forward.projectOnPlane(p.up).normalize();
    return false;
  }
  // @frame-end
}

export function createBlowhole(
  scene: T.Scene,
  progress: Progress,
  hud: ReturnType<typeof createHud>,
  effects: ReturnType<typeof createEffects>,
) {
  const { root, barrier, bubbles, pulse } = grotto();
  const gate = new CoralDoor();
  scene.add(root);
  let near = false,
    byJet = false;
  // @frame-begin
  function step(p: Player, m: Motion, centre: T.Vector3) {
    if (progress.found.has("leap")) gate.open = true;
    if (centre.distanceToSquared(origin) > 14 ** 2) {
      near = byJet = false;
      return;
    }
    if (gate.contact(p, m, centre)) {
      effects.burst(wall, 0xff8967, m.reduced ? 4 : 26);
      play("thump");
      play("pearl");
      hud.toast("The blowhole", "Follow the rising bubbles. Hold Jump to ride a Water Spout.", 3.6, 3);
      m.delight = 0.7;
    }
    const next = m.swimming && (centre.distanceToSquared(mouth) < 15 || centre.distanceToSquared(wall) < 7);
    if (next && !near && !gate.open)
      hud.toast(
        "Cracked coral",
        m.skills.jet ? "Tidal Dash through the wall to find a skylight." : "Ask Nymara about Tidal Dash.",
        3.6,
        2,
      );
    near = next;
    const inside = centre.distanceToSquared(jet) < 6.76;
    if (inside && !byJet && !m.spouted && !progress.found.has("leap")) {
      hud.toast(
        "The skylight",
        m.skills.spout ? "Launch with Jump. Glide east to the red flag." : "Learn Water Spout from Nymara.",
        3,
        2,
      );
    }
    byJet = inside;
    if (m.spouted && inside && !progress.found.has("leap")) {
      hud.toast(
        "Over the spray",
        m.skills.glide ? "Glide to the red flag on the shelf." : "Zephyr can teach you to glide.",
        3,
        3,
      );
      return sprayShelf;
    }
  }
  function frame(t: number, active: boolean, pos: T.Vector3) {
    root.visible = active && pos.distanceToSquared(origin) < 36 ** 2;
    if (!root.visible) return;
    barrier.visible = !gate.open;
    const phase = progress.data.reduced ? 0.54 : (t * 0.84) % 1;
    bubbles.position.y = phase * 0.87;
    bubbles.rotation.y = progress.data.reduced ? 0 : t * 0.74;
    pulse.scale.setScalar(1.503 - 0.704 * phase);
    pulse.position.y = 4.63 + phase * 0.446;
  }
  // @frame-end
  return {
    step,
    frame,
    gate,
    warmup(on: boolean) {
      root.visible = barrier.visible = on;
    },
  };
}

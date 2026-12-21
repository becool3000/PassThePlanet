import * as T from "three";
import type { Form } from "./drip";
import type { Player } from "./sky";
import { R } from "./world";

export type Anchor = { id: string; kind: "forest" | "star"; pos: T.Vector3 };
const clamp = T.MathUtils.clamp;
const centre = 0.82;

// A bud reels in the line. A sun captures the incoming trajectory in a
// vertical plane at that latitude. Both hand their velocity back to the
// normal movement solver on release, with no stored or replayed animation.
export class Tether {
  anchors: readonly Anchor[] = [];
  hook: Anchor | null = null;
  range: Anchor | null = null;
  angle = 0;
  // The outstretched hand follows the anchor above, ahead or behind
  // the player as the orbit turns. Coordinates are local to the run.
  reachUp = 1;
  reachForward = 0;
  launched = false;
  attached = false;
  private latch = false;
  private phase = 0;
  private radius = 0;
  private speed = 0;
  private readonly axis = new T.Vector3();
  private readonly zenith = new T.Vector3();
  private readonly here = new T.Vector3();
  private readonly delta = new T.Vector3();
  private readonly aim = new T.Vector3();

  reset() {
    this.angle = 0;
    this.reachUp = 1;
    this.reachForward = 0;
    this.range = this.hook = null;
    this.launched = this.attached = this.latch = false;
  }
  nearest(form: Form, p: Player, heading: T.Vector3) {
    this.range = null;
    if (form !== "forest" && form !== "star") return;
    const vine = form === "forest";
    let best = Infinity;
    for (let i = 0; i < this.anchors.length; i++) {
      const node = this.anchors[i];
      if (node.kind !== form) continue;
      const d2 = node.pos.distanceToSquared(this.here);
      if (d2 > (vine ? 16 ** 2 : 13 ** 2)) continue;
      const rel = this.delta.copy(node.pos).sub(this.here);
      const height = rel.dot(p.up);
      if (vine && height < 0.9) continue;
      // Close hooks are forgiving behind Drip. Where several ropes cross,
      // bias the choice toward the one down the player's intended line.
      const ahead = rel.dot(heading);
      const score = d2 - ahead * 6 + (ahead < -3 ? 70 : 0);
      if (score < best) {
        this.range = node;
        best = score;
      }
    }
  }
  // @frame-begin
  step(dt: number, form: Form, held: boolean, p: Player, v: T.Vector3, heading: T.Vector3) {
    this.attached = this.launched = false;
    this.here.copy(p.up).multiplyScalar(R + p.altitude + centre);
    if (!held) this.latch = false;
    if (this.hook && this.hook.kind !== form) this.reset();
    if (!this.hook) {
      this.nearest(form, p, heading);
      if (!this.range || !held || this.latch) return;
      this.hook = this.range;
      this.latch = this.attached = true;
      this.angle = 0;
      if (form === "star") {
        const pos = this.hook.pos;
        const radial = this.delta.copy(this.here).sub(pos);
        this.radius = Math.max(1, radial.length());
        this.zenith.copy(pos).normalize();
        this.axis.copy(radial).projectOnPlane(this.zenith);
        if (this.axis.lengthSq() < 0.03) this.axis.copy(heading).projectOnPlane(this.zenith);
        this.axis.normalize();
        if (this.axis.dot(heading) < 0) this.axis.negate();
        this.phase = Math.atan2(radial.dot(this.axis), -radial.dot(this.zenith));
        this.speed = clamp(v.length() * 0.73 + 5, 9, 14);
      }
    }
    const node = this.hook;
    if (form === "forest") {
      const d = this.delta.copy(node.pos).sub(this.here);
      const len = d.length();
      if (len < 0.56 || !held) {
        if (len < 0.56) {
          p.velocity = 14.25;
          v.copy(heading).multiplyScalar(5.2);
        } else {
          v.multiplyScalar(0.72);
          p.velocity = clamp(p.velocity * 0.77 + 2.1, 3, 15);
        }
        this.launched = true;
        this.hook = null;
        return;
      }
      const rate = Math.min(len / dt, clamp(v.length() + Math.max(0, p.velocity) * 0.76 + 2.15, 13, 23));
      d.multiplyScalar(rate / len);
    } else {
      if (!held) {
        // The tangent of position = x sin(a) - up cos(a).
        this.delta
          .copy(this.axis)
          .multiplyScalar(Math.cos(this.phase))
          .addScaledVector(this.zenith, Math.sin(this.phase))
          .multiplyScalar(this.speed * 1.23);
        this.hook = null;
        this.launched = true;
      } else {
        const target = clamp(this.radius, 3.65, 5.18);
        this.radius += clamp(target - this.radius, -dt * 21, dt * 9);
        this.speed = clamp(this.speed + dt * (10 - 7 * Math.sin(this.phase)), 9, 16.4);
        const swept = (dt * this.speed) / this.radius;
        this.phase += swept;
        this.angle += swept;
        this.aim
          .copy(node.pos)
          .addScaledVector(this.axis, Math.sin(this.phase) * this.radius)
          .addScaledVector(this.zenith, -Math.cos(this.phase) * this.radius);
        this.delta
          .subVectors(this.aim, this.here)
          .multiplyScalar(1 / dt)
          .clampLength(0, 28);
      }
    }
    p.velocity = this.delta.dot(p.up);
    v.copy(this.delta).addScaledVector(p.up, -p.velocity);
    if (this.hook) {
      const rise = node.pos.dot(p.up) - R - p.altitude - centre;
      const speed = v.length();
      const ahead = speed > 0.02 ? node.pos.dot(v) / speed : node.pos.dot(heading);
      const span = Math.max(0.01, Math.hypot(ahead, rise));
      this.reachUp = rise / span;
      this.reachForward = ahead / span;
    }
  }
  // @frame-end
}

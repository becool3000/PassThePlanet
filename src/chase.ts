// Follow a curved coast, rising smoothly when a hillside crosses the
// sight line. The rig belongs to free exploration. Rides and games steer their
// own cameras.
import * as T from "three";
import { height, R } from "./world";

const { clamp, lerp } = T.MathUtils;
// Keep the slower walk steady, then pull out and open the lens as the
// stride lengthens. The caller smooths both the lead and the field of view.
export const cameraLead = 0.068;
export function followDistance(aspect: number, lead = 0) {
  const portrait = 1 - T.MathUtils.smoothstep(aspect, 0.58, 1.12);
  return 8.05 + 0.98 * portrait + 0.86 * T.MathUtils.smoothstep(lead, 0.23, 1.21);
}
export function travelAngle(speed: number) {
  return 5.7 * T.MathUtils.smoothstep(speed, 5.5, 12.2) + 2.6 * T.MathUtils.smoothstep(speed, 12.2, 20);
}

export class Chase {
  private readonly ray = new T.Vector3();
  private readonly sample = new T.Vector3();
  private readonly normal = new T.Vector3();
  private offset = 0;
  private bank = -1.05;
  private readonly centre = new T.Vector3();
  // @frame-begin
  follow(
    camera: T.Camera,
    focus: T.Vector3,
    up: T.Vector3,
    forward: T.Vector3,
    orbit: number,
    boom: number,
    y: number,
    surface: boolean,
    snap: boolean,
    dt: number,
  ) {
    // Follow Drip through the waterline instead of snapping the eye from
    // above the waves to below. Preserve the player's look angle as soon as
    // there is enough headroom to do so, even on a steep upward swim.
    let angle = orbit;
    if (surface) {
      const level = focus.length() - R;
      const limit = Math.asin(clamp((-0.61 - level) / boom, -0.92, 0.99));
      const minimum = Math.asin(clamp((0.56 - level) / boom, -1, 1));
      const ceiling = y < -1.07 ? Math.min(0, limit - orbit) : Math.max(0, minimum - orbit);
      this.offset = snap
        ? ceiling
        : this.offset + clamp((ceiling - this.offset) * (1 - Math.exp(-dt * 11)), -dt * 2.1, dt * 2.5);
      angle = clamp(angle + this.offset, -1.05, 1.28);
    } else this.offset = 0;
    const eye = camera.position;
    // When looking upwards a raised camera will also move backwards.
    // Probe the full horizontal reach to include the ledge behind the lens.
    const probe = surface ? Math.max(0, angle) : angle;
    const back = boom * Math.cos(probe),
      rise = boom * Math.sin(probe);
    this.ray.copy(forward).multiplyScalar(-back).addScaledVector(up, rise);
    eye.copy(focus).add(this.ray);
    if (surface) {
      // Measure from the lower body, since the visual target lags the
      // jump and leads a sprint. A clear ray to that target can hide Drip.
      this.centre.copy(up).multiplyScalar(R + y + 0.5);
      let lift = -Infinity;
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        this.sample.lerpVectors(this.centre, eye, t);
        const h = height(this.normal.copy(this.sample).normalize());
        lift = Math.max(lift, (R + h + 0.395 + t * 0.86 - this.sample.length()) / t);
      }
      // Swing up a hillside on an arc. Keeping the length of the boom fixed
      // avoids a sudden zoom when the first obstruction moves towards Drip.
      const floor = Math.atan2(rise + lift, back);
      this.bank = snap || floor > this.bank ? floor : lerp(this.bank, floor, 1 - Math.exp(-dt * 8));
      if (this.bank > angle || probe !== angle) {
        angle = clamp(this.bank, angle, 1.44);
        eye
          .copy(focus)
          .addScaledVector(forward, -boom * Math.cos(angle))
          .addScaledVector(up, boom * Math.sin(angle));
      }
    } else this.bank = -1.05;
    camera.up.copy(up);
    camera.lookAt(focus);
  }
  // @frame-end
}

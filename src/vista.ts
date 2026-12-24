// The title is not a picture but a place. Caelumbra stands on a knoll at the
// edge of the headland with the wind in her dress, looking out over lands that
// have come loose from the planet. Everything is put back when play begins.
import * as T from "three";
import { blight, everywhere, measure } from "./blight";
import type { createDrip } from "./drip";
import { faults, weigh } from "./faults";
import { Motion } from "./motion";
import { R, height, knoll } from "./world";

const { lerp, smoothstep, clamp } = T.MathUtils;
// The knoll is the one place on the headland's lip where the wind blows straight
// across the view. This is how high each land hangs as seen from it.
const hung = [30, 25, 104, 118, 96, 122, 88, 110];

export type Vista = ReturnType<typeof vista>;
export function vista(stage: {
  camera: T.PerspectiveCamera;
  actor: T.Object3D;
  drip: ReturnType<typeof createDrip>;
  sun: T.DirectionalLight;
  // Sets the sky, sea, grass and lamps for a time of day.
  light(day: number, time: number, up: T.Vector3): void;
  draw(tilt: number, focus: number): void;
  // The cloud city and its races would hang right behind her.
  aloft: T.Object3D[];
}) {
  const { camera, actor, drip, sun } = stage,
    head: { animate: unknown; gaze?(yaw: number, pitch: number, weight: number): void } = drip,
    m = new Motion(),
    up = knoll.clone(),
    // Out over the drop.
    out = new T.Vector3(),
    across = new T.Vector3(),
    forward = new T.Vector3(),
    right = new T.Vector3(),
    look = new T.Vector3(),
    facing = new T.Vector3(),
    basis = new T.Matrix4(),
    lifts = new Float32Array(hung.length),
    reach = new Float32Array(hung.length),
    aloft = stage.aloft.filter((o) => o.visible);
  const other = faults.lands.value[1];
  out.set(other.x, other.y, other.z).projectOnPlane(up).normalize();
  // Back from the lip, on to the grass.
  up.addScaledVector(out, -3.4 / R).normalize();
  out.projectOnPlane(up).normalize();
  across.crossVectors(out, up).normalize();
  // She stands three quarters to the lens with the wind on her cheek. At rest
  // she turns to whoever is behind her, so the figure is set down facing away.
  facing.copy(out).multiplyScalar(-0.74).addScaledVector(across, -0.67).normalize();
  forward.copy(facing).applyAxisAngle(up, 0.24 - Math.PI);
  right.crossVectors(forward, up);
  basis.makeBasis(right, up, look.copy(forward).negate());
  const ground = R + height(up),
    fov = camera.fov,
    near = camera.near;
  let time = 0,
    yaw = 0,
    pitch = 0,
    shown = false;
  m.grounded = true;

  function open() {
    for (let i = 0; i < hung.length; i++) {
      lifts[i] = faults.lands.value[i].w;
      reach[i] = blight.wounds.value[i].w;
      faults.lands.value[i].w = hung[i];
      blight.wounds.value[i].w = everywhere;
    }
    for (const o of aloft) o.visible = false;
    faults.poise.value = hung[0];
    weigh();
    measure();
    shown = true;
  }
  function close() {
    if (!shown) return;
    shown = false;
    for (let i = 0; i < hung.length; i++) {
      faults.lands.value[i].w = lifts[i];
      blight.wounds.value[i].w = reach[i];
    }
    for (const o of aloft) o.visible = true;
    faults.poise.value = 0;
    weigh();
    measure();
    camera.fov = fov;
    camera.near = near;
    camera.far = 650;
    camera.updateProjectionMatrix();
  }
  // @frame-begin
  function draw(dt: number, reduced: boolean) {
    time += dt;
    m.reduced = reduced;
    // The lands breathe up and down, each in its own time.
    if (!reduced) {
      for (let i = 1; i < hung.length; i++) faults.lands.value[i].w = hung[i] + 0.9 * Math.sin(time * 0.31 + i * 1.7);
      weigh();
    }
    actor.position.copy(up).multiplyScalar(ground);
    actor.quaternion.setFromRotationMatrix(basis);
    // Wide pages keep the left for the name and the menu. Tall ones put her in
    // the middle, between the two.
    const wide = smoothstep(camera.aspect, 0.8, 1.35),
      sway = reduced ? 0 : Math.sin(time * 0.17),
      far = lerp(7.6, 5.3, wide),
      aside = lerp(0, -0.215 * camera.aspect * far * 0.69, wide);
    camera.position
      .copy(up)
      .multiplyScalar(ground + lerp(2.1, 1.35, wide) + 0.05 * sway)
      .addScaledVector(out, -far)
      .addScaledVector(across, aside + 0.5 + 0.12 * sway);
    look
      .copy(up)
      .multiplyScalar(ground + lerp(0.95, 1.02, wide))
      .addScaledVector(across, aside);
    camera.up.copy(up);
    camera.lookAt(look);
    camera.fov = 38;
    camera.near = 0.3;
    camera.far = 900;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // A low sun behind the lens, from the side she faces.
    sun.position
      .copy(up)
      .multiplyScalar(20)
      .addScaledVector(across, -34)
      .addScaledVector(out, -30)
      .setLength(54)
      .add(actor.position);
    sun.target.position.copy(actor.position);
    // Her eyes come back to the player again and again, and wander between.
    look.copy(camera.position).sub(actor.position).projectOnPlane(up).normalize();
    const us = Math.atan2(right.crossVectors(facing, look).dot(up), facing.dot(look)),
      beat = reduced ? 0 : time % 19,
      wander = beat > 6.5 && beat < 9.6 ? -0.5 : beat > 13.6 && beat < 16.2 ? us + 0.55 : us,
      lifted = beat > 6.5 && beat < 9.6 ? 0.16 : beat > 13.6 && beat < 16.2 ? 0.1 : 0.03,
      ease = reduced ? 1 : 1 - Math.exp(-dt * 2.6);
    yaw += (wander - yaw) * ease;
    pitch += (lifted + 0.02 * Math.sin(time * 0.7) - pitch) * ease;
    head.gaze?.(yaw + (reduced ? 0 : 0.05 * Math.sin(time * 0.43)), pitch, 1);
    right.crossVectors(forward, up);
    drip.animate(time, dt, m, right, forward, true, 1);
    stage.light(0.8, time, up);
    look.copy(actor.position).addScaledVector(up, 1).project(camera);
    stage.draw(1, clamp(0.5 + 0.5 * look.y, 0.3, 0.7));
  }
  // @frame-end
  return { open, draw, close };
}

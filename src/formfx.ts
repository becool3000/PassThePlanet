import * as T from "three";
import { Paint } from "./models";
import type { Motion } from "./motion";
import type { Player } from "./sky";
import { play } from "./audio";
import { tint } from "./forms";
import { R } from "./world";

function petals() {
  const p = new Paint();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    p.add(
      "plume",
      i % 2 ? 0xff548a : 0xff99a6,
      0.69 * Math.sin(a),
      0.16,
      0.69 * Math.cos(a),
      0.296,
      0.69,
      0.144,
      1.389,
      a,
    ).add("bud", 0xffeca1, 0.653 * Math.sin(a), 0.275, 0.653 * Math.cos(a), 0.113, 0.326, 0.074, 1.36, a);
  }
  return p.add("orb", 0xffb02c, 0, 0.261, 0, 0.546, 0.26, 0.546).bake("glow");
}
function jet() {
  const p = new Paint();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    p.add(
      "plume",
      i % 2 ? 0xff541b : 0xffba13,
      0.273 * Math.sin(a),
      -0.5,
      0.273 * Math.cos(a),
      0.221,
      0.68 + i * 0.063,
      0.237,
      2.86,
      a,
    );
  }
  return p.bake("glow");
}
function stars() {
  const p = new Paint();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5,
      x = 1.35 * Math.sin(a),
      z = 1.35 * Math.cos(a);
    p.add("leaf", i % 2 ? 0xffd84e : 0xfff2c3, x, 0, z, 0.056, 0.187, 0.057).add(
      "leaf",
      0xfff4c9,
      x,
      0,
      z,
      0.123,
      0.064,
      0.133,
    );
  }
  return p.bake("glow");
}

export function formFX(scene: T.Scene) {
  const bloom = petals(),
    flames = jet(),
    motes = stars();
  const line = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 7, 1, true), new T.MeshBasicMaterial());
  const flare = new T.Mesh(
    new T.RingGeometry(0.895, 1, 48),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }),
  );
  const vertical = new T.Vector3(0, 1, 0),
    face = new T.Vector3(0, 0, 1),
    target = new T.Vector3();
  const cast = new T.Vector3();
  line.name = "Drip tether";
  scene.add(bloom, flames, motes, line, flare);
  let clock = 0,
    old = 0;
  // @frame-begin
  function step(dt: number, m: Motion, p: Player, active: boolean) {
    clock += dt * (m.reduced ? 0.32 : 1);
    if (!active) return;
    if (m.pulse > old) {
      const kind = m.pulseKind;
      cast.copy(p.up).multiplyScalar(R + p.altitude + 0.055);
      flare.material.color.setHex(tint[kind]);
      flare.quaternion.setFromUnitVectors(face, p.up);
      if (kind === "forest") {
        cast.copy(p.up).multiplyScalar(R + m.floor);
        bloom.position.copy(cast);
        bloom.quaternion.setFromUnitVectors(vertical, p.up);
        play("sprout");
      } else if (kind === "ice") play("frost");
      else if (kind === "fire") play("blaze");
      else if (kind === "star") play("stardust");
    }
    if (m.tether.attached) play(m.tether.hook?.kind === "star" ? "capture" : "vine");
    if (m.tether.launched) play("sling");
    old = m.pulse;
  }
  function frame(m: Motion, dir: T.Vector3, alt: number, active: boolean, grip: T.Object3D) {
    const hook = m.tether.hook;
    line.visible = !!hook && active;
    if (hook && active) {
      grip.getWorldPosition(line.position).lerp(hook.pos, 0.5);
      target.subVectors(hook.pos, line.position);
      const w = hook.kind === "star" ? 0.023 : 0.054;
      line.scale.set(w, 2 * target.length(), w);
      line.quaternion.setFromUnitVectors(vertical, target.normalize());
      line.material.color.setHex(hook.kind === "star" ? 0xffea99 : 0xb0e34d);
    }
    const pulse = m.pulse > 0 && active,
      age = 1.45 - m.pulse;
    bloom.visible = pulse && m.pulseKind === "forest" && age < 1.12;
    if (bloom.visible) {
      const k = Math.min(1, age * 8 + 0.21) * Math.min(1, (1.12 - age) * 2.96);
      bloom.scale.set(k, k * (1 + 0.37 * Math.sin(15 * age)), k);
    }
    flames.visible = active && m.form === "fire" && (m.dash || (pulse && m.pulseKind === "fire" && age < 0.515));
    if (flames.visible) {
      flames.position.copy(dir).multiplyScalar(R + alt + 0.416);
      target.copy(dir);
      if (m.dash) target.copy(m.horizontal).normalize();
      flames.quaternion.setFromUnitVectors(vertical, target);
      flames.rotateY(clock * 5);
      flames.scale.y = (m.reduced ? 0.62 : 1) * (m.dash ? 1.55 : Math.min(2, (0.515 - age) * 6));
    }
    motes.visible = active && m.moonlight > 0;
    if (motes.visible) {
      motes.position.copy(dir).multiplyScalar(R + alt + 0.77);
      motes.quaternion.setFromUnitVectors(vertical, dir);
      motes.rotateY(clock * 2.6);
      motes.rotateZ(0.358);
      motes.scale.setScalar(Math.min(1, m.moonlight));
    }
    flare.visible =
      pulse && (m.pulseKind === "ice" || m.pulseKind === "star" || m.pulseKind === "fire") && age < 0.77;
    if (flare.visible) {
      flare.position.copy(cast);
      const k = age / 0.77;
      flare.scale.setScalar(0.12 + (1 - (1 - k) ** 3) * (m.pulseKind === "ice" ? 8 : 3.63));
      flare.material.opacity = (1 - k) * (m.reduced ? 0.31 : 0.82);
    }
  }
  // @frame-end
  return {
    step,
    frame,
    warmup(on: boolean) {
      bloom.visible = flames.visible = motes.visible = line.visible = flare.visible = on;
    },
  };
}

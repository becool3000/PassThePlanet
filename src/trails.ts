import * as T from "three";
import type { Motion } from "./motion";
import type { Player } from "./sky";
import { R } from "./world";
import { foam } from "./ripples";
import { tint } from "./forms";

const white = new T.Color(0xffffef),
  wake = new T.Color(0xf6ffff),
  stream = new T.Color(0x6de9ff),
  dust = new T.Color(0xfab663);

// Hold recent world positions, not screen-space speed lines. Turning during
// a dive bends the trails, and a transfer between decks breaks them entirely.
export function createTrails(scene: T.Scene) {
  const size = 18;
  const fan = foam();
  fan.renderOrder = 3;
  scene.add(fan);
  const track = Array.from({ length: size }, () => ({
    pos: new T.Vector3(),
    side: new T.Vector3(),
    up: new T.Vector3(),
    hue: new T.Color(),
    width: 0,
    water: false,
  }));
  const geo = new T.BufferGeometry();
  const pts = new T.BufferAttribute(new Float32Array(4 * size * 3), 3).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(new Float32Array(4 * size * 4), 4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", pts);
  geo.setAttribute("color", colors);
  const triangles: number[] = [];
  for (let i = 0; i < size - 1; i++) {
    for (let j = 0; j < 2; j++) {
      const k = i * 4 + j * 2;
      triangles.push(k, k + 1, k + 4, k + 1, k + 5, k + 4);
    }
  }
  geo.setIndex(triangles);
  const ribbons = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
    }),
  );
  ribbons.frustumCulled = false;
  ribbons.renderOrder = 2;
  scene.add(ribbons);
  const dirt = new T.InstancedMesh(
    new T.DodecahedronGeometry(1),
    new T.MeshPhongMaterial({ flatShading: true, emissive: 0x25161a, shininess: 6 }),
    12,
  );
  dirt.frustumCulled = false;
  for (let i = 0; i < dirt.count; i++) dirt.setColorAt(i, new T.Color([0x86503d, 0xa46a52, 0xc08751][i % 3]));
  scene.add(dirt);
  const v = new T.Vector3(),
    side = new T.Vector3(),
    forward = new T.Vector3(),
    o = new T.Object3D();
  const y = new T.Vector3(0, 1, 0),
    z = new T.Vector3(0, 0, 1);
  let start = 0,
    length = 0,
    clock = 0;
  // @frame-begin
  function step(dt: number, m: Motion, p: Player, active: boolean) {
    clock += dt;
    const wet = m.floating || m.skimming;
    const rapid = m.dash || m.dive > 0 || wet || m.skating || m.tether.hook || (m.roll > 0 && m.skid > 0);
    if (!active || m.reduced) {
      length = 0;
      return;
    }
    const speed = m.horizontal.length();
    const writing = rapid && speed > (wet ? 1.85 : 6.5);
    if (!writing && !length) return;
    start = (start + size - 1) % size;
    const current = track[start];
    current.up.copy(p.up);
    current.pos
      .copy(p.up)
      .multiplyScalar(R + (wet ? 0.086 : p.altitude + (m.skating ? 0.11 : m.roll ? 0.18 : 0.83)));
    current.side.crossVectors(m.horizontal, p.up).normalize();
    current.water = wet;
    current.width = writing ? (wet ? 0.195 : m.roll ? 0.16 : 0.106) : 0;
    if (m.skating || m.tether.hook || m.form === "fire") current.hue.setHex(tint[m.form]);
    else current.hue.copy(wet ? wake : m.roll ? dust : m.form === "water" ? stream : white);
    if (length && current.pos.distanceToSquared(track[(start + 1) % size].pos) > 4) length = 0;
    length = Math.min(size, length + 1);
  }

  function frame(m: Motion, up: T.Vector3, alt: number, active: boolean) {
    fan.visible = active && (m.floating || m.skimming);
    if (fan.visible) {
      fan.position.copy(up).multiplyScalar(R + 0.082);
      fan.quaternion.setFromUnitVectors(z, up);
      fan.material.uniforms.phase.value = clock * (m.reduced ? 0.32 : 1);
      fan.material.uniforms.speed.value = Math.min(1, m.horizontal.length() / 11);
    }
    ribbons.visible = active && length > 1 && !m.reduced;
    if (ribbons.visible) {
      let drawn = false;
      for (let i = 0; i < length; i++) {
        const node = track[(start + i) % size],
          t = i / (size - 1);
        const w = node.width * (1 - t);
        if (w > 0) drawn = true;
        const offset = node.water ? 0.36 + t * 1.12 : 0.42 + t * 0.14;
        for (let j = 0; j < 4; j++) {
          const sign = j < 2 ? -1 : 1;
          const edge = j % 2 === 1 ? 1 : -1;
          v.copy(node.pos).addScaledVector(node.side, sign * (offset + edge * w));
          if (!node.water) v.addScaledVector(node.up, w * edge);
          const k = i * 4 + j;
          pts.setXYZ(k, v.x, v.y, v.z);
          const c = node.hue;
          colors.setXYZW(k, c.r, c.g, c.b, (1 - t) * (node.water ? 0.93 : 0.69));
        }
      }
      if (!drawn) length = 0;
      geo.setDrawRange(0, Math.max(0, (length - 1) * 12));
      pts.needsUpdate = colors.needsUpdate = true;
    }

    dirt.visible = active && m.burrow > 0 && m.grounded;
    if (dirt.visible) {
      forward.copy(m.horizontal).normalize();
      if (forward.lengthSq() < 0.1) forward.set(0, 0, 1).projectOnPlane(up).normalize();
      side.crossVectors(forward, up).normalize();
      const factor = Math.min(1, m.burrow * 11, (0.72 - m.burrow) * 12);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        const radius = i === 0 ? 0 : 0.49 + i * 0.025;
        const lift = m.reduced ? 0 : Math.sin(clock * 20 + i * 2.3) * 0.078;
        o.position
          .copy(up)
          .multiplyScalar(R + alt + lift)
          .addScaledVector(forward, Math.cos(a) * radius)
          .addScaledVector(side, Math.sin(a) * radius);
        const scale = factor * (i === 0 ? 0.72 : 0.33 - 0.012 * i);
        o.scale.set(scale, scale * 0.57, scale);
        o.quaternion.setFromUnitVectors(y, up);
        o.rotateY(a + lift);
        o.updateMatrix();
        dirt.setMatrixAt(i, o.matrix);
      }
      dirt.instanceMatrix.needsUpdate = true;
    }
  }
  // @frame-end
  return {
    step,
    frame,
    warmup(on: boolean) {
      fan.visible = dirt.visible = ribbons.visible = on;
    },
  };
}

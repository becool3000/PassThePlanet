// Thorns of the Hollow. They stand in a ring round a rift and hold its heart
// up out of reach on threads of violet light.
import * as T from "three";
import type { Stroke } from "./blade";
import { cel, inked } from "./cel";
import { readParts } from "./glb";
import { R, height } from "./world";
import source from "./hollow-thorn.glb?url&inline";

const most = 4,
  ring = 5.2,
  size = 1.18,
  toughness = 2;

export function createThorns(scene: T.Scene) {
  const [shape] = Object.values(readParts(source)),
    paint = cel();
  const thread = new T.CylinderGeometry(0.045, 0.045, 1, 6, 1, true).translate(0, 0.5, 0),
    light = new T.MeshBasicMaterial({ color: 0xb58cff, transparent: true, opacity: 0.8, depthWrite: false });
  const axis = new T.Vector3(0, 1, 0),
    reach = new T.Vector3();
  const list = Array.from({ length: most }, () => {
    const obj = inked(new T.Mesh(shape, paint)),
      beam = new T.Mesh(thread, light);
    obj.castShadow = true;
    obj.visible = beam.visible = false;
    beam.frustumCulled = false;
    scene.add(obj, beam);
    return {
      obj,
      beam,
      base: new T.Vector3(),
      up: new T.Vector3(),
      // Where a stroke lands, and where the thread is tied.
      mark: new T.Vector3(),
      tip: new T.Vector3(),
      blows: 0,
      rise: 0,
      shake: 0,
      last: 0,
    };
  });

  function place(pos: T.Vector3, side: T.Vector3, ahead: T.Vector3, count: number, flat?: number) {
    for (let i = 0; i < most; i++) {
      const t = list[i],
        a = (i * Math.PI * 2) / Math.max(1, count) + 0.7;
      t.blows = 0;
      t.rise = 0;
      if (i >= count) continue;
      t.up
        .copy(pos)
        .addScaledVector(side, Math.cos(a) * ring)
        .addScaledVector(ahead, Math.sin(a) * ring)
        .normalize();
      t.base.copy(t.up).multiplyScalar(R + (flat ?? height(t.up)) - 0.05);
      t.mark.copy(t.base).addScaledVector(t.up, 0.9);
      t.obj.position.copy(t.base);
      t.obj.quaternion.setFromUnitVectors(axis, t.up);
      // Each one leans in over the rift.
      reach.copy(pos).sub(t.base).applyQuaternion(t.obj.quaternion.clone().invert());
      t.obj.rotateY(Math.atan2(-reach.z, reach.x));
      t.tip.set(1.02, 1.98, 0).multiplyScalar(size).applyQuaternion(t.obj.quaternion).add(t.base);
    }
  }
  function grow(count: number) {
    for (let i = 0; i < count; i++) {
      list[i].blows = toughness;
      list[i].rise = 0;
    }
  }
  function clear() {
    for (let i = 0; i < most; i++) list[i].blows = 0;
  }
  // @frame-begin
  function standing() {
    let n = 0;
    for (let i = 0; i < most; i++) if (list[i].blows > 0) n++;
    return n;
  }
  function nearest(centre: T.Vector3) {
    let best = 25,
      found: T.Vector3 | null = null;
    for (let i = 0; i < most; i++) {
      const t = list[i];
      if (t.blows <= 0) continue;
      const d = t.mark.distanceToSquared(centre);
      if (d < best) {
        best = d;
        found = t.mark;
      }
    }
    return found;
  }
  // Returns the last thorn hit, so the story can answer with light and sound.
  function strike(centre: T.Vector3, stroke: Stroke | null, slam: boolean, force: number) {
    let hit: (typeof list)[number] | null = null;
    for (let i = 0; i < most; i++) {
      const t = list[i];
      if (t.blows <= 0 || t.rise < 0.6) continue;
      const d = t.mark.distanceTo(centre);
      const cut = stroke !== null && stroke.id !== t.last && d < stroke.reach + 0.6;
      if (!cut && !(slam && d < 4.4 && t.shake <= 0)) continue;
      if (stroke) t.last = stroke.id;
      t.blows -= slam ? toughness : force;
      t.shake = 0.3;
      hit = t;
    }
    return hit;
  }
  function frame(dt: number, time: number, shown: boolean, heart: T.Vector3) {
    for (let i = 0; i < most; i++) {
      const t = list[i],
        alive = t.blows > 0;
      t.rise += T.MathUtils.clamp((alive ? 1 : 0) - t.rise, -dt * 5, dt * 2.6);
      t.shake = Math.max(0, t.shake - dt);
      t.obj.visible = shown && t.rise > 0.01;
      t.beam.visible = shown && alive && t.rise > 0.9;
      if (!t.obj.visible) continue;
      const wide = size * (1 + Math.sin(t.shake * 50) * t.shake * 0.5);
      t.obj.scale.set(wide, size * t.rise, wide);
      if (!t.beam.visible) continue;
      t.beam.position.copy(t.tip);
      reach.copy(heart).sub(t.tip);
      const long = reach.length(),
        thick = 1 + 0.35 * Math.sin(time * 6 + i * 2);
      t.beam.scale.set(thick, long, thick);
      t.beam.quaternion.setFromUnitVectors(axis, reach.multiplyScalar(1 / long));
    }
  }
  // @frame-end
  return {
    place,
    grow,
    clear,
    standing,
    nearest,
    strike,
    frame,
    warmup(on: boolean) {
      for (const t of list) t.obj.visible = t.beam.visible = on;
    },
  };
}

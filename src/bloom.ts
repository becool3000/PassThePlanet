// The planet in flower. Once the Hollow is filled, wildflowers grow in every
// country, even the snow and the black stone, and petals travel on the wind.
import * as T from "three";
import { mentors, villagers } from "./atlas";
import type { FlowerBed, Spring } from "./meadowGrass";
import { randomStream } from "./models";
import { climateAt, height, R } from "./world";

const tiles = 72,
  patches = 1500,
  perPatch = 26,
  petals = 84;

export function createBloom(scene: T.Scene, bed: FlowerBed) {
  const spring: Spring = { value: new T.Vector4(0, 0, 0, 0) },
    fields: { mesh: T.InstancedMesh; middle: T.Vector3 }[] = [];
  let grown = false,
    spreading = false;

  function plant() {
    if (grown) return;
    grown = true;
    const rng = randomStream(20261),
      up = new T.Vector3(0, 1, 0),
      dir = new T.Vector3(),
      side = new T.Vector3(),
      ahead = new T.Vector3(),
      at = new T.Vector3(),
      turned = new T.Quaternion(),
      spin = new T.Quaternion();
    const people = [...Object.values(mentors), ...villagers.map((v) => v.pos)].map((p) => p.clone().normalize());
    // Points spread evenly over the sphere, each with a field of its own.
    const plots = Array.from({ length: tiles }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / tiles,
        a = i * 2.399963,
        r = Math.sqrt(1 - y * y);
      return {
        dir: new T.Vector3(r * Math.cos(a), y, r * Math.sin(a)),
        matrices: [] as T.Matrix4[],
        cells: [] as number[],
        tints: [] as number[],
      };
    });
    for (let made = 0, tries = 0; made < patches && tries < patches * 6; tries++) {
      const y = rng() * 2 - 1,
        a = rng() * Math.PI * 2,
        r = Math.sqrt(1 - y * y);
      dir.set(r * Math.cos(a), y, r * Math.sin(a));
      const level = height(dir);
      if (level < 1.3 || climateAt(dir) === "sea") continue;
      if (people.some((p) => p.distanceToSquared(dir) < (5.5 / R) ** 2)) continue;
      made++;
      let plot = plots[0];
      for (const p of plots) if (p.dir.dot(dir) > plot.dir.dot(dir)) plot = p;
      side.set(1, 0, 0);
      if (Math.abs(dir.x) > 0.9) side.set(0, 0, 1);
      side.projectOnPlane(dir).normalize();
      ahead.crossVectors(dir, side);
      const main = 4 + Math.floor(rng() * 4),
        wide = 2.6 + rng() * 2.8;
      for (let i = 0; i < perPatch; i++) {
        const q = Math.sqrt(rng()) * wide,
          b = rng() * Math.PI * 2;
        at.copy(dir)
          .multiplyScalar(R)
          .addScaledVector(side, Math.cos(b) * q)
          .addScaledVector(ahead, Math.sin(b) * q)
          .normalize();
        const h = height(at);
        if (h < 1.05 || Math.abs(h - level) > 0.45 * q + 0.5) continue;
        turned.setFromUnitVectors(up, at).multiply(spin.setFromAxisAngle(up, rng() * 6.283));
        const kind = rng(),
          s = 0.5 + rng() * 0.36,
          light = 0.92 + rng() * 0.14;
        plot.matrices.push(
          new T.Matrix4().compose(at.multiplyScalar(R + h - 0.05), turned, new T.Vector3(s, s * 1.1, s)),
        );
        plot.cells.push(kind < 0.22 ? Math.floor(kind * 13) : kind < 0.8 ? main : 4 + Math.floor(rng() * 4));
        plot.tints.push(light, light, light);
      }
    }
    for (const plot of plots) {
      if (!plot.matrices.length) continue;
      const mesh = bed(plot.matrices, plot.cells, plot.tints, spring);
      mesh.visible = false;
      scene.add(mesh);
      fields.push({ mesh, middle: mesh.boundingSphere!.center });
    }
  }

  const drift = new T.InstancedMesh(
    new T.CircleGeometry(0.075, 5).scale(1, 0.62, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    petals,
  );
  drift.frustumCulled = false;
  drift.visible = false;
  const shades = [0xff8f7a, 0xffb3a0, 0xfff2d6, 0xffd768].map((c) => new T.Color(c));
  const list = Array.from({ length: petals }, (_, i) => {
    drift.setColorAt(i, shades[i % shades.length]);
    return { p: new T.Vector3(1e6, 0, 0), sway: i * 1.7 };
  });
  scene.add(drift);
  const mark = new T.Object3D(),
    wind = new T.Vector3(),
    cross = new T.Vector3();

  // @frame-begin
  function frame(dt: number, time: number, shown: boolean, pos: T.Vector3, up: T.Vector3, detail: boolean, reduced: boolean) {
    const on = shown && grown && spring.value.w > 0;
    if (spreading) {
      // Slow at first, then faster than anyone can run.
      spring.value.w += dt * (6 + spring.value.w * 0.42);
      if (spring.value.w > R * 2.3) spreading = false;
    }
    const sight = detail ? 150 : 95;
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      f.mesh.visible = on && f.middle.distanceTo(pos) < sight + f.mesh.boundingSphere!.radius;
    }
    drift.visible = on && detail && !reduced;
    if (!drift.visible) return;
    wind.set(0.4, 0.3, 1).projectOnPlane(up).normalize();
    cross.crossVectors(up, wind);
    for (let i = 0; i < petals; i++) {
      const v = list[i];
      v.p.addScaledVector(wind, dt * (1.5 + 0.5 * Math.sin(v.sway)));
      v.p.addScaledVector(cross, dt * 0.7 * Math.sin(time * 1.3 + v.sway));
      v.p.addScaledVector(up, dt * (-0.42 + 0.35 * Math.sin(time * 0.9 + v.sway * 2)));
      mark.position.copy(v.p).sub(pos);
      if (mark.position.lengthSq() > 18 * 18 || mark.position.dot(up) < -1.2) {
        v.p
          .copy(pos)
          .addScaledVector(wind, (Math.random() - 0.75) * 24)
          .addScaledVector(cross, (Math.random() - 0.5) * 26)
          .addScaledVector(up, 1 + Math.random() * 6);
      }
      mark.position.copy(v.p);
      mark.rotation.set(time * 1.6 + v.sway, v.sway * 2, time * 1.1 + v.sway);
      mark.updateMatrix();
      drift.setMatrixAt(i, mark.matrix);
    }
    drift.instanceMatrix.needsUpdate = true;
  }
  // @frame-end
  return {
    // Everywhere at once, for a planet that already bloomed.
    whole() {
      plant();
      spring.value.set(0, R, 0, R * 3);
    },
    plant,
    // Rolls out over the hills from here.
    from(pos: T.Vector3) {
      plant();
      spring.value.set(pos.x, pos.y, pos.z, 0.5);
      spreading = true;
    },
    frame,
    warmup(on: boolean) {
      drift.visible = on;
    },
  };
}

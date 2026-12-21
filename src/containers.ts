// The gem is the pickup. Bumping the pot or box around it has no extra
// button, currency or save flag, and doesn't slow a jump, dash or roll.
import * as T from "three";
import { Paint, anchored, clearView } from "./models";
import { pickups, type Pickup } from "./atlas";
import type { Progress } from "./progress";
import { height, R } from "./world";
import { play } from "./audio";

const orange = 0xcf5032,
  ivory = 0xffe4a7,
  indigo = 0x254464,
  oak = 0x98502c,
  honey = 0xe79a4b;
function jar() {
  const p = new Paint();
  p.add("barrel", orange, 0, 0.317, 0, 0.511, 0.749, 0.511)
    .add("column", indigo, 0, 0.426, 0, 0.532, 0.183, 0.532)
    .add("cap", orange, 0, 0.61, 0, 0.501, 0.294, 0.501)
    .add("ring", ivory, 0, 0.141, 0, 0.477, 0.477, 0.226, Math.PI / 2)
    .add("band", ivory, 0, 0.755, 0, 0.327, 0.331, 0.298, Math.PI / 2)
    .add("column", indigo, 0, 0.749, 0, 0.321, 0.041, 0.321);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    p.add("leaf", ivory, 0.507 * Math.sin(a), 0.428, 0.507 * Math.cos(a), 0.113, 0.139, 0.059, 0, a);
  }
  for (const s of [-1, 1]) p.add("band", orange, 0.456 * s, 0.576, 0, 0.159, 0.187, 0.184);
  return p.bake("enamel");
}
function crate() {
  const p = new Paint();
  p.add("tile", oak, 0, 0.305, 0, 0.848, 0.871, 0.848);
  for (const s of [-1, 1]) {
    for (const h of [0.025, 0.669]) {
      p.add("box", honey, 0, h, s * 0.44, 1, 0.113, 0.124).add("box", honey, s * 0.44, h, 0, 0.124, 0.113, 0.918);
    }
    for (const z of [-1, 1]) {
      p.add("tile", honey, s * 0.394, 0.354, z * 0.394, 0.153, 0.777, 0.153);
      p.add("bead", indigo, s * 0.394, 0.669, z * 0.497, 0.037);
    }
    p.add("box", ivory, 0, 0.34, s * 0.447, 0.079, 0.902, 0.076, 0, 0, s * 0.783).add(
      "box",
      ivory,
      s * 0.447,
      0.34,
      0,
      0.075,
      0.902,
      0.079,
      -s * 0.783,
    );
  }
  p.add("tile", ivory, 0, 0.77, 0, 0.206, 0.065, 0.484, 0, 0.16);
  return p.bake("soft");
}

export function containers(scene: T.Scene, progress: Progress) {
  const shapes = { pot: jar(), crate: crate() };
  const sites = pickups
    .filter((p) => p.container)
    .map((item, i) => {
      const pos = item.pos.clone().normalize();
      pos.multiplyScalar(R + height(pos));
      const object = anchored(shapes[item.container!].clone(), pos, i * 1.287);
      scene.add(object);
      return { item, object };
    });
  const debris = new T.InstancedMesh(new T.BoxGeometry(), clearView(new T.MeshLambertMaterial()), 10);
  const dummy = new T.Object3D(),
    paint = new T.Color();
  let time = 1,
    pottery = false,
    underwater = false;
  scene.add(debris);
  debris.frustumCulled = false;
  debris.setColorAt(0, paint);

  // @frame-begin
  function crack(item: Pickup) {
    pottery = item.container === "pot";
    play(pottery ? "tap" : "wood");
    if (progress.data.reduced) return;
    underwater = item.region === "sea";
    time = 0;
    for (let i = 0; i < sites.length; i++)
      if (sites[i].item === item) {
        debris.position.copy(sites[i].object.position);
        debris.quaternion.copy(sites[i].object.quaternion);
        break;
      }
    for (let i = 0; i < debris.count; i++)
      debris.setColorAt(i, paint.setHex(i % 4 === 0 ? ivory : pottery ? orange : i % 2 ? oak : honey));
    debris.instanceColor!.needsUpdate = true;
  }
  function frame(dt: number, active: boolean, pos: T.Vector3) {
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i];
      site.object.visible =
        active && pos.distanceToSquared(site.item.pos) < 35 ** 2 && !progress.found.has(site.item.id);
    }
    time += dt * (underwater ? 0.72 : 1);
    debris.visible = active && !progress.data.reduced && time < 0.47;
    if (!debris.visible) return;
    const k = 1 - T.MathUtils.smoothstep(time, 0.23, 0.47);
    for (let i = 0; i < debris.count; i++) {
      const a = i * 2.4,
        r = 0.32 + time * (1.57 + (i % 4) * 0.476);
      dummy.position.set(Math.sin(a) * r, 0.43 + time * (2.621 + (i % 3) * 0.84 - 9.2 * time), Math.cos(a) * r);
      dummy.scale.set(k * (pottery ? 0.157 : 0.091), k * (pottery ? 0.155 : 0.341), k * 0.059);
      dummy.rotation.set(time * 7 + a, a + time * 5, time * 11);
      dummy.updateMatrix();
      debris.setMatrixAt(i, dummy.matrix);
    }
    debris.instanceMatrix.needsUpdate = true;
  }
  // @frame-end
  function warmup(on: boolean) {
    debris.visible = on;
    for (const s of sites) s.object.visible = on;
  }
  return { crack, frame, warmup };
}

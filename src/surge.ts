// Rings of cold that roll out of a rift. Each hugs the ground, stands about
// knee high and has to be jumped.
import * as T from "three";
import { R, height } from "./world";

const spokes = 96,
  metres = 16,
  rings = 4,
  far = 14,
  pace = 7.4,
  tall = 0.82;

export function createSurge(scene: T.Scene) {
  // The lie of the land round the rift, sampled once when it is placed.
  const land = new Float32Array(spokes * metres * 3),
    axis = new Float32Array(spokes * metres * 3);
  const geo = new T.BufferGeometry(),
    place3 = new T.BufferAttribute(new Float32Array(rings * spokes * 3 * 3), 3).setUsage(T.DynamicDrawUsage),
    tones = new Float32Array(rings * spokes * 3 * 3),
    index: number[] = [];
  const lip = new T.Color(0xd9c2ff),
    foot = new T.Color(0x5a2fb0),
    back = new T.Color(0x2c1d4d);
  for (let r = 0; r < rings; r++)
    for (let a = 0; a < spokes; a++) {
      const n = (r * spokes + a) * 3,
        m = (r * spokes + ((a + 1) % spokes)) * 3;
      foot.toArray(tones, n * 3);
      lip.toArray(tones, n * 3 + 3);
      back.toArray(tones, n * 3 + 6);
      for (let k = 0; k < 2; k++) index.push(n + k, m + k, n + k + 1, n + k + 1, m + k, m + k + 1);
    }
  geo.setAttribute("position", place3);
  geo.setAttribute("color", new T.BufferAttribute(tones, 3));
  geo.setIndex(index);
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const radius = new Float32Array(rings).fill(-1);
  const centre = new T.Vector3(),
    up = new T.Vector3(),
    gap = new T.Vector3(),
    at = new T.Vector3();
  let next = 0,
    level = 0,
    even = false;

  // Give `flat` on a level floor. Otherwise the rings follow the land.
  function place(pos: T.Vector3, side: T.Vector3, ahead: T.Vector3, flat?: number) {
    even = flat !== undefined;
    level = flat ?? 0;
    centre.copy(pos);
    up.copy(pos).normalize();
    for (let a = 0; a < spokes; a++)
      for (let q = 0; q < metres; q++) {
        const turn = (a * Math.PI * 2) / spokes,
          i = (a * metres + q) * 3;
        at.copy(pos)
          .addScaledVector(side, Math.cos(turn) * q)
          .addScaledVector(ahead, Math.sin(turn) * q)
          .normalize();
        at.toArray(axis, i);
        at.multiplyScalar(R + ground(at) + 0.03).toArray(land, i);
      }
    clear();
  }
  function ground(p: T.Vector3) {
    return even ? level : Math.max(0, height(p));
  }
  function clear() {
    radius.fill(-1);
  }
  // @frame-begin
  function send() {
    radius[next] = 0.9;
    next = (next + 1) % rings;
  }
  // True when a ring passes under somebody standing on the ground.
  function step(dt: number, pos: T.Vector3) {
    let caught = false;
    gap.copy(pos).sub(centre);
    const away = gap.addScaledVector(up, -gap.dot(up)).length();
    for (let r = 0; r < rings; r++) {
      if (radius[r] < 0) continue;
      radius[r] += dt * pace;
      if (radius[r] > far) {
        radius[r] = -1;
        continue;
      }
      if (radius[r] > 1.6 && radius[r] < far - 1.2 && Math.abs(away - radius[r]) < 0.42) {
        at.copy(pos).normalize();
        // The player's centre rides 0.83 m above their boots.
        if (pos.length() - R - ground(at) - 0.83 < tall * 0.72) caught = true;
      }
    }
    return caught;
  }
  function edge(n: number, a: number, r: number, h: number) {
    const q = Math.min(metres - 2, Math.max(0, Math.floor(r))),
      k = Math.min(1, Math.max(0, r - q)),
      i = (a * metres + q) * 3,
      j = i + 3;
    place3.setXYZ(
      n,
      land[i] + (land[j] - land[i]) * k + axis[i] * h,
      land[i + 1] + (land[j + 1] - land[i + 1]) * k + axis[i + 1] * h,
      land[i + 2] + (land[j + 2] - land[i + 2]) * k + axis[i + 2] * h,
    );
  }
  function frame(shown: boolean) {
    let live = false;
    for (let r = 0; r < rings; r++) if (radius[r] >= 0) live = true;
    mesh.visible = shown && live;
    if (!mesh.visible) return;
    for (let r = 0; r < rings; r++) {
      const s = Math.max(0, radius[r]),
        h = radius[r] < 0 ? 0 : tall * Math.min(1, s / 2.4) * Math.min(1, (far - s) / 2.6);
      for (let a = 0; a < spokes; a++) {
        const n = (r * spokes + a) * 3;
        edge(n, a, s + 0.34 * h, 0);
        edge(n + 1, a, s, h * (0.9 + 0.1 * Math.sin(a * 1.31 + s * 3)));
        edge(n + 2, a, Math.max(0, s - 1.1 * h), 0);
      }
    }
    place3.needsUpdate = true;
  }
  // @frame-end
  return {
    place,
    clear,
    send,
    step,
    frame,
    warmup(on: boolean) {
      mesh.visible = on;
    },
  };
}

import * as T from "three";
import { R } from "./world";
import type { Motion } from "./motion";
import type { Player } from "./sky";

// A fountain anchored to the place Drip left the sea. The curved upper lip
// follows the launch for a moment, then breaks away and falls back into place.
export function waterSpout(scene: T.Scene) {
  const levels = 20,
    sides = 18,
    capacity = (levels + 1) * sides;
  const positions = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage);
  const geo = new T.BufferGeometry(),
    index: number[] = [];
  geo.setAttribute("position", positions);
  geo.setAttribute("color", colors);
  for (let j = 0; j < levels; j++)
    for (let i = 0; i < sides; i++) {
      const a = j * sides + i,
        b = j * sides + ((i + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  geo.setIndex(index);
  const plume = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  );
  plume.frustumCulled = false;
  plume.renderOrder = 2;
  plume.visible = false;
  scene.add(plume);
  const foot = new T.Vector3(),
    top = new T.Vector3(),
    across = new T.Vector3();
  const slope = new T.Vector3(),
    side = new T.Vector3(),
    front = new T.Vector3(),
    v = new T.Vector3();
  const blue = new T.Color(0x129bfa),
    aquamarine = new T.Color(0x49f2ff),
    foam = new T.Color(0xf6ffff);
  const shade = new T.Color();
  const { smoothstep } = T.MathUtils;
  const release = 0.45,
    life = 0.94;
  let age = life;
  // @frame-begin
  function step(dt: number, m: Motion, p: Player, active: boolean) {
    if (!active || m.reduced || m.area !== "meadow") {
      age = life;
      return;
    }
    if (m.spouted) {
      age = 0;
      foot.copy(p.up);
      plume.position.copy(foot).multiplyScalar(R - 0.1);
      side.crossVectors(foot, p.forward).normalize();
    }
    if (age >= life) return;
    // A warp during the launch must never draw a string across the planet.
    if (foot.distanceToSquared(p.up) * R * R > 18 * 18) age = life;
    if (age <= release)
      top
        .copy(p.up)
        .multiplyScalar(R + p.altitude + 0.18)
        .sub(plume.position);
    age += dt;
  }
  function frame(dir: T.Vector3, alt: number) {
    plume.visible = age < life;
    if (!plume.visible) return;
    if (age < release)
      top
        .copy(dir)
        .multiplyScalar(R + alt + 0.18)
        .sub(plume.position);
    const fall = Math.max(0, age - release);
    const height = top.dot(foot) - 22 * fall * fall;
    if (height < 0.13) {
      plume.visible = false;
      return;
    }
    across
      .copy(top)
      .projectOnPlane(foot)
      .multiplyScalar(1 + fall * 0.54);
    if (across.lengthSq() > 0.04) side.crossVectors(foot, across).normalize();
    const fresh = 1 - smoothstep(age, release, life);
    const size = Math.min(1, height * 1.8) * Math.sqrt(fresh);
    for (let j = 0; j <= levels; j++) {
      const u = j / levels,
        base = (1 - u) ** 8,
        lip = u ** 7;
      slope
        .copy(foot)
        .multiplyScalar(height)
        .addScaledVector(across, 0.52 + 0.96 * u);
      front.crossVectors(side, slope).normalize();
      const width = size * (0.46 + 0.65 * base + 0.24 * lip + 0.08 * Math.sin(16 * u - 21 * age));
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * Math.PI) / sides;
        const turn = angle * 3 - u * 8 + age * 9;
        const crest = Math.cos(turn);
        const radius = width * (1 + 0.15 * crest + 0.095 * Math.sin(5 * angle + age * 6 + u * 5));
        const rise = (0.16 * Math.sin(5 * angle + age * 10) + 0.09 * crest) * (lip + base);
        v.copy(foot)
          .multiplyScalar(height * u + rise)
          .addScaledVector(across, u * (0.52 + 0.48 * u))
          .addScaledVector(side, radius * Math.cos(angle))
          .addScaledVector(front, radius * Math.sin(angle));
        const k = j * sides + i;
        positions.setXYZ(k, v.x, v.y, v.z);
        const streak = smoothstep(crest, 0.58, 0.99);
        const froth = Math.min(1, 0.97 * (base + lip) + 0.89 * streak);
        shade
          .copy(blue)
          .lerp(aquamarine, 0.5 + 0.34 * Math.cos(turn + 0.88))
          .lerp(foam, froth);
        colors.setXYZW(k, shade.r, shade.g, shade.b, fresh * (0.63 + 0.34 * froth));
      }
    }
    positions.needsUpdate = colors.needsUpdate = true;
  }
  // @frame-end
  return {
    step,
    frame,
    warmup(on: boolean) {
      plume.visible = on;
    },
  };
}

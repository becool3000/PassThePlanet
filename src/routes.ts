// Structures with gameplay significance live in the same coordinate charts
// as their triggers. Static scenery is built separately in coast and aletia.
import * as T from "three";
import { areaOf, gates, currents, vents, stars, point } from "./atlas";
import type { Area } from "./motion";
import type { Progress } from "./progress";
import { Paint, anchored, marker, clearView } from "./models";

const gold = 0xffbd3c,
  white = 0xfff5ce,
  blue = 0x2485b4,
  dark = 0x274161,
  half = Math.PI / 2;
const accent = [0x47f2ff, 0xffde7d, 0xff9d47];

function portal(i: number, reverse: boolean) {
  const q = gates[i],
    g = new T.Group(),
    p = new Paint(),
    l = new Paint();
  const pos = reverse ? q.dest : q.pos;
  const color = accent[i];
  const stone = [0x286a8b, 0x8262b2, 0x72506b][i],
    trim = [0x8febe0, 0xf8ded6, 0xf4c298][i];
  anchored(g, pos, reverse ? -0.54 : 0.42);
  p.add("arch", stone, 0, 1.75, 0, 1.42, 1.59, 1.86)
    .add("arch", trim, 0, 1.78, 0, 1.65, 1.75, 0.86)
    .add("column", stone, 0, -0.13, 0, 1.98, 0.39, 1.94)
    .add("ring", gold, 0, 0.07, 0, 1.38, 1.38, 0.78, half);
  for (const s of [-1, 1]) {
    p.add("column", stone, s * 1.48, 0.88, 0, 0.355, 2.29, 0.355)
      .add("roof", trim, s * 1.48, 0.39, 0, 0.64, 1.14, 0.64)
      .add("column", gold, s * 1.48, 0.93, 0, 0.404, 0.119, 0.404)
      .add("column", trim, s * 1.48, 1.81, 0, 0.438, 0.266, 0.438)
      .add("column", gold, s * 1.48, 1.62, 0, 0.391, 0.119, 0.391);
    for (const side of [-1, 1]) {
      p.add("leaf", gold, 0, 3.5, 0.21 * side, 0.56, 0.81, 0.33).add(
        "leaf",
        stone,
        0,
        3.5,
        0.32 * side,
        0.406,
        0.638,
        0.334,
      );
      l.add("leaf", color, 0, 3.51, 0.44 * side, 0.24, 0.4, 0.25);
    }
    if (i === 0) {
      for (let j = 0; j < 3; j++)
        p.add(
          "leaf",
          j % 2 ? 0xff976d : 0xff6d71,
          (1.67 + 0.25 * j) * s,
          0.46 + 0.19 * j,
          -0.18,
          0.18,
          0.84 - j * 0.055,
          0.208,
          -0.15,
          0,
          -s * (0.11 + j * 0.23),
        );
    } else if (i === 1) {
      for (let j = 0; j < 3; j++)
        p.add(
          "bead",
          j % 2 ? 0xffe4ba : white,
          (1.73 + j * 0.16) * s,
          1.68 + j * 0.32,
          0,
          0.72 + 0.12 * j,
          0.24,
          0.25,
          0,
          0,
          s * (0.27 + j * 0.24),
        );
    } else {
      for (let j = 0; j < 3; j++)
        p.add(
          "leaf",
          j % 2 ? 0x99e4d5 : 0xf9ae94,
          (1.81 + j * 0.28) * s,
          0.42 + j * 0.22,
          0,
          0.279,
          1.25 - j * 0.18,
          0.267,
          0,
          0,
          -s * (0.41 + 0.09 * j),
        );
    }
  }
  const swirl = new Paint();
  swirl.add("ring", color, 0, 0, 0, 1.06);
  for (let j = 0; j < 7; j++) {
    const a = (j * Math.PI * 2) / 7;
    swirl.add("leaf", white, Math.cos(a) * 0.91, Math.sin(a) * 0.91, 0, 0.09, 0.246, 0.122, 0, 0, a - 0.25);
  }
  const open = swirl.bake("glow");
  open.position.y = 1.49;
  const lock = new Paint()
    .add("box", gold, 0, 1.35, 0, 0.71, 0.59, 0.32)
    .add("band", gold, 0, 1.67, 0, 0.214, 0.288, 0.29)
    .add("leaf", dark, 0, 1.4, 0, 0.106, 0.16, 0.293)
    .bake();
  g.add(p.bake(), l.bake("glow"), lock, open);
  return { g, lock, open, id: q.id, area: reverse ? "meadow" : areaOf(q.region) };
}

function current(pos: T.Vector3, i: number) {
  const g = new T.Group(),
    p = new Paint();
  anchored(g, pos);
  g.rotateX(i === 0 ? -0.78 : i === 1 ? -0.55 : -0.1);
  p.add("ring", gold, 0, 0, 0, 2.08).add("ring", 0xffffac, 0, 0, 0, 1.94, 1.94, 0.36);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    p.add("leaf", j % 2 ? gold : 0xfffce3, Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0, 0.38, 0.23, 0.2, 0, 0, a);
  }
  const light = new Paint().add("ring", 0x63fff2, 0, 0, 0, 2.02).bake("glow");
  const hoop = p.bake("glow");
  const n = marker(String(i + 1), "#ffe586", 0.86);
  n.position.y = 2.82;
  g.add(hoop, light, n);
  return { g, n, hoop, light };
}
function createWind() {
  const group = new T.Group(),
    p = new Paint();
  p.add("ring", 0xffbb46, 0, 0.13, 0, 1.53, 1.53, 1.14, half);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    p.add("leaf", white, Math.cos(a) * 1.48, 0.19, Math.sin(a) * 1.48, 0.31, 0.09, 0.12, 0, -a);
  }
  const mat = clearView(
    new T.MeshBasicMaterial({ color: 0xe5ffff, transparent: true, opacity: 0.66, depthWrite: false }),
  );
  const pts = [];
  for (let j = 0; j <= 28; j++) {
    const a = j * 0.294,
      r = 1.15 + 0.396 * Math.sin(a * 0.94);
    pts.push(new T.Vector3(Math.sin(a) * r, 0.06 + j * 0.216, Math.cos(a) * r));
  }
  const ribbon = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 44, 0.037, 5), mat);
  const pearly = new Paint();
  for (let i = 0; i < 7; i++)
    pearly.add(
      "leaf",
      i % 2 ? 0x98eada : 0xfff8bf,
      0.88 * Math.cos(i * 2.3),
      0.45 + i * 0.867,
      0.88 * Math.sin(i * 2.3),
      0.051,
      0.228,
      0.083,
      0,
      0,
      i,
    );
  const wind = new T.Group(),
    other = ribbon.clone();
  other.rotation.y = Math.PI;
  other.scale.set(1.29, 1.31, 1.29);
  wind.add(ribbon, other, pearly.bake("glow"));
  group.add(p.bake(), wind);
  return group;
}

export function routes(scene: T.Scene, progress: Progress) {
  const doors = gates.flatMap((_, i) => [portal(i, false), portal(i, true)]);
  const hoops = currents.map(current);
  const whirlwind = createWind();
  const air = vents.map((pos) => {
    const g = whirlwind.clone();
    anchored(g, pos);
    return g;
  });
  const starLights = stars.map((pos) => {
    const g = new T.Group(),
      p = new Paint();
    p.add("orb", 0xfff8a0, 0, 0, 0, 0.426, 0.426, 0.2);
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5;
      p.add("leaf", 0xffb429, 0.41 * Math.sin(a), 0.41 * Math.cos(a), 0, 0.26, 0.43, 0.161, 0, 0, -a);
    }
    p.add("ring", white, 0, 0, 0, 0.86);
    g.add(p.bake("glow"));
    anchored(g, pos);
    return g;
  });
  const ribbon = new T.Group();
  anchored(ribbon, point("sky", -18, 12), -1.18);
  const p = new Paint();
  for (const s of [-1, 1])
    p.add("column", blue, s * 2, 1.25, 0, 0.106, 2.56, 0.106)
      .add("bead", gold, s * 2, 2.73, 0, 0.202)
      .add("box", 0xffcd56, s * 1.61, 1.79, 0, 0.78, 0.41, 0.1);
  const tape = new Paint();
  tape.add("box", 0xed4261, 0, 1.83, 0, 3.25, 0.35, 0.071);
  for (let j = -4; j < 5; j++) tape.add("leaf", white, j * 0.348, 1.83, 0, 0.112, 0.132, 0.123);
  const finish = tape.bake();
  ribbon.add(p.bake(), finish);
  for (const o of [...doors, ...hoops]) scene.add(o.g);
  scene.add(...air, ...starLights, ribbon);

  // @frame-begin
  function frame(t: number, area: Area | "hidden", pos: T.Vector3, rings: number, found: number) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      d.g.visible = d.area === area && d.g.position.distanceToSquared(pos) < 62 ** 2;
      if (!d.g.visible) continue;
      d.open.visible = !!progress.owned[d.id];
      d.lock.visible = !d.open.visible;
      d.open.rotation.z = t * 0.63;
    }
    for (let i = 0; i < hoops.length; i++) {
      const o = hoops[i];
      o.g.visible = area === "meadow" && o.g.position.distanceToSquared(pos) < 40 * 40;
      o.hoop.visible = i >= rings && !progress.found.has("rings");
      o.n.visible = o.hoop.visible && i === rings;
      o.light.visible = !o.hoop.visible;
      o.hoop.rotation.z = t * 0.18;
      o.n.position.y = 2.85 + Math.sin(t * 3) * 0.11;
    }
    for (let i = 0; i < air.length; i++) {
      const o = air[i];
      o.visible = area === (i === 0 ? "sky" : "meadow") && o.position.distanceToSquared(pos) < 50 * 50;
      o.children[1].rotation.y = t * 1.54;
    }
    for (let i = 0; i < starLights.length; i++) {
      const o = starLights[i];
      o.visible = area === "sky" && !(found & (1 << i)) && !progress.found.has("star");
      o.children[0].rotation.y = t * 2.3;
      o.children[0].position.y = 0.15 * Math.sin(t * 3 + i);
    }
    ribbon.visible = area === "sky";
    finish.visible = !progress.found.has("race");
  }
  // @frame-end
  function warmup(on: boolean) {
    for (const d of doors) d.g.visible = d.open.visible = d.lock.visible = on;
    for (const o of hoops) o.g.visible = o.n.visible = o.hoop.visible = o.light.visible = on;
    for (const o of [...air, ...starLights, ribbon, finish]) o.visible = on;
  }
  return { frame, warmup };
}

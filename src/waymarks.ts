import * as T from "three";
import { type Climate } from "./climate";
import { Paint, clearView } from "./models";
import { milestones } from "./roads";
import type { Motion } from "./motion";
import { play } from "./audio";

const gold = 0xffbd31,
  milk = 0xfff4bd,
  ink = 0x163555,
  rose = 0xff5468,
  blue = 0x149acb;
const colours: Record<Climate, number> = {
  sea: 0x15ddd2,
  meadow: 0xffb029,
  highlands: 0xe53552,
  copper: 0xff9d44,
  forest: 0x90d246,
  fire: 0xff602b,
  ice: 0x80ecff,
  star: 0xb784ff,
  picnic: 0xe75b76,
  bells: 0xfaca37,
  morning: 0xff886d,
  whistle: 0x1acba9,
};

function chime(zone: Climate) {
  const p = new Paint(),
    hue = colours[zone];
  p.add("stone", ink, 0, 0, 0, 0.569, 0.457, 0.497)
    .add("stick", 0x74394a, 0, 0.888, 0, 0.117, 2.44, 0.117)
    .add("barrel", gold, 0, 0.54, 0, 0.175, 0.272, 0.175)
    .add("tile", ink, 0, 1.934, 0, 0.722, 0.656, 0.592)
    .add("tile", hue, 0, 1.936, 0, 0.761, 0.501, 0.618)
    .add("roof", 0x284366, 0, 2.347, 0, 0.583, 0.318, 0.544)
    .add("bead", gold, 0, 2.573, 0, 0.139);
  for (const s of [-1, 1]) {
    p.add("leaf", milk, 0, 1.941, 0.325 * s, 0.173, 0.232, 0.05)
      .rod(gold, [0, 1.613, 0], [0, 1.314, s * 0.636], 0.055)
      .add("bud", hue, 0, 1.153, s * 0.65, 0.111, 0.286, 0.106, -s * 0.34);
  }
  if (zone === "forest")
    for (const s of [-1, 1]) p.add("plume", hue, 0.211 * s, 2.671, 0, 0.138, 0.317, 0.101, 0, 0, -0.983 * s);
  else if (zone === "ice" || zone === "star") p.add("leaf", hue, 0, 2.966, 0, 0.193, 0.364, 0.193);
  else if (zone === "fire") p.add("plume", 0xff5817, 0, 2.803, 0, 0.214, 0.324, 0.181, 0, 0, 0.19);
  else
    p.rod(gold, [0, 2.57, 0], [0, 3.21, 0], 0.04).add(
      "leaf",
      hue,
      -0.5,
      2.94,
      0,
      0.634,
      0.223,
      0.074,
      0,
      0,
      0.113,
    );
  const mesh = p.bake("soft");
  mesh.material = clearView(mesh.material.clone());
  return mesh;
}
function tideGate() {
  const p = new Paint();
  // Level water is the centreline. Swimmers and skaters go through the
  // same ring from either side. A pair of bright fins shows the opening.
  for (const s of [-1, 1]) {
    const x = s * 2.68;
    p.add("barrel", ink, x, 0.251, 0, 0.466, 0.988, 0.466)
      .add("column", rose, x, 0.29, 0, 0.472, 0.247, 0.472)
      .add("cap", gold, x, 0.807, 0, 0.546, 0.359, 0.546)
      .add("plume", blue, x * 1.04, 1.305, 0, 0.33, 0.75, 0.22, 0, 0, -s * 0.27)
      .add("bead", milk, x * 1.094, 1.89, 0, 0.192);
  }
  p.add("arch", 0x25d5e2, 0, 0.42, 0, 2.657, 2.737, 1.211)
    .add("arch", milk, 0, 0.42, 0, 2.352, 2.43, 1.079)
    .add("leaf", gold, 0, 3.122, 0, 0.338, 0.499, 0.417);
  return p.bake("satin");
}
export function waymarks(scene: T.Scene) {
  const old = new Map<Climate, T.Mesh>(),
    gate = tideGate(),
    v = new T.Vector3();
  const objects = milestones.map(({ pos, forward, zone, speed }) => {
    if (!speed && !old.has(zone)) old.set(zone, chime(zone));
    const mesh = (speed ? gate : old.get(zone)!).clone();
    const up = pos.clone().normalize(),
      dir = forward.clone().projectOnPlane(up).normalize();
    mesh.position.copy(pos);
    mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v.crossVectors(up, dir), up, dir));
    scene.add(mesh);
    return mesh;
  });
  const gates = milestones.filter((g) => g.speed);
  let last: T.Vector3 | null = null;
  // @frame-begin
  function step(m: Motion, pos: T.Vector3) {
    if (last && last.distanceToSquared(pos) > 25) last = null;
    if (last || (!m.floating && !m.skimming && !m.swimming && !m.skating)) return;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g.pos.distanceToSquared(pos) > 5.2 || Math.abs(m.horizontal.dot(g.forward)) < 1.8) continue;
      m.current = 1.78;
      last = g.pos;
      play("jet");
      break;
    }
  }
  function frame(time: number, active: boolean, pos: T.Vector3) {
    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i],
        g = milestones[i];
      obj.visible = active && g.pos.distanceToSquared(pos) < 74 * 74;
      if (obj.visible && g.wet)
        obj.position.copy(g.pos).setLength(g.pos.length() + Math.sin(time * 2.51 + i) * 0.136);
    }
  }
  // @frame-end
  return { step, frame };
}

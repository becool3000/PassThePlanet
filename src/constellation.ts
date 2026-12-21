// A Wingdian star chart and its Aletian reflection share their bearings.
// The foot is a votive carving. The three living Guardians still move freely.
import * as T from "three";
import { anchored, Paint } from "./models";
import { footBase, footYaw, idol, listeningStone, skyChart, starSites, toeChest } from "./atlas";
import { beat } from "./trials";
import type { Progress } from "./progress";
import type { Area } from "./motion";

const gold = 0xffbd49,
  ice = 0x95fbff,
  blue = 0x35608d,
  ink = 0x112e52,
  stone = 0x537d9f;
const signs = [-1, 1],
  half = Math.PI / 2;

function chart(reflected: boolean) {
  const root = new T.Group(),
    disc = new Paint(),
    marks = new Paint();
  const y = reflected ? 1 : -1;
  disc
    .add("column", ink, 0, 0, 0, 2.314, 0.16, 2.314, half)
    .add("ring", gold, 0, 0, 0.08, 2.32, 2.32, 1.38)
    .add("ring", blue, 0, 0, 0.09, 2.16, 2.16, 0.45)
    .add("ring", blue, 0, 0, 0.09, 1.16, 1.16, 0.38);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16,
      r = i % 8 ? 0.065 : 0.13;
    marks.add(
      "leaf",
      i % 8 ? 0x638fc1 : gold,
      2.156 * Math.sin(a),
      2.156 * Math.cos(a),
      0.13,
      0.04,
      r,
      0.04,
      0,
      0,
      -a,
    );
  }
  marks
    .add("leaf", gold, 0, -2.34 * y, 0.12, 0.156, 0.293, 0.09)
    .add("ring", gold, 0, 0, 0.14, 0.158, 0.158, 0.6)
    .add("bead", gold, 0, 0, 0.14, 0.072);
  const points = starSites.map(([x, z]) => [x * 0.071, z * y * 0.071, 0.13] as [number, number, number]);
  const lights = points.map(([x, v, z], i) => {
    const n = points[(i + 1) % 3];
    disc.rod(blue, [x, v, z], n, 0.038);
    marks.add("ring", 0x85d1ef, x, v, 0.18, 0.323, 0.323, 0.69);
    const p = new Paint(),
      links = new Paint();
    links.rod(reflected ? ice : gold, [x, v, z + 0.032], [n[0], n[1], n[2] + 0.032], 0.022);
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4;
      p.add("leaf", gold, 0.139 * Math.sin(a), 0.139 * Math.cos(a), 0, 0.104, 0.169, 0.064, 0, 0, -a);
    }
    p.add("bead", 0xfff1bc, 0, 0, 0.04, 0.155, 0.155, 0.1);
    const star = p.bake("glow"),
      line = links.bake("glow");
    star.position.set(x, v, 0.232);
    root.add(star, line);
    return { star, line };
  });
  root.add(disc.bake("flat"), marks.bake("glow"));
  // @frame-begin
  function show(mask: number, t: number) {
    for (let i = 0; i < lights.length; i++) {
      const { star, line } = lights[i];
      star.visible = !!(mask & (1 << i));
      line.visible = star.visible && !!(mask & (1 << ((i + 1) % 3)));
      if (star.visible) star.scale.setScalar(1 + 0.092 * Math.sin(t * 3.6 - i));
    }
  }
  // @frame-end
  return { root, show };
}

function skyDial() {
  const g = anchored(new T.Group(), skyChart.pos),
    base = new Paint(),
    dial = chart(false);
  base
    .add("column", ink, 0, 0.14, 0, 1.16, 0.28, 1.16)
    .add("column", gold, 0, 0.28, 0, 1.09, 0.125, 1.09)
    .add("roof", blue, 0, 0.76, 0, 0.83, 0.97, 0.83);
  for (const s of signs) {
    base
      .add("arch", gold, 1.71 * s, 1.96, -0.24, 0.94, 0.96, 0.72, 0, 0, s * 0.643)
      .add("leaf", 0xffe9be, 2.66 * s, 2.67, -0.24, 0.145, 0.446, 0.14, 0, 0, -s * 0.43);
    for (let i = 0; i < 3; i++) {
      base.add(
        "leaf",
        0xceebff,
        (1.986 + 0.212 * i) * s,
        2.261 + 0.358 * i,
        -0.49,
        0.32,
        1.314,
        0.27,
        0,
        0,
        -s * 1.24,
      );
    }
  }
  dial.root.position.y = 3.29;
  g.add(base.bake("enamel"), dial.root);
  return { g, dial };
}

function votive() {
  const g = anchored(new T.Group(), footBase, footYaw),
    p = new Paint();
  p.add("rock", 0xb4b0ae, 0, 1.11, -3.58, 5.225, 3.25, 4.68)
    .add("rock", 0x7c9499, 0, 3.34, -4.94, 3.145, 5.9, 3.113)
    .add("column", 0xd79842, 0, 3.425, -4.914, 3.51, 0.659, 3.418)
    .add("rock", 0x5c7f87, 0.16, -3.16, 0.385, 5.25, 3.523, 4.632)
    .add("rock", 0x526d77, -1.786, -2.019, -0.91, 3.863, 2.283, 4.156)
    .add("rock", 0x4a8182, 1.859, -2.754, 0.271, 3.007, 2.698, 3.035)
    .add("column", 0x789092, 0.65, -0.28, 2.54, 0.99, 1.4, 0.99)
    .add("column", gold, 0.65, 0.35, 2.54, 1.034, 0.138, 1.034);
  for (let i = 0; i < 5; i++) {
    const x = -3.81 + i * 1.743 + (i > 2 ? 0.624 : 0),
      z = 0.513 + 0.412 * i;
    p.add(
      "rock",
      0xd1c5a7,
      x,
      0.671,
      z,
      0.84 + i * 0.122,
      1.16 + i * 0.197,
      1.566 + i * 0.058,
      -0.17,
      0.03 * i,
      -0.04 * i,
    ).add("orb", 0xefe1be, x, 1.301 + 0.142 * i, z + 0.681, 0.454 + i * 0.064, 0.22, 0.709, 0.298);
  }
  g.add(p.bake("flat"));
  const chest = new Paint();
  chest
    .add("box", 0xb03e35, 0, 0.356, 0, 1.29, 0.676, 0.878)
    .add("column", 0xee6645, 0, 0.638, 0, 0.433, 1.303, 0.435, 0, 0, half);
  for (const s of signs) {
    chest
      .add("box", gold, s * 0.456, 0.365, 0, 0.113, 0.71, 0.949)
      .add("column", gold, s * 0.456, 0.665, 0, 0.472, 0.124, 0.468, 0, 0, half)
      .add("box", ink, 0, 0.603, s * 0.449, 1.339, 0.083, 0.062)
      .add("box", gold, 0, 0.611, s * 0.473, 0.345, 0.364, 0.074)
      .add("leaf", ink, 0, 0.611, s * 0.525, 0.074, 0.125, 0.064);
  }
  const box = chest.bake("enamel"),
    glint = new Paint()
      .add("leaf", 0xffeb9b, 0, 0, 0, 0.203, 0.471, 0.154)
      .add("leaf", ice, 0, 0, 0, 0.393, 0.145, 0.167)
      .bake("glow");
  box.position.copy(g.worldToLocal(toeChest.clone()));
  box.rotation.y = -0.39;
  box.add(glint);
  g.add(box);
  return { g, box, glint };
}

function statue() {
  const g = anchored(new T.Group(), idol),
    body = new Paint(),
    face = new Paint(),
    eyes = new Paint();
  body
    .add("rock", 0x396281, 0, 0.5, 0, 1.802, 1.19, 1.782)
    .add("roof", stone, 0, 2.19, 0, 1.342, 2.765, 1.28)
    .add("column", gold, 0, 3.386, 0, 0.738, 0.11, 0.738);
  face
    .add("rock", 0x92b8c3, 0, 0.06, 0, 1.45, 1.286, 1.265)
    .add("ring", gold, 0, 1.518, 0, 1.087, 1.087, 1.125, half)
    .add("leaf", gold, 0, 0.104, 1.18, 0.178, 0.309, 0.236);
  for (const s of signs) {
    face
      .add("bead", ink, 0.439 * s, 0.195, 1.067, 0.185, 0.287, 0.119)
      .add("leaf", stone, 1.446 * s, 0.256, 0, 1.014, 0.462, 0.312, 0, 0, s * 0.72)
      .add("bead", 0x39948b, 0.542 * s, 0.983, 0.026, 0.792, 0.478, 0.884);
    eyes.add("bead", ice, 0.439 * s, 0.205, 1.117, 0.119, 0.185, 0.11);
  }
  const head = face.bake("flat"),
    gaze = eyes.bake("glow");
  head.position.y = 4.12;
  head.add(gaze);
  const dial = chart(true);
  dial.root.position.set(0.45, 7.44, 0.22);
  dial.root.rotation.y = 0.52;
  g.add(body.bake("flat"), head, dial.root);
  const target = g.worldToLocal(toeChest.clone()).sub(head.position);
  const yaw = Math.atan2(target.x, target.z);
  const tilt = -Math.atan2(target.y, Math.hypot(target.x, target.z));
  // A line of bubbles climbs from the moving carving to the chest.
  const bubbles = new Paint(),
    end = target.add(head.position);
  for (let i = 0; i < 9; i++) {
    const t = 0.208 + 0.079 * i;
    bubbles.add(
      "bead",
      i % 2 ? ice : gold,
      t * end.x,
      4.12 + t * (end.y - 4.12),
      t * end.z,
      0.055 + (i % 3) * 0.019,
    );
  }
  const trail = bubbles.bake("glow");
  g.add(trail);
  return { g, dial, head, gaze, yaw, tilt, trail };
}

export function starCharts(scene: T.Scene, progress: Progress) {
  const sky = skyDial(),
    foot = votive(),
    stone = statue();
  scene.add(sky.g, foot.g, stone.g);
  let awake = false,
    elapsed = 0;
  function revealed() {
    return awake || progress.found.has("statue");
  }
  function location() {
    return revealed() ? toeChest : listeningStone.pos;
  }
  // @frame-begin
  function listen(pos: T.Vector3) {
    if (revealed() || (pos.distanceToSquared(idol) > 5.9 ** 2 && pos.distanceToSquared(listeningStone.pos) > 11))
      return false;
    awake = true;
    return true;
  }
  function frame(dt: number, time: number, area: Area | "hidden", pos: T.Vector3) {
    const t = progress.data.reduced ? 0 : time;
    sky.g.visible = area === "sky";
    if (sky.g.visible) sky.dial.show(progress.found.has("star") ? 7 : progress.data.stars, t);
    stone.g.visible = foot.g.visible = area === "meadow" && pos.distanceToSquared(idol) < 38 ** 2;
    if (!stone.g.visible) return -1;
    const found = progress.found.has("statue");
    const known = awake || found;
    let note = -1;
    if (known && elapsed < 3 * beat) {
      const prior = elapsed === 0 ? -1 : Math.floor(elapsed / beat);
      elapsed = found ? 3 * beat : Math.min(3 * beat, elapsed + dt);
      if (!found && elapsed > 0 && elapsed < 3 * beat && Math.floor(elapsed / beat) > prior)
        note = Math.floor(elapsed / beat);
    }
    const turn = known && progress.data.reduced ? 1 : T.MathUtils.smoothstep(elapsed, 0, beat * 1.4);
    stone.head.rotation.set(stone.tilt * turn, T.MathUtils.lerp(0.864, stone.yaw, turn), 0, "YXZ");
    stone.gaze.visible = known;
    stone.dial.root.visible = known;
    stone.trail.visible = foot.box.visible = known && !found;
    if (!known) return -1;
    stone.trail.position.y = 0.152 * Math.sin(t * 3);
    foot.glint.position.y = 1.68 + 0.136 * Math.sin(t * 3);
    stone.dial.root.scale.setScalar(0.24 + 0.519 * turn);
    stone.dial.show(elapsed >= 2 * beat ? 7 : elapsed >= beat ? 3 : 1, t);
    return note;
  }
  // @frame-end
  function warmup(on: boolean) {
    sky.g.visible = foot.g.visible = stone.g.visible = foot.box.visible = on;
    stone.dial.root.visible = stone.trail.visible = stone.gaze.visible = on;
    sky.dial.show(7, 0);
    stone.dial.show(7, 0);
  }
  return { location, revealed, listen, frame, warmup };
}

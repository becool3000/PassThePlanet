// The racing flags, drum and print are landmarks in the existing scenes.
// Animation changes only local transforms on prebuilt pieces.
import * as T from "three";
import { Paint, anchored, marker } from "./models";
import { point, launchFlag, wingGates, printSite, templeSeals } from "./atlas";
import { CONFIG } from "./config";
import type { Choir, WingRun, Footprint } from "./trials";

const gold = CONFIG.city.gateColor,
  cream = 0xfff6d9,
  ink = 0x203552,
  coral = 0xff5839;
const half = Math.PI / 2;

function flag() {
  const pole = new Paint();
  pole
    .add("column", ink, 0, 1.26, 0, 0.071, 2.52, 0.071)
    .add("bead", gold, 0, 2.58, 0, 0.153)
    .add("column", gold, 0, 0.16, 0, 0.21, 0.32, 0.21);
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 5; x++) {
      pole.add(
        "box",
        (x + y) % 2 ? ink : cream,
        0.128 + x * 0.229,
        2.31 - y * 0.229,
        0.065 * Math.sin(x * 1.6),
        0.24,
        0.233,
        0.123,
      );
    }
  return pole.bake("flat");
}

function course() {
  const start = anchored(new T.Group(), launchFlag, Math.PI);
  const strip = new Paint();
  for (let x = 0; x < 12; x++)
    for (let z = 0; z < 2; z++) {
      strip.add("box", (x + z) % 2 ? ink : cream, (x - 5.5) * 0.26, 0.047, -z * 0.26, 0.26, 0.055, 0.26);
    }
  for (const side of [-1, 1]) {
    const banner = flag();
    banner.position.x = side * 1.81;
    banner.scale.x = side;
    start.add(banner);
    for (let i = 0; i < 2; i++)
      strip.add("box", coral, side * 0.32, 0.089, -1.32 - i * 0.84, 1, 0.06, 0.25, 0, -side * 0.53);
  }
  start.add(strip.bake("flat"));
  const fence = new Paint()
    .add("ring", ink, 0, 0, 0, 1.91, 1.91, 0.97)
    .add("ring", gold, 0, 0, 0, 1.767, 1.767, 0.99);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      fence.add("orb", gold, s * 2.005, i * 0.24 - 0.125, 0, 0.426, 0.203, 0.208, 0, 0, s * 0.39);
      fence.add(
        "orb",
        i === 1 ? 0xc0eeff : cream,
        s * (2.14 + i * 0.18),
        i * 0.32 - 0.16,
        0,
        0.58 + i * 0.078,
        0.171,
        0.113,
        0,
        0,
        s * 0.415,
      );
    }
    fence.add("leaf", coral, s * 1.88, 0.235, -0.107, 0.335, 0.409, 0.213);
    for (let i = 0; i < 5; i++) {
      const a = i * 0.48 - 0.96;
      fence.add("bead", cream, s * 1.855 * Math.cos(a), 1.855 * Math.sin(a), -0.096, 0.083);
    }
  }
  const rim = fence.bake("enamel");
  const glow = new Paint().add("ring", 0xfffeaa, 0, 0, 0, 1.626, 1.626, 0.62).bake("glow");
  const gates = wingGates.map((pos, i) => {
    const root = anchored(new T.Group(), pos, i === 2 ? 0.33 : 0);
    const number = marker(String(i + 1), "#fff29c", 0.88),
      shine = glow.clone();
    number.position.y = 2.5;
    root.add(rim.clone(), shine, number);
    return { root, shine, number };
  });
  return { start, gates };
}

function drum() {
  const root = anchored(new T.Group(), point("cave", 0, 0), 1.31);
  root.position.copy(templeSeals[2].pos);
  const face = new Paint()
    .add("column", ink, 0, 0.06, 0, 1.49, 0.17, 1.49)
    .add("column", 0x764747, 0, 0.115, 0, 1.39, 0.12, 1.39)
    .add("ring", gold, 0, 0.184, 0, 1.36, 1.36, 0.7, half)
    .add("ring", 0xffb25a, 0, 0.19, 0, 0.98, 0.98, 0.41, half);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    face.add("bead", cream, 1.16 * Math.cos(a), 0.18, 1.16 * Math.sin(a), 0.094, 0.046, 0.094);
  }
  for (const x of [-1, 1]) face.add("box", cream, x * 0.235, 0.179, 0, 0.17, 0.043, 0.74, 0, x * 0.79);
  const beat = new Paint().add("ring", 0x5dffff, 0, 0, 0, 1, 1, 0.82, half).bake("glow");
  const lamps = new Paint()
    .add("arch", ink, 0, 0.31, 1.74, 2.19, 2.16, 0.62)
    .add("arch", gold, 0, 0.31, 1.636, 2.158, 2.16, 0.28);
  for (const s of [-1, 1])
    lamps
      .add("column", ink, s * 2.18, 0.28, 1.74, 0.243, 0.66, 0.243)
      .add("ring", gold, s * 2.18, 0.47, 1.74, 0.26, 0.26, 0.54, half);
  const lights = [-1, 0, 1].map((i) => {
    const x = i * 1.79,
      z = 1.704,
      y = i ? 1.52 : 2.52;
    lamps
      .add("bead", ink, x, y, z, 0.45)
      .add("band", gold, x, y, z, 0.474, 0.474, 0.46)
      .add("roof", gold, x, y + 0.434, z, 0.282, 0.16, 0.282);
    const jewel = new Paint()
      .add("leaf", [0xff6366, 0x53edff, 0xffc63b][i + 1], 0, 0, 0, 0.344, 0.395, 0.302)
      .bake("glow");
    jewel.position.set(x, y, z - 0.394);
    root.add(jewel);
    return jewel;
  });
  beat.position.y = 0.25;
  const sign = marker("♪", "#ffcf7a", 0.83);
  sign.position.set(0, 3.37, 1.64);
  root.add(face.bake(), lamps.bake(), beat, sign);
  return { root, lights, beat, sign };
}

function footprint() {
  const root = anchored(new T.Group(), printSite.pos, 0.4);
  const dirt = new Paint().add("rock", 0x945944, 0, 0.064, 0, 0.91, 0.181, 1.37);
  for (let i = 0; i < 4; i++)
    dirt.add("rock", 0x945944, i * 0.38 - 0.53, 0.094, -1.26 + 0.086 * i, 0.254 - i * 0.014, 0.13, 0.25);
  const shoe = new Paint();
  for (let i = 0; i < 2; i++) {
    const y = 0.13 + i * 0.15,
      w = 0.902 - i * 0.061;
    shoe.add("orb", i ? 0xf5bd66 : 0x6e3f27, 0, y, 0, w, 0.17, w * 1.72);
  }
  shoe
    .add("arch", 0x3880a8, 0, 0.27, -0.45, 0.768, 0.454, 1.285)
    .add("arch", 0xffcc52, 0, 0.27, -0.45, 0.798, 0.494, 0.46)
    .add("leaf", 0x3880a8, 0, 0.762, -0.45, 0.194, 0.123, 0.226);
  for (const s of [-1, 1]) shoe.add("bead", gold, s * 0.776, 0.34, -0.45, 0.16, 0.16, 0.184);
  const prize = shoe.bake("enamel"),
    stake = flag(),
    mark = marker("?", "#ffda78", 0.9);
  stake.position.set(-1.02, 0, -0.25);
  stake.scale.setScalar(0.72);
  mark.position.y = 2.04;
  const track = dirt.bake("flat");
  root.add(track, mark, prize, stake);
  return { root, track, mark, prize, stake };
}

export function trialModels(scene: T.Scene) {
  const { start, gates } = course(),
    pad = drum(),
    print = footprint();
  const air = new T.Group();
  air.add(start, ...gates.map((g) => g.root));
  scene.add(air, pad.root, print.root);
  const live = { air: true, rock: true, print: true };
  // @frame-begin
  function frame(area: string, time: number, flight: WingRun, song: Choir, steps: Footprint, reduced: boolean) {
    air.visible = area === "sky" && live.air && !flight.complete;
    if (air.visible)
      for (let i = 0; i < gates.length; i++) {
        const g = gates[i];
        g.root.visible = i >= flight.cleared;
        g.number.visible = i === flight.cleared;
        g.shine.visible = g.number.visible;
        if (g.shine.visible) g.shine.scale.setScalar(reduced ? 1 : 0.973 + 0.032 * Math.sin(time * 5));
      }
    print.root.visible = area === "meadow" && live.print;
    if (print.root.visible) {
      print.prize.visible = steps.complete;
      print.stake.visible = steps.marked;
      print.mark.visible = !steps.marked || steps.complete;
    }
    pad.root.visible = area === "cave" && live.rock;
    if (!pad.root.visible) return;
    pad.sign.visible = !song.active;
    pad.beat.visible = song.active;
    if (song.active) pad.beat.scale.setScalar(reduced ? 1 : 1.53 - 0.57 * song.phase);
    for (let i = 0; i < 3; i++) {
      const lit = i < song.hits;
      const ringing = i === song.hits && song.active && song.open;
      pad.lights[i].visible = lit || ringing;
      pad.lights[i].scale.setScalar(ringing && !reduced ? 1.38 : 1);
    }
  }
  // @frame-end
  function warmup(on: boolean) {
    air.visible = pad.root.visible = print.root.visible = on;
  }
  return { frame, warmup, live };
}

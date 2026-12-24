// A distinct skyline for each of the four distant beacons. Local +Z faces
// the crescent of gems. Leave the middle free for arrivals and the offering.
import * as T from "three";
import { beacons } from "./atlas";
import { Paint, anchored, hard } from "./models";
import type { Progress } from "./progress";

const ivory = 0xffedc2,
  gold = 0xffb83e,
  ink = 0x273455,
  rose = 0xea5359,
  tea = 0x119f93,
  pine = 0x19856b,
  cedar = 0xab593a,
  navy = 0x454a99,
  half = Math.PI / 2;
const signs = [-1, 1];

function picnic(p: Paint, g: T.Group) {
  // A house big enough for one tea lover, small enough to pour.
  p.add("orb", tea, 0, 1.57, -3.03, 2.45, 2.02, 1.98)
    .add("column", pine, 0, 0.26, -3.03, 1.87, 0.47, 1.54)
    .add("column", gold, 0, 3.22, -3.03, 1.62, 0.21, 1.37)
    .add("orb", ivory, 0, 3.53, -3.03, 1.53, 0.47, 1.28)
    .add("bead", rose, 0, 4.15, -3.03, 0.46)
    .add("band", tea, 2.22, 1.86, -3.1, 1.35, 1.44, 2.12)
    .rod(tea, [-1.59, 1.14, -3.07], [-3.35, 1.7, -3.07], 0.61)
    .rod(tea, [-3.18, 1.51, -3.07], [-3.98, 3.42, -3.07], 0.43)
    .add("column", gold, -3.99, 3.42, -3.07, 0.61, 0.19, 0.6, 0, 0, 0.38)
    .add("column", ink, -4.04, 3.52, -3.07, 0.43, 0.06, 0.43, 0, 0, 0.38)
    .add("orb", ink, 0, 0.61, -1.46, 0.699, 1.1, 0.52);
  for (const s of signs)
    p.add("bead", gold, 1.11 * s, 1.94, -1.42, 0.38, 0.39, 0.24).add(
      "bead",
      0x78ebfb,
      1.11 * s,
      1.96,
      -1.36,
      0.31,
      0.32,
      0.244,
    );
  // The host, a chequered rug and two cups.
  p.add("orb", 0xffbd72, -1.43, 0.75, 1.15, 0.54, 0.75, 0.52)
    .add("column", rose, -1.43, 1.4, 1.15, 0.9, 0.09, 0.87)
    .add("spire", rose, -1.43, 1.72, 1.15, 0.64, 0.67, 0.64)
    .add("bead", tea, -1.21, 0.327, 1.98, 0.392);
  for (const s of signs) p.add("bead", ink, -1.43 + s * 0.182, 0.943, 1.648, 0.074, 0.11, 0.057);
  for (let j = 0; j < 5; j++)
    for (let k = 0; k < 4; k++)
      p.add("box", (j + k) % 2 ? rose : ivory, 1.09 + j * 0.45, 0.02, 1.22 + k * 0.43, 0.45, 0.063, 0.43);
  for (const s of signs)
    p.add("column", tea, 2 + s * 0.44, 0.263, 1.89, 0.27, 0.434, 0.27)
      .add("column", cedar, 2 + s * 0.44, 0.482, 1.89, 0.215, 0.011, 0.215)
      .add("ring", gold, 2 + s * 0.71, 0.297, 1.89, 0.155, 0.151, 0.52);
  const steam = new Paint();
  for (let j = 0; j < 5; j++) steam.add("bead", ivory, 0.19 * Math.sin(j * 2), j * 0.47, 0, 0.22 + j * 0.051);
  const puff = steam.bake("flat");
  g.add(puff);
  return (t: number) => puff.position.set(-4.13 + 0.17 * Math.sin(2 * t), 4.29 + 0.24 * Math.sin(t * 3), -3.07);
}

function bells(p: Paint, g: T.Group) {
  const chimes: T.Mesh[] = [];
  for (let i = -1; i <= 1; i++) {
    const x = i * 2.87,
      h = i === 0 ? 6.65 : 4.13;
    for (const s of signs)
      p.add("column", cedar, x + s * 1.29, h * 0.5, -3.19, 0.18, h + 0.24, 0.18).add(
        "column",
        ivory,
        x + s * 1.29,
        0.53,
        -3.19,
        0.33,
        1.26,
        0.33,
      );
    p.add("box", ink, x, h + 0.13, -3.19, 3.34, 0.35, 1.94)
      .add("spire", rose, x, h + 0.94, -3.19, 2.24, 1.35, 1.63)
      .add("bead", gold, x, h + 1.72, -3.19, 0.29);
    const bell = new Paint()
      .add("roof", gold, 0, -1.09, 0, 1.01, 1.34, 1.01)
      .add("orb", 0xffce59, 0, -0.582, 0, 0.566, 0.55, 0.56)
      .add("column", 0xc46126, 0, -1.69, 0, 1.018, 0.16, 1.018)
      .add("bead", ink, 0, -1.9, 0, 0.314)
      .add("leaf", [tea, rose, navy][i + 1], 0, -1.14, 0.796, 0.27, 0.34, 0.146)
      .bake();
    bell.position.set(x, h, -3.12);
    chimes.push(bell);
    g.add(bell);
  }
  return (t: number) => {
    for (let i = 0; i < chimes.length; i++) chimes[i].rotation.z = 0.211 * Math.sin(t * 2.27 - i * 2);
  };
}

function whistle(p: Paint, g: T.Group) {
  p.add("roof", ivory, 0, 2.54, -3.74, 2.39, 5.71, 2.31)
    .add("spire", tea, 0, 5.81, -3.74, 2.04, 2.4, 2.04)
    .add("orb", cedar, 0, 0.55, -1.92, 0.71, 1.27, 0.54);
  for (let n = 0; n < 7; n++)
    p.add("column", 0xffda62, -2.44 + n * 0.243, 0.66, 0.91, 0.122, n * 0.31 + 0.84, 0.122).add(
      "column",
      ink,
      -2.44 + n * 0.243,
      1.09 + n * 0.155,
      0.91,
      0.08,
      0.014,
      0.08,
    );
  const sail = new Paint();
  for (let i = 0; i < 4; i++) {
    const a = i * half,
      dx = Math.sin(a),
      dy = Math.cos(a);
    sail
      .rod(cedar, [0, 0, 0], [dx * 4.21, dy * 4.21, 0], 0.101)
      .add(
        "box",
        i % 2 ? tea : rose,
        dx * 2.95 + dy * 0.44,
        dy * 2.95 - dx * 0.44,
        0.024,
        0.92,
        2.57,
        0.082,
        0,
        0,
        -a,
      );
    for (let j = 0; j < 3; j++) {
      const d = 3.39 + j * 0.32;
      sail.add("box", ivory, dx * d + dy * 0.44, dy * d - dx * 0.44, 0.104, 0.91, 0.159, 0.073, 0, 0, -a);
    }
  }
  const rotor = sail.add("orb", gold, 0, 0, 0.07, 0.477).bake();
  rotor.position.set(0, 4.95, -1.42);
  g.add(rotor);
  return (t: number) => (rotor.rotation.z = -t * 0.93);
}

function skyChart(p: Paint, g: T.Group) {
  p.add("column", navy, 0, 1.26, -3.68, 2.67, 2.73, 2.67)
    .add("column", gold, 0, 2.68, -3.68, 2.79, 0.19, 2.79)
    .add("orb", 0x6875c8, 0, 2.68, -3.68, 2.61, 2.39, 2.61)
    .add("band", gold, 0, 6.89, -3.68, 2.63, 2.63, 1.29, 0, 0.18, 0.21)
    .add("box", cedar, -1.48, 0.951, 0.814, 0.142, 2.26, 0.142)
    .add("box", ivory, -1.48, 1.51, 0.814, 1.58, 1.03, 0.11)
    .add("leaf", tea, -1.48, 1.51, 0.884, 0.37, 0.39, 0.075);
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.65;
    p.add("bead", 0xffd365, 2.59 * Math.sin(a), 1.7, -3.68 + 2.59 * Math.cos(a), 0.26, 0.47, 0.26);
  }
  const sphere = new Paint()
    .add("orb", 0x3ac5d4, 0, 0, 0, 1.49)
    .add("ring", gold, 0, 0, 0, 2.29, 2.29, 0.75, 1.08)
    .add("bead", ivory, 2.31, 0, 0, 0.343);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      b = 0.84 * Math.cos(i * 2);
    sphere.add(
      "rock",
      i % 2 ? 0x4abb79 : 0xb0dc69,
      1.31 * Math.sin(a) * Math.cos(b),
      1.31 * Math.sin(b),
      1.31 * Math.cos(a) * Math.cos(b),
      0.67,
      0.53,
      0.57,
      i,
      i * 0.62,
    );
  }
  const globe = sphere.bake("flat");
  globe.position.set(0, 6.89, -3.68);
  g.add(globe);
  return (t: number) => (globe.rotation.y = t * 0.62);
}

const stops = [picnic, bells, whistle, skyChart];
function island(anchor: T.Vector3, i: number) {
  const p = new Paint(),
    g = anchored(new T.Group(), anchor);
  const motion = stops[i](p, g);
  p.add("column", cedar, 3.41, 2, 0, 0.192, 4.42, 0.192)
    .add("column", gold, 3.41, 5.25, 0, 0.111, 4.13, 0.111)
    .add("ring", gold, 3.41, 7.51, 0, 0.73)
    .add("leaf", 0xffe476, 3.41, 7.51, 0, 0.391, 0.61, 0.391);
  for (const s of signs) p.add("rock", 0x60ae65, 3.46 + s * 0.47, 0.16, 0, 0.59, 0.75, 0.46);
  const beam = new Paint().add("column", gold, 3.41, 23.21, 0, 0.109, 31.42, 0.111).bake("glow");
  const star = new Paint()
    .add("leaf", 0xffed94, 0, 0, 0, 0.67, 1.37, 0.437)
    .add("leaf", 0xffffed, 0, 0, 0, 1.19, 0.37, 0.28)
    .add("leaf", 0xfff9c4, 0, 0, 0, 0.37, 0.31, 1.19)
    .bake("glow");
  g.add(hard(g, p.bake()), beam, star);
  return { g, star, beam, motion, id: "beacon" + i };
}
export function shores(scene: T.Scene, progress: Progress) {
  const sites = beacons.map(island);
  for (const site of sites) scene.add(site.g);
  // @frame-begin
  function frame(time: number, active: boolean, pos: T.Vector3) {
    for (let i = 0; i < sites.length; i++) {
      const { g, star, beam, motion, id } = sites[i];
      g.visible = active && pos.distanceToSquared(g.position) < 159 * 159;
      if (!g.visible) continue;
      const t = progress.data.reduced ? 1.6 : time;
      motion(t);
      star.visible = progress.found.has(id);
      star.position.set(3.41, 9.65 + 0.17 * Math.sin(t * 3), 0);
      star.rotation.y = t * 1.9;
      beam.visible = !star.visible;
    }
  }
  // @frame-end
  function warmup(on: boolean) {
    for (const site of sites) site.g.visible = on;
  }
  return { frame, warmup };
}

import * as T from "three";
import { Art, coral, half, gold, ink, milk, orient, sides, sun, tau, yAxis } from "./fieldPaint";
import { Paint } from "./models";
import { beamEnds, mirrors } from "./excursions";
import { envelope } from "./relay";

const blue = 0x2c5bb6,
  aqua = 0x4edff5,
  ice = 0xbdeffc,
  target = [1, 3, 1];
const h = 2.87;
const lift = (pt: T.Vector3) => pt.clone().setLength(pt.length() + h);
function ray(a: Art, from: T.Vector3, to: T.Vector3) {
  const p = new Paint();
  p.rod(sun, from.toArray(), to.toArray(), 0.092);
  for (let i = 1; i <= 6; i++) {
    const v = from.clone().lerp(to, i / 7);
    p.add("orb", 0xffbc42, v.x, v.y, v.z, 0.144);
  }
  const beam = p.bake("glow");
  a.group.add(beam);
  return beam;
}
function lamp(a: Art) {
  const p = a.align(beamEnds[0]);
  p.add("roof", blue, 0, 0.491, 0, 0.918, 1.27, 0.921)
    .add("barrel", gold, 0, 1.568, 0, 0.347, 1.622, 0.351)
    .add("cap", blue, 0, h - 0.641, 0, 0.888, 0.655, 0.877, Math.PI)
    .add("ring", gold, 0, h, 0, 1.062, 1.062, 0.903);
  a.light.add("orb", sun, 0, h, 0, 0.717);
  for (let j = 0; j < 9; j++)
    p.add(
      "leaf",
      gold,
      1.083 * Math.sin((j * tau) / 9),
      h + 1.083 * Math.cos((j * tau) / 9),
      0,
      0.159,
      0.33,
      0.156,
      0,
      0,
      (-j * tau) / 9,
    );
  const end = beamEnds[4];
  a.align(end);
  // A high silver mailbox leaves room underneath for a letter and Drip.
  for (const s of sides)
    p.add("stick", blue, s * 1.73, 1.632, 0, 0.154, 3.238, 0.153)
      .add("barrel", gold, s * 1.73, 0.73, 0, 0.243, 1.462, 0.243)
      .add("orb", gold, s * 1.73, 3.299, 0, 0.255);
  p.add("tile", 0xdaf9ff, 0, h + 0.402, 0, 3.327, 1.743, 1.354)
    .add("carved", blue, 0, h + 0.996, 0, 3.288, 0.849, 1.559)
    .add("tile", ink, 0, h + 0.314, -0.703, 2.31, 0.337, 0.137)
    .add("stick", blue, 1.398, h + 1.64, 0, 0.091, 2.334, 0.091)
    .add("tile", coral, 1.793, h + 2.463, 0, 0.867, 0.623, 0.242);
  envelope(p, 0, h + 0.33, 0.835, 0.791);
  const mark = a.place(new Paint().add("ring", sun, 0, 0.146, 0, 2.051, 2.051, 0.937, half).bake("glow"), end);
  a.animate(({ game }) => {
    mark.visible = game.state.beam === 3;
  });
}
// A mirror redirects to one of four cardinal directions. The plate carries
// a matching pointer at foot level, visible from either side of the beam.
export function mirrorworks(a: Art) {
  lamp(a);
  ray(a, lift(beamEnds[0]), lift(mirrors[0]));
  mirrors.forEach((v, i) => {
    const p = a.align(v);
    p.add("column", blue, 0, 0.113, 0, 2.218, 0.137, 2.218)
      .add("column", ice, 0, 0.187, 0, 1.927, 0.063, 1.927)
      .add("ring", gold, 0, 0.215, 0, 2.013, 2.013, 1.286, half);
    for (let k = 0; k < 4; k++) {
      const beta = k * half;
      p.add("leaf", blue, Math.sin(beta) * 1.564, 0.224, Math.cos(beta) * 1.564, 0.138, 0.284, 0.093, half, beta);
    }
    const mirror = new Paint();
    mirror
      .add("column", blue, 0, 0.24, 0, 1.226, 0.064, 1.226)
      .add("barrel", gold, 0, h - 0.826, 0, 0.366, 0.44, 0.366)
      .add("band", gold, 0, h, 0, 0.811, 0.912, 0.942, 0, Math.PI * 0.25)
      .add("clay", aqua, 0, h, 0, 0.776, 0.906, 0.137, 0, Math.PI * 0.25)
      .add("tile", milk, 0.122, h + 0.173, 0.078, 0.167, 0.719, 0.094, 0, Math.PI * 0.25, -0.482)
      .add("plume", ice, 0, h + 1.206, 0, 0.236, 0.461, 0.218);
    for (const s of sides) {
      mirror
        .rod(sun, [s * 0.636, 0.306, 0.361], [0, 0.306, 1.085], 0.117)
        .rod(milk, [s * 0.419, h, 0.655], [0, h, 1.213], 0.106);
    }
    const rotor = a.place(mirror.bake("satin"), v);
    const completed = a.place(
      new Paint().add("ring", 0x7affbe, 0, 0.266, 0, 2.268, 2.268, 1.32, half).bake("glow"),
      v,
    );
    const lit = a.place(new Paint().add("ring", sun, 0, 0.245, 0, 2.269, 2.269, 1.282, half).bake("glow"), v);
    const centre = lift(v),
      goal = lift(beamEnds[i + 2]);
    const axis = goal.clone().sub(centre).applyQuaternion(orient(a.site, v).invert());
    const first = Math.atan2(axis.x, axis.z) - target[i] * half;
    const q = orient(a.site, v, first);
    const rayOut = ray(a, centre, goal);
    const miss = new Paint();
    miss.rod(sun, [0, h, 0], [0, h, 3.944], 0.069).add("leaf", 0xffdf44, 0, h, 4.135, 0.148, 0.371, 0.139, half);
    const missBeam = a.place(miss.bake("glow"), v);
    const turn = new T.Quaternion();
    a.animate(({ game, time }) => {
      const count = game.state.beam;
      completed.visible = count > i;
      lit.visible = count === i;
      lit.scale.setScalar(1.04 + Math.sin(time * 4) * 0.061);
      rayOut.visible = completed.visible;
      missBeam.visible = lit.visible;
      rotor.quaternion.copy(q).multiply(turn.setFromAxisAngle(yAxis, game.state.mirrors[i] * half));
      missBeam.quaternion.copy(rotor.quaternion);
    });
  });
}

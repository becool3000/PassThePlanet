import * as T from "three";
import { Paint } from "./models";
import { pendant } from "./charm";

// Sorrel's glider. The leading edge and feathered panels share one profile.
// Its fabric takes Wren's colour, while the ribs, hub and grips stay legible.
const halfSpan = 2.4,
  chord = 1.27;
function cloth() {
  const vertices: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const xSteps = 24,
    zSteps = 6;
  for (let i = 0; i <= xSteps; i++) {
    const u = (i / xSteps) * 2 - 1,
      edge = Math.abs(u);
    const scallop = 0.068 * Math.cos(u * 6 * Math.PI);
    for (let j = 0; j <= zSteps; j++) {
      const v = j / zSteps,
        k = i * (zSteps + 1) + j;
      const arch = 2.18 + 0.35 * u * u + 0.18 * Math.sin(Math.PI * v);
      const depth = 0.28 * edge + (v - 0.52) * (1 - 0.55 * edge ** 3) * chord;
      vertices.push(u * halfSpan, arch + scallop * 0.36, depth + scallop * v);
      const light = 0.89 + 0.11 * Math.cos(Math.PI * i * 0.5) - 0.16 * v;
      colors.push(light, light, light);
      if (i && j) indices.push(k - zSteps - 2, k - 1, k, k, k - zSteps - 1, k - zSteps - 2);
    }
  }
  const surface = new T.BufferGeometry();
  surface.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  surface.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  return surface;
}
export type FlightPose = { crank: number; rpm: number };
export function buildGlider(colour: number) {
  const canopy = new T.Mesh(
    cloth(),
    new T.MeshLambertMaterial({
      color: colour,
      vertexColors: true,
      flatShading: false,
      side: T.DoubleSide,
      emissive: 0x251910,
    }),
  );
  canopy.castShadow = true;
  canopy.visible = false;
  const gold = 0xffb94d,
    wood = 0xa14731,
    ink = 0x2b3652,
    white = 0xfff7cf;
  const frame = new Paint(),
    prop = new Paint(),
    pedals = new Paint();
  for (const sign of [-1, 1]) {
    const x = sign * 0.83;
    frame
      .rod(ink, [x, 1.17, -0.19], [1.76 * sign, 2.38, -0.155], 0.036)
      .rod(wood, [x, 1.17, -0.19], [0.48 * sign, 2.19, 0.42], 0.037)
      .rod(gold, [x, 1.17, -0.19], [x * 0.72, 1.17, -0.19], 0.063)
      .add("orb", gold, 2.33 * sign, 2.55, 0.27, 0.136, 0.096, 0.362)
      .add("leaf", white, 2.28 * sign, 2.64, 0.32, 0.166, 0.088, 0.31, -0.16, 0, 0.27 * sign)
      .add("orb", wood, sign * 1.315, 2.42, 0.62, 0.148, 0.086, 0.111)
      .rod(ink, [sign * 0.19, 0.14, 0.11], [sign * 0.52, 0.87, 0.078], 0.047);
    for (let j = 0; j < 3; j++) {
      frame.add(
        "plume",
        j === 1 ? gold : white,
        sign * (2.134 - 0.091 * j),
        2.522 - 0.032 * j,
        0.489,
        0.061,
        0.269 - 0.039 * j,
        0.041,
        1.23,
        0.28 * sign,
        sign * (0.27 + 0.161 * j),
      );
    }
    frame.add("bead", gold, x, 1.17, -0.19, 0.091).add("bead", white, x, 1.17, -0.119, 0.035);
    for (let i = 0; i < 6; i++) {
      const u = i / 6,
        v = (i + 1) / 6;
      frame.rod(
        i === 4 ? white : gold,
        [sign * u * halfSpan, 2.19 + 0.35 * u * u, 0.711 + 0.28 * u - 0.336 * u ** 3],
        [sign * v * halfSpan, 2.19 + 0.35 * v * v, 0.711 + 0.28 * v - 0.336 * v ** 3],
        0.049,
      );
    }
    prop
      .add("orb", white, 0.291 * sign, 0, 0, 0.287, 0.072, 0.062, 0, 0, 0.23)
      .add("bead", wood, sign * 0.505, sign * 0.055, 0, 0.092, 0.062, 0.061);
    pedals
      .rod(ink, [sign * 0.12, 0, 0], [sign * 0.17, sign * 0.125, 0], 0.034)
      .rod(gold, [sign * 0.17, sign * 0.125, 0], [sign * 0.41, sign * 0.125, 0], 0.04);
  }
  frame
    .add("orb", wood, 0, 2.36, 0.64, 0.198, 0.187, 0.243)
    .add("orb", gold, 0, 2.36, 0.79, 0.165, 0.162, 0.153)
    .rod(ink, [-0.14, 0.124, 0.064], [0.14, 0.124, 0.064], 0.065);
  frame.add("ring", gold, 0, 2.36, 0.684, 0.607, 0.607, 0.393);
  prop.add("orb", gold, 0, 0, 0.048, 0.096).add("diamond", 0xaef4ef, 0, 0, 0.142, 0.053, 0.053, 0.031);
  const wheel = pedals.bake("enamel"),
    fan = prop.bake("enamel");
  wheel.position.set(0, 0.124, 0.064);
  fan.position.set(0, 2.36, 0.905);
  const charm = pendant();
  charm.clip.position.set(2.31, 2.5, 0.336);
  canopy.add(frame.bake("enamel"), wheel, fan, charm.clip);
  let swing = 0;
  const pose: FlightPose = { crank: 0, rpm: 0 };
  // @frame-begin
  function update(rpm: number, dt: number, reduced: boolean) {
    swing = (swing + dt * (3 + 3 * rpm)) % (8 * Math.PI);
    charm.clip.rotation.x = reduced ? -0.31 : -0.18 - 0.47 * rpm + 0.062 * Math.sin(swing);
    charm.clip.rotation.z = reduced ? 0 : 0.16 * Math.sin(swing * 0.75);
    charm.clip.rotation.y = reduced ? 0 : 0.39 * Math.sin(2 * swing);
    pose.rpm = rpm;
    pose.crank = (pose.crank + dt * rpm * 13) % (2 * Math.PI);
    fan.rotation.z = (fan.rotation.z + dt * (3 + 26 * rpm)) % (2 * Math.PI);
    wheel.rotation.x = pose.crank;
  }
  // @frame-end
  return { canopy, pose, update, wear: charm.wear };
}

// Both routes are drawn from the same ledge data used by the player and gems.
// The decorative lips sit just outside the radius of the walkable cap.
import * as T from "three";
import { Paint, marker, anchored } from "./models";
import { sprayShelf, steppingStones, lightBridge, bridgeValue } from "./world";
import type { Progress } from "./progress";

const warm = 0xffba45,
  mint = 0x80dcc7,
  white = 0xfff6dd,
  half = Math.PI / 2;
function stones() {
  const p = new Paint(),
    rims = new Paint(),
    g = new T.Group();
  anchored(g, steppingStones[0].centre);

  g.updateMatrix();
  const inverse = g.matrix.clone().invert();
  for (const [i, step] of steppingStones.entries()) {
    const r = step.radius;
    p.at(step.centre).base.premultiply(inverse);
    rims.base.copy(p.base);
    const hue = i % 2 ? 0x518783 : 0x46757f;
    p.add("rock", 0x446279, 0, -0.81 - r, 0, r * 0.97, r + 0.65, r * 0.94, 0.06, i * 0.96)
      .add("roof", hue, 0, -step.altitude - 3.35, 0, r * 1.07, step.altitude * 2 + 5.87, r * 1.07)
      .add("column", hue, 0, -0.35, 0, r, 0.57, r)
      .add("column", 0x82b28b, 0, -0.12, 0, r * 1.04, 0.16, r * 1.04)
      .add("column", i % 2 ? 0x9bc852 : 0xbbd963, 0, -0.055, 0, r * 1.02, 0.11, r * 1.02);
    rims.add("ring", 0xfff097, 0, 0.014, 0, r * 0.76, r * 0.76, 0.162, half);
    for (let j = 0; j < 5; j++) {
      const a = (j + i * 0.43) * 2.4;
      p.add(
        "rock",
        hue,
        r * 0.87 * Math.sin(a),
        -1.29 - j * 0.25,
        r * 0.87 * Math.cos(a),
        0.48,
        1.08,
        0.54,
        0,
        a,
      ).add(
        "leaf",
        j % 2 ? 0x2a9177 : 0x71ad55,
        r * 0.96 * Math.sin(a),
        -0.06,
        r * 0.96 * Math.cos(a),
        0.141,
        0.26,
        0.11,
        0,
        a,
        0.53,
      );
      if (j % 2 === 0)
        rims.add(
          "bead",
          i % 2 ? 0xffc55c : 0xff846a,
          r * 0.91 * Math.sin(a),
          0.077,
          r * 0.91 * Math.cos(a),
          0.1,
          0.156,
          0.1,
        );
    }
  }
  g.add(p.bake(), rims.bake("flat"));
  return g;
}

function bridge() {
  const p = new Paint(),
    l = new Paint(),
    g = new T.Group();
  anchored(g, lightBridge[0].centre);
  g.updateMatrix();
  const inverse = g.matrix.clone().invert();
  for (const [i, step] of lightBridge.entries()) {
    const r = step.radius;
    p.at(step.centre, i * half).base.premultiply(inverse);
    l.base.copy(p.base);
    p.add("column", 0x448fb8, 0, -0.265, 0, r * 0.96, 0.31, r * 0.96)
      .add("column", warm, 0, -0.142, 0, r * 1.035, 0.14, r * 1.035)
      .add("column", white, 0, -0.068, 0, r * 1.028, 0.138, r * 1.028)
      .add("column", mint, 0, 0.009, 0, r * 0.79, 0.023, r * 0.79)
      .add("leaf", white, 0, 0.031, 0, r * 0.7, 0.011, r * 0.22)
      .add("leaf", white, 0, 0.031, 0, r * 0.21, 0.011, r * 0.7);
    for (let j = 0; j < 8; j++) {
      const a = (j * half) / 2;
      const x = r * 0.73 * Math.sin(a),
        z = r * 0.73 * Math.cos(a);
      p.add("rock", 0xe0eeff, x, -0.46, z, r * 0.34, 0.39, r * 0.34);
      l.add("leaf", 0xffec84, x, -0.96, z, 0.127, j % 2 ? 0.305 : 0.51, 0.127);
    }
    l.add("ring", 0xffcd57, 0, 0.02, 0, r * 0.81, r * 0.81, 0.28, half).add(
      "leaf",
      0xffcc52,
      0,
      -0.546,
      0,
      r * 0.65,
      0.562,
      r * 0.65,
    );
  }
  g.add(p.bake(), l.bake("glow"));
  return g;
}

export function steps(scene: T.Scene, progress: Progress) {
  const low = stones(),
    high = bridge();
  const sign = marker(String(bridgeValue), "#ffe26e", 1.11);
  sign.position.copy(sprayShelf).setLength(sprayShelf.length() + 3.14);
  scene.add(low, high, sign);
  // @frame-begin
  function frame(on: boolean, pos: T.Vector3) {
    const bright = progress.lifetime >= bridgeValue;
    low.visible = on && low.position.distanceToSquared(pos) < 98 * 98;
    high.visible = on && bright && high.position.distanceToSquared(pos) < 98 * 98;
    sign.visible = on && !bright && sign.position.distanceToSquared(pos) < 17 * 17;
  }
  // @frame-end
  function warmup(on: boolean) {
    low.visible = high.visible = sign.visible = on;
  }
  return { frame, warmup };
}

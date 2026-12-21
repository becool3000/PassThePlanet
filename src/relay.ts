import * as T from "three";
import { Art, coral, gold, milk, sides, sun, orient } from "./fieldPaint";
import { arches, gustGates } from "./excursions";
import { Paint } from "./models";

const frost = 0xc0f4ff,
  blue = 0x3261c9,
  emerald = 0x008263;
export function envelope(p: Paint, x: number, y: number, z: number, s: number) {
  p.add("tile", milk, x, y, z, 2 * s, 1.38 * s, 0.36 * s);
  for (const side of sides)
    for (const face of sides) {
      p.rod(
        blue,
        [x + side * 0.91 * s, y + 0.537 * s, z + 0.183 * s * face],
        [x, y - 0.19 * s, z + 0.183 * s * face],
        0.058 * s,
      );
      p.add("orb", coral, x, y - 0.069 * s, z + 0.22 * s * face, 0.211 * s, 0.224 * s, 0.067 * s);
    }
}
// Face across the racing line even at the far pole where longitude flips.
// The strips of light are at the actual detection radius.
export function relay(a: Art) {
  const post = a.site === "ice";
  const track = post ? arches : gustGates,
    key = post ? "mail" : "crosswind";
  const lane = post ? 3.19 : 2.68;
  const hue = post ? blue : emerald,
    shade = post ? frost : milk;
  track.forEach((centre, i) => {
    const previous = track[Math.max(i - 1, 0)],
      next = track[Math.min(i + 1, track.length - 1)];
    const approach = previous.clone().sub(next).applyQuaternion(orient(a.site, centre).invert());
    const angle = Math.atan2(approach.x, approach.z);
    const p = a.align(centre, angle),
      light = a.light;
    const w = lane + 0.43,
      h = post ? 2.43 : 1.8;
    for (const s of sides) {
      p.add("column", hue, s * w, h * 0.5, 0, 0.252, h + 0.66, 0.257)
        .add("roof", shade, s * w, 0.47, 0, 0.536, 1.162, 0.529)
        .add("cap", gold, s * w, h + 0.177, 0, 0.494, 0.48, 0.49)
        .add("barrel", gold, s * w, 0.86, 0, 0.421, 0.276, 0.421);
      for (let j = 0; j < 4; j++)
        p.add(
          "column",
          i ? shade : j % 2 ? (post ? coral : 0xa7f552) : milk,
          s * w,
          0.31 + j * 0.547,
          0,
          i ? 0.27 : 0.309,
          0.297,
          0.295,
        );
      if (!i) {
        p.add("stick", hue, s * w, h + 1.26, 0, 0.112, 2.789, 0.112)
          .add(
            "leaf",
            post ? coral : 0x87e235,
            s * (w + 1.12),
            h + 1.917,
            0,
            1.422,
            0.624,
            0.124,
            0,
            0,
            -s * 0.166,
          )
          .add("bead", gold, s * w, h + 2.611, 0, 0.163);
      }
      if (post) {
        for (let n = 0; n < 4; n++) {
          const beta = 0.238 + 0.216 * n;
          const xx = s * w * Math.cos(beta),
            yy = h + 2.7 * Math.sin(beta);
          p.add(
            "leaf",
            n % 2 ? frost : 0x86dfff,
            xx,
            yy - 0.413,
            0,
            0.218,
            0.851 + 0.34 * (n % 2),
            0.245,
            0,
            0,
            s * 0.107,
          );
        }
      } else {
        for (let j = 0; j < 3; j++)
          p.add(
            "bud",
            j % 2 ? 0xc2ef52 : milk,
            s * (w + 0.726 - j * 0.188),
            h - 0.371 + j * 0.414,
            0,
            0.28,
            1.078,
            0.24,
            0,
            0,
            -s * 0.937,
          );
      }
    }
    p.add("arch", hue, 0, h, 0, w, post ? 2.64 : 1.941, 1.46).add(
      "arch",
      shade,
      0,
      h,
      0.128,
      w,
      post ? 2.49 : 1.775,
      1.312,
    );
    const top = h + (post ? 2.71 : 1.91);
    if (post) envelope(p, 0, top + .186, .427, 1.05);
    else {
      p.add("barrel", gold, 0, top, 0, 0.299, 1.384, 0.256).add("bud", 0x9ce757, 0, top, 0, 0.862, 1.162, 0.483);
      for (const side of sides)
        p.add("leaf", milk, 0.24 * side, top + 0.061, 0.47, 0.153, 0.599, 0.11, 0, 0, -side * 0.917);
    }
    const trim = new Paint();
    trim.add("arc", sun, 0, h, 0, lane, post ? 2.001 : 1.464, 3.12);
    for (const s of sides) {
      trim.add("column", sun, s * lane, h * 0.53, 0, 0.112, h, 0.112);
      trim.rod(0xffdf57, [s * 0.71, top - 1.219, 0.145], [0, top - 1.84, 0.145], 0.148);
    }
    const alert = a.place(trim.bake("glow"), centre, angle);
    const check = new Paint();
    for (const s of sides) check.add("orb", 0x59ffb0, s * w, h + 0.317, 0, 0.456);
    const green = a.place(check.bake("glow"), centre, angle);
    a.animate(({ game, time, progress }) => {
      const done = progress.solved(key);
      const j = post ? game.state.skate : game.state.run;
      green.visible = done || j > i;
      alert.visible = !done && j === i;
      alert.scale.setScalar(1 + 0.018 * Math.sin(time * 5));
    });
    if (centre === next) return;
    const count = post ? 6 : 3;
    for (let j = 1; j < count; j++) {
      const pt = centre
        .clone()
        .lerp(next, j / count)
        .setLength(centre.length() + 0.097);
      const v = centre.clone().sub(next).applyQuaternion(orient(a.site, pt).invert());
      a.align(pt, Math.atan2(v.x, v.z));
      for (const s of sides)
        light.rod(post ? 0xc9ffff : 0xb8ff58, [s * 0.472, 0.008, 0.25], [0, 0.008, -0.215], 0.063);
    }
  });
}

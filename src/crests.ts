import * as T from "three";
import { Paint } from "./models";
import type { Form } from "./drip";

// Attach each silhouette to the same soft curl. These details also read
// from behind Drip when the face is hidden by the direction of travel.
export function crests(parent: T.Group) {
  const leaf = new Paint(),
    plume = new Paint(),
    winter = new Paint(),
    comet = new Paint();
  for (const s of [-1, 1]) {
    const green = s < 0 ? 0x39b844 : 0x90d72e;
    leaf
      .add("plume", green, s * 0.222, 0.138, 0.02, 0.142, s < 0 ? 0.31 : 0.352, 0.074, -0.07, s * 0.33, -s * 1.07)
      .add("bud", 0xd5ff6d, s * 0.23, 0.15, -0.047, 0.019, 0.259, 0.016, 0.13, 0, -s * 1.05);
    plume
      .add("plume", 0xff6429, s * 0.195, 0.058, 0.01, 0.137, 0.306, 0.108, 0.17, s * 0.23, -s * 0.42)
      .add("plume", 0xffcb43, s * 0.182, 0.036, -0.057, 0.085, 0.212, 0.076, 0.16, 0, -s * 0.35);
    winter
      .add(
        "leaf",
        s === 1 ? 0x74f5ff : 0x83c1ff,
        s * 0.179,
        0.077,
        0.018,
        0.127,
        0.308,
        0.148,
        -0.15,
        0,
        -s * 0.62,
      )
      .add("leaf", 0xebffff, s * 0.197, 0.119, -0.036, 0.071, 0.205, 0.08, -0.15, 0, -s * 0.62);
  }
  leaf
    .add("bud", 0x229c42, -0.037, -0.044, 0.024, 0.068, 0.19, 0.064, 0.12, 0, -0.21)
    .add("orb", 0xffb318, -0.028, 0.035, -0.084, 0.085);
  plume
    .add("plume", 0xffb217, 0.016, 0.175, 0.066, 0.167, 0.407, 0.122, 0.19, 0.03, -0.32)
    .add("plume", 0xfff78c, 0.013, 0.114, -0.02, 0.094, 0.292, 0.071, 0.25, 0.04, -0.24);
  winter
    .add("leaf", 0xa7efff, 0, 0.137, 0.022, 0.161, 0.379, 0.16, 0.11)
    .add("leaf", 0xfbffff, -0.029, 0.172, -0.054, 0.083, 0.277, 0.07, 0.19);
  // The long rays are a beveled four-pointed star. Its pearls lag behind
  // the curl like the sparks at the tail of a tiny comet.
  for (const a of [0, Math.PI * 0.5]) {
    comet
      .add("leaf", 0xffb338, 0, 0, 0, 0.098, a ? 0.183 : 0.22, 0.091, 0, 0, a)
      .add("leaf", 0xfff9ab, 0, 0, -0.043, 0.064, a ? 0.157 : 0.179, 0.081, 0, 0, a);
  }
  for (let i = 0; i < 3; i++)
    comet.add(
      "bead",
      [0xffea8c, 0xe5adff, 0xaeedff][i],
      -0.121 - i * 0.068,
      -0.025 - i * 0.037,
      0.123 + i * 0.139,
      0.053 - i * 0.008,
    );
  const pieces = {
    forest: leaf.bake("satin"),
    fire: plume.bake("glow"),
    ice: winter.bake("enamel"),
    star: comet.bake("glow"),
  };
  const all = Object.values(pieces);
  parent.add(...all);
  function warmup(on: boolean) {
    for (const part of all) part.visible = on;
  }
  warmup(false);
  function frame(form: Form, time: number, tip: number, bank: number, tuck: number, small: boolean) {
    warmup(false);
    if (form !== "forest" && form !== "fire" && form !== "ice" && form !== "star") return;
    const item = pieces[form],
      star = form === "star",
      flame = form === "fire",
      r = small ? 0.74 : 1;
    item.visible = true;
    item.position.set(
      (star ? -0.58 : -0.202) + bank * 0.14,
      (star ? 1.97 : 1.8) - tip * tip * 0.21 - tuck * 0.13 + (star ? 0.088 * Math.sin(time * 3.1) : 0),
      tip * 0.62,
    );
    item.rotation.set(
      tip * 0.72,
      0,
      bank * 0.22 +
        (flame
          ? 0.085 * Math.cos(7 * time)
          : star
            ? -0.46 + Math.sin(time * 2.6) * 0.45
            : 0.065 * Math.sin(time * 2.3)),
    );
    item.scale.set(r, r * (flame ? 1 + 0.13 * Math.cos(time * 8.1) : 1), r);
  }
  return { frame, warmup };
}

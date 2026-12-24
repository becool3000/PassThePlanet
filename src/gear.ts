import * as T from "three";
import { Paint } from "./models";
import { CONFIG } from "./config";
import { pendant } from "./charm";
import type { Motion } from "./motion";

const gold = 0xffbc40,
  cream = 0xfff1c1,
  bronze = 0x9b4e2d,
  ink = 0x263750,
  jade = 0x2ee7d2;
const signs = [-1, 1];

// Tilted feather brooches match the canopy colour at Wren's stall.
function pins() {
  const mounts = new Paint(),
    silk = new Paint();
  for (const s of signs) {
    const x = s * 0.497;
    mounts
      .add("orb", bronze, x, 1.32, 0, 0.147, 0.157, 0.16)
      .add("orb", gold, x + s * 0.035, 1.34, 0, 0.137, 0.135, 0.167);
    for (const face of signs) mounts.add("orb", jade, x + s * 0.035, 1.34, 0.136 * face, 0.081, 0.08, 0.051);
    for (let i = 0; i < 3; i++) {
      const a = (0.89 - 0.4 * i) * s;
      const reach = (0.32 - 0.039 * i) * s;
      const px = x + reach * Math.cos(a),
        py = 1.34 + reach * Math.sin(a);
      mounts.add("orb", gold, px, py, 0, 0.33 - 0.036 * i, 0.101, 0.073, 0, 0, a);
      silk.add("orb", 0xffffff, px, py + 0.02, 0, 0.32 - 0.036 * i, 0.075, 0.089, 0, 0, a);
    }
  }
  const base = mounts.bake("enamel"),
    fabric = silk.bake("enamel");
  fabric.material = fabric.material.clone();
  const charm = pendant();
  charm.clip.position.set(0.899, 1.288, 0.016);
  charm.clip.scale.setScalar(0.53);
  base.add(fabric, charm.clip);
  return { base, fabric, charm };
}

// The orange cloth follows the same squash as the body. A short pair
// of ends behind the knot catches the breeze without obscuring Drip's eyes.
function guardianBand() {
  const clay = 0xde3621,
    ribbon = 0xff6123;
  const hoop = new Paint()
    .add("band", clay, 0, -0.043, 0, 0.55, 0.528, 0.52, Math.PI * 0.5)
    .add("band", ribbon, 0, 0.01, 0, 0.543, 0.526, 0.48, Math.PI * 0.5)
    .add("ring", gold, 0, 0.069, 0, 0.54, 0.531, 0.53, Math.PI * 0.5)
    .add("leaf", bronze, 0, -0.022, -0.606, 0.175, 0.199, 0.084)
    .add("leaf", gold, 0, -0.005, -0.629, 0.166, 0.178, 0.088)
    .add("leaf", ink, 0, -0.005, -0.699, 0.099, 0.115, 0.031)
    .add("bead", cream, 0, 0.002, -0.724, 0.043)
    .add("bead", clay, -0.26, 0, 0.481, 0.138, 0.118, 0.119)
    .add("bead", gold, -0.278, 0.007, 0.544, 0.081, 0.077, 0.085);
  for (const s of signs) hoop.add("bead", gold, s * 0.253, -0.006, -0.535, 0.046);
  const band = hoop.bake("enamel");
  const ties = new Paint()
    .add("orb", clay, -0.074, -0.072, 0.308, 0.098, 0.062, 0.367, 0.26, -0.25)
    .add("orb", ribbon, -0.276, -0.032, 0.19, 0.348, 0.064, 0.112, 0, 0.56, 0.1)
    .add("orb", gold, -0.453, -0.052, 0.303, 0.037, 0.05, 0.098, 0, 0.56)
    .add("orb", gold, -0.118, -0.113, 0.463, 0.092, 0.058, 0.038, 0.26, -0.25)
    .bake("enamel");
  ties.position.set(-0.25, 0, 0.47);
  band.add(ties);
  return { band, ties };
}

function lantern() {
  // A little caged firefly. Bright from the front and the back in a dark tunnel.
  const mount = new Paint()
    .add("band", bronze, 0, 0.25, 0, 0.107, 0.127, 0.17)
    .add("roof", gold, 0, 0.159, 0, 0.17, 0.089, 0.17)
    .add("column", bronze, 0, 0.1, 0, 0.157, 0.05, 0.157)
    .add("column", ink, 0, -0.15, 0, 0.156, 0.075, 0.156)
    .add("column", gold, 0, -0.112, 0, 0.167, 0.034, 0.167);
  for (const s of signs) mount.rod(bronze, [s * 0.136, -0.12, 0], [s * 0.136, 0.113, 0], 0.04);
  const body = mount.bake("enamel");
  body.add(
    new Paint()
      .add("orb", 0xffce3f, 0, 0, 0, 0.122, 0.148, 0.117)
      .add("orb", 0xfff7bb, 0, -0.01, 0, 0.092, 0.105, 0.13)
      .bake("glow"),
  );
  return body;
}

// Side selection follows the screen when the player is looking down the rails.
function digTools() {
  const pick = new Paint()
    .add("column", bronze, 0, 0.204, 0, 0.057, 0.93, 0.057)
    .add("column", gold, 0, -0.238, 0, 0.082, 0.08, 0.082)
    .add("column", ink, 0, 0.572, 0, 0.109, 0.18, 0.11)
    .add("orb", gold, 0, 0.623, 0, 0.125, 0.103, 0.154);
  for (const s of signs) {
    pick
      .rod(0x8aa4c5, [0, 0.626, 0], [s * 0.306, 0.566, 0], 0.075)
      .add("spire", 0xc2e2fa, s * 0.37, 0.515, 0, 0.079, 0.264, 0.079, 0, 0, -s * 2.04);
  }
  const cup = new Paint()
    .add("column", 0xe17930, 0, 0.12, 0, 0.195, 0.36, 0.195)
    .add("column", gold, 0, -0.046, 0, 0.207, 0.067, 0.207)
    .add("column", gold, 0, 0.26, 0, 0.207, 0.06, 0.207)
    .add("band", gold, -0.212, 0.093, 0, 0.126, 0.127, 0.22)
    .add("orb", cream, 0, 0.319, 0, 0.203, 0.073, 0.2)
    .add("bead", cream, 0.09, 0.365, 0, 0.092)
    .add("bead", cream, -0.109, 0.346, 0.089, 0.076);
  return { pick: pick.bake("enamel"), cup: cup.bake("enamel") };
}

export type BeatPose = { pick: number; cup: number; phase: number; brew: boolean };
export function gear(model: T.Group, head: T.Group, back: T.Group, pivot: T.Group, left: T.Object3D, right: T.Object3D) {
  const { base, fabric, charm } = pins(),
    lamp = lantern(),
    { band, ties } = guardianBand(),
    { pick, cup } = digTools();
  base.visible = band.visible = lamp.visible = pick.visible = cup.visible = false;
  head.add(band, lamp);
  back.add(base);
  band.scale.setScalar(0.84);
  pick.scale.setScalar(0.74);
  cup.scale.setScalar(0.66);
  model.add(pick, cup);
  let set = -1;
  // @frame-begin
  function dress(m: Motion, t: number, tip: number) {
    base.visible = m.accessory === "wings";
    lamp.visible = m.accessory === "lamp";
    band.visible = m.accessory === "band";
    if (band.visible) {
      band.position.set(-0.011, 1.5, tip * 0.084);
      band.rotation.x = tip * 0.135;
      ties.rotation.x = m.reduced
        ? 0.32
        : 0.32 + Math.sin(t * 7) * 0.14 - Math.min(0.63, m.horizontal.length() * 0.048);
      ties.rotation.y = m.reduced ? 0 : Math.sin(t * 5.3) * 0.163;
    }
    if (base.visible) {
      if (m.wingSet !== set) {
        set = m.wingSet;
        fabric.material.color.setHex(CONFIG.shop.items[set].color);
        charm.wear(set);
      }
      charm.clip.rotation.z = m.reduced ? 0.19 : 0.22 + 0.12 * Math.sin(t * 5);
      charm.clip.rotation.x = m.reduced ? 0 : Math.min(0.58, m.horizontal.length() * 0.049);
      charm.clip.rotation.y = m.reduced ? 0 : 0.43 * Math.cos(t * 3);
      base.rotation.x = tip * 0.22;
      base.position.z = tip * 0.36;
    }
    if (lamp.visible) {
      lamp.position.set(0.444, 1.564, tip * 0.264);
      lamp.rotation.z = -0.38 + Math.sin(t * 5) * 0.105 + tip * 0.52;
    }
  }
  function dig(beat: BeatPose | null, reduced: boolean) {
    pick.visible = cup.visible = !!beat;
    if (!beat) return;
    const strike = Math.sin(beat.pick * Math.PI);
    const sip = Math.sin(beat.cup * Math.PI);
    const strength = reduced ? 0.28 : 1;
    const bounce = (0.5 + 0.5 * Math.cos(beat.phase * 2 * Math.PI)) * (beat.brew ? 0.11 : 0.054);
    const tuck = (bounce + strike * 0.137 - sip * 0.045) * strength;
    pivot.scale.set(1 + tuck * 0.4, 1 - tuck, 1 + tuck * 0.4);
    pivot.position.y = 0.82 * (1 - tuck);
    pivot.position.x = (sip - strike) * 0.112 * strength;
    pivot.rotation.set(
      -strike * 0.18 * strength,
      0,
      ((sip - strike) * 0.135 + 0.038 * Math.sin(beat.phase * Math.PI)) * strength,
    );
    left.position.set(-0.5, 0.9 + 0.42 * strike, -0.12 - 0.3 * strike);
    right.position.set(0.48 - 0.26 * sip, 0.88 + 0.46 * sip, -0.14 - 0.26 * sip);
    pick.position.copy(left.position);
    pick.rotation.set(-0.34 - strike * (0.67 + Math.cos(beat.pick * Math.PI) * 1.21), -0.35, 0.39);
    cup.position.copy(right.position);
    cup.position.x += 0.06;
    cup.rotation.set(0.44 * sip, 0.27, 0.23 * sip);
  }
  // @frame-end
  return {
    dress,
    dig,
    warmup(on: boolean) {
      base.visible = band.visible = lamp.visible = pick.visible = cup.visible = on;
    },
  };
}

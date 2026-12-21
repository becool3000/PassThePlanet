// Model these smaller landmarks in a local frame facing the last sapphire.
// The same frame locates solid walls, the approach, and the moving parts.
import * as T from "three";
import { pickups } from "./atlas";
import { Art, gold, milk, sun, teal, tau, half } from "./fieldPaint";
import { Paint } from "./models";
import { hideaways } from "./world";
import type { Wonder } from "./wonders";
import { dandelion, beehive, stormWheel, sailboat, whale } from "./wonderGarden";
import { engine, furnaceGlass, thawBell, biscuit, drums, moonBowl, wakingSun } from "./wonderWorks";
import type { Climate } from "./climate";

export class Landmark extends Art {
  constructor(public wonder: Wonder) {
    super("meadow");
    const { key } = wonder;
    const { dir, anchor } = hideaways[key];
    const start = pickups.find((g) => g.id === "trail-" + key + "-0")!.pos;
    const back = start.clone().projectOnPlane(dir).normalize();
    const across = new T.Vector3().crossVectors(dir, back).normalize();
    this.group.name = wonder.title;
    this.group.position.copy(key === "picnic" ? wonder.pos : anchor);
    this.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across, dir, back));
  }
  support(x: number, z: number, r: number, h: number, tip = r, base = 0) {
    const pos = new T.Vector3(x, base, z).applyQuaternion(this.group.quaternion).add(this.group.position);
    this.obstacles.add(pos, r, h, tip);
  }
  // The setting under each landmark changes from gold to an open flower
  // on discovery. No extra per-frame copy of the collection state.
  setting() {
    const y = this.wonder.key === "picnic" ? 0.146 : 0.078;
    const p = new Paint(),
      lit = new Paint();
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8,
        x = Math.sin(a),
        z = Math.cos(a);
      p.add(
        "diamond",
        j % 2 ? sun : gold,
        1.746 * x,
        y + 0.13,
        1.746 * z,
        0.104,
        j % 2 ? 0.125 : 0.197,
        0.119,
        0,
        a,
      );
      lit.add("sprig", j % 2 ? milk : teal, 1.353 * x, y, 1.353 * z, 0.282, 0.718, 0.115, half, a);
    }
    p.add("ring", gold, 0, y, 0, 1.522, 1.522, 0.762, half);
    lit.add("ring", teal, 0, y, 0, 0.872, 0.872, 0.762, half);
    const first = p.bake("glow"),
      last = lit.bake("glow");
    this.group.add(first, last);
    const id = this.wonder.id;
    this.animate(({ progress, time, motion }) => {
      last.visible = progress.found.has(id);
      first.visible = !last.visible;
      first.position.y = motion.reduced ? 0 : 0.045 * (1 + Math.sin(2.19 * time));
    });
  }
}
const make: Record<Climate, (a: Landmark) => void> = {
  meadow: dandelion,
  sea: whale,
  highlands: stormWheel,
  copper: engine,
  forest: beehive,
  fire: furnaceGlass,
  ice: thawBell,
  star: moonBowl,
  picnic: biscuit,
  bells: drums,
  whistle: sailboat,
  morning: wakingSun,
};
export function buildWonder(w: Wonder) {
  const a = new Landmark(w);
  make[w.key](a);
  a.setting();
  a.bake();
  return a;
}

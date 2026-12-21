import * as T from "three";
import { gems } from "./atlas";
import { CONFIG } from "./config";
import { jewel, crystal } from "./gems";
import { Paint } from "./models";

// Wren's four pendants use the same cut and refraction as their namesakes.
// Their colour index is already stored by the stall. Equipping one can't
// change the treasure count or award an extra pickup.
const sets = CONFIG.shop.items.map(({ charm }) => ({
  gem: jewel(charm),
  glass: crystal(charm, gems[charm].color),
}));
export function pendant() {
  const clip = new Paint()
    .add("band", 0x87391e, 0, -0.064, 0, 0.063, 0.081, 0.069)
    .add("band", 0xffc350, 0, -0.061, 0.01, 0.061, 0.077, 0.072)
    .rod(0xffe68e, [0, -0.11, 0], [0, -0.295, 0], 0.026)
    .add("bead", 0xb45b29, 0, -0.277, 0, 0.087, 0.074, 0.085)
    .add("bead", 0xffcf58, 0, -0.321, 0, 0.14, 0.077, 0.137)
    .bake("enamel");
  const pieces = sets.map(({ gem, glass }, i) => {
    const item = new T.InstancedMesh(gem, glass, 1);
    const size = [0.909, 0.974, 0.834, 0.817][i];
    const transform = new T.Matrix4().makeRotationY(0.47 + i * 0.471).scale(new T.Vector3(size, size, size));
    transform.setPosition(0, -0.52, 0);
    item.setMatrixAt(0, transform);
    item.visible = i === 0;
    clip.add(item);
    return item;
  });
  let selected = 0;
  function wear(index: number) {
    if (selected === index) return;
    pieces[selected].visible = false;
    selected = index;
    pieces[selected].visible = true;
  }
  return { clip, wear };
}

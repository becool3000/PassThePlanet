// Home footprints are shared by the original city meshes, their trim and route checks.
import { MOLE } from "./moleconfig";
import { point } from "./atlas";
import { Obstacles } from "./world";

export const nests = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4 + 0.4,
    r = 12 + (i % 2) * 6;
  const cx = Math.cos(a) * r,
    cz = Math.sin(a) * r,
    h = 3.2 + (i % 3) * 0.8;
  return { a, h, cx, cz, face: Math.atan2(-cx, -cz) };
});

export const burrows = MOLE.cavern.houseLedges.map((i) => {
  const [x, z] = MOLE.cavern.ledges[i];
  const ang = Math.atan2(-x, -z),
    fx = Math.sin(ang),
    fz = Math.cos(ang);
  return { x, z, ang, fx, fz, cx: x - fx * 2.35, cz: z - fz * 2.35 };
});

// Keep the walking decks independent from the solid planet below them.
// Two tapers follow each house from the widest room to its small roof.
// A glide from the city's updraft can end on top of a house.
export function villageWalls() {
  const sky = new Obstacles(),
    cave = new Obstacles();
  sky.add(point("sky", 0, 0), 2.19, 22.4, 1.21);
  for (const { cx, cz, h } of nests) {
    sky.add(point("sky", cx, cz), h * 0.901, h * 0.96, h * 0.72);
    sky.add(point("sky", cx, cz, h * 0.96), h * 0.69, h * 0.62, 0.86);
    sky.add(point("sky", cx, cz, h * 1.58), 0.83, 1.64, 0.264);
  }
  for (const { cx, cz } of burrows) {
    cave.add(point("cave", cx, cz), 2.049, 1.98, 1.974);
    cave.add(point("cave", cx, cz, 1.98), 1.956, 1.403, 0.681);
  }
  return { sky, cave };
}

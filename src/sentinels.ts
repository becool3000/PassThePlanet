// The three travellers are carved from the same cream stone. Keep the
// long nose, red band and fixed gaze of the original buried heads. All
// three share the body and light geometry, including their little garden.
import { Paint } from "./models";
import { GUARDIAN as G } from "./guardianconfig";
export function guardianStone() {
  const p = new Paint(),
    glow = new Paint();
  const { stone, ink, band, eye, earth } = G.colors;
  const [w, h, d] = G.size;
  const shade = 0xc88453,
    honey = 0xffbe57,
    green = 0x389d75;
  p.add("carved", stone, 0, h * 0.47, 0, w, h * 0.837, d * 0.86)
    .add("tile", 0xe3b680, 0, -1.013, -0.179, w * 1.25, 2.77, d * 0.7)
    .add("tile", 0xd78652, 0, 0.019, 0, w * 1.32, 0.581, d * 0.802)
    .add("tile", band, 0, 3.442, 0, 2.847, 0.641, 2.817)
    .add("cap", stone, 0, 3.718, 0, 1.411, 0.536, 1.394)
    .add("leaf", honey, 0, 3.449, 1.413, 0.334, 0.36, 0.152)
    .add("leaf", ink, 0, 3.453, 1.49, 0.226, 0.239, 0.12)
    .add("tile", 0xe1ad79, 0, 2.087, 1.366, 0.586, 1.202, 0.683)
    .add("tile", stone, 0, 2.182, 1.422, 0.644, 1.197, 0.662)
    .add("bead", ink, 0, 1.309, 1.298, 0.57, 0.103, 0.091)
    .add("bead", honey, 0, 1.127, 1.314, 0.181, 0.079, 0.047)
    .add("bead", earth, 0, 0.267, 0, w * 0.783, 0.593, d * 0.706);
  // A carved sun and the two ridges repeat on the back. The player
  // sees these first when catching up with a walker from behind.
  p.add("leaf", shade, 0, 2.302, -1.307, 0.439, 0.583, 0.077)
    .add("leaf", honey, 0, 2.302, -1.351, 0.324, 0.418, 0.062)
    .add("leaf", stone, 0, 2.302, -1.416, 0.173, 0.219, 0.028);
  glow.add("leaf", eye, 0, 3.436, 1.598, 0.119, 0.158, 0.049);
  for (const s of [-1, 1]) {
    p.add("carved", ink, s * 0.634, 2.846, 1.217, 1.228, 0.304, 0.424, 0, 0, s * 0.069)
      .add("leaf", shade, s * 0.598, 2.276, -1.292, 0.102, 0.317, 0.038)
      .add("leaf", honey, s * 1.306, 1.409, 0.122, 0.066, 0.293, 0.163)
      .add("bead", ink, s * 0.689, 2.398, 1.242, 0.342, 0.373, 0.181)
      .add("bead", 0xe99d73, s * 0.824, 1.978, 1.239, 0.189, 0.095, 0.112, 0, s * 0.339)
      .add("bead", shade, s * 1.295, 2.223, 0.11, 0.35, 0.534, 0.439)
      .add("bead", honey, s * 1.493, 2.269, 0.121, 0.216, 0.369, 0.314)
      .add("leaf", stone, s * 0.97, 3.43, 1.428, 0.146, 0.163, 0.047)
      .add("leaf", honey, s * 0.291, 3.432, -1.407, 0.245, 0.223, 0.081)
      .add("bead", green, s * 0.775, 3.93, -0.115, 0.565, 0.171, 0.561)
      .add("bud", 0x74c96a, s * 0.899, 4.074, -0.062, 0.116, 0.32, 0.187, 0, 0, -s * 0.762)
      .add("bead", 0xff7959, s * 0.633, 4.065, 0.198, 0.133);
    glow
      .add("bead", eye, s * 0.695, 2.409, 1.409, 0.144, 0.232, 0.063)
      .add("bead", 0xfff6cf, s * 0.691 - 0.027, 2.484, 1.46, 0.045);
  }
  const lamp = glow.bake("glow");
  return { head: p.bake("paint"), lamp };
}

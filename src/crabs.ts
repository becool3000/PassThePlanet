// A shore crab sidles away when Drip comes close. Each patrol samples
// its short stretch of beach once. No ground raycasts during a frame.
import * as T from "three";
import { Paint, anchored } from "./models";
import { point } from "./atlas";

const ink = 0x241734,
  cream = 0xffe9b9,
  coral = 0xe83934,
  sun = 0xff7f32,
  red = 0xb72429;
function fiddler() {
  const g = new T.Group(),
    body = new Paint(),
    left = new Paint(),
    right = new Paint();
  body
    .add("clay", coral, 0, 0.34, 0, 0.447, 0.274, 0.305)
    .add("bead", cream, 0, 0.267, 0.132, 0.376, 0.154, 0.179)
    .add("bead", ink, 0, 0.366, 0.309, 0.061, 0.047, 0.018)
    .add("bead", sun, 0, 0.611, -0.046, 0.064, 0.021, 0.061);
  for (const s of [-1, 1]) {
    body
      .rod(red, [s * 0.174, 0.438, 0.102], [s * 0.169, 0.656, 0.127], 0.049)
      .add("orb", cream, s * 0.169, 0.71, 0.129, 0.131)
      .add("bead", ink, s * 0.169, 0.702, 0.219, 0.083, 0.094, 0.057)
      .add("bead", 0xffffff, s * 0.169 + 0.024, 0.734, 0.276, 0.025)
      .add("bead", 0xff9580, s * 0.206, 0.406, 0.264, 0.089, 0.045, 0.026)
      .add("bead", cream, s * 0.166, 0.548, -0.145, 0.041, 0.026, 0.051)
      .add("bead", sun, s * 0.212, 0.553, -0.088, 0.049, 0.027, 0.052);
    for (let j = 0; j < 4; j++) {
      const z = -0.276 + j * 0.15,
        x = 0.593 - (j === 0 || j === 3 ? 0.063 : 0);
      const legs = (j % 2 === 0) === s < 0 ? left : right;
      legs
        .rod(red, [s * 0.218, 0.239, z * 0.61], [s * x, 0.245, z], 0.054)
        .rod(coral, [s * x, 0.245, z], [s * (x + 0.077), 0.032, z * 1.382], 0.055)
        .add("bead", red, s * x, 0.245, z, 0.069);
    }
  }
  const arm = new Paint();
  arm
    .rod(red, [0, 0, 0], [0.242, 0.178, 0.134], 0.069)
    .add("orb", coral, 0.351, 0.242, 0.211, 0.194, 0.189, 0.142)
    .add("plume", sun, 0.282, 0.417, 0.218, 0.123, 0.196, 0.131, 0, 0, 0.174)
    .add("plume", coral, 0.469, 0.384, 0.219, 0.101, 0.192, 0.109, 0, 0, -0.466);
  const claw = arm.bake("satin"),
    small = claw.clone();
  small.scale.set(-0.695, 0.686, 0.818);
  claw.position.set(0.292, 0.341, 0.133);
  small.position.set(-0.292, 0.341, 0.133);
  g.add(body.bake("satin"), left.bake("soft"), right.bake("soft"), claw, small);
  return g;
}

export function sandCrabs(shore: T.Group) {
  const original = fiddler();
  const edges = [
    [-6.44, -16.04, -2.34, -17.22, 1],
    [27.54, -20.17, 31.52, -20.42, 0.831],
    [-18.96, -13.22, -22.16, -13.6, 0.71],
  ];
  const paths = edges.map(([x, z, tx, tz, size]) => {
    const crab = original.clone();
    const track = new T.CatmullRomCurve3(
      Array.from({ length: 14 }, (_, i) =>
        point("meadow", T.MathUtils.lerp(x, tx, i / 13), T.MathUtils.lerp(z, tz, i / 13), 0.034),
      ),
    );
    anchored(crab, track.points[0], Math.atan2(z - tz, Math.abs(tx - x)));
    crab.scale.setScalar(size);
    shore.add(crab);
    return { track, crab, step: 0 };
  });

  // @frame-begin
  function frame(dt: number, t: number, pos: T.Vector3, reduced: boolean) {
    for (let i = 0; i < paths.length; i++) {
      const path = paths[i],
        crab = path.crab;
      const d = pos.distanceToSquared(path.track.points[0]);
      crab.visible = d < 23 * 23;
      if (!crab.visible) continue;
      const aim = d < 4.6 ** 2 ? 1 : d > 6.24 ** 2 ? 0 : path.step;
      const diff = T.MathUtils.clamp(aim - path.step, -dt * 0.47, dt * 0.853);
      path.step += diff;
      path.track.getPoint(T.MathUtils.smootherstep(path.step, 0, 1), crab.position);
      const toes = reduced ? 0 : Math.sin(t * 39) * Math.min(1, Math.abs(diff) * 120);
      const wave = reduced ? 0 : Math.sin(t * 4.8 + i);
      crab.children[1].position.y = 0.06 * Math.max(toes, 0);
      crab.children[2].position.y = 0.06 * Math.max(-toes, 0);
      crab.children[1].position.x = 0.066 * toes;
      crab.children[2].position.x = -0.066 * toes;
      crab.children[3].rotation.z = 0.23 * wave + 0.082 * toes;
      crab.children[4].rotation.z = 0.14 * wave - 0.082 * toes;
      crab.children[0].position.y = 0.023 * Math.abs(toes);
    }
  }
  // @frame-end
  return frame;
}

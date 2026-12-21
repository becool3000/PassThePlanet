// A travelling kite. Two mirrored panels pivot on bamboo spars, and
// the streamers trail in world space when a rider carves a turn.
import * as T from "three";
import { Paint } from "./models";
import { flap, unmasked } from "./critters";
import { R } from "./world";
import { species } from "./wildlife";
import type { Climate } from "./climate";
import type { SkyRide } from "./flights";
import type { Motion } from "./motion";

const honey = 0xffac23,
  cream = 0xffefba,
  brass = 0xba572d,
  night = 0x392747;
const silk: Record<Climate, [number, number]> = {
  meadow: [0xffb719, 0xef5034],
  sea: [0x21d7eb, 0x1160ce],
  highlands: [0xff3834, 0xffb21b],
  copper: [0x46d8ab, 0xcc4b26],
  forest: [0x8fe74a, 0x0b987e],
  fire: [0xff5538, 0xffb706],
  ice: [0x6aefff, 0x7544df],
  star: [0xb663ff, 0xe93490],
  picnic: [0xff4972, 0xff981b],
  bells: [0xffb50e, 0xe03c57],
  whistle: [0x22c6ad, 0xf2e963],
  morning: [0xff94ac, 0x9558dd],
};

function footboard() {
  const p = new Paint();
  p.add("orb", brass, 0, -0.222, 0, 0.891, 0.225, 1.56)
    .add("orb", cream, 0, -0.186, 0, 0.886, 0.205, 1.48)
    .add("orb", night, 0, -0.136, 0, 0.825, 0.185, 1.419)
    .add("bud", honey, 0, -0.13, -1.182, 0.42, 0.826, 0.249, -1.408)
    .add("orb", cream, 0, 0.023, -1.337, 0.28, 0.154, 0.39)
    .add("bead", 0x38deed, 0, 0.112, -1.376, 0.194, 0.198, 0.248);
  for (const i of [-1, 1]) {
    p.add("plume", 0xffbb49, i * 0.511, -0.164, 0.374, 0.237, 0.883, 0.175, 1.684, i * 0.165)
      .add("bead", honey, i * 0.708, -0.101, 0.911, 0.125)
      .add("bead", honey, i * 0.724, -0.122, -0.56, 0.13);
  }
  return p.bake("satin");
}

// The tips of the sail curve up and aft. Each rib divides the fabric
// into two coloured gores with a folded cream edge and a gold piping.
function wing() {
  const points: number[] = [],
    tint: number[] = [],
    spare = new T.Color();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3();
  const rods = new Paint();
  function vertex(p: T.Vector3, col: number) {
    points.push(p.x, p.y, p.z);
    spare.setHex(col);
    tint.push(spare.r, spare.g, spare.b);
  }
  // white picks up the local colour; amber edges read from below.
  const profile = [
    [0.38, -0.1, -1.15, 1.114],
    [1.046, 0.107, -1.172, 1.005],
    [1.578, 0.181, -0.94, 1.398],
    [2.157, 0.214, -0.61, 1.216],
    [2.622, 0.291, -0.143, 1.639],
    [3.143, 0.481, 0.408, 1.293],
    [3.526, 0.625, 0.923, 1.256],
  ];
  const cloth = new T.BufferGeometry();
  const segments = [0, 0.043, 0.224, 0.47, 0.754, 0.826, 0.938, 1];
  function pt(i: number, u: number, q: T.Vector3) {
    const [x, y, front, back] = profile[i];
    return q.set(x + 0.117 * u, y + 0.216 * Math.sin(Math.PI * u), front + (back - front) * u);
  }
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < segments.length - 1; j++) {
      pt(i, segments[j], a);
      pt(i, segments[j + 1], b);
      pt(i + 1, segments[j + 1], c);
      pt(i + 1, segments[j], d);
      const col =
        j === 0 || j === 6
          ? 0x7f4837
          : j === 1 || j === 4
            ? 0xfff8e7
            : (i % 2 === 0 ? j === 3 : j === 2)
              ? 0xffbd72
              : 0xfafae9;
      vertex(a, col);
      vertex(b, col);
      vertex(c, col);
      vertex(a, col);
      vertex(c, col);
      vertex(d, col);
    }
    pt(i, 0, a);
    pt(i + 1, 0, b);
    rods.rod(honey, a.toArray(), b.toArray(), 0.068);
    pt(i, 1, a);
    pt(i + 1, 1, b);
    rods.rod(cream, a.toArray(), b.toArray(), 0.052);
    if (i % 2 === 0) {
      rods.add("bead", honey, a.x, a.y, a.z, 0.104);
      pt(i, 0.617, a);
      rods.add("leaf", cream, a.x, a.y + 0.045, a.z, 0.186, 0.064, 0.271);
    }
  }
  const v = profile.at(-1)!;
  rods.add("bead", honey, v[0], v[1], v[2], 0.127);
  cloth.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  cloth.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  cloth.computeVertexNormals();
  const frame = rods.bake("satin");
  const fabric = new T.Mesh(
    cloth,
    new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 12, specular: 0x491d31 }),
  );
  frame.add(fabric);
  return { frame, fabric };
}

function streamers() {
  const n = 17;
  const history = Array.from({ length: 2 * n }, () => new T.Vector3());
  const points = new T.BufferAttribute(new Float32Array(12 * n), 3).setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry(),
    triangles: number[] = [],
    colours: number[] = [];
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < n; j++) {
      const i = 2 * (k * n + j);
      if (j < n - 1) triangles.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
      colours.push(1, 1, 1, 1, 0.824, 0.65);
    }
  geometry.setAttribute("position", points);
  geometry.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
  geometry.setIndex(triangles);
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const tip = new T.Vector3(),
    line = new T.Vector3(),
    drift = new T.Vector3();
  // @frame-begin
  function update(t: number, dt: number, kite: T.Group, speed: number, reset: boolean) {
    const lag = reset ? 1 : 1 - Math.exp(-(34 + speed * 41) * dt);
    const step = 0.078 + 0.081 * speed;
    for (let k = 0; k < 2; k++) {
      const sign = k ? 1 : -1;
      tip
        .set(sign * 2.74, 0.292, 1.636)
        .applyQuaternion(kite.quaternion)
        .add(kite.position);
      for (let j = 0; j < n; j++) {
        const q = j / (n - 1),
          idx = (k * n + j) * 2;
        const p = history[k * n + j];
        const tick = t * 7 - q * 7 + k;
        if (j === 0) p.copy(tip);
        else {
          const last = history[k * n + j - 1];
          drift.set(
            sign * (0.101 + Math.sin(tick) * 0.102),
            Math.sin(tick * 1.541) * 0.22 - 0.243 + 0.201 * speed,
            1,
          );
          drift.applyQuaternion(kite.quaternion).normalize();
          if (reset || last.distanceToSquared(p) > 4) p.copy(last).addScaledVector(drift, step);
          line.subVectors(p, last).normalize().lerp(drift, lag).normalize();
          p.copy(last).addScaledVector(line, step);
        }
        const w = 0.167 * (1 - q * q) + 0.027;
        line.set(w, 0.084 * Math.cos(tick), 0).applyQuaternion(kite.quaternion);
        points.setXYZ(idx, p.x + line.x, p.y + line.y, p.z + line.z);
        points.setXYZ(idx + 1, p.x - line.x, p.y - line.y, p.z - line.z);
      }
    }
    points.needsUpdate = true;
  }
  // @frame-end
  return { mesh, material, update };
}

// Face the lens so a flower, star or tick is readable even in a steep
// bank. The pointer is planted over the actual takeoff or puzzle site.
function landingSign(kind: "flower" | "landmark" | "done") {
  const p = new Paint();
  p.add("bud", night, 0, -0.62, 0, 0.605, 0.998, 0.108, Math.PI)
    .add("orb", night, 0, 0, 0, 1, 1, 0.13)
    .add("orb", cream, 0, 0, 0.041, 0.906, 0.906, 0.124)
    .add("orb", kind === "done" ? 0x07875d : 0x3c2f61, 0, 0, 0.087, 0.792, 0.792, 0.12);
  if (kind === "flower") {
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      p.add("bead", 0xff84a8, Math.sin(a) * 0.406, Math.cos(a) * 0.406, 0.222, 0.235, 0.235, 0.094);
    }
    p.add("bead", 0xffdb32, 0, 0, 0.292, 0.279, 0.279, 0.081);
  } else if (kind === "landmark") {
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4;
      p.add("leaf", honey, 0.219 * Math.sin(a), 0.219 * Math.cos(a), 0.2, 0.221, 0.445, 0.079, 0, 0, -a);
    }
    p.add("bead", 0xffdc4c, 0, 0, 0.26, 0.257, 0.257, 0.09);
  } else {
    p.rod(cream, [-0.47, 0, 0.24], [-0.16, -0.345, 0.24], 0.113).rod(
      cream,
      [-0.16, -0.345, 0.24],
      [0.477, 0.314, 0.24],
      0.113,
    );
  }
  return unmasked(p.bake("flat"));
}

export function kite(
  scene: T.Scene,
  m: Motion,
  ride: SkyRide,
  animals: Record<Climate, T.Group>,
  found: ReadonlySet<string>,
) {
  const k = new T.Group(),
    streamer = streamers(),
    base = footboard();
  k.name = "Wild sky ride";
  const wings = wing(),
    left = wings.frame.clone();
  // The rig, like Drip, is never part of the scenery cutout.
  const bamboo = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x43213e,
    shininess: 26,
    emissive: 0x1a0d12,
  });
  base.material = wings.frame.material = left.material = bamboo;
  left.scale.x = -1;
  k.add(wings.frame, left, base);
  const signs = new T.Group();
  signs.name = "Sky ride stop";
  signs.visible = false;
  const blossom = landingSign("flower"),
    star = landingSign("landmark"),
    tick = landingSign("done");
  signs.add(blossom, star, tick);
  scene.add(k, streamer.mesh, signs);
  const escorts = Object.fromEntries(
    species.map((key) => {
      const animal = animals[key].clone();
      k.add(animal);
      animal.scale.setScalar(1.485);
      animal.visible = false;
      animal.rotation.order = "YXZ";
      return [key, animal];
    }),
  ) as Record<Climate, T.Group>;
  k.visible = streamer.mesh.visible = false;
  const up = new T.Vector3(),
    across = new T.Vector3(),
    back = new T.Vector3(),
    axes = new T.Matrix4(),
    look = new T.Vector3();
  let previous: Climate | "" = "";
  // @frame-begin
  function frame(dt: number, time: number, origin: T.Vector3, eye: T.Vector3, active: boolean) {
    const starting = !k.visible;
    k.visible = active && m.onKite;
    streamer.mesh.visible = k.visible && !m.reduced;
    const stop = ride.destination;
    const range = ride.remaining;
    signs.visible = k.visible && !!stop && range < 95;
    if (signs.visible && stop) {
      const known = found.has(stop.id);
      tick.visible = known;
      star.visible = !known && ride.next === 3;
      blossom.visible = !known && ride.next !== 3;
      const pulse = m.reduced ? 0 : Math.sin(time * 4.39);
      const h = ride.next === 3 ? 11.65 : 6.415;
      signs.position.copy(stop.dir).multiplyScalar(R + stop.floor + h + pulse * 0.211);
      signs.up.copy(stop.dir);
      signs.lookAt(eye);
      const near = T.MathUtils.smoothstep(range, -4.5, 1);
      const far = 1 - T.MathUtils.smoothstep(range, 70, 95);
      signs.scale.setScalar(Math.min(2.9, signs.position.distanceTo(eye) * 0.033) * near * far);
    }
    if (!k.visible) return;
    const key = ride.key;
    if (previous !== key) {
      if (previous !== "") escorts[previous].visible = false;
      previous = key;
      escorts[key].visible = true;
      wings.fabric.material.color.setHex(silk[key][0]);
      streamer.material.color.setHex(silk[key][1]);
    }
    up.copy(origin).normalize();
    across.crossVectors(ride.heading, up).normalize();
    back.crossVectors(across, up);
    k.position.copy(origin);
    k.quaternion.setFromRotationMatrix(axes.makeBasis(across, up, back));
    k.rotateX(m.kitePitch);
    k.rotateZ(m.bank);
    const force = Math.min(1, ride.speed / 31);
    const wave = m.reduced ? 0 : Math.sin(time * 4.7);
    wings.frame.rotation.z = 0.033 * wave - 0.092 * m.bank;
    left.rotation.z = -0.033 * wave - 0.092 * m.bank;
    if (streamer.mesh.visible) streamer.update(time, dt, k, force, starting);
    const friend = escorts[key];
    const greet = m.reduced ? 0 : Math.sin(time * 0.863);
    // Glide to the rider’s left in screen space, even when the camera
    // turns back to watch Drip. Look towards the rider from either side.
    look.subVectors(eye, origin).projectOnPlane(up).normalize();
    const a = look.dot(across),
      b = look.dot(back);
    const span = 2.451 + 0.414 * force;
    const ahead = 1.181 + 0.367 * greet;
    const x = -b * span - a * ahead;
    const z = a * span - b * ahead;
    friend.position.set(x, 1.684 + 0.178 * wave - m.bank * x * 0.85 + m.kitePitch * z * 0.9, z);
    friend.rotation.y = Math.atan2(-x, -z) - 0.236 + 0.357 * greet;
    flap(friend, key, time * 0.863, force, m.reduced);
  }
  // @frame-end
  return frame;
}

// The Aletian gardens. Build coral colonies once, swim whole shoals in two
// instanced draws and recycle the same motes and bubbles for the entire dive.
import * as T from "three";
import { point, pickups, secrets, currents } from "./atlas";
import { direction, height, R } from "./world";
import { Paint, anchored, randomStream, clearView } from "./models";

const ink = 0x17264c,
  white = 0xfff9de,
  gold = 0xffbe41,
  red = 0xf35266;
type Random = () => number;

function coral(p: Paint, c: number, tip: number, rand: Random) {
  for (const s of [-1, 1]) {
    const h = 0.75 + rand() * 0.418;
    p.rod(c, [0, 0, 0], [s * 0.46, h * 0.53, 0], 0.131)
      .rod(c, [s * 0.46, h * 0.53, 0], [s * 0.59, h + 0.58, -0.056], 0.09)
      .rod(c, [s * 0.5, h * 0.884, 0], [s * 0.93, h + 0.092, 0.088], 0.073)
      .rod(c, [s * 0.93, h + 0.092, 0.088], [s * 0.96, h + 0.36, 0], 0.061)
      .add("bloom", c, s * 0.46, h * 0.53, 0, 0.148)
      .add("bloom", c, s * 0.93, h + 0.092, 0.088, 0.082)
      .add("bead", tip, s * 0.59, h + 0.56, -0.056, 0.109)
      .add("bead", tip, s * 0.96, h + 0.36, 0, 0.078);
  }
  p.add("stone", 0x237378, 0, 0, 0, 0.672, 0.537, 0.645)
    .rod(c, [0, -0.23, 0], [0.152, 1.782, 0], 0.142)
    .rod(c, [0.08, 1.15, 0], [-0.286, 1.37, 0.28], 0.098)
    .rod(c, [-0.286, 1.37, 0.28], [-0.32, 1.784, 0.323], 0.071)
    .add("bead", tip, 0.151, 1.774, 0, 0.157)
    .add("bead", tip, -0.32, 1.79, 0.323, 0.084);
}
function sponge(p: Paint, rand: Random) {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.61,
      r = 0.41 + rand() * 0.185,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      h = rand() * 0.67 + 0.8;
    p.add("column", i % 2 ? 0xbd59b3 : 0x8e6acd, x, h * 0.39, z, 0.217, h, 0.217)
      .add("column", ink, x, h * 0.893, z, 0.186, 0.05, 0.196)
      .add("band", i % 2 ? 0xff9bc8 : 0xc9a7ff, x, h * 0.91, z, 0.225, 0.225, 0.22, Math.PI / 2);
  }
}
// Leave a clear cylinder around each gem and discovery. This also checks
// the full length of a swaying kelp blade, not just its root in the sand.
const clues = [
  ...pickups.filter((p) => p.region === "sea").map((p) => p.pos),
  ...secrets.filter((s) => s.region === "sea").map((s) => s.pos.clone().setLength(s.pos.length() + 0.78)),
  ...currents,
  point("sea", -20, -47, 1),
  point("sea", -20, -45, 2),
  point("sea", -19, -44, 3),
  point("sea", -20, -48, 5),
];
function blocksRoute(base: T.Vector3, length: number, radius: number) {
  const up = base.clone().normalize(),
    d = new T.Vector3();
  for (const clue of clues) {
    d.subVectors(clue, base);
    d.addScaledVector(up, -T.MathUtils.clamp(d.dot(up), 0, length));
    if (d.lengthSq() < radius * radius) return true;
  }
  return false;
}
function gardens() {
  const p = new Paint(),
    l = new Paint(),
    rand = randomStream(32023);
  const points = [
    [-21, -34],
    [-17, -36],
    [-15, -32],
    [-22, -42],
    [-25, -34],
    [-9, -32],
    [-8, -40],
    [-2, -29],
    [0, -37],
    [8, -38],
    [5, -46],
    [7, -55],
    [-16, -55],
    [-2, -53],
    [-8, -61],
    [-5, -48],
    [16, -65],
    [9, -61],
    [21, -60],
  ];
  for (const [u, v] of points)
    for (let i = 0; i < 14; i++) {
      const a = i * 2.414,
        r = 1.49 + rand() * 3.34;
      const x = u + Math.sin(a) * r,
        z = v + Math.cos(a) * r;
      // Keep the racing line and the main road up to the palace clear.
      if (Math.abs(x + 8) < 2.78 && z < -22 && z > -55) continue;
      let pos = point("sea", x, z);
      if (pos.length() > R - 3) continue;
      const size = rand() * 0.678 + 0.64;
      const room = 0.64 + size * 1.15;
      for (let n = 1; n <= 4 && blocksRoute(pos, 1.98 * size, room); n++) {
        const a = n * 2.4 + i;
        pos = point("sea", x + 2.1 * Math.sin(a), z + 2.1 * Math.cos(a));
      }
      if (pos.length() > R - 3 || blocksRoute(pos, 1.98 * size, room)) continue;
      const deep = pos.length() < R - 23;
      p.at(pos, rand() * 3.14, size);
      if (i === 0 || i === 3 || i === 6) {
        const c = deep ? 0x646cff : rand() > 0.48 ? red : 0xfc8b56;
        coral(p, c, deep ? 0x34f5ff : 0xffc797, rand);
      } else if (i === 1) sponge(p, rand);
      else {
        p.add("rock", i % 2 ? 0x226e7a : 0x46768e, 0, -0.17, 0, 0.889, 0.84, 0.72, rand() * 1.5, i).add(
          "rock",
          deep ? 0x6d69b9 : 0x57b49d,
          0.065,
          0.17,
          -0.11,
          0.78,
          0.528,
          0.64,
          0,
          0.7,
        );
        for (let j = 0; j < 6; j++) {
          const b = (j * Math.PI) / 3,
            h = 0.57 + rand() * 0.647;
          p.add(
            "leaf",
            deep ? 0x5892ed : j % 2 ? 0x45c897 : 0x65d99f,
            0.42 * Math.sin(b),
            0.209,
            0.42 * Math.cos(b),
            0.19,
            h,
            0.093,
            0.64,
            b,
          );
        }
        if (deep || i % 5 === 0)
          l.at(pos, a, size).add("bead", deep ? 0x8ffcff : 0xffbf72, 0, 0.65, 0, 0.275, 0.44, 0.258);
      }
    }
  const g = new T.Group();
  g.add(p.bake("soft"), l.bake("glow"));
  return g;
}

// Thin curved strips with a sinusoidal sway weighted towards the top.
function forest() {
  const rand = randomStream(27823),
    xyz: number[] = [],
    uv: number[] = [],
    colors: number[] = [];
  const indices: number[] = [],
    c = new T.Color();
  for (const [u, v] of [
    [-15, -29],
    [-24, -38],
    [-14, -46],
    [-3, -33],
    [4, -39],
    [-13, -54],
    [0, -57],
    [8, -68],
    [19, -66],
  ]) {
    for (let i = 0; i < 23; i++) {
      const a = rand() * 6.28,
        r = 0.83 + rand() * 3.79;
      const dir = direction(u + Math.cos(a) * r, v + Math.sin(a) * r),
        h = height(dir);
      const up = dir.clone(),
        pos = dir.multiplyScalar(R + h - 0.19),
        w = rand() * 0.186 + 0.071;
      const length = Math.min(-h - 0.76, 1.609 + rand() * 4.936);
      if (length < 0.7 || blocksRoute(pos, length, 1.23)) continue;
      const j = xyz.length / 3;
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        c.setHex(h < -21 ? 0x454693 : 0x095456).lerp(
          new T.Color(h < -21 ? 0x4de6ff : i % 2 ? 0x5bf8a2 : 0xb2df79),
          t,
        );
        const width = w * Math.sin(t * 2.78 + 0.36),
          x = 0.238 * Math.sin(t * 7.62 + i);
        for (const s of [-1, 1]) {
          xyz.push(
            pos.x + up.x * t * length + Math.cos(a) * s * width + x,
            pos.y + up.y * t * length,
            pos.z + up.z * t * length + Math.sin(a) * s * width,
          );
          uv.push(s, t);
          colors.push(c.r, c.g, c.b);
        }
        if (k === 0) continue;
        const n = j + k * 2;
        indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
      }
    }
  }
  const geo = new T.BufferGeometry(),
    clock = { value: 0 };
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const mat = clearView(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  const focus = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    focus.call(mat, shader, renderer);
    shader.uniforms.swayTime = clock;
    shader.vertexShader =
      "uniform float swayTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      transformed.x+=uv.y*uv.y*0.6*sin(1.9*swayTime+uv.y*2.8+position.z*0.64);
      transformed.z+=uv.y*0.38*cos(1.5*swayTime+position.x*1.2);`,
      );
  };
  return { mesh: new T.Mesh(geo, mat), clock };
}

// Bend only the rear half, so the face and the gold guide stripe stay
// readable. Every instance has its own phase, still in two school draws.
function fish(body: number, clock: { value: number }, detail = false) {
  const p = new Paint();
  p.add(detail ? "clay" : "bead", body, 0, 0, 0, 0.161, 0.229, 0.409)
    .add("bloom", gold, 0, 0.188, -0.029, 0.039, 0.124, 0.134, -0.39)
    .add("bloom", 0xffecd1, 0, -0.106, 0.117, 0.137, 0.112, 0.242, 0.168);
  for (const s of [-1, 1]) {
    p.add(
      detail ? "plume" : "bloom",
      red,
      0,
      0.077 * s,
      -0.436,
      0.034,
      0.193,
      0.088,
      -s * 0.85,
      0,
      s < 0 ? Math.PI : 0,
    )
      .add(detail ? "orb" : "bloom", ink, 0.123 * s, 0.038, 0.229, 0.044, 0.071, 0.058)
      .add("bloom", white, 0.169 * s, -0.029, -0.016, 0.142, 0.043, 0.092, 0, s * 0.713);
    if (detail)
      p.add("bead", white, s * 0.163, 0.061, 0.252, 0.019).add(
        "orb",
        0xff7175,
        0.131 * s,
        -0.042,
        0.176,
        0.037,
        0.026,
        0.062,
      );
  }
  if (detail) {
    p.add("arch", ink, 0, -0.028, 0.399, 0.05, 0.034, 0.036, 0, 0, Math.PI);
    for (let j = 0; j < 3; j++) {
      const n = j === 1 ? 1 : 0.879;
      p.add("orb", gold, 0, 0, 0.153 - j * 0.169, 0.174 * n, 0.244 * n, 0.046);
    }
  }
  const obj = p.bake("satin");
  obj.material = clearView(new T.MeshPhongMaterial({ vertexColors: true, specular: 0x564354, shininess: 23 }));
  const before = obj.material.onBeforeCompile;
  obj.material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.tailTime = clock;
    shader.vertexShader =
      "uniform float tailTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      float phase=tailTime*10.4;
      #ifdef USE_INSTANCING
        phase+=float(gl_InstanceID)*1.471;
      #endif
      transformed.x+=sin(phase+position.z*5.)*.16*smoothstep(.01,.578,-position.z);`,
      );
  };
  obj.material.customProgramCacheKey = () => "drip-tail";
  return obj;
}

function shoal(color: number, count: number, clock: { value: number }) {
  const f = fish(color, clock);
  const mesh = new T.InstancedMesh(f.geometry, f.material, count);
  mesh.frustumCulled = false;
  return mesh;
}
function jelly() {
  const p = new Paint(),
    l = new Paint(),
    g = new T.Group();
  p.add("cap", 0xe568bc, 0, 0.505, 0, 0.729, 0.92, 0.723)
    .add("ring", 0xffbdd6, 0, 0.142, 0, 0.709, 0.709, 1.497, Math.PI / 2)
    .add("arch", ink, 0, 0.33, 0.684, 0.085, 0.046, 0.084, 0, 0, Math.PI);
  for (let j = 0; j < 9; j++) {
    const a = (j * 6.283) / 9,
      x = Math.cos(a),
      z = Math.sin(a);
    const tint = j % 2 ? 0xae9bf8 : 0x86e9f5;
    l.add("bead", j % 2 ? 0xffb7f8 : 0xffd9ea, x * 0.637, 0.104, z * 0.637, 0.118, 0.156, 0.116).add(
      "bloom",
      0xffbddf,
      x * 0.443,
      0.807,
      z * 0.443,
      0.071,
      0.054,
      0.073,
    );
    let px = x * 0.415,
      py = 0.151,
      pz = z * 0.415;
    for (let step = 1; step <= 4; step++) {
      const k = step / 4;
      const slither = 0.096 * Math.sin(j * 3 + k * 5);
      const r = 0.422 - 0.16 * k;
      const u = x * r + slither,
        v = 0.151 - (1.186 + (j % 3) * 0.373) * k,
        w = z * r;
      l.rod(tint, [px, py, pz], [u, v, w], 0.049 - 0.026 * k);
      px = u;
      py = v;
      pz = w;
    }
    l.add("bloom", 0xffebe3, px, py, pz, 0.054, 0.071, 0.054);
  }
  for (const s of [-1, 1]) {
    p.add("orb", ink, s * 0.222, 0.435, 0.616, 0.072, 0.1, 0.074)
      .add("bead", white, s * 0.222 - 0.022, 0.459, 0.689, 0.023)
      .add("bead", 0xff9faa, s * 0.334, 0.366, 0.596, 0.062, 0.029, 0.036);
  }
  g.add(p.bake("enamel"), l.bake("glow"));
  return g;
}
function giant() {
  // A manta with a whale's great soft belly. Its slow breathing is the
  // heartbeat of the trench. Build its fins around two independent pivots.
  const g = new T.Group(),
    p = new Paint(),
    l = new Paint();
  p.add("clay", 0x313476, 0, 0, 0, 2.984, 2.13, 5.14)
    .add("clay", 0x8fccdb, 0, -0.911, 0.328, 2.714, 1.382, 4.64)
    .add("orb", 0x23336a, 0, -0.12, -4.38, 1.782, 1.192, 3.258, 0.128)
    .add("plume", 0x6081c2, 0, 1.63, -1.11, 0.55, 1.744, 1.66, -0.48)
    .add("orb", ink, 0, -0.643, 4.777, 1.078, 0.112, 0.297);
  for (const s of [-1, 1]) {
    p.add("arch", ink, s * 1.679, 0.114, 4.162, 0.362, 0.159, 0.343, 0, s * 0.86, 0)
      .add("orb", 0x9174bf, s * 1.846, -0.138, 3.95, 0.352, 0.131, 0.082, 0, s * 0.893)
      .add("orb", 0x5277ad, s * 1.491, 0.734, 4.071, 0.314, 0.101, 0.074, 0, s * 0.68)
      .add("pebble", 0x3851a1, s * 1.344, -0.36, -7.023, 1.094, 0.484, 2.943, 0, s * -0.904);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      l.add(
        "bead",
        i % 2 ? 0x86bcfc : 0x75ecff,
        s * 2.808 * Math.sin(a),
        0.737,
        -4.775 * Math.cos(a),
        0.139 + (i % 3) * 0.057,
      );
    }
    const wing = new Paint()
      .add("clay", 0x38438b, s * 1.67, -0.248, -0.639, 2.994, 0.523, 1.768, 0.319, s * 0.484, -s * 0.139)
      .add("pebble", 0x366cab, s * 3.988, -0.408, -2.214, 2.291, 0.303, 0.966, 0, s * 0.748)
      .bake("enamel");
    wing.position.set(s * 2.185, 0.097, 0.07);
    g.add(wing);
  }
  g.add(p.bake("enamel"), l.bake("glow"));
  const pivot = new T.Group();
  anchored(pivot, point("sea", 15, -65, 9), -0.51);
  pivot.add(g);
  return { pivot, g };
}

function sunlight() {
  // Additive tapered shafts, fading towards the floor and the camera.
  const geometry = new T.CylinderGeometry(0.43, 2.89, 1, 14, 2, true);
  const material = new T.ShaderMaterial({
    uniforms: { sunlit: { value: 1 }, ripple: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 coords;varying float d;
    void main(){
      coords=uv;
      vec4 p=modelViewMatrix*vec4(position,1.);
      d=-p.z;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec2 coords;varying float d;
    uniform float sunlit,ripple;
    void main(){
      float wave=.67+.33*sin(ripple*1.14+coords.x*37.69+coords.y*5.);
      float level=sin(coords.y*3.14);
      float haze=smoothstep(1.,6.,d)*(1.-smoothstep(20.,41.,d));
      gl_FragColor=vec4(.46,.94,1.,wave*level*sunlit*haze*.107);
    }`,
  });
  const g = new T.Group();
  for (const [x, z] of [
    [-14, -32],
    [-10, -35],
    [0, -35],
    [-18, -40],
    [-11, -43],
    [-7, -43],
    [2, -46],
    [-2, -51],
    [-12, -55],
    [-7, -58],
    [4, -54],
    [15, -61],
  ]) {
    const v = direction(x, z),
      depth = -height(v);
    const object = new T.Mesh(geometry, material);
    anchored(object, v.multiplyScalar(R - depth / 2));
    object.rotateZ(-0.32);
    object.scale.y = depth * 1.16;
    g.add(object);
  }
  return { g, light: material.uniforms };
}

export function reef(scene: T.Scene, progress: { found: Set<string> }) {
  const water = new T.Group();
  const gardensBelow = gardens(),
    kelp = forest(),
    creature = giant(),
    rays = sunlight();
  const swimTime = { value: 0 };
  const leader = fish(0x108cca, swimTime, true);
  const icon = new Paint().add("leaf", 0xffffaf, 0, 0.612, 0, 0.061, 0.207, 0.061).bake("glow");
  leader.add(icon);
  leader.scale.setScalar(2.08);
  const schools = [shoal(0xff8241, 36, swimTime), shoal(0x6affdd, 24, swimTime)];
  const origins = [
    [-13, -31, -6],
    [-3, -42, -11],
    [-19, -44, -12],
    [1, -49, -9],
    [10, -56, -17],
  ];
  const jellyHome = [
    [-16, -37, 8],
    [-21, -41, 9],
    [-2, -55, 5],
    [9, -55, 9],
    [11, -65, 4],
    [21, -65.5, 6],
    [9, -65, 5],
    [17, -68, 4],
  ];
  const parent = jelly();
  const jellies = jellyHome.map(([x, z, h], i) => {
    const g = parent.clone();
    anchored(g, point("sea", x, z, h));
    g.scale.setScalar(0.71 + (i % 3) * 0.281);
    return g;
  });
  const motes = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    clearView(new T.MeshBasicMaterial({ color: 0xb3faff, transparent: true, opacity: 0.51, depthWrite: false })),
    400,
  );
  motes.frustumCulled = false;
  const rand = randomStream(7456);
  const flecks = Array.from({ length: 400 }, (_, i) => {
    const a = rand() * 0.7,
      r = rand() * 29;
    const u = i < 240 ? rand() * 39 - 26 : 9 + Math.floor((i - 240) / 40) * 3 + Math.sin(a);
    const v = i < 240 ? -26 - rand() * 34 : -47 - r * 0.65;
    const dir = direction(u, v),
      h = Math.max(0.15, -height(dir));
    const radius = rand() * 0.039 + 0.011;
    return { dir, h, phase: rand() * h, radius };
  });
  water.add(gardensBelow, kelp.mesh, creature.pivot, rays.g, leader, ...schools, ...jellies, motes);
  scene.add(water);
  const o = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    normal = new T.Vector3(),
    bearing = new T.Vector3(),
    previous = new T.Vector3(),
    center = point("sea", -3, -47, 9);
  let yaw = -1.77;
  // @frame-begin
  function frame(t: number, day: number, active: boolean, pos: T.Vector3, guide: T.Vector3, full: boolean) {
    water.visible = active && pos.distanceToSquared(center) < 59 * 59 && pos.length() < R + 1.2;
    if (!water.visible) return;
    swimTime.value = kelp.clock.value = t;
    rays.g.visible = full;
    rays.light.ripple.value = t;
    rays.light.sunlit.value = 0.37 + 0.63 * day;
    creature.pivot.visible = pos.distanceToSquared(creature.pivot.position) < 32 ** 2;
    creature.g.position.y = 0.44 * Math.sin(t * 0.94);
    creature.g.rotation.x = 0.085 * Math.sin(t * 0.74);
    creature.g.children[0].rotation.z = Math.sin(t * 0.89 - 0.36) * 0.24;
    creature.g.children[1].rotation.z = -creature.g.children[0].rotation.z;
    for (let i = 0; i < jellies.length; i++) {
      const g = jellies[i];
      g.visible = g.position.distanceToSquared(pos) < 31 ** 2;
      if (!g.visible) continue;
      const y = 0.526 * Math.sin(t * 1.64 + i);
      g.children[1].position.y = g.children[0].position.y = y;
      g.children[0].scale.set(1 + y * 0.176, 1 - y * 0.253, 1 + y * 0.176);
      g.children[1].rotation.x = y * 0.351;
    }
    leader.visible = !progress.found.has("fish");
    leader.position.copy(guide).addScaledVector(normal.copy(guide).normalize(), 0.163 * Math.sin(t * 4));
    bearing.copy(guide).sub(previous);
    if (previous.lengthSq() && bearing.lengthSq() > 0.000001) yaw = Math.atan2(bearing.x, bearing.z);
    leader.quaternion.setFromUnitVectors(up, normal);
    leader.rotateY(yaw + 0.081 * Math.sin(t * 11));
    previous.copy(guide);
    for (let i = 0; i < origins.length; i++) {
      const [x, z, h] = origins[i],
        mesh = schools[i < 3 ? 0 : 1];
      for (let j = 0; j < 12; j++) {
        const n = j % 4,
          a = t * 0.414 + i * 1.477 - 0.219 * n + (j % 3) * 0.04;
        const x1 = x + Math.sin(a) * (4.13 + (j % 5) * 0.34),
          z1 = z + Math.cos(a) * (2.56 + (j % 4) * 0.41);
        o.position
          .set(x1, R, z1)
          .normalize()
          .multiplyScalar(R + h + Math.sin(1.683 * a + 3 * j) * 1.132);
        o.rotation.set(0.15 * Math.sin(t * 3 + j), a + 1.57 + 0.116 * Math.sin(t * 10 - j), 0.164);
        o.scale.setScalar(0.513 + 0.231 * (j % 4));
        o.updateMatrix();
        mesh.setMatrixAt((i % 3) * 12 + j, o.matrix);
      }
    }
    schools[0].instanceMatrix.needsUpdate = schools[1].instanceMatrix.needsUpdate = true;
    const count = full ? flecks.length : 150;
    o.rotation.set(0, 0, 0);
    let total = 0;
    for (let i = 0; i < count; i++) {
      const f = flecks[i];
      const h = (f.phase + t * (0.31 + (i % 6) * 0.077)) % f.h;
      o.position.copy(f.dir).multiplyScalar(R - h);
      if (o.position.distanceToSquared(pos) > 26 ** 2) continue;
      o.position.x += 0.176 * Math.sin(t * 1.149 + i);
      o.scale.setScalar(f.radius * (0.82 + 0.37 * Math.sin(i + t * 3)));
      o.updateMatrix();
      motes.setMatrixAt(total++, o.matrix);
    }
    motes.count = total;
    if (total) motes.instanceMatrix.needsUpdate = true;
  }
  // @frame-end
  function warmup(on: boolean) {
    water.visible = creature.pivot.visible = rays.g.visible = leader.visible = on;
    motes.count = on ? 1 : 0;
    for (const o of jellies) o.visible = on;
  }
  return { frame, warmup };
}

// Open-water wildlife. Small schools turn around distant reefs, part when
// Drip swims through and return to their shoal. Nothing here is collectible.
import * as T from "three";
import { Paint, clearView, randomStream } from "./models";
import { climateAt, height, R, siteFrame, Vicinity } from "./world";
import type { Landscape } from "./habitats";
import type { Climate } from "./climate";

const tau = 2 * Math.PI;
const shapes = ["ray", "puff", "fin", "dart"] as const;
type Shape = (typeof shapes)[number];
const catchment: Record<Climate, [Shape, number, number]> = {
  meadow: ["puff", 0xffd867, 0xff827c],
  sea: ["fin", 0x68d7ff, 0xffbf79],
  highlands: ["ray", 0xffc16a, 0xff9a64],
  copper: ["dart", 0xff9770, 0xffc045],
  forest: ["fin", 0xa7ef54, 0x52eeba],
  fire: ["ray", 0xff745f, 0xffb844],
  ice: ["dart", 0xa4ecff, 0xb39dff],
  star: ["ray", 0xd597ff, 0x99b4ff],
  picnic: ["puff", 0xff8493, 0xffc15b],
  bells: ["puff", 0xffff6f, 0xffab65],
  whistle: ["dart", 0x72ebe0, 0xbafe84],
  morning: ["fin", 0xffb1cc, 0xffb888],
};
const ink = 0x201236,
  cream = 0xfff2d9;
function fish(style: Shape) {
  const p = new Paint(true);
  const ray = style === "ray",
    puff = style === "puff",
    dart = style === "dart";
  const x = ray ? 0.333 : puff ? 0.32 : dart ? 0.158 : 0.159;
  const y = ray ? 0.126 : puff ? 0.33 : dart ? 0.18 : 0.326;
  const z = ray ? 0.427 : puff ? 0.339 : dart ? 0.572 : 0.385;
  p.add("orb", 0xffffff, 0, 0, 0, x, y, z).add(
    "bloom",
    cream,
    0,
    -0.413 * y,
    z * 0.098,
    x * 0.933,
    y * 0.626,
    z * 0.798,
  );
  for (const sign of [-1, 1]) {
    p.add(
      "bloom",
      ink,
      x * (ray ? 0.621 : 0.796) * sign,
      y * (ray ? 0.691 : 0.19),
      z * 0.566,
      0.048,
      0.066,
      0.062,
    ).add("bloom", 0xffffff, x * (ray ? 0.683 : 0.978) * sign, y * (ray ? 0.926 : 0.242), z * 0.642, 0.018);
    if (ray) {
      p.add("leaf", 0xe4ceff, 0.319 * sign, -0.004, -0.031, 0.736, 0.086, 0.325, 0, sign * 0.271).add(
        "plume",
        cream,
        0.178 * sign,
        -0.051,
        0.401,
        0.036,
        0.146,
        0.042,
        1.258,
      );
    } else {
      p.add("bloom", 0xffd8a1, 0, y * 0.381 * sign, -z * 1.054, x * 0.276, y * 0.754, 0.124, -0.731 * sign).add(
        "leaf",
        0xfdfdff,
        x * sign,
        -y * 0.152,
        0.01,
        0.161,
        0.04,
        0.109,
        0,
        sign * 0.713,
      );
      if (puff)
        for (let i = 0; i < 4; i++) {
          const h = sign * (0.14 + 0.629 * (i % 2));
          p.add("diamond", 0xdb7c54, 0.72 * x * sign, y * h, z * (-0.61 + 0.358 * i), 0.059, 0.085, 0.066);
        }
    }
  }
  if (ray) {
    p.add("leaf", 0xe8b7ff, 0, 0, -0.64, 0.044, 0.042, 0.515, 0.092).add(
      "bloom",
      cream,
      0,
      0.042,
      -1.111,
      0.044,
      0.047,
      0.113,
    );
    for (let k = 0; k < 3; k++) p.add("bloom", cream, 0, y * 0.86, 0.188 - 0.145 * k, 0.073, 0.041, 0.056);
  } else if (!puff) {
    p.add("leaf", 0xffca92, 0, 0.204, 0.033, 0.05, dart ? 0.117 : 0.253, 0.206, -0.332);
    for (let k = -1; k <= 1; k++) {
      const size = k ? 0.884 : 1;
      p.add(
        "bloom",
        k === 0 ? 0xffe8ca : 0x9f7aa8,
        0,
        0.012,
        k * 0.383 * z,
        x * size * 1.13,
        y * size * 1.095,
        0.054,
      );
    }
  }
  return p.bake("satin").geometry;
}
function bodies(style: Shape, t: { value: number }) {
  const mat = clearView(new T.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x5b465f }));
  const install = mat.onBeforeCompile;
  mat.onBeforeCompile = function (shader, renderer) {
    install.call(this, shader, renderer);
    shader.uniforms.tideTime = t;
    shader.vertexShader =
      "uniform float tideTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
  #include <begin_vertex>
  float phase=tideTime+instanceMatrix[3].x*.263+instanceMatrix[3].z*.391;
  float tip=smoothstep(0.,.73,-position.z);
  transformed.x+=.162*tip*sin(phase*4.1+position.z*2.74);
  ${
    style === "ray"
      ? "float wing=smoothstep(.16,1.,abs(position.x)); transformed.y+=wing*(.285*sin(phase*1.87-wing*.64)-.068);"
      : "transformed.y+=smoothstep(.23,.49,abs(position.x))*.056*cos(phase*5.88);"
  }
  `,
      );
  };
  mat.customProgramCacheKey = () => (style === "ray" ? "shoal-wings" : "shoal-fins");
  const batch = new T.InstancedMesh(fish(style), mat, 72);
  batch.name = style + " school";
  batch.frustumCulled = false;
  batch.count = 0;
  batch.visible = false;
  batch.setColorAt(0, new T.Color());
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return batch;
}

type School = {
  axis: T.Vector3;
  x: T.Vector3;
  z: T.Vector3;
  origin: T.Vector3;
  reach: number;
  a: number;
  speed: number;
  turn: number;
  style: Shape;
  tint: T.Color;
  accent: T.Color;
  area: Climate;
  scatter: number;
};
export function schools(map: Landscape) {
  const all: School[] = [];
  const seed = randomStream(32157);
  const probe = new T.Vector3();
  const pillars = [
    ...(map.get("stack") || []),
    ...(map.get("ice") || []).filter((o) => o.position.length() < R),
  ].map((s) => ({
    axis: s.position.clone().normalize(),
    radius: s.position.length() < R - 2 ? s.size : 4.17 * s.size,
  }));
  for (const form of ["reef", "violet", "kelp"] as const) {
    for (const { position } of map.get(form) || []) {
      const axis = position.clone().normalize(),
        deep = height(axis);
      if (deep > -5) continue;
      const area = climateAt(axis),
        { right: x, back: z } = siteFrame(axis);
      // Sample the perimeter too. Turn away from steep coasts, and leave a
      // clear radius for the outermost pair as they swerve around Drip.
      let highest = deep;
      let reach = 2.98 + seed() * 2.02;
      // Leave clearance even at full scatter. A shoal can circle its own
      // sea stack, but a second column on the perimeter blocks the route.
      let limit = 9;
      for (const column of pillars) {
        const d2 = axis.distanceToSquared(column.axis);
        if (d2 > (21 / R) ** 2) continue;
        const d = Math.sqrt(d2) * R;
        if (d < 0.13) reach = Math.max(reach, column.radius + 2.49);
        else limit = Math.min(limit, d - column.radius - 2.61);
      }
      if (reach > limit) continue;
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12;
        probe
          .copy(axis)
          .addScaledVector(x, (Math.sin(a) * (reach + 1.83)) / R)
          .addScaledVector(z, (Math.cos(a) * (reach + 1.83)) / R)
          .normalize();
        highest = Math.max(highest, height(probe));
      }
      if (highest > -3.79) continue;
      const [style, main, light] = catchment[area];
      all.push({
        axis,
        x,
        z,
        area,
        style,
        origin: axis.clone().multiplyScalar(R + Math.max(highest + 1.91, deep * 0.46)),
        reach,
        a: seed() * tau,
        speed: 0.24 + seed() * 0.245,
        turn: seed() < 0.5 ? 1 : -1,
        tint: new T.Color(main),
        accent: new T.Color(light),
        scatter: 0,
      });
    }
  }
  return all;
}

export function shoals(scene: T.Scene, map: Landscape) {
  const groups = schools(map);
  const vicinity = new Vicinity(groups, 61);
  const t = { value: 0 };
  const batches = Object.fromEntries(
    shapes.map((style) => {
      const batch = bodies(style, t);
      scene.add(batch);
      return [style, batch];
    }),
  ) as Record<Shape, ReturnType<typeof bodies>>;
  const position = new T.Vector3(),
    forward = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3();
  const basis = new T.Matrix4(),
    size = new T.Vector3();
  const smooth = T.MathUtils.smoothstep;
  // @frame-begin
  function frame(
    dt: number,
    time: number,
    foot: T.Vector3,
    axis: T.Vector3,
    eye: T.Vector3,
    active: boolean,
    full: boolean,
    reduced: boolean,
  ) {
    for (let i = 0; i < shapes.length; i++) {
      const batch = batches[shapes[i]];
      batch.visible = false;
      batch.count = 0;
    }
    if (!active || foot.lengthSq() > (R + 4.2) ** 2 || eye.lengthSq() > (R + 9.49) ** 2) return;
    t.value = time * (reduced ? 0.483 : 1);
    const local = vicinity.near(axis);
    const range = full ? 43 : 28;
    for (let i = 0; i < local.length; i++) {
      const q = local[i],
        d2 = q.origin.distanceToSquared(eye);
      if (d2 > range * range) continue;
      const batch = batches[q.style];
      const fade = 1 - smooth(Math.sqrt(d2), range - 9, range);
      const close = 1 - smooth(Math.abs(Math.sqrt(q.origin.distanceToSquared(foot)) - q.reach), 0.34, 3.6);
      q.scatter += (close - q.scatter) * (1 - Math.exp(-dt * (close > q.scatter ? 4.91 : 1.56)));
      const n = full ? 5 : 3;
      for (let j = 0; j < n && batch.count < 72; j++) {
        const dir = q.turn;
        const angle = q.a + dir * (t.value * q.speed - j * 0.316);
        const a = Math.sin(angle),
          b = Math.cos(angle);
        const lane = (j % 2 ? 1 : -1) * (0.29 + 0.24 * Math.sin(q.a + j * 8.4));
        const radius = q.reach + lane + q.scatter * (lane > 0 ? 1.21 : -0.99);
        const h = angle * 2.42 + j * 1.836;
        const lift = 0.286 * Math.sin(h) + lane + q.scatter * Math.sin(j * 2.63) * 0.383;
        position
          .copy(q.origin)
          .addScaledVector(q.x, a * radius)
          .addScaledVector(q.z, b * radius)
          .addScaledVector(q.axis, lift);
        forward
          .copy(q.x)
          .multiplyScalar(b * dir)
          .addScaledVector(q.z, -a * dir)
          .addScaledVector(q.axis, (0.68 * Math.cos(h) * dir) / radius)
          .normalize();
        right.crossVectors(q.axis, forward).normalize();
        up.crossVectors(forward, right);
        basis.makeBasis(right, up, forward).setPosition(position);
        const scale = fade * (j === 0 ? 1.12 : 0.681 + 0.148 * Math.sin(9.81 * j + q.a));
        basis.scale(size.setScalar(scale));
        const index = batch.count++;
        batch.setMatrixAt(index, basis);
        batch.setColorAt(index, j === 1 || j === 3 ? q.accent : q.tint);
      }
    }
    for (let i = 0; i < shapes.length; i++) {
      const batch = batches[shapes[i]];
      if (!batch.count) continue;
      batch.visible = true;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  }
  // @frame-end
  return frame;
}

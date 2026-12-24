// Bake the little painted pieces of a landmark into one coloured mesh.
// Source primitives are shared. Only the final position/normal/colour arrays
// are uploaded to the GPU. Coordinates are local metres, with +Y up.
import * as T from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cel, dabGLSL, inked, inkLine } from "./cel";
import { blightUniforms, drainedGLSL, witherGLSL } from "./blight";

// Six flat centres with a soft bevel along the twelve edges. Built once
// and shared by painted props and the legacy instanced scenery.
export function softBox(rounding = 0.109) {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const pos = g.getAttribute("position"),
    n = g.getAttribute("normal");
  const v = new T.Vector3(),
    core = new T.Vector3(),
    radius = new T.Vector3();
  const r = T.MathUtils.clamp(rounding, 0.012, 0.38);
  const cut = (x: number) => Math.sign(x) * (Math.abs(x) > 0.3 ? 0.5 : 0.5 - r);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.set(cut(v.x), cut(v.y), cut(v.z));
    core.copy(v).clampScalar(r - 0.5, 0.5 - r);
    radius.subVectors(v, core).normalize();
    v.copy(core).addScaledVector(radius, r);
    pos.setXYZ(i, v.x, v.y, v.z);
    n.setXYZ(i, radius.x, radius.y, radius.z);
  }
  return g;
}

// Profiles run from foot to tip. Turning a silhouette gives the cap a real
// rolled brim and the feathers a tapered end even when seen edge on.
function turned(points: number[][], sides = 10) {
  const lathe = new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x, y)),
    sides,
  );
  // Close the last meridian exactly. sin(2π) otherwise leaves a narrow
  // crack that a ray can pass through at the foot of a race window.
  const pos = lathe.getAttribute("position");
  for (let i = 0; i < points.length; i++) pos.setX(i + points.length * sides, pos.getX(i));
  return lathe;
}

// A weathered boulder. It keeps the twelve faces the scenery was built on, so
// nothing moves, and wears their corners down. `worn` is how far, from 0 to 1.
function boulder(worn: number) {
  const g = mergeVertices(new T.IcosahedronGeometry(1, 2).deleteAttribute("uv").deleteAttribute("normal")),
    pos = g.getAttribute("position"),
    v = new T.Vector3(),
    long = (1 + Math.sqrt(5)) / 2,
    faces: T.Vector3[] = [];
  for (const a of [-1, 1])
    for (const b of [-long, long])
      faces.push(new T.Vector3(0, a, b), new T.Vector3(a, b, 0), new T.Vector3(b, 0, a));
  for (const f of faces) f.normalize();
  const sharp = T.MathUtils.lerp(46, 11, worn);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let sum = 0;
    for (const f of faces) sum += Math.exp(sharp * v.dot(f));
    const chip = 0.022 * Math.sin(v.x * 9 + v.y * 5) * Math.cos(v.z * 8 - v.y * 6);
    v.multiplyScalar(0.8 / (Math.log(sum) / sharp) + chip);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// A round mass of leaves. The points break its outline and catch the light at
// their own angles, so the edge of the shade is as ragged as the silhouette.
function leafy() {
  const core = new T.SphereGeometry(0.93, 12, 8),
    pos = Array.from(core.attributes.position.array),
    normal = Array.from(core.attributes.normal.array),
    index = Array.from(core.index!.array),
    out = new T.Vector3(),
    along = new T.Vector3(),
    side = new T.Vector3(),
    v = new T.Vector3(),
    random = randomStream(4127),
    leaves = 120;
  for (let i = 0; i < leaves; i++) {
    const y = 1 - (2 * (i + 0.5)) / leaves,
      a = i * 2.39996 + random() * 0.5,
      r = Math.sqrt(1 - y * y);
    out.set(Math.cos(a) * r, y, Math.sin(a) * r);
    along
      .set(random() - 0.5, random() * 0.7 - 0.6, random() - 0.5)
      .projectOnPlane(out)
      .normalize();
    side.crossVectors(out, along);
    const at = pos.length / 3,
      w = 0.125 + random() * 0.045;
    for (const [x, f, up] of [
      [w, 0, 0.88],
      [-w, 0, 0.88],
      [0, -0.13, 0.9],
      [0, 0.1 + random() * 0.07, 1.0 + random() * 0.045],
    ]) {
      v.copy(out).multiplyScalar(up).addScaledVector(side, x).addScaledVector(along, f);
      pos.push(v.x, v.y, v.z);
    }
    v.copy(out).addScaledVector(along, (random() - 0.5) * 1.1).addScaledVector(side, (random() - 0.5) * 0.7).normalize();
    for (let k = 0; k < 4; k++) normal.push(v.x, v.y, v.z);
    index.push(at, at + 3, at + 2, at + 2, at + 3, at + 1, at + 1, at + 3, at);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

const cache = new Map<string, T.BufferGeometry>();
function primitive(name: string) {
  if (!cache.has(name)) {
    let g: T.BufferGeometry;
    switch (name) {
      case "clay":
        g = new T.SphereGeometry(1, 18, 12);
        break;
      case "sprig":
        g = turned(
          [
            [0, -1],
            [0.98, -0.25],
            [0.63, 0.52],
            [0, 1],
          ],
          5,
        );
        break;
      case "dome":
        g = turned(
          [
            [0, -0.5],
            [1, -0.41],
            [0.82, 0.19],
            [0, 0.54],
          ],
          7,
        );
        break;
      case "plume":
        g = turned(
          [
            [0, -1],
            [0.52, -0.93],
            [0.92, -0.67],
            [1, -0.32],
            [0.87, 0.12],
            [0.57, 0.56],
            [0.22, 0.9],
            [0, 1],
          ],
          9,
        );
        break;
      case "bud":
        g = turned(
          [
            [0, -1],
            [0.37, -0.83],
            [0.88, -0.25],
            [1, 0.17],
            [0.87, 0.55],
            [0.48, 0.9],
            [0, 1],
          ],
          7,
        );
        break;
      case "cap":
        g = turned(
          [
            [0, -0.5],
            [0.86, -0.5],
            [1, -0.432],
            [0.988, -0.264],
            [0.888, 0.073],
            [0.635, 0.36],
            [0.32, 0.505],
            [0, 0.536],
          ],
          14,
        );
        break;
      case "barrel":
        g = turned(
          [
            [0, -0.5],
            [0.823, -0.5],
            [0.913, -0.444],
            [1, 0],
            [0.913, 0.444],
            [0.823, 0.5],
            [0, 0.5],
          ],
          12,
        );
        break;
      case "carved":
        g = softBox(0.237);
        break;
      case "tile":
        g = softBox();
        break;
      case "stone":
        g = boulder(0.85);
        break;
      case "rock":
        g = boulder(0.2);
        break;
      case "pebble":
      case "bloom":
        g = new T.IcosahedronGeometry(1, name === "bloom" ? 0 : 1);
        // Average the light across each edge without doubling the vertex count.
        for (let i = 0; i < g.attributes.normal.count; i++) {
          const pos = g.attributes.position;
          g.attributes.normal.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i));
        }
        break;
      case "crown":
        g = leafy();
        break;
      case "orb":
        g = new T.SphereGeometry(1, 12, 8);
        break;
      case "bead":
        g = new T.SphereGeometry(1, 7, 5);
        break;
      case "box":
        g = new T.BoxGeometry();
        break;
      case "leaf":
        g = new T.OctahedronGeometry(1);
        break;
      case "diamond":
        g = new T.IcosahedronGeometry(1);
        break;
      case "spire":
        g = new T.ConeGeometry(1, 1, 9);
        break;
      case "hill":
        g = new T.CylinderGeometry(0.52, 1, 1, 7);
        break;
      case "roof":
        g = new T.CylinderGeometry(0.5, 1, 1, 12);
        break;
      case "column":
        g = new T.CylinderGeometry(1, 1, 1, 10);
        break;
      case "stick":
        g = new T.CylinderGeometry(1, 1, 1, 6, 1, true);
        break;
      case "porthole":
        // Clear one full unit on the inside, including the chord between vertices.
        g = turned(
          [
            [1.005, -0.36],
            [1.115, -0.5],
            [1.985, -0.5],
            [2.189, -0.31],
            [2.189, 0.31],
            [1.985, 0.5],
            [1.115, 0.5],
            [1.005, 0.36],
            [1.005, -0.36],
          ],
          32,
        ).rotateX(Math.PI * 0.5);
        break;
      case "ring":
        g = new T.TorusGeometry(1, 0.067, 5, 20);
        break;
      case "band":
        g = new T.TorusGeometry(1, 0.17, 5, 12);
        break;
      case "arc":
        g = new T.TorusGeometry(1, 0.052, 6, 24, Math.PI);
        break;
      case "arch":
        g = new T.TorusGeometry(1, 0.19, 7, 15, Math.PI);
        break;
      default:
        throw Error("Missing shape " + name);
    }
    cache.set(name, g);
  }
  return cache.get(name)!;
}
const yAxis = new T.Vector3(0, 1, 0);
// Dissolve scenery between the lens and Drip, including instanced trees.
// This is a hard depth test with a small dithered rim, so these meshes keep
// writing depth and never require a transparent sorting pass.
// The camera leads a sprint and eases behind a fall. Centre the opening
// on the actual shot through Drip, even if the camera aims well ahead.
export const sightTarget = { value: new T.Vector3() };
export function clearView<M extends T.Material>(mat: M): M {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dripEye = sightTarget;
    blightUniforms(shader);
    shader.vertexShader =
      "varying vec3 eyeSpace;varying float faded;\n" +
      drainedGLSL +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
      eyeSpace=mvPosition.xyz;
      vec4 rooted=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      rooted=instanceMatrix*rooted;
      #endif
      faded=drained((modelMatrix*rooted).xyz);`,
      );
    shader.fragmentShader =
      "varying vec3 eyeSpace;uniform vec3 dripEye;varying float faded;float lineKept=1.;\n" +
      witherGLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        gl_FragColor.rgb=wither(gl_FragColor.rgb,faded);
        // A dissolving surface is full of holes. Don't ink each of them.
        #ifdef OPAQUE
        gl_FragColor.a=lineKept;
        #endif`,
      ).replace(
        "#include <clipping_planes_fragment>",
        `
      #include <clipping_planes_fragment>
      float lead=eyeSpace.z-dripEye.z;
      if (dripEye.z<-.1 && lead>.24) {
        vec2 centre=dripEye.xy*(eyeSpace.z/dripEye.z);
        float radius=length(eyeSpace.xy-centre);
        float clearRadius=1.1+min(1.13,.16*lead);
        float mask=smoothstep(clearRadius,clearRadius+.42,radius)*smoothstep(1.69,2.94,-eyeSpace.z);
        mask=max(mask,1.-smoothstep(.24,.63,lead));
        float p=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        if(p>mask)discard;
        if(mask<.999)lineKept=0.;
      }`,
      );
  };
  return mat;
}

// Ink for anyone but Caelumbra. It dissolves with the figure it surrounds, or a
// villager in front of the lens would leave a solid black shape behind.
const clearInk = inkLine(),
  drawInk = clearInk.onBeforeCompile;
clearView(clearInk);
const dissolveInk = clearInk.onBeforeCompile;
clearInk.onBeforeCompile = (shader, renderer) => {
  dissolveInk.call(clearInk, shader, renderer);
  drawInk.call(clearInk, shader, renderer);
  shader.fragmentShader = shader.fragmentShader.replace("gl_FragColor.a=lineKept;", "gl_FragColor.a=screenLine;");
};
clearInk.customProgramCacheKey = () => "ink-line-clear";
export function outlined<M extends T.Mesh>(mesh: M) {
  inked(mesh);
  (mesh.children[mesh.children.length - 1] as T.Mesh).material = clearInk;
  return mesh;
}

// The small glossy highlight belongs to the glaze. Keep the ink and fur
// saturated in the shade by taking a tiny fill from the base paint itself.
export function satin() {
  return clearView(
    new T.MeshPhongMaterial({
      vertexColors: true,
      specular: 0x292235,
      shininess: 27,
      emissive: 0x090515,
    }),
  );
}
const silk = satin();
const matte = new T.MeshLambertMaterial({ vertexColors: true });
// People and creatures take the same flat paint as Caelumbra, with no shine.
const enamel = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x100b18 });
const lit = new T.MeshBasicMaterial({ vertexColors: true });
const nonShadow = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });

for (const mat of [matte, enamel, lit, nonShadow]) clearView(mat);
// Walls, roofs and stone are gouache too: loose patches of a warmer and a
// cooler wash, a broken edge to the shade, and a few dry strokes along it.
const veil = matte.onBeforeCompile;
matte.customProgramCacheKey = () => "gouache-paint";
matte.onBeforeCompile = (shader, renderer) => {
  veil.call(matte, shader, renderer);
  shader.vertexShader =
    "varying vec3 paintAt;\n" +
    shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\npaintAt=position;");
  shader.fragmentShader =
    "varying vec3 paintAt;\n" +
    dabGLSL +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    vec3 lie=abs(cross(dFdx(paintAt),dFdy(paintAt)));
    vec2 sheet=lie.y>max(lie.x,lie.z)?paintAt.xz:lie.x>lie.z?paintAt.zy:paintAt.xy;
    float wash1=dabs(sheet*.55+3.),wash2=dabs(sheet*vec2(1.9,1.3));
    float brushed=wash1*.6+wash2*.4;
    float sunny=smoothstep(.27,.33,celSun+.17*brushed);
    vec3 hue1=diffuseColor.rgb*(1.+.13*brushed)*mix(vec3(.97,.99,1.04),vec3(1.04,1.01,.95),step(0.,wash1));
    outgoingLight=mix(hue1*vec3(.70,.80,.96),hue1*vec3(1.06,1.03,.93),sunny)*(celGrey*mix(1.12,1.,sunny)+sunHue*RECIPROCAL_PI*.9*sunny);
    #include <opaque_fragment>`,
    );
};

// The hero is what the cutout reveals, so nothing they wear may dissolve.
// Painted pieces they carry take the same flat colour and ink as the figure.
const worn = cel();
export function keepSolid(hero: T.Object3D) {
  const pieces: T.Mesh[] = [];
  hero.traverse((part) => {
    if (part instanceof T.Mesh && [silk, matte, enamel, nonShadow].includes(part.material)) pieces.push(part);
    else if (part instanceof T.Mesh && part.material === lit) part.material = glow;
  });
  for (const part of pieces) {
    part.material = worn;
    inked(part);
  }
}
const glow = new T.MeshBasicMaterial({ vertexColors: true });

// Repeated background extras use the same art and colour breaks with
// fewer segments. Main characters and interactive props stay full size.
const distant: Record<string, string> = {
  rock: "diamond",
  stone: "pebble",
  clay: "orb",
  orb: "bead",
  bead: "bloom",
  barrel: "column",
  plume: "sprig",
  bud: "sprig",
  cap: "dome",
  ring: "band",
};
// The distant district keeps the same positions and paint as the models
// nearby. Small shapes fall below a few pixels and can be omitted.
const outline: Record<string, string> = {
  crown: "pebble",
  roof: "hill",
  rock: "diamond",
  stone: "bloom",
  clay: "bloom",
  orb: "bloom",
  bead: "bloom",
  pebble: "bloom",
  carved: "box",
  tile: "box",
  barrel: "column",
  ring: "band",
  bud: "leaf",
  plume: "sprig",
  cap: "dome",
};
// Mark a fixed model in a fixed group as something to walk into and stand on.
// `src/solids.ts` measures it. Leave out anything that moves or is a light.
export function hard<M extends T.Mesh>(group: T.Object3D, mesh: M) {
  (group.userData.hard ??= []).push(mesh);
  return mesh;
}
// Parts that give way: a body passes through them.
const soft = new Set(["leaf", "plume", "sprig", "bud", "bloom", "ring", "band", "arc"]);
export class Paint {
  // The ranges of the index that hold hard parts, for `src/solids.ts`.
  private firm: number[] = [];
  constructor(
    private readonly compact = false,
    private readonly skyline?: Paint,
  ) {}
  private positions: number[] = [];
  private indices: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private v = new T.Vector3();
  private c = new T.Color();
  private mat = new T.Matrix4();
  private normal = new T.Matrix3();
  private local = new T.Object3D();
  base = new T.Matrix4();
  at(pos: T.Vector3, angle = 0, scale = 1) {
    const up = pos.clone().normalize();
    this.local.position.copy(pos);
    this.local.quaternion.setFromUnitVectors(yAxis, up);
    this.local.rotateY(angle);
    this.local.scale.setScalar(scale);
    this.local.updateMatrix();
    this.base.copy(this.local.matrix);
    return this;
  }
  add(
    shape: string,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (this.skyline) {
      const size = this.base.getMaxScaleOnAxis();
      const area = Math.max(Math.abs(w * h), Math.abs(w * d), Math.abs(h * d)) * size * size;
      if (area > 0.84) {
        this.skyline.base.copy(this.base);
        this.skyline.add(outline[shape] ?? shape, color, x, y, z, w, h, d, rx, ry, rz);
      }
    }
    const src = primitive(this.compact ? (distant[shape] ?? shape) : shape);
    const obj = this.local;
    obj.position.set(x, y, z);
    obj.rotation.set(rx, ry, rz, "YXZ");
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    const matrix = this.mat.multiplyMatrices(this.base, obj.matrix);
    this.normal.getNormalMatrix(matrix);
    const v = this.v,
      c = this.c.setHex(color);
    const pos = src.getAttribute("position"),
      n = src.getAttribute("normal");
    // Keep each source mesh's shared corners and normal seams when merging.
    const start = this.positions.length / 3,
      first = this.indices.length;
    if (src.index) {
      const index = src.index.array;
      for (let i = 0; i < index.length; i++) this.indices.push(start + index[i]);
    } else {
      for (let i = 0; i < pos.count; i++) this.indices.push(start + i);
    }
    // Cords and wires are too thin to lean on, and small beads are foam and petals.
    const second = w + h + d - Math.max(w, h, d) - Math.min(w, h, d);
    if (!soft.has(shape) && second * this.base.getMaxScaleOnAxis() > (shape === "bead" ? 0.9 : 0.11)) {
      const end = this.firm.length - 1;
      if (this.firm[end] === first) this.firm[end] = this.indices.length;
      else this.firm.push(first, this.indices.length);
    }
    const red = Math.round(c.r * 65535),
      green = Math.round(c.g * 65535),
      blue = Math.round(c.b * 65535);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      this.positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(this.normal).normalize();
      this.normals.push(Math.round(v.x * 32767), Math.round(v.y * 32767), Math.round(v.z * 32767));
      this.colors.push(red, green, blue);
    }
    return this;
  }
  rod(color: number, a: number[], b: number[], r: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2];
    return this.add(
      "stick",
      color,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      Math.hypot(dx, dy, dz),
      r,
      Math.atan2(Math.hypot(dx, dz), dy),
      Math.atan2(dx, dz),
    );
  }
  bake(style: "paint" | "glow" | "enamel" | "flat" | "satin" | "soft" = "paint") {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("normal", new T.Int16BufferAttribute(this.normals, 3, true));
    geo.setAttribute("color", new T.Uint16BufferAttribute(this.colors, 3, true));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(
      geo,
      style === "paint" || style === "soft"
        ? matte
        : style === "glow"
          ? lit
          : style === "flat"
            ? nonShadow
            : style === "satin"
              ? silk
              : enamel,
    );
    mesh.castShadow = style === "paint" || style === "enamel" || style === "satin";
    mesh.receiveShadow = mesh.castShadow;
    mesh.userData.firm = this.firm;
    this.firm = [];
    this.positions = [];
    this.indices = [];
    this.normals = [];
    this.colors = [];
    return mesh;
  }
}

export function anchored<O extends T.Object3D>(group: O, pos: T.Vector3, angle = 0) {
  group.position.copy(pos);
  group.quaternion.setFromUnitVectors(yAxis, pos.clone().normalize());
  group.rotateY(angle);
  return group;
}

export function randomStream(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
}

// Billboard art is generated locally at load, so offline builds need no fonts
// or third-party texture URLs. Reuse a single material per icon.
const symbols = new Map<string, T.SpriteMaterial>();
export function marker(word: string, tint: string, scale = 0.7) {
  const id = word + tint;
  // Geometry-only checks run without a DOM. Three's plain sprite still
  // supplies the same transform and has no solid triangles to collide with.
  if (!symbols.has(id) && typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const d = c.getContext("2d")!;
    d.translate(64, 62);
    d.fillStyle = "#193553";
    d.beginPath();
    d.moveTo(-19, 37);
    d.lineTo(0, 60);
    d.lineTo(19, 37);
    d.fill();
    d.beginPath();
    d.arc(0, -5, 49, 0, Math.PI * 2);
    d.fill();
    d.strokeStyle = "#fff7df";
    d.lineWidth = 6;
    d.stroke();
    d.fillStyle = tint;
    d.font = "900 " + (word.length > 1 ? 36 : 67) + "px system-ui,sans-serif";
    d.textAlign = "center";
    d.textBaseline = "middle";
    d.fillText(word, 0, -6, 80);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const material = new T.SpriteMaterial({ map: tex, depthWrite: false, transparent: true });
    // A mentor behind Drip can be almost level with the lens. Shrink its marker
    // out of the way before it fills the screen, independent of display size.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "vec2 alignedPosition =",
        "scale *= smoothstep(1.8,4.8,-mvPosition.z);\nvec2 alignedPosition =",
      );
    };
    symbols.set(id, material);
  }
  const obj = new T.Sprite(symbols.get(id));
  obj.scale.setScalar(scale);
  return obj;
}
export function randomYaw(p: T.Vector3, t: T.Vector3) {
  const rel = t
    .clone()
    .sub(p)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(p.clone().normalize(), yAxis));
  return Math.atan2(rel.x, rel.z);
}

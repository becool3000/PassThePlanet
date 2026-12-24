// Scalloped evergreens outside the orchard. A single painted mesh per
// layer keeps the horizon culler, shadows and camera fade in lockstep.
import * as T from "three";
import { dabGLSL } from "./cel";
import { clearView } from "./models";
import { treeColour, type Climate } from "./climate";

type Row = [number, number, number, number];
function foliage(profile: Row[], top: boolean) {
  // Boughs hang in points, long and short by turns, like a brush pressed down.
  const count = 26;
  const g = new T.LatheGeometry(
    profile.map((r) => new T.Vector2(r[0], r[1])),
    count,
  );
  const pos = g.getAttribute("position");
  const tint = new T.Color(),
    rgb = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const j = i % profile.length;
    const a = (Math.floor(i / profile.length) * Math.PI * 2) / count;
    const [r, y, color, amount] = profile[j];
    const k = Math.floor(i / profile.length) % count,
      point = k % 2 ? 1 : -1,
      wave = 0.55 * Math.cos(a * 5) + point * (0.75 + 0.3 * Math.sin(k * 2.4));
    const width = r * (1 + wave * amount * 0.62);
    const twist = (top ? 0.29 : 0) + y * 0.08;
    const curl = top ? 0.53 * T.MathUtils.smootherstep(y, 4.084, 6.16) : 0;
    pos.setXYZ(i, Math.sin(a + twist) * width + curl, y - wave * amount, Math.cos(a + twist) * width);
    tint.setHex(color).toArray(rgb, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  // The lathe duplicates its seam for UVs. These trees have no texture, so
  // share the first and last normal and close the tiny highlight seam.
  const n = g.getAttribute("normal"),
    v = new T.Vector3(),
    u = new T.Vector3();
  for (let i = 0; i < profile.length; i++) {
    const edge = n.count - profile.length + i;
    v.fromBufferAttribute(n, i).add(u.fromBufferAttribute(n, edge)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    n.setXYZ(edge, v.x, v.y, v.z);
  }
  return g;
}

export function forestLayers(trees: T.Object3D[], wind: { value: number }, climateAt: (p: T.Vector3) => Climate) {
  const lower = foliage(
    [
      [0, 2.05, 0x7094ab, 0],
      [1.1, 1.98, 0x7eafb2, 0.1],
      [1.72, 1.95, 0x9cc4c8, 0.24],
      [1.2, 2.62, 0xc2e8d9, 0.06],
      [0.98, 2.98, 0x8db8bd, 0.03],
      [1.44, 2.86, 0xabced5, 0.22],
      [0.95, 3.62, 0xc2e8d9, 0.05],
      [0.5, 4.5, 0x7aa2bc, 0],
      [0, 4.627, 0x7186af, 0],
    ],
    false,
  );
  const upper = foliage(
    [
      [0, 3.6, 0x5185a5, 0],
      [0.8, 3.62, 0x8fbdab, 0.1],
      [1.2, 3.6, 0xc4e6c6, 0.22],
      [0.86, 4.22, 0xf5ffd4, 0.05],
      [0.62, 4.6, 0xb9dcc0, 0.03],
      [0.9, 4.5, 0xd3f1d0, 0.2],
      [0.5, 5.24, 0xffffdf, 0.04],
      [0.252, 6.031, 0xfffaae, 0],
      [0, 6.233, 0xffe69a, 0],
    ],
    true,
  );
  const trunk = new T.LatheGeometry(
    [
      [0.449, 0],
      [0.301, 0.794],
      [0.256, 1.111],
      [0.221, 2.73],
    ].map(([x, y]) => new T.Vector2(x, y)),
    7,
  );
  const sample = new T.Vector3(),
    mx = new T.Matrix4(),
    offset = new T.Matrix4();
  const colors = new T.Color(),
    mask = new T.Color();
  const layers = [trunk, lower, upper].map((geometry, k) => {
    const material = clearView(new T.MeshLambertMaterial({ vertexColors: k !== 0 }));
    if (k !== 0) {
      const compile = material.onBeforeCompile;
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.groveTime = wind;
        shader.vertexShader =
          "uniform float groveTime; varying vec3 leafAt;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
          leafAt = position+vec3(0.,floor(mod(instanceMatrix[3].x*3.7,50.))*8.,0.);
          float phase = dot(instanceMatrix[3].xyz,vec3(.39,.23,.26));
          transformed.x += .0046*position.y*position.y*(sin(groveTime*1.53+phase)+.36*sin(groveTime*2.45+phase*1.9));`,
          );
        shader.fragmentShader =
          "varying vec3 leafAt;\n" +
          dabGLSL +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
          // Leaves are laid on in dabs, and the edge of the light breaks along them.
          float dab = dabs(vec2(atan(leafAt.x,leafAt.z)*2.1,leafAt.y*1.35));
          float crown = smoothstep(1.9,5.8,mod(leafAt.y,8.));
          float litLeaf = smoothstep(.40,.45,celSun*.62+crown*.22+dab*.17);
          vec3 leaf = diffuseColor.rgb*(1.+.13*dab);
          outgoingLight = mix(leaf*vec3(.58,.84,.90)+vec3(0.,.012,.02),leaf*vec3(1.10,1.05,.80),litLeaf)
            *(celGrey*.95+sunHue*RECIPROCAL_PI*.86*litLeaf);
          #include <opaque_fragment>`,
          );
      };
      material.customProgramCacheKey = () => "drip-forest";
    }
    const mesh = new T.InstancedMesh(geometry, material, trees.length);
    mesh.castShadow = true;
    return mesh;
  });
  for (let i = 0; i < trees.length; i++) {
    const tree = trees[i],
      p = tree.position;
    const hue =
      Math.sin(p.x * 0.049 + p.z * 0.086) + Math.sin(p.y * 0.11 - p.z * 0.078) + 0.26 * Math.cos(i * 0.527);
    const color = hue > 1.319 ? 0xf08a58 : hue < -1.44 ? 0x4f9497 : hue < -0.12 ? 0x3f9178 : 0x86ab55;
    const zone = climateAt(sample.copy(p).normalize());
    const old = zone === "meadow" || zone === "sea";
    const bare = zone === "fire" || zone === "copper";
    const sweep = zone === "whistle";
    mask.setHex(old ? color : treeColour(zone)).multiplyScalar(0.89 + 0.12 * Math.cos(i * 0.93));
    // Alpine columns, windblown boughs and broad canopies retain the
    // original trunk anchor in every culling layer.
    const width = zone === "forest" ? 1.53 : zone === "ice" ? 0.65 : bare ? 0.62 : 1;
    const squash = bare ? 0.7 : zone === "picnic" ? 0.87 : zone === "bells" ? 0.77 : 1;
    for (let k = 0; k < layers.length; k++) {
      offset.makeScale(width, squash, width);
      if (k) {
        if (sweep) offset.elements[4] = 0.36;
        if (zone === "star") offset.elements[4] = k === 1 ? -0.209 : 0.128;
      }
      layers[k].setMatrixAt(i, mx.multiplyMatrices(tree.matrix, offset));
      if (k === 0) colors.setHex(zone === "ice" ? 0x598ac1 : bare ? 0x754257 : i % 2 ? 0x924641 : 0xab5e3c);
      else {
        colors.copy(mask);
        if (bare && k === 1) colors.multiplyScalar(0.37);
        if (zone === "star" && k === 2) colors.setHex(i % 2 ? 0xce97fb : 0x65d4ff);
      }
      layers[k].setColorAt(i, colors);
    }
  }
  return layers;
}

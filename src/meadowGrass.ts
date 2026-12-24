// The meadow on Sunrise Headland: painted clumps of grass, leafy sprigs,
// coral poppies and buttercups on crossed cards. Everything shares one sheet
// and one draw. Purely decorative, with no collision.
import * as T from "three";
import { climateAt, height, place, R } from "./world";
import { randomStream } from "./models";
import { blightUniforms, drainedGLSL, witherGLSL } from "./blight";
import sheet from "./meadow-cards.webp?url&inline";
import { wildGrass } from "./wildGrass";

// Beds outside the headland can wait underground and stand up as a season
// spreads. The numbers are its centre and how far it has reached.
export type Spring = { value: T.Vector4 };

function cards() {
  // Two crossed cards. Every normal points up, so a clump takes the same
  // light and the same cast shadows as the ground it grows from.
  const pos: number[] = [],
    uv: number[] = [],
    up: number[] = [],
    index: number[] = [];
  for (let k = 0; k < 2; k++) {
    const x = Math.cos(k * 1.65 + 0.3) * 0.52,
      z = Math.sin(k * 1.65 + 0.3) * 0.52;
    for (const [side, y] of [
      [-1, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
    ]) {
      pos.push(x * side, y, z * side);
      uv.push(0.5 + 0.47 * side, 0.03 + 0.94 * y);
      up.push(0, 1, 0);
    }
    const n = k * 4;
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(up, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

export function createMeadowGrass(scene: T.Scene) {
  const wind = { value: 0 },
    shape = cards();
  const art = new T.TextureLoader().load(sheet);
  art.colorSpace = T.SRGBColorSpace;
  art.premultiplyAlpha = true;
  art.anisotropy = 4;
  const picture = { value: art };
  function cardPaint(spring?: Spring) {
    const paint = new T.MeshLambertMaterial({ side: T.DoubleSide });
    paint.customProgramCacheKey = () => "meadow-cards" + (spring ? "-spring" : "");
    paint.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = wind;
      if (spring) shader.uniforms.spring = spring;
      shader.uniforms.picture = picture;
      blightUniforms(shader);
      shader.vertexShader =
        (spring ? "uniform vec4 spring;\n" : "") +
        "attribute vec2 card;uniform float uWind;varying vec2 cardUv;varying float rise,faded;\n" +
        drainedGLSL +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          cardUv=(uv+vec2(card.x,1.-card.y))*vec2(.25,.5);
          rise=position.y;
          vec3 anchor=instanceMatrix[3].xyz;
          // Grass wilts over the Hollow and stands up again when it heals.
          faded=drained(anchor);
          transformed.y*=1.-.55*faded;
          float gust=sin(uWind*1.9+dot(anchor,vec3(.27,.11,.31)))
                    +.45*sin(uWind*3.1+dot(anchor,vec3(-.19,.05,.43)));
          float bend=rise*rise*.11;
          transformed.x+=bend*gust;
          transformed.z+=bend*.52*cos(uWind*1.55+anchor.x*.25);` +
            (spring ? "\ntransformed*=smoothstep(0.,3.5,spring.w-distance(anchor,spring.xyz));" : ""),
        );
      shader.fragmentShader =
        "uniform sampler2D picture;varying vec2 cardUv;varying float rise,faded;\n" +
        witherGLSL +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
          vec4 painted=texture2D(picture,cardUv);
          // Distant copies blur in the smaller maps. Keep their shapes full.
          vec2 texel=fwidth(cardUv)*vec2(1024.,512.);
          float far=max(0.,log2(max(texel.x,texel.y)));
          if(painted.a*(1.+far*.3)<.45)discard;
          diffuseColor.rgb*=painted.rgb/max(painted.a,.05);`,
          )
          .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal=normalize(vNormal);")
          .replace(
            "#include <opaque_fragment>",
            `// The roots sink into the teal of the lawn, and the tips stay clear.
          outgoingLight*=mix(vec3(.66,.84,.90),vec3(1.),smoothstep(0.,.42,rise));
          outgoingLight=wither(outgoingLight,faded);
          #include <opaque_fragment>
          gl_FragColor.a=0.;`,
          );
    };
    return paint;
  }
  // `cells` counts along the sheet: four kinds of green, then four flowers.
  function bed(matrices: T.Matrix4[], cells: number[], tints: number[], spring?: Spring) {
    const geo = shape.clone(),
      tint = new T.Color();
    geo.setAttribute(
      "card",
      new T.InstancedBufferAttribute(Float32Array.from(cells.flatMap((c) => [c % 4, c >> 2])), 2),
    );
    const mesh = new T.InstancedMesh(geo, cardPaint(spring), matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
      mesh.setColorAt(i, tint.setRGB(tints[i * 3], tints[i * 3 + 1], tints[i * 3 + 2]));
    }
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    return mesh;
  }

  const rng = randomStream(42071),
    up = new T.Vector3(),
    dummy = new T.Object3D(),
    matrices: T.Matrix4[] = [],
    cells: number[] = [],
    tints: number[] = [];
  function plant(cell: number, wide: number, tall: number) {
    place(dummy, up, -0.05);
    dummy.rotateY(rng() * Math.PI * 2);
    dummy.scale.set(wide, tall, wide);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
    cells.push(cell);
    const light = 0.9 + rng() * 0.16;
    tints.push(light * (0.96 + rng() * 0.08), light, light * (0.94 + rng() * 0.08));
  }
  for (let i = 0; i < 17000 && matrices.length < 9600; i++) {
    const r = Math.sqrt(rng()) * 62,
      a = rng() * Math.PI * 2,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    // Keep the first footpath clear, so the way on is easy to read.
    if (Math.abs(x + 0.38 * Math.sin(0.76 * z)) < 1.35 && z > -13 && z < 4) continue;
    up.set(x / R, 1, z / R).normalize();
    if (climateAt(up) !== "meadow") continue;
    const h = height(up);
    if (h < 1.05 || h > 16.5) continue;
    // Broad drifts leave open lawn between deep grass, and flowers gather
    // in patches of their own colour as they do in a real field.
    const drift = Math.sin(x * 0.17 + 1.3 * Math.sin(z * 0.11)) + Math.sin(z * 0.21 - x * 0.07);
    if (drift < -0.7 && rng() < 0.5) continue;
    const s = 0.4 + rng() * 0.42 + Math.max(0, drift) * 0.12,
      kind = rng();
    plant(kind < 0.4 ? 0 : kind < 0.74 ? 1 : kind < 0.88 ? 2 : 3, s * 1.15, s * (kind > 0.88 ? 1.08 : 0.95));
    const bloom = Math.sin(x * 0.31 + 2) * Math.cos(z * 0.27 - 0.6);
    if (rng() < 0.1 + Math.max(0, bloom) * 0.42) {
      const patch = Math.sin(x * 0.12 - z * 0.09),
        pick = rng();
      const cell = patch > -0.1 ? (pick < 0.5 ? 4 : pick < 0.82 ? 5 : 6) : pick < 0.6 ? 6 : pick < 0.86 ? 7 : 4;
      const f = 0.5 + rng() * 0.3;
      plant(cell, f, f * 1.12);
    }
  }

  const field = bed(matrices, cells, tints);
  scene.add(field);
  // Beyond the headland the same grass follows Caelumbra over the whole planet.
  const wild = wildGrass(scene, shape, cardPaint);

  // @frame-begin
  function update(time: number, visible: boolean, detail: boolean, reduced: boolean, pos: T.Vector3) {
    field.visible = wild.bed.visible = visible && detail;
    if (wild.bed.visible) wild.follow(pos);
    wind.value = reduced ? 0 : time;
  }
  // @frame-end

  return {
    bed,
    update,
    avoid: wild.avoid,
    warmup(on: boolean) {
      field.visible = wild.bed.visible = on;
    },
  };
}
export type FlowerBed = ReturnType<typeof createMeadowGrass>["bed"];

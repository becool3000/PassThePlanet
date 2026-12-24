// Wind-swept Ghibli meadow grass tufts and wildflower accents anchored to
// Sunrise Headland's spherical surface. Purely decorative — zero collision,
// zero per-frame allocations in the frame loop.
import * as T from "three";
import { climateAt, height, place, R } from "./world";
import { randomStream } from "./models";
import { blightUniforms, drainedGLSL, witherGLSL } from "./blight";

function grassTuftGeometry() {
  // Three crossed tapered curved blades per tuft so grass reads full from any orbit.
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new T.Color(0x2d7a47);
  const mid = new T.Color(0x63b94c);
  const tip = new T.Color(0xd7ec6d);
  const c = new T.Color();
  const blades = 3;
  const segs = 3;
  let v = 0;
  for (let b = 0; b < blades; b++) {
    const yaw = (b * Math.PI * 2) / blades + 0.35;
    const dx = Math.cos(yaw);
    const dz = Math.sin(yaw);
    const ox = -dz * 0.09;
    const oz = dx * 0.09;
    const lean = 0.14 + 0.07 * (b % 2);
    const tall = 0.42 + 0.12 * ((b + 1) % 3);
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = 0.068 * (1 - t * 0.92);
      const y = tall * t;
      const bend = lean * t * t;
      const cx = ox + dx * bend;
      const cz = oz + dz * bend;
      c.copy(t < 0.5 ? base : mid).lerp(t < 0.5 ? mid : tip, t < 0.5 ? t * 2 : (t - 0.5) * 2);
      pos.push(cx - dz * w, y, cz + dx * w);
      pos.push(cx + dz * w, y, cz - dx * w);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    for (let s = 0; s < segs; s++) {
      const a = v + s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    v += (segs + 1) * 2;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function createMeadowGrass(scene: T.Scene) {
  const wind = { value: 0 },
    daylight = { value: 1 };
  const tuftGeo = grassTuftGeometry();
  const tuftMat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  tuftMat.customProgramCacheKey = () => "ghibli-meadow-grass-v2";
  tuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.uniforms.daylight = daylight;
    blightUniforms(shader);
    shader.vertexShader =
      "uniform float uWind; varying float bladeT,faded;\n" +
      drainedGLSL +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        bladeT = clamp(position.y / 0.56, 0.0, 1.0);
        vec3 anchor = instanceMatrix[3].xyz;
        // Grass wilts over the Hollow and stands up again when it heals.
        faded = drained(anchor);
        transformed.y *= 1.0 - 0.55 * faded;
        float gust = sin(uWind * 1.9 + dot(anchor, vec3(0.27, 0.11, 0.31)))
                   + 0.45 * sin(uWind * 3.1 + dot(anchor, vec3(-0.19, 0.05, 0.43)));
        float bend = bladeT * bladeT * 0.165;
        transformed.x += bend * gust;
        transformed.z += bend * 0.52 * cos(uWind * 1.55 + anchor.x * 0.25);`,
      );
    shader.fragmentShader =
      "varying float bladeT,faded; uniform float daylight;\n" +
      witherGLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        // Sun-tipped Ghibli blades with soft cool teal root shading.
        float glow = mix(0.28, 1.0, daylight);
        vec3 rootTint = vec3(0.11, 0.30, 0.26) * glow;
        vec3 tipWarm = vec3(0.16, 0.13, 0.015) * bladeT * glow;
        outgoingLight = mix(outgoingLight * 0.72 + rootTint * 0.36, outgoingLight * 1.18 + tipWarm, bladeT);
        outgoingLight = wither(outgoingLight, faded);
        #include <opaque_fragment>`,
      );
  };

  // Scatter grass tufts + painterly daisies/poppies/buttercups across Sunrise Headland.
  const rng = randomStream(42071);
  const up = new T.Vector3();
  const dummy = new T.Object3D();
  const grassMats: T.Matrix4[] = [];
  const grassCols: number[] = [];
  const flowerMats: T.Matrix4[] = [];
  const flowerCols: number[] = [];
  const tint = new T.Color();
  const petals = [0xfff8df, 0xffd84a, 0xff7058, 0x99d6ff, 0xffb8cf];

  for (let i = 0; i < 4800 && grassMats.length < 2800; i++) {
    const r = Math.sqrt(rng()) * 58;
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // Keep the immediate starting footpath uncluttered for crisp readability.
    if (Math.abs(x + 0.38 * Math.sin(0.76 * z)) < 1.25 && z > -13 && z < 4) continue;
    up.set(x / R, 1, z / R).normalize();
    if (climateAt(up) !== "meadow") continue;
    const h = height(up);
    if (h < 1.05 || h > 16.5) continue;
    place(dummy, up, -0.04);
    dummy.rotateY(rng() * Math.PI * 2);
    const s = 0.72 + rng() * 0.85;
    dummy.scale.set(s, s * (0.78 + rng() * 0.65), s);
    dummy.updateMatrix();
    grassMats.push(dummy.matrix.clone());
    // Gentle meadow hue shifts: lush green, sunlit chartreuse, soft sage.
    tint.setHSL(0.24 + (rng() - 0.5) * 0.08, 0.52 + rng() * 0.24, 0.78 + rng() * 0.22);
    grassCols.push(tint.r, tint.g, tint.b);
    if (rng() < 0.16 && flowerMats.length < 420) {
      place(dummy, up, 0.28 * s);
      dummy.rotateY(rng() * Math.PI * 2);
      const fs = 0.11 + rng() * 0.075;
      dummy.scale.set(fs, fs * 0.65, fs);
      dummy.updateMatrix();
      flowerMats.push(dummy.matrix.clone());
      tint.setHex(petals[Math.floor(rng() * petals.length)]);
      flowerCols.push(tint.r, tint.g, tint.b);
    }
  }

  const group = new T.Group();
  const grassMesh = new T.InstancedMesh(tuftGeo, tuftMat, grassMats.length);
  for (let i = 0; i < grassMats.length; i++) {
    grassMesh.setMatrixAt(i, grassMats[i]);
    tint.setRGB(grassCols[i * 3], grassCols[i * 3 + 1], grassCols[i * 3 + 2]);
    grassMesh.setColorAt(i, tint);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  grassMesh.receiveShadow = true;
  grassMesh.castShadow = false;
  group.add(grassMesh);

  const flowerGeo = new T.DodecahedronGeometry(1, 0);
  const flowerMat = new T.MeshLambertMaterial({ color: 0xffffff });
  flowerMat.onBeforeCompile = (shader) => {
    blightUniforms(shader);
    shader.vertexShader =
      "varying float faded;\n" +
      drainedGLSL +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfaded=drained(instanceMatrix[3].xyz);\ntransformed*=1.-.6*faded;",
      );
    shader.fragmentShader =
      "varying float faded;\n" +
      witherGLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight=wither(outgoingLight,faded);\n#include <opaque_fragment>",
      );
  };
  const flowers = new T.InstancedMesh(flowerGeo, flowerMat, flowerMats.length);
  for (let i = 0; i < flowerMats.length; i++) {
    flowers.setMatrixAt(i, flowerMats[i]);
    tint.setRGB(flowerCols[i * 3], flowerCols[i * 3 + 1], flowerCols[i * 3 + 2]);
    flowers.setColorAt(i, tint);
  }
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  flowers.computeBoundingSphere();
  group.add(flowers);

  scene.add(group);

  // @frame-begin
  function update(time: number, day: number, visible: boolean, detail: boolean, reduced: boolean) {
    group.visible = visible && detail;
    if (!group.visible) return;
    daylight.value = day;
    wind.value = reduced ? 0 : time;
  }
  // @frame-end

  return { update, warmup: (on: boolean) => { group.visible = on; } };
}

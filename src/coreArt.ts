// The place under everything: a floating floor of old stone inside the hollow
// of the planet, eight ribs, eight lamps and the shape that waits there.
import * as T from "three";
import { cel, dabGLSL, inkLine } from "./cel";
import { createDrip } from "./drip";
import { readParts } from "./glb";
import type { FlowerBed, Spring } from "./meadowGrass";
import { randomStream, sightTarget } from "./models";
import { Motion } from "./motion";
import { lightShaft } from "./pillars";
import { Obstacles, R } from "./world";
import source from "./core-stones.glb?url&inline";

// A hundred metres down, straight under the ring of stones. Heights in here are
// measured from this level, and x and z are metres from the middle.
export const depth = -100;
const deep = R + depth;
export const lampRing = 14,
  rim = 19;
// What each rift's shard glows with, in the order of the rifts.
export const hues = [0xffd66b, 0xa9dcff, 0xffad42, 0xb6ee5c, 0x6fe9f2, 0xff7f4d, 0xdff8ff, 0xc99bff];

export function coreFrame(gate: T.Vector3) {
  const up = gate.clone().normalize(),
    side = new T.Vector3(1, 0, 0).projectOnPlane(up).normalize(),
    back = new T.Vector3().crossVectors(side, up);
  // @frame-begin
  function at(x: number, z: number, lift: number, out: T.Vector3) {
    return out
      .copy(up)
      .multiplyScalar(deep)
      .addScaledVector(side, x)
      .addScaledVector(back, z)
      .normalize()
      .multiplyScalar(deep + lift);
  }
  // @frame-end
  return { up, side, back, at };
}
export type CoreFrame = ReturnType<typeof coreFrame>;
// The lens often stands out past the ribs when Caelumbra is near the rim. Whatever
// comes between the two of them melts away, however large it is.
function parting<M extends T.Material>(mat: M, key: string): M {
  const draw = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader, renderer) => {
    draw.call(mat, shader, renderer);
    shader.uniforms.dripEye = sightTarget;
    shader.vertexShader =
      "varying float eyeDepth;\n" +
      shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\neyeDepth=mvPosition.z;");
    shader.fragmentShader =
      "varying float eyeDepth;uniform vec3 dripEye;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
      if(dripEye.z<-.1){
        float kept=1.-smoothstep(.4,2.6,eyeDepth-dripEye.z);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        if(grain>kept)discard;
      }`,
      );
  };
  return mat;
}
export const lampAngle = (i: number) => ((i + 0.5) * Math.PI) / 4;

function floorShape() {
  const rings = 34,
    spokes = 96,
    pos: number[] = [],
    index: number[] = [];
  for (let q = 0; q <= rings; q++)
    for (let a = 0; a < spokes; a++) {
      const turn = (a * Math.PI * 2) / spokes,
        ragged = 1.1 * Math.sin(turn * 5 + 1) + 0.8 * Math.sin(turn * 11 + 2.3) + 0.5 * Math.sin(turn * 23);
      const flat = Math.min(1, q / 27),
        over = Math.max(0, q - 27) / 7,
        r = flat * 20.4 + Math.min(1, over * 3) * (1 + 0.55 * ragged) - over * over * 7;
      const y = Math.sqrt(deep * deep - r * r) - deep - over * over * 9 - over * 1.4 * Math.abs(Math.sin(a * 1.7));
      pos.push(Math.cos(turn) * r, y, Math.sin(turn) * r);
    }
  for (let q = 0; q < rings; q++)
    for (let a = 0; a < spokes; a++) {
      const n = q * spokes + a,
        k = q * spokes + ((a + 1) % spokes);
      index.push(n, k, n + spokes, k, k + spokes, n + spokes);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function createCoreArt(scene: T.Scene, frame: CoreFrame, gate: T.Vector3, bed: FlowerBed) {
  const shapes = readParts(source),
    root = new T.Group(),
    basis = new T.Matrix4().makeBasis(frame.side, frame.up, frame.back);
  root.quaternion.setFromRotationMatrix(basis);
  root.position.copy(frame.up).multiplyScalar(deep);
  root.visible = false;
  scene.add(root);

  const clock = { value: 0 },
    // 0 is the dark as it was found and 1 is the first morning in it.
    dawn = { value: 0 },
    bloom = { value: 0 },
    lit = { value: new Float32Array(8) };

  const ground = new T.MeshLambertMaterial();
  ground.customProgramCacheKey = () => "core-floor";
  ground.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { time: clock, bloom, lit });
    shader.vertexShader =
      "varying vec3 q;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nq=position;");
    shader.fragmentShader =
      "varying vec3 q;uniform float time,bloom,lit[8];\n" +
      dabGLSL +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        float r=length(q.xz),turn=atan(q.z,q.x),tone=dabs(q.xz*.62);
        // Flagstones in rings, each a little different from the next.
        float ringAt=r/3.1,ringNo=floor(ringAt);
        float slabs=6.+ringNo*6.,slab=turn/6.28318*slabs+ringNo*.37;
        float pick=fract(sin(floor(slab)*12.9898+ringNo*78.233)*43758.5453);
        vec3 stone=mix(vec3(.115,.082,.225),vec3(.205,.150,.330),pick*.6+.2+tone*.16);
        vec2 joint=vec2(abs(fract(ringAt)-.5)*3.1,abs(fract(slab)-.5)*r*6.28318/slabs);
        float gap=max(smoothstep(1.46,1.51,joint.x),step(3.1,r)*smoothstep(.5*r*6.28318/slabs-.09,.5*r*6.28318/slabs-.04,joint.y));
        stone=mix(stone,vec3(.045,.028,.115),gap*.85);
        stone=mix(stone,vec3(.05,.03,.12),smoothstep(20.,21.6,r));
        // Grass comes back from the middle outwards.
        float edge=bloom-r+tone*.7+.6*sin(turn*7.)*min(1.,bloom);
        float green=smoothstep(-.12,.12,edge);
        vec3 lawn=mix(vec3(.135,.395,.115),vec3(.265,.560,.135),.5+.5*tone);
        diffuseColor.rgb=mix(stone,lawn,green);
        vec3 seam=vec3(0.);
        for(int i=0;i<8;i++){
          float a=(float(i)+.5)*.785398;
          vec2 d=vec2(cos(a),sin(a));
          float along=dot(q.xz,d),off=abs(dot(q.xz,vec2(-d.y,d.x)));
          float line=(1.-smoothstep(.05,.09,off))*step(2.4,along)*step(along,13.1);
          float run=.75+.25*sin(along*1.7+time*3.);
          seam+=line*mix(vec3(.10,.05,.26),vec3(1.1,.72,.22)*run,lit[i]);
        }
        float hoop=1.-smoothstep(.05,.09,abs(r-2.4));
        seam+=hoop*mix(vec3(.12,.06,.30),vec3(1.1,.74,.26),min(1.,bloom*.2));
        seam*=1.-green*.8;`,
        )
        .replace(
          "#include <opaque_fragment>",
          `outgoingLight+=seam;
        outgoingLight+=vec3(.9,.62,.2)*smoothstep(.5,.0,abs(edge))*step(.2,bloom)*(1.-smoothstep(19.,21.,bloom))*.5;
        #include <opaque_fragment>`,
        );
  };
  const land = new T.Mesh(floorShape(), ground);
  land.receiveShadow = true;
  land.frustumCulled = false;

  // The far wall of the hollow. It hides everything outside it.
  const dome = new T.Mesh(
    new T.SphereGeometry(48, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { time: clock, dawn },
      vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 d;uniform float time,dawn;\n" +
        dabGLSL +
        `
      void main(){
        float turn=atan(d.z,d.x),h=d.y;
        float tone=dabs(vec2(turn*7.,h*9.));
        float y=h+tone*.045;
        vec3 dark=mix(vec3(.055,.035,.125),vec3(.185,.125,.335),smoothstep(-.7,.08,y));
        dark=mix(dark,vec3(.075,.06,.19),smoothstep(.05,.75,y));
        // Roots of light, thin as thread, hang in the far wall.
        float wave=turn*9.+sin(h*5.+time*.12)*1.3;
        float thread=smoothstep(.985,1.,cos(wave))*smoothstep(-.35,.15,h)*(1.-smoothstep(.5,.95,h));
        dark+=thread*vec3(.20,.13,.42)*(.7+.3*sin(time*.9+h*14.));
        vec2 cell=vec2(turn*16.,h*22.);
        vec2 k=floor(cell);
        float seed=fract(sin(dot(k,vec2(127.1,311.7)))*43758.5453);
        float star=step(.93,seed)*(1.-smoothstep(.05,.12,length(fract(cell)-.5)))*smoothstep(.1,.4,h);
        dark+=star*vec3(.72,.66,.95)*(.6+.4*sin(time*2.+seed*90.));
        vec3 warm=mix(vec3(.98,.72,.52),vec3(1.,.90,.72),smoothstep(-.5,.12,y));
        warm=mix(warm,vec3(.45,.74,.90),smoothstep(.12,.7,y));
        warm+=tone*.025;
        gl_FragColor=vec4(mix(dark,warm,dawn),0.);
      }`,
    }),
  );
  dome.frustumCulled = false;
  root.add(land, dome);

  const paint = cel(),
    still = new T.Object3D(),
    tint = new T.Color(),
    violet = new T.Color(0x5a3fb8),
    gold = new T.Color(0xffc75a);
  const ribs = new T.InstancedMesh(shapes.rib, parting(cel(), "core-rib"), 8),
    seams = new T.InstancedMesh(shapes.seam, parting(new T.MeshBasicMaterial(), "core-seam"), 8),
    stands = new T.InstancedMesh(shapes.pedestal, parting(cel(), "core-stand"), 8);
  stands.castShadow = stands.receiveShadow = true;
  const walls = new Obstacles(),
    spot = new T.Vector3();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    still.position.set(Math.cos(a) * 22.6, -1.6, Math.sin(a) * 22.6);
    still.rotation.set(0, -a, 0);
    still.scale.setScalar(1.12 + 0.12 * Math.sin(i * 2.4));
    still.updateMatrix();
    ribs.setMatrixAt(i, still.matrix);
    seams.setMatrixAt(i, still.matrix);
    seams.setColorAt(i, violet);
    const b = lampAngle(i),
      x = Math.cos(b) * lampRing,
      z = Math.sin(b) * lampRing;
    frame.at(x, z, 0, spot);
    walls.add(spot, 0.58, 1.05, 0.42);
    still.position.set(x, Math.sqrt(deep * deep - x * x - z * z) - deep - 0.03, z);
    still.rotation.set(0, -b, 0);
    still.scale.setScalar(1);
    still.updateMatrix();
    stands.setMatrixAt(i, still.matrix);
  }
  ribs.frustumCulled = seams.frustumCulled = stands.frustumCulled = false;
  root.add(ribs, seams, stands);

  // The shards live in the world's own space, since they get carried about.
  const shards = hues.map((hue) => {
    const mat = cel();
    mat.color.setHex(hue);
    mat.emissive.setHex(hue).multiplyScalar(0.45);
    const mesh = new T.Mesh(shapes.shard, mat);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });

  // Flowers wait in the stone and stand up as the grass reaches them.
  const spring: Spring = { value: new T.Vector4(0, 0, 0, 0) };
  frame.at(0, 0, 0, spot);
  spring.value.set(spot.x, spot.y, spot.z, 0);
  const rng = randomStream(9917),
    matrices: T.Matrix4[] = [],
    cells: number[] = [],
    tints: number[] = [],
    turned = new T.Quaternion(),
    spin = new T.Quaternion(),
    axis = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 900; i++) {
    const r = Math.sqrt(rng()) * 19.6,
      a = rng() * Math.PI * 2,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (r < 2.2) continue;
    frame.at(x, z, -0.04, spot);
    turned.setFromUnitVectors(axis, still.position.copy(spot).normalize()).multiply(spin.setFromAxisAngle(axis, rng() * 6.283));
    const kind = rng(),
      patch = Math.sin(x * 0.5) + Math.cos(z * 0.43),
      cell = kind < 0.5 ? Math.floor(kind * 6) : patch > 0.3 ? (kind < 0.8 ? 4 : 5) : kind < 0.8 ? 6 : 7,
      s = 0.48 + rng() * 0.34;
    matrices.push(new T.Matrix4().compose(spot, turned, new T.Vector3(s, s, s)));
    cells.push(cell);
    const light = 0.92 + rng() * 0.14;
    tints.push(light, light, light);
  }
  const lawn = bed(matrices, cells, tints, spring);
  lawn.frustumCulled = false;
  lawn.visible = false;
  scene.add(lawn);

  // The way down: a ring of eight stones, one for each rift, round a pool that
  // only fills with light once the heart is whole.
  const well = new T.Mesh(shapes.gate, paint),
    pool = new T.Mesh(shapes.pool, paint),
    ring = new T.InstancedMesh(shapes.stone, paint, 8),
    runes = new T.InstancedMesh(shapes.rune, new T.MeshBasicMaterial(), 8),
    asleep = new T.Color(0x453a70),
    stones = new Obstacles(),
    seat = new T.Matrix4(),
    away = new T.Vector3(),
    shaft = lightShaft(130, 3.5),
    wayUp = lightShaft(34, 1.3);
  well.position.copy(gate).addScaledVector(frame.up, -0.08);
  well.quaternion.setFromUnitVectors(axis, frame.up);
  pool.position.copy(well.position);
  pool.quaternion.copy(well.quaternion);
  well.updateMatrix();
  for (let i = 0; i < 8; i++) {
    const a = lampAngle(i),
      tall = 1 + 0.09 * Math.sin(i * 2.4 + 1);
    still.position.set(Math.sin(a) * 5.85, 0, Math.cos(a) * 5.85);
    still.rotation.set(0, a, 0);
    still.scale.set(1, tall, 1);
    still.updateMatrix();
    ring.setMatrixAt(i, seat.multiplyMatrices(well.matrix, still.matrix));
    stones.add(away.copy(still.position).applyMatrix4(well.matrix), 0.98, 5.4 * tall, 0.5);
    still.position.set(Math.sin(a) * 5.94, 2.5 * tall, Math.cos(a) * 5.94);
    still.scale.setScalar(1);
    still.updateMatrix();
    runes.setMatrixAt(i, seat.multiplyMatrices(well.matrix, still.matrix));
    runes.setColorAt(i, asleep);
  }
  ring.computeBoundingSphere();
  runes.computeBoundingSphere();
  ring.castShadow = ring.receiveShadow = well.receiveShadow = true;
  well.visible = pool.visible = ring.visible = runes.visible = shaft.mesh.visible = wayUp.mesh.visible = false;
  scene.add(well, pool, ring, runes, shaft.mesh, wayUp.mesh);
  let lighted = 0;

  return {
    root,
    clock,
    dawn,
    bloom,
    lit: lit.value,
    walls,
    shards,
    spring,
    lawn,
    stones,
    shaft,
    wayUp,
    // @frame-begin
    // The ring stands from the start. Closing a rift wakes the rune on its stone.
    gateway(near: boolean, open: boolean, rifts: number) {
      well.visible = ring.visible = runes.visible = near;
      pool.visible = shaft.mesh.visible = near && open;
      if (rifts === lighted) return;
      lighted = rifts;
      for (let i = 0; i < 8; i++) runes.setColorAt(i, rifts & (1 << i) ? tint.setHex(hues[i]) : asleep);
      runes.instanceColor!.needsUpdate = true;
    },
    glow() {
      for (let i = 0; i < 8; i++) seams.setColorAt(i, tint.copy(violet).lerp(gold, lit.value[i]));
      seams.instanceColor!.needsUpdate = true;
    },
    // @frame-end
  };
}

// The Hollow has no shape of its own. It is the exact outline of what left:
// Caelumbra, cut out of the dark. When it is filled, it is somebody.
export function createEmptyShape(scene: T.Scene, frame: CoreFrame) {
  const group = new T.Group();
  scene.add(group);
  const motion = new Motion(),
    rig = createDrip(group);
  motion.form = motion.selected = "star";
  const uniforms = {
    time: { value: 0 },
    tell: { value: 0 },
    flash: { value: 0 },
    fill: { value: 0 },
    open: { value: 0 },
  };
  const night = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
    varying vec3 n,eye;
    void main(){vec4 v=modelViewMatrix*vec4(position,1.);eye=normalize(-v.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `
    varying vec3 n,eye;
    uniform float time,tell,flash,fill,open;
    void main(){
      float edge=1.-max(0.,dot(normalize(n),normalize(eye)));
      // Stars that stay put while the shape moves over them, like a window.
      vec2 s=gl_FragCoord.xy/26.,k=floor(s);
      float seed=fract(sin(dot(k,vec2(41.3,289.1)))*43758.5453);
      float star=step(.86,seed)*(1.-smoothstep(.05,.16,length(fract(s)-.5)))*(.55+.45*sin(time*2.2+seed*80.));
      vec3 c=mix(vec3(.035,.018,.085),vec3(.10,.055,.23),smoothstep(-.2,.9,n.y));
      c+=star*vec3(.70,.62,1.);
      vec3 rimHue=mix(vec3(.56,.36,1.),vec3(1.,.42,.20),tell);
      rimHue=mix(rimHue,vec3(1.,.80,.42),open);
      c+=rimHue*smoothstep(.62,.70,edge)*(.75+.35*tell);
      vec3 warm=mix(vec3(.93,.58,.36),vec3(1.,.90,.64),smoothstep(-.35,-.25,n.y+.2));
      float level=fill*1.15+.05*sin(time*1.3+gl_FragCoord.x*.02);
      c=mix(c,warm,smoothstep(.0,1.,level)*.94);
      gl_FragColor=vec4(mix(c,vec3(1.),flash),0.);
    }`,
  });
  const line = inkLine(0x9a78ff);
  const own: { mesh: T.Mesh; paint: T.Material | T.Material[] }[] = [];
  group.traverse((o) => {
    if (o instanceof T.Mesh) own.push({ mesh: o, paint: o.material });
  });
  let real = true;
  function become(whole: boolean) {
    if (real === whole) return;
    real = whole;
    for (const { mesh, paint } of own) mesh.material = whole ? paint : mesh.name === "ink" ? line : night;
  }
  become(false);
  group.visible = false;

  const up = new T.Vector3(),
    ahead = new T.Vector3(),
    right = new T.Vector3(),
    away = new T.Vector3(),
    basis = new T.Matrix4();
  // The middle of the chest, where a stroke lands.
  const mark = new T.Vector3();
  const it = { x: 0, z: -8, faceX: 0, faceZ: 1, size: 1.15, lift: 0, vx: 0, vz: 0, moving: false };
  // @frame-begin
  function step() {
    frame.at(it.x, it.z, it.lift + 0.95 * it.size, mark);
  }
  function draw(dt: number, time: number, shown: boolean) {
    group.visible = shown && it.size > 0.02;
    if (!group.visible) return;
    uniforms.time.value = time;
    uniforms.flash.value = Math.max(0, uniforms.flash.value - dt * 5);
    frame.at(it.x, it.z, it.lift, group.position);
    up.copy(group.position).normalize();
    ahead.copy(frame.side).multiplyScalar(it.faceX).addScaledVector(frame.back, it.faceZ).projectOnPlane(up).normalize();
    right.crossVectors(ahead, up);
    basis.makeBasis(right, up, away.copy(ahead).negate());
    group.quaternion.setFromRotationMatrix(basis);
    group.scale.setScalar(it.size);
    motion.aim.copy(ahead);
    motion.horizontal.copy(frame.side).multiplyScalar(it.vx).addScaledVector(frame.back, it.vz);
    rig.animate(time, dt, motion, right, ahead, it.moving);
  }
  // @frame-end
  return {
    it,
    mark,
    motion,
    uniforms,
    become,
    step,
    draw,
    warmup(on: boolean) {
      become(on);
      rig.warmup(on);
      group.visible = on;
    },
  };
}

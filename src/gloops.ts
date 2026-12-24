import * as T from "three";
import { areaOf, point, type Region } from "./atlas";
import { anchored, Paint } from "./models";
import type { Motion, Area } from "./motion";
import type { Player } from "./sky";
import { Progress } from "./progress";
import { play } from "./audio";
import { R, height, surfaceNormal } from "./world";
import type { Stroke } from "./blade";

const spawn: [Region, number, number, number?][] = [
  ["meadow", 7, -5],
  ["meadow", -13, 3.5],
  ["meadow", 20, 17],
  ["meadow", -25, -8],
  ["meadow", 15, -10],
  ["meadow", -4, 20],
  ["meadow", 33, -16],
  ["meadow", -41, -51],
  ["sea", -15, -34, 2],
  ["sea", 4, -40, 3],
  ["sea", -2, -45, 1.35],
  ["sea", 6.8, -63, 3],
  ["sky", 7, 0],
  ["sky", 0, -13],
  ["sky", -6, 20],
  ["cave", 0, 17],
  ["cave", -16, 9],
  ["cave", 13, -7],
  // Roam the side paths. Leave the landing points, bell measures, postal
  // slalom and the initial approach to each teacher clear.
  ["highlands", 11, 15],
  ["highlands", -10, -15],
  ["copper", 10, 8],
  ["copper", 12, -8],
  ["forest", -24, 1.5],
  ["forest", 17, 17],
  ["forest", 5, -21],
  ["fire", -16, 18],
  ["fire", 7, -26],
  ["ice", 14, -12],
  ["ice", -14, 1],
  ["star", -17, 4],
  ["star", 17, -1],
];
// Shadows that climb out of a rift and guard it. They wait here unseen.
const guards = 8;
const restSpots: [Region, number, number, number?][] = [
  ["meadow", 5, 4],
  ["meadow", -16.8, -5.5],
  ["meadow", 21, -5],
  ["meadow", -30, 3],
  ["sea", -7, -43, 3],
  ["sea", 10, -58, 5],
  ["sky", -6, 0],
  ["sky", 13, 1],
  ["cave", -7.5, -3.55],
  ["cave", 0, 14],
  ["highlands", -8, 4],
  ["copper", 5, -10],
  ["forest", -12, 17],
  ["forest", 8, -18],
  ["fire", -6, 26],
  ["fire", 20, -17],
  ["ice", 10, 14],
  ["star", -6, -16],
];

// One plump ink silhouette with a flat base and a little curl of its own.
// The dark side catches a blue rim even in the deepest part of the trench.
export function gloop(region: Region = "meadow") {
  const geo = new T.SphereGeometry(1, 28, 20),
    points = geo.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const tip = Math.exp(-8 * ((x + 0.38) ** 2 + (y - 0.93) ** 2 + z * z));
    const belly = 1 - y * 0.22;
    points.setXYZ(
      i,
      x * belly * 0.551 - tip * 0.105,
      0.862 * ((y + 1) / 2) ** 1.28 + tip * 0.197,
      z * belly * 0.517,
    );
  }
  geo.computeVertexNormals();
  const ink = new T.MeshPhongMaterial({ color: 0x171328, emissive: 0x090913, specular: 0x8491bc, shininess: 75 });
  ink.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float rim=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
      // Drawn like the rest of the cast: a lit plane, a hard blue rim that
      // keeps the outline clear of dark ground, and one clean highlight.
      float spot=dot(normal,normalize(vec3(-.48,.67,.57)));
      outgoingLight+=vec3(.016,.018,.05)*celLit;
      outgoingLight+=vec3(.13,.25,.52)*smoothstep(.60,.64,rim)*smoothstep(-.5,-.4,normal.y);
      outgoingLight+=vec3(.62,.72,.95)*smoothstep(.962,.968,spot);
      #include <opaque_fragment>`,
    );
  };
  const body = new T.Group(),
    shell = new T.Mesh(geo, ink);
  shell.name = "Ink";
  shell.castShadow = true;
  body.add(shell);
  const face = new Paint();
  for (const s of [-1, 1]) {
    face
      .add("orb", 0xfff5d8, s * 0.183, 0, 0.466, 0.129, 0.162, 0.069, 0, s * 0.31, s * 0.18)
      .add("bead", 0x211729, s * 0.144, -0.008, 0.529, 0.061, 0.094, 0.02)
      .add("bead", 0xfffeef, s * 0.144 + 0.019, 0.027, 0.548, 0.023)
      .add("bead", 0x150e20, s * 0.18, 0.135, 0.514, 0.151, 0.041, 0.04, 0, 0, s * 0.44);
  }
  const eyes = face.bake("glow");
  eyes.position.y = 0.489;
  const mouth = new Paint()
    .add("bead", 0x660f30, 0, 0.292, 0.509, 0.11, 0.09, 0.031)
    .add("bead", 0xff8395, 0, 0.252, 0.532, 0.072, 0.036, 0.02)
    .bake("glow");
  body.add(eyes, mouth);
  // A small silhouette cue for the local habitat. Never hide the curled
  // black body, the glowering eyes or the orange attack telegraph.
  if (region !== "meadow" && region !== "wild") {
    const crest = new Paint();
    for (const s of [-1, 1]) {
      if (region === "sea") {
        crest
          .add("plume", 0x293762, s * 0.496, 0.432, -0.059, 0.086, 0.241, 0.115, -0.65, 0, -1.14 * s)
          .add("plume", 0x4796cb, s * 0.54, 0.439, -0.091, 0.042, 0.177, 0.08, -0.45, 0, -1.08 * s);
      } else if (region === "forest") {
        crest
          .add("plume", 0x248261, s * 0.35, 0.874, -0.081, 0.143, 0.361, 0.093, -0.184, 0, -s * 0.63)
          .add("bead", 0xff6686, s * 0.413, 0.862, 0.025, 0.069);
      } else if (region === "fire") {
        crest
          .add("plume", 0xe43328, s * 0.357, 0.839, -0.147, 0.134, 0.446, 0.126, -0.277, 0, -s * 0.314)
          .add("plume", 0xffb437, s * 0.353, 0.816, -0.031, 0.076, 0.292, 0.083, -0.212, 0, -s * 0.316);
      } else if (region === "ice") {
        crest
          .add("leaf", 0x7bcbff, s * 0.394, 0.687, -0.06, 0.128, 0.346, 0.144, 0, 0, -s * 0.589)
          .add("leaf", 0xbbfcff, s * 0.517, 0.536, -0.039, 0.082, 0.243, 0.102, 0, 0, -s * 1.028);
      } else if (region === "star") {
        crest
          .rod(0x9564d6, [s * 0.252, 0.695, -0.166], [s * 0.481, 1.157, -0.069], 0.029)
          .add("orb", 0xffcb61, s * 0.481, 1.157, -0.069, 0.124)
          .add("ring", 0xce74e8, s * 0.478, 1.159, -0.069, 0.192, 0.193, 0.537, 1.217);
      } else if (region === "sky" || region === "highlands") {
        for (let j = 0; j < 2; j++)
          crest.add(
            "bud",
            j ? 0x9881d7 : 0x473782,
            s * (0.509 - j * 0.023),
            0.495 - j * 0.105,
            -0.168,
            0.072,
            0.25 - j * 0.048,
            0.09,
            -0.51,
            0,
            -s * (0.898 + j * 0.428),
          );
      } else if (region === "copper") {
        crest
          .add("barrel", 0x6f4637, s * 0.492, 0.602, 0, 0.167, 0.23, 0.16, 0, 0, s * 1.24)
          .add("column", 0xfd9b4c, s * 0.541, 0.611, 0, 0.09, 0.216, 0.124, 0, 0, s * 1.27);
      } else {
        crest
          .add("diamond", 0x52417a, s * 0.393, 0.709, -0.067, 0.117, 0.238, 0.105, -0.36, 0, -0.586 * s)
          .add("leaf", 0xff9a46, s * 0.407, 0.713, 0.002, 0.047, 0.117, 0.029, -0.36, 0, -0.586 * s);
      }
    }
    body.add(crest.bake("satin"));
  }
  return body;
}

// A rising orange circle and a squeezed silhouette give a half-second warning.
// All the contact marks on the planet share one draw.
function telegraphs() {
  const disc = new T.InstancedMesh(
    new T.PlaneGeometry(1.88, 1.88),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 p;
      varying float windup;
      void main(){
        p=position.xy;
        windup=instanceColor.r;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 p;
      varying float windup;
      void main(){
        float r=length(p);
        float base=(1.-smoothstep(.08,.76,r))*.48;
        float wave=abs(r-.56-.27*windup);
        float mark=(1.-smoothstep(.016,.059,wave))*min(1.,windup*2.);
        gl_FragColor=vec4(mix(vec3(.046,.06,.15),vec3(1.,.43,.18),mark),base+.87*mark);
      }
    `,
    }),
    spawn.length + guards,
  );
  disc.frustumCulled = false;
  disc.setColorAt(0, new T.Color(0));
  return disc;
}
// A rounded heart from a single outline so the silhouette stays intact
// when seen against water from the edge of a platform.
export function heart() {
  const shape = new T.Shape();
  shape.moveTo(0, -0.29);
  shape.bezierCurveTo(-0.169, -0.132, -0.327, -0.017, -0.327, 0.135);
  shape.bezierCurveTo(-0.327, 0.334, -0.119, 0.394, 0, 0.241);
  shape.bezierCurveTo(0.119, 0.394, 0.327, 0.334, 0.327, 0.135);
  shape.bezierCurveTo(0.327, -0.017, 0.169, -0.132, 0, -0.29);
  const shell = new T.ExtrudeGeometry(shape, {
    depth: 0.076,
    bevelThickness: 0.071,
    bevelSize: 0.031,
    bevelSegments: 3,
    curveSegments: 6,
  });
  shell.translate(0, 0, -0.038);
  const obj = new T.Mesh(
    shell,
    new T.MeshPhongMaterial({ color: 0xff2853, emissive: 0x710d29, specular: 0xe98f94, shininess: 29 }),
  );
  const glint = new Paint();
  for (const s of [-1, 1]) {
    glint
      .add("bead", 0xffefea, -0.187 * s, 0.212, 0.119 * s, 0.067, 0.032, 0.019, 0, 0, s * 0.485)
      .add("bead", 0xffefea, -0.255 * s, 0.135, 0.117 * s, 0.022);
  }
  obj.add(glint.bake("glow"));
  return obj;
}

export function createGloops(
  scene: T.Scene,
  progress: Progress,
  burst: (p: T.Vector3, c: number, n: number) => void,
) {
  const models = new Map<Region, T.Group>(),
    hp = heart(),
    discs = telegraphs();
  const zAxis = new T.Vector3(0, 0, 1),
    normal = new T.Vector3(),
    colour = new T.Color(0);
  const mark = new T.Object3D();
  scene.add(discs);
  const iceShell = new T.Mesh(
    new T.IcosahedronGeometry(0.818, 0),
    new T.MeshPhongMaterial({
      color: 0x8bebff,
      emissive: 0x315dda,
      flatShading: true,
      transparent: true,
      opacity: 0.53,
      depthWrite: false,
    }),
  );
  iceShell.position.y = 0.537;
  iceShell.visible = false;
  const places: [Region, number, number, number?][] = [
    ...spawn,
    ...Array.from({ length: guards }, (): [Region, number, number] => ["meadow", 0, 0]),
  ];
  const units = places.map(([region, x, z, h], i) => {
    const home = point(region, x, z, h);
    if (!models.has(region)) models.set(region, gloop(region));
    const root = new T.Group(),
      body = models.get(region)!.clone();
    const shell = iceShell.clone();
    root.add(body, shell);
    anchored(root, home, Math.PI * 0.1);
    scene.add(root);
    return {
      area: areaOf(region),
      shell,
      frozen: 0,
      sea: region === "sea",
      root,
      body,
      home,
      eyes: body.children[1],
      clock: i * 0.041,
      life: 0,
      phase: 0,
      base: home.clone(),
      leap: new T.Vector3(),
      from: home.clone(),
      facing: 0,
      guard: i >= spawn.length,
      idle: i >= spawn.length,
      hp: 1,
      max: 1,
      size: 1,
      grow: 1,
      hold: 0,
      last: 0,
      push: new T.Vector3(),
    };
  });
  const hearts = restSpots.map(([zone, x, z, y = 0.91]) => {
    const pos = point(zone, x, z, y),
      obj = hp.clone();
    anchored(obj, pos);
    scene.add(obj);
    return { area: areaOf(zone), pos, obj, wait: 0 };
  });
  const delta = new T.Vector3(),
    local = new T.Vector3(),
    q = new T.Quaternion(),
    axis = new T.Vector3(0, 1, 0),
    radial = new T.Vector3();
  let invincible = 0,
    hurt = 0,
    defeated = 0,
    seen = false;
  function splat(i: number) {
    const u = units[i];
    u.life = 19;
    u.shell.visible = false;
    u.frozen = 0;
    u.phase = 0;
    u.clock = 0;
    u.body.scale.set(1.65, 0.14, 1.65);
    play("splat");
    burst(u.root.position, 0x64489b, 13);
    defeated++;
  }
  // Guards wear the crest of whichever country they climb out into.
  let dressed: Region = "meadow";
  function dress(region: Region) {
    if (region === dressed) return;
    dressed = region;
    if (!models.has(region)) models.set(region, gloop(region));
    for (const u of units) {
      if (!u.guard) continue;
      u.root.remove(u.body);
      u.body = models.get(region)!.clone();
      u.eyes = u.body.children[1];
      u.root.add(u.body);
    }
  }
  let oldCold = 0;
  // @frame-begin
  // Most gloops burst at a touch. A guard can take several blows and reels
  // from each one, which leaves room to follow up or step back.
  function damage(i: number, from: T.Vector3) {
    const u = units[i];
    u.hp--;
    if (u.hp <= 0) {
      splat(i);
      return;
    }
    u.hold = 0.4;
    u.phase = 0;
    u.clock = 0;
    radial.copy(u.base).normalize();
    u.push.copy(u.base).sub(from).projectOnPlane(radial).normalize().multiplyScalar(6.4 / u.size);
    burst(u.root.position, 0x8a62d8, 8);
  }
  function strike(s: Stroke, area: Area) {
    let hits = 0;
    radial.copy(s.from).normalize();
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.idle || u.life > 0 || u.area !== area || u.last === s.id) continue;
      local.copy(u.root.position).sub(s.from);
      const h = local.dot(radial);
      if (h < -2.6 || h > 1.5) continue;
      local.addScaledVector(radial, -h);
      const d = local.length();
      if (d > s.reach + u.size * 0.5 || (s.kind !== 2 && d > 0.8 && local.dot(s.facing) < -0.2 * d)) continue;
      u.last = s.id;
      if (u.frozen > 0) u.hp = 1;
      damage(i, s.from);
      radial.copy(s.from).normalize();
      hits++;
    }
    if (hits) play("bladeHit");
    return hits;
  }
  function nearest(pos: T.Vector3, area: Area) {
    let best = 4.6 * 4.6,
      found: T.Vector3 | null = null;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.idle || u.life > 0 || u.area !== area) continue;
      const d = u.root.position.distanceToSquared(pos);
      if (d < best) {
        best = d;
        found = u.root.position;
      }
    }
    return found;
  }
  function summon(at: T.Vector3, size: number, hp: number) {
    for (let i = spawn.length; i < units.length; i++) {
      const u = units[i];
      if (!u.idle) continue;
      u.idle = false;
      u.life = u.frozen = u.phase = u.grow = 0;
      u.shell.visible = false;
      u.hold = 0.55;
      u.push.set(0, 0, 0);
      u.clock = i * 0.06;
      u.hp = u.max = hp;
      u.size = size;
      u.home.copy(at);
      u.base.copy(at);
      u.root.position.copy(at);
      radial.copy(at).normalize();
      u.root.quaternion.setFromUnitVectors(axis, radial);
      burst(at, 0x7a4fd0, 10);
      return;
    }
  }
  function standing() {
    let n = 0;
    for (let i = spawn.length; i < units.length; i++) if (!units[i].idle && units[i].life <= 0) n++;
    return n;
  }
  function dismiss() {
    for (let i = spawn.length; i < units.length; i++) units[i].idle = true;
  }
  function wound(p: Player, m: Motion, pos: T.Vector3, from: T.Vector3) {
    if (invincible) return false;
    progress.hearts--;
    invincible = 1.65;
    hurt = 0.38;
    play("ouch");
    burst(pos, 0xff6e78, 12);
    m.knock(p, from);
    return true;
  }
  function step(dt: number, area: Area, pos: T.Vector3, p: Player, m: Motion) {
    invincible = Math.max(0, invincible - dt);
    hurt = Math.max(0, hurt - dt);
    for (let i = 0; i < hearts.length; i++) {
      const h = hearts[i];
      h.wait = Math.max(0, h.wait - dt);
      if (!h.wait && h.area === area && progress.hearts < progress.maxHearts && h.pos.distanceToSquared(pos) < 1.6) {
        progress.hearts++;
        h.wait = 24;
        burst(h.pos, 0xff7a8c, 9);
        play("change");
      }
    }
    const cold = m.pulseKind === "ice" && m.pulse > oldCold;
    oldCold = m.pulse;
    let hit = false;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.idle || u.area !== area || pos.distanceToSquared(u.home) > 45 * 45) continue;
      if (u.life > 0) {
        u.life -= dt;
        if (u.guard) {
          if (u.life < 18.6) u.idle = true;
          continue;
        }
        if (u.life <= 0) {
          if (pos.distanceToSquared(u.home) < 7) {
            u.life = 4;
            continue;
          }
          u.base.copy(u.home);
          u.root.position.copy(u.home);
          u.hp = u.max;
        } else continue;
      }
      const d = pos.distanceTo(u.root.position);
      if (cold && d < 8) {
        u.frozen = 4.3;
        u.shell.visible = true;
        burst(u.root.position, 0xa4f7ff, 10);
      }
      if (u.frozen > 0) {
        u.frozen = Math.max(0, u.frozen - dt);
        u.shell.visible = u.frozen > 0;
        if (d < 1.57 && (m.skating || m.roll || m.boost || m.struck || p.velocity < -3)) splat(i);
        continue;
      }
      if (d < 8) seen = true;
      u.grow = Math.min(1, u.grow + dt * 2.2);
      if (u.hold > 0) {
        u.hold = Math.max(0, u.hold - dt);
        u.base.addScaledVector(u.push, dt);
        u.push.multiplyScalar(1 - Math.min(1, dt * 7));
        delta.copy(u.base).normalize();
        u.base.copy(delta).multiplyScalar(R + height(delta));
        u.root.position.copy(u.base);
        const reel = u.grow < 1 ? u.grow : 0.76 + 0.24 * Math.cos(u.hold * 34);
        u.body.scale.set(u.size * (1.3 - 0.3 * reel), u.size * reel, u.size * (1.3 - 0.3 * reel));
        continue;
      }
      u.clock += dt;
      const target = u.guard
        ? pos.distanceToSquared(u.home) < 17 * 17 && d < 15
        : pos.distanceToSquared(u.home) < 5.7 * 5.7 && d < 5.4;
      if (u.phase === 0 && u.clock > (u.guard ? 0.62 : 1.2) && (target || u.base.distanceToSquared(u.home) > 0.14)) {
        u.clock = 0;
        u.phase = 1;
      } else if (u.phase === 1 && u.clock > 0.55) {
        u.clock = 0;
        u.phase = 2;
        u.from.copy(u.base);
        u.leap
          .copy(target ? pos : u.home)
          .sub(u.base)
          .clampLength(0, u.area === "cave" ? 1.45 : u.guard ? 3.2 : 2.35);
        u.leap.add(u.base);
        // Guards spread out instead of landing in one pile.
        if (u.guard)
          for (let j = spawn.length; j < units.length; j++) {
            const o = units[j];
            if (j === i || o.idle || o.life > 0) continue;
            local.copy(u.leap).sub(o.base);
            const gap = local.length(),
              room = (u.size + o.size) * 0.75;
            if (gap < room) u.leap.addScaledVector(local, (room - gap) / Math.max(gap, 0.3));
          }
        const len = u.leap.length();
        u.leap.normalize();
        if (u.area === "meadow" && !u.sea) u.leap.multiplyScalar(R + height(u.leap));
        else u.leap.multiplyScalar(u.sea ? len - 0.45 : u.home.length());
      }
      let lift = 0,
        sy = 1;
      if (u.phase === 2) {
        const k = Math.min(1, u.clock / 0.51);
        lift = Math.sin(Math.PI * k) * 1.08;
        u.base.lerpVectors(u.from, u.leap, k);
        sy = 0.8 + 0.42 * lift;
        if (k >= 1) {
          u.phase = 0;
          u.clock = 0;
        }
      } else {
        sy = u.phase === 1 ? 0.61 : 1 + 0.087 * Math.sin(i + u.clock * 5) - Math.max(0, 0.31 - u.clock * 2.3);
        if (target) {
          local.copy(pos).sub(u.base);
          q.copy(u.root.quaternion).invert();
          local.applyQuaternion(q);
          u.facing = Math.atan2(local.x, local.z);
        }
      }
      if (u.sea) lift += 0.21 * Math.sin(u.clock * 3);
      u.root.position.copy(u.base).multiplyScalar(1 + lift / u.base.length());
      const turn = u.facing - u.body.rotation.y;
      u.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 19));
      const size = u.size,
        area2 = size * size;
      u.body.scale.set(size / Math.sqrt(sy), size * sy, size / Math.sqrt(sy));
      u.eyes.scale.y += ((u.phase === 1 ? 0.36 : 1) - u.eyes.scale.y) * (1 - Math.exp(-dt * 28));
      delta.copy(pos).sub(u.root.position);
      const above = delta.dot(p.up) - 0.83,
        nearSq = delta.lengthSq();
      const planar = nearSq - (above + 0.83) ** 2;
      if (
        (m.struck && nearSq < 12.9 + area2) ||
        ((m.roll > 0 || m.dive > 0 || m.boost > 0 || m.burrow > 0) && nearSq < 2.55 * area2)
      ) {
        if (u.hp > 1) invincible = Math.max(invincible, 0.5);
        damage(i, pos);
      } else if (
        planar < 0.94 * area2 &&
        above < 0.8 * size &&
        above > -0.16 &&
        !m.swimming &&
        (p.velocity < -0.5 || m.justLanded > 5)
      ) {
        damage(i, pos);
        m.rebound(p, 9.6);
        play("spring");
      } else if (!invincible && planar < 0.78 * area2 && above < 0.64 * size && above > -1.49) {
        hit = wound(p, m, pos, u.root.position);
      }
    }
    return hit;
  }
  function frame(t: number, area: Area | "hidden", pos: T.Vector3) {
    let index = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      u.root.visible =
        !u.idle && area === u.area && (u.life <= 0 || u.life > 18.79) && pos.distanceToSquared(u.home) < 45 * 45;
      if (!u.root.visible || u.frozen > 0 || (u.sea && u.phase !== 1)) continue;
      delta.copy(u.base).normalize();
      const dir = u.area === "meadow" && !u.sea ? surfaceNormal(delta, u.base.length() - R, normal) : delta;
      mark.position.copy(u.base).addScaledVector(delta, 0.082);
      mark.quaternion.setFromUnitVectors(zAxis, dir);
      mark.scale.setScalar(u.size);
      mark.updateMatrix();
      discs.setMatrixAt(index, mark.matrix);
      colour.r = u.phase === 1 ? (progress.data.reduced ? 0.68 : Math.min(1, 0.16 + u.clock * 1.52)) : 0;
      discs.setColorAt(index++, colour);
    }
    discs.count = index;
    if (index) {
      discs.instanceMatrix.needsUpdate = true;
      if (discs.instanceColor) discs.instanceColor.needsUpdate = true;
    }
    for (let i = 0; i < hearts.length; i++) {
      const h = hearts[i];
      h.obj.visible = h.area === area && !h.wait && h.pos.distanceToSquared(pos) < 36 * 36;
      if (h.obj.visible) {
        h.obj.position.copy(h.pos).multiplyScalar(1 + Math.sin(t * 3 + i) * 0.00051);
        h.obj.quaternion.setFromUnitVectors(axis, delta.copy(h.pos).normalize());
        h.obj.rotateY(t * 1.8);
      }
    }
  }
  // @frame-end
  function warmup(on: boolean) {
    discs.count = on ? 1 : 0;
    for (const u of units) u.root.visible = on;
    for (const h of hearts) h.obj.visible = on;
  }
  return {
    step,
    strike,
    nearest,
    dress,
    summon,
    standing,
    dismiss,
    wound,
    frame,
    warmup,
    get hurt() {
      return hurt;
    },
    get invincible() {
      return invincible;
    },
    get defeated() {
      return defeated;
    },
    get seen() {
      return seen;
    },
    protect() {
      invincible = 2.5;
    },
  };
}

// The opening film. Two dragons wind out of the dark, make a sun and a world
// between them, and leave one breath over for Caelumbra.
//
// Every shot is a function of one number, the story second. It is laid out for
// the lines in `lines`, and stretches to fit however long each recording runs.
import * as T from "three";
import { tale, type TalePart } from "./audio";
import { CONFIG } from "./config";
import type { createDrip } from "./drip";
import { readParts } from "./glb";
import { sightTarget } from "./models";
import { R, height } from "./world";
import {
  blackCoat,
  breathPaint,
  deepPaint,
  dragonPaint,
  dropPaint,
  gleamPaint,
  haloPaint,
  joints,
  motePaint,
  planetPaint,
  spacing,
  sunPaint,
  trailPaint,
  veilPaint,
  whiteCoat,
} from "./genesisPaint";
import bodySource from "./dragon-body.glb?url&inline";
import headSource from "./dragon-head.glb?url&inline";

export type Film = { draw(t: number): void; close(): void; readonly length: number };
type Stage = {
  render: (scene: T.Scene, camera: T.PerspectiveCamera) => void;
  world: T.Scene;
  camera: T.PerspectiveCamera;
  actor: T.Group;
  drip: ReturnType<typeof createDrip>;
  // Light the headland from night (0) to the game's own day (1).
  light: (day: number, wind: number) => void;
  reduced: boolean;
  caption: HTMLElement;
};

// Each line with its length in seconds and the quiet after it. The recorded
// clip's own length replaces the first number. The second is part of the film.
const lines: [string, number, number][] = [
  ["Before the first morning there was only the dark, and in the dark, two terrible demons.", 5.3, 0.8],
  ["One was white, and its breath was ice. One was black, and its breath was flame.", 5.6, 0.9],
  ["They hated each other, because neither could be whole while the other lived.", 4, 0.6],
  ["They loved each other, because there was nobody else.", 3.2, 1],
  ["For an age they circled, and every star you know was shaken from their backs.", 4.5, 0.9],
  ["Then they turned, face to face, and breathed.", 2.7, 3.4],
  ["Where the fire met the ice, neither one won.", 3.2, 5.1],
  ["They could not part, and they could not forgive. So they held on, closer, and closer still,", 6.2, 3],
  ["until no one could have said which was which.", 3, 6.1],
  ["One last breath was left over. Half ember, half frost. It fell a long way.", 7.4, 6],
  ["It opened its eyes.", 1.6, 9.7],
];
const opening = 2.4;

// The shots, in story seconds.
const meet = 28.4, // the dragons leave their ring
  stop = 31.9, // and hang face to face
  burst = 38.7, // the ball they made is a sun
  away = 41.8, // cut to the far side of it
  tie = 49.5, // the dragons begin to close into a ball
  wound = 55.5, // two bodies are one ball
  headland = 66.4, // from space to the grass
  landed = 69.5;

const cues: [number, TalePart][] = [
  [0.1, "dark"],
  [31.5, "ice"],
  [31.6, "flame"],
  [burst - 1.5, "burst"],
  [burst, "sun"],
  [75.7, "dawn"],
];

const smooth = T.MathUtils.smootherstep,
  mix = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp,
  PI = Math.PI;
const tiltY = Math.sin((50 * PI) / 180),
  tiltZ = Math.cos((50 * PI) / 180);
const Y = new T.Vector3(0, 1, 0);
const orbit = 17,
  sunSize = 3.2,
  planetSize = 2.4;

// @frame-begin
// The running total of a smooth step from a to b.
function ramp(t: number, a: number, b: number) {
  if (t <= a) return 0;
  if (t >= b) return (b - a) / 2 + t - b;
  const u = (t - a) / (b - a);
  return (b - a) * (u * u * u - (u * u * u * u) / 2);
}
function phase(t: number) {
  return 0.9 + 0.17 * (t - 42);
}
// Where the pair, and later the planet, stands on its way round the sun.
function centre(p: number, out: T.Vector3) {
  return out.set(Math.cos(p) * orbit, Math.sin(p) * 2, Math.sin(p) * orbit);
}
// How far the finished ball has turned, dragons and world together. It takes
// over as the coiling slows, then eases to the planet's own slow day.
function whirl(now: number) {
  return 1.9 * ramp(now, 53, 56) - 1.6 * ramp(now, 56.5, 61.5);
}
// The line a dragon's head follows. `side` is 1 for the white and -1 for the
// black, `at` is any moment up to `now`.
function flight(side: number, at: number, now: number, out: T.Vector3) {
  if (now < away) {
    const s = Math.min(at, meet),
      settle = 1 - smooth(s, 21, 28);
    const far = 24 * (1 - smooth(s, -7, 6.5));
    // One gains on the other until they swim side by side, then falls away.
    const chase = 1.3 * settle * side * Math.sin(0.25 * (s - 11));
    const turn = 0.62 * (s - meet) - (PI / 2) * side + chase;
    // Their rings are linked, one leaning in where the other leans out, so
    // wherever both bodies lie along the same stretch they stay well apart.
    const apart = 2.2 * side * (1 - smooth(s, 25.5, meet));
    const r = 7.5 - 0.8 * settle - apart * Math.sin(turn) + far,
      lift = apart * Math.cos(turn),
      w = r * Math.sin(turn);
    out.set(r * Math.cos(turn), -w * tiltY + lift * tiltZ, w * tiltZ + lift * tiltY);
    if (at <= meet) return out;
    // Out of the ring in a wide loop, and in again along the same line as the
    // other, so the neck comes in straight and the body trails round behind it.
    const x = Math.min(1, (at - meet) / (stop - meet)),
      u = 1 - (1 - x) * (1 - x),
      h0 = 1 - u * u * (3 - 2 * u),
      h1 = 1 - h0,
      m0 = u * (1 - u) * (1 - u),
      m1 = u * u * (u - 1),
      wide = side * u * u * (1 - u) * (1 - u),
      white = side > 0;
    out.y = h0 * out.y + h1 * 0.25 * side + wide * (white ? 27.5 + 108.6 * u : 24.3 + 64.9 * u);
    out.z = h0 * out.z + wide * (white ? 16.6 * u - 15.5 : 11.5 - 6 * u);
    out.x = side * (h1 * 8 + m0 * 8.14 - m1 * (white ? 55.5 : 47.1)) + wide * (white ? -22.5 - 33.7 * u : 27.8 - 77.9 * u);
    return out;
  }
  // Round each other as they go round the sun. As they close, the past moves
  // along with them, so the path stops being a braid and becomes a ball.
  const hold = smooth(now, tie, wound),
    p = phase(mix(at, now, hold)),
    t = at - 42;
  // Once wound they ride up on the growing world, then sink into it.
  const r = 1.62 + 2.7 * (1 - smooth(at, 43.5, 53.5)) + 0.6 * smooth(now, 53.5, 57) - 0.95 * smooth(now, 57, 59.5),
    turn = 1.15 * t + 1.9 * ramp(at, 44, 52) - 3.05 * ramp(at, 52.5, 56.5) + (side < 0 ? PI : 0);
  // The plane they circle in tips over as they go, so the coils cover a ball,
  // and comes to rest level, where the world's own turning takes over.
  const roll = 0.924 * (ramp(at, 46, 51) - ramp(at, 52.5, 56.5)),
    spun = 0.43 * roll + whirl(now),
    a = Math.cos(turn) * r,
    b = Math.sin(turn) * r;
  const up = b * Math.cos(roll * 0.85),
    ahead = b * Math.sin(roll * 0.85),
    c = Math.cos(spun),
    n = Math.sin(spun);
  const outward = a * c + ahead * n,
    along = ahead * c - a * n;
  centre(p, out);
  out.x += Math.cos(p) * outward - Math.sin(p) * along;
  out.z += Math.sin(p) * outward + Math.cos(p) * along;
  out.y += up;
  return out;
}
// @frame-end

function shapeDragon() {
  const order = ["hide", "fin", "mane", "horn", "eye", "mouth", "tooth"];
  const trunk = readParts(bodySource, 0, order),
    skull = readParts(headSource, 0, order);
  const pieces: [T.BufferGeometry, number][] = [];
  for (const g of Object.values(trunk)) pieces.push([g, 0]);
  pieces.push([skull.head, 1], [skull.jaw, 2]);
  let corners = 0,
    faces = 0;
  for (const [g] of pieces) {
    corners += g.getAttribute("position").count;
    faces += g.getIndex()!.count;
  }
  const place = new Float32Array(corners * 3),
    normal = new Float32Array(corners * 3),
    dye = new Float32Array(corners),
    part = new Float32Array(corners),
    sway = new Float32Array(corners),
    index = new Uint32Array(faces);
  let v = 0,
    f = 0;
  for (const [g, kind] of pieces) {
    const p = g.getAttribute("position"),
      cloth = g.getAttribute("dye"),
      list = g.getIndex()!;
    place.set(p.array as Float32Array, v * 3);
    normal.set(g.getAttribute("normal").array as Float32Array, v * 3);
    for (let i = 0; i < list.count; i++) index[f + i] = list.getX(i) + v;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        soft = cloth.getX(i) === 3 || (kind === 0 && y < 0);
      dye[v + i] = cloth.getX(i);
      part[v + i] = kind;
      // Hair and ribbons are held at the root and loose at the end.
      if (!soft) continue;
      const loose =
        kind === 2
          ? (2.3 - y) / 2.4
          : kind === 1
            ? Math.max((0.4 - y) / 3.6, (Math.abs(x) - 0.4) / 1.1)
            : y < 1.4
              ? (1.4 - y) / 5.4
              : (Math.hypot(x, z) - 0.45) / 0.9;
      sway[v + i] = clamp(loose, 0, 1);
    }
    v += p.count;
    f += list.count;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.BufferAttribute(place, 3));
  out.setAttribute("normal", new T.BufferAttribute(normal, 3));
  out.setAttribute("dye", new T.BufferAttribute(dye, 1));
  out.setAttribute("part", new T.BufferAttribute(part, 1));
  out.setAttribute("sway", new T.BufferAttribute(sway, 1));
  out.setIndex(new T.BufferAttribute(index, 1));
  return out;
}

export function genesis({ render, world, camera, actor, drip, light, reduced, caption }: Stage): Film {
  const sound = tale(),
    space = new T.Scene(),
    lens = new T.PerspectiveCamera(40, 1, 0.1, 420);
  const pixels = { value: 720 },
    calm = reduced ? 0.4 : 1;
  let seed = 7331;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function seeds(count: number) {
    const list = new Float32Array(count * 4);
    for (let i = 0; i < list.length; i++) list[i] = rand();
    return new T.BufferAttribute(list, 4);
  }
  function dust(shape: T.BufferGeometry, paint: T.Material, home: T.Scene) {
    const o = new T.Points(shape, paint);
    o.frustumCulled = false;
    home.add(o);
    return o;
  }
  const blank = (count: number) => new T.BufferAttribute(new Float32Array(count * 3), 3);

  // --- Space
  const deep = new T.Mesh(new T.SphereGeometry(300, 32, 20), deepPaint());
  deep.renderOrder = -10;
  deep.frustumCulled = false;
  space.add(deep);

  const shape = shapeDragon(),
    probe = new T.Vector3();
  const dragons = [1, -1].map((side) => {
    const coat = dragonPaint(side > 0 ? whiteCoat : blackCoat),
      mesh = new T.Mesh(shape, coat.material);
    mesh.frustumCulled = false;
    space.add(mesh);
    // Two lengths of the path are strewn with stars: the ring, and the braid.
    const strewn = [
      [1700, -5, 28, 0],
      [890, 37, 50.5, away],
    ].map(([count, from, till, now]) => {
      const at = new Float32Array(count * 3),
        born = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        born[i] = from + (till - from) * rand();
        flight(side, born[i], now, probe);
        const wide = 0.25 + 1.1 * rand() * rand(),
          a = rand() * PI * 2,
          tilt = rand() * 2 - 1,
          flat = Math.sqrt(1 - tilt * tilt);
        at[i * 3] = probe.x + Math.cos(a) * flat * wide;
        at[i * 3 + 1] = probe.y + tilt * wide;
        at[i * 3 + 2] = probe.z + Math.sin(a) * flat * wide;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(at, 3));
      geo.setAttribute("born", new T.BufferAttribute(born, 1));
      geo.setAttribute("seed", seeds(count));
      const paint = trailPaint(pixels);
      dust(geo, paint, space);
      return paint.uniforms;
    });
    const mist = new T.BufferGeometry();
    mist.setAttribute("position", blank(1700));
    // The long breath needs more sparks than the small one: echoes of the first.
    const few = seeds(620).array,
      many = new Float32Array(1700 * 4);
    for (let i = 0; i < many.length; i++) many[i] = (few[i % few.length] + 0.382 * Math.floor(i / few.length)) % 1;
    mist.setAttribute("seed", new T.BufferAttribute(many, 4));
    const breath = breathPaint(pixels, side < 0),
      cloud = dust(mist, breath, space);
    cloud.renderOrder = 3;
    return {
      side,
      mesh,
      ...coat,
      ring: strewn[0],
      braid: strewn[1],
      breath: breath.uniforms,
      cloud,
      mouth: new T.Vector3(),
      last: new T.Vector3(),
      tail: 0,
    };
  });

  const sunPaint1 = sunPaint(),
    sunBall = new T.Mesh(new T.SphereGeometry(1, 48, 32), sunPaint1),
    haloPaint1 = haloPaint(),
    halo = new T.Mesh(new T.PlaneGeometry(2, 2), haloPaint1);
  halo.renderOrder = 2;
  halo.frustumCulled = sunBall.frustumCulled = false;
  space.add(sunBall, halo);

  // A miniature of the same planet, sampled directly from its terrain.
  const shell = new T.IcosahedronGeometry(1, 30),
    spots = shell.getAttribute("position"),
    lands = new Float32Array(spots.count * 3),
    hue = new T.Color();
  for (let i = 0; i < spots.count; i += 3) {
    probe.set(0, 0, 0);
    for (let j = 0; j < 3; j++) {
      probe.x += spots.getX(i + j);
      probe.y += spots.getY(i + j);
      probe.z += spots.getZ(i + j);
    }
    const level = height(probe.normalize());
    hue.setHex(
      level < -9 ? 0x1b5fb4 : level < -0.65 ? 0x2389cf : level < 0 ? 0x3fd0dc : level < 0.7 ? 0xf6dc9a
        : level < 5 ? 0x74bf58 : level < 11 ? 0x2e8f78 : 0xeaf4ff,
    );
    for (let j = 0; j < 3; j++) hue.toArray(lands, (i + j) * 3);
  }
  shell.setAttribute("color", new T.BufferAttribute(lands, 3));
  const globePaint = planetPaint(),
    globe = new T.Mesh(shell, globePaint);
  globe.frustumCulled = false;
  space.add(globe);

  // --- Both places
  const strand = new T.BufferGeometry(),
    seats = new Float32Array(320);
  for (let i = 0; i < 160; i++) {
    seats[i * 2] = i % 2;
    seats[i * 2 + 1] = (i >> 1) / 80;
  }
  strand.setAttribute("position", blank(160));
  strand.setAttribute("seat", new T.BufferAttribute(seats, 2));
  const dropMat = dropPaint(pixels),
    drops = dropMat.uniforms,
    dropSpace = dust(strand, dropMat, space),
    dropWorld = dust(strand, dropMat, world);
  const veilShape = new T.PlaneGeometry(2, 2),
    veilMat = veilPaint(),
    veil = veilMat.uniforms;
  for (const home of [space, world]) {
    const sheet = new T.Mesh(veilShape, veilMat);
    sheet.name = "opening veil";
    sheet.frustumCulled = false;
    sheet.renderOrder = 1000;
    home.add(sheet);
  }

  // --- The headland
  const found = {
    position: camera.position.clone(),
    turn: camera.quaternion.clone(),
    up: camera.up.clone(),
    sight: sightTarget.value.clone(),
    shown: actor.visible,
  };
  const start = actor.position.clone(),
    above = start.clone().normalize(),
    ahead = new T.Vector3(0, 0, -1).applyQuaternion(actor.quaternion),
    right = new T.Vector3(1, 0, 0).applyQuaternion(actor.quaternion);
  // Caelumbra starts out turned toward the player. This is the way her head lies.
  const yaw = drip.pose.yaw,
    lying = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(actor.quaternion);
  const chest = start.clone().addScaledVector(lying, 0.95).addScaledVector(above, 0.35),
    sky = chest.clone().addScaledVector(above, 58).addScaledVector(ahead, 52).addScaledVector(right, -9),
    focus = start.clone().addScaledVector(above, 1.24);
  // Read the player's own camera as an angle and a distance from Caelumbra.
  const reach = found.position.clone().sub(focus),
    finalAngle = Math.asin(clamp(reach.dot(above) / reach.length(), -1, 1)),
    finalReach = reach.length();
  const low = start
    .clone()
    .addScaledVector(ahead, -6.4)
    .addScaledVector(right, 1.5)
    .normalize();
  low.multiplyScalar(R + Math.max(0, height(low)) + 1.35);

  const moteShape = new T.BufferGeometry(),
    lastOnes = new Float32Array(760);
  for (let i = 0; i < 760; i++) lastOnes[i] = i % 5 ? 0 : 1;
  moteShape.setAttribute("position", blank(760));
  moteShape.setAttribute("seed", seeds(760));
  moteShape.setAttribute("last", new T.BufferAttribute(lastOnes, 1));
  const moteMat = motePaint(pixels),
    motes = moteMat.uniforms,
    swarm = dust(moteShape, moteMat, world);
  motes.feet.value.copy(start);
  motes.along.value.copy(lying);
  motes.top.value.copy(above);
  const gleamShape = new T.BufferGeometry();
  gleamShape.setAttribute("position", blank(3));
  gleamShape.setAttribute("seat", new T.BufferAttribute(new Float32Array([0, 1, 2]), 1));
  const gleamMat = gleamPaint(pixels),
    gleam = gleamMat.uniforms,
    gleams = dust(gleamShape, gleamMat, world);
  gleams.renderOrder = 5;
  gleam.eyes.value = motes.eyes.value;
  gleam.land.value.copy(chest);
  dropWorld.visible = swarm.visible = gleams.visible = false;
  const guests = world.children.filter((o) => o === dropWorld || o === swarm || o === gleams || o.name === "opening veil");

  // --- Time
  // Pairs of real and story seconds, joined by a curve that never runs back.
  const real: number[] = [0],
    story: number[] = [0],
    slope: number[] = [];
  let laid = false,
    held = 0,
    total = Infinity;
  function lay() {
    let a = opening,
      b = opening;
    lines.forEach(([, long, rest], i) => {
      const clip = sound.seconds(i);
      real.push(a);
      story.push(b);
      a += clip > 0.2 ? clip : long;
      b += long;
      real.push(a);
      story.push(b);
      a += rest;
      b += rest;
    });
    real.push(a);
    story.push(b);
    const n = real.length,
      rate = (i: number) => (story[i + 1] - story[i]) / (real[i + 1] - real[i]);
    for (let i = 0; i < n; i++) {
      const before = rate(Math.max(0, i - 1)),
        after = rate(Math.min(n - 2, i));
      slope.push((2 * before * after) / (before + after));
    }
    total = a;
    laid = true;
  }

  const eyeAt = new T.Vector3(),
    aim = new T.Vector3(),
    step1 = new T.Vector3(),
    step2 = new T.Vector3(),
    way = new T.Vector3(),
    out = new T.Vector3(),
    face = new T.Vector3(),
    heading = new T.Vector3(),
    lift = new T.Vector3(),
    shot = new T.Quaternion(),
    basis = new T.Matrix4(),
    dark = new T.Color(0x03061a),
    flash = new T.Color(0xfff0cf);
  let fit = 1,
    near = 1,
    onLand = false;

  // @frame-begin
  function storyAt(t: number) {
    const n = real.length;
    if (t >= real[n - 1]) return story[n - 1];
    let i = 0;
    while (i < n - 2 && t >= real[i + 1]) i++;
    const h = real[i + 1] - real[i],
      u = clamp((t - real[i]) / h, 0, 1),
      v = 1 - u;
    return (
      story[i] * (1 + 2 * u) * v * v +
      story[i + 1] * u * u * (3 - 2 * u) +
      h * u * v * (slope[i] * v - slope[i + 1] * u)
    );
  }
  // Walk back along the flight and lay the body on it, joint by joint.
  function swim(d: (typeof dragons)[number], x: number) {
    const from = x < away ? Math.min(x, stop) : x,
      { points, backs, side } = d;
    let at = from,
      gone = 0,
      n = 1,
      want = spacing;
    flight(side, at, x, step1);
    points[0].copy(step1);
    for (let i = 0; i < 700 && n < joints; i++) {
      at -= 0.05;
      flight(side, at, x, step2);
      const long = step2.distanceTo(step1);
      while (n < joints && gone + long >= want) {
        points[n].lerpVectors(step1, step2, (want - gone) / long);
        if (n === 32) d.tail = at;
        n++;
        want += spacing;
      }
      gone += long;
      step1.copy(step2);
    }
    for (; n < joints; n++) points[n].copy(points[n - 1]).multiplyScalar(2).sub(points[n - 2]);
    // The back is up while they duel, and outward once they coil.
    if (x >= away) centre(phase(x), out);
    for (let i = 0; i < joints; i++) {
      if (x < away) backs[i].copy(points[i]).multiplyScalar(0.045).add(Y);
      else {
        const hold = smooth(x, tie, wound);
        if (hold < 1) centre(phase(mix(x - i * 0.125, x, hold)), out);
        backs[i].copy(points[i]).sub(out);
      }
      backs[i].normalize();
    }
    // A slow wave runs down the body, small at the neck and wide at the tail.
    const loose = calm * (x < away ? 1 : 1 - 0.85 * smooth(x, 44, 53.5));
    const flinch = x < away ? 1.5 * smooth(x, burst - 3.2, away - 0.4) : 0;
    d.uniforms.nose.value.subVectors(points[0], points[1]).normalize();
    for (let i = joints - 1; i > 0; i--) {
      way.subVectors(points[i - 1], points[i]).cross(backs[i]).normalize();
      const deep1 = i / joints;
      points[i]
        .addScaledVector(way, loose * (0.08 + 0.72 * deep1) * Math.min(1, i / 5) * Math.sin(i * 0.42 - x * 2.7 + side))
        .addScaledVector(backs[i], loose * 0.3 * deep1 * Math.sin(i * 0.31 - x * 1.9));
      points[i].x += side * flinch * Math.exp(-i * 0.09);
    }
    points[0].x += side * flinch;
    points[0].y += calm * 0.14 * Math.sin(x * 1.3 + side) * smooth(x, meet, stop) * (x < away ? 1 : 0);
    d.mouth.copy(points[0]).addScaledVector(d.uniforms.nose.value, 3.2).addScaledVector(backs[0], -0.2);
  }
  function burn(x: number) {
    const lit = smooth(x, 33, burst + 0.3),
      sunNow = x >= away ? 1 : lit;
    // It grows without a break from a spark to a sun, fed by both breaths.
    const gold = x >= away ? 1 : smooth(x, burst - 3, burst + 1.6);
    const size =
      x >= away
        ? sunSize
        : 0.3 * smooth(x, 32.8, 34) + 2.25 * smooth(x, 33.2, away);
    const quiver = x < away && !reduced ? 1 + (1 - gold) * (0.04 * Math.sin(x * 11) + 0.03 * Math.sin(x * 17)) : 1;
    sunBall.visible = halo.visible = size > 0.01;
    sunBall.scale.setScalar(Math.max(0.001, size * quiver));
    sunPaint1.uniforms.time.value = x * calm;
    sunPaint1.uniforms.gold.value = gold;
    sunPaint1.uniforms.spin.value = x < away ? 1.7 * calm * (x - ramp(x, 37, away) - (37 + away) / 2) : 0;
    const wide = Math.max(0.01, size * mix(4.6, 4.1, gold));
    halo.scale.setScalar(wide);
    halo.quaternion.copy(lens.quaternion);
    haloPaint1.uniforms.time.value = x * calm;
    haloPaint1.uniforms.core.value = clamp(size / wide, 0, 0.9);
    haloPaint1.uniforms.power.value = 0.45 + 0.55 * gold;
    deep.material.uniforms.warm.value = sunNow;
    for (let i = 0; i < 2; i++) {
      const d = dragons[i],
        white = d.side > 0;
      // One small breath each as they are named, then the long one.
      const a = white ? 9.7 : 12.9,
        b = white ? 10.9 : 14,
        first = x < 20;
      const open = first
        ? 0.42 * smooth(x, a - 0.5, a) * (1 - smooth(x, b, b + 0.6))
        : x < away
          ? 0.62 * smooth(x, stop - 0.7, stop - 0.1) * (1 - smooth(x, burst - 0.2, burst + 0.8))
          : 0;
      d.uniforms.jaw.value = 0.09 + open;
      d.uniforms.time.value = x * calm;
      d.uniforms.sunlit.value = sunNow;
      d.uniforms.melt.value = smooth(x, 55.8, 59.2);
      d.mesh.visible = x < 59.2;
      d.ring.tail.value = x < away ? d.tail : 99;
      d.braid.tail.value = x < away ? -99 : d.tail;
      d.ring.time.value = d.braid.time.value = x * calm;
      d.ring.power.value = d.braid.power.value = 1;
      const air = d.breath;
      air.time.value = x;
      air.span.value.set(first ? a : stop - 0.3, first ? b : burst - 0.5);
      air.mouth.value.copy(d.mouth);
      air.whirl.value = first ? 0 : 1 + 1.7 * calm;
      air.ball.value = size;
      air.gold.value = first ? 0 : gold;
      d.cloud.geometry.setDrawRange(0, first ? 620 : 1700);
      air.wide.value = first ? 0.8 : 1;
      if (first) {
        air.aim.value.copy(d.mouth).addScaledVector(d.uniforms.nose.value, 5.5);
        flight(d.side, x - 0.05, x, step1);
        air.drift.value.copy(d.points[0]).sub(step1).multiplyScalar(20 * 0.55);
      } else {
        air.aim.value.set(0, 0, 0);
        air.drift.value.set(0, 0, 0);
      }
      d.cloud.visible = first ? x > a - 0.1 && x < b + 1.8 : x > stop - 0.5 && x < away;
    }
  }
  function view(px: number, py: number, pz: number, tx: number, ty: number, tz: number) {
    lens.position.set(px, py, pz);
    lens.up.copy(Y);
    lens.lookAt(tx, ty, tz);
  }
  function filmSpace(x: number) {
    if (x < away) {
      const close = !reduced && x > 8.3 && x < 14.7;
      if (close) {
        // Beside one head and then the other, from outside the ring.
        const d = dragons[x < 11.4 ? 0 : 1],
          head = d.points[0],
          nose = d.uniforms.nose.value;
        out.copy(head).normalize();
        const ease = x < 11.4 ? (x - 8.3) / 3.1 : (x - 11.4) / 3.3;
        eyeAt
          .copy(head)
          .addScaledVector(nose, 6.6 - 2.2 * ease)
          .addScaledVector(out, 5.6 * near)
          .addScaledVector(Y, 1.7);
        aim.copy(head).addScaledVector(nose, 0.9).lerp(d.points[4], 0.3);
        view(eyeAt.x, eyeAt.y, eyeAt.z, aim.x, aim.y, aim.z);
      } else {
        const turn = reduced ? 0 : -0.8 * (1 - smooth(x, 0, 27.5)) + 0.1 * smooth(x, 32, 41),
          rise = reduced ? 0.12 : mix(0.4, 0.06, smooth(x, 3, 28));
        const far = fit * (reduced ? 25 : mix(31, 25, smooth(x, 0, 27)) - 1.6 * smooth(x, 31.4, 38) + 1.8 * smooth(x, burst - 2.6, away));
        view(Math.sin(turn) * Math.cos(rise) * far, Math.sin(rise) * far, Math.cos(turn) * Math.cos(rise) * far, 0, 0, 0);
      }
    } else {
      const p = phase(x);
      centre(p, out);
      heading.set(-Math.sin(p), 0, Math.cos(p));
      face.set(Math.cos(p), 0, Math.sin(p));
      way.copy(face).multiplyScalar(0.66).addScaledVector(heading, -0.75).addScaledVector(Y, 0.3).normalize();
      const far =
        fit * (mix(27, 12.5, smooth(x, 42, 55.3)) - 2 * smooth(x, 55.5, 59) + 7 * smooth(x, 59.6, 62.4)) -
        fit * (reduced ? 3 : 10.6) * smooth(x, 62.8, headland);
      eyeAt.copy(out).addScaledVector(way, far);
      aim.copy(out).addScaledVector(face, -0.14 * far * (1 - smooth(x, 62.8, 65.4)));
      view(eyeAt.x, eyeAt.y, eyeAt.z, aim.x, aim.y, aim.z);
      globe.position.copy(out);
      globe.scale.setScalar(planetSize * mix(0.45, 1, smooth(x, 53.6, 58)));
      globe.rotation.set(0.35 * smooth(x, 56, 61), whirl(x) - phase(x) + 2.13, 0.2);
      globePaint.uniforms.form.value = smooth(x, 56.8, 60.8);
      globePaint.uniforms.time.value = x * calm;
      drops.from.value.copy(out).addScaledVector(way, 12 * Math.min(1.4, fit)).addScaledVector(Y, 6.5 * fit).addScaledVector(heading, 2.5);
      drops.to.value.copy(out).addScaledVector(way, planetSize * 1.02);
      drops.fall.value = 1.16 * clamp((x - 62.2) / 4, 0, 1) ** 1.35;
      drops.size.value = 0.55;
    }
    globe.visible = x > 53.6;
    dropSpace.visible = x > 62.2;
    deep.position.copy(lens.position);
  }
  function filmLand(x: number, t: number) {
    const day = smooth(x, 77.2, 84.8);
    // The drops come down from the stars and break in the grass.
    const u = clamp((x - headland - 0.2) / (landed - headland - 0.2), 0, 1);
    drops.from.value.copy(sky);
    drops.to.value.copy(chest);
    drops.fall.value = u * u * 0.4 + u * 0.6 + 0.35 * Math.max(0, x - landed);
    drops.size.value = 0.95;
    dropWorld.visible = x < landed + 0.6;
    gleams.visible = x > landed - 0.1 && x < 80;
    gleam.bloom.value = (reduced ? 0.45 : 1) * smooth(x, landed - 0.1, landed + 0.5) * (1 - smooth(x, 70.6, 72.6));
    swarm.visible = x > landed - 0.1 && x < 78.6;
    motes.time.value = x * calm;
    motes.power.value = smooth(x, landed - 0.1, landed + 0.4);
    motes.gather.value = clamp((x - landed) / 2.1, 0, 1);
    motes.drain.value = smooth(x, 75.7, 78.3);
    gleam.gaze.value = 0.95 * smooth(x, 76.3, 77.4) * (1 - smooth(x, 77.6, 79));

    actor.visible = x > 70.4;
    const blink = (x > 77.55 && x < 77.7) || (x > 78.45 && x < 78.58) || (x > 82.1 && x < 82.22);
    drip.recline(1 - clamp((x - 79.9) / 5, 0, 1), x > 75.95 && !blink, x);
    drip.kindle(smooth(x, 76.6, 78.2));
    drip.eye(-1, motes.eyes.value[0]).addScaledVector(above, 0.02);
    drip.eye(1, motes.eyes.value[1]).addScaledVector(above, 0.02);

    // One long move: low in the grass, up over the face, then down and back
    // to the place where the player's own camera waits.
    let over = smooth(x, 70.5, 73.6),
      home = smooth(x, 78.6, 85.2);
    if (reduced) {
      over = x < 71.6 ? 0 : 1;
      home = x < 79.4 ? 0 : 1;
    }
    const angle = mix(mix(0.2, 1.5, over), finalAngle, home),
      far = mix(mix(7, 1.62 * near - 0.2 * smooth(x, 73.4, 77.6), over), finalReach, home);
    face.addVectors(motes.eyes.value[0], motes.eyes.value[1]).multiplyScalar(0.5);
    aim.copy(chest).lerp(face, smooth(over, 0.2, 1)).lerp(focus, smooth(home, 0, 0.8));
    heading.copy(ahead).lerp(lying, over * (1 - home)).normalize();
    lift.copy(above).multiplyScalar(Math.cos(angle)).addScaledVector(heading, Math.sin(angle));
    eyeAt.copy(aim).addScaledVector(heading, -far * Math.cos(angle)).addScaledVector(above, far * Math.sin(angle));
    camera.position.copy(eyeAt);
    camera.quaternion.setFromRotationMatrix(basis.lookAt(eyeAt, aim, lift));
    if (over < 1) {
      // At first the lens is down in the grass and watches the drops fall.
      way.lerpVectors(sky, chest, Math.min(1, drops.fall.value));
      way.lerp(chest, 0.25 + 0.75 * smooth(x, 68.4, landed)).addScaledVector(above, 0.35);
      shot.setFromRotationMatrix(basis.lookAt(low, way, above));
      const go = smooth(over, 0, 0.75);
      camera.position.lerpVectors(low, eyeAt, go);
      camera.quaternion.slerp(shot, 1 - go);
    }
    const settle = smooth(home, 0.72, 1);
    camera.position.lerp(found.position, settle);
    camera.quaternion.slerp(found.turn, settle);
    light(day, t);
  }
  function cover(x: number) {
    let dim = 1 - smooth(x, 0.3, 2.6),
      glare = 0;
    if (x > 20 && x < 50) {
      // The new sun's light carries over the cut.
      glare = 0.9 * smooth(x, away - 0.55, away) * (1 - smooth(x, away, away + 0.8));
    }
    dim = Math.max(dim, smooth(x, headland - 0.7, headland) * (1 - smooth(x, headland + 0.05, headland + 0.9)));
    if (reduced)
      for (let i = 0; i < 2; i++) dim = Math.max(dim, 1 - smooth(Math.abs(x - (i ? 79.4 : 71.6)), 0.15, 0.9));
    veil.tone.value.copy(glare > dim ? flash : dark);
    veil.cover.value = Math.max(dim, glare);
  }
  function film(x: number, t: number) {
    cover(x);
    if (x < headland) {
      if (x < 59.3) for (let i = 0; i < 2; i++) swim(dragons[i], x);
      filmSpace(x);
      burn(x);
      render(space, lens);
    } else {
      onLand = true;
      filmLand(x, t);
      render(world, camera);
    }
  }
  // @frame-end

  function frame() {
    pixels.value = innerHeight * Math.min(devicePixelRatio, CONFIG.maxPixelRatio);
    lens.aspect = camera.aspect;
    lens.fov = lens.aspect < 0.9 ? 52 : 40;
    lens.updateProjectionMatrix();
    fit = clamp(1.5 / lens.aspect, 1, lens.aspect < 0.9 ? 2 : 1.6);
    near = lens.aspect < 0.9 ? 1.3 : 1;
  }
  const events = new AbortController();
  document.addEventListener("visibilitychange", () => sound.pause(document.hidden), { signal: events.signal });
  sightTarget.value.set(0, 0, 0);
  let line = -1,
    cue = 0,
    quiet = true,
    primed = false,
    closed = false;

  return {
    get length() {
      return held + total;
    },
    draw(t: number) {
      if (closed) return;
      frame();
      if (!primed) {
        // Draw everything once behind a full veil, so that no shader is built
        // in the middle of a shot.
        primed = true;
        dropWorld.visible = swarm.visible = gleams.visible = true;
        render(world, camera);
        dropWorld.visible = swarm.visible = gleams.visible = false;
        for (const d of dragons) swim(d, 0);
        filmSpace(0);
        globe.visible = dropSpace.visible = true;
        render(space, lens);
        held = t;
        return;
      }
      if (!laid) {
        // Wait in the dark for the voice, but not for long.
        held = t;
        if (t < 3 && !sound.ready()) return;
        lay();
      }
      const x = storyAt(t - held);
      while (cue < cues.length && x >= cues[cue][0]) sound.cue(cues[cue++][1]);
      if (line + 1 < lines.length && t - held >= real[2 * line + 3]) {
        line++;
        sound.speak(line);
        caption.textContent = lines[line][0];
        quiet = false;
      } else if (!quiet && t - held > real[2 * line + 2] + 0.7) {
        caption.textContent = "";
        quiet = true;
      }
      film(x, t - held - total);
    },
    close() {
      if (closed) return;
      closed = true;
      events.abort();
      const ended = onLand && laid && line === lines.length - 1;
      drip.recline(0, true);
      drip.kindle(1);
      actor.visible = found.shown;
      camera.position.copy(found.position);
      camera.quaternion.copy(found.turn);
      camera.up.copy(found.up);
      sightTarget.value.copy(found.sight);
      light(1, 0);
      world.remove(...guests);
      for (const home of [space, ...guests])
        home.traverse((o) => {
          if (!(o instanceof T.Mesh || o instanceof T.Points)) return;
          o.geometry.dispose();
          (o.material as T.Material).dispose();
        });
      sound.end(ended);
    },
  };
}

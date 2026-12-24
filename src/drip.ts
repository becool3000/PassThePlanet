import * as T from "three";
import { windRibbons } from "./elements";
import { cel, inked } from "./cel";
import { readParts } from "./glb";
import { keepSolid, Paint } from "./models";
import { crests } from "./crests";
import { expression } from "./expression";
import { hang, type Air } from "./flow";
import { createGait } from "./gait";
import { gear, type BeatPose } from "./gear";
import type { FlightPose } from "./glider";
import { bladeAngle, type Motion } from "./motion";
import { heldSword } from "./sword";
import source from "./solen.glb?url&inline";
import { height, R, surfaceNormal } from "./world";

const PI = Math.PI,
  clamp = T.MathUtils.clamp,
  mix = T.MathUtils.lerp;

// Roll and flip angles reset to zero at the end of each revolution.
function angleBetween(a: number, b: number, fraction: number) {
  const difference = b - a;
  if (Math.abs(difference) < PI) return mix(a, b, fraction);
  return a + Math.atan2(Math.sin(difference), Math.cos(difference)) * fraction;
}
function approach(value: number, target: number, rate: number, dt: number) {
  return target + (value - target) * Math.exp(-rate * dt);
}

const gold = 0xf2ba49;

export type Form = "base" | "water" | "air" | "rock" | "forest" | "fire" | "ice" | "star";

// Each form dyes the dress, hat band and hem, and lights the relic gem.
// The straw stays straw.
const wardrobe: Record<Form, { dress: number; band: number; hem: number; gem: number }> = {
  base: { dress: 0x5c8ec2, band: 0xa8402f, hem: 0x5483b6, gem: 0xffd66b },
  water: { dress: 0x1f7f9c, band: 0x35c3cf, hem: 0xbfe9ee, gem: 0x7ef8ff },
  air: { dress: 0x9cc6e2, band: 0xf3f7fb, hem: 0xfff1d2, gem: 0x99dcff },
  rock: { dress: 0x8c6b50, band: 0xd96f32, hem: 0xdc9440, gem: 0xffad42 },
  forest: { dress: 0x4c8a3e, band: 0x9dcf4e, hem: 0xe0cf6a, gem: 0xc2ff61 },
  fire: { dress: 0xa83a2e, band: 0xf2652e, hem: 0xf7b740, gem: 0xffc642 },
  ice: { dress: 0x83b6da, band: 0xaee6f4, hem: 0xf3fbff, gem: 0xe8ffff },
  star: { dress: 0x403f82, band: 0x8468e2, hem: 0xf0cf6a, gem: 0xffe48c },
};
const dyeOrder = ["dress", "band", "hem"] as const;

// Joints of the figure in metres, for the side with positive x.
const shoulder = { x: 0.145, y: 1.3, upper: 0.25, lower: 0.24 },
  hip = { x: 0.08, y: 0.9, upper: 0.4, lower: 0.42 },
  ankle = 0.09,
  waist = 1.06,
  crownOfHead = 1.61,
  // The spine bends between the hips and the ribs, and the head sits on it.
  spine = 1.08,
  nape = 1.42,
  palmLong = 0.112;

// Breaststroke, as eight even beats round a loop: out from the middle, up the
// body and back, for one hand from the shoulder and one foot from the sole.
const pull = [
    0.06, 0.44, -0.19, 0.06, 0.44, -0.19, 0.1, 0.43, -0.19, 0.33, 0.28, -0.2, 0.38, 0.0, -0.22, 0.16, -0.05, -0.3, 0.05,
    0.1, -0.3, 0.04, 0.3, -0.28,
  ],
  frog = [
    0.07, 0.09, 0.03, 0.07, 0.09, 0.03, 0.07, 0.09, 0.03, 0.07, 0.1, 0.04, 0.1, 0.22, 0.12, 0.15, 0.42, 0.2, 0.33, 0.32,
    0.12, 0.24, 0.13, 0.05,
  ];

// The summit reward sits on the hair, in place of the hat.
export function sunCrown() {
  const p = new Paint();
  p.add("column", 0xf2812d, 0, 0, 0, 0.317, 0.146, 0.317)
    .add("ring", 0xffd052, 0, -0.056, 0, 0.317, 0.317, 0.71, PI / 2)
    .add("ring", 0xffed93, 0, 0.068, 0, 0.314, 0.314, 0.64, PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    const x = Math.sin(a),
      z = Math.cos(a),
      h = i % 3 ? 0.29 : 0.364;
    p.add("leaf", 0xffc438, 0.316 * x, 0.126, 0.316 * z, 0.19, h * 0.63, 0.061, 0.225, a)
      .add("bead", 0xffea90, 0.361 * x, h - 0.013, 0.361 * z, 0.052)
      .add("leaf", i % 3 ? 0xff535d : 0x4de0ff, 0.346 * x, 0.064, 0.346 * z, 0.068, 0.094, 0.074, 0, a);
  }
  const crown = p.bake("enamel");
  crown.material = crown.material.clone();
  crown.visible = false;
  return crown;
}

// Back-slung Wayfinder Relic Blade & scabbard (clearly visible from behind).
function buildRelicBlade() {
  const blade = new T.Group();
  blade.position.set(0, 1.13, 0.16);
  blade.scale.setScalar(0.54);
  blade.rotation.set(0.02, 0, -0.86);
  const p = new Paint();
  // Deep indigo scabbard with brass tip & locket.
  p.add("box", 0x1a2c4f, 0, -0.10, 0, 0.115, 0.88, 0.055)
    .add("box", gold, 0, -0.54, 0, 0.125, 0.10, 0.068)
    .add("box", gold, 0, 0.30, 0, 0.145, 0.08, 0.075);
  const scabbard = p.bake("enamel");
  scabbard.castShadow = true;
  // The hilt leaves the scabbard with the blade.
  const hilt = new T.Group();
  // Winged crossguard.
  p.add("box", gold, 0, 0.38, 0, 0.46, 0.068, 0.078)
    .add("leaf", gold, -0.26, 0.42, 0, 0.11, 0.14, 0.055, 0, 0, 0.55)
    .add("leaf", gold, 0.26, 0.42, 0, 0.11, 0.14, 0.055, 0, 0, -0.55)
    // Wrapped grip.
    .add("column", 0x245d55, 0, 0.55, 0, 0.048, 0.28, 0.048)
    .add("ring", gold, 0, 0.69, 0, 0.072, 0.072, 0.072);
  const grip = p.bake("enamel");
  grip.castShadow = true;
  hilt.add(grip);
  blade.add(scabbard, hilt);

  const gemMat = new T.MeshBasicMaterial({ color: wardrobe.base.gem });
  const gem = new T.Mesh(new T.OctahedronGeometry(0.085, 0), gemMat);
  gem.position.set(0, 0.38, 0.055);
  hilt.add(gem);
  return { blade, hilt, gemMat };
}

const axis = new T.Vector3(),
  side = new T.Vector3(),
  joint = new T.Vector3(),
  root = new T.Vector3(),
  pole = new T.Vector3(),
  boneX = new T.Vector3(),
  boneY = new T.Vector3(),
  boneZ = new T.Vector3(),
  basis = new T.Matrix4();

// @frame-begin
// A bone hangs along its own -Y with its back toward `behind`.
function orient(bone: T.Object3D, from: T.Vector3, to: T.Vector3, behind: T.Vector3, sign: number) {
  boneY.subVectors(from, to).normalize();
  boneZ.copy(behind).multiplyScalar(sign);
  boneZ.addScaledVector(boneY, -boneZ.dot(boneY)).normalize();
  boneX.crossVectors(boneY, boneZ);
  bone.quaternion.setFromRotationMatrix(basis.makeBasis(boneX, boneY, boneZ));
  bone.position.copy(from);
}
// A point on a closed loop of eight, eased through every one of them.
function beat(loop: number[], k: number, out: T.Vector3) {
  const at = (k - Math.floor(k)) * 8,
    i = Math.floor(at),
    u = at - i,
    a = ((i + 7) % 8) * 3,
    b = (i % 8) * 3,
    c = ((i + 1) % 8) * 3,
    d = ((i + 2) % 8) * 3,
    wa = u * (u * (1 - 0.5 * u) - 0.5),
    wb = 1 + u * u * (1.5 * u - 2.5),
    wc = u * (0.5 + u * (2 - 1.5 * u)),
    wd = u * u * 0.5 * (u - 1);
  return out.set(
    wa * loop[a] + wb * loop[b] + wc * loop[c] + wd * loop[d],
    wa * loop[a + 1] + wb * loop[b + 1] + wc * loop[c + 1] + wd * loop[d + 1],
    wa * loop[a + 2] + wb * loop[b + 2] + wc * loop[c + 2] + wd * loop[d + 2],
  );
}
// Place a two-bone limb from its root to `end`, bending toward the pole. An
// end that is out of reach is drawn in, so nothing ever leaves the wrist.
function limb(upper: T.Object3D, lower: T.Object3D, end: T.Vector3, a: number, b: number, sign: number) {
  axis.subVectors(end, root);
  let d = axis.length();
  if (d < 1e-4) axis.set(0, -(d = 1), 0);
  axis.divideScalar(d);
  d = clamp(d, 0.14, a + b - 0.003);
  end.copy(root).addScaledVector(axis, d);
  const along = (d * d + a * a - b * b) / (2 * d);
  side.copy(pole).addScaledVector(axis, -pole.dot(axis));
  if (side.lengthSq() < 1e-5) side.set(0, 0, sign);
  side.normalize();
  joint
    .copy(root)
    .addScaledVector(axis, along)
    .addScaledVector(side, Math.sqrt(Math.max(0, a * a - along * along)));
  orient(upper, root, joint, side, sign);
  orient(lower, joint, end, side, sign);
}
// @frame-end

export function createDrip(actor: T.Group) {
  // The actor is also the glider mount. Only turn and deform its hero child.
  const turn = new T.Group(),
    pivot = new T.Group(),
    model = new T.Group();
  turn.rotation.order = "YXZ";
  actor.add(turn);
  turn.add(pivot);
  pivot.add(model);
  model.position.y = -0.82;

  const shapes = readParts(source, PI, [...dyeOrder]),
    dyes = { value: dyeOrder.map((cloth) => new T.Color(wardrobe.base[cloth])) },
    face = expression(),
    cloth = cel(dyes),
    skin = cel(undefined, face);
  // What she wears beneath is cut from the dress, a shade deeper, like a lining.
  const lining = new T.Color(0x2f4a72);
  for (const { attributes } of [shapes.torso, shapes.thigh])
    for (let i = 0; i < attributes.dye.count; i++)
      if (Math.abs(attributes.color.getX(i) - lining.r) + Math.abs(attributes.color.getZ(i) - lining.b) < 0.004)
        attributes.dye.setX(i, 1.45);
  function part(name: string, parent: T.Object3D = model, mat: T.Material = cloth) {
    const mesh = inked(new T.Mesh(shapes[name], mat));
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const wisps = windRibbons(model);
  wisps.scale.set(0.74, 1, 0.74);
  const torso = part("torso");
  torso.position.y = waist;
  // Whatever she wears on her back goes with the ribs.
  const ribs = new T.Group();
  ribs.matrixAutoUpdate = false;
  model.add(ribs);

  const headGroup = new T.Group();
  headGroup.position.set(0, crownOfHead, 0);
  model.add(headGroup);
  part("head", headGroup, skin);
  // The hat sits back on the head, so the face shows.
  const hat = part("hat", headGroup);
  hat.position.set(0, 0.085, 0.018);

  // Finds, crowns and form crests share one mount measured in the wider
  // proportions they were made for. It rides on the head.
  const headwear = new T.Group();
  headwear.scale.setScalar(0.42);
  headwear.position.set(0, -0.515, 0.02);
  headGroup.add(headwear);
  const backwear = new T.Group();
  backwear.scale.setScalar(0.48);
  backwear.position.set(0, 0.7, 0.03);
  ribs.add(backwear);
  // A crest is tucked into the hat band like a flower.
  const sprig = new T.Group();
  sprig.scale.setScalar(0.5);
  headGroup.add(sprig);
  const crown = sunCrown(),
    tuft = crests(sprig);
  headwear.add(crown);

  const { blade, hilt, gemMat } = buildRelicBlade();
  const held = heldSword();
  held.visible = false;
  ribs.add(blade);
  model.add(held);

  let last: Form = "base",
    change = 10;

  const runner = new Paint()
    .add("tile", 0x95edff, 0, -0.89, -0.022, 0.592, 0.46, 2.014)
    .add("plume", 0xe1ffff, 0, -0.651, -1.001, 0.24, 0.541, 0.258, -0.525)
    .add("tile", 0x5287d6, 0, -1.165, 0, 0.346, 0.157, 1.988)
    .bake("satin");
  runner.scale.set(0.135, 0.145, 0.215);
  runner.position.set(0, 0.045, -0.045);
  runner.visible = false;

  const limbs = [-1, 1].map((s) => {
    const shoe = new T.Group(),
      hand = new T.Group();
    model.add(shoe, hand);
    part("shoe", shoe).scale.x = s;
    const palm = part("hand", hand);
    palm.scale.x = s;
    const upperArm = part("armUpper"),
      foreArm = part("armLower"),
      thigh = part("thigh"),
      shin = part("shin");
    const bladeSkate = runner.clone();
    shoe.add(bladeSkate);
    return { s, shoe, hand, palm, upperArm, foreArm, thigh, shin, wave: 0, trail: 0, blade: bladeSkate };
  });

  // The skirt hangs from the waist in a ring of sixteen strings.
  const strings = 16,
    bones = new Float32Array(18),
    // How far each thigh is raised from hanging, and how far its knee is out.
    lap = { on: 0, turn: new Float32Array(2), out: new Float32Array(2), shin: new Float32Array(2), free: 1 },
    // Elbow, wrist and fingertips of both arms, for the cloth to stay behind.
    sleeves = new Float32Array(18),
    around = new Float32Array(strings * 2);
  for (let i = 0; i < strings; i++) {
    around[i * 2] = Math.cos((i * 2 * PI) / strings);
    around[i * 2 + 1] = Math.sin((i * 2 * PI) / strings);
  }
  function strand(
    geo: T.BufferGeometry,
    links: number,
    top: number,
    long: number,
    at: (x: number, z: number) => number,
  ) {
    const p = geo.getAttribute("position"),
      place = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      place[i * 2] = at(p.getX(i), p.getZ(i));
      place[i * 2 + 1] = clamp((top - p.getY(i)) / long, 0, 1) * links;
    }
    return place;
  }
  const drapery = cel(dyes);
  drapery.side = T.DoubleSide;
  const skirt = part("skirt", model, drapery);
  skirt.position.y = waist;
  const dyed = shapes.skirt.getAttribute("dye"),
    sewn = shapes.skirt.getAttribute("position"),
    facing = shapes.skirt.getAttribute("normal"),
    corner = shapes.skirt.getIndex()!.array;
  // Folds are laid in a shade deeper. The fraction past the dye's number says
  // how deep a corner sits behind the ones level with it.
  for (let i = 0; i < dyed.count; i++) {
    const y = sewn.getY(i);
    let ring = 0,
      level = 0;
    for (let j = 0; j < dyed.count; j++)
      if (Math.abs(sewn.getY(j) - y) < 0.001) {
        ring += Math.hypot(sewn.getX(j), sewn.getZ(j));
        level++;
      }
    const fold = clamp((ring / level - Math.hypot(sewn.getX(i), sewn.getZ(i))) / 0.045, 0, 1);
    dyed.setX(i, (y < -0.578 ? 3 : 1) + 0.4 * fold * clamp(-8 * y - 0.4, 0, 1));
  }
  // The model is a closed shell. Play keeps its outer face and draws both sides
  // of it, since two layers this thin would show through each other.
  const outer: number[] = [];
  for (let i = 0; i < corner.length; i += 3) {
    let out = 0;
    for (let k = i; k < i + 3; k++)
      out += facing.getX(corner[k]) * sewn.getX(corner[k]) + facing.getZ(corner[k]) * sewn.getZ(corner[k]);
    if (out > 0) outer.push(corner[i], corner[i + 1], corner[i + 2]);
  }
  shapes.skirt.setIndex(outer);
  const outward = new Float32Array(sewn.count * 2),
    free = new Float32Array(sewn.count);
  for (let i = 0; i < sewn.count; i++) {
    const far = Math.hypot(sewn.getX(i), sewn.getZ(i));
    outward[i * 2] = sewn.getX(i) / far;
    outward[i * 2 + 1] = sewn.getZ(i) / far;
    free[i] = clamp(-9 * sewn.getY(i), 0, 1);
  }
  // The guards below ask how fast she runs, from the first drawing on.
  const gait = createGait();
  const cape = hang(
    shapes.skirt,
    strings,
    5,
    strand(shapes.skirt, 5, 0, 0.61, (x, z) => ((Math.atan2(z, x) / (2 * PI) + 1) % 1) * strings),
    true,
    clearLegs,
    smoothOver,
  );
  // The hair is one mass, on nine strings from cheek to cheek round the back.
  // It lies still at the crown and over the brow, and moves toward its ends.
  part("hair", headGroup);
  const combed = strand(shapes.hair, 3, 0.045, 0.28, (x, z) => Math.atan2(x, z) / 0.55 + 4);
  for (let i = 0; i < combed.length; i += 2)
    combed[i + 1] *= 1 - T.MathUtils.smoothstep(Math.abs(combed[i] - 4) * 0.55, 2.2, 2.65);
  const mane = hang(shapes.hair, 9, 3, combed, false, clearHead);

  // The torso follows the hips at the waist and the ribs above it.
  const trunk = shapes.torso.getAttribute("position") as T.BufferAttribute,
    grain = shapes.torso.getAttribute("normal") as T.BufferAttribute,
    edging = shapes.torso.getAttribute("inkNormal") as T.BufferAttribute,
    trunk0 = Float32Array.from(trunk.array),
    grain0 = Float32Array.from(grain.array),
    edging0 = Float32Array.from(edging.array),
    upright = new Float32Array(trunk.count);
  for (let i = 0; i < trunk.count; i++) upright[i] = T.MathUtils.smoothstep(trunk0[i * 3 + 1] + waist, 1.05, 1.3);
  for (const list of [trunk, grain, edging]) list.setUsage(T.DynamicDrawUsage);

  // Where the hips and ribs have moved to from standing straight.
  const hips = new T.Matrix4(),
    chest = new T.Matrix4(),
    hipsBack = new T.Matrix4(),
    stance = new T.Matrix4(),
    lift = new T.Vector3(),
    bend = new T.Quaternion(),
    bendTo = new T.Euler(0, 0, 0, "YXZ"),
    sockets = new Float32Array(6),
    stand = new Float32Array(8),
    elbow = new T.Vector3(),
    arc = new T.Vector3(),
    ground = new T.Vector3(),
    slant = new T.Vector3(),
    glance = { yaw: 0, pitch: 0, weight: 0 };
  // Share of the walking arms in the pose.
  let armSwing = 0,
    turning = 0,
    landed = 1,
    settled = 0;
  const kit = gear(model, headwear, backwear, pivot, limbs[0].hand, limbs[1].hand);
  keepSolid(model);
  const direction = new T.Vector3();

  // Start facing the player. Preserve world heading while the player looks around.
  let yaw = Math.PI - 0.24,
    lastLook = 0,
    tip = 0,
    tipSpeed = 0;
  let tilt = 0,
    tiltSpeed = 0,
    bank = 0;
  let rollTime = 0,
    dizzy = 0,
    doze = 0,
    mound = 0;
  let float = 0,
    skim = 0,
    reach = 0,
    flutter = 0;
  let diveWeight = 0,
    surgeWeight = 0,
    strike = 0,
    handLag = 0,
    hover = 0,
    wings = 0,
    axial = 0;
  let grip = 0,
    gripUp = 0,
    gripForward = 0,
    carve = 0,
    skatingPhase = 0,
    flare = 0;
  let drawn = 0,
    swing = 0;
  let resting = false;
  const still = new T.Vector3(),
    stillTurn = new T.Vector3(),
    stillHands = [new T.Vector3(), new T.Vector3()],
    stillFeet = [new T.Vector3(), new T.Vector3()],
    stillToes = [0, 0];
  // Out of her depth, Caelumbra treads water, and swims a front crawl to travel.
  let afloat = 0,
    crawl = 0,
    stroke = 0;
  const paddle = new T.Vector3();
  // Under water she swims along `climb`, the angle of travel above level.
  let deep = 0,
    cruise = 0,
    jet = 0,
    climb = 0,
    sweep = 0,
    whip = 0;
  // What the dress and the hair feel. `lag` is the wearer's speed a moment
  // ago, so the difference is the push of starting, stopping and landing.
  const air: Air = {
      pull: new T.Vector3(),
      wind: new T.Vector3(),
      turn: new T.Quaternion(),
      drag: 0,
      shape: 0,
      close: 0,
      flutter: 0,
      time: 0,
    },
    lag = new T.Vector3(),
    pace = new T.Vector3(),
    above = new T.Vector3(),
    weight = new T.Vector3(),
    draught = new T.Vector3(),
    body = new T.Quaternion(),
    was = [new T.Quaternion(), new T.Quaternion()],
    place = new T.Vector3(1e6, 0, 0),
    level = new T.Quaternion(),
    plain = new T.Quaternion(),
    brim = 0.2;
  let height0 = 0,
    gliding = false,
    clock = 0,
    moment = 0,
    owed = 0;
  const edge3 = new T.Vector3(),
    flat = new T.Vector3(),
    cross = new T.Vector3(),
    grasp = new T.Vector3(),
    holdBasis = new T.Matrix4(),
    hold = new T.Quaternion(),
    dye = new T.Color();
  const pose = {
    grip,
    carve,
    flare,
    yaw,
    height: 1,
    squash: 0,
    tilt: 0,
    curl: 0,
    buried: 0,
    depth: 1,
    rollAngle: 0,
    reach: 0,
  };

  // @frame-begin
  // Join the shoulders and hips to wherever the hands and feet have gone.
  function settle() {
    for (let i = 0; i < limbs.length; i++) {
      const { s, hand, shoe, palm, upperArm, foreArm, thigh, shin, wave, trail } = limbs[i];
      root.set(s * shoulder.x, shoulder.y, 0).applyMatrix4(chest);
      pole.set(s * 0.45, -0.5, 0.8);
      if (armSwing > 0.001) {
        elbowOf(i);
        pole.normalize().lerp(elbow.sub(root).addScaledVector(arc.subVectors(hand.position, root), -0.5).normalize(), armSwing);
      }
      limb(upperArm, foreArm, hand.position, shoulder.upper, shoulder.lower, 1);
      hand.quaternion.copy(foreArm.quaternion);
      hand.rotateZ(wave);
      hand.rotateX(trail);
      joint.applyMatrix4(hipsBack).toArray(sleeves, i * 9);
      arc.copy(hand.position).applyMatrix4(hipsBack).toArray(sleeves, i * 9 + 3);
      arc.set(0, -palmLong, 0).applyQuaternion(hand.quaternion).add(hand.position).applyMatrix4(hipsBack);
      arc.toArray(sleeves, i * 9 + 6);
      palm.scale.y = s > 0 ? 1 - 0.36 * drawn : 1;
      root.set(s * hip.x, hip.y, 0).applyMatrix4(hips);
      // The knees turn out in a frog kick.
      pole.set(s * (0.12 + 1.5 * deep * cruise * (1 - jet)), 0.25, -1);
      limb(thigh, shin, shoe.position, hip.upper, hip.lower, -1);
      // The joint is the knee here. The skirt keeps clear of both bones.
      root.applyMatrix4(hipsBack).toArray(bones, i * 9);
      joint.applyMatrix4(hipsBack).toArray(bones, i * 9 + 3);
      joint.copy(shoe.position).applyMatrix4(hipsBack).toArray(bones, i * 9 + 6);
    }
    held.position.copy(limbs[1].hand.position);
    let high = 0,
      low = PI;
    for (let i = 0; i < 2; i++) {
      const dx = bones[i * 9 + 3] - bones[i * 9],
        dy = bones[i * 9 + 4] - bones[i * 9 + 1],
        dz = bones[i * 9 + 5] - bones[i * 9 + 2];
      lap.turn[i] = clamp(Math.atan2(-dz, -dy), 0, 2.6);
      lap.out[i] = dx;
      low = Math.min(low, lap.turn[i]);
      high = Math.max(high, lap.turn[i]);
      lap.shin[i] = Math.atan2(bones[i * 9 + 5] - bones[i * 9 + 8], bones[i * 9 + 4] - bones[i * 9 + 7]);
    }
    // Only when both knees come up, as she sits, squats or tucks.
    lap.free = T.MathUtils.smoothstep(high, 0.2, 0.6);
    lap.on = T.MathUtils.smoothstep(low, 0.35, 0.95) * (1 - gait.body.go) * (1 - deep) * (1 - afloat);
  }

  // The walking arm hangs from its shoulder by two angles.
  function elbowOf(i: number) {
    const { swing: a, spread } = gait.arms[i],
      c = Math.cos(spread);
    elbow.set(limbs[i].s * (shoulder.x + shoulder.upper * Math.sin(spread)), 0, 0);
    elbow.y = shoulder.y - shoulder.upper * c * Math.cos(a);
    elbow.z = -shoulder.upper * c * Math.sin(a);
    elbow.applyMatrix4(chest);
  }
  function wristOf(i: number, to: T.Vector3) {
    const { swing: a, elbow: b, spread, tuck: inward } = gait.arms[i],
      c = Math.cos(spread),
      d = Math.cos(inward);
    return to
      .set(
        limbs[i].s * (shoulder.x + shoulder.upper * Math.sin(spread) + shoulder.lower * Math.sin(inward)),
        shoulder.y - shoulder.upper * c * Math.cos(a) - shoulder.lower * d * Math.cos(a + b),
        -shoulder.upper * c * Math.sin(a) - shoulder.lower * d * Math.sin(a + b),
      )
      .applyMatrix4(chest);
  }
  // Hang the hips, ribs and head on the spine. `firm` is how much of the
  // stance is hers to keep, less in the air and none afloat.
  function carry(firm: number) {
    const g = gait.body,
      look = glance.weight;
    lift.set(g.shift * firm, 0, 0);
    skirt.quaternion.setFromEuler(bendTo.set(0, g.hipTurn * firm, g.hipRoll * firm));
    about(hips, skirt.quaternion, hip.y).setPosition(
      arc.setFromMatrixPosition(hips).add(lift),
    );
    hipsBack.copy(hips).invert();
    skirt.position.set(0, waist, 0).applyMatrix4(hips);
    bend.setFromEuler(
      bendTo.set(
        g.chestPitch * firm + 0.1 * glance.pitch * look,
        g.chestTurn * firm + turning + 0.1 * glance.yaw * look,
        (g.chestRoll + 0.35 * bank * g.go) * firm,
      ),
    );
    about(chest, bend, spine);
    lift.set(0, spine, 0).applyMatrix4(hips);
    lift.y -= spine;
    chest.setPosition(arc.setFromMatrixPosition(chest).add(lift));
    ribs.matrix.copy(chest);
    const a = hips.elements,
      b = chest.elements,
      p = trunk.array,
      n = grain.array,
      e = edging.array;
    for (let i = 0; i < upright.length; i++) {
      const k = upright[i],
        at = i * 3,
        x = trunk0[at],
        y = trunk0[at + 1] + waist,
        z = trunk0[at + 2];
      for (let c = 0; c < 3; c++) {
        const mx = a[c] + (b[c] - a[c]) * k,
          my = a[4 + c] + (b[4 + c] - a[4 + c]) * k,
          mz = a[8 + c] + (b[8 + c] - a[8 + c]) * k;
        p[at + c] = mx * x + my * y + mz * z + a[12 + c] + (b[12 + c] - a[12 + c]) * k - (c === 1 ? waist : 0);
        n[at + c] = mx * grain0[at] + my * grain0[at + 1] + mz * grain0[at + 2];
        e[at + c] = mx * edging0[at] + my * edging0[at + 1] + mz * edging0[at + 2];
      }
    }
    trunk.needsUpdate = grain.needsUpdate = edging.needsUpdate = true;
  }
  // A turn about a point on her midline.
  function about(m: T.Matrix4, q: T.Quaternion, y: number) {
    m.makeRotationFromQuaternion(q);
    return m.setPosition(-m.elements[4] * y, y - m.elements[5] * y, -m.elements[6] * y);
  }
  // The rise of the ground ahead and to the right, eased as she crosses it.
  function survey(m: Motion, dt: number) {
    const from = actor.position,
      b = gait.body;
    let ahead = 0,
      across = 0;
    if (m.grounded && m.area === "meadow" && from.lengthSq() > 1e4) {
      ground.copy(from).normalize();
      if (m.floor > 1 || Math.abs(height(ground) - (from.length() - R)) < 0.3) {
        surfaceNormal(ground, m.floor, slant).applyQuaternion(level.copy(actor.quaternion).multiply(turn.quaternion).invert());
        if (slant.y > 0.5) {
          ahead = clamp(slant.z / slant.y, -0.7, 0.7);
          across = clamp(-slant.x / slant.y, -0.7, 0.7);
        }
      }
    }
    const k = 1 - Math.exp(-14 * dt);
    b.slope += (ahead - b.slope) * k;
    b.camber += (across - b.camber) * k;
  }

  // Cloth never covers a hand. Beside a forearm or a hand it stays on the
  // side of the body, and further round it may swell past, before or behind.
  function behindArms(to: Float32Array, at: number, wide: number, deep: number) {
    for (let i = 0; i < 18; i += i % 9 ? 6 : 3) {
      const ax = sleeves[i],
        ay = sleeves[i + 1] - waist,
        az = sleeves[i + 2],
        bx = sleeves[i + 3] - ax,
        by = sleeves[i + 4] - waist - ay,
        bz = sleeves[i + 5] - az;
      if (Math.min(ay, ay + by) > 0.1) continue;
      const k = clamp(
          ((to[at] - ax) * bx + (to[at + 1] - ay) * by + (to[at + 2] - az) * bz) / (bx * bx + by * by + bz * bz + 1e-6),
          0,
          1,
        ),
        cx = ax + bx * k,
        cz = az + bz * k,
        far = Math.sqrt(cx * cx + cz * cz) + 1e-6,
        nx = cx / far,
        nz = cz / far,
        out = to[at] * nx + to[at + 2] * nz,
        aside = Math.abs(to[at + 2] * nx - to[at] * nz),
        past = Math.abs(to[at + 1] - ay - by * k),
        most =
          Math.max(0.17, far - deep) + 1.3 * Math.max(0, aside - wide) + 3 * Math.max(0, past - 0.05);
      if (out > most && out > 0) {
        to[at] += nx * (most - out);
        to[at + 2] += nz * (most - out);
      }
    }
  }
  // Seated, the skirt goes along with her thighs: over the lap, under the legs
  // and close about the knees, so that nothing beneath it shows.
  function overLap(bead: Float32Array, at: number, ox: number, oz: number) {
    const rest = cape.rest,
      side = clamp(0.5 + 1.4 * ox, 0, 1),
      back = rest[at + 2] > 0,
      // In front the cloth is drawn on over her knees, and falls down her shins.
      lead = mix(lap.turn[0], lap.turn[1], side),
      front = T.MathUtils.smoothstep(-oz, 0.05, 0.6) * T.MathUtils.smoothstep(lead, 0.45, 0.95),
      down = (hip.y - waist - rest[at + 1]) * (1 + 0.68 * front),
      along = clamp(down, 0, hip.upper + 0.03 + 0.05 * front),
      over = Math.max(0, down - along),
      far = Math.min(1, along / hip.upper),
      // Behind, the cloth goes round the seat before it follows the legs.
      turn = lead * (back ? T.MathUtils.smoothstep(down, -0.05, 0.22) : 1),
      fall = back ? turn : mix(turn, mix(lap.shin[0], lap.shin[1], side), clamp(over / 0.07, 0, 1)),
      off = clamp(rest[at + 2], mix(-0.14, -0.105 - 0.05 * front, far), mix(0.17, 0.085, far)),
      k = mix(0.7, 0.92, front) * lap.on * T.MathUtils.smoothstep(down, -0.08, 0.06);
    bead[at] += (rest[at] * mix(1, mix(0.62, 0.77, front), far) + mix(lap.out[0], lap.out[1], side) * far - bead[at]) * k;
    bead[at + 1] +=
      (hip.y - waist - along * Math.cos(turn) - over * Math.cos(fall) - off * Math.sin(fall) - bead[at + 1]) * k;
    bead[at + 2] += (off * Math.cos(fall) - along * Math.sin(turn) - over * Math.sin(fall) - bead[at + 2]) * k;
  }
  function roundSeat(to: Float32Array, at: number, clear: number) {
    const x = to[at] / (0.136 + clear),
      y = (to[at + 1] + 0.17) / (0.1 + clear),
      z = to[at + 2] / (0.115 + clear),
      q = Math.sqrt(x * x + y * y + z * z);
    if (q >= 1 || q < 0.05 || to[at + 1] > -0.03) return;
    const k = (1 / q - 1) * lap.on;
    to[at] += to[at] * k;
    to[at + 1] += (to[at + 1] + 0.17) * k;
    to[at + 2] += to[at + 2] * k;
  }
  // The drawn cloth between two strings keeps to the same rules.
  function smoothOver(to: Float32Array, at: number) {
    const i = (at / 3) * 2;
    // The seam at the waist is sewn on and stays put.
    // A bent knee is broader than the bones that meet in it.
    const knee = 0.036 * lap.on * clamp(-2 * outward[i + 1], 0, 1);
    outsideLegs(to, at, outward[i], outward[i + 1], 0.102 + knee, 0.072 + knee, 4 * free[at / 3], 0.07);
    if (lap.on > 0) roundSeat(to, at, 0.025 * free[at / 3]);
    behindArms(to, at, 0.05, 0.072);
  }

  // Beads of the skirt stay outside the thighs and shins. Each string faces one
  // way out of the skirt, and that way turns with the bone, so the front of
  // the skirt lies over a raised thigh. The hem only rides up with the knees.
  function clearLegs(bead: Float32Array, at: number, string: number, link: number) {
    const ox = around[string * 2],
      oz = around[string * 2 + 1];
    // Only the cloth over a raised thigh rides up with it. On the run the air
    // holds the front down against her.
    const loose = 0.055 - 0.037 * gait.body.go * Math.min(1, 1.6 * Math.max(0, -oz));
    let rise = 0;
    for (let i = 0; i < 18; i += 9)
      rise = Math.max(
        rise,
        (bones[i + 4] - hip.y + hip.upper - 0.05) *
          clamp(0.3 + 2.4 * ((bones[i + 3] - bones[i]) * ox + (bones[i + 5] - bones[i + 2]) * oz), 0, 1),
      );
    bead[at + 1] = Math.min(bead[at + 1], cape.rest[at + 1] + loose * link * (1 - air.close) + rise);
    // However hard the air lifts it, the hem stays below the tops of her legs.
    const up = bead[at + 1] - cape.rest[at + 1] * 0.86;
    if (up > 0) bead[at + 1] -= up * 0.8 * (1 - lap.free) * (1 - gait.body.go);
    if (lap.on > 0) {
      overLap(bead, at, ox, oz);
      roundSeat(bead, at, 0.045);
    }
    behindArms(bead, at, 0.085, 0.085);
    // The top two rows also lie outside the hips.
    const hips = Math.sqrt((bead[at] / 0.165) ** 2 + (bead[at + 2] / 0.145) ** 2);
    if (link < 3 && hips < 1 && hips > 0.05) {
      bead[at] /= hips;
      bead[at + 2] /= hips;
    }
    outsideLegs(bead, at, ox, oz, 0.122, 0.085 + 0.03 * lap.on * clamp(-2 * oz, 0, 1), 2.5, 9);
  }
  // Beside a bone, cloth on this side of the skirt is moved out past the skin.
  // Cloth further than `deep` inside belongs to the far side, and is left.
  function outsideLegs(
    to: Float32Array,
    at: number,
    ox: number,
    oz: number,
    thick: number,
    thin: number,
    firm: number,
    deep: number,
  ) {
    // On the run cloth near the waist is left to fall. Seated, it lies over the lap.
    const loose = 1 - gait.body.go * clamp(1 + 9 * to[at + 1], 0, 1);
    for (let i = 0; i < 18; i += i % 9 ? 6 : 3) {
      const ax = bones[i],
        ay = bones[i + 1] - waist,
        az = bones[i + 2],
        bx = bones[i + 3] - ax,
        by = bones[i + 4] - waist - ay,
        bz = bones[i + 5] - az,
        long = Math.sqrt(bx * bx + by * by + bz * bz) + 1e-6,
        k = clamp(((to[at] - ax) * bx + (to[at + 1] - ay) * by + (to[at + 2] - az) * bz) / (long * long), 0, 1),
        x = to[at] - ax - bx * k,
        y = to[at + 1] - ay - by * k,
        z = to[at + 2] - az - bz * k,
        r = i % 9 ? thin : thick,
        // The turn that takes a hanging bone to this one, applied to "out".
        c = -by / long,
        wx = -bz / long,
        wz = bx / long,
        w = (wx * ox + wz * oz) / Math.max(0.2, 1 + c),
        nx = ox * c + wx * w,
        ny = wz * ox - wx * oz,
        nz = oz * c + wz * w,
        out = x * nx + y * ny + z * nz,
        aside = x * x + y * y + z * z - out * out;
      if (aside >= r * r) continue;
      // Ease in from the side of the bone, so nothing snaps as a leg goes by.
      const near = clamp((out + r + deep) * 25, 0, 1) * loose,
        soft = Math.min(1, firm * (1 - aside / (r * r))),
        need = Math.min(0.3, Math.sqrt(r * r - aside) - out) * soft * near;
      if (need > 0) {
        to[at] += nx * need;
        to[at + 1] += ny * need;
        to[at + 2] += nz * need;
      }
    }
  }
  // Hair stays full round the head and neck, under the brim and off the face,
  // and only strays so far from the shape it was cut in.
  function clearHead(bead: Float32Array, at: number, _string: number, link: number) {
    const rest = mane.rest,
      loose = 0.05 * link,
      wide = Math.sqrt(rest[at] ** 2 + rest[at + 2] ** 2),
      now = Math.sqrt(bead[at] ** 2 + bead[at + 2] ** 2) + 1e-6,
      out = Math.max(1, (wide * 0.92) / now);
    bead[at] *= out;
    bead[at + 2] = Math.max(bead[at + 2] * out, rest[at + 2] - 0.015 * link);
    const x = bead[at] - rest[at],
      y = Math.min(bead[at + 1], 0.05) - rest[at + 1],
      z = bead[at + 2] - rest[at + 2],
      k = Math.min(1, loose / (Math.sqrt(x * x + y * y + z * z) + 1e-6));
    bead[at] = rest[at] + x * k;
    bead[at + 1] = rest[at + 1] + y * k;
    bead[at + 2] = rest[at + 2] + z * k;
  }
  // Move the dress and the hair on by one frame, from whatever pose the body
  // is in. The planet's down and its wind are turned into the body's frame.
  function flow(t: number, dt: number, wet: number, calm: number) {
    above.set(0, 1, 0).applyQuaternion(actor.quaternion);
    // The bounce of a stride is only a flutter to the cloth.
    pace.addScaledVector(
      above,
      clamp((pivot.position.y - height0) / Math.max(dt, 0.004), -3, 3) * (1 - 0.8 * gait.body.go),
    );
    height0 = pivot.position.y;
    const jumped = place.distanceToSquared(actor.position) > (3 + 60 * dt) ** 2;
    place.copy(actor.position);
    if (jumped) lag.copy(pace);
    weight.subVectors(lag, pace).multiplyScalar(9).clampLength(0, 26 * calm);
    lag.lerp(pace, 1 - Math.exp(-9 * dt));
    // A breeze that never quite stops, from one side of the world, in slow gusts.
    const gust = 0.5 + 0.5 * Math.sin(t * 0.43) * Math.sin(t * 0.71 + 1.3) + 0.25 * Math.sin(t * 1.9);
    draught
      .set(0.8, 0.35 * Math.sin(t * 0.13), 0.62)
      .addScaledVector(above, -draught.dot(above))
      .setLength((2.8 + 3 * gust) * (1 - wet) * (0.35 + 0.65 * calm));
    if (wet > 0)
      draught
        .addScaledVector(above, wet * 0.5 * Math.sin(t * 0.9))
        .addScaledVector(lag, -(0.35 + 0.45 * cruise) * wet);
    draught.addScaledVector(lag, -(1 - wet));
    // The faster it blows, the less each metre a second adds.
    draught.multiplyScalar(1 / (1 + draught.length() / 9));
    // In water nothing hangs. It drifts, and lifts a little.
    weight.addScaledVector(above, mix(-9.8, 1.6 - 1.3 * cruise, wet));
    air.time = t;
    air.flutter = (0.2 + 0.2 * Math.min(1, lag.length() / 8)) * calm * (1 - wet);
    body.multiplyQuaternions(actor.quaternion, turn.quaternion).multiply(pivot.quaternion);
    level.copy(body);
    for (let i = 0; i < 2; i++) {
      const hair = i === 1;
      body.multiplyQuaternions(level, hair ? headGroup.quaternion : skirt.quaternion);
      // Bring last frame's hang into this frame. A turn is only partly felt,
      // and a cut or a jump not at all.
      air.turn.copy(body).invert();
      air.pull.copy(weight).applyQuaternion(air.turn);
      air.wind.copy(draught).applyQuaternion(air.turn);
      air.turn.multiply(was[i]);
      was[i].copy(body);
      air.pull.y += 9.8 * (1 - wet);
      if (!hair) air.wind.y *= 0.6;
      // Swimming along, the water closes the skirt round the legs. The hair
      // spreads in it.
      air.close = hair ? -0.4 * wet : 0.85 * deep * cruise + 0.6 * crawl;
      const w = Math.abs(air.turn.w);
      if (jumped || w < 0.86) air.turn.identity();
      else air.turn.slerp(plain, 1 - 0.75 * calm);
      air.drag = hair ? mix(3.4, 5, wet) : mix(3.1, 4.5, wet);
      air.shape = hair ? mix(60, 16, wet) : mix(25, 14, wet);
      if (jumped) (hair ? mane : cape).reset();
      else (hair ? mane : cape).step(dt, air);
    }
    // The brim dips and lifts in the same air.
    hat.rotation.x = brim + 0.05 * clamp(air.wind.y * 0.3, -1, 1) * calm;
  }

  function animate(
    t: number,
    dt: number,
    m: Motion,
    right: T.Vector3,
    forward: T.Vector3,
    walking: boolean,
    fraction = 1,
  ) {
    const form: Form = walking ? m.form : "base";
    if (last !== form) {
      last = form;
      change = 0;
      gemMat.color.setHex(wardrobe[form].gem);
    }
    for (let i = 0; i < dyeOrder.length; i++)
      dyes.value[i].lerp(dye.setHex(wardrobe[form][dyeOrder[i]]), 1 - Math.exp(-dt * 9));
    change += dt;
    const under = walking && m.swimming && !m.onKite && !m.tether.hook,
      wet = walking && (m.swimming || m.floating);
    wisps.visible = form === "air" && !wet;
    wisps.rotation.y = t * (m.reduced ? 1.2 : 4.8);
    const speed = walking ? m.horizontal.length() : 0;
    const run = Math.min(1, speed / 10);
    const idle = Math.max(0, 1 - speed);
    const grounded = m.grounded;
    const airborne = walking && !grounded && !under;
    const roll = m.roll > 0,
      dive = m.dive > 0,
      slam = m.slam;
    const prev = m.previous;
    const land = mix(prev.impact, m.impact, fraction),
      takeoff = mix(prev.launch, m.launch, fraction),
      windup = mix(prev.anticipation, m.anticipation, fraction),
      tuck = mix(prev.tuck, m.tuck, fraction),
      spin = angleBetween(prev.spin, m.spin, fraction),
      flip = angleBetween(prev.flip, m.flip, fraction),
      vy = mix(prev.vy, m.vy, fraction),
      knelt = walking ? T.MathUtils.smoothstep(mix(prev.knee, m.knee, fraction), 0, 1) : 0;
    const flying = m.form === "air",
      water = m.form === "water";
    const reduced = m.reduced ? 0.42 : 1;
    dt = Math.min(dt, 0.05);
    if (roll) rollTime += dt;
    else {
      if (rollTime > 1.28) dizzy = 0.82;
      else dizzy = Math.max(0, dizzy - dt);
      rollTime = 0;
    }
    if (airborne || wet || m.skid > 0 || !walking || m.sting > 0) dizzy = 0;
    const nap = m.idle > 23 && walking && !m.floating && !m.burrow;
    doze += ((nap ? 1 : 0) - doze) * (1 - Math.exp(-dt * (nap ? 3.5 : 26)));
    if (airborne || under || !walking) doze = 0;
    const greet = walking && !wet && m.idle > 4.2 && m.idle < 6.3 ? Math.sin(((m.idle - 4.2) * PI) / 2.1) ** 2 : 0;
    const balance = walking && !wet && m.idle > 10.4 && m.idle < 13.4 ? Math.sin(((m.idle - 10.4) * PI) / 3) ** 2 : 0;
    const shake = m.shakeDry > 0 ? Math.sin(m.shakeDry * 42) * Math.sin((m.shakeDry * PI) / 0.54) : 0;
    const dig = m.burrow > 0 && grounded;
    mound += ((dig ? 1 : 0) - mound) * (1 - Math.exp(-dt * (dig ? 21 : 28)));
    const slashing = walking && m.slash > 0;
    if (slashing) direction.copy(m.aim);
    else if (speed > 0.35) direction.copy(m.horizontal).normalize();
    if (!walking) {
      direction.copy(forward);
      yaw = 0;
    } else if (direction.lengthSq() > 0.05) {
      const goal = Math.atan2(-direction.dot(right), direction.dot(forward));
      const delta = Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw));
      yaw += delta * (1 - Math.exp(-dt * (slashing ? 46 : speed > 1 ? 23 : 15)));
      lastLook = delta;
    } else lastLook = 0;
    turn.rotation.z = m.onKite ? m.bank : 0;
    turn.rotation.x = m.onKite ? m.kitePitch : 0;
    turn.rotation.y = yaw + reduced * (shake * 0.37 + Math.sin(t * 8) * dizzy * 0.13);
    // The hips lead each cut, and the third stroke turns the whole body.
    const cut = slashing ? bladeAngle(m.slashKind, m.slash) : 0;
    const twist = !slashing
      ? 0
      : m.slashKind === 2
        ? 1.2 - cut
        : -0.3 * cut * T.MathUtils.smoothstep(m.slash, 0, 0.1) * (1 - T.MathUtils.smoothstep(m.slash, 0.62, 1));
    pose.yaw = yaw;
    // The legs follow the way she travels, whichever way the blade has turned her.
    let aside = 0;
    if (speed > 0.35) {
      aside = Math.atan2(-m.horizontal.dot(right), m.horizontal.dot(forward)) - yaw;
      aside = Math.atan2(Math.sin(aside), Math.cos(aside));
    }
    const strides = grounded && !under && !m.floating && !m.skimming && !m.skating && !m.onKite;
    gait.step(t, dt, strides && !roll ? speed : 0, aside, strides, m.skid > 0, reduced);
    const paces = gait.body.go;
    // On the run a cut turns the ribs, and the legs keep their line.
    turning = slashing && m.slashKind !== 2 ? twist * 0.75 * paces : 0;
    const whirl = twist - turning;
    turn.rotation.y += whirl;
    survey(m, dt);
    float = approach(float, airborne ? 1 : 0, airborne ? 24 : 54, dt);
    skim = approach(skim, m.skimming || m.skating ? 1 : 0, 22, dt);
    wings = approach(wings, flying ? 1 : 0, 21, dt);
    const riding = walking && !!m.tether.hook;
    grip = approach(grip, riding ? 1 : 0, riding ? 34 : 16, dt);
    gripUp = approach(gripUp, riding ? m.tether.reachUp : 0, 25, dt);
    gripForward = approach(gripForward, riding ? m.tether.reachForward : 0, 25, dt);
    const skating = walking && m.skating && grounded;
    carve = approach(carve, skating ? T.MathUtils.smoothstep(speed, 0, 12) : 0, 18, dt);
    skatingPhase += dt * (2.1 + 0.281 * speed) * carve;
    const edge = Math.sin(skatingPhase) * carve;
    const pushOff = Math.cos(skatingPhase) * carve;
    const flame = airborne && m.pulseKind === "fire" && m.pulse > 0.86;
    flare = approach(flare, flame ? T.MathUtils.smoothstep(vy, 2.1, 12) : 0, 21, dt);
    diveWeight = approach(diveWeight, dive ? 1 : 0, dive ? 28 : grounded ? 46 : 22, dt);
    surgeWeight = approach(surgeWeight, m.dash && !wet && m.boost > 0.015 ? 1 : 0, 26, dt);
    const lunge = Math.max(diveWeight, surgeWeight);
    strike = approach(strike, slam ? 1 : 0, 35, dt);
    reach = approach(reach, airborne && !slam ? clamp(vy * 0.06 + 0.2, 0, 0.49) : 0, 21, dt);
    flutter = approach(
      flutter,
      airborne && !slam ? T.MathUtils.smoothstep(-vy, 6.4, 9.7) : 0,
      24,
      dt,
    );
    handLag = approach(handLag, land, 28, dt);
    const breath = Math.sin(t * 1.9) * 0.02 * idle;
    const hurry = m.skid > 0 ? -0.3 : strides ? gait.body.lean : run * 0.22;
    const desiredBank =
      clamp(-lastLook * (0.38 + 0.179 * carve), -0.33, 0.33) * run +
      0.12 * greet +
      0.18 * balance +
      0.1 * shake -
      0.124 * edge +
      0.119 * grip -
      0.094 * flare;
    bank += (desiredBank - bank) * (1 - Math.exp(-dt * 24));
    const lean = walking
      ? mix(under ? 0 : hurry, 0.53, lunge) +
        carve * 0.092 -
        0.256 * gripUp +
        0.226 * gripForward -
        0.196 * flare
      : 0;
    const pieces = Math.max(1, Math.ceil(dt * 120)),
      slice = dt / pieces;
    for (let i = 0; i < pieces; i++) {
      tiltSpeed += ((lean - tilt) * 390 - tiltSpeed * 29) * slice;
      tilt += tiltSpeed * slice;
    }
    const tipGoal = clamp(
      tilt * 0.75 -
        0.51 * land +
        0.24 * takeoff +
        0.16 * shake +
        0.17 * Math.sin(t * 4) * greet,
      -0.54,
      0.66,
    );
    for (let i = 0; i < pieces; i++) {
      tipSpeed += ((tipGoal - tip) * 233 - tipSpeed * 16.4) * slice;
      tip += tipSpeed * slice;
    }
    headGroup.rotation.z = bank * 0.24 * reduced;
    headGroup.rotation.x = -doze * 0.34 - tip * 0.16 * reduced + (airborne ? clamp(-vy * 0.03, -0.2, 0.22) : 0);

    crown.visible = m.crown;
    hat.visible = !m.crown;
    // Tucked in the band on the left, or beside the crown.
    if (m.crown) sprig.position.set(0, -0.74, 0);
    else sprig.position.set(-0.075, -0.735, -0.01);
    tuft.frame(form, t * (m.reduced ? 0.35 : 1), tip * reduced, bank * reduced, tuck, m.crown);
    kit.dress(m, t, tip * reduced);
    if (m.crown) {
      crown.position.set(0.06 + bank * 0.04 * reduced, 1.73 - tuck * 0.12, -0.02 + tip * 0.16 * reduced);
      crown.rotation.set(tip * 0.35 * reduced, 0, -0.14 + bank * 0.1 * reduced);
    }

    const stretch = airborne ? Math.min(0.293, Math.abs(vy) * 0.028) - 0.043 : 0;
    axial = approach(axial, stretch, 44, dt);
    const morph = change < 0.34 ? Math.sin(change * 22) * Math.exp(-change * 7) * 0.38 : 0;
    const spring =
      axial * (1 - windup) +
      takeoff * 0.247 -
      windup * 0.23 -
      0.097 * carve +
      0.033 * edge * edge +
      0.048 * grip +
      0.06 * flare;
    const hy =
      1 +
      (form === "rock" ? 0.64 : 1) *
        reduced *
        (breath - morph + spring - land * 0.816 - m.crouch * 0.25 + 0.045 * Math.sin(t * 22) * dizzy) -
      doze * 0.28 -
      mound * 0.19;
    const bodyHeight = mix(clamp(hy, 0.27, 1.49), 0.9, tuck);
    const h = mix(bodyHeight, 0.81 - 0.058 * diveWeight, lunge * reduced);
    const w = mix(mix(1 / Math.sqrt(bodyHeight), 1.035, tuck), 0.87, lunge * reduced);
    const depth = mix(w, 1.52, lunge * reduced);
    // A person keeps the same volume. Most of each squash goes into bent knees,
    // and only a little of it reaches the shape of the body.
    const tall = 1 + (h - 1) * 0.24,
      wide = 1 + (w - 1) * 0.2,
      planted = (1 - float) * (1 - tuck) * (1 - lunge),
      sink = (clamp(1 - h, 0, 0.73) * 0.52 + doze * 0.32) * planted;
    pivot.scale.set(wide, tall, wide);
    const targetHover =
      wet
        ? 0
        : flying && grounded
        ? 0.14 + 0.065 * Math.sin(t * 5)
        : m.skimming
          ? -0.06 + 0.024 * Math.sin(t * 14)
          : water
            ? 0.065 + 0.052 * Math.sin(t * 7)
            : 0;
    hover = approach(hover, targetHover, 22, dt);
    pivot.position.y =
      0.82 * tall -
      sink +
      0.053 * tuck +
      gait.body.bob * planted * (1 - mound) +
      hover * reduced -
      windup * 0.159 * reduced -
      mound * 1.08 +
      0.041 * Math.sin(t * 28) * mound;
    pivot.position.x = -0.22 * balance + 0.074 * edge * reduced;
    pivot.rotation.order = "ZXY";
    pivot.rotation.z = bank * reduced;
    const pitch =
      mix(mix(tilt * (1 - tuck) * (1 - Math.max(0, land)), 0.52, surgeWeight), 1.16, diveWeight) *
      reduced *
      (1 - strike);
    pivot.rotation.x = -spin - flip - pitch;
    const wading = walking && m.floating && !m.onKite && !m.tether.hook && !roll;
    afloat = approach(afloat, wading ? 1 : 0, wading ? 8 : 16, dt);
    crawl = approach(crawl, wading && !slashing ? T.MathUtils.smoothstep(speed, 0.7, 3.4) : 0, wading ? 6.5 : 16, dt);
    stroke += dt * (2.6 + speed * 0.62) * (afloat > 0.01 ? 1 : 0);
    const tread = afloat * (1 - crawl),
      roll3 = 0.4 * Math.sin(stroke) * reduced;
    // The water stands 0.87 m above the soles. Stretched out, the back and the
    // shoulders ride just above it. Treading, it comes up to the collarbones.
    pivot.position.y = mix(pivot.position.y, 0.76 + 0.03 * Math.sin(stroke * 2) * reduced, crawl);
    pivot.position.y += tread * (0.035 * Math.sin(t * 2.1) * reduced - 0.34);
    pivot.rotation.x = mix(pivot.rotation.x - 0.13 * tread, -1.41, crawl);
    // Each shoulder lifts clear as its arm comes over.
    pivot.rotation.y = crawl * roll3;
    pivot.rotation.z *= 1 - 0.7 * crawl;
    // The face looks where she is going and turns out to breathe.
    const breathe = Math.max(0, Math.sin(stroke * 0.5 + 0.4)) ** 6 * reduced;
    headGroup.rotation.x += crawl * (0.92 - 0.3 * breathe);
    headGroup.rotation.y = crawl * (0.75 * breathe - roll3 * 0.8);
    // Under water every form swims alike. At rest she hangs upright. Moving,
    // the body lies along its path: down in a dive, level, or up to the light.
    deep = approach(deep, under ? 1 : 0, under ? 8 : 13, dt);
    if (under) {
      const travel = Math.hypot(speed, vy);
      cruise = approach(cruise, T.MathUtils.smoothstep(travel, 0.8, 3.4), 5.5, dt);
      jet = approach(jet, m.dash ? 1 : T.MathUtils.smoothstep(speed, 6.8, 8.3), 7, dt);
      climb = approach(climb, travel > 0.6 ? clamp(Math.atan2(vy, speed), -1.25, 1.4) : 0, 5, dt);
      sweep += dt * (0.42 + 0.055 * travel);
      whip += dt * (6.5 + 0.22 * travel);
    } else if (deep < 0.01) cruise = jet = climb = sweep = 0;
    const kickPulse = Math.sin(whip) * jet * reduced;
    if (deep > 0.002) {
      const surge = Math.sin((sweep - 0.3) * 2 * PI) * (1 - jet) * reduced;
      pivot.position.y = mix(
        pivot.position.y,
        mix(0.82 + 0.035 * Math.sin(t * 1.6) * reduced, 0.7, cruise) + 0.05 * cruise * surge + 0.05 * kickPulse,
        deep,
      );
      pivot.position.x *= 1 - deep;
      pivot.rotation.x = mix(
        pivot.rotation.x,
        mix(-0.1, climb - PI / 2, cruise) + cruise * (0.09 * surge + 0.13 * kickPulse),
        deep,
      );
      // A turn rolls the body about its own length.
      pivot.rotation.y += deep * cruise * bank * 1.5 * reduced;
      pivot.rotation.z *= 1 - deep * cruise;
      headGroup.rotation.x = mix(headGroup.rotation.x, cruise * (0.8 - 0.12 * surge - 0.1 * kickPulse), deep);
      headGroup.rotation.y *= 1 - deep;
    }
    if (m.onKite) {
      pivot.position.set(0.089 * m.bank, 0.82 * tall, 0);
      pivot.rotation.z = -m.bank * 0.31;
      pivot.rotation.x = -reduced * (0.053 + 0.059 * run);
    }
    // How much of the pose stands on its feet.
    const firm = m.onKite || riding ? 0 : planted * (1 - skim) * (1 - mound) * (1 - Math.max(afloat, deep)),
      free = firm * paces;
    // She keeps her eyes level and ahead while the body leans and turns.
    headGroup.rotation.x += pitch * 0.85 * free;
    headGroup.rotation.z -= bank * 0.8 * free;
    // The head turns on the neck below it, not about its own middle.
    headGroup.position.set(0, crownOfHead, 0.17 * Math.sin(headGroup.rotation.x));
    if (glance.weight > 0) {
      // Ribs take a tenth of a look and the neck a fifth. The head has the rest.
      bend.setFromEuler(bendTo.set(glance.pitch * glance.weight, glance.yaw * glance.weight, 0));
      headGroup.quaternion.premultiply(bend);
      arc.set(0, crownOfHead - nape, 0);
      bend.setFromEuler(bendTo.set(0.3 * glance.pitch * glance.weight, 0.3 * glance.yaw * glance.weight, 0));
      headGroup.position.add(arc.applyQuaternion(bend));
      headGroup.position.y -= crownOfHead - nape;
    }
    carry(firm);
    arc.set(0, nape, 0).applyMatrix4(chest);
    arc.y -= nape;
    headGroup.position.add(arc);
    face.animate(t, m, run, dizzy, greet, doze);
    const joy = clamp(m.delight * 2.7, 0, 1);
    const skid = clamp(m.skid * 12, 0, 1);
    const toes = float * (1 - strike) * (1 - windup);
    const press = Math.max(0, land),
      afoot = hover * reduced;
    // The ground under her is where the feet are planned. Everything that
    // tips the body is undone for them, so a planted foot stays where it is.
    pivot.updateMatrix();
    for (let i = 0; i < limbs.length; i++) {
      const s = limbs[i].s,
        up = s > 0 ? balance * 0.49 : 0;
      arc.set(s * hip.x, hip.y, 0).applyMatrix4(hips);
      arc.y -= 0.82;
      arc.applyMatrix4(pivot.matrix);
      sockets[i * 3] = arc.x;
      sockets[i * 3 + 1] = arc.y - afoot;
      sockets[i * 3 + 2] = -arc.z;
      stand[i * 4] = s * (0.088 + 0.08 * press + 0.03 * doze);
      stand[i * 4 + 1] = ankle + up;
      stand[i * 4 + 2] = 0.36 * doze + 0.2 * balance + (s > 0 ? 0.02 : -0.02);
      stand[i * 4 + 3] = -0.3 * doze;
    }
    gait.place(sockets, stand, dt);
    if (skid > 0)
      for (let i = 0; i < 2; i++) {
        const f = gait.feet[i];
        f.ahead = mix(f.ahead, i ? 0.4 : -0.1, skid);
        f.y = mix(f.y, ankle, skid);
        f.pitch = mix(f.pitch, i ? -0.25 : 0.2, skid);
      }
    const drop = gait.sink(sockets) * firm;
    settled = approach(settled, drop, drop > settled ? 120 : 34, dt);
    pivot.position.y -= settled;
    pivot.updateMatrix();
    stance.copy(pivot.matrix).invert();
    armSwing = free * (1 - swing);
    // The legs reach for the ground over a few frames of a landing.
    landed = firm > landed ? approach(landed, firm, 32, dt) : firm;
    for (let i = 0; i < limbs.length; i++) {
      const { s, shoe, hand, blade: bladeSkate } = limbs[i];
      bladeSkate.visible = form === "ice" && m.skating && walking;
      const skate = Math.max(0, -s * pushOff);
      const hello = s > 0 ? greet : 0;
      const kick = toes * (0.092 + 0.086 * s + 0.034 * Math.sin(t * 13) * s);
      const footHeight =
        ankle +
        sink / tall +
        kick +
        0.14 * skate +
        (bladeSkate.visible ? 0.048 : 0) +
        0.075 * grip;
      const footDepth =
        -toes * 0.12 +
        skim * s * (0.25 * (1 - carve) + 0.32 * edge) +
        0.36 * grip +
        0.2 * flare;
      shoe.position.set(
        s *
          mix(
            mix(0.088 + 0.08 * press + 0.16 * skate, 0.13, tuck),
            0.065,
            diveWeight,
          ),
        mix(mix(footHeight, 0.58, tuck), 0.14, diveWeight),
        mix(mix(footDepth, -0.26, tuck), 0.24, diveWeight),
      );
      shoe.rotation.set(
        mix(
          -toes * 0.52,
          -0.35,
          tuck,
        ) -
          diveWeight * 1.1,
        -s * (0.12 + 0.2 * press + 0.3 * skate),
        0,
      );
      if (landed > 0.001) {
        const f = gait.feet[i],
          { slope, camber } = gait.body;
        arc.set(f.x, f.y + afoot + f.flat * (f.ahead * slope + f.x * camber), -f.ahead).applyMatrix4(stance);
        arc.y += 0.82;
        shoe.position.lerp(arc, landed);
        bend.setFromEuler(
          bendTo.set(Math.atan(slope) * f.flat - f.pitch, -s * (0.1 + 0.2 * press) * (1 - 0.6 * paces), camber * f.flat),
        );
        shoe.quaternion.slerp(bend.premultiply(hold.copy(pivot.quaternion).invert()), landed);
      }
      const spread =
        mix(0.32 + 0.03 * run + 0.16 * flutter + 0.24 * reach, 0.58, Math.max(wings * float, skim * 0.7)) +
        (0.1 * press - 0.05 * handLag) * reduced;
      const handX = spread + 0.12 * hello + 0.1 * hello * Math.sin(t * 15) - 0.06 * doze;
      // Elbows fold as the pace rises, and the fists swing past the belt.
      const handY =
        0.855 +
        0.006 * Math.sin(1.9 * t) +
        reach * 0.85 +
        0.42 * wings * float +
        0.24 * skim +
        (0.46 + 0.12 * s * Math.sin(t * 24)) * flutter +
        0.72 * hello +
        0.36 * joy -
        0.02 * doze +
        (0.16 * handLag - 0.1 * windup) * reduced;
      const handZ =
        -0.08 -
        0.14 * hello -
        0.2 * doze -
        0.12 * press +
        0.2 * windup * reduced;
      hand.position.set(
        s * mix(mix(handX, 0.21, tuck), 0.06, diveWeight),
        mix(mix(handY, 0.78, tuck), 1.7, diveWeight),
        mix(mix(handZ, -0.32, tuck), -0.27, diveWeight),
      );
      hand.position.applyMatrix4(chest);
      if (free > 0.001) hand.position.lerp(wristOf(i, arc), free);
      limbs[i].trail = gait.arms[i].hand * free;
      const lead = s > 0;
      hand.position.x += s * (0.1 * flare - (lead ? 0.1 : -0.12) * grip);
      hand.position.y +=
        0.12 * s * edge +
        (lead ? 0.95 * gripUp - 0.48 * reach * grip : -0.08 * grip) +
        (lead ? 0.5 : -0.1) * flare;
      hand.position.z += -0.26 * s * edge + (lead ? -0.6 * gripForward : 0.26 * grip) + 0.1 * flare;
      limbs[i].wave = s * (0.4 * hello * Math.sin(t * 15) + 0.2 * reach - 0.3 * handLag) * (1 - free);
      if (afloat > 0.002) {
        // Sculling hands and an easy kick hold her up.
        const w = t * 2.7;
        paddle.set(s * (0.4 + 0.08 * Math.cos(w)), 1.12 + 0.04 * Math.sin(w * 2), -0.2 - 0.12 * Math.sin(w));
        hand.position.lerp(paddle, tread);
        paddle.set(s * 0.13, 0.17 + 0.09 * Math.sin(t * 3.5 + s * 1.57), 0.02 + 0.14 * Math.cos(t * 3.5 + s * 1.57));
        shoe.position.lerp(paddle, tread);
        // Front crawl. One arm reaches and pulls under while the other comes
        // back over the water, half a turn apart, with a quick flutter kick.
        const a = stroke + (s > 0 ? 0 : PI),
          below = Math.sin(a) > 0;
        paddle.set(
          s * (0.15 + (below ? 0.02 : 0.13) * Math.abs(Math.sin(a))),
          shoulder.y + 0.45 * Math.cos(a),
          (below ? -0.4 : -0.28) * Math.sin(a) - 0.03,
        );
        hand.position.lerp(paddle, crawl);
        paddle.set(s * 0.07, ankle + 0.02, 0.05 + 0.13 * s * Math.sin(stroke * 3));
        shoe.position.lerp(paddle, crawl);
        shoe.rotation.x = mix(shoe.rotation.x, -0.95, Math.max(crawl, tread * 0.55));
        limbs[i].wave *= 1 - afloat;
      }
      if (deep > 0.002) {
        // At rest the hands scull and the legs tread slowly.
        const w = t * 1.9;
        paddle.set(s * (0.37 + 0.08 * Math.cos(w)), 1.08 + 0.04 * Math.sin(w * 2), -0.18 - 0.1 * Math.sin(w));
        hand.position.lerp(paddle, deep);
        paddle.set(s * 0.09, 0.14 + 0.05 * Math.sin(t * 1.8 + s * 1.57), 0.05 + 0.15 * Math.cos(t * 1.8 + s * 1.57));
        shoe.position.lerp(paddle, deep);
        // Breaststroke: a long glide, the arms sweep, then the legs snap shut.
        const swum = deep * cruise;
        beat(pull, sweep, paddle).x *= s;
        paddle.y += shoulder.y;
        hand.position.lerp(paddle, swum);
        beat(frog, sweep, paddle).x *= s;
        const flex = T.MathUtils.smoothstep(paddle.y, 0.14, 0.4) * (1 - jet);
        shoe.position.lerp(paddle, swum);
        // Flat out: arms ahead, both legs together like a dolphin's tail.
        paddle.set(s * 0.06, shoulder.y + 0.45, -0.17);
        hand.position.lerp(paddle, swum * jet);
        paddle.set(s * 0.055, ankle + 0.03, 0.05 + 0.2 * Math.sin(whip - 1.2) * reduced);
        shoe.position.lerp(paddle, swum * jet);
        // Toes point away behind her, and turn out for the kick.
        shoe.rotation.x = mix(shoe.rotation.x, -0.95 + 1.1 * flex * cruise, deep);
        shoe.rotation.y = mix(shoe.rotation.y, -s * 0.9 * flex * cruise, deep);
        limbs[i].wave *= 1 - deep;
      }
      if (m.onKite) {
        hand.position.set(s * 0.58, 1.14 - 0.36 * s * m.bank + 0.03 * reduced * Math.sin(t * 4.7), 0.18 * s);
        limbs[i].wave = s * 0.212;
        shoe.position.set(s * 0.15, 0.14 + 0.054 * s * m.bank, s * 0.2 - 0.04);
        shoe.rotation.set(0, -0.478, 0);
      }
    }
    // In water the blade only comes out for a stroke.
    const armed = walking && m.armed > 0 && knelt < 0.1 && (!wet || slashing) && !m.onKite && !m.swimming && !roll && !riding;
    drawn = approach(drawn, armed ? 1 : 0, armed ? 60 : 14, dt);
    swing = approach(swing, slashing && armed ? 1 : 0, slashing ? 60 : 13, dt);
    held.visible = drawn > 0.5;
    hilt.visible = !held.visible;
    if (held.visible) {
      const hand = limbs[1].hand,
        a = cut + whirl,
        rise = m.slashKind === 2 ? 0 : -0.3 * Math.sin(cut) * (m.slashKind === 1 ? -1 : 1);
      grasp.set(0.05 + Math.sin(a * 0.72) * 0.48, 1.12 + rise * 0.4, -Math.cos(a * 0.72) * 0.5);
      hand.position.lerp(grasp, swing);
      if (slashing) edge3.set(Math.sin(a), rise, -Math.cos(a));
      else edge3.set(0.42, -0.3, mix(-0.75, 0.85, run));
      edge3.normalize();
      flat.set(0, 1, 0).addScaledVector(edge3, -edge3.y).normalize();
      cross.crossVectors(edge3, flat);
      hold.setFromRotationMatrix(holdBasis.makeBasis(cross, edge3, flat));
      held.quaternion.slerp(hold, 1 - Math.exp(-dt * (slashing ? 80 : 14)));
    }
    if (knelt > 0) kneel(knelt, t, reduced, m.spent);
    settle();
    pace.set(0, 0, 0);
    if (walking) pace.copy(m.horizontal).addScaledVector(above, vy);
    else if (gliding) pace.copy(forward).multiplyScalar(7);
    // On the glider the legs still have to find the pedals. See perform.
    moment = t;
    owed = dt;
    if (!gliding) flow(t, dt, Math.max(deep, 0.8 * afloat), m.reduced ? 0.3 : 1);
    pose.grip = grip;
    pose.carve = carve;
    pose.flare = flare;
    pose.reach = reach;
    pose.depth = depth;
    pose.rollAngle = spin;
    pose.height = h;
    pose.squash = land;
    pose.tilt = tilt;
    pose.curl = tip;
    pose.buried = mound;
  }

  // Thrown down on hands and knees. On the way up one foot comes under her
  // first, then the hands leave the ground and the rest follows.
  // Spent, she only sinks onto her knees and bows her head.
  function kneel(k: number, t: number, reduced: number, spent: boolean) {
    const low = T.MathUtils.smoothstep(k, 0, 0.75),
      bow = T.MathUtils.smoothstep(k, 0.25, 1),
      tremble = spent ? 0 : k * reduced,
      breath = spent ? 0.025 * Math.sin(t * 2.4) * k * reduced : 0;
    pivot.rotation.x = mix(pivot.rotation.x, spent ? -0.16 + breath : -1.24, bow) - 0.25 * low * (1 - bow);
    pivot.rotation.z = pivot.rotation.z * (1 - k) + 0.018 * Math.sin(t * 38) * tremble;
    pivot.position.x = mix(pivot.position.x, 0, k);
    pivot.position.y = mix(pivot.position.y, 0.42, low) + 0.008 * Math.sin(t * 45) * tremble;
    pivot.position.z = mix(pivot.position.z, 0.12, low);
    pivot.updateMatrix();
    stance.copy(pivot.matrix).invert();
    hold.copy(pivot.quaternion).invert();
    // She keeps her eyes on what is ahead of her.
    headGroup.rotation.x = mix(headGroup.rotation.x, spent ? -0.42 - breath : 0.62, bow);
    for (let i = 0; i < limbs.length; i++) {
      const { s, hand, shoe } = limbs[i],
        back = s > 0 ? T.MathUtils.smoothstep(k, 0.5, 1) : T.MathUtils.smoothstep(k, 0, 0.6);
      // Both are places on the ground, brought into the body.
      const planted = s > 0 ? -0.2 * low * (1 - back) : 0;
      arc.set(s * 0.12, mix(ankle, 0.13, back), mix(planted, 0.5, back)).applyMatrix4(stance);
      arc.y += 0.82;
      shoe.position.lerp(arc, low);
      bend.setFromEuler(bendTo.set(-1.3 * back, -s * 0.1, 0));
      shoe.quaternion.slerp(bend.premultiply(hold), low);
      if (spent) arc.set(s * 0.1, 0.56, -0.2);
      else arc.set(s * 0.21, 0.09, -0.46);
      arc.applyMatrix4(stance);
      arc.y += 0.82;
      hand.position.lerp(arc, bow);
      limbs[i].wave *= 1 - k;
      limbs[i].trail *= 1 - k;
    }
    armSwing *= 1 - k;
  }

  function perform(pedals: FlightPose | null, beat: BeatPose | null, reduced: boolean, riding: boolean) {
    kit.dig(beat, reduced);
    if (beat || riding || pedals) armSwing = 0;
    const late = gliding;
    gliding = riding || !!pedals;
    if (riding) {
      for (let i = 0; i < limbs.length; i++) {
        const { s, hand, shoe } = limbs[i];
        hand.position.set(s * 0.56, 1.4, -0.04);
        shoe.position.z += s * 0.11;
      }
    }
    if (beat || riding) settle();
    if (pedals) pedal(pedals, reduced);
    if (late && owed) flow(moment, owed, 0, reduced ? 0.3 : 1);
    owed = 0;
  }
  function pedal(pedals: FlightPose, reduced: boolean) {
    for (let i = 0; i < limbs.length; i++) {
      const { s, hand, shoe } = limbs[i];
      const angle = pedals.crank;
      shoe.position.set(s * 0.16, 0.24 + s * 0.12 * Math.cos(angle), 0.06 + s * 0.12 * Math.sin(angle));
      shoe.rotation.x = s * 0.21 * Math.sin(angle);
      hand.position.set(s * 0.58, 1.14, -0.2);
    }
    settle();
    if (!reduced) pivot.rotation.z += Math.cos(pedals.crank) * 0.035 * pedals.rpm;
  }
  // The opening finds her on her back in the grass. `lie` runs from 1,
  // flat with the feet toward the lens, to 0, the exact pose she had before.
  // The shoes stay planted, so she sits up, gathers and stands over her feet.
  function recline(lie: number, awake: boolean, now = clock) {
    if (!resting) {
      resting = true;
      still.copy(pivot.position);
      stillTurn.set(pivot.rotation.x, headGroup.rotation.x, 0);
      clock = now;
      for (let i = 0; i < limbs.length; i++) {
        stillHands[i].copy(limbs[i].hand.position);
        stillFeet[i].copy(limbs[i].shoe.position);
        stillToes[i] = limbs[i].shoe.rotation.x;
      }
    }
    armSwing = 0;
    const up = 1 - lie,
      sit = T.MathUtils.smootherstep(up, 0, 0.5),
      rise = T.MathUtils.smootherstep(up, 0.42, 1),
      angle = (PI / 2) * (1 - sit) - 0.62 * Math.sin(PI * rise) + stillTurn.x * rise,
      c = Math.cos(angle),
      n = Math.sin(angle);
    pivot.rotation.x = angle;
    pivot.position.y = mix(0.27, still.y, rise);
    pivot.position.z = mix(mix(0.66, 0.36, sit), 0, rise);
    headGroup.rotation.x = stillTurn.y * rise + 0.2 * sit * (1 - rise);
    for (let i = 0; i < limbs.length; i++) {
      const { s, hand, shoe } = limbs[i];
      // Ground points are measured from the actor, then brought into the body.
      let y = still.y + (stillFeet[i].y - 0.82) * pivot.scale.y - pivot.position.y,
        z = stillFeet[i].z * pivot.scale.z - pivot.position.z;
      shoe.position.set(
        stillFeet[i].x * (1 + 0.5 * lie),
        (y * c + z * n) / pivot.scale.y + 0.82,
        (z * c - y * n) / pivot.scale.z,
      );
      shoe.rotation.x = stillToes[i] * rise - angle * sit * (1 - rise);
      y = 0.1 - pivot.position.y;
      z = 0.27;
      hand.position.set(
        s * mix(0.5, 0.34, sit),
        mix(0.94, (y * c + z * n) / pivot.scale.y + 0.82, sit),
        mix(0.12, (z * c - y * n) / pivot.scale.z, sit),
      );
      hand.position.lerp(stillHands[i], rise);
    }
    face.cell.value.set(awake ? 0 : 1, 0);
    settle();
    pace.set(0, 0, 0);
    flow(now, clamp(now - clock, 0, 0.05), 0, 1);
    clock = now;
  }
  // An extra look on top of any pose, in radians. Yaw is positive to her left
  // and pitch is positive upward. It holds until it is changed.
  function gaze(yaw: number, pitch: number, weight: number) {
    glance.yaw = clamp(yaw, -1.31, 1.31);
    glance.pitch = clamp(pitch, -0.7, 0.7);
    glance.weight = clamp(weight, 0, 1);
  }
  function kindle(amount: number) {
    face.kindled.value = amount;
  }
  // Where one eye is in the world, for the sparks that drain into it.
  function eye(s: number, out: T.Vector3) {
    headGroup.updateWorldMatrix(true, false);
    return headGroup.localToWorld(out.set(s * 0.06, -0.033, -0.166));
  }
  // @frame-end

  return {
    animate,
    perform,
    recline,
    kindle,
    gaze,
    eye,
    grip: limbs[1].hand,
    pose,
    warmup(on: boolean) {
      kit.warmup(on);
      tuft.warmup(on);
      crown.visible = on;
      held.visible = on;
      wisps.visible = on || last === "air";
    },
  };
}
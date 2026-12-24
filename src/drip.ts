import * as T from "three";
import { elementalSkin, windRibbons } from "./elements";
import { keepSolid, Paint } from "./models";
import { crests } from "./crests";
import { uplands } from "./climate";
import { expression } from "./expression";
import { gear, type BeatPose } from "./gear";
import type { FlightPose } from "./glider";
import { bladeAngle, type Motion } from "./motion";
import { heldSword } from "./sword";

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

const sage = 0x267967,
  forestTrim = 0x184b44,
  gold = 0xf2ba49,
  leather = 0x6b432c,
  skinTone = 0xf9d8be,
  hairDark = 0x5c3621,
  hairLight = 0x8d5631,
  cream = 0xfff0cc;

export type Form = "base" | "water" | "air" | "rock" | "forest" | "fire" | "ice" | "star";

// Elemental scarf & blade-crystal palette for Solen's eight forms.
const scarfPalette: Record<Form, { cloth: number; gem: number }> = {
  base: { cloth: 0xe69f38, gem: 0xffd66b },
  water: { cloth: 0x1ec8d8, gem: 0x7ef8ff },
  air: { cloth: 0xeaf6ff, gem: 0x99dcff },
  rock: { cloth: 0xd96f32, gem: 0xffad42 },
  forest: { cloth: 0x58bf48, gem: 0xc2ff61 },
  fire: { cloth: 0xe84228, gem: 0xffc642 },
  ice: { cloth: 0x78dcf7, gem: 0xe8ffff },
  star: { cloth: 0x6b4ee0, gem: 0xffe48c },
};

// Sculpted Zelda/Ghibli adventurer tunic silhouette: gently flared coat-hem,
// cinched waist, broad chest/shoulders, smooth collar neckline.
function tunicShape(sides: number, stone = false) {
  const profile = [
    [0.001, 0.23],
    [0.44, 0.26],
    [0.49, 0.34],
    [0.41, 0.48],
    [0.32, 0.59],
    [0.35, 0.72],
    [0.40, 0.88],
    [0.35, 0.99],
    [0.21, 1.04],
    [0.001, 1.05],
  ].map(([r, y]) => new T.Vector2(r, y));
  const geo = new T.LatheGeometry(profile, sides);
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const c = new T.Color();
  const hem = new T.Color(forestTrim);
  const body = new T.Color(sage);
  const trim = new T.Color(gold);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    if (stone) {
      const chip = 1 + 0.055 * Math.sin(x * 19 + y * 13 + z * 17);
      pos.setXYZ(i, x * chip, y, z * chip * 0.92);
    } else {
      // Slight elliptical front-to-back flattening for a tailored tunic fit.
      pos.setXYZ(i, x, y, z * 0.84);
    }
    const t = clamp((y - 0.26) / 0.72, 0, 1);
    c.copy(hem).lerp(body, T.MathUtils.smoothstep(t, 0.08, 0.45));
    if (Math.abs(y - 0.33) < 0.036) c.lerp(trim, 0.85);
    c.toArray(colors, i * 3);
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function soft(color: number, shininess = 18) {
  return new T.MeshPhongMaterial({
    color,
    specular: 0x4b3b2c,
    shininess,
    emissive: new T.Color(color).multiplyScalar(0.1),
  });
}

// The summit reward sits neatly atop Solen's hair.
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

// Build Solen's expressive head, wind-swept Ghibli hair, pointed traveler ears,
// and dynamic tied ponytail ribbon that responds to speed and springs.
function buildHead(ball: T.SphereGeometry) {
  const headGroup = new T.Group();
  headGroup.position.set(0, 1.32, -0.01);

  const skinMat = soft(skinTone, 12);

  const skull = new T.Mesh(ball, skinMat);
  skull.scale.set(0.415, 0.39, 0.395);
  skull.castShadow = true;
  headGroup.add(skull);

  // Subtle pointed traveler ears (Zelda/Ghibli silhouette).
  const ears = new Paint();
  for (const s of [-1, 1]) {
    ears.add("plume", skinTone, s * 0.42, -0.02, 0.04, 0.09, 0.20, 0.07, 0.18, s * 0.35, -s * 1.18);
  }
  headGroup.add(ears.bake("satin"));

  // Layered wind-swept hair cap + bangs framing forehead + side locks.
  const hair = new Paint();
  hair.add("orb", hairDark, 0, 0.10, 0.06, 0.455, 0.37, 0.43);
  hair.add("orb", hairLight, -0.08, 0.22, -0.03, 0.31, 0.22, 0.31, 0.15, 0, 0.2);
  // Swept fringe. The tips point down and stop above the brows.
  hair.add("plume", hairDark, -0.25, 0.235, -0.275, 0.115, 0.165, 0.085, 0.5, 0.35, PI - 0.75);
  hair.add("plume", hairLight, -0.06, 0.265, -0.325, 0.125, 0.16, 0.085, 0.55, 0.1, PI - 0.5);
  hair.add("plume", hairDark, 0.13, 0.255, -0.315, 0.115, 0.15, 0.085, 0.55, -0.15, PI + 0.55);
  hair.add("plume", hairLight, 0.28, 0.215, -0.255, 0.1, 0.155, 0.08, 0.5, -0.4, PI + 0.8);
  // Side locks framing cheeks.
  for (const s of [-1, 1]) {
    hair.add("plume", hairDark, s * 0.38, -0.02, -0.16, 0.10, 0.28, 0.11, -0.15, 0, s * 0.24);
  }
  // Nape fluff at back of head.
  hair.add("plume", hairDark, 0, -0.05, 0.38, 0.28, 0.22, 0.18, -0.45, 0, 0);
  // Iconic crest tuft & gold hair tie.
  hair.add("ring", gold, 0, 0.04, 0.42, 0.11, 0.11, 0.11, PI * 0.35);
  hair.add("plume", hairLight, -0.08, 0.42, 0.02, 0.10, 0.22, 0.09, -0.32, 0, 0.45);
  const hairMesh = hair.bake("satin");
  hairMesh.castShadow = true;
  headGroup.add(hairMesh);

  // Flowing tied ponytail that trails dynamically behind Solen.
  const tailPivot = new T.Group();
  tailPivot.position.set(0, 0.04, 0.43);
  const tailPaint = new Paint()
    .add("plume", hairDark, 0, -0.20, 0.14, 0.125, 0.34, 0.105, -0.78, 0, 0)
    .add("plume", hairLight, 0.02, -0.34, 0.31, 0.085, 0.24, 0.075, -1.05, 0, 0.1);
  const tailMesh = tailPaint.bake("satin");
  tailMesh.castShadow = true;
  tailPivot.add(tailMesh);
  headGroup.add(tailPivot);

  return { headGroup, tailPivot };
}

// Back-slung Wayfinder Relic Blade & scabbard (clearly visible from behind).
function buildRelicBlade() {
  const blade = new T.Group();
  blade.position.set(0.02, 0.72, 0.34);
  blade.rotation.set(0.14, 0, -0.68);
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

  const gemMat = new T.MeshBasicMaterial({ color: scarfPalette.base.gem });
  const gem = new T.Mesh(new T.OctahedronGeometry(0.085, 0), gemMat);
  gem.position.set(0, 0.38, 0.055);
  hilt.add(gem);
  return { blade, hilt, gemMat };
}

// Leather belt, baldric strap, collar, and hip satchel.
function buildHarness() {
  const p = new Paint();
  // Soft cream collar around neck.
  p.add("ring", cream, 0, 0.985, -0.01, 0.275, 0.23, 0.16, PI * 0.5)
    // Leather waist belt + brass buckle.
    .add("ring", leather, 0, 0.585, -0.01, 0.335, 0.285, 0.22, PI * 0.5)
    .add("box", gold, 0, 0.585, -0.30, 0.15, 0.12, 0.06)
    .add("bead", 0xfff5d4, 0, 0.585, -0.335, 0.036)
    // Side traveler's satchel.
    .add("box", leather, -0.39, 0.48, 0.08, 0.16, 0.21, 0.22, 0, 0.2, 0.18)
    .add("bead", gold, -0.46, 0.51, 0.05, 0.038);
  // The baldric runs from the right shoulder to the satchel, hugging the
  // tunic at the front and back.
  const strap = (a: number) => {
    const x = Math.cos(a) * 0.33,
      y = 0.79 + Math.cos(a) * 0.2,
      r = y < 0.72 ? mix(0.32, 0.35, clamp((y - 0.59) / 0.13, 0, 1)) : mix(0.35, 0.4, clamp((y - 0.72) / 0.16, 0, 1));
    return [x, y, Math.sin(a) * 0.93 * Math.sqrt(Math.max(0.01, r * r - x * x))];
  };
  for (let i = 0; i < 28; i++) p.rod(leather, strap((i * PI) / 14), strap(((i + 1.15) * PI) / 14), 0.036);
  const mesh = p.bake("satin");
  mesh.castShadow = true;
  return mesh;
}

// Traveler's scarf-mantle & flowing twin tails that billow dynamically.
function buildScarf() {
  const scarfMat = new T.MeshPhongMaterial({
    color: scarfPalette.base.cloth,
    emissive: new T.Color(scarfPalette.base.cloth).multiplyScalar(0.16),
    specular: 0xffeec2,
    shininess: 16,
    side: T.DoubleSide,
  });
  const group = new T.Group();
  const neck = new T.Mesh(new T.TorusGeometry(0.285, 0.082, 10, 22), scarfMat);
  neck.position.set(0, 0.99, -0.01);
  neck.rotation.x = PI * 0.5;
  neck.scale.set(1.06, 0.92, 1);
  neck.castShadow = true;
  group.add(neck);

  // Twin curved billowing scarf ribbons trailing behind (+Z).
  const tailGeo = new T.BoxGeometry(0.17, 0.035, 0.66, 2, 1, 6);
  const tpos = tailGeo.getAttribute("position");
  for (let i = 0; i < tpos.count; i++) {
    const z = tpos.getZ(i) + 0.33; // 0..0.66
    const u = z / 0.66;
    const taper = 1 - u * 0.35;
    tpos.setXYZ(i, tpos.getX(i) * taper, -u * u * 0.16 + Math.sin(u * 3.1) * 0.04, z);
  }
  tailGeo.computeVertexNormals();
  const tailL = new T.Mesh(tailGeo, scarfMat);
  tailL.position.set(-0.11, 0.99, 0.22);
  tailL.rotation.set(-0.18, -0.22, 0);
  tailL.castShadow = true;
  const tailR = new T.Mesh(tailGeo, scarfMat);
  tailR.position.set(0.12, 0.97, 0.23);
  tailR.rotation.set(-0.26, 0.26, 0);
  tailR.scale.set(0.85, 1, 0.78);
  tailR.castShadow = true;
  group.add(tailL, tailR);
  return { group, scarfMat, tailL, tailR };
}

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

  const skins = {
    base: elementalSkin("base"),
    rock: elementalSkin("rock"),
    air: elementalSkin("air"),
    water: elementalSkin("water"),
    forest: elementalSkin("forest"),
    fire: elementalSkin("fire"),
    ice: elementalSkin("ice"),
    star: elementalSkin("star"),
  };
  const hands = {
    base: skins.base,
    rock: elementalSkin("rock", true),
    air: elementalSkin("air", true),
    water: elementalSkin("water", true),
    forest: elementalSkin("forest", true),
    fire: elementalSkin("fire", true),
    ice: elementalSkin("ice", true),
    star: elementalSkin("star", true),
  };

  const skin = skins.base.mat;
  const geology = tunicShape(12, true);
  const block = new T.DodecahedronGeometry();
  const wisps = windRibbons(model);
  const crown = sunCrown(),
    tuft = crests(model);
  model.add(crown);

  let last: Form = "base",
    change = 10;
  const shape = tunicShape(24, false);
  const body = new T.Mesh<T.BufferGeometry, T.Material>(shape, skin);
  body.castShadow = true;
  model.add(body);

  const ball = new T.SphereGeometry(1, 16, 12);
  const harness = buildHarness();
  model.add(harness);
  const { headGroup, tailPivot } = buildHead(ball);
  model.add(headGroup);
  const { blade, hilt, gemMat } = buildRelicBlade();
  const held = heldSword();
  held.visible = false;
  model.add(blade, held);
  const scarf = buildScarf();
  model.add(scarf.group);

  // The expression belongs to the head, so eyes and fringe tilt together.
  const faceWrap = new T.Group();
  faceWrap.position.set(0, -0.667, -0.015);
  faceWrap.scale.setScalar(0.66);
  headGroup.add(faceWrap);
  const face = expression(faceWrap, ball);

  function part(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parent: T.Object3D = model,
  ) {
    const m = new T.Mesh<T.BufferGeometry, T.Material>(ball, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }

  const bootMat = soft(leather, 22),
    gloveMat = soft(0x8e5c3b, 14);
  const runner = new Paint()
    .add("tile", 0x95edff, 0, -0.89, -0.022, 0.592, 0.46, 2.014)
    .add("plume", 0xe1ffff, 0, -0.651, -1.001, 0.24, 0.541, 0.258, -0.525)
    .add("tile", 0x5287d6, 0, -1.165, 0, 0.346, 0.157, 1.988)
    .bake("satin");

  const limbs = [-1, 1].map((s) => {
    const shoe = part(bootMat, s * 0.225, 0.145, -0.04, 0.165, 0.145, 0.265);
    shoe.castShadow = true;
    const cuff = new T.Mesh(new T.CylinderGeometry(0.115, 0.105, 0.12, 10), soft(0xb67b48, 12));
    cuff.position.set(0, 0.85, 0.12);
    shoe.add(cuff);
    const hand = part(gloveMat, s * 0.52, 0.78, -0.08, 0.132, 0.136, 0.136);
    hand.castShadow = true;
    const thumb = part(gloveMat, -s * 0.52, 0.36, -0.43, 0.42, 0.44, 0.38, hand);
    const bladeSkate = runner.clone();
    bladeSkate.visible = false;
    shoe.add(bladeSkate);
    return { s, shoe, hand, thumb, blade: bladeSkate };
  });

  const kit = gear(model, pivot, limbs[0].hand, limbs[1].hand);
  keepSolid(model);
  const direction = new T.Vector3();

  // Start facing the player. Preserve world heading while the player looks around.
  let yaw = Math.PI - 0.24,
    lastLook = 0,
    tip = 0,
    tipSpeed = 0,
    stride = 0;
  let tilt = 0,
    tiltSpeed = 0,
    bank = 0,
    stop = 0,
    prevSpeed = 0;
  let rollTime = 0,
    dizzy = 0,
    doze = 0,
    mound = 0;
  let strideWeight = 0,
    float = 0,
    swim = 0,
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
  const edge3 = new T.Vector3(),
    flat = new T.Vector3(),
    cross = new T.Vector3(),
    grasp = new T.Vector3(),
    holdBasis = new T.Matrix4(),
    hold = new T.Quaternion();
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
      body.geometry = form === "rock" ? geology : shape;
      body.material = skins[form].mat;
      const pal = scarfPalette[form];
      scarf.scarfMat.color.setHex(pal.cloth);
      scarf.scarfMat.emissive.setHex(pal.cloth).multiplyScalar(0.18);
      gemMat.color.setHex(pal.gem);
      for (let i = 0; i < limbs.length; i++) {
        const { shoe, hand, thumb } = limbs[i];
        shoe.geometry = hand.geometry = form === "rock" ? block : ball;
        shoe.material = form === "base" ? bootMat : hands[form].mat;
        thumb.geometry = hand.geometry;
        hand.material = thumb.material = form === "base" ? gloveMat : hands[form].mat;
        shoe.scale.set(
          form === "rock" ? 0.21 : 0.165,
          form === "rock" ? 0.175 : 0.145,
          form === "rock" ? 0.30 : 0.265,
        );
        hand.scale.setScalar(form === "rock" ? 0.165 : 0.132);
      }
    }
    skins[form].clock.value = hands[form].clock.value = t * (m.reduced ? 0.3 : 1);
    change += dt;
    wisps.visible = form === "air";
    wisps.rotation.y = t * (m.reduced ? 1.2 : 4.8);
    const speed = walking ? m.horizontal.length() : 0;
    const run = Math.min(1, speed / 10);
    const idle = Math.max(0, 1 - speed);
    const grounded = m.grounded;
    const airborne = walking && !grounded;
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
      vy = mix(prev.vy, m.vy, fraction);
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
    if (airborne || m.skid > 0 || !walking || m.sting > 0) dizzy = 0;
    const nap = m.idle > 23 && walking && !m.floating && !m.burrow;
    doze += ((nap ? 1 : 0) - doze) * (1 - Math.exp(-dt * (nap ? 3.5 : 26)));
    if (airborne || !walking) doze = 0;
    const greet = walking && m.idle > 4.2 && m.idle < 6.3 ? Math.sin(((m.idle - 4.2) * PI) / 2.1) ** 2 : 0;
    const balance = walking && m.idle > 10.4 && m.idle < 13.4 ? Math.sin(((m.idle - 10.4) * PI) / 3) ** 2 : 0;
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
    turn.rotation.y += twist;
    pose.yaw = yaw;
    stride += dt * speed * (water ? 1.4 : 1.93);
    const running = grounded && !roll && !m.floating && !m.skimming && !m.skating;
    strideWeight = approach(
      strideWeight,
      running ? Math.min(1, speed / 3) * (1 - mound) : 0,
      running ? 22 : 31,
      dt,
    );
    const walkCycle = strideWeight * (1 - 0.92 * Math.max(0, land)) * (1 - windup);
    float = approach(float, airborne ? 1 : 0, airborne ? 24 : 54, dt);
    swim = approach(swim, water && m.swimming ? 1 : 0, 19, dt);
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
    surgeWeight = approach(surgeWeight, m.dash && m.boost > 0.015 ? 1 : 0, 26, dt);
    const lunge = Math.max(diveWeight, surgeWeight);
    strike = approach(strike, slam ? 1 : 0, 35, dt);
    reach = approach(reach, airborne && !slam ? clamp(vy * 0.06 + 0.2, 0, 0.49) : 0, 21, dt);
    flutter = approach(
      flutter,
      airborne && !slam && !m.swimming ? T.MathUtils.smoothstep(-vy, 6.4, 9.7) : 0,
      24,
      dt,
    );
    handLag = approach(handLag, land, 28, dt);
    const wave = Math.sin(stride),
      phase = Math.cos(stride * 2);
    const breath = Math.sin(t * 3.1) * 0.02 * idle;
    if (grounded && speed < prevSpeed && !roll && !m.skid)
      stop = Math.min(0.37, stop + (prevSpeed - speed) * 0.044);
    stop *= Math.exp(-dt * 11.8);
    prevSpeed = speed;
    const hurry = m.skid > 0 ? -0.36 : run * 0.22 + stop;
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
      ? mix(mix(hurry, 0.07 + run * 0.77 - clamp(vy * 0.075, -0.45, 0.51), swim), 0.53, lunge) +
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
      tilt * 0.75 +
        0.104 * phase * walkCycle -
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
    // Dynamic scarf & ponytail flutter in wind and sprint.
    const flutterAmt = (0.28 + run * 0.65 + (airborne ? 0.45 : 0)) * reduced;
    scarf.tailL.rotation.x = -0.18 - run * 0.35 + Math.sin(t * (3.2 + run * 6.5)) * 0.22 * flutterAmt + tip * 0.55;
    scarf.tailL.rotation.y = -0.20 + bank * 0.75 + Math.cos(t * 2.8) * 0.14 * flutterAmt;
    scarf.tailR.rotation.x = -0.24 - run * 0.28 + Math.cos(t * (3.7 + run * 6.1)) * 0.25 * flutterAmt + tip * 0.5;
    scarf.tailR.rotation.y = 0.24 + bank * 0.68 - Math.sin(t * 3.1) * 0.16 * flutterAmt;
    tailPivot.rotation.x = -run * 0.42 + tip * 0.45 + Math.sin(t * (2.6 + run * 5.2)) * 0.14 * flutterAmt;
    tailPivot.rotation.z = bank * 0.55 + Math.cos(t * 2.1) * 0.08 * flutterAmt;
    headGroup.rotation.z = bank * 0.24 * reduced;
    headGroup.rotation.x = doze * 0.22 + (airborne ? clamp(-vy * 0.03, -0.2, 0.22) : 0);

    crown.visible = m.crown;
    tuft.frame(form, t * (m.reduced ? 0.35 : 1), tip * reduced, bank * reduced, tuck, m.crown);
    kit.dress(m, t, tip * reduced);
    if (m.crown) {
      crown.position.set(0.06 + bank * 0.04 * reduced, 1.73 - tuck * 0.12, -0.02 + tip * 0.16 * reduced);
      crown.rotation.set(tip * 0.35 * reduced, 0, -0.14 + bank * 0.1 * reduced);
    }

    const stretch = airborne ? Math.min(0.293, Math.abs(vy) * 0.028) - 0.043 : 0;
    axial = approach(axial, stretch, 44, dt);
    const bounce = walkCycle * phase * (0.047 + run * 0.055);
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
        (breath - morph + bounce + spring - land * 0.816 - m.crouch * 0.25 + 0.045 * Math.sin(t * 22) * dizzy) -
      doze * 0.28 -
      mound * 0.19;
    const bodyHeight = mix(clamp(hy, 0.27, 1.49), 0.9, tuck);
    const h = mix(bodyHeight, 0.81 - 0.058 * diveWeight, lunge * reduced);
    const w = mix(mix(1 / Math.sqrt(bodyHeight), 1.035, tuck), 0.87, lunge * reduced);
    const depth = mix(w, 1.52, lunge * reduced);
    pivot.scale.set(w, h, depth);
    const targetHover =
      flying && grounded
        ? 0.14 + 0.065 * Math.sin(t * 5)
        : m.skimming
          ? -0.06 + 0.024 * Math.sin(t * 14)
          : water
            ? 0.065 + 0.052 * Math.sin(t * 7)
            : 0;
    hover = approach(hover, targetHover, 22, dt);
    pivot.position.y =
      0.82 * h +
      0.053 * tuck +
      walkCycle * (0.058 + 0.054 * phase) +
      hover * reduced -
      windup * 0.159 * reduced -
      mound * 1.08 +
      0.041 * Math.sin(t * 28) * mound;
    pivot.position.x = -0.22 * balance + 0.074 * edge * reduced;
    pivot.rotation.order = "ZXY";
    pivot.rotation.z = (bank + walkCycle * 0.096 * wave) * reduced;
    pivot.rotation.x =
      -spin - flip - mix(tilt * (1 - tuck) * (1 - Math.max(0, land)), 0.256, lunge) * reduced * (1 - strike);
    if (m.onKite) {
      pivot.position.set(0.089 * m.bank, 0.82 * h, 0);
      pivot.rotation.z = -m.bank * 0.31;
      pivot.rotation.x = -reduced * (0.053 + 0.059 * run);
    }
    face.animate(t, m, run, phase * walkCycle, dizzy, greet, doze);
    const joy = clamp(m.delight * 2.7, 0, 1);
    const skid = clamp(m.skid * 12, 0, 1);
    const toes = float * (1 - strike) * (1 - windup);
    const press = Math.max(0, land);
    for (let i = 0; i < limbs.length; i++) {
      const { s, shoe, hand, blade: bladeSkate } = limbs[i];
      bladeSkate.visible = form === "ice" && m.skating && walking;
      const skate = Math.max(0, -s * pushOff);
      const step = wave * s * walkCycle;
      const swimKick = swim * Math.sin(t * 10) * s * 0.16;
      const lift = s > 0 ? balance * 0.49 : 0;
      const brace = skid * (s > 0 ? 0.34 : -0.13);
      const hello = s > 0 ? greet : 0;
      const kick = toes * (0.092 + 0.086 * s + 0.034 * Math.sin(t * 13) * s);
      const footHeight =
        0.145 +
        Math.max(0, s * Math.cos(stride)) * 0.27 * walkCycle * (1 - skid) +
        kick +
        swimKick +
        lift +
        0.14 * skate +
        (bladeSkate.visible ? 0.048 : 0) +
        0.075 * grip;
      const footDepth =
        -0.04 -
        step * 0.431 * (1 - skid) -
        toes * 0.21 -
        0.31 * doze -
        0.24 * balance -
        brace +
        skim * s * (0.34 * (1 - carve) + 0.446 * edge) +
        0.58 * grip +
        0.273 * flare;
      shoe.position.set(
        s *
          mix(
            mix(0.225 + 0.125 * press + 0.06 * doze + 0.11 * skid + 0.21 * skate, 0.38, tuck),
            0.16,
            diveWeight,
          ),
        mix(mix(footHeight, 0.44, tuck), 0.58, diveWeight),
        mix(mix(mix(footDepth, 0.34, swim), -0.30, tuck), 0.58, diveWeight),
      );
      shoe.rotation.set(
        mix(-0.94 * step * (1 - skid) - toes * 0.52 - doze * 0.44 - 0.48 * skid, 0.75, tuck),
        -s * (0.12 + 0.30 * press + 0.30 * skate),
        0,
      );
      const spread =
        mix(0.54 + 0.045 * run + 0.056 * flutter, 0.78, Math.max(wings, skim)) +
        (0.07 * press - 0.06 * handLag) * reduced;
      const handX = spread - 0.08 * hello + 0.14 * hello * Math.sin(t * 15) - 0.11 * doze;
      const handY =
        0.78 +
        0.19 * Math.abs(step) +
        0.036 * Math.sin(3.1 * t) +
        reach +
        swimKick +
        (0.385 + 0.15 * s * Math.sin(t * 24)) * flutter +
        0.52 * hello +
        0.26 * joy -
        0.28 * doze -
        (0.34 * handLag + 0.14 * windup) * reduced;
      const handZ = -0.14 + step * 0.38 - 0.11 * hello - 0.18 * doze - 0.07 * press;
      hand.position.set(
        s * mix(mix(handX, 0.46, tuck), 0.34, diveWeight),
        mix(mix(handY, 0.84, tuck), 0.65, diveWeight),
        mix(mix(handZ, -0.34, tuck), -0.72, diveWeight),
      );
      const lead = s > 0;
      hand.position.x += s * (0.10 * flare - (lead ? 0.19 : -0.14) * grip);
      hand.position.y +=
        0.12 * s * edge +
        (lead ? 0.68 * gripUp - 0.48 * reach * grip : -0.22 * grip) +
        (lead ? 0.18 : -0.58) * flare;
      hand.position.z += -0.32 * s * edge + (lead ? -0.68 * gripForward : 0.42 * grip) + 0.18 * flare;
      hand.rotation.z =
        s *
        (step * 0.35 +
          0.45 * hello * Math.sin(t * 15) +
          0.32 * reach -
          0.42 * handLag +
          (lead ? 0.436 * grip : -0.219 * grip));
      if (m.onKite) {
        hand.position.set(s * 0.78, 0.96 - 0.42 * s * m.bank + 0.03 * reduced * Math.sin(t * 4.7), 0.18 * s);
        hand.rotation.z = s * 0.212;
        shoe.position.set(s * 0.28, 0.204 + 0.054 * s * m.bank, s * 0.22 - 0.106);
        shoe.rotation.set(0, -0.478, 0);
      }
    }
    const armed = walking && m.armed > 0 && !m.onKite && !m.swimming && !roll && !riding;
    drawn = approach(drawn, armed ? 1 : 0, armed ? 60 : 14, dt);
    swing = approach(swing, slashing && armed ? 1 : 0, slashing ? 60 : 13, dt);
    held.visible = drawn > 0.5;
    hilt.visible = !held.visible;
    if (held.visible) {
      const hand = limbs[1].hand,
        a = cut + twist,
        rise = m.slashKind === 2 ? 0 : -0.3 * Math.sin(cut) * (m.slashKind === 1 ? -1 : 1);
      grasp.set(Math.sin(a * 0.72) * 0.62, 0.92 + rise * 0.35, -Math.cos(a * 0.72) * 0.62);
      hand.position.lerp(grasp, swing);
      if (slashing) edge3.set(Math.sin(a), rise, -Math.cos(a));
      else edge3.set(0.42, -0.3, mix(-0.75, 0.85, run));
      edge3.normalize();
      flat.set(0, 1, 0).addScaledVector(edge3, -edge3.y).normalize();
      cross.crossVectors(edge3, flat);
      hold.setFromRotationMatrix(holdBasis.makeBasis(cross, edge3, flat));
      held.quaternion.slerp(hold, 1 - Math.exp(-dt * (slashing ? 80 : 14)));
      held.position.copy(hand.position);
    }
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

  function perform(pedals: FlightPose | null, beat: BeatPose | null, reduced: boolean, riding: boolean) {
    kit.dig(beat, reduced);
    if (riding) {
      for (let i = 0; i < limbs.length; i++) {
        const { s, hand, shoe } = limbs[i];
        hand.position.set(s * 0.68, 1.28, -0.04);
        shoe.position.z += s * 0.11;
      }
    }
    if (!pedals) return;
    for (let i = 0; i < limbs.length; i++) {
      const { s, hand, shoe } = limbs[i];
      const angle = pedals.crank;
      shoe.position.set(s * 0.24, 0.26 + s * 0.12 * Math.cos(angle), 0.06 + s * 0.12 * Math.sin(angle));
      shoe.rotation.x = s * 0.21 * Math.sin(angle);
      hand.position.set(s * 0.68, 1.12, -0.17);
    }
    if (!reduced) pivot.rotation.z += Math.cos(pedals.crank) * 0.035 * pedals.rpm;
  }
  // @frame-end

  const variants = new T.Group();
  for (const item of [
    new T.Mesh(geology, skins.rock.mat),
    new T.Mesh(block, hands.rock.mat),
    new T.Mesh(ball, hands.water.mat),
    new T.Mesh(ball, hands.air.mat),
    ...face.extra,
    new T.Mesh(shape, skin),
    new T.Mesh(shape, skins.air.mat),
    new T.Mesh(shape, skins.water.mat),
    ...uplands.flatMap((id) => [new T.Mesh(shape, skins[id].mat), new T.Mesh(ball, hands[id].mat)]),
  ]) {
    item.frustumCulled = false;
    variants.add(item);
  }
  actor.add(variants);

  return {
    animate,
    perform,
    grip: limbs[1].hand,
    pose,
    detail(high: boolean) {
      skins.water.solid.value =
        skins.air.solid.value =
        hands.water.solid.value =
        hands.air.solid.value =
          high ? 0 : 1;
    },
    warmup(on: boolean) {
      kit.warmup(on);
      tuft.warmup(on);
      crown.visible = on;
      held.visible = on;
      variants.visible = on;
      wisps.visible = on || last === "air";
    },
  };
}

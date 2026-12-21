import * as T from "three";
import { elementalSkin, windRibbons } from "./elements";
import { Paint } from "./models";
import { crests } from "./crests";
import { uplands } from "./climate";
import { expression } from "./expression";
import { gear, type BeatPose } from "./gear";
import type { FlightPose } from "./glider";
import type { Motion } from "./motion";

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
const cream = 0xffe6ac,
  apricot = 0xff8a3e;
export type Form = "base" | "water" | "air" | "rock" | "forest" | "fire" | "ice" | "star";

// Sweep an elliptical section along a curved spine. The last rings turn over so
// the curl has a round underside, even in silhouette from the back of the camera.
function droplet(sides: number, cuts: number, stone = false) {
  const spine = new T.CatmullRomCurve3(
    [
      // x, y, radius
      [0, 0.2, 0.001],
      [0, 0.225, 0.24],
      [0, 0.33, 0.48],
      [0, 0.54, 0.645],
      [0, 0.8, 0.698],
      [0, 1.02, 0.67],
      [0, 1.25, 0.585],
      [-0.012, 1.46, 0.46],
      [-0.042, 1.63, 0.33],
      [-0.11, 1.77, 0.205],
      [-0.23, 1.86, 0.125],
      [-0.37, 1.88, 0.083],
      [-0.47, 1.83, 0.057],
      [-0.505, 1.754, 0.036],
      [-0.499, 1.73, 0.001],
    ].map(([x, y, r]) => new T.Vector3(x, y, r)),
  );
  const pos: number[] = [],
    colors: number[] = [],
    index: number[] = [];
  const color = new T.Color(),
    top = new T.Color(apricot),
    base = new T.Color(cream);
  for (let j = 0; j <= cuts; j++) {
    const t = j / cuts,
      p = spine.getPoint(t),
      d = spine.getTangent(t);
    const tilt = Math.atan2(-d.x, d.y) * T.MathUtils.smoothstep(t, 0.54, 0.82);
    color.copy(base).lerp(top, T.MathUtils.smoothstep(t, 0.46, 0.85));
    for (let i = 0; i < sides; i++) {
      const a = (2 * PI * (i + (stone && j % 2 ? 0.44 : 0))) / sides;
      const radius = p.z * (stone ? 1 + 0.048 * Math.sin(i * 21.62 + j * 6.71) : 1);
      const x = Math.cos(a) * radius;
      pos.push(p.x + x * Math.cos(tilt), p.y + x * Math.sin(tilt), 0.93 * radius * Math.sin(a));
      colors.push(color.r, color.g, color.b);
      if (j === 0) continue;
      const lo = (j - 1) * sides,
        a0 = lo + i,
        a1 = lo + ((i + 1) % sides);
      index.push(a0, a0 + sides, a1, a1, a0 + sides, a1 + sides);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function soft(color: number) {
  return new T.MeshPhongMaterial({
    color,
    specular: 0x402f22,
    shininess: 17,
    emissive: new T.Color(color).multiplyScalar(0.115),
  });
}

// The summit reward sits at an angle beside the curl. It follows the tip
// spring and stays part of the squash, even on an upside-down roll.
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

export function createDrip(actor: T.Group) {
  // The actor is also the glider mount. Only turn and deform its Drip child.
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
  const geology = droplet(13, 18, true);
  const block = new T.DodecahedronGeometry();
  const wisps = windRibbons(model);
  const crown = sunCrown(),
    tuft = crests(model);
  model.add(crown);
  let last: Form = "base",
    change = 10;
  const shape = droplet(32, 42);
  const body = new T.Mesh<T.BufferGeometry, T.Material>(shape, skin);
  body.castShadow = true;
  model.add(body);
  const ball = new T.SphereGeometry(1, 14, 10);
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
  const foot = soft(apricot),
    palm = soft(cream);
  const face = expression(model, ball);
  const runner = new Paint()
    .add("tile", 0x95edff, 0, -0.89, -0.022, 0.592, 0.46, 2.014)
    .add("plume", 0xe1ffff, 0, -0.651, -1.001, 0.24, 0.541, 0.258, -0.525)
    .add("tile", 0x5287d6, 0, -1.165, 0, 0.346, 0.157, 1.988)
    .bake("satin");
  const limbs = [-1, 1].map((s) => {
    const shoe = part(foot, s * 0.305, 0.165, -0.06, 0.228, 0.165, 0.318);
    shoe.castShadow = true;
    const hand = part(palm, s * 0.714, 0.83, -0.11, 0.158, 0.167, 0.164);
    hand.castShadow = true;
    const thumb = part(palm, -s * 0.52, 0.39, -0.43, 0.46, 0.48, 0.42, hand);
    const blade = runner.clone();
    blade.visible = false;
    shoe.add(blade);
    return { s, shoe, hand, thumb, blade };
  });
  const basePos = shape.getAttribute("position"),
    rest = basePos.array.slice();
  const kit = gear(model, pivot, limbs[0].hand, limbs[1].hand);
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
      for (let i = 0; i < limbs.length; i++) {
        const { shoe, hand, thumb } = limbs[i];
        shoe.geometry = hand.geometry = form === "rock" ? block : ball;
        shoe.material = form === "base" ? foot : hands[form].mat;
        thumb.geometry = hand.geometry;
        hand.material = thumb.material = form === "base" ? palm : hands[form].mat;
        shoe.scale.set(
          form === "rock" ? 0.278 : 0.229,
          form === "rock" ? 0.194 : 0.165,
          form === "rock" ? 0.358 : 0.318,
        );
        hand.scale.setScalar(form === "rock" ? 0.199 : 0.16);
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
    if (speed > 0.35) direction.copy(m.horizontal).normalize();
    if (!walking) {
      direction.copy(forward);
      yaw = 0;
    } else if (direction.lengthSq() > 0.05) {
      const goal = Math.atan2(-direction.dot(right), direction.dot(forward));
      const delta = Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw));
      yaw += delta * (1 - Math.exp(-dt * (speed > 1 ? 23 : 15)));
      lastLook = delta;
    } else lastLook = 0;
    turn.rotation.z = m.onKite ? m.bank : 0;
    turn.rotation.x = m.onKite ? m.kitePitch : 0;
    turn.rotation.y = yaw + reduced * (shake * 0.37 + Math.sin(t * 8) * dizzy * 0.13);
    pose.yaw = yaw;
    stride += dt * speed * (water ? 1.4 : 1.93);
    // The limbs track overlapping poses. Grip the floor faster than the
    // palms can swing down, and fold into a dive before stretching forward.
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
    // Keep a hand on the line and let the heels trail the pull. On release,
    // the fingers and the tip finish travelling after the body lets go.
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
    const breath = Math.sin(t * 3.4) * 0.023 * idle;
    // Plant the feet first at a stop. The belly and the tip catch up in turn.
    if (grounded && speed < prevSpeed && !roll && !m.skid)
      stop = Math.min(0.37, stop + (prevSpeed - speed) * 0.044);
    stop *= Math.exp(-dt * 11.8);
    prevSpeed = speed;
    const hurry = m.skid > 0 ? -0.36 : run * 0.22 + stop;
    // Secondary motion is spring damped, with weight following the feet.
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
    // Substep the springs before a long frame can flip the tilt.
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
    crown.visible = m.crown;
    tuft.frame(form, t * (m.reduced ? 0.35 : 1), tip * reduced, bank * reduced, tuck, m.crown);
    kit.dress(m, t, tip * reduced);
    if (m.crown) {
      crown.position.set(0.228 + bank * 0.048 * reduced, 1.626 - tuck * 0.132, 0.013 + tip * 0.29 * reduced);
      crown.rotation.set(tip * 0.51 * reduced, 0, -0.347 + bank * 0.11 * reduced);
    }
    for (let i = 0; i < basePos.count; i++) {
      const y = rest[3 * i + 1];
      if (y < 1.24) continue;
      const weight = (y - 1.24) * (y - 1.24) * 2;
      const fold = tuck * 0.34 + doze * 0.17 + Math.max(0, handLag) * 0.103;
      basePos.setXYZ(
        i,
        rest[3 * i] + weight * (bank * 0.39 * reduced + breath + fold * 0.75),
        y - weight * (tip * tip * 0.32 + fold),
        rest[3 * i + 2] + weight * (tip * reduced + fold * 0.43),
      );
    }
    basePos.needsUpdate = true;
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
    // Preserve apparent volume during a squash. Stretch along the direction
    // of travel in a dive. Leaving a dash eases back to the current air pose.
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
      // Plant both feet on the board, dip into the bank and counterbalance
      // with the outside arm. The sail pivots about the same two axes.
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
      const { s, shoe, hand, blade } = limbs[i];
      blade.visible = form === "ice" && m.skating && walking;
      // Glide on one foot while the other blade lifts and recovers.
      const skate = Math.max(0, -s * pushOff);
      const step = wave * s * walkCycle;
      const swimKick = swim * Math.sin(t * 10) * s * 0.16;
      const lift = s > 0 ? balance * 0.49 : 0;
      const brace = skid * (s > 0 ? 0.34 : -0.13);
      const hello = s > 0 ? greet : 0;
      const kick = toes * (0.092 + 0.086 * s + 0.034 * Math.sin(t * 13) * s);
      const footHeight =
        0.165 +
        Math.max(0, s * Math.cos(stride)) * 0.27 * walkCycle * (1 - skid) +
        kick +
        swimKick +
        lift +
        0.14 * skate +
        (blade.visible ? 0.048 : 0) +
        0.075 * grip;
      const footDepth =
        -0.064 -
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
            mix(0.303 + 0.155 * press + 0.079 * doze + 0.135 * skid + 0.235 * skate, 0.46, tuck),
            0.19,
            diveWeight,
          ),
        mix(mix(footHeight, 0.47, tuck), 0.61, diveWeight),
        mix(mix(mix(footDepth, 0.38, swim), -0.34, tuck), 0.63, diveWeight),
      );
      shoe.rotation.set(
        mix(-0.94 * step * (1 - skid) - toes * 0.52 - doze * 0.44 - 0.48 * skid, 0.75, tuck),
        -s * (0.14 + 0.34 * press + 0.328 * skate),
        0,
      );
      const spread =
        mix(0.76 + 0.046 * run + 0.056 * flutter, 0.93, Math.max(wings, skim)) +
        (0.084 * press - 0.072 * handLag) * reduced;
      const handX = spread - 0.11 * hello + 0.15 * hello * Math.sin(t * 15) - 0.14 * doze;
      const handY =
        0.824 +
        0.194 * Math.abs(step) +
        0.038 * Math.sin(3.4 * t) +
        reach +
        swimKick +
        (0.385 + 0.15 * s * Math.sin(t * 24)) * flutter +
        0.54 * hello +
        0.27 * joy -
        0.31 * doze -
        (0.378 * handLag + 0.15 * windup) * reduced;
      const handZ = -0.19 + step * 0.407 - 0.12 * hello - 0.22 * doze - 0.084 * press;
      hand.position.set(
        s * mix(mix(handX, 0.52, tuck), 0.37, diveWeight),
        mix(mix(handY, 0.88, tuck), 0.65, diveWeight),
        mix(mix(handZ, -0.38, tuck), -0.75, diveWeight),
      );
      const lead = s > 0;
      hand.position.x += s * (0.113 * flare - (lead ? 0.201 : -0.144) * grip);
      hand.position.y +=
        0.129 * s * edge +
        (lead ? 0.709 * gripUp - 0.51 * reach * grip : -0.24 * grip) +
        (lead ? 0.185 : -0.624) * flare;
      hand.position.z += -0.346 * s * edge + (lead ? -0.714 * gripForward : 0.447 * grip) + 0.18 * flare;
      hand.rotation.z =
        s *
        (step * 0.35 +
          0.45 * hello * Math.sin(t * 15) +
          0.32 * reach -
          0.42 * handLag +
          (lead ? 0.436 * grip : -0.219 * grip));
      if (m.onKite) {
        hand.position.set(s * 0.871, 0.982 - 0.467 * s * m.bank + 0.03 * reduced * Math.sin(t * 4.7), 0.204 * s);
        hand.rotation.z = s * 0.212;
        shoe.position.set(s * 0.322, 0.204 + 0.054 * s * m.bank, s * 0.231 - 0.106);
        shoe.rotation.set(0, -0.478, 0);
      }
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
  // Feet follow the crank and hands stay at the handles. The race and the
  // dig still own their timing. These gestures have no effect on scoring.
  function perform(pedals: FlightPose | null, beat: BeatPose | null, reduced: boolean, riding: boolean) {
    kit.dig(beat, reduced);
    if (riding) {
      for (let i = 0; i < limbs.length; i++) {
        const { s, hand, shoe } = limbs[i];
        hand.position.set(s * 0.729, 1.32, -0.04);
        shoe.position.z += s * 0.11;
      }
    }
    if (!pedals) return;
    for (let i = 0; i < limbs.length; i++) {
      const { s, hand, shoe } = limbs[i];
      const angle = pedals.crank;
      shoe.position.set(s * 0.305, 0.273 + s * 0.125 * Math.cos(angle), 0.064 + s * 0.125 * Math.sin(angle));
      shoe.rotation.x = s * 0.21 * Math.sin(angle);
      hand.position.set(s * 0.764, 1.17, -0.19);
    }
    if (!reduced) pivot.rotation.z += Math.cos(pedals.crank) * 0.035 * pedals.rpm;
  }
  // @frame-end
  // Include the variant geometry in the existing warm-up render.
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
      variants.visible = on;
      wisps.visible = on || last === "air";
    },
  };
}

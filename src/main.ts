import { Chase, followDistance, travelAngle, cameraLead } from "./chase";
import { habitats, wildSpots } from "./habitats";
import { shoals } from "./shoals";
import { sightTarget } from "./models";
import { villageWalls } from "./neighborhoods";
import { createAdventure } from "./adventure";
import { createEffects } from "./effects";
import { Motion, type Area, type Controls } from "./motion";
import { createDrip } from "./drip";
import { createControls } from "./controls";
import * as T from "three";
import { climateAt, landscape, height, R, shelfFloor } from "./world";
import { createMeadowGrass } from "./meadowGrass";
import { CONFIG } from "./config";
import { createSky, type Player } from "./sky";
import { solids } from "./solids";
import { createSkyFx } from "./skyfx";
import { audioState, hushTheme, musicPcm, seaLevel, prepareChimes, outsideSound, windLevel } from "./audio";
import { MOLE } from "./moleconfig";
import { createMole } from "./mole";
import { createGuardians } from "./guardian";
import { GUARDIAN } from "./guardianconfig";
import { clearings } from "./atlas";
import { title } from "./title";
import { vista } from "./vista";
import { createInk } from "./ink";
import { faults, setAdrift } from "./faults";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.05, 650);
const arrival = document.getElementById("arrival");
function createRenderer() {
  try {
    return new T.WebGLRenderer();
  } catch (error) {
    const reason = arrival?.querySelector("span");
    if (reason)
      reason.textContent = "PassThePlanet needs WebGL 2. Enable hardware acceleration or try a different browser.";
    throw error;
  }
}
const renderer = createRenderer();
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
// PCFSoftShadowMap ignores shadow.radius, so use the filter that honours it.
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = T.SRGBColorSpace;
// The ink pass smooths its own frame, so the page needs no antialiasing.
const ink = createInk(renderer);
let detail = true;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, detail ? CONFIG.maxPixelRatio : 0.85));
  renderer.setSize(innerWidth, innerHeight);
  ink.resize(detail);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
onresize = resize;
resize();
const planet = landscape(scene);
const meadowGrass = createMeadowGrass(scene);
const formations = wildSpots();
const farShore = habitats(scene, formations);
const shoalFrame = shoals(scene, formations);
const sun = new T.DirectionalLight(0xfff0cc, 2.35),
  fill = new T.HemisphereLight(0xd9f2ff, 0x5c9b8a, 1.38);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -26,
  right: 26,
  top: 26,
  bottom: -26,
  near: 0.5,
  far: 130,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.04;
sun.shadow.radius = 2.6;
scene.add(sun, sun.target, fill);
const sky_ = new T.Color();
const seaFill = new T.Color(0x88f0f6),
  seaBounce = new T.Color(0x2d6aa6);
scene.background = sky_;
scene.fog = new T.FogExp2(sky_, 0.006);
const actor = new T.Group();
scene.add(actor);
const motion = new Motion();
const drip = createDrip(actor);
const above_ = scene.children.length,
  effects = createEffects(scene),
  sparks = scene.children.slice(above_);
const controls = createControls(renderer.domElement);
const up = new T.Vector3(0, 1, 0),
  forward = new T.Vector3(0, 0, -1),
  right = new T.Vector3();
let pitch = 0.245;
const P: Player = { up, forward, altitude: height(up), velocity: 0 };
const below_ = scene.children.length;
const sky = CONFIG.skyEnabled ? createSky(scene, actor, P) : null;
const fx = sky ? createSkyFx(scene, camera) : null,
  aloft = scene.children.slice(below_);
const mole = MOLE.enabled
  ? createMole(scene, actor, P, camera, { sun, fill, bg: sky_, fog: scene.fog as T.FogExp2 })
  : null;
if (mole) controls.onActivity(mole.activityKey);
let time = 0,
  acc = 0,
  paused = false,
  steps = 0;
const params = new URLSearchParams(location.search);
// Logic speed multiplier for tests only (?speed=4).
const gameSpeed = Math.max(1, Number(params.get("speed")) || 1);
// Guardians (src/guardian.ts). Test flags: ?gday=N seconds per day, ?gglide=N glide seconds,
// ?gmutate moves them even when seen (the monitor must catch it), ?noguardians for perf baselines,
// ?gquarrel=N starts a quarrel N game seconds after load, ?nopeace turns quarrels off.
// Accelerated tests and scripted races must never read or replace a
// player's world. Positions belong to this browser, like village records.
const headsKey = "planet.guardians.v1";
const rememberHeads = !["bot", "speed", "gday", "gglide", "gmutate", "gquarrel", "nopeace", "noguardians"].some(
  (flag) => params.has(flag),
);
function readHeads() {
  if (!rememberHeads) return;
  try {
    return JSON.parse(localStorage.getItem(headsKey) || "null");
  } catch {
    return;
  }
}
function saveHeads() {
  if (!rememberHeads || !guardians) return;
  try {
    localStorage.setItem(headsKey, JSON.stringify(guardians.positions()));
  } catch {
    // Browsers that block storage still support a whole play session.
  }
}
const guardians =
  GUARDIAN.enabled && !params.has("noguardians")
    ? createGuardians(scene, camera, {
        dayLength: Number(params.get("gday")) || GUARDIAN.dayLength,
        glideTime: Number(params.get("gglide")) || GUARDIAN.glideTime,
        mutate: params.has("gmutate"),
        quarrelAt: params.has("gquarrel") ? Number(params.get("gquarrel")) || 0 : -1,
        peace: !params.has("nopeace"),
        clearings,
        positions: readHeads(),
      })
    : null;
// Waiting at the clam, dials or a remote shrine advances only the light.
// A new destination can ask for a different hour while the sky is turning.
let sunOffset = 0,
  waitTime = 0,
  waitFrom = 0,
  waitTo = 0,
  waitAim = 0;
function waitForMoon(sun?: boolean) {
  const aim = sun === undefined ? Math.PI * 1.24 : Math.atan2(up.y, up.x) + (sun ? 0 : Math.PI);
  if (waitTime > 0 && Math.cos(aim - waitAim) > 0.995) return;
  const phase = ((time * Math.PI) / 180 + 0.85 + sunOffset) % (Math.PI * 2);
  waitFrom = sunOffset;
  waitAim = aim;
  waitTo = waitFrom + ((aim - phase + Math.PI * 4) % (Math.PI * 2));
  waitTime = 1.75;
}
const adventure = createAdventure(
  scene,
  camera,
  P,
  motion,
  controls,
  effects,
  sky,
  mole,
  (high) => {
    if (detail === high) return;
    detail = high;
    renderer.shadowMap.enabled = high;
    resize();
  },
  waitForMoon,
  guardians,
  formations,
  // Scripted pilots fly their routes over a quiet planet.
  !["bot", "molebot", "speed"].some((k) => params.has(k)),
  meadowGrass.bed,
);
const { core, cataclysm, weaving, farewell, crossing } = adventure;
planet.obstacles.join(adventure.obstacles);
planet.obstacles.join(core.stones);
planet.obstacles.join(solids(scene, planet.obstacles));
meadowGrass.avoid([planet.obstacles]);
farewell.heed(planet.obstacles);
const barriers = { meadow: planet.obstacles, core: core.walls, ...villageWalls() };
const clock = new T.Clock();
const move = new T.Vector3(),
  tmp = new T.Vector3(),
  focus = new T.Vector3(),
  // The middle of what is lit and grown. It is Caelumbra, except on the last flight.
  place = new T.Vector3(),
  basis = new T.Matrix4(),
  night = new T.Color(0x243257),
  noon = new T.Color(0x82dafa);
const input = { x: 0, y: 0, beat: false, pedal: 0, skip: false, talk: false, buy: -1 };
// A scripted journey owns all its inputs. A key used to enable audio
// during a ride must never start a roll or a special move.
const scripted: Controls = {
  jump: false,
  held: false,
  run: false,
  action: false,
  actionHeld: false,
  down: false,
  downHeld: false,
  pulse: false,
};
// What the controls say while the ground has her on her knees.
const helpless: Controls = { ...scripted };
let camY = P.altitude,
  walking = true,
  padHints = false;
const lead = new T.Vector3(),
  chase = new Chase();
const lastUp = up.clone(),
  lastForward = forward.clone(),
  drawUp = up.clone(),
  drawForward = forward.clone();
let lastAltitude = P.altitude,
  lastPitch = pitch;
let skyView = 0;
let tilt = 0,
  sharp = 0.45;
let spring = 0,
  springSpeed = 0;
function region(): Area {
  if (motion.area === "core") return "core";
  return mole?.active() ? "cave" : sky?.mode === "city" ? "sky" : "meadow";
}
function context() {
  if (adventure.journal.active) return "menu";
  if (mole?.active()) {
    const m = mole.mode;
    if (m === "cavern" || m === "ready" || m === "result" || m === "dig" || m === "talk" || m === "shop") return m;
    return "other";
  }
  if (sky?.inShop) return "skyshop";
  if (sky?.talking) return "skytalk";
  return sky && !sky.walking() ? "fly" : "explore";
}
motion.reset(P, region());
// @frame-begin
function step(dt: number) {
  lastUp.copy(up);
  lastForward.copy(forward);
  lastAltitude = P.altitude;
  lastPitch = pitch;
  // The sky is falling. Caelumbra waits until the lens comes back.
  if (cataclysm.active) {
    if (controls.sample().jump || controls.skip) cataclysm.press();
    motion.horizontal.set(0, 0, 0);
    motion.impact = motion.previous.impact = cataclysm.crouch;
    controls.flush();
    if (guardians) guardians.step(dt);
    steps++;
    return;
  }
  // Nymara is raising a bridge. Caelumbra stands and watches.
  if (weaving.active) {
    if (controls.sample().jump || controls.skip) weaving.press();
    motion.horizontal.set(0, 0, 0);
    controls.flush();
    if (guardians) guardians.step(dt);
    steps++;
    return;
  }
  // The last flight. She stays by the ring while her place goes round the planet.
  if (farewell.active) {
    if (controls.sample().jump || controls.skip) farewell.press();
    motion.horizontal.set(0, 0, 0);
    farewell.step();
    controls.flush();
    steps++;
    return;
  }
  const mb = mole && mole.bot ? mole.bot() : null;
  const sb = !mb && sky && sky.bot ? sky.bot() : null;
  const b = mb || sb;
  const under = !!mole && mole.active();
  // The racing and digging pilots run the long outdoor approach. Keep
  // village footwork at walking pace, especially on the narrow mine ledges.
  if (b) scripted.run = !under && (!sky || sky.mode === "ground");
  if (!b && walking) motion.totter(dt);
  const down = !b && motion.kneeling;
  const c = b ? scripted : down ? helpless : controls.sample();
  input.x = b ? b.x : down ? 0 : controls.x;
  input.y = b ? b.y : down ? 0 : controls.y;
  input.beat = b ? b.beat : c.jump;
  input.pedal = sb ? sb.pedal : mb ? 0 : c.held ? 1 : 0;
  input.skip = sb ? sb.skip : mb ? false : controls.skip;
  input.talk = sb ? sb.talk : mb ? false : controls.talk;
  input.buy = sb ? sb.buy : mb ? -1 : controls.buy;
  const here = region();
  const reading = !!sky?.talking || mole?.mode === "talk" || mole?.mode === "shop";
  const free = under ? !!mole?.walking() || (reading && !b) : !sky || sky.walking();
  // A villager or shop owns input until its dialogue closes. Keep the
  // current pose and velocity, including a jump interrupted by a conversation.
  const conversing = reading && !b;
  if (free && !conversing) {
    if (!walking || motion.area !== here) motion.reset(P, here);
    if (!b) {
      adventure.before(here);
      if (!motion.onKite) forward.applyAxisAngle(up, controls.yaw);
      pitch = T.MathUtils.clamp(pitch + controls.pitch, -1.05, 1.28);
      if (!motion.swimming && pitch < -0.08) pitch = Math.min(-0.08, pitch + dt * 3.8);
    }
    if (motion.onKite) {
      adventure.ride.step(dt, c, input.x, input.y, controls.yaw, controls.pitch);
    } else {
      right.crossVectors(forward, up);
      move
        .copy(forward)
        .multiplyScalar(T.MathUtils.clamp(input.y, -1, 1))
        .addScaledVector(right, T.MathUtils.clamp(input.x, -1, 1))
        .clampLength(0, 1);
      const terrain =
        here === "meadow"
          ? crossing.terrain(up, P.altitude, shelfFloor(up, P.altitude, height(up), adventure.lightBridge))
          : here === "core"
            ? core.level
            : 0;
      motion.begin(dt, P, move, c, planet.obstacles.support(up, P.altitude, terrain));
      if (here === "core") core.clampWalk(up);
      else if (under) mole.clampWalk(up);
      else if (sky) sky.clampWalk(up);
      const roof = barriers[here].contact(up, P.altitude, motion.horizontal);
      if (guardians && !under && here !== "core" && (!sky || sky.mode === "ground")) guardians.collide(up);
      if (here === "meadow" && !b) crossing.fence(P, motion);
      forward.projectOnPlane(up).normalize();
      const h = here === "meadow" ? height(up) : 0;
      const floor = here === "core" ? core.level : under ? mole.floor(up) : here === "sky" && sky ? sky.floor(up) : motion.seaFloor(h, c);
      const level = Math.max(
        roof,
        here === "meadow" ? shelfFloor(up, P.altitude, floor, adventure.lightBridge) : floor,
      );
      motion.finish(dt, P, here === "meadow" && !b ? crossing.floor(up, P.altitude, adventure.landing(level)) : level);
      if (here === "meadow" && !b && crossing.settle(dt, P, motion)) adventure.caught();
    }
    if (motion.justLanded > 6 && !motion.reduced && !motion.floating)
      springSpeed = -Math.min(2.8, (motion.justLanded - 6) * 0.17);
    if (motion.felled && !motion.reduced) springSpeed = -2.6;
    springSpeed += (-169 * spring - 17 * springSpeed) * dt;
    spring += springSpeed * dt;
  } else if (!free && walking) motion.reset(P, here);
  const explore = free && !conversing && !b;
  if (adventure.step(dt, here, explore, input.talk)) input.talk = false;
  else if (explore && under && input.talk) mole?.activityKey("KeyE", true);
  effects.step(dt, motion, P, free && !conversing);
  walking = free;
  controls.flush();
  if (guardians) guardians.step(dt);
  if (mole) {
    mole.step(dt);
    if (mole.bot) mole.check();
  }
  if (sky) {
    sky.step(dt, input);
    if (sky.bot) sky.check();
  }
  steps++;
}
function frame(dt: number, establishing = false) {
  if (!establishing) controls.poll(context(), dt);
  if ((controls.device === "pad") !== padHints) {
    padHints = controls.device === "pad";
    sky?.showGamepad(padHints);
    mole?.showGamepad(padHints);
  }
  if (adventure.journal.active || adventure.wheel.active) {
    seaLevel(0);
    outsideSound(null);
    windLevel(0);
    return;
  }
  time += dt;
  acc += dt * gameSpeed;
  let n = 0;
  while (acc >= CONFIG.logicStep && n < CONFIG.maxStepsPerFrame * gameSpeed) {
    step(CONFIG.logicStep);
    if (adventure.journal.active) {
      acc = 0;
      break;
    }
    acc -= CONFIG.logicStep;
    n++;
  }
  if (n >= CONFIG.maxStepsPerFrame * gameSpeed) acc = 0;
  // Draw between fixed steps at any refresh rate. A warp, respawn or
  // carriage takes its authored transform immediately.
  const continuous =
    walking &&
    lastUp.distanceToSquared(up) < 0.000021 &&
    Math.abs(lastAltitude - P.altitude) < 0.89 &&
    lastForward.dot(forward) > 0.4;
  const blend = continuous ? T.MathUtils.clamp(acc / CONFIG.logicStep, 0, 1) : 1;
  // On a bridge the ground beneath is changing from one land's to the next.
  if (!cataclysm.active && walking && region() === "meadow") {
    const poise = T.MathUtils.lerp(crossing.lastPoise, crossing.poise, blend);
    camY += faults.poise.value - poise;
    faults.poise.value = poise;
  }
  const y = T.MathUtils.lerp(lastAltitude, P.altitude, blend);
  skyView += ((motion.onKite ? 1 : 0) - skyView) * (1 - Math.exp(-dt * 5.8));
  const overlook = motion.reduced ? 0 : adventure.ride.overlook;
  const orbit = Math.min(1.28, T.MathUtils.lerp(lastPitch, pitch, blend) + skyView * (0.31 + overlook));
  drawUp.lerpVectors(lastUp, up, blend).normalize();
  drawForward.lerpVectors(lastForward, forward, blend).projectOnPlane(drawUp).normalize();
  right.crossVectors(drawForward, drawUp);
  place.copy(drawUp).multiplyScalar(R + y);
  actor.position.copy(place);
  basis.makeBasis(right, drawUp, tmp.copy(drawForward).negate());
  actor.quaternion.setFromRotationMatrix(basis);
  if (sky) {
    actor.rotateX(sky.pitch());
    actor.rotateZ(-sky.bank());
  }
  if (cataclysm.active) cataclysm.pose(actor, drawUp, drawForward);
  if (farewell.active) farewell.stand(actor, right, drawForward);
  if (!sky?.talking && mole?.mode !== "talk" && mole?.mode !== "shop")
    drip.animate(time, dt, motion, right, drawForward, walking, blend);
  if (farewell.active) effects.frame(motion, farewell.home, farewell.altitude, walking, drip.grip);
  else effects.frame(motion, drawUp, y, walking, drip.grip);
  // Everything on the surface is out of sight from the cave and the core.
  const buried = !!mole?.underground() || motion.area === "core";
  if (sky) sky.frame(time, P, motion.reduced, buried);
  const smoothing = 1 - Math.exp(-dt * (motion.grounded ? 15 : 6));
  if (!continuous || Math.abs(camY - y) > 5) {
    camY = y;
    spring = springSpeed = 0;
    lead.set(0, 0, 0);
  }
  camY += T.MathUtils.clamp(y - camY, -2, 2) * smoothing;
  camY = T.MathUtils.clamp(camY, y - 0.87, y + 0.85);
  lead.lerp(tmp.copy(motion.horizontal).multiplyScalar(motion.reduced ? 0 : cameraLead), 1 - Math.exp(-dt * 6));
  focus
    .copy(drawUp)
    .multiplyScalar(R + camY + 1.24 - 0.45 * T.MathUtils.smoothstep(motion.knee, 0, 1) + spring)
    .add(lead);
  if (
    !(mole && mole.cameraFor(camera, focus, orbit, drawUp, drawForward)) &&
    (!sky || !sky.cameraFor(camera, actor.position))
  ) {
    const boom = followDistance(camera.aspect, motion.reduced ? 0 : lead.length()) + 2.2 * skyView;
    chase.follow(camera, focus, drawUp, drawForward, orbit, boom, y, motion.area === "meadow", !continuous, dt);
    // The ground shakes the lens. The worst of it throws Caelumbra too: see topple.
    const quake = motion.reduced ? 0 : adventure.quake;
    if (quake > 0.002) {
      camera.position.addScaledVector(drawUp, Math.sin(time * 47 + 0.6) * 0.03 * quake);
      camera.rotateX(Math.sin(time * 43) * 0.0075 * quake);
      camera.rotateY(Math.sin(time * 37 + 1.3) * 0.006 * quake);
      camera.rotateZ(Math.sin(time * 31 + 2.1) * 0.009 * quake);
    }
  }
  let above = 0;
  if (cataclysm.active) {
    cataclysm.shoot(camera, dt, time, drawUp, drawForward, y);
    cataclysm.carry(actor, drawUp);
    above = cataclysm.height;
    // Trade depth close to the lens for a view of the whole planet.
    camera.near = cataclysm.active ? T.MathUtils.clamp(above * 0.02, 0.05, 8) : 0.05;
    camera.far = above > 1 ? 2600 : 650;
    camera.updateProjectionMatrix();
  }
  if (weaving.active) weaving.shoot(camera, dt, time);
  if (farewell.active) farewell.shoot(camera, dt);
  const zenith = above > 0 ? cataclysm.skyUp : up,
    space = above > 0 ? cataclysm.space : 0;
  if (sky && fx)
    fx.update(
      dt,
      sky.fx(),
      walking && !motion.reduced ? travelAngle(motion.horizontal.length()) : 0,
      motion.onKite ? 0.173 + adventure.ride.speed * 0.012 : 0,
    );
  if (guardians) guardians.frame();
  if (waitTime > 0) {
    waitTime = Math.max(0, waitTime - dt);
    sunOffset = T.MathUtils.lerp(waitFrom, waitTo, T.MathUtils.smootherstep(1.75 - waitTime, 0, 1.75));
  }
  const phase = (time * Math.PI) / 180 + 0.85 + sunOffset;
  sun.position.set(48 * Math.cos(phase), 48 * Math.sin(phase), 25).add(place);
  if (above > 0) cataclysm.daylight(sun.position, place);
  if (farewell.active) farewell.daylight(sun.position, place);
  sun.target.position.copy(place);
  const day = T.MathUtils.smoothstep(tmp.copy(sun.position).sub(place).normalize().dot(zenith), -0.3, 0.45);
  const depth = motion.area === "meadow" && walking ? Math.max(0, R - camera.position.length()) : 0;
  seaLevel(depth);
  outsideSound(walking && region() === "meadow" ? climateAt(drawUp) : null, day, depth);
  sun.intensity = day * 2.45 * (1 - 0.5 * space);
  fill.intensity = (0.78 + day * 0.72) * (1 - 0.6 * space);
  sky_.copy(night).lerp(noon, day);
  planet.update(time, day, camera, zenith, sun.position, depth, buried, scene.fog as T.FogExp2, motion.reduced, space);
  // The air is a thin skin, so it clears as the lens climbs out of it.
  if (above > 0) (scene.fog as T.FogExp2).density /= 1 + above / 22;
  // From up there she can see further.
  if (farewell.active) (scene.fog as T.FogExp2).density *= 0.6;
  meadowGrass.update(time, !buried && depth < 0.4, detail, motion.reduced, place);
  farShore(camera, !buried, depth > 0.67, detail);
  shoalFrame(
    dt,
    time,
    place,
    drawUp,
    camera.position,
    walking && region() === "meadow",
    detail,
    motion.reduced,
  );
  if (depth > 0) sky_.copy((scene.fog as T.FogExp2).color);
  // Hemisphere light follows the local sky, even at the antipode.
  fill.position.copy(zenith);
  if (motion.area === "core") core.light(sun, fill, sky_, scene.fog as T.FogExp2, actor.position);
  else if (!buried) {
    const wet = T.MathUtils.smoothstep(depth, 0, 0.67);
    fill.color.setHex(0xfffbff).lerp(seaFill, wet);
    fill.groundColor.copy(planet.localLight.ground).lerp(seaBounce, wet);
    sun.color.copy(planet.localLight.sunlight);
  } else sun.color.setHex(0xffefd2);
  if (mole) mole.frame(time, dt);
  drip.perform(sky?.pedals ?? null, mole?.beat ?? null, motion.reduced, !!sky?.riding);
  adventure.frame(dt, day, camera.position, actor.position, drawForward, establishing);
  // Nothing below the ground knows that the lands have moved.
  if (buried) faults.gape.value = 0;
  if (walking && !weaving.active && !farewell.active) {
    camera.updateMatrixWorld();
    sightTarget.value.copy(actor.position).addScaledVector(drawUp, 0.83).applyMatrix4(camera.matrixWorldInverse);
  } else sightTarget.value.set(0, 0, 0);
  // The lens settles after a cut and follows Caelumbra up and down the page. Light
  // graphics leaves it out.
  const shown = sightTarget.value;
  // From the sky the whole page is the picture, so it is left out there too.
  tilt += ((detail && above < 12 && !weaving.active ? (farewell.active ? 0.35 : walking ? 1 : 0.5) : 0) - tilt) * (1 - Math.exp(-dt * (above < 12 ? 2.5 : 6)));
  const level =
    walking && above === 0 && shown.z < -0.5
      ? T.MathUtils.clamp(0.5 - (0.5 * shown.y) / (shown.z * Math.tan((camera.fov * Math.PI) / 360)), 0.32, 0.62)
      : 0.5;
  sharp += (level - sharp) * (1 - Math.exp(-dt * 6));
  ink.render(scene, camera, tilt, sharp);
}
// @frame-end
function loop() {
  const dt = Math.min(clock.getDelta(), CONFIG.maxFrameDelta);
  if (paused) return;
  try {
    if (opening) {
      if (opening()) return;
      opening = null;
    }
    frame(dt);
  } catch (err) {
    renderer.setAnimationLoop(null);
    document.body.insertAdjacentHTML("beforeend", '<div id="err">Something went wrong. Reload the page.</div>');
    console.error(err);
  }
}
// Load-time warm-up: draw the whole planet, city, rings and racers once from far away so every
// shader compiles and every geometry uploads before play, not on first sight mid-race.
function warmUp() {
  const far = new T.PerspectiveCamera(60, 1, 1, 4000);
  far.position.set(0, 300, 1400);
  far.lookAt(0, 0, 0);
  planet.warmup();
  meadowGrass.warmup(true);
  adventure.warmup(true);
  effects.warmup(true);
  drip.warmup(true);
  if (sky) sky.warmup(true);
  if (fx) fx.warmup(true);
  if (mole) mole.warmup(true);
  if (guardians) guardians.warmup(true);
  // Upload the full world, but don't shade a hidden full-resolution image.
  // A restored context may find the city, parts of an expression or an
  // enemy hidden by the last frame. Include those meshes too so resuming
  // in a different part of the world never triggers a new batch of uploads.
  const hidden: T.Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible && !("isLight" in o)) {
      hidden.push(o);
      o.visible = true;
    }
  });
  // Three uploads the complete buffers on the first draw, even when the
  // submitted range is smaller. One triangle in one instance is enough to
  // warm each batch. Restore shared geometries only once, including on loss.
  const viewport = renderer.getViewport(new T.Vector4());
  const ranges = new Map<T.BufferGeometry, number>();
  const counts = new Map<T.InstancedMesh, number>();
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry;
    if (!ranges.has(g) && !Array.isArray(o.material)) {
      ranges.set(g, g.drawRange.count);
      g.drawRange.count = Math.min(3, g.drawRange.count);
    }
    if (o instanceof T.InstancedMesh && o.count > 1) {
      // The first frustum test caches a sphere. Build it with the real
      // population, or looking away from the first house hides the town.
      if (o.frustumCulled && !o.boundingSphere) o.computeBoundingSphere();
      counts.set(o, o.count);
      o.count = 1;
    }
  });
  try {
    renderer.setViewport(0, 0, 16, 16);
    renderer.compile(scene, far);
    renderer.render(scene, far);
  } finally {
    renderer.setViewport(viewport);
    for (const [g, count] of ranges) g.drawRange.count = count;
    for (const [batch, count] of counts) batch.count = count;
  }
  for (const o of hidden) o.visible = false;
  adventure.warmup(false);
  effects.warmup(false);
  drip.warmup(false);
  if (sky) sky.warmup(false);
  if (fx) fx.warmup(false);
  if (mole) mole.warmup(false);
  if (guardians) guardians.warmup(false);
}
prepareChimes();
setAdrift(scene, [actor, ...sparks]);
warmUp();
arrival?.remove();
const direct = ["play", "waking", "rift", "bridge", "core", "speed", "bot", "molebot", "gday", "molego", "school", "gate"].some((k) =>
  params.has(k),
);
// The title and the opening film light the planet themselves.
const moon = new T.Color(0x9fb4ff);
function setLight(day: number, now: number, at: T.Vector3) {
  sky_.copy(night).lerp(noon, day);
  planet.update(now, day, camera, at, sun.position, 0, false, scene.fog as T.FogExp2, motion.reduced);
  meadowGrass.update(now, true, detail, motion.reduced, actor.position);
  sun.intensity = 0.62 + day * 1.83;
  sun.color.copy(moon).lerp(planet.localLight.sunlight, day);
  fill.intensity = 0.78 + day * 0.72;
  fill.groundColor.copy(planet.localLight.ground);
}
let opening = direct
  ? null
  : title(
      adventure.progress,
      adventure.settings,
      async (caption) => {
        release();
        frame(0, true);
        const { genesis } = await import("./genesis");
        // The sun is already where play will find it. At 1 this matches the
        // frame above.
        const light = (day: number, wind: number) => setLight(day, time + wind, up);
        return () => genesis({ render: ink.render, world: scene, camera, actor, drip, light, reduced: motion.reduced, caption });
      },
      controls.leaveTitle,
      vista({
        camera,
        actor,
        drip,
        sun,
        light(day, now, at) {
          setLight(day, now, at);
          farShore(camera, true, false, detail);
          // A clear evening, so the far lands can be seen.
          (scene.fog as T.FogExp2).density *= 0.5;
          fill.position.copy(at);
        },
        aloft,
        draw: (blur, focus) => ink.render(scene, camera, detail ? blur : 0, focus),
      }),
    );
renderer.setAnimationLoop(loop);
function release() {
  if (mole) mole.release();
  controls.release();
}
window.addEventListener("pagehide", saveHeads);
document.addEventListener("visibilitychange", () => {
  paused = document.hidden;
  if (paused) {
    seaLevel(0);
    outsideSound(null);
    windLevel(0);
    saveHeads();
  }
  release();
  if (mole) mole.pause(document.hidden);
  hushTheme(paused);
  clock.getDelta();
});
renderer.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  release();
  paused = true;
  seaLevel(0);
  outsideSound(null);
  windLevel(0);
  if (mole) mole.pause(true);
  renderer.setAnimationLoop(null);
});
renderer.domElement.addEventListener("webglcontextrestored", () => {
  paused = document.hidden;
  warmUp();
  clock.getDelta();
  if (mole) mole.pause(document.hidden);
  renderer.setAnimationLoop(loop);
});
// Test hooks from the earlier turns and read-only movement diagnostics.
(window as unknown as { __game: object }).__game = {
  stats: () => (sky ? sky.stats() : null),
  mole: () => (mole ? mole.stats() : null),
  guardians: () => (guardians ? guardians.stats() : null),
  guardianWatch: (i: number) => guardians && guardians.watch(i),
  adventure: adventure.stats,
  drip: () => ({
    area: motion.area,
    lookPitch: pitch,
    reduced: motion.reduced,
    detail,
    speed: motion.horizontal.length(),
    vy: motion.vy,
    altitude: P.altitude,
    floor: motion.floor,
    grounded: motion.grounded,
    form: motion.form,
    selected: motion.selected,
    swimming: motion.swimming,
    roll: motion.roll,
    dive: motion.dive,
    device: controls.device,
    mouseLocked: controls.mouse.locked,
    ...drip.pose,
  }),
  player: () => ({ up: up.toArray(), forward: forward.toArray() }),
  visit(i: number) {
    if (!sky) return null;
    const villager = sky.visit(i);
    // A deck visit places a stationary player. Discard a roll or press
    // buffered before the warp, just as during other area transfers.
    controls.release();
    motion.reset(P, "sky");
    return villager;
  },
  courseReport: () => (sky ? sky.courseReport() : null),
  where: () => (sky ? sky.where() : null),
  audio: () => audioState(),
  musicPcm: (lv: number[]) => musicPcm(lv),
  fov: () => camera.fov,
  steps: () => steps,
  info: () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
  }),
  loseContext: () => {
    const ext = renderer.getContext().getExtension("WEBGL_lose_context");
    if (ext) {
      ext.loseContext();
      setTimeout(() => ext.restoreContext(), 500);
    }
    return !!ext;
  },
};

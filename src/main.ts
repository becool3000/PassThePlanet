import * as T from "three";
import { landscape, height, R } from "./world";
import { CONFIG } from "./config";
import { createSky, type Player } from "./sky";
import { createSkyFx } from "./skyfx";
import { audioState, musicPcm } from "./audio";
import { MOLE } from "./moleconfig";
import { createMole } from "./mole";
import { createGuardians } from "./guardian";
import { GUARDIAN } from "./guardianconfig";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.05, 650);
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, CONFIG.maxPixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
onresize = resize;
resize();
landscape(scene);
const sun = new T.DirectionalLight(0xffefd2, 2),
  fill = new T.HemisphereLight(0xfffaff, 0xb6afd0, 1.55);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -24,
  right: 24,
  top: 24,
  bottom: -24,
  near: 0.5,
  far: 130,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.normalBias = 0.045;
scene.add(sun, sun.target, fill);
const sky_ = new T.Color();
scene.background = sky_;
scene.fog = new T.FogExp2(sky_, 0.006);
const actor = new T.Group();
scene.add(actor);
function part(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  round = false,
) {
  const m = new T.Mesh(
    round ? new T.DodecahedronGeometry(0.55, 1) : new T.BoxGeometry(),
    new T.MeshLambertMaterial({ color, flatShading: true }),
  );
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  actor.add(m);
  return m;
}
const white = 0xfff4dd,
  ink = 0x253853,
  orange = 0xff5622;
part(0, 0.88, 0, 0.65, 0.77, 0.52, orange, true);
part(0, 1.53, 0, 0.95, 0.87, 0.91, white, true);
part(0, 1.51, -0.24, 0.9, 0.61, 0.58, ink, true);
part(0, 1.21, 0, 0.7, 0.14, 0.66, orange);
part(0, 0.91, 0.29, 0.44, 0.54, 0.24, ink);
part(0, 0.95, 0.42, 0.31, 0.27, 0.04, 0xffbb38);
const legs = [-1, 1].map((s) => {
  part(0.46 * s, 1.53, 0, 0.13, 0.34, 0.34, orange, true);
  part(0.39 * s, 0.85, 0, 0.19, 0.53, 0.24, white, true);
  return part(0.18 * s, 0.31, 0, 0.26, 0.6, 0.34, ink, true);
});
const up = new T.Vector3(0, 1, 0),
  forward = new T.Vector3(0, 0, -1),
  right = new T.Vector3();
const keys = new Set<string>(),
  stick = new T.Vector2();
let pitch = 0.32,
  jump = false,
  look = -1,
  padId = -1,
  btnId = -1,
  skipTap = false,
  talkTap = false,
  talkKey = false,
  buyKey = -1;
const pad = document.querySelector("#pad")!,
  knob = document.querySelector("i")!;
onkeydown = (e) => {
  keys.add(e.code);
  if (e.code === "Space" && !e.repeat) jump = true;
  if (e.code === "Space") e.preventDefault();
  // Batch 7: E talks, 1-4 pick in Wren's shop (one press each; key repeat and modifiers ignored).
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyE") talkKey = true;
  if (e.code.startsWith("Digit")) buyKey = Number(e.code.slice(5)) - 1;
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  keys.clear();
  stick.set(0, 0);
  look = padId = btnId = -1;
};
function steer(e: PointerEvent) {
  const b = pad.getBoundingClientRect();
  stick
    .set(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2)
    .divideScalar(34)
    .clampLength(0, 1);
  knob.style.transform =
    "translate(" + stick.x * 34 + "px," + stick.y * 34 + "px)";
}
onpointerdown = (e) => {
  const el = e.target as Element;
  // Shop panel buttons are handled by their own click listener (sky.ts).
  if (el.closest("#shop")) return;
  el.setPointerCapture(e.pointerId);
  if (el.id === "skip") skipTap = true;
  else if (el.id === "talk") talkTap = true;
  else if (el.closest("button")) {
    jump = true;
    btnId = e.pointerId;
  }
  else if (pad.contains(el)) {
    padId = e.pointerId;
    steer(e);
  } else look = e.pointerId;
};
onpointermove = (e) => {
  if (e.pointerId === padId) steer(e);
  if (e.pointerId === look) {
    forward.applyAxisAngle(up, -e.movementX * 0.006);
    pitch = T.MathUtils.clamp(pitch + e.movementY * 0.005, 0.04, 1.28);
  }
};
onpointercancel = onpointerup = (e) => {
  if (e.pointerId === look) look = -1;
  if (e.pointerId === btnId) btnId = -1;
  if (e.pointerId === padId) {
    padId = -1;
    stick.set(0, 0);
    knob.style.transform = "";
  }
};
const P: Player = { up, forward, altitude: height(up), velocity: 0 };
const sky = CONFIG.skyEnabled ? createSky(scene, actor, P) : null;
const fx = sky ? createSkyFx(scene, camera) : null;
const mole = MOLE.enabled
  ? createMole(scene, actor, P, camera, { sun, fill, bg: sky_, fog: scene.fog as T.FogExp2 })
  : null;
let time = 0,
  stride = 0,
  acc = 0,
  paused = false,
  steps = 0;
const params = new URLSearchParams(location.search);
// Logic speed multiplier for tests only (?speed=4).
const gameSpeed = Math.max(1, Number(params.get("speed")) || 1);
// Guardians (src/guardian.ts). Test flags: ?gday=N seconds per day, ?gglide=N glide seconds,
// ?gmutate moves them even when seen (the monitor must catch it), ?noguardians for perf baselines,
// ?gquarrel=N starts a quarrel N game seconds after load, ?nopeace turns quarrels off.
const guardians =
  GUARDIAN.enabled && !params.has("noguardians")
    ? createGuardians(scene, camera, {
        dayLength: Number(params.get("gday")) || GUARDIAN.dayLength,
        glideTime: Number(params.get("gglide")) || GUARDIAN.glideTime,
        mutate: params.has("gmutate"),
        quarrelAt: params.has("gquarrel") ? Number(params.get("gquarrel")) || 0 : -1,
        peace: !params.has("nopeace"),
      })
    : null;
const clock = new T.Clock();
const key = (s: string) => Number(keys.has(s));
const move = new T.Vector3(),
  tmp = new T.Vector3(),
  focus = new T.Vector3(),
  basis = new T.Matrix4(),
  night = new T.Color(0x243257),
  noon = new T.Color(0x82dafa);
const input = { x: 0, y: 0, beat: false, pedal: 0, skip: false, talk: false, buy: -1 };
let speed = 0;
// @frame-begin
function step(dt: number) {
  const mb = mole && mole.bot ? mole.bot() : null;
  const sb = !mb && sky && sky.bot ? sky.bot() : null;
  const b = mb || sb;
  const under = !!mole && mole.active();
  input.x = b ? b.x : key("KeyD") - key("KeyA") + stick.x;
  input.y = b ? b.y : key("KeyW") - key("KeyS") - stick.y;
  input.beat = b ? b.beat : jump;
  input.pedal = sb ? sb.pedal : mb ? 0 : key("Space") || btnId >= 0 ? 1 : 0;
  input.skip = sb ? sb.skip : mb ? false : skipTap || key("Enter") > 0 || key("Escape") > 0;
  input.talk = sb ? sb.talk : mb ? false : talkTap || talkKey;
  input.buy = sb ? sb.buy : mb ? -1 : buyKey;
  skipTap = talkTap = talkKey = false;
  buyKey = -1;
  if (under ? mole.walking() : !sky || sky.walking()) {
    right.crossVectors(forward, up);
    move
      .copy(forward)
      .multiplyScalar(T.MathUtils.clamp(input.y, -1, 1))
      .addScaledVector(right, T.MathUtils.clamp(input.x, -1, 1))
      .clampLength(0, 1);
    speed =
      !under && height(up) < 0 && (!sky || sky.mode === "ground")
        ? 4
        : key("ShiftLeft") || stick.length() > 0.95
          ? 11
          : 5;
    up.addScaledVector(move, (speed * dt) / (R + P.altitude)).normalize();
    if (under) mole.clampWalk(up);
    else if (sky) sky.clampWalk(up);
    if (guardians && !under && (!sky || sky.mode === "ground")) guardians.collide(up);
    forward.projectOnPlane(up).normalize();
    const floor = under
      ? mole.floor(up)
      : sky
        ? sky.floor(up)
        : Math.max(-0.87, height(up));
    if (jump && P.altitude <= floor + 0.15) P.velocity = 7;
    P.velocity -= 19 * dt;
    P.altitude += P.velocity * dt;
    if (P.altitude <= floor) {
      P.altitude = floor;
      P.velocity = 0;
    }
    stride += dt * speed * 2;
  } else move.set(0, 0, 0);
  jump = false;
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
function frame(dt: number) {
  time += dt;
  acc += dt * gameSpeed;
  let n = 0;
  while (acc >= CONFIG.logicStep && n < CONFIG.maxStepsPerFrame * gameSpeed) {
    step(CONFIG.logicStep);
    acc -= CONFIG.logicStep;
    n++;
  }
  if (n >= CONFIG.maxStepsPerFrame * gameSpeed) acc = 0;
  right.crossVectors(forward, up);
  actor.position.copy(up).multiplyScalar(R + P.altitude);
  basis.makeBasis(right, up, tmp.copy(forward).negate());
  actor.quaternion.setFromRotationMatrix(basis);
  if (sky) {
    actor.rotateX(sky.pitch());
    actor.rotateZ(-sky.bank());
  }
  const swing = Math.sin(stride) * move.length() * 0.85;
  for (let i = 0; i < legs.length; i++)
    legs[i].rotation.x = (i ? 1 : -1) * swing;
  if (sky) sky.frame(time, P);
  focus.copy(actor.position).addScaledVector(up, 1.3);
  if (
    !(mole && mole.cameraFor(camera, actor.position)) &&
    (!sky || !sky.cameraFor(camera, actor.position))
  ) {
    camera.position
      .copy(focus)
      .addScaledVector(forward, -6 * Math.cos(pitch))
      .addScaledVector(up, 6 * Math.sin(pitch));
    camera.position.setLength(
      Math.max(
        camera.position.length(),
        R + Math.max(0, height(tmp.copy(camera.position).normalize())) + 0.5,
      ),
    );
    camera.up.copy(up);
    camera.lookAt(focus);
  }
  if (sky && fx) fx.update(dt, sky.fx());
  if (guardians) guardians.frame();
  const phase = (time * Math.PI) / 180 + 0.85;
  sun.position
    .set(48 * Math.cos(phase), 48 * Math.sin(phase), 25)
    .add(actor.position);
  sun.target.position.copy(actor.position);
  const day = T.MathUtils.smoothstep(
    tmp.copy(sun.position).sub(actor.position).normalize().dot(up),
    -0.3,
    0.45,
  );
  sun.intensity = day * 2.2;
  fill.intensity = 0.57 + day;
  sky_.copy(night).lerp(noon, day);
  if (mole) mole.frame(time, dt);
  renderer.render(scene, camera);
}
// @frame-end
function loop() {
  const dt = Math.min(clock.getDelta(), CONFIG.maxFrameDelta);
  if (paused) return;
  try {
    frame(dt);
  } catch (err) {
    renderer.setAnimationLoop(null);
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="err">Something went wrong. Reload the page.</div>',
    );
    console.error(err);
  }
}
// Load-time warm-up: draw the whole planet, city, rings and racers once from far away so every
// shader compiles and every geometry uploads before play, not on first sight mid-race.
function warmUp() {
  const far = new T.PerspectiveCamera(60, 1, 1, 4000);
  far.position.set(0, 300, 1400);
  far.lookAt(0, 0, 0);
  if (sky) sky.warmup(true);
  if (fx) fx.warmup(true);
  if (mole) mole.warmup(true);
  if (guardians) guardians.warmup(true);
  renderer.compile(scene, far);
  renderer.render(scene, far);
  if (sky) sky.warmup(false);
  if (fx) fx.warmup(false);
  if (mole) mole.warmup(false);
  if (guardians) guardians.warmup(false);
}
warmUp();
renderer.setAnimationLoop(loop);
function release() {
  if (mole) mole.release();
  keys.clear();
  stick.set(0, 0);
  jump = false;
  look = padId = -1;
  knob.style.transform = "";
}
document.addEventListener("visibilitychange", () => {
  paused = document.hidden;
  release();
  if (mole) mole.pause(document.hidden);
  clock.getDelta();
});
renderer.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  paused = true;
  if (mole) mole.pause(true);
  renderer.setAnimationLoop(null);
});
renderer.domElement.addEventListener("webglcontextrestored", () => {
  paused = document.hidden;
  if (mole) mole.pause(document.hidden);
  clock.getDelta();
  warmUp();
  renderer.setAnimationLoop(loop);
});
// Read-only test hooks (see HANDOFF.md).
(window as unknown as { __game: object }).__game = {
  stats: () => (sky ? sky.stats() : null),
  mole: () => (mole ? mole.stats() : null),
  guardians: () => (guardians ? guardians.stats() : null),
  guardianWatch: (i: number) => guardians && guardians.watch(i),
  player: () => ({ up: up.toArray(), forward: forward.toArray() }),
  visit: (i: number) => (sky ? sky.visit(i) : null),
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

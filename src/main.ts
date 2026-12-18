import * as T from "three";
import { landscape, height, R } from "./world";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.05, 650);
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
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
const sky = new T.Color();
scene.background = sky;
scene.fog = new T.FogExp2(sky, 0.006);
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
  padId = -1;
const pad = document.querySelector("#pad")!,
  knob = document.querySelector("i")!;
onkeydown = (e) => {
  keys.add(e.code);
  if (e.code === "Space" && !e.repeat) jump = true;
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  keys.clear();
  stick.set(0, 0);
  look = padId = -1;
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
  el.setPointerCapture(e.pointerId);
  if (el.closest("button")) jump = true;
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
  if (e.pointerId === padId) {
    padId = -1;
    stick.set(0, 0);
    knob.style.transform = "";
  }
};
let altitude = height(up),
  velocity = 0,
  time = 0,
  stride = 0;
const clock = new T.Clock();
const key = (s: string) => Number(keys.has(s));
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  time += dt;
  right.crossVectors(forward, up);
  const move = forward
    .clone()
    .multiplyScalar(key("KeyW") - key("KeyS") - stick.y)
    .addScaledVector(right, key("KeyD") - key("KeyA") + stick.x)
    .clampLength(0, 1);
  const speed =
    height(up) < 0 ? 4 : key("ShiftLeft") || stick.length() > 0.95 ? 11 : 5;
  up.addScaledVector(move, (speed * dt) / R).normalize();
  forward.projectOnPlane(up).normalize();
  right.crossVectors(forward, up);
  const floor = Math.max(-0.87, height(up));
  if (jump && altitude <= floor + 0.15) velocity = 7;
  jump = false;
  velocity -= 19 * dt;
  altitude += velocity * dt;
  if (altitude <= floor) {
    altitude = floor;
    velocity = 0;
  }
  actor.position.copy(up).multiplyScalar(R + altitude);
  actor.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(right, up, forward.clone().negate()),
  );
  stride += dt * speed * 2;
  legs.forEach(
    (l, i) =>
      (l.rotation.x = (i ? 1 : -1) * Math.sin(stride) * move.length() * 0.85),
  );
  const focus = actor.position.clone().addScaledVector(up, 1.3);
  camera.position
    .copy(focus)
    .addScaledVector(forward, -6 * Math.cos(pitch))
    .addScaledVector(up, 6 * Math.sin(pitch));
  camera.position.setLength(
    Math.max(
      camera.position.length(),
      R + Math.max(0, height(camera.position.clone().normalize())) + 0.5,
    ),
  );
  camera.up.copy(up);
  camera.lookAt(focus);
  const phase = (time * Math.PI) / 180 + 0.85;
  sun.position
    .set(48 * Math.cos(phase), 48 * Math.sin(phase), 25)
    .add(actor.position);
  sun.target.position.copy(actor.position);
  const day = T.MathUtils.smoothstep(
    sun.position.clone().sub(actor.position).normalize().dot(up),
    -0.3,
    0.45,
  );
  sun.intensity = day * 2.2;
  fill.intensity = 0.57 + day;
  sky.set(0x243257).lerp(new T.Color(0x82dafa), day);
  renderer.render(scene, camera);
});

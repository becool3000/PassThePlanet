// Sense of speed while gliding (borrowed from leo's Tiny Throttle): FOV kick, speed streaks, speed readout, wind and music drive.
import * as T from "three";
import { CONFIG } from "./config";
import { music, windLevel } from "./audio";

const SF = CONFIG.speedFx;

export interface FxState {
  racing: boolean;
  wingRush: number;
  share: number;
  speed: number;
  boost: boolean;
  track: number;
  intensity: number;
  urgency: number;
}

export function createSkyFx(scene: T.Scene, camera: T.PerspectiveCamera) {
  // Streaks: a fixed pool in camera space (x across, y up, z distance ahead), drawn only at speed.
  scene.add(camera);
  const streaks = new T.InstancedMesh(
    new T.BoxGeometry(0.03, 0.03, 2.6),
    new T.MeshBasicMaterial({
      color: SF.streakColor,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false,
    }),
    SF.streaks,
  );
  const sp = new Float32Array(SF.streaks * 3);
  for (let i = 0; i < SF.streaks; i++) {
    const a = Math.random() * Math.PI * 2,
      r = 1.8 + Math.random() * 3;
    sp[i * 3] = Math.cos(a) * r;
    sp[i * 3 + 1] = Math.sin(a) * r * 0.7;
    sp[i * 3 + 2] = Math.random() * 28;
  }
  streaks.count = 0;
  streaks.frustumCulled = true;
  streaks.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -15), 40);
  camera.add(streaks);
  const m = new T.Matrix4();
  let fov = SF.fovBase,
    lastKmh = -1;
  const readout = document.createElement("div");
  readout.id = "skyspd";
  document.body.append(readout);

  function setReadout(kmh: number) {
    readout.textContent = kmh < 0 ? "" : kmh + " " + CONFIG.TEXT.kmhLabel;
  }

  // @frame-begin
  function update(dt: number, s: FxState, walkFov = 0, rideRush = 0) {
    const target = SF.fovBase + (s.racing ? SF.fovSpeed * s.share + (s.boost ? SF.fovBoost : 0) : walkFov);
    fov += (target - fov) * (1 - Math.exp(-dt * SF.fovRate));
    if (Math.abs(fov - camera.fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const show = s.racing ? Math.max(0, (s.share - SF.streakFrom) / (1 - SF.streakFrom)) : 0;
    const n = s.boost ? SF.streaks : Math.round(show * SF.streaks);
    if (n !== streaks.count) streaks.count = n;
    if (n > 0) {
      const move = s.speed * dt * 1.6;
      for (let i = 0; i < n; i++) {
        let z = sp[i * 3 + 2] - move;
        if (z < 0) z += 28;
        sp[i * 3 + 2] = z;
        m.makeTranslation(sp[i * 3], sp[i * 3 + 1], -z - 1);
        streaks.setMatrixAt(i, m);
      }
      streaks.instanceMatrix.needsUpdate = true;
    }
    const kmh = s.racing ? Math.round(s.speed * SF.kmh) : -1;
    if (kmh !== lastKmh) {
      lastKmh = kmh;
      setReadout(kmh);
    }
    music(s.track, s.intensity, s.urgency);
    windLevel(s.racing ? s.share : Math.max(s.wingRush, rideRush));
  }
  // @frame-end

  function reset() {
    fov = SF.fovBase;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    streaks.count = 0;
  }
  // Load-time warm-up: draw every streak once so the geometry uploads before play.
  function warmup(on: boolean) {
    streaks.count = on ? SF.streaks : 0;
  }
  return { update, reset, warmup };
}

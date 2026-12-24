// The raising of a bridge. When a land has given its last thread of light,
// Queen Nymara comes to the edge of it, lifts her sceptre and lays the whole way
// across to the next land, one step after another. The lens starts on her,
// follows the light over the drop and draws back to show both shores.
import * as T from "three";
import { play } from "./audio";
import { faults, landAt } from "./faults";
import { regent } from "./locals";
import { score } from "./score";
import { R, crossings, height, type Crossing } from "./world";
import "./weaving.css";

const { clamp, lerp, smoothstep, smootherstep } = T.MathUtils;
// Seconds from the moment the veil opens.
const lift = 1.5,
  strike = 3.7,
  leave = 5.5,
  joined = 10.2,
  wide = 11.6,
  home = 14.6,
  close = 16.8,
  // How long she stays afterwards.
  linger = 9,
  sparks = 900;

// Light on its way: gathered in from the land to her pearl, then thrown across.
function threads(scene: T.Scene) {
  const seed = new Float32Array(sparks * 4),
    spot = new Float32Array(sparks * 3);
  for (let i = 0; i < sparks; i++) seed.set([(i * 0.618) % 1, (i * 0.377) % 1, (i * 0.7549) % 1, (i * 0.5698) % 1], i * 4);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(spot, 3));
  geo.setAttribute("seed", new T.BufferAttribute(seed, 4));
  const uniforms = {
    pearl: { value: new T.Vector3() },
    front: { value: new T.Vector3() },
    rise: { value: new T.Vector3(0, 1, 0) },
    along: { value: new T.Vector3(1, 0, 0) },
    time: { value: 0 },
    // How strongly it gathers, and how strongly it is thrown.
    gather: { value: 0 },
    hurl: { value: 0 },
    scale: { value: 700 },
  };
  const paint = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    attribute vec4 seed;
    uniform vec3 pearl,front,rise,along;
    uniform float time,gather,hurl,scale;
    varying float show;
    void main(){
      vec3 side=cross(rise,along),at;
      bool thrown=seed.w<.62;
      if(thrown){
        // A bright cord with loose ends, bowed over the drop.
        float k=fract(seed.x+time*(.55+.3*seed.y)),far=distance(pearl,front);
        float a=seed.z*6.283+k*9.+time*2.,r=(.05+.5*seed.y*seed.y)*sin(k*3.1416);
        at=mix(pearl,front,k)+rise*(sin(k*3.1416)*min(7.,far*.13)+sin(a)*r)+side*cos(a)*r;
        show=hurl*smoothstep(0.,.05,k);
      }else{
        float k=fract(seed.x+time*(.28+.16*seed.y)),in_=k*k*(3.-2.*k);
        float a=seed.z*6.283+in_*4.,r=(1.-in_)*(4.+9.*seed.y);
        at=pearl+(along*cos(a)+side*sin(a))*r-rise*(1.-in_)*(3.1-2.4*seed.y);
        show=gather*sin(k*3.1416);
      }
      vec4 v=viewMatrix*vec4(at,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp((.05+.11*seed.y*seed.y)*(thrown?1.7:1.)*scale/max(1.,-v.z),2.,26.)*step(.01,show);
    }`,
    fragmentShader: `
    varying float show;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float a=(1.-smoothstep(.1,1.,d))*show;
      if(a<.01)discard;
      gl_FragColor=vec4(mix(vec3(1.,.62,.12),vec3(1.,.93,.6),smoothstep(.7,.1,d)),a);
    }`,
  });
  paint.userData.still = true;
  const mesh = new T.Points(geo, paint);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  return { mesh, uniforms };
}

export function createWeaving(
  scene: T.Scene,
  voices: { step(dt: number): void },
  // Lights a bridge as far as this, from 0 to 1. Below 0 it is left to itself.
  lay: (k: number) => void,
  // Stands Caelumbra in a place, looking at another.
  put: (dir: T.Vector3, at: T.Vector3) => void,
  glitter: (at: T.Vector3) => void,
) {
  const queen = regent(),
    light = threads(scene),
    veil = document.getElementById("veil")!,
    skip = document.getElementById("skipscene")!,
    card = document.createElement("div"),
    words = document.createElement("small"),
    name = document.createElement("b");
  card.id = "skyway";
  card.setAttribute("aria-live", "polite");
  card.append(words, name);
  document.body.append(card);
  queen.g.visible = false;
  scene.add(queen.g);
  const up = new T.Vector3(0, 1, 0),
    way = new T.Vector3(1, 0, 0),
    beside = new T.Vector3(),
    foot = new T.Vector3(),
    spot = new T.Vector3(),
    eye = new T.Vector3(),
    look = new T.Vector3(),
    next = new T.Vector3(),
    front = new T.Vector3(),
    dir = new T.Vector3(),
    fromPos = new T.Vector3(),
    fromTurn = new T.Quaternion(),
    turn = new T.Quaternion(),
    basis = new T.Matrix4();
  let active = false,
    calm = false,
    placed = false,
    clock = 0,
    leaving = -1,
    nudged = 0,
    // Which side of the bridge the lens flies on.
    hand = 1,
    stay = 0,
    raised = 0,
    thrust = 0,
    cue = 0,
    floor = 0,
    c: Crossing = crossings[0],
    finish = () => {};

  function start(from: number, title: string, reduced: boolean, done: () => void) {
    const found = crossings.find((v) => v.from === from);
    if (active || !found) return done();
    c = found;
    active = true;
    calm = reduced;
    placed = false;
    finish = done;
    clock = nudged = cue = raised = thrust = floor = 0;
    leaving = -1;
    words.textContent = "Queen Nymara has raised";
    name.textContent = title;
    // The side with the lower ground gives the clearer view.
    let left = 0,
      right = 0;
    for (const t of [0.3, 0.5, 0.7, 0.9]) {
      left += Math.max(0, height(c.at(t, -46, dir)));
      right += Math.max(0, height(c.at(t, 46, dir)));
    }
    hand = left < right ? -1 : 1;
    // She stands to that side of the first step, and Caelumbra on the other.
    c.at(-1.5 / c.length, hand * 3.1, dir);
    up.copy(dir);
    way.copy(c.way).projectOnPlane(up).normalize();
    beside.crossVectors(way, up).normalize();
    foot.copy(dir).multiplyScalar(R + Math.max(0, height(dir)));
    queen.g.position.copy(foot);
    queen.g.quaternion.setFromRotationMatrix(basis.makeBasis(next.crossVectors(up, way), up, way));
    light.uniforms.rise.value.copy(up);
    light.uniforms.along.value.copy(way);
    document.body.classList.add("cinema");
    veil.classList.add("on", "light");
    play("ring");
  }
  function arrive() {
    placed = true;
    c.at(-3.5 / c.length, -hand * 2.2, dir);
    c.at(0.3, 0, next);
    put(dir, next.multiplyScalar(R + c.rise(0.3)));
    lay(calm ? 1 : 0);
    queen.g.visible = true;
    queen.g.scale.setScalar(1);
    queen.body.rotation.y = 0;
    // The sceptre goes in the hand that is nearer to the bridge.
    queen.body.scale.x = Math.abs(queen.body.scale.x) * -hand;
    stay = linger;
    clock = 0;
    veil.classList.remove("on");
  }
  function end() {
    active = false;
    lay(-1);
    light.mesh.visible = false;
    light.uniforms.hurl.value = light.uniforms.gather.value = 0;
    card.classList.remove("on");
    skip.classList.remove("on");
    veil.classList.remove("on");
    document.body.classList.remove("cinema");
    finish();
  }
  function hurry() {
    if (!active || !placed || leaving >= 0) return;
    leaving = 0;
    veil.classList.add("on");
  }
  skip.addEventListener("click", hurry);
  addEventListener("pointerdown", () => {
    if (active) nudge();
  });

  // @frame-begin
  function nudge() {
    if (placed && leaving < 0 && !calm && clock > 0.9 && clock < home) nudged = 3.2;
  }
  function press() {
    if (nudged > 0) hurry();
    else nudge();
  }
  // How far across the light has come.
  function reach(t: number) {
    const k = clamp((t - strike - 0.25) / (joined - strike - 0.25), 0, 1);
    return k * k * (2.1 - 1.1 * k);
  }
  function on(t: number, side: number, metres: number, out: T.Vector3) {
    return c.at(t, side, out).multiplyScalar(R + c.rise(clamp(t, 0, 1)) + metres);
  }
  // Over her shoulder, then along beside the front, then back to take in both shores.
  function fly(t: number, grown: number) {
    const go = smootherstep(t, leave, leave + 3.2),
      back = smootherstep(t, joined - 1.9, wide + 0.6),
      drift = Math.max(0, t - wide) * 0.5;
    eye.copy(foot).addScaledVector(way, -7.5).addScaledVector(beside, hand * 2.6).addScaledVector(up, 4.6);
    on(clamp(grown * 0.86 - 0.08, 0, 1), hand * 10, 5.5, next);
    eye.lerp(next, go);
    on(0.52, hand * (Math.max(36, c.length * 0.48) + drift), 21, next);
    eye.lerp(next, back);
    on(0.16, 0, 1.5, look);
    on(clamp(grown, 0.1, 1), 0, 0.5, front);
    look.lerp(front, go);
    on(0.56, 0, -3, front);
    look.lerp(front, back);
  }
  function shoot(camera: T.PerspectiveCamera, dt: number, time: number) {
    voices.step(dt);
    clock += dt;
    if (!placed) {
      if (clock > 1) arrive();
      return;
    }
    if (leaving >= 0) {
      leaving += dt;
      if (leaving > 1) {
        lay(1);
        end();
        return;
      }
    }
    nudged = Math.max(0, nudged - dt);
    skip.classList.toggle("on", nudged > 0 && leaving < 0);
    fromPos.copy(camera.position);
    fromTurn.copy(camera.quaternion);
    const t = clock;
    if (calm) {
      raised = thrust = 1;
      card.classList.toggle("on", t > 0.6);
      fly(close, 1);
      if (t > 4.6) hurry();
    } else {
      raised = smootherstep(t, lift, strike - 0.35) * (1 - smootherstep(t, joined + 0.4, joined + 2.4));
      thrust = smoothstep(t, strike - 0.22, strike + 0.08) * (1 - smootherstep(t, joined, joined + 1.6));
      const grown = reach(t);
      lay(grown >= 1 ? 1.1 : grown);
      light.mesh.visible = true;
      light.uniforms.gather.value = smoothstep(t, lift - 0.4, lift + 0.8) * (1 - smoothstep(t, strike, strike + 1));
      light.uniforms.hurl.value = smoothstep(t, strike - 0.05, strike + 0.2) * (1 - smoothstep(t, joined, joined + 0.8));
      on(clamp(grown, 0.01, 1), 0, 0.3, light.uniforms.front.value);
      card.classList.toggle("on", t > joined + 0.3 && t < home + 0.4);
      if (cue === 0 && t > lift) {
        cue = 1;
        play("bloomRise");
      } else if (cue === 1 && t > strike) {
        cue = 2;
        score.bridge();
        play("shardGive");
        play("whoosh");
        glitter(light.uniforms.pearl.value);
      } else if (cue === 2 && t > joined) {
        cue = 3;
        play("treasure");
        on(1, 0, 0.6, next);
        glitter(next);
      }
      if (t < strike + 0.75) {
        // From the first step, looking back and up at her.
        const k = smootherstep(t, 0, strike);
        eye
          .copy(foot)
          .addScaledVector(way, lerp(8.2, 5.9, k))
          .addScaledVector(beside, hand * lerp(2.9, 1.5, k))
          .addScaledVector(up, lerp(2.4, 1.25, k));
        look.copy(foot).addScaledVector(up, lerp(1.9, 2.75, k)).addScaledVector(beside, -hand * 0.8);
        // The ground may climb in front of her.
        dir.copy(eye).normalize();
        eye.setLength(Math.max(eye.length(), R + Math.max(0, height(dir)) + 1.3));
      } else fly(t, grown);
    }
    // Hills and the raised shore push the lens up rather than cutting into it.
    dir.copy(eye).normalize();
    const need = R + Math.max(0, height(dir)) + faults.lands.value[landAt(dir)].w - faults.poise.value + 2.5 - eye.length();
    floor += (Math.max(0, t < strike + 0.75 ? 0 : need) - floor) * (1 - Math.exp(-dt * 3));
    eye.addScaledVector(dir, floor);
    camera.position.copy(eye);
    basis.lookAt(eye, look, dir);
    camera.quaternion.setFromRotationMatrix(basis);
    if (!calm && t > home) {
      const k = smootherstep(t, home, close);
      turn.copy(camera.quaternion);
      camera.position.lerp(fromPos, k);
      camera.quaternion.slerpQuaternions(turn, fromTurn, k);
    }
    const hum = 0.004 * light.uniforms.hurl.value;
    camera.rotateZ(Math.sin(time * 31) * hum);
    camera.rotateX(Math.sin(time * 43) * hum);
    if (!calm && t > close) end();
  }
  // Every frame, in the scene and for a little while after it.
  function frame(dt: number, time: number, viewer: T.Vector3) {
    if (!queen.g.visible) return;
    if (!active) {
      raised = thrust = 0;
      stay -= dt;
      if (viewer.distanceToSquared(foot) > 26 * 26) stay = Math.min(stay, 0.6);
      // She turns to Caelumbra, then goes back to the sea as light.
      spot.copy(viewer).sub(foot);
      const want = Math.atan2(-spot.dot(beside), spot.dot(way)),
        gap = want - queen.body.rotation.y;
      queen.body.rotation.y += Math.atan2(Math.sin(gap), Math.cos(gap)) * (1 - Math.exp(-dt * 3));
      queen.g.scale.setScalar(clamp(stay / 0.55, 0.001, 1));
      if (stay <= 0) {
        queen.g.visible = false;
        glitter(spot.copy(foot).addScaledVector(up, 1.4));
        play("ring");
        return;
      }
    }
    const { body, eyes, tail, cape, arms, pearl } = queen,
      sway = Math.sin(time * 2.2);
    body.position.y = 0.34 + 0.07 * sway + 0.75 * raised;
    body.rotation.z = 0.03 * sway;
    body.rotation.x = 0.13 * thrust - 0.07 * raised * (1 - thrust);
    tail.rotation.y = sway * 0.39;
    cape.rotation.x = 0.08 * Math.cos(time * 2.4) + 0.32 * raised;
    // The sceptre goes up, and then out towards the far shore.
    arms[0].position.y = arms[0].userData.y + 0.45 * raised;
    arms[0].rotation.x = 0.92 * thrust - 0.12 * raised;
    arms[1].rotation.z = 1.75 * raised;
    arms[1].rotation.x = -0.5 * thrust;
    eyes.scale.y = (time + 0.3) % 5.21 < 0.13 ? 0.07 : 1;
    queen.g.updateMatrixWorld(true);
    arms[0].localToWorld(light.uniforms.pearl.value.copy(pearl));
    light.uniforms.time.value = time;
    light.uniforms.scale.value = innerHeight;
  }
  // @frame-end
  return {
    start,
    shoot,
    frame,
    press,
    get active() {
      return active;
    },
    warmup(on: boolean) {
      queen.g.visible = light.mesh.visible = on;
    },
  };
}

// The night the Hollow wakes. The lens leaves Solen, flies round the planet as
// each rift opens and swallows its land's colour, climbs until the whole world
// hangs dark below, and then falls back to where Solen lies face down.
import * as T from "three";
import { play } from "./audio";
import { blight, landReach } from "./blight";
import { sites } from "./hollow";
import { R, height } from "./world";

const { clamp, lerp, smoothstep, smootherstep } = T.MathUtils;
const rising = 3.1,
  hold = 2.3,
  falling = 1.05,
  settling = 0.95,
  lying = 1.7,
  waking = 2.6,
  drainTime = 2.7,
  motes = 230;
const hues = [0x7ac852, 0xf4b84a, 0x1da6b8, 0xfff2d6, 0xff8f6b, 0x3e8ed0, 0xffd66b, 0xe58ad0];

function curtain() {
  const skip = document.createElement("button");
  skip.id = "skipscene";
  skip.type = "button";
  skip.textContent = "Jump again to skip";
  document.body.append(skip);
  return skip;
}

// Every colour a land had, lifted off it in flecks and wound into its rift.
function flecks(scene: T.Scene) {
  const total = sites.length * motes,
    centre = new Float32Array(total * 3),
    away = new Float32Array(total * 3),
    seed = new Float32Array(total * 4),
    tint = new Float32Array(total * 3);
  const up = new T.Vector3(),
    side = new T.Vector3(),
    ahead = new T.Vector3(),
    dir = new T.Vector3(),
    hue = new T.Color();
  let n = 0;
  sites.forEach((s, i) => {
    up.copy(s.pos).normalize();
    side.set(1, 0, 0);
    if (Math.abs(up.x) > 0.9) side.set(0, 0, 1);
    side.projectOnPlane(up).normalize();
    ahead.crossVectors(up, side);
    for (let j = 0; j < motes; j++, n++) {
      const a = j * 2.39996;
      dir.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(ahead, Math.sin(a));
      up.toArray(centre, n * 3);
      dir.toArray(away, n * 3);
      const far = 0.06 + 0.62 * Math.sqrt((j + 0.5) / motes);
      seed.set([i, far, ((j * 0.618) % 1) * 0.42, (j * 0.37) % 1], n * 4);
      hue.setHex(hues[(j * 5 + i) % hues.length]).toArray(tint, n * 3);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(centre, 3));
  geo.setAttribute("away", new T.BufferAttribute(away, 3));
  geo.setAttribute("seed", new T.BufferAttribute(seed, 4));
  geo.setAttribute("tint", new T.BufferAttribute(tint, 3));
  const pull = { value: new Float32Array(sites.length).fill(-1) },
    scale = { value: 400 };
  const mesh = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { pull, scale },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec3 away,tint;
      attribute vec4 seed;
      uniform float pull[${sites.length}],scale;
      varying vec3 hue;
      varying float show;
      void main(){
        float k=clamp((pull[int(seed.x+.5)]-seed.z)/.58,0.,1.);
        float in_=k*k*(3.-2.*k);
        // Each one circles as it is drawn in, then goes up with the light.
        float a=seed.y*(1.-in_),turn=in_*(2.2+seed.w*2.);
        vec3 other=cross(position,away);
        vec3 ring=away*cos(turn)+other*sin(turn);
        float lift=3.+sin(k*3.14159)*(9.+22.*seed.w)+pow(k,6.)*60.*seed.w;
        vec3 at=(position*cos(a)+ring*sin(a))*(${R.toFixed(1)}+4.+lift);
        vec4 v=modelViewMatrix*vec4(at,1.);
        gl_Position=projectionMatrix*v;
        show=smoothstep(0.,.08,k)*(1.-smoothstep(.93,1.,k));
        gl_PointSize=clamp((1.1+1.5*seed.w)*scale/max(1.,-v.z),1.5,30.)*step(.001,show);
        hue=tint;
      }`,
      fragmentShader: `
      varying vec3 hue;
      varying float show;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float a=(1.-smoothstep(.25,1.,d))*show;
        if(a<.01)discard;
        gl_FragColor=vec4(hue*a,1.);
      }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  return { mesh, pull, scale };
}

export function createCataclysm(
  scene: T.Scene,
  voices: { step(dt: number): void },
  // Puts Solen on the ground by the first rift, facing it.
  put: () => void,
) {
  const skip = curtain(),
    veil = document.getElementById("veil")!,
    dust = flecks(scene);
  const dirs = sites.map((s) => s.pos.clone().normalize()),
    order: number[] = [],
    // When the flight passes over each rift, in seconds from its start.
    passes = new Float32Array(sites.length + 1),
    begins = new Float32Array(sites.length);
  const aim = new T.Vector3(),
    old = new T.Vector3(),
    heading = new T.Vector3(1, 0, 0),
    over = new T.Vector3(),
    look = new T.Vector3(),
    upright = new T.Vector3(),
    eye = new T.Vector3(),
    ground = new T.Vector3(),
    level = new T.Vector3(),
    fromPos = new T.Vector3(),
    fromTurn = new T.Quaternion(),
    turn = new T.Quaternion(),
    matrix = new T.Matrix4(),
    sunward = new T.Vector3(),
    skyUp = new T.Vector3(),
    // The same way put() turns Solen: towards the first rift from its side.
    facing = new T.Vector3(-1, 0, 0).projectOnPlane(dirs[0]).normalize();
  let active = false,
    calm = false,
    fresh = false,
    clock = 0,
    flight = 0,
    beat = 0,
    alt = 0,
    lie = 0,
    crouch = 0,
    slope = 0,
    shake = 0,
    down = false,
    placed = false,
    leaving = -1,
    nudged = 0,
    orbit = 900,
    space = 0,
    finish = () => {};

  function plan(home: number) {
    order.length = 0;
    order.push(home);
    while (order.length < sites.length) {
      const last = dirs[order[order.length - 1]];
      let best = -1,
        d = Infinity;
      dirs.forEach((dir, i) => {
        const gap = order.includes(i) ? Infinity : dir.angleTo(last);
        if (gap < d) {
          d = gap;
          best = i;
        }
      });
      order.push(best);
    }
    let t = 0.35;
    order.forEach((r, i) => {
      if (i) t += 0.6 + 0.82 * dirs[r].angleTo(dirs[order[i - 1]]);
      passes[i] = t;
      begins[r] = Math.max(0, t - 1.05);
    });
    begins[home] = -1e4;
    // The last leg climbs back over the first rift.
    passes[sites.length] = t + 1.4 + 0.7 * dirs[order[sites.length - 1]].angleTo(dirs[0]);
    flight = passes[sites.length];
  }
  function empty() {
    for (let i = 0; i < sites.length; i++) blight.wounds.value[i].w = -10;
  }
  function start(home: number, reduced: boolean, done: () => void) {
    if (active) return;
    active = fresh = true;
    calm = reduced;
    finish = done;
    clock = beat = alt = lie = crouch = shake = space = nudged = 0;
    down = placed = false;
    leaving = -1;
    plan(home);
    dust.pull.value.fill(-1);
    blight.soft.value = 24;
    aim.copy(dirs[home]);
    heading.copy(dirs[order[1]]).addScaledVector(aim, -aim.dot(dirs[order[1]])).normalize();
    document.body.classList.add("cinema");
    if (calm) leave();
  }
  // Reduced motion and an impatient player both go through the dark.
  function leave() {
    if (leaving < 0 && !down) {
      leaving = 0;
      veil.classList.add("on");
      play("quake");
    }
  }
  function lay() {
    down = true;
    lie = 1;
    if (!placed) put();
    placed = true;
    empty();
  }
  function end() {
    active = false;
    lie = crouch = space = shake = 0;
    blight.soft.value = 5;
    dust.mesh.visible = false;
    document.body.classList.remove("cinema");
    skip.classList.remove("on");
    veil.classList.remove("on");
    finish();
  }
  skip.onclick = () => leave();
  addEventListener("pointerdown", () => {
    if (active) nudge();
  });

  // @frame-begin
  function drains(t: number, dt: number) {
    for (let i = 0; i < sites.length; i++) {
      const w = blight.wounds.value[i],
        k = clamp((t - begins[i]) / drainTime, 0, 1);
      if (begins[i] < -1000) continue;
      if (k > 0 && dust.pull.value[i] < 0) {
        play("boom");
        play("colourDrain");
        shake = Math.max(shake, 0.8);
      }
      if (k > 0) w.w = lerp(landReach[i] + 30, -10, k * k * (3 - 2 * k));
      dust.pull.value[i] = k > 0 ? k : -1;
    }
  }
  // Where the flight is aimed t seconds in, along the great circles.
  function trace(t: number, dt: number) {
    let leg = 0;
    while (leg < sites.length - 1 && t > passes[leg + 1]) leg++;
    const a = dirs[order[leg]],
      b = leg === sites.length - 1 ? dirs[0] : dirs[order[leg + 1]],
      k = clamp((t - passes[leg]) / Math.max(0.01, passes[leg + 1] - passes[leg]), 0, 1);
    const angle = a.angleTo(b);
    if (angle > 0.001) {
      look
        .copy(a)
        .multiplyScalar(Math.sin((1 - k) * angle) / Math.sin(angle))
        .addScaledVector(b, Math.sin(k * angle) / Math.sin(angle));
    } else look.copy(a);
    old.copy(aim);
    // Cutting the corners keeps the flight one long line.
    aim.lerp(look, 1 - Math.exp(-dt * 3.4)).normalize();
    old.subVectors(aim, old);
    if (old.lengthSq() > 1e-9) heading.lerp(old.normalize(), 1 - Math.exp(-dt * 2.6));
    // Up in the dark the lens rolls round to match the way Solen will lie.
    if (t > flight - 0.8) heading.lerp(facing, 1 - Math.exp(-dt * 2.2));
    heading.addScaledVector(aim, -aim.dot(heading)).normalize();
  }
  // Behind the aim by an amount that shrinks to nothing in high orbit.
  function hover(k: number, up: T.Vector3) {
    const back = lerp(0.42 + alt * 0.0011, 0.1, k);
    over.copy(aim).multiplyScalar(Math.cos(back)).addScaledVector(heading, -Math.sin(back)).normalize();
    eye.copy(over).multiplyScalar(R + alt);
    look.copy(aim).multiplyScalar(R * (1 - k));
    upright.copy(heading).addScaledVector(over, 0.5).normalize();
    skyUp.copy(up).lerp(over, smoothstep(alt, 6, 60)).normalize();
  }
  function aimLens(camera: T.PerspectiveCamera) {
    camera.position.copy(eye);
    matrix.lookAt(eye, look, upright);
    camera.quaternion.setFromRotationMatrix(matrix);
  }
  // Called with the lens already in its ordinary place behind Solen, which is
  // where this scene starts from and comes back to.
  function shoot(camera: T.PerspectiveCamera, dt: number, time: number, up: T.Vector3, forward: T.Vector3, altitude: number) {
    voices.step(dt);
    if (fresh) {
      fresh = false;
      fromPos.copy(camera.position);
      fromTurn.copy(camera.quaternion);
      const half = Math.min(1, camera.aspect) * Math.tan((camera.fov * Math.PI) / 360);
      orbit = R / Math.sin(Math.atan(half) * 0.7) - R;
    }
    clock += dt;
    nudged = Math.max(0, nudged - dt);
    skip.classList.toggle("on", nudged > 0 && !down && leaving < 0);
    shake *= Math.exp(-dt * 1.7);
    beat -= dt;
    dust.scale.value = innerHeight * 0.9;
    dust.mesh.visible = !down && leaving < 0;
    if (leaving >= 0) {
      leaving += dt;
      if (leaving > 1 && !down) lay();
      if (down) {
        veil.classList.remove("on");
        clock = 0;
        leaving = -1;
      }
    }
    if (down) return wake(camera, dt, time, up, forward, altitude);
    if (calm) return;
    const t = clock - rising * 0.55,
      top = rising * 0.55 + flight;
    drains(t, dt);
    if (clock < top + hold) {
      if (t > 0) trace(t, dt);
      const climb = smootherstep(t, flight * 0.66, flight + 0.5);
      alt = lerp(lerp(6, 96, smootherstep(clock, 0, rising)), orbit, climb * climb);
      space = smoothstep(alt, 170, orbit * 0.8);
      hover(climb, up);
      if (beat <= 0 && t > flight) {
        beat = 1.15;
        play("heartbeat");
      }
      aimLens(camera);
      if (clock < rising) {
        const k = smootherstep(clock, 0, rising);
        camera.position.lerpVectors(fromPos, eye, k * k);
        turn.copy(camera.quaternion);
        camera.quaternion.slerpQuaternions(fromTurn, turn, smootherstep(clock, 0, rising * 0.8));
      }
    } else {
      // Down it comes. The stop is a jolt a few metres over the grass.
      const k = clamp((clock - top - hold) / falling, 0, 1);
      if (beat > -1) {
        // Solen is moved in this frame and only drawn from the next.
        beat = -1e4;
        put();
        placed = true;
        hover(1, up);
        fromPos.copy(eye);
        aimLens(camera);
        play("whoosh");
        return;
      }
      close(up, forward, altitude, 1);
      ground.copy(eye);
      eye.lerpVectors(fromPos, ground, k * k * k);
      look.multiplyScalar(smoothstep(k, 0, 0.3));
      alt = Math.max(0, eye.length() - R - altitude);
      space = smoothstep(alt, 170, orbit * 0.8);
      upright.copy(heading).lerp(forward, smoothstep(k, 0, 0.6)).normalize();
      skyUp.copy(up);
      aimLens(camera);
      if (k >= 1) {
        lay();
        clock = 0;
        shake = 2.6;
        play("boom");
        play("quake");
      }
    }
    jolt(camera, time);
  }
  // A place beside Solen's head, from high above it (1) to low in the grass (0).
  function close(up: T.Vector3, forward: T.Vector3, altitude: number, k: number) {
    level.crossVectors(forward, up).normalize();
    look.copy(up).multiplyScalar(R + altitude + 0.35).addScaledVector(forward, 1.05);
    eye
      .copy(look)
      .addScaledVector(up, lerp(0.75, 7.5, k))
      .addScaledVector(level, lerp(2.35, 0.7, k))
      .addScaledVector(forward, lerp(1.5, -0.4, k));
    old.copy(eye).normalize();
    const floor = R + Math.max(0, height(old)) + 0.45;
    if (eye.length() < floor) eye.setLength(floor);
  }
  function wake(camera: T.PerspectiveCamera, dt: number, time: number, up: T.Vector3, forward: T.Vector3, altitude: number) {
    alt = space = 0;
    skyUp.copy(up);
    fromPos.copy(camera.position);
    fromTurn.copy(camera.quaternion);
    // Hands first, then a breath on one knee, then all the way up.
    const t = clock - settling - lying;
    lie = 1 - 0.3 * smootherstep(t, 0, 0.7) - 0.7 * smootherstep(t, 1.05, 1.95);
    crouch = 0.75 * smootherstep(t, 0.5, 1.4) * (1 - smootherstep(t, 1.75, 2.5));
    if (beat <= 0 && t < 0) {
      beat = 1.5;
      play("heartbeat");
    }
    if (calm) {
      if (t > waking) end();
      return;
    }
    const near = smootherstep(clock, 0, settling);
    close(up, forward, altitude, 1 - near);
    upright.copy(up).lerp(forward, 1 - near).normalize();
    aimLens(camera);
    const k = smootherstep(t, 0.35, waking);
    turn.copy(camera.quaternion);
    camera.position.lerp(fromPos, k);
    camera.quaternion.slerpQuaternions(turn, fromTurn, k);
    jolt(camera, time);
    if (t > waking) end();
  }
  function jolt(camera: T.PerspectiveCamera, time: number) {
    camera.rotateX(Math.sin(time * 43) * 0.0085 * shake);
    camera.rotateY(Math.sin(time * 37 + 1.3) * 0.007 * shake);
    camera.rotateZ(Math.sin(time * 31 + 2.1) * 0.01 * shake);
  }
  // Turns the figure about its feet, following the slope it lies on.
  function pose(actor: T.Object3D, up: T.Vector3, forward: T.Vector3) {
    if (lie <= 0) return;
    if (lie === 1) {
      old.copy(up).multiplyScalar(R).addScaledVector(forward, 1.6).normalize();
      slope = Math.atan2(height(old) - height(up), 1.6);
    }
    actor.position.addScaledVector(up, 0.17 * lie);
    actor.rotateX(-lie * (Math.PI / 2 - 0.05 - slope));
  }
  // Light the side of the planet that the lens can see.
  function daylight(sun: T.Vector3, origin: T.Vector3) {
    const k = smoothstep(alt, 20, 140);
    if (k <= 0) return;
    sunward.copy(over).addScaledVector(heading, 0.75).normalize().multiplyScalar(54);
    sun.sub(origin).lerp(sunward, k).setLength(54).add(origin);
  }
  // A stray jump only shows the button. A second one means it.
  function nudge() {
    if (!down && leaving < 0 && !calm && clock > 0.9) nudged = 3.2;
  }
  function press() {
    if (nudged > 0) leave();
    else nudge();
  }
  // @frame-end
  return {
    start,
    shoot,
    pose,
    press,
    daylight,
    skyUp,
    get active() {
      return active;
    },
    // Metres between the lens and the ground it left.
    get height() {
      return alt;
    },
    get space() {
      return space;
    },
    get crouch() {
      return crouch;
    },
    warmup(on: boolean) {
      dust.mesh.visible = on;
    },
  };
}

// The two flights to orbit. On the night the Hollow wakes, the lens leaves Caelumbra
// and stops high over each land in turn while its rift swallows the colour and
// tears it free, climbs until the whole world hangs in pieces below, and then
// falls back to where Caelumbra lies face down. Each time a rift closes, it
// climbs again to watch that land sink home and its colour return.
import * as T from "three";
import { play } from "./audio";
import { blight, everywhere, landHeart, landReach } from "./blight";
import { adrift, faults, order as road } from "./faults";
import { sites } from "./hollow";
import { R, height } from "./world";

const { clamp, lerp, smoothstep, smootherstep } = T.MathUtils;
const rising = 4.4,
  hold = 2.3,
  falling = 1.05,
  settling = 0.95,
  lying = 1.7,
  waking = 2.6,
  // Over each land: its colour goes, it tears free, and it climbs. Every stop is
  // a little shorter than the one before.
  drainTime = 2.5,
  parted = 2.1,
  climbing = 2.5,
  watch = 1.9,
  // How far off straight down the lens looks, in radians round the planet.
  askance = 0.28,
  // The far side of a land is foreshortened, so its middle on the page lies past
  // its middle on the ground, by this many radians.
  beyond = 0.02,
  // How much of a land's climb the lens follows.
  follow = 0.55,
  // How far the lands are flung, as seen from orbit.
  flung = 64,
  // Up, a while to watch, and down again.
  ascent = 2.9,
  vigil = 5.6,
  descent = 2,
  // A land starts to sink after a breath, and takes this long to arrive.
  breath = 0.5,
  sinking = 2.5,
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
        gl_PointSize=clamp((1.8+2.6*seed.w)*scale/max(1.,-v.z),1.5,30.)*step(.001,show);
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
  // Puts Caelumbra on the ground by the first rift, facing it.
  put: () => void,
) {
  const skip = curtain(),
    veil = document.getElementById("veil")!,
    dust = flecks(scene);
  const dirs = sites.map((s) => s.pos.clone().normalize()),
    order: number[] = [],
    // When the lens comes to rest over each land and when it moves on, in seconds.
    comes = new Float32Array(sites.length + 1),
    goes = new Float32Array(sites.length),
    // How quickly each land goes. 1 is the first.
    paces = new Float32Array(sites.length),
    begins = new Float32Array(sites.length),
    // When each land breaks away.
    breaks = new Float32Array(sites.length);
  const aim = new T.Vector3(),
    old = new T.Vector3(),
    origin = new T.Vector3(),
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
    // The same way put() turns Caelumbra: towards the first rift from its side.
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
    // The height from which one land fills the page.
    stand = 330,
    // How far the lens has followed the land it is watching as that rises.
    loft = 0,
    space = 0,
    mending = -1,
    touched = -1,
    swell = 1,
    landed = () => {},
    finish = () => {};

  function plan(home: number) {
    // Once round the planet, along the road that Caelumbra will have to mend.
    const first = road.indexOf(home);
    order.length = 0;
    for (let i = 0; i < road.length; i++) order.push(road[(first + i) % road.length]);
    let t = rising;
    order.forEach((r, i) => {
      const pace = 1 - 0.3 * (i / (order.length - 1));
      paces[r] = pace;
      if (i) t += (1.15 + 0.55 * landHeart[r].angleTo(landHeart[order[i - 1]])) * pace;
      comes[i] = t;
      begins[r] = t - 0.35 * pace;
      // The first land has lost its colour already.
      breaks[r] = i ? begins[r] + parted * pace : t - 0.3;
      goes[i] = t = breaks[r] + watch * pace;
    });
    begins[home] = -1e4;
    // The last leg climbs back over the first rift.
    comes[sites.length] = flight = t + 3.4;
  }
  function empty() {
    for (let i = 0; i < sites.length; i++) blight.wounds.value[i].w = -10;
  }
  function start(home: number, reduced: boolean, done: () => void) {
    if (active) return;
    active = fresh = true;
    calm = reduced;
    finish = done;
    clock = beat = alt = lie = crouch = shake = space = nudged = loft = 0;
    down = placed = false;
    leaving = mending = -1;
    plan(home);
    dust.pull.value.fill(-1);
    blight.soft.value = 24;
    document.body.classList.add("cinema");
    if (calm) leave();
  }
  // Every land at once: the ones still torn at this lift, and the rest at home.
  function float(metres: number) {
    for (let i = 0; i < sites.length; i++) {
      const l = faults.lands.value[i];
      if (l.w > 0 || mending < 0) l.w = metres;
    }
  }
  // Closes over a land whose rift has just healed. `home` is called as it comes
  // to rest, and `done` when the lens is back with Caelumbra.
  function mend(land: number, reduced: boolean, home: () => void, done: () => void) {
    if (active) return;
    active = fresh = true;
    calm = reduced;
    mending = land;
    touched = -1;
    landed = home;
    finish = done;
    clock = beat = alt = lie = crouch = shake = space = nudged = loft = 0;
    down = placed = false;
    leaving = -1;
    aim.copy(dirs[land]);
    dust.pull.value.fill(-1);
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
    float(adrift);
    faults.poise.value = adrift;
  }
  function end() {
    active = false;
    mending = -1;
    lie = crouch = space = shake = 0;
    blight.soft.value = 5;
    dust.mesh.visible = false;
    document.body.classList.remove("cinema");
    skip.classList.remove("on");
    veil.classList.remove("on");
    finish();
  }
  skip.onclick = () => {
    if (active) leave();
  };
  addEventListener("pointerdown", () => {
    if (active) nudge();
  });

  // @frame-begin
  function drains(t: number) {
    for (let i = 0; i < sites.length; i++) {
      // The land tears free, hangs back a moment and climbs, juddering.
      const free = clamp((t - breaks[i]) / (climbing * paces[i]), 0, 1),
        l = faults.lands.value[i];
      if (free > 0 && l.w === 0) {
        play("landBreak");
        play("quake");
        shake = 3.4;
      }
      if (free > 0 && free < 1) shake = Math.max(shake, 1.5 * (1 - free));
      l.w =
        free > 0
          ? Math.max(
              0.02,
              flung * (0.16 * smoothstep(free, 0, 0.12) + 0.84 * smootherstep(free, 0.08, 1)) +
                1.5 * Math.sin(t * 41 + i) * smoothstep(free, 0, 0.06) * (1 - smoothstep(free, 0.4, 1)),
            )
          : 0;
    }
    for (let i = 0; i < sites.length; i++) {
      const w = blight.wounds.value[i],
        k = clamp((t - begins[i]) / (drainTime * paces[i]), 0, 1);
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
  // Along the great circle from one direction to another.
  function arcTo(out: T.Vector3, a: T.Vector3, b: T.Vector3, k: number) {
    const angle = a.angleTo(b);
    if (angle < 0.001) return out.copy(b);
    const from = Math.sin((1 - k) * angle) / Math.sin(angle),
      to = Math.sin(k * angle) / Math.sin(angle);
    return out.set(a.x * from + b.x * to, a.y * from + b.y * to, a.z * from + b.z * to).normalize();
  }
  // Where the flight is aimed t seconds in. It rests on the middle of each land.
  function trace(t: number, dt: number) {
    let leg = 0;
    while (leg < sites.length - 1 && t > comes[leg + 1]) leg++;
    if (t <= comes[0]) arcTo(aim, origin, landHeart[order[0]], smootherstep(t, rising * 0.12, rising));
    else {
      const to = leg === sites.length - 1 ? dirs[0] : landHeart[order[leg + 1]];
      arcTo(aim, landHeart[order[leg]], to, smootherstep(t, goes[leg], comes[leg + 1]));
    }
    const watched = order[t > goes[leg] && leg < sites.length - 1 ? leg + 1 : leg];
    loft += (faults.lands.value[watched].w - loft) * (1 - Math.exp(-dt * 2.2));
    // The page never spins. It leans slowly round whatever it is watching.
    old.crossVectors(aim, heading);
    heading.addScaledVector(old, dt * 0.05);
    // Up in the dark the lens rolls round to match the way Caelumbra will lie.
    if (t > goes[sites.length - 1] + 0.8) {
      if (heading.dot(facing) < -0.9) heading.addScaledVector(old, dt * 2.2);
      heading.lerp(facing, 1 - Math.exp(-dt * 1.8));
    }
    heading.addScaledVector(aim, -aim.dot(heading)).normalize();
  }
  // Looks down on the aim from a little to one side, so that a land can be seen
  // to rise, and from straight above in high orbit. The aim stays centred.
  function hover(k: number, up: T.Vector3) {
    const back = lerp(Math.min(askance, (alt * 0.9) / R), 0.1, k);
    over.copy(aim).multiplyScalar(Math.cos(back)).addScaledVector(heading, -Math.sin(back)).normalize();
    eye.copy(over).multiplyScalar(R + alt);
    const far = smoothstep(alt, 6, 120);
    look
      .copy(aim)
      .addScaledVector(heading, beyond * far)
      .multiplyScalar((R + (12 + follow * loft) * far) * (1 - k));
    upright.copy(heading).addScaledVector(over, 0.5).normalize();
    skyUp.copy(up).lerp(over, smoothstep(alt, 6, 60)).normalize();
  }
  function aimLens(camera: T.PerspectiveCamera) {
    camera.position.copy(eye);
    matrix.lookAt(eye, look, upright);
    camera.quaternion.setFromRotationMatrix(matrix);
  }
  // Called with the lens already in its ordinary place behind Caelumbra, which is
  // where this scene starts from and comes back to.
  function shoot(camera: T.PerspectiveCamera, dt: number, time: number, up: T.Vector3, forward: T.Vector3, altitude: number) {
    voices.step(dt);
    if (fresh) {
      fresh = false;
      fromPos.copy(camera.position);
      fromTurn.copy(camera.quaternion);
      const half = Math.min(1, camera.aspect) * Math.tan((camera.fov * Math.PI) / 360);
      orbit = R / Math.sin(Math.atan(half) * 0.7) - R;
      stand = orbit * 0.68;
      origin.copy(up);
      if (mending < 0) {
        aim.copy(up);
        heading.copy(forward);
      }
    }
    clock += dt;
    nudged = Math.max(0, nudged - dt);
    skip.classList.toggle("on", nudged > 0 && !down && leaving < 0);
    shake *= Math.exp(-dt * 1.7);
    beat -= dt;
    dust.scale.value = innerHeight * 0.9;
    dust.mesh.visible = !down && leaving < 0;
    if (mending >= 0) return restore(camera, dt, time, up, forward, altitude);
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
    const t = clock,
      top = flight;
    drains(t);
    if (clock < top + hold) {
      trace(t, dt);
      const climb = smootherstep(t, goes[sites.length - 1], flight);
      // Each doubling of the height takes as long as the last.
      const low = Math.max(0, altitude) + 8;
      alt = lerp(low * Math.pow(stand / low, smootherstep(clock, 0, rising)), orbit, climb);
      space = smoothstep(alt, 170, orbit * 0.8);
      hover(climb, up);
      if (beat <= 0 && t > flight) {
        beat = 1.15;
        play("heartbeat");
      }
      aimLens(camera);
      if (clock < rising) {
        const k = smootherstep(clock, 0, rising * 0.45);
        camera.position.lerpVectors(fromPos, eye, k);
        turn.copy(camera.quaternion);
        camera.quaternion.slerpQuaternions(fromTurn, turn, k);
      }
    } else {
      // Down it comes. The stop is a jolt a few metres over the grass.
      const k = clamp((clock - top - hold) / falling, 0, 1);
      if (beat > -1) {
        // Caelumbra is moved in this frame and only drawn from the next.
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
      float(lerp(flung, adrift, k));
      faults.poise.value = adrift * k;
      upright.copy(heading).lerp(forward, smoothstep(k, 0, 0.6)).normalize();
      skyUp.copy(up);
      aimLens(camera);
      if (k >= 1) {
        lay();
        clock = 0;
        shake = 3.4;
        play("boom");
        play("quake");
      }
    }
    jolt(camera, time);
  }
  function arrive() {
    touched = 0;
    faults.seal.value[mending] = 1;
    faults.lands.value[mending].w = 0;
    landed();
  }
  // Up to orbit, where the land sinks back into the planet, and down again.
  function restore(camera: T.PerspectiveCamera, dt: number, time: number, up: T.Vector3, forward: T.Vector3, altitude: number) {
    const land = faults.lands.value[mending],
      wound = blight.wounds.value[mending];
    if (clock <= dt) heading.copy(forward).addScaledVector(aim, -aim.dot(forward)).normalize();
    if (leaving >= 0) {
      leaving += dt;
      if (leaving < 1) return;
      if (touched < 0) arrive();
      swell = 1;
      for (let i = 0; i < sites.length; i++) if (faults.lands.value[i].w > 0) faults.lands.value[i].w = adrift;
      faults.poise.value = 0;
      wound.w = everywhere;
      end();
      return;
    }
    const top = ascent + vigil,
      c = clock < ascent ? smootherstep(clock, 0, ascent) : clock < top ? 1 : 1 - smootherstep(clock, top, top + descent);
    // From orbit the gaps are drawn wider, so that they can be read.
    swell = lerp(1, flung / adrift, c);
    for (let i = 0; i < sites.length; i++) if (i !== mending && faults.lands.value[i].w > 0) faults.lands.value[i].w = adrift * swell;
    if (touched < 0) {
      const k = clamp((clock - ascent - breath) / sinking, 0, 1);
      land.w = Math.max(0.02, adrift * swell * (1 - Math.pow(k, 2.4)));
      wound.w = Math.min(wound.w, 16);
      if (k >= 1) {
        arrive();
        play("landHome");
        shake = 2.4;
      }
    } else {
      touched += dt;
      // It settles into place with one soft bounce.
      land.w = Math.max(0, 1.7 * Math.exp(-touched * 4.2) * Math.sin(touched * 9));
      const k = clamp((touched - 0.25) / 2.4, 0, 1);
      wound.w = Math.max(wound.w, lerp(16, landReach[mending] + 40, k * k * (3 - 2 * k)));
      // Its colours stream back out of the light they were drawn into.
      dust.pull.value[mending] = k < 1 ? 1 - k : -1;
    }
    // The land keeps the middle of the page all the way up and all the way down.
    const low = Math.max(0, altitude) + 8,
      out = low * Math.pow((stand * 1.12) / low, c),
      back = Math.min(askance + 0.08, (out * 0.9) / R);
    arcTo(aim, origin, landHeart[mending], smootherstep(c, 0.1, 0.9));
    heading.addScaledVector(aim, -aim.dot(heading)).normalize();
    old.crossVectors(aim, heading);
    const swing = 0.4 * smootherstep(clock, 0, top + descent);
    look.copy(heading).multiplyScalar(Math.cos(swing)).addScaledVector(old, Math.sin(swing));
    over.copy(aim).multiplyScalar(Math.cos(back)).addScaledVector(look, -Math.sin(back)).normalize();
    upright.copy(look).addScaledVector(over, 0.5).normalize();
    // The land lifts away from under the lens as the world comes into view, and
    // the lens stays above it.
    faults.poise.value = land.w * (1 - smoothstep(c, 0.02, 0.5));
    loft = land.w - faults.poise.value;
    eye.copy(over).multiplyScalar(R + Math.max(out + loft * (1 - smoothstep(c, 0.5, 0.95)), height(over) + loft + 5));
    look
      .copy(aim)
      .multiplyScalar(R + lerp(altitude + 1, 12, c) + follow * loft * c + loft * (1 - c));
    alt = out * smoothstep(c, 0, 0.12);
    space = smoothstep(alt, 170, orbit * 0.7);
    skyUp.copy(up).lerp(over, smoothstep(alt, 6, 60)).normalize();
    // The view of her rides on the land as well.
    fromPos.copy(camera.position).addScaledVector(up, loft);
    fromTurn.copy(camera.quaternion);
    aimLens(camera);
    const away = smootherstep(c, 0, 0.2);
    turn.copy(camera.quaternion);
    camera.position.lerpVectors(fromPos, eye, away);
    camera.quaternion.slerpQuaternions(fromTurn, turn, away);
    jolt(camera, time);
    if (clock > top + descent) end();
  }
  // A place beside Caelumbra's head, from high above it (1) to low in the grass (0).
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
  // She stays on her land as it drifts and as it sinks. Call after shoot().
  function carry(actor: T.Object3D, up: T.Vector3) {
    if (active && mending >= 0 && leaving < 0) actor.position.addScaledVector(up, faults.lands.value[mending].w - faults.poise.value);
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
    mend,
    shoot,
    pose,
    carry,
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

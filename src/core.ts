// The last part of the story. The way down opens in the ring of stones on the hill.
// Under it waits the Hollow, in the exact shape of what left it: first as an
// echo, then as a giant, and at last as an empty place that wants filling.
import * as T from "three";
import { play, theme } from "./audio";
import type { Stroke } from "./blade";
import { createBloom } from "./bloom";
import { coreFrame, createCoreArt, createEmptyShape, depth, hues, lampAngle, lampRing, rim } from "./coreArt";
import type { createEffects } from "./effects";
import type { createGloops } from "./gloops";
import {
  descent,
  echoLines,
  emptyLines,
  filled,
  flowering,
  giantLines,
  giving,
  helpers,
  visits,
  type Line,
} from "./hollow";
import type { createHud } from "./hud";
import type { FlowerBed } from "./meadowGrass";
import type { Area, Motion } from "./motion";
import type { Progress } from "./progress";
import type { Player } from "./sky";
import { createSurge } from "./surge";
import { createThorns } from "./thorns";
import { R, height, summit } from "./world";

type Act =
  | "away"
  | "falling"
  | "arrive"
  | "echo"
  | "swell"
  | "bound"
  | "bare"
  | "carry"
  | "still"
  | "filled"
  | "rising"
  | "rest";
type Move = "stalk" | "wind" | "lunge" | "open" | "gone";

const echoBlows = 9,
  giantBlows = 3,
  giantRounds = 2,
  giantSize = 3.5;
const ease = T.MathUtils.smoothstep,
  clamp = T.MathUtils.clamp;

function curtain() {
  const veil = document.createElement("div"),
    roll = document.createElement("div");
  veil.id = "veil";
  roll.id = "passed";
  roll.setAttribute("aria-live", "polite");
  roll.innerHTML = `<h2>The planet is in bloom</h2>
    <p>It was made by hands that each held it for a while and passed it on.</p>
    <ul><li><b>becool3000</b>In the Beginning</li><li><b>vendatta77</b>Above and Below</li>
    <li><b>Aaron Annuscheit</b>Secrets of the Deep</li><li><b>SarahDragon</b>Caelumbra’s Journey</li></ul>
    <p>Now it is yours. Keep exploring.</p>`;
  document.querySelector("#adventure")!.append(roll);
  document.body.append(veil);
  return {
    // @frame-begin
    draw(on: boolean, light: boolean) {
      veil.classList.toggle("on", on);
      veil.classList.toggle("light", light);
    },
    roll(on: boolean) {
      roll.classList.toggle("on", on);
    },
    // @frame-end
  };
}

export function createCore(
  scene: T.Scene,
  progress: Progress,
  m: Motion,
  hud: ReturnType<typeof createHud>,
  effects: ReturnType<typeof createEffects>,
  foes: ReturnType<typeof createGloops>,
  tale: { say(lines: Line[]): void; readonly speaking: boolean },
  go: (pos: T.Vector3, area: Area, look: T.Vector3) => void,
  morning: () => void,
  // The flight round the planet, which hands back when it is over.
  farewell: () => void,
  bed: FlowerBed,
) {
  const gate = summit.anchor,
    frame = coreFrame(gate),
    art = createCoreArt(scene, frame, gate, bed),
    shape = createEmptyShape(scene, frame),
    { it } = shape,
    ink = shape.uniforms,
    thorns = createThorns(scene),
    surge = createSurge(scene),
    bloom = createBloom(scene, bed),
    veil = curtain();
  const deep = R + depth,
    middle = frame.at(0, 0, 0, new T.Vector3()),
    chest = new T.Vector3(),
    entry = frame.at(0, 15.6, 0.05, new T.Vector3()),
    spot = new T.Vector3(),
    glide = new T.Vector3(),
    outward = new T.Vector3(),
    axis = new T.Vector3(0, 1, 0);
  surge.place(middle, frame.side, frame.back, depth);
  thorns.place(middle, frame.side, frame.back, 4, depth);
  const gateUp = gate.clone().normalize();
  art.shaft.mesh.position.copy(gate);
  art.shaft.mesh.quaternion.setFromUnitVectors(axis, gateUp);
  art.wayUp.mesh.position.copy(frame.at(0, 17.2, 0, spot));
  art.wayUp.mesh.quaternion.setFromUnitVectors(axis, spot.normalize());

  // The heart of the giant, once the thorns have let it fall.
  const heart = new T.Mesh(
    new T.IcosahedronGeometry(0.62, 2),
    new T.MeshBasicMaterial({ color: 0xc7a6ff }),
  );
  heart.visible = false;
  scene.add(heart);
  const heartAt = new T.Vector3(),
    violet = new T.Color(0xb08cff),
    warm = new T.Color(0xffd98c);

  const lamps = hues.map((_, i) => ({
    x: Math.cos(lampAngle(i)) * lampRing,
    z: Math.sin(lampAngle(i)) * lampRing,
    pos: new T.Vector3(),
    // home on its stand, held by Caelumbra, flying to the middle or given.
    state: "home" as "home" | "held" | "flying" | "given",
    fly: 0,
    // Somebody up there sent this one, and says so when it is picked up.
    friend: false,
  }));
  let act: Act = "away",
    clock = 0,
    time = 0,
    // The furthest part reached: 0 the echo, 1 the giant, 2 the empty place.
    part = 0,
    move: Move = "stalk",
    pace = 0,
    turning = 1,
    health = echoBlows,
    round = 0,
    lastStroke = 0,
    struckAt = 0,
    ringAt = 0,
    ringsLeft = 0,
    pulse = 0,
    quake = 0,
    given = 0,
    held = -1,
    warned = false,
    swell = 0,
    swept = false,
    heartTurn = 0,
    px = 0,
    pz = 15,
    lift = 0,
    label = "",
    drop = 0,
    after = -1,
    visit = 0,
    shown = false;

  if (progress.data.chapter > 2) bloom.whole();

  // ---------- setting each part ----------
  function gather() {
    given = 0;
    held = -1;
    warned = false;
    for (let i = 0; i < 8; i++) {
      const l = lamps[i];
      l.state = "home";
      l.fly = 0;
      l.friend = !!helpers[i] && (progress.data.gifts & (1 << i)) !== 0;
      art.lit[i] = 0;
    }
    art.glow();
  }
  function calm() {
    foes.dismiss();
    thorns.clear();
    surge.clear();
    heart.visible = false;
  }
  function stand(x: number, z: number, size: number) {
    it.x = x;
    it.z = z;
    it.size = size;
    it.vx = it.vz = it.lift = 0;
    it.moving = false;
    shape.motion.slash = shape.motion.armed = 0;
  }
  function mend(n: number) {
    progress.hearts = Math.min(progress.maxHearts, progress.hearts + n);
    if (n) play("change");
  }
  function begin(next: Act) {
    act = next;
    clock = 0;
    struckAt = 0;
    ink.tell.value = ink.open.value = 0;
  }
  function startEcho() {
    part = 0;
    calm();
    gather();
    begin("echo");
    shape.become(false);
    ink.fill.value = 0;
    health = echoBlows;
    stand(0, -7, 1.15);
    move = "stalk";
    pace = 1.2;
    hud.toast("The echo", "It moves as you move. Strike when it stops to breathe.", 5, 4);
  }
  function startGiant() {
    part = 1;
    calm();
    gather();
    begin("swell");
    shape.become(false);
    ink.fill.value = 0;
    stand(0, 0, Math.max(it.size, 1.15));
    round = 0;
    tale.say(giantLines[0]);
    quake = 1;
    play("quake");
  }
  function bind() {
    begin("bound");
    thorns.grow(4);
    ringsLeft = 2 + round;
    ringAt = 2.6;
    health = giantBlows;
    play("rumble");
    quake = Math.max(quake, 0.6);
    hud.toast("Thorns of the Hollow", "They hold its heart out of reach. Jump the waves and cut them down.", 4.5, 4);
    if (round > 0) {
      tale.say(giantLines[1]);
      for (let i = 0; i < 3; i++) {
        const a = 0.6 + (i * Math.PI * 2) / 3;
        foes.summon(frame.at(Math.cos(a) * 9, Math.sin(a) * 9, 0, spot), 1.15, 2, "core");
      }
    }
  }
  function bare() {
    begin("bare");
    ringsLeft = 1;
    ringAt = 3.4;
    heartTurn = Math.atan2(pz, px);
    heartAt.copy(chest);
    play("ring");
    hud.toast("Its heart has fallen", "Strike it before the thorns grow back.", 4, 4);
  }
  function startCarry() {
    part = 2;
    calm();
    gather();
    begin("carry");
    shape.become(false);
    ink.fill.value = 0;
    stand(0, 0, giantSize);
    ringsLeft = 1;
    ringAt = 7;
  }
  function takeUp(i: number) {
    held = i;
    lamps[i].state = "held";
    play("pearl");
    effects.burst(lamps[i].pos, hues[i], m.reduced ? 4 : 16, 1.1);
    if (!given) hud.toast("A shard of the heart", "Carry it to the middle. Bring all eight, in any order.", 5, 4);
    if (lamps[i].friend) {
      lamps[i].friend = false;
      tale.say([helpers[i]!]);
    }
  }
  function send(i: number) {
    const l = lamps[i];
    l.state = "flying";
    l.fly = 0;
    held = -1;
    play("whoosh");
  }
  function receive(i: number) {
    lamps[i].state = "given";
    art.lit[i] = 1;
    art.glow();
    given++;
    play("shardGive");
    quake = Math.max(quake, 0.25);
    effects.burst(chest, hues[i], m.reduced ? 6 : 34, 1.7);
    ink.flash.value = 0.8;
    m.delight = 0.7;
    tale.say([giving[given - 1]]);
    if (given === 4) {
      surge.clear();
      hud.toast("The waves have stopped", "It is listening now.", 4.5, 4);
    }
    if (given === 8) {
      begin("still");
      mend(9);
    } else hud.toast("The Hollow is holding " + given + " / 8", "Bring it another. Any of them will do.", 3, 3);
  }
  function embrace() {
    begin("filled");
    shape.become(true);
    shape.motion.delight = 1.2;
    m.delight = 1.4;
    progress.bloom();
    theme(1);
    play("bloomRise");
    effects.burst(chest, 0xffe3a0, m.reduced ? 10 : 90, 2.4);
    tale.say(filled);
  }
  function rest() {
    calm();
    begin("rest");
    shape.become(true);
    ink.fill.value = 1;
    stand(0, 0, 1);
    for (let i = 0; i < 8; i++) {
      lamps[i].state = "home";
      art.lit[i] = 1;
    }
    art.glow();
    theme(1);
  }
  function arrive() {
    go(entry, "core", middle);
    pulse = 0.8;
    if (progress.data.chapter > 2) return rest();
    theme(0);
    if (part === 1) return startGiant();
    if (part === 2) return startCarry();
    startEcho();
    begin("arrive");
    stand(0, 0, 1.15);
    tale.say(descent);
  }
  function descend() {
    drop = 1.05;
    veil.draw(true, false);
    play("riftOpen");
  }
  function ascend(blooming: boolean) {
    begin("rising");
    swept = blooming;
    veil.draw(true, true);
    play("whoosh");
  }
  function surface() {
    calm();
    act = "away";
    held = -1;
    if (swept) {
      bloom.plant();
      morning();
    }
    outward.copy(frame.back).multiplyScalar(8.8).add(gate).normalize();
    spot.copy(outward).multiplyScalar(R + height(outward) + 0.4);
    go(spot, "meadow", glide.copy(gate).addScaledVector(frame.back, 40));
    veil.draw(false, true);
    if (swept) {
      after = 0;
      bloom.from(spot);
      play("bloomRise");
    } else theme(-1);
  }
  // Somebody left by the Journal, or fell and woke up somewhere else.
  function leave() {
    // Never past the ending: the Hollow is full, and the planet has yet to see it.
    if (act === "filled" || (act === "rising" && swept)) {
      swept = true;
      surface();
      return;
    }
    calm();
    act = "away";
    held = -1;
    label = "";
    theme(-1);
    veil.draw(false, false);
  }

  // @frame-begin
  function gap() {
    return Math.hypot(it.x - px, it.z - pz);
  }
  function face(x: number, z: number, rate: number, dt: number) {
    const now = Math.atan2(it.faceX, it.faceZ),
      want = Math.atan2(x - it.x, z - it.z),
      turn = Math.atan2(Math.sin(want - now), Math.cos(want - now)) * (1 - Math.exp(-dt * rate));
    it.faceX = Math.sin(now + turn);
    it.faceZ = Math.cos(now + turn);
  }
  function keepIn() {
    const r = Math.hypot(it.x, it.z),
      most = rim - 3;
    if (r > most) {
      it.x *= most / r;
      it.z *= most / r;
    }
  }
  function vanish() {
    move = "gone";
    pace = 0.95;
    effects.burst(shape.mark, 0x8f6bff, m.reduced ? 6 : 30, 1.6);
    play("splat");
  }
  // The echo circles, draws itself up, lunges and has to catch its breath.
  function duel(dt: number, centre: T.Vector3, stroke: Stroke | null, p: Player) {
    const g = shape.motion,
      calmness = health / echoBlows;
    pace -= dt;
    it.vx = it.vz = 0;
    it.moving = true;
    ink.tell.value += ((move === "wind" || move === "lunge" ? 1 : 0) - ink.tell.value) * (1 - Math.exp(-dt * 14));
    ink.open.value += ((move === "open" ? 1 : 0) - ink.open.value) * (1 - Math.exp(-dt * 9));
    g.armed = move === "gone" ? 0 : 2;
    let hurt = false;
    if (move === "stalk") {
      face(px, pz, 9, dt);
      const d = Math.max(0.5, gap()),
        inX = (px - it.x) / d,
        inZ = (pz - it.z) / d,
        close = clamp((d - 5.4) * 1.6, -5, 5);
      it.vx = inX * close - inZ * turning * 4.1;
      it.vz = inZ * close + inX * turning * 4.1;
      if (pace <= 0) {
        move = "wind";
        pace = 0.5 + 0.2 * calmness;
        play("hollowWave");
      }
    } else if (move === "wind") {
      face(px, pz, 12, dt);
      it.moving = false;
      if (pace <= 0) {
        move = "lunge";
        pace = 0.46;
        g.slashKind = (g.slashKind + 1) % 2;
        play("bladeSwing");
      }
    } else if (move === "lunge") {
      const k = 1 - pace / 0.46;
      g.slash = clamp(k, 0.01, 0.98);
      it.vx = it.faceX * 14 * (1 - k * 0.6);
      it.vz = it.faceZ * 14 * (1 - k * 0.6);
      if (gap() < 1.75 && lift < 1.5) hurt = foes.wound(p, m, centre, shape.mark);
      if (pace <= 0) {
        g.slash = 0;
        move = "open";
        pace = 1.05 + 0.45 * calmness;
      }
    } else if (move === "open") {
      it.moving = false;
      face(px, pz, 3, dt);
      if (pace <= 0) {
        move = "stalk";
        pace = 0.9 + calmness * 0.9;
        turning = -turning;
      }
    } else {
      it.size = 0.001;
      if (pace <= 0) {
        // It steps out of the dark on the far side.
        const a = Math.atan2(pz, px) + Math.PI + turning * 0.5;
        it.x = Math.cos(a) * 9;
        it.z = Math.sin(a) * 9;
        it.size = 1.15;
        effects.burst(frame.at(it.x, it.z, 1, spot), 0x8f6bff, 16, 1.2);
        move = "stalk";
        pace = 0.8;
      }
      return hurt;
    }
    it.x += it.vx * dt;
    it.z += it.vz * dt;
    keepIn();
    if (struckAt > 0) return hurt;
    const d = shape.mark.distanceTo(centre),
      cut = stroke !== null && stroke.id !== lastStroke && d < stroke.reach + 0.45,
      blow = (m.struck && d < 4.2) || ((m.roll > 0 || m.dive > 0 || m.boost > 0) && d < 1.6 && move === "open");
    if (!cut && !blow) return hurt;
    if (stroke) lastStroke = stroke.id;
    struckAt = 0.26;
    health--;
    ink.flash.value = 1;
    quake = Math.max(quake, 0.25);
    play("bladeHit");
    effects.burst(shape.mark, 0xc7a6ff, 12, 1.2);
    // A blow in the back foot sends it reeling. One in the lunge does not.
    if (move !== "lunge") {
      it.x += ((it.x - px) / Math.max(0.5, d)) * 0.7;
      it.z += ((it.z - pz) / Math.max(0.5, d)) * 0.7;
      if (move !== "open") {
        move = "open";
        pace = 0.55;
      }
    }
    if (health <= 0) {
      tale.say(echoLines[2]);
      mend(2);
      play("thornBreak");
      startGiant();
    } else if (health % 3 === 0) {
      tale.say(echoLines[2 - health / 3]);
      vanish();
      ringAt = 1.6;
      ringsLeft = 1;
    }
    return hurt;
  }
  // Rings roll out from the middle in sets, with quiet between them.
  function waves(dt: number, centre: T.Vector3, count: number, every: number) {
    ringAt -= dt;
    if (ringAt <= 0) {
      surge.send();
      play("hollowWave");
      ringsLeft--;
      if (ringsLeft > 0) ringAt = 0.95;
      else {
        ringsLeft = count;
        ringAt = every;
      }
    }
    return surge.step(dt, centre);
  }
  function tower(dt: number, centre: T.Vector3, stroke: Stroke | null) {
    face(px, pz, 1.6, dt);
    if (act === "swell") {
      it.size = T.MathUtils.lerp(1.15, giantSize, ease(clock, 0.4, 2.6));
      if (clock > 3) bind();
      return false;
    }
    if (act === "bound") {
      const hit = thorns.strike(centre, stroke, m.struck, m.form === "base" ? 1 : 2);
      if (hit) {
        const broken = hit.blows <= 0;
        play(broken ? "thornBreak" : "bladeHit");
        quake = Math.max(quake, broken ? 0.4 : 0.2);
        effects.burst(hit.mark, broken ? 0xb58cff : 0x7a4fd0, broken ? 20 : 9, 1.1);
        if (!thorns.standing()) bare();
      }
      return waves(dt, centre, 2 + round, 5.4);
    }
    // The heart rolls slowly round the giant's feet.
    heartTurn += dt * (0.42 + 0.16 * round);
    frame.at(Math.cos(heartTurn) * 3.7, Math.sin(heartTurn) * 3.7, 1.05 + 0.12 * Math.sin(time * 3), spot);
    heartAt.lerp(spot, 1 - Math.exp(-dt * 4.5));
    if (struckAt <= 0) {
      const d = heartAt.distanceTo(centre),
        cut = stroke !== null && stroke.id !== lastStroke && d < stroke.reach + 0.6,
        blow = (m.struck && d < 4.2) || ((m.roll > 0 || m.dive > 0 || m.boost > 0) && d < 1.7);
      if (cut || blow) {
        if (stroke) lastStroke = stroke.id;
        struckAt = 0.26;
        health--;
        quake = Math.max(quake, 0.35);
        ink.flash.value = 0.7;
        play("bladeHit");
        effects.burst(heartAt, health ? 0xc7a6ff : 0xffd98c, 16, 1.5);
        if (health <= 0) {
          round++;
          heart.visible = false;
          play("thornBreak");
          if (round < giantRounds) bind();
          else {
            mend(2);
            tale.say(emptyLines);
            startCarry();
          }
          return false;
        }
      }
    }
    if (clock > 11) {
      bind();
      return false;
    }
    return waves(dt, centre, 1, 4.6);
  }
  function offering(dt: number, centre: T.Vector3, stroke: Stroke | null, p: Player) {
    const full = given / 8;
    face(px, pz, 2, dt);
    it.size += (T.MathUtils.lerp(giantSize, 1, ease(full, 0.05, 1)) - it.size) * (1 - Math.exp(-dt * 1.3));
    if (stroke && !warned && gap() < stroke.reach + it.size * 0.4) {
      warned = true;
      hud.toast("The blade passes through", "There is nothing there to cut. Bring it a shard.", 4.5, 4);
    }
    let hurt = false;
    if (given < 4 && waves(dt, centre, 1, held >= 0 ? 3.9 : 5.2)) {
      hurt = foes.wound(p, m, centre, middle);
      if (hurt && held >= 0) {
        lamps[held].state = "home";
        effects.burst(centre, hues[held], 14, 1.3);
        held = -1;
      }
    }
    for (let i = 0; i < 8; i++) {
      const l = lamps[i];
      if (l.state === "home" && held < 0 && Math.hypot(l.x - px, l.z - pz) < 1.9) takeUp(i);
      else if (l.state === "flying") {
        l.fly += dt * 1.25;
        if (l.fly >= 1) {
          receive(i);
          if (act !== "carry") return hurt;
        }
      }
    }
    if (held >= 0 && Math.hypot(px, pz) < 2.2 + it.size * 0.45) send(held);
    return hurt;
  }
  function find(centre: T.Vector3) {
    const k = deep / Math.max(0.2, spot.copy(centre).normalize().dot(frame.up));
    px = spot.dot(frame.side) * k;
    pz = spot.dot(frame.back) * k;
    lift = centre.length() - deep - 0.83;
  }
  // Up on the ground again, with everything in flower.
  function epilogue(dt: number) {
    if (after < 0) return;
    // Everybody says goodbye along the last flight, and the names follow it. With
    // less motion the words are heard here by the ring instead.
    if (after === 0 && !m.reduced) {
      after = 20.9;
      farewell();
      return;
    }
    // The names wait until everybody has finished speaking.
    if (after < 21 && after + dt >= 21 && tale.speaking) return;
    const was = after;
    after += dt;
    if (was < 1.6 && after >= 1.6) tale.say(flowering);
    if (was < 21 && after >= 21) {
      veil.roll(true);
      progress.part();
    }
    if (was < 37 && after >= 37) {
      veil.roll(false);
      theme(-1);
      after = -1;
    }
  }
  // Returns true when Caelumbra has been hurt.
  function step(dt: number, area: Area, centre: T.Vector3, stroke: Stroke | null, p: Player) {
    time += dt;
    label = "";
    quake *= Math.exp(-dt * 0.9);
    if (drop > 0) {
      drop -= dt;
      if (drop <= 0) {
        arrive();
        veil.draw(false, false);
      }
      return false;
    }
    if (area !== "core") {
      if (act !== "away") leave();
      epilogue(dt);
      if (area === "meadow" && progress.data.chapter > 1 && centre.distanceToSquared(gate) < 4.6 * 4.6)
        label = progress.data.chapter > 2 ? "Visit the heart" : "Go down to the core";
      return false;
    }
    if (act === "away") return false;
    find(centre);
    clock += dt;
    struckAt = Math.max(0, struckAt - dt);
    pulse -= dt;
    if (pulse <= 0) {
      pulse = act === "echo" ? 1.25 : act === "bound" || act === "bare" ? 1.05 : 1.5 + given * 0.1;
      play("heartbeat");
    }
    let hurt = false;
    if (act === "arrive") {
      face(px, pz, 4, dt);
      if (clock > 3 && !tale.speaking) {
        begin("echo");
        hud.toast("The echo", "It moves as you move. Strike when it stops to breathe.", 5, 4);
      }
    } else if (act === "echo") {
      hurt = duel(dt, centre, stroke, p);
      if (act === "echo" && health <= echoBlows - 3 && waves(dt, centre, 1, health <= 3 ? 4.2 : 6))
        hurt = foes.wound(p, m, centre, middle) || hurt;
    } else if (act === "swell" || act === "bound" || act === "bare") {
      if (tower(dt, centre, stroke)) hurt = foes.wound(p, m, centre, middle);
    } else if (act === "carry") hurt = offering(dt, centre, stroke, p);
    else if (act === "still") {
      face(px, pz, 3, dt);
      it.size += (1 - it.size) * (1 - Math.exp(-dt * 1.5));
      if (gap() < 3.6 && clock > 2.5 && !tale.speaking) label = "Stay with it";
    } else if (act === "filled") {
      face(px, pz, 4, dt);
      it.moving = true;
      shape.motion.idle = clock % 9;
      if (clock > 5 && !tale.speaking) ascend(true);
    } else if (act === "rest") {
      face(px, pz, 4, dt);
      it.moving = true;
      // A small wave now and then for whoever has come to visit.
      shape.motion.idle = clock % 14;
      // The way up is offered from anywhere, so that no one has to look for it.
      label = gap() < 3 ? "Sit with it a while" : "Climb back up";
    } else if (act === "rising" && clock > 1.05) {
      surface();
      return false;
    }
    shape.step();
    return hurt;
  }
  function draw(dt: number, area: Area | "hidden", eyeUp: T.Vector3, pos: T.Vector3) {
    const under = area === "core";
    shown = under;
    art.root.visible = art.lawn.visible = under;
    art.gateway(area === "meadow" && pos.distanceToSquared(gate) < 330 * 330, progress.data.chapter > 1, progress.data.rifts);
    art.shaft.time.value = art.wayUp.time.value = art.clock.value = m.reduced ? time * 0.3 : time;
    art.shaft.strength.value = progress.data.chapter > 2 ? 0.3 : 0.55;
    art.wayUp.mesh.visible = under && act === "rest";
    bloom.frame(dt, time, area === "meadow", pos, eyeUp, progress.data.detail, m.reduced);
    shape.draw(dt, time, under && move !== "gone");
    if (act !== "echo") move = "stalk";
    if (!under) {
      heart.visible = false;
      for (let i = 0; i < 8; i++) art.shards[i].visible = false;
      surge.frame(false);
      thorns.frame(dt, time, false, chest);
      return;
    }
    const done = act === "filled" || act === "rest" || act === "rising",
      full = done ? 1 : given / 8;
    art.dawn.value += ((done ? 1 : full * 0.55) - art.dawn.value) * (1 - Math.exp(-dt * 0.9));
    art.bloom.value += ((done ? 24 : given * 1.5) - art.bloom.value) * (1 - Math.exp(-dt * (done ? 0.8 : 1.5)));
    art.spring.value.w = art.bloom.value < 0.1 ? 0 : art.bloom.value + 2.6;
    ink.fill.value += (full - ink.fill.value) * (1 - Math.exp(-dt * 1.4));
    frame.at(it.x + it.faceX * 0.1 * it.size, it.z + it.faceZ * 0.1 * it.size, it.lift + 1.12 * it.size, chest);
    surge.frame(true);
    thorns.frame(dt, time, true, chest);
    swell = act === "bare" ? Math.min(1, swell + dt * 3) : 0;
    heart.visible = act === "bare";
    if (heart.visible) {
      heart.position.copy(heartAt);
      heart.scale.setScalar((0.8 + 0.2 * Math.sin(time * 6)) * swell);
      heart.material.color.copy(violet).lerp(warm, struckAt > 0 ? 1 : 0.25 + 0.25 * Math.sin(time * 6));
    }
    for (let i = 0; i < 8; i++) {
      const l = lamps[i],
        mesh = art.shards[i];
      mesh.visible = l.state !== "given" || done;
      if (!mesh.visible) continue;
      frame.at(l.x, l.z, 1.62 + 0.09 * Math.sin(time * 1.7 + i), spot);
      if (l.state === "held") {
        outward.copy(pos).normalize();
        spot.copy(pos).addScaledVector(outward, 2.35 + 0.08 * Math.sin(time * 3));
        l.pos.lerp(spot, 1 - Math.exp(-dt * 11));
      } else if (l.state === "flying") {
        l.pos.lerp(chest, 1 - Math.exp(-dt * (3 + l.fly * 9)));
      } else l.pos.lerp(spot, 1 - Math.exp(-dt * (l.pos.lengthSq() < 1 ? 1e4 : 4)));
      mesh.position.copy(l.pos);
      mesh.quaternion.setFromUnitVectors(axis, outward.copy(l.pos).normalize());
      mesh.rotateY(time * (l.state === "home" ? 0.6 : 2.2) + i);
      mesh.scale.setScalar(l.state === "flying" ? 1 - 0.55 * l.fly : 1);
    }
  }
  // Keeps Caelumbra on the floor and out from under the giant's feet.
  function clampWalk(up: T.Vector3) {
    const k = deep / Math.max(0.2, up.dot(frame.up)),
      x = up.dot(frame.side) * k,
      z = up.dot(frame.back) * k,
      r = Math.hypot(x, z);
    if (r > rim) frame.at((x * rim) / r, (z * rim) / r, 0, up).normalize();
    const wide = act === "echo" || act === "arrive" ? 0 : 0.35 + it.size * 0.42,
      dx = x - it.x,
      dz = z - it.z,
      d = Math.hypot(dx, dz);
    if (wide && d < wide && act !== "away")
      frame.at(it.x + (dx / Math.max(d, 0.01)) * wide, it.z + (dz / Math.max(d, 0.01)) * wide, 0, up).normalize();
  }
  function light(sun: T.DirectionalLight, fill: T.HemisphereLight, air: T.Color, fog: T.FogExp2, actor: T.Vector3) {
    const d = art.dawn.value;
    sun.position.copy(actor).addScaledVector(frame.up, 44).addScaledVector(frame.side, 17).addScaledVector(frame.back, 15);
    sun.color.setHex(0xc9bcff).lerp(outTone.setHex(0xffedc6), d);
    sun.intensity = 1.9 + 0.55 * d;
    fill.color.setHex(0xa99cf0).lerp(outTone.setHex(0xfffbff), d);
    fill.groundColor.setHex(0x47357c).lerp(outTone.setHex(0xffe0b5), d);
    fill.intensity = 1.5;
    air.setHex(0x2a2050).lerp(outTone.setHex(0xffd9ae), d);
    fog.color.copy(air);
    fog.density = 0.009 - 0.004 * d;
  }
  // @frame-end
  const outTone = new T.Color();
  return {
    step,
    frame: draw,
    clampWalk,
    light,
    walls: art.walls,
    stones: art.stones,
    level: depth,
    entry,
    gate,
    get label() {
      return label;
    },
    get quake() {
      return quake;
    },
    get inside() {
      return shown;
    },
    get state() {
      return { act, part, health, given };
    },
    use() {
      if (!label || drop > 0) return false;
      if (act === "away") descend();
      else if (act === "still") embrace();
      // Whoever closed the game before the goodbyes hears them on the next way up.
      else if (label === "Climb back up") ascend(progress.data.chapter < 4);
      else tale.say(visits[visit++ % visits.length]);
      return true;
    },
    // Losing every heart starts the same part again, never the whole descent.
    fallen() {
      if (act === "away" || act === "rest") return;
      if (part === 2) startCarry();
      else if (part === 1) startGiant();
      else startEcho();
    },
    // What the blade should turn towards.
    target(centre: T.Vector3) {
      if (act === "echo" && move !== "gone") return shape.mark.distanceToSquared(centre) < 25 ? shape.mark : null;
      if (act === "bound") return thorns.nearest(centre);
      return act === "bare" && heartAt.distanceToSquared(centre) < 25 ? heartAt : null;
    },
    // Opens at a later part. See ?core in HANDOFF.md.
    rehearse(from: number) {
      if (from === 6) {
        swept = true;
        surface();
        return;
      }
      part = Math.min(2, from - 1);
      arrive();
      if (from === 4) {
        for (let i = 0; i < 8; i++) {
          lamps[i].state = "given";
          art.lit[i] = 1;
        }
        art.glow();
        given = 8;
        begin("still");
      }
    },
    // Keeps the flowers and the lights moving while play is standing still.
    idle(dt: number) {
      time += dt;
    },
    warmup(on: boolean) {
      art.root.visible = art.lawn.visible = heart.visible = art.wayUp.mesh.visible = on;
      art.gateway(on, on, progress.data.rifts);
      for (const s of art.shards) s.visible = on;
      shape.warmup(on);
      if (!on) shape.become(act === "rest" || act === "filled");
      thorns.warmup(on);
      surge.warmup(on);
      bloom.warmup(on);
    },
  };
}

// The Hollow wakes. This file keeps the thread of the story: the tremors, the
// rifts that open in the ground, the fight to close each one and the voices
// that speak over play. The player always keeps the controls.
import * as T from "three";
import { point } from "./atlas";
import { play } from "./audio";
import { blight } from "./blight";
import type { Stroke } from "./blade";
import type { Device } from "./controls";
import type { createEffects } from "./effects";
import type { createGloops } from "./gloops";
import type { createHud } from "./hud";
import type { Area, Motion } from "./motion";
import type { Progress } from "./progress";
import { createRift } from "./rift";
import { R, height } from "./world";

export const shardCount = 8;
type Foe = [size: number, blows: number];
type Line = [who: string, words: string];
type Site = { title: string; pos: T.Vector3; radius: number; waves: Foe[][]; closed: Line[] };

const elder = "Headland Guardian";
export const sites: Site[] = [
  {
    title: "The torn headland",
    pos: point("meadow", 26, -6),
    radius: 23,
    waves: [
      [
        [1, 1],
        [1, 1],
        [1.1, 1],
      ],
      [
        [1, 1],
        [1.15, 2],
        [1, 1],
        [1.15, 2],
      ],
      [
        [2, 5],
        [1, 1],
        [1, 1],
      ],
    ],
    closed: [
      [elder, "The colour comes home. Look, the grass remembers how to stand."],
      [elder, "That is a shard of the planet’s heart, Solen. The Hollow broke it into eight."],
      [elder, "Seven more rifts, and each one leads down. Close them all and the way to the core will open."],
    ],
  },
];
const waking: Line[] = [
  [elder, "Solen. Something under the world has woken."],
  [elder, "It is the Hollow. It was here before the light, and it wants the quiet back."],
  [elder, "It has torn the headland open. Take up your blade."],
];
const swingHint: Record<Device, string> = {
  keys: "Press F to swing, or click while the mouse is locked. Press again to combo.",
  pad: "Press RB to swing. Press again to combo.",
  touch: "Tap Blade to swing. Tap again to combo.",
};

// One line at a time, long enough to read and quick to get out of the way.
function voice() {
  const box = document.createElement("div");
  box.id = "tale";
  box.setAttribute("aria-live", "polite");
  const who = document.createElement("b"),
    words = document.createElement("span");
  box.append(who, words);
  document.querySelector("#adventure")!.append(box);
  const queue: Line[] = [];
  let left = 0,
    gap = 0;
  function next() {
    const line = queue.shift()!;
    who.textContent = line[0];
    words.textContent = line[1];
    left = 2.1 + line[1].length * 0.052;
    box.classList.add("on");
  }
  function rest() {
    box.classList.remove("on");
    gap = 0.5;
  }
  return {
    say(lines: Line[]) {
      queue.push(...lines);
    },
    get speaking() {
      return left > 0 || queue.length > 0;
    },
    // @frame-begin
    step(dt: number) {
      if (left > 0) {
        left -= dt;
        if (left <= 0) rest();
      } else if (gap > 0) gap -= dt;
      else if (queue.length) next();
    },
    // @frame-end
  };
}

const near = 13.5,
  far = 44,
  blows = 4;

export function createStory(
  scene: T.Scene,
  progress: Progress,
  m: Motion,
  hud: ReturnType<typeof createHud>,
  effects: ReturnType<typeof createEffects>,
  foes: ReturnType<typeof createGloops>,
  guide: (pos: T.Vector3, title: string) => void,
  arrive: (pos: T.Vector3) => void,
  told: boolean,
) {
  const tale = voice(),
    rift = createRift(scene);
  const start = point("meadow", 0, 0);
  const violet = blight.rim.value.clone(),
    gold = new T.Color(0x6b4308);
  const spot = new T.Vector3(),
    up = new T.Vector3(),
    side = new T.Vector3(),
    ahead = new T.Vector3();
  const size = sites.map(() => 0);
  let clock = 0,
    beat = 0,
    quake = 0,
    current = -1,
    phase: "torn" | "battle" | "bare" | "heal" = "torn",
    wait = 0,
    wave = 0,
    health = blows,
    struckAt = 0,
    lastStroke = 0,
    open = 0,
    time = 0,
    opened = false,
    taught = false;

  const closed = (i: number) => (progress.data.rifts & (1 << i)) !== 0;
  const waiting = (i: number) => told && !closed(i) && (i === 0 ? opened || progress.data.chapter > 0 : progress.data.chapter > 0);

  function focus(i: number) {
    foes.dismiss();
    current = i;
    phase = "torn";
    wave = 0;
    open = 0;
    health = blows;
    rift.healing.value = 0;
    if (i < 0) return;
    rift.place(sites[i].pos);
    up.copy(sites[i].pos).normalize();
    side.set(1, 0, 0);
    if (Math.abs(up.x) > 0.9) side.set(0, 0, 1);
    side.projectOnPlane(up).normalize();
    ahead.crossVectors(up, side);
  }
  function tremor() {
    quake = 0.55;
    play("quake");
    hud.toast("A tremor", "Something moved, far below.", 4.5, 3);
  }
  function tear() {
    opened = true;
    quake = 1.35;
    play("quake");
    play("riftOpen");
    tale.say(waking);
    guide(sites[0].pos, "The torn ground");
  }
  function teach(device: Device) {
    taught = true;
    hud.toast("The Wayfinder Blade", swingHint[device], 7, 4);
  }
  function close() {
    phase = "heal";
    wait = 0;
    foes.dismiss();
    quake = 0.7;
    play("riftHeal");
    effects.burst(rift.heart, 0xffd36b, m.reduced ? 6 : 40, 1.7);
    m.delight = 0.9;
  }
  function finish(i: number) {
    progress.heal(i);
    arrive(sites[i].pos);
    play("treasure");
    play("pearl");
    hud.toast("Heart shard " + progress.shards + " / " + shardCount, sites[i].title + " is whole again.", 5, 4);
    tale.say(sites[i].closed);
    blight.rim.value.copy(violet);
    focus(-1);
  }

  // @frame-begin
  function send(list: Foe[]) {
    const turn = wave * 1.1 + 0.5;
    for (let i = 0; i < list.length; i++) {
      const a = turn + (i * 6.283) / list.length,
        r = 3.9 + (i % 2) * 1.1;
      spot
        .copy(sites[current].pos)
        .addScaledVector(side, Math.cos(a) * r)
        .addScaledVector(ahead, Math.sin(a) * r)
        .normalize();
      foes.summon(spot.multiplyScalar(R + height(spot)), list[i][0], list[i][1]);
    }
    play("rumble");
    quake = Math.max(quake, 0.35);
  }
  function hitHeart(centre: T.Vector3, stroke: Stroke | null) {
    if (struckAt > 0) return;
    const d = rift.heart.distanceTo(centre);
    const cut = stroke && stroke.id !== lastStroke && d < stroke.reach + 0.9;
    const blow = (m.struck && d < 4.4) || ((m.roll > 0 || m.dive > 0 || m.boost > 0) && d < 1.9);
    if (!cut && !blow) return;
    if (stroke) lastStroke = stroke.id;
    struckAt = 0.24;
    health--;
    rift.flash.value = 1;
    quake = Math.max(quake, 0.3);
    play("bladeHit");
    effects.burst(rift.heart, health ? 0xa678ff : 0xffd36b, 12, 1.2);
    if (!health) close();
    else if (health === 2) send(sites[current].waves[0]);
  }
  function prologue(dt: number, centre: T.Vector3) {
    if (opened || centre.distanceToSquared(start) > 95 * 95) return;
    clock += dt;
    if (beat === 0 && clock > 7) {
      beat = 1;
      tremor();
    } else if (beat === 1 && clock > 18) {
      beat = 2;
      tear();
    }
  }
  function step(dt: number, area: Area, centre: T.Vector3, stroke: Stroke | null, device: Device) {
    if (!told) return;
    tale.step(dt);
    if (area !== "meadow") {
      if (current >= 0) focus(-1);
      return;
    }
    if (progress.data.chapter === 0) prologue(dt, centre);
    if (phase !== "heal") {
      let best = -1,
        d = Infinity;
      for (let i = 0; i < sites.length; i++) {
        if (!waiting(i)) continue;
        const gap = sites[i].pos.distanceToSquared(centre);
        if (gap < d) {
          d = gap;
          best = i;
        }
      }
      if (best !== current) focus(best);
    }
    if (current < 0) return;
    const site = sites[current],
      gap = site.pos.distanceTo(centre);
    wait += dt;
    struckAt = Math.max(0, struckAt - dt);
    if (phase !== "torn" && phase !== "heal" && gap > far) {
      foes.dismiss();
      phase = "torn";
      wave = 0;
      health = blows;
    }
    if (phase === "torn") {
      if (gap < near + 7 && !taught && open > 0.6) teach(device);
      if (gap < near && open > 0.95) {
        phase = "battle";
        wait = 0;
        send(site.waves[wave]);
      }
    } else if (phase === "battle") {
      if (wait > 1.1 && !foes.standing()) {
        wait = 0;
        wave++;
        if (wave < site.waves.length) send(site.waves[wave]);
        else {
          phase = "bare";
          hud.toast("The rift is bare", "Strike its heart.", 3.5, 4);
          play("ring");
        }
      }
    } else if (phase === "bare") hitHeart(centre, stroke);
    else if (wait > 2.8) finish(current);
  }
  // Losing every heart sends the shadows back, but not the progress made.
  function fallen() {
    foes.dismiss();
    if (phase !== "heal") phase = "torn";
    if (current >= 0 && wave >= sites[current].waves.length) wave = sites[current].waves.length - 1;
    health = blows;
  }
  function frame(dt: number, shown: boolean) {
    time += dt;
    quake *= Math.exp(-dt * 0.75);
    if (quake < 0.002) quake = 0;
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i],
        healing = phase === "heal" && i === current;
      const goal = waiting(i) && !healing ? s.radius : 0;
      size[i] += T.MathUtils.clamp(goal - size[i], -dt * 13, dt * 8);
      blight.wounds.value[i].set(s.pos.x, s.pos.y, s.pos.z, size[i]);
    }
    if (current < 0) {
      rift.frame(dt, time, false, 0, false, m.reduced);
      return;
    }
    const mending = phase === "heal";
    open += T.MathUtils.clamp((mending ? 0 : 1) - open, -dt * 0.42, dt * 0.7);
    if (mending) {
      rift.healing.value = Math.min(1, rift.healing.value + dt * 2.4);
      blight.rim.value.lerp(gold, 1 - Math.exp(-dt * 6));
    }
    rift.frame(dt, time, shown, open, phase === "bare" || mending, m.reduced);
  }
  // @frame-end
  return {
    step,
    frame,
    fallen,
    warmup: rift.warmup,
    // The heart joins the blade's targets once nothing guards it.
    heart(centre: T.Vector3) {
      return phase === "bare" && rift.heart.distanceToSquared(centre) < 25 ? rift.heart : null;
    },
    get quake() {
      return quake;
    },
    get state() {
      return { chapter: progress.data.chapter, shards: progress.shards, rift: current, phase, wave };
    },
  };
}

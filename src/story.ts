// The Hollow wakes. This file keeps the thread of the story: the tremors, the
// rifts that open in the ground, the fight to close each one and the voices
// that speak over play. src/cataclysm.ts takes the lens for the one moment that
// the whole planet goes dark.
import * as T from "three";
import { play } from "./audio";
import { blight, emptied, everywhere, landReach, measure, survey } from "./blight";
import { lessons, mentors, secrets, teachers, titles, type Region, type Secret } from "./atlas";
import { adrift, after, faults, landAt, order, weigh } from "./faults";
import { errandsFirst, tasksEach, tutors } from "./progress";
import { taskCard } from "./tasks";
import type { Stroke } from "./blade";
import type { Device } from "./controls";
import type { createEffects } from "./effects";
import type { createGloops } from "./gloops";
import type { createHud } from "./hud";
import type { Area, Motion } from "./motion";
import type { Progress } from "./progress";
import type { Player } from "./sky";
import { score } from "./score";
import { createErrands } from "./errands";
import { beats, belongings, elder, hollow, raising, shardCount, sites, spanned, type Foe, type Line } from "./hollow";
import { createPillars } from "./pillars";
import { createRift } from "./rift";
import { createSurge } from "./surge";
import { createThorns } from "./thorns";
import { welcome } from "./forms";
import { voiced } from "./spoken";
import { R, height, summit } from "./world";

const waking: Line[] = [
  [elder, "Caelumbra. Something under the world has woken."],
  [elder, "It is the Hollow. It has drunk the colour from every land, and everyone who lived there."],
  [elder, "With no heart to hold them, the lands have come apart. Mend them, and they will find each other again."],
  [elder, "You still shine. Take up your blade, and begin where the headland is torn."],
];
// The ground shakes harder each time, and closer together.
// Each one throws Caelumbra to her knees, and the last keeps her there.
const rumbles = [4, 9, 13.4, 17.4, 21, 24.2],
  might = [1.3, 1.8, 2.4, 3.1, 3.9, 5],
  floored = [0.9, 1.1, 1.3, 1.5, 1.6, 9],
  fade = 3.4;
const warnings: Record<number, Line[]> = {
  1: [[elder, "Caelumbra. Did you feel that?"]],
  3: [[elder, "That is not the tide. It is coming up from below."]],
  5: [[elder, "The colour. Caelumbra, look at the colour."]],
};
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
    const aloud = voiced(line[1]);
    left = Math.max(2.1 + line[1].length * 0.052, aloud + 0.2);
    box.classList.add("on");
    const deep = line[0] === hollow;
    box.classList.toggle("hollow", deep);
    // The dark breathes under its words.
    if (deep) play("hollowVoice", aloud ? 0.4 : 1);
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
  guide: (pos: T.Vector3, title: string, region?: Region) => void,
  // Points the way to one of a land's own secrets.
  puzzle: (s: Secret) => void,
  arrive: (pos: T.Vector3) => void,
  told: boolean,
  // The flight round the planet, and how high the lens is during it.
  dark: {
    begin(home: number, done: () => void): void;
    mend(land: number, landed: () => void, done: () => void): void;
    readonly active: boolean;
    readonly height: number;
  },
  crossing: { foot(land: number): T.Vector3 | null; moved(): void; hold(): void },
  // The raising of a bridge, once nothing else has hold of Caelumbra.
  loom: { ready(): boolean; begin(land: number, title: string, done: () => void): void },
) {
  const tale = voice(),
    pillars = createPillars(scene),
    rift = createRift(scene),
    thorns = createThorns(scene),
    surge = createSurge(scene),
    errands = createErrands(scene, progress, m, hud, effects, tale.say),
    card = taskCard();
  const violet = blight.rim.value.clone(),
    gold = new T.Color(0x6b4308);
  const spot = new T.Vector3(),
    up = new T.Vector3(),
    side = new T.Vector3(),
    ahead = new T.Vector3();
  let clock = 0,
    beat = 0,
    // The land that Caelumbra is standing in when it begins.
    home = -1,
    waited = 0,
    quake = 0,
    current = -1,
    phase: "torn" | "battle" | "bound" | "bare" | "heal" = "torn",
    wait = 0,
    wave = 0,
    health = blows,
    struckAt = 0,
    lastStroke = 0,
    open = 0,
    time = 0,
    taught = false,
    weary = false,
    // Counts down to the next ring, and how many are left in this set.
    ringAt = 0,
    ringsLeft = 0,
    resumed = false,
    // The land that is building a bridge, and the spans it had last time.
    building = -2,
    lit = 0,
    // The land whose bridge is waiting to be raised, and for how long.
    due = -1,
    patience = 0,
    mark = "",
    looked = -1;

  const closed = (i: number) => (progress.data.rifts & (1 << i)) !== 0;
  const waiting = (i: number) => told && !closed(i) && progress.data.chapter > 0;

  // A planet that has already been torn is drained from the first frame.
  sites.forEach((s, i) => {
    spot.copy(s.pos).setLength(R);
    blight.wounds.value[i].set(spot.x, spot.y, spot.z, waiting(i) ? -10 : everywhere);
    faults.lands.value[i].w = waiting(i) ? adrift : 0;
  });
  weigh();
  survey();
  measure();

  function focus(i: number) {
    foes.dismiss();
    current = i;
    phase = "torn";
    wave = 0;
    open = 0;
    health = blows;
    rift.healing.value = 0;
    thorns.clear();
    surge.clear();
    if (i < 0) return;
    const site = sites[i];
    rift.place(site.pos);
    rift.wander.radius = site.drift?.radius ?? 0;
    rift.wander.speed = site.drift?.speed ?? 0;
    foes.dress(site.region);
    up.copy(sites[i].pos).normalize();
    side.set(1, 0, 0);
    if (Math.abs(up.x) > 0.9) side.set(0, 0, 1);
    side.projectOnPlane(up).normalize();
    ahead.crossVectors(up, side);
    thorns.place(site.pos, side, ahead, site.thorns);
    if (site.surge) surge.place(site.pos, side, ahead);
  }
  const landName = (i: number) => (i === 4 ? "Three Bells" : titles[sites[i].region]);
  // What a mended land still needs, in the order that is kindest to do it in:
  // its mentor first, then what it lost, then its secrets.
  type Step = { words: string; key: string; go(): void };
  function nextStep(land: number): Step | null {
    const tutor = tutors[land],
      lost = land ? belongings[land] : null;
    if (tutor && !progress.learned(tutor))
      return {
        key: "learn" + land,
        words: "Learn " + lessons[tutor][0].name + " from " + teachers[tutor].name,
        go: () => guide(mentors[tutor], teachers[tutor].name, teachers[tutor].region),
      };
    if (lost && progress.lost(land))
      return { key: "find" + land, words: "Something was left where the rift closed", go: () => guide(sites[land].pos, "Something left behind") };
    if (progress.tasks(land) < tasksEach) {
      const id = errandsFirst[land].find((s) => !progress.found.has(s)),
        s = secrets.find((v) => v.id === id) ?? secrets.find((v) => !progress.found.has(v.id) && landAt(spot.copy(v.pos).normalize()) === land);
      if (s) return { key: s.id, words: s.title, go: () => puzzle(s) };
    }
    if (lost && !(progress.data.gifts & (1 << land)))
      return {
        key: "give" + land,
        words: "Take " + lost.name.charAt(0).toLowerCase() + lost.name.slice(1) + " to " + teachers[lost.owner].name,
        go: () => guide(mentors[lost.owner], teachers[lost.owner].name, teachers[lost.owner].region),
      };
    return null;
  }
  // The arrow follows the story: a task, then the bridge, then the next rift.
  function guideOn() {
    const land = progress.frontier;
    if (progress.data.chapter === 2) return guide(summit.anchor, "The way to the core");
    if (land < 0) {
      const next = order.find((i) => !closed(i));
      if (next !== undefined) guide(sites[next].pos, sites[next].title);
      return;
    }
    const step = progress.spanned(land) ? null : nextStep(land);
    if (step) return step.go();
    const next = after(land),
      foot = crossing.foot(land);
    if (next >= 0) guide(foot ?? sites[next].pos, "The bridge to " + landName(next));
  }
  // Notices a task that has just been done, wherever it was done.
  function count() {
    const land = progress.frontier;
    if (progress.revision === looked && land === building) return;
    looked = progress.revision;
    if (land < 0) {
      building = land;
      card.show("", 0, 0, "");
      return;
    }
    const now = progress.spans(land),
      total = progress.spansOf(land),
      next = after(land),
      step = now < total ? nextStep(land) : null,
      goal = next < 0 ? "The way to the core" : "The bridge to " + landName(next);
    card.show(goal, now, total, step ? step.words : next < 0 ? "The heart is ready" : "Cross the bridge of light");
    // The last thread of all can be given in the sky, and the planet closed and
    // opened again before anyone is back on the ground. The way down must open then too.
    if (next < 0 && now >= total && (land !== building || now > lit)) {
      play("shardGive");
      play("ring");
      quake = Math.max(quake, 0.12);
      score.bridge();
      play("treasure");
      tale.say(spanned[land]);
      progress.settle();
      hud.toast("The planet is whole", "Go home to the ring of stones, on the hill above the bay.", 5, 4);
      guideOn();
    } else if (land === building) {
      if (now > lit) {
        play("shardGive");
        play("ring");
        quake = Math.max(quake, 0.12);
        if (now < total) hud.toast("A thread of light · " + now + " / " + total, "Queen Nymara is gathering them for " + goal.charAt(0).toLowerCase() + goal.slice(1), 4, 3);
        else {
          due = land;
          patience = 0;
          crossing.hold();
          hud.toast("The last thread of light", "Queen Nymara is calling you to the edge.", 4, 4);
        }
      }
      // Move on when the last errand is done, but never off a chosen path.
      const key = step ? step.key : "cross";
      if (key !== mark) guideOn();
    }
    building = land;
    lit = now;
    mark = step ? step.key : "cross";
  }
  function raise(land: number) {
    const next = after(land),
      title = "The Bridge to " + landName(next);
    due = -1;
    loom.begin(land, title, () => {
      crossing.moved();
      hud.toast("The way is open", "Cross the bridge of light to " + landName(next) + ".", 6, 5);
      tale.say(spanned[land]);
      guideOn();
    });
    tale.say([["Queen Nymara", raising[land]]]);
  }
  function rumble(n: number) {
    quake = Math.max(quake, might[n]);
    m.topple(floored[n]);
    play("boom", 0.4 + n * 0.12);
    play("quake", 0.35 + n * 0.13);
    if (n > 1) play("rumble");
    if (warnings[n]) tale.say(warnings[n]);
  }
  function roused() {
    progress.wake();
    quake = 0.25;
    tale.say(waking);
    guide(sites[0].pos, sites[0].title);
  }
  function teach(device: Device) {
    taught = true;
    hud.toast("The Wayfinder Blade", swingHint[device], 7, 4);
  }
  function close() {
    phase = "heal";
    wait = 0;
    weary = false;
    foes.dismiss();
    surge.clear();
    quake = 0.7;
    play("riftHeal");
    effects.burst(rift.heart, 0xffd36b, m.reduced ? 6 : 40, 1.7);
    m.delight = 0.9;
  }
  // The heart is out of cover: it can be struck until it closes or Caelumbra falls.
  function expose() {
    const { surge: waves, hint } = sites[current];
    phase = "bare";
    ringAt = 1.6;
    ringsLeft = waves?.count ?? 0;
    hud.toast("The rift is bare", hint, 4.5, 4);
    play("ring");
  }
  function bind() {
    const { surge: waves, thorns: count } = sites[current];
    phase = "bound";
    ringAt = 2.4;
    ringsLeft = waves?.count ?? 0;
    thorns.grow(count);
    quake = Math.max(quake, 0.6);
    play("rumble");
    hud.toast("Thorns of the Hollow", "They hold the heart out of reach. Cut them down.", 4.5, 4);
  }
  // The land has come to rest. Its people are home before the lens is.
  function rejoin(i: number) {
    progress.heal(i);
    play("riftHeal");
  }
  function restore(i: number) {
    // The music opens out as the land touches down, six seconds from here.
    score.homecoming();
    dark.mend(
      i,
      () => rejoin(i),
      () => finish(i),
    );
  }
  function finish(i: number) {
    m.recover(0.5);
    crossing.moved();
    arrive(sites[i].pos);
    play("treasure");
    play("pearl");
    hud.toast("Heart shard " + progress.shards + " / " + shardCount, sites[i].title + " is whole again." + (progress.shards === 1 ? " On the hill above the bay, a stone has lit." : ""), 5, 4);
    tale.say(sites[i].closed);
    if (beats[progress.shards]) tale.say(beats[progress.shards]);
    focus(-1);
    guideOn();
  }

  // @frame-begin
  function send(list: Foe[]) {
    const turn = wave * 1.1 + 0.5;
    // The more it has lost, the more it sends.
    const extra = Math.min(2, progress.shards >> 1),
      total = Math.min(8, list.length + extra);
    for (let i = 0; i < total; i++) {
      const a = turn + (i * 6.283) / total,
        r = 3.9 + (i % 2) * 1.1;
      spot
        .copy(sites[current].pos)
        .addScaledVector(side, Math.cos(a) * r)
        .addScaledVector(ahead, Math.sin(a) * r)
        .normalize();
      spot.multiplyScalar(R + height(spot));
      if (i < list.length) foes.summon(spot, list[i][0], list[i][1]);
      else foes.summon(spot, 1, 1);
    }
    play("rumble");
    quake = Math.max(quake, 0.35);
  }
  function force() {
    return m.form === sites[current].form ? 2 : 1;
  }
  function hitThorns(centre: T.Vector3, stroke: Stroke | null) {
    const hit = thorns.strike(centre, stroke, m.struck, force());
    if (!hit) return;
    const broken = hit.blows <= 0;
    play(broken ? "thornBreak" : "bladeHit");
    quake = Math.max(quake, broken ? 0.4 : 0.2);
    effects.burst(hit.mark, broken ? 0xb58cff : 0x7a4fd0, broken ? 20 : 9, 1.1);
    if (!thorns.standing()) expose();
  }
  // Rings leave in sets, with a rest between them long enough to strike in.
  function roll(dt: number, centre: T.Vector3) {
    const waves = sites[current].surge;
    if (!waves) return false;
    if (phase === "bound" || phase === "bare") {
      ringAt -= dt;
      if (ringAt <= 0) {
        surge.send();
        play("hollowWave");
        ringsLeft--;
        if (ringsLeft > 0) ringAt = waves.gap;
        else {
          ringsLeft = waves.count;
          ringAt = waves.every - waves.gap * (waves.count - 1);
        }
      }
    }
    return surge.step(dt, centre);
  }
  function hitHeart(centre: T.Vector3, stroke: Stroke | null) {
    if (struckAt > 0) return;
    const d = rift.heart.distanceTo(centre);
    const cut = stroke && stroke.id !== lastStroke && d < stroke.reach + 0.9;
    const blow = (m.struck && d < 4.4) || ((m.roll > 0 || m.dive > 0 || m.boost > 0) && d < 1.9);
    if (!cut && !blow) return;
    if (stroke) lastStroke = stroke.id;
    struckAt = 0.24;
    const before = health;
    health = Math.max(0, health - force());
    rift.flash.value = 1;
    quake = Math.max(quake, 0.3);
    play("bladeHit");
    effects.burst(rift.heart, health ? 0xa678ff : 0xffd36b, 12, 1.2);
    if (!health) close();
    else if (before > 2 && health <= 2) send(sites[current].waves[0]);
  }
  // Play goes on as usual while the ground gets worse. Then the land that Caelumbra
  // is standing in loses its colour, and the Hollow has the whole planet.
  function prologue(dt: number, centre: T.Vector3) {
    if (home === -2) return;
    clock += dt;
    if (beat < rumbles.length && clock > rumbles[beat]) rumble(beat++);
    // Between the blows it never quite settles.
    quake = Math.max(quake, 0.012 * beat * beat);
    if (beat < rumbles.length) return;
    if (home < 0) {
      home = landAt(spot.copy(centre).normalize());
      waited = 0;
      play("colourDrain");
      blight.soft.value = 16;
    }
    waited += dt;
    const k = Math.min(1, waited / fade);
    blight.wounds.value[home].w = T.MathUtils.lerp(landReach[home] + 16, -10, k * (2 - k));
    // Nobody is taken in the middle of a jump.
    if (k >= 1 && (m.grounded || m.swimming || waited > fade + 3)) {
      dark.begin(home, roused);
      home = -2;
    }
  }
  // Returns true when the Hollow has hurt Caelumbra.
  function step(dt: number, area: Area, centre: T.Vector3, stroke: Stroke | null, device: Device, p: Player) {
    if (!told) return false;
    tale.step(dt);
    errands.step(area, centre);
    if (area !== "meadow") {
      if (current >= 0) focus(-1);
      return false;
    }
    if (!resumed) {
      resumed = true;
      if (progress.data.chapter > 0) guideOn();
    }
    count();
    if (progress.data.chapter === 0) prologue(dt, centre);
    if (due >= 0) {
      // Let the last word be said and the last jump land first.
      patience += dt;
      if (patience > 2.2 && (!tale.speaking || patience > 14) && loom.ready()) {
        raise(due);
        return false;
      }
    }
    if (phase !== "heal") {
      let best = -1,
        d = Infinity;
      for (let i = 0; i < sites.length; i++) {
        if (!waiting(i) || !progress.open(i)) continue;
        const gap = sites[i].pos.distanceToSquared(centre);
        if (gap < d) {
          d = gap;
          best = i;
        }
      }
      if (best !== current) focus(best);
    }
    if (current < 0) return false;
    const site = sites[current],
      gap = site.pos.distanceTo(centre);
    wait += dt;
    struckAt = Math.max(0, struckAt - dt);
    if (phase !== "torn" && phase !== "heal" && gap > far) {
      foes.dismiss();
      thorns.clear();
      surge.clear();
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
        if (site.form && progress.learned(site.form))
          hud.toast(site.title, "The Hollow fears " + welcome[site.form] + " here.", 4, 3);
      }
    } else if (phase === "battle") {
      if (wait > 1.1 && !foes.standing()) {
        wait = 0;
        wave++;
        if (wave < site.waves.length) send(site.waves[wave]);
        else if (site.thorns) bind();
        else expose();
      }
    } else if (phase === "bound") hitThorns(centre, stroke);
    else if (phase === "bare") hitHeart(centre, stroke);
    else if (!weary && wait > 0.7) {
      // It took everything she had.
      weary = true;
      m.topple(60, true);
    } else if (wait > 2.6 && (m.knee >= 1 || wait > 4.6)) {
      restore(current);
      return false;
    }
    return roll(dt, centre) && foes.wound(p, m, centre, site.pos);
  }
  // Losing every heart sends the shadows back, but not the progress made.
  function fallen() {
    foes.dismiss();
    thorns.clear();
    surge.clear();
    if (phase !== "heal") phase = "torn";
    if (current >= 0 && wave >= sites[current].waves.length) wave = sites[current].waves.length - 1;
    health = blows;
  }
  function frame(dt: number, shown: boolean, centre: T.Vector3) {
    time += dt;
    score.battle(phase === "battle" || phase === "bound" || phase === "bare");
    score.drained(told && emptied(centre));
    quake *= Math.exp(-dt * 0.75);
    if (quake < 0.002) quake = 0;
    for (let i = 0; i < sites.length; i++) {
      // Colour rolls out over the land, slowly at first and then in a rush.
      const w = blight.wounds.value[i];
      if (progress.data.chapter > 0)
        pillars.frame(i, dt, time, shown, !closed(i) && !(phase === "heal" && i === current), phase === "heal" && i === current);
      // On the way to the dark, each light stands up as its land goes out.
      else pillars.frame(i, dt, time, shown, w.w < landReach[i] * 0.7, false, 1 + dark.height * 0.011);
      if (faults.seal.value[i] > 0) {
        faults.seal.value[i] *= Math.exp(-dt * 0.42);
        if (faults.seal.value[i] < 0.01) faults.seal.value[i] = 0;
      }
      if (!told || progress.data.chapter === 0 || dark.active) continue;
      faults.lands.value[i].w = closed(i) ? 0 : adrift;
      if (closed(i) || (phase === "heal" && i === current)) {
        // Until the land comes home its colour waits in a pool round the rift.
        if (!closed(i)) w.w = Math.min(15, Math.max(0, w.w) + dt * 7);
        else if (w.w < everywhere) w.w = Math.max(0, w.w) + dt * (7 + Math.max(0, w.w) * 0.45);
      } else w.w = -10;
    }
    measure();
    weigh();
    // Gold leads the colour home, then the rim goes back to violet.
    if (phase !== "heal") blight.rim.value.lerp(violet, 1 - Math.exp(-dt * 0.35));
    errands.frame(time, shown, centre);
    surge.frame(shown);
    thorns.frame(dt, time, shown, rift.heart);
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
    lead: guideOn,
    tale,
    warmup(on: boolean) {
      pillars.warmup(on);
      rift.warmup(on);
      thorns.warmup(on);
      surge.warmup(on);
      errands.warmup(on);
    },
    // The open rift that holds a place, for anyone looking for its people.
    keeper(pos: T.Vector3) {
      return sites[landAt(spot.copy(pos).normalize())];
    },
    // The heart joins the blade's targets once nothing guards it.
    heart(centre: T.Vector3) {
      if (phase === "bound") return thorns.nearest(centre);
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

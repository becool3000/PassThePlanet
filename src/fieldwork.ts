import * as T from "three";
import type { Secret } from "./atlas";
import type { Player } from "./sky";
import type { Motion } from "./motion";
import type { Progress } from "./progress";
import { play } from "./audio";
import { sailBud } from "./wonders";
import { R, fields, craterRadius, type Field } from "./world";
import {
  anchors,
  arches,
  at,
  bells,
  braziers,
  buds,
  chimneys,
  chimePattern,
  crescent,
  cups,
  dial,
  finaleKeys,
  fountain,
  goals,
  gustGates,
  homeSun,
  kettleTime,
  kites,
  magmaLevel,
  mirrors,
  openValve,
  perches,
  seedPatch,
  sites,
  suns,
  taskTreasures,
  valves,
  ventsOfFire,
  type Perch,
  type Task,
} from "./excursions";

const song = ["choirLow", "choirMid", "choirHigh"];
const launchPlant = at("forest", 0, 16.5);
type Toast = (title: string, body?: string, seconds?: number, weight?: number, guide?: boolean) => void;
export type Fieldwork = ReturnType<typeof exploreFields>;

export function exploreFields(
  p: Player,
  m: Motion,
  record: Progress,
  toast: Toast,
  burst: (pos: T.Vector3, color: number, n: number, force?: number) => void,
  guide: (pos: T.Vector3 | null, name: string) => void,
  clockTurn: (sun: boolean) => void,
) {
  m.tether.anchors = [...anchors, sailBud];
  const state = {
    time: 0,
    tide: magmaLevel(0),
    site: "" as Field | "",
    pad: null as Perch | null,
    quenched: [0, 0, 0],
    mirrors: [0, 0, 0],
    beam: 0,
    skate: 0,
    run: 0,
    wind: 0,
    tune: 0,
    note: -1,
    flash: 0,
    reminder: "",
  };
  const foot = new T.Vector3();
  let lastPulse = 0,
    lastMirror = -1,
    lastBell = -1,
    lastClock = -1,
    spring = 0,
    melody = -1,
    nextNote = 0,
    oldSite = "";
  const padContact = (pt: T.Vector3, r = 1.96) => pt.distanceToSquared(foot) <= r * r;
  const done = (id: Task) => record.solved(id);
  const has = (id: Task, index: number) => !!((record.data.marks[id] || 0) & (1 << index)) || record.found.has(id);
  function ready(sec: Secret) {
    if (sec.id === "northlight") return finaleKeys.every((k) => record.found.has(k));
    if (sec.id === "almanac") return record.found.has("star");
    return done(sec.id as Task);
  }
  function refresh() {
    if (done("mirror")) {
      state.mirrors[0] = state.mirrors[2] = 1;
      state.mirrors[1] = 3;
      state.beam = 3;
    }
  }
  refresh();
  function reset() {
    state.wind = state.skate = state.run = state.tune = 0;
    state.note = lastMirror = lastBell = lastClock = melody = -1;
    state.reminder = oldSite = state.site = "";
    spring = lastPulse = 0;
    state.pad = null;
    refresh();
  }
  // Journal directions follow the next unsolved part. All returned positions
  // are shared with the actual puzzle, including rotating and timed states.
  function next(s: Secret, night: boolean) {
    if (ready(s)) return s.pos;
    const key = s.id as Task;
    let i = 0;
    while (i < 6 && has(key, i)) i++;
    switch (key) {
      case "canopy":
        return buds[i] ?? launchPlant;
      case "kiln":
        return braziers[i] ?? s.pos;
      case "quench":
        return chimneys[i]?.centre ?? s.pos;
      case "garden":
        return seedPatch;
      case "sulfur":
        return ventsOfFire[2];
      case "mail":
        return arches[state.skate] ?? s.pos;
      case "mirror":
        return mirrors[state.beam] ?? s.pos;
      case "snowglobe":
        return fountain;
      case "constellation":
        return suns[i]?.pos ?? s.pos;
      case "afterglow":
        return crescent;
      case "homecoming":
        return homeSun.pos;
      case "kite":
        return kites[i * 2 + 1]?.centre ?? s.pos;
      case "pressure":
        return valves[i] ?? s.pos;
      case "tea":
        return cups[i]?.centre ?? s.pos;
      case "carillon":
        return bells[chimePattern[state.tune]] ?? s.pos;
      case "crosswind":
        return gustGates[state.run] ?? s.pos;
      case "sunrise":
        return dial[i === 0 ? (night ? 1 : 0) : night ? 2 : 3];
      default:
        return s.pos;
    }
  }
  function explain(s: Secret) {
    let tried = s.hint;
    if (s.id === "carillon") {
      melody = 0;
      nextNote = 0;
      state.tune = 0;
      tried = "Low · High · Middle · Low. Step on the three gold pedals to play the tune.";
    } else if (s.id === "northlight") {
      const n = finaleKeys.reduce((n, k) => n + Number(record.found.has(k)), 0);
      tried = n + " / 8 · " + tried;
    }
    toast(s.title, tried, 5, 4);
  }
  function win(key: Task, index = 0, message = "", where: T.Vector3 = foot) {
    if (done(key) || !record.mark(key, 1 << index)) return;
    const sec = taskTreasures[key];
    const complete = done(key);
    play(complete ? "treasure" : "ring");
    m.delight = 0.57;
    burst(where, complete ? 0xffe979 : 0x94fff2, m.reduced ? 3 : 19, 1.5);
    if (complete) {
      toast(sec.title, "The relic is awake. Follow the arrow to collect it.", 3.8, 4);
      guide(sec.pos, sec.title);
    } else if (message) {
      const bits = record.data.marks[key] || 0;
      let count = 0;
      for (let n = bits; n; n >>= 1) count += n & 1;
      toast(message + " · " + count + " / " + Math.log2(goals[key] + 1), sec.title, 2, 3);
    }
  }

  // Sample the one-way tangent patches before and after horizontal movement.
  // A foot can climb a mushroom lip but passes through a bough from below.
  function solid(o: Perch) {
    if (o.kind === "cold") return done("quench") || state.quenched[o.order] > 0;
    if (o.kind === "night") return m.moonlight > 0;
    return true;
  }
  function findSite(dir: T.Vector3) {
    for (let i = 0; i < sites.length; i++) {
      const k = sites[i];
      if (dir.dot(fields[k].dir) > 0.978) return k;
    }
    return "";
  }
  // @frame-begin
  function floor(base: number) {
    state.pad = null;
    const region = findSite(p.up);
    if (!region && p.up.dot(homeSun.pos) < homeSun.pos.length() * 0.997) return base;
    let top = base;
    const r = R + p.altitude;
    for (let i = 0; i < perches.length; i++) {
      const o = perches[i];
      if (region ? region !== o.site : o.site !== "meadow") continue;
      const dot = p.up.dot(o.normal);
      if (dot < 0.99979 || r * r * (1 - dot * dot) > o.radius * o.radius || !solid(o)) continue;
      const level = (R + o.altitude) / dot - R;
      const reach = (o.kind === "cap" || o.kind === "basalt") && m.grounded ? 0.405 : 0.095;
      if (level > top && p.altitude >= level - reach) {
        top = level;
        state.pad = o;
      }
    }
    if (region === "fire" && p.up.distanceToSquared(fields.fire.dir) < (craterRadius / R) ** 2) {
      const lava = fields.fire.floor + state.tide;
      if (lava > top) {
        top = lava;
        state.pad = null;
      }
    }
    return top;
  }

  function launch(v: number) {
    spring = 0.32;
    m.rebound(p, v);
    m.popped = true;
    play("sprout");
    burst(foot, 0xffdb60, m.reduced ? 3 : 17, 2.1);
  }
  function stepForest(pulse: boolean) {
    if (pulse && m.pulseKind === "forest" && padContact(seedPatch, 3.64)) win("garden");
    const pad = state.pad;
    if (pad?.kind === "cap" && m.grounded && !spring) {
      launch(19.25);
    }
    for (let i = 0; i < buds.length; i++) {
      if (m.grounded && padContact(buds[i], 2.41)) win("canopy", i, "Flower awake", buds[i]);
    }
    if (padContact(launchPlant, 6) && !m.tether.hook) state.reminder = "Pink caps spring up · steer in the air";
    if (padContact(seedPatch, 4)) state.reminder = "Spring Bloom · Forest Pulse";
  }
  function stepFire(pulse: boolean) {
    const pressure = state.tide;
    for (let i = 0; i < 3; i++) {
      const t = braziers[i];
      // A dash into the side of the pillar lights the basket on top of it.
      if (m.form === "fire" && m.dash && padContact(t, 4)) win("kiln", i, "Brazier lit", t);
      if (!has("kiln", i) && padContact(t, 5)) state.reminder = "Cinder Dash through the basket";
      const pad = chimneys[i];
      if (
        (!done("quench") && pulse && m.pulseKind === "ice" && padContact(pad.centre, 8)) ||
        (!done("quench") && m.form === "water" && m.dash && padContact(pad.centre, 4.74))
      ) {
        if (!state.quenched[i]) {
          play("frost");
          burst(pad.centre, 0x98f4ff, 11);
        }
        state.quenched[i] = kettleTime;
        win("quench", i, "Chimney cooled", pad.centre);
      }
      const g = ventsOfFire[i];
      const rise = p.altitude - fields.fire.floor;
      if (m.grounded && rise < 2.56 && g.distanceToSquared(foot) < 4.8) {
        state.reminder = pressure < 1.13 ? "Steam lift" : "Low lava wakes the steam";
        if (pressure < 1.13 && !spring) launch(21.8);
      }
    }
    if (
      pulse &&
      m.pulseKind === "fire" &&
      p.altitude > fields.fire.floor + 3.5 &&
      atEast.distanceToSquared(foot) < 12 ** 2
    )
      win("sulfur");
    // Outside forms take the same contact damage as a gloop. A leap onto
    // black rock clears the hazard, and steam vents are safe at low tide.
    const inPool = p.up.distanceToSquared(fields.fire.dir) < (craterRadius / R) ** 2;
    for (let i = 0; i < 3; i++) if (ventsOfFire[i].distanceToSquared(foot) < 8) return false;
    return (
      inPool && !spring && m.grounded && p.altitude <= fields.fire.floor + pressure + 0.06 && m.selected !== "fire"
    );
  }
  function course(ice: boolean, dt: number) {
    const key = ice ? "mail" : "crosswind",
      track = ice ? arches : gustGates;
    if (done(key)) return;
    let count = ice ? state.skate : state.run;
    if (count > 0) {
      if ((ice && !m.skating) || (!ice && (state.wind -= dt) <= 0)) {
        toast(ice ? "Skates lifted" : "Wind faded", "Go back to the striped gate to try again.", 2.2, 2);
        count = 0;
        guide(track[0], "Start gate");
      } else
        state.reminder = ice
          ? "Polar post · " + count + " / 9"
          : "Wind run · " + count + " / 7 · " + state.wind.toFixed(1) + "s";
    } else if (padContact(track[0], 6)) {
      state.reminder = ice ? "Skate through nine gates · Hold Action" : "Sprint through seven gates · 10 seconds";
    }
    if (padContact(track[count], ice ? 3.19 : 2.68) && (!ice || m.skating)) {
      if (!ice && !count) state.wind = 10;
      count++;
      if (count === track.length) win(key);
      else {
        play("ring");
        guide(track[count], "Gate " + (count + 1) + " / " + track.length);
        burst(foot, ice ? 0x83eaff : 0xadff93, 8);
      }
    }
    if (ice) state.skate = count;
    else state.run = count;
  }
  function stepIce(pulse: boolean, dt: number) {
    course(true, dt);
    if (pulse && m.pulseKind === "ice" && padContact(fountain, 8)) win("snowglobe");
    if (done("mirror")) return;
    let near = -1;
    for (let i = 0; i < mirrors.length; i++) if (padContact(mirrors[i], 2.31)) near = i;
    if (near !== -1) {
      state.reminder = "Turn a mirror · step off and back";
      if (lastMirror !== near) {
        state.mirrors[near] = (state.mirrors[near] + 1) % 4;
        play(song[near]);
        state.beam = state.mirrors[0] !== 1 ? 0 : state.mirrors[1] !== 3 ? 1 : state.mirrors[2] !== 1 ? 2 : 3;
        if (state.beam === 3) win("mirror");
      }
    }
    lastMirror = near;
  }
  const atEast = taskTreasures.sulfur.pos;
  function playBells(dt: number) {
    if (done("carillon")) return;
    if (melody >= 0 && (nextNote -= dt) <= 0) {
      state.note = chimePattern[melody];
      play(song[state.note]);
      state.flash = 0.53;
      nextNote = 0.68;
      if (++melody === chimePattern.length) melody = -1;
    }
    let index = -1;
    for (let i = 0; i < bells.length; i++) if (padContact(bells[i], 1.85)) index = i;
    if (index >= 0 && index !== lastBell) {
      melody = -1;
      state.note = index;
      play(song[index]);
      state.flash = 0.58;
      const right = index === chimePattern[state.tune];
      state.tune = right ? state.tune + 1 : Number(index === 0);
      if (state.tune === chimePattern.length) win("carillon");
      else {
        const name = right ? "Chime " + state.tune + " / 4" : "Start on the low bell";
        toast(name, "Low · High · Middle · Low", 2, 3);
      }
    }
    lastBell = index;
  }
  function stepClock(night: boolean) {
    let near = -1;
    for (let i = 0; i < dial.length; i++) if (padContact(dial[i], 2.21)) near = i;
    if (near !== lastClock && near !== -1) {
      if (near % 2 === 1) {
        clockTurn(near === 1);
        play("echo");
        toast(
          near === 1 ? "Turning to day" : "Turning to night",
          "Step on the matching gold or silver symbol.",
          2.8,
          3,
        );
      } else if ((near === 0 && !night) || (near === 2 && night))
        win("sunrise", near === 0 ? 0 : 1, "Light remembered");
      else
        toast(
          "The shadow points away",
          "Turn the clock at the " + (near === 0 ? "gold" : "silver") + " dial, then return.",
          3,
          3,
        );
    }
    lastClock = near;
  }
  function step(dt: number, night: boolean) {
    foot.copy(p.up).multiplyScalar(R + p.altitude);
    state.site = findSite(p.up);
    state.time += dt;
    state.tide = magmaLevel(state.time);
    state.flash = Math.max(0, state.flash - dt);
    for (let i = 0; i < 3; i++) state.quenched[i] = Math.max(0, state.quenched[i] - dt);
    state.reminder = "";
    spring = Math.max(0, spring - dt);
    const pulse = m.pulse > lastPulse;
    lastPulse = m.pulse;
    if (state.site !== oldSite) {
      state.wind = state.run = state.skate = state.tune = 0;
      lastClock = lastMirror = lastBell = melody = -1;
      oldSite = state.site;
    }
    const hook = m.tether.hook;
    if (hook && hook.kind === "star" && m.tether.angle >= Math.PI * 0.5) {
      if (hook === homeSun) win("homecoming");
      for (let i = 0; i < suns.length; i++)
        if (hook === suns[i]) win("constellation", i, "Sun in orbit", hook.pos);
    }
    if (m.tether.range && !hook)
      state.reminder =
        m.selected === "star" ? "Little sun · Hold Action to swing" : "Gold bud · Hold Action to sling";
    if (hook) state.reminder = hook.kind === "star" ? "Orbit · release Action to launch" : "Vine Sling";
    switch (state.site) {
      case "forest":
        stepForest(pulse);
        break;
      case "fire":
        return stepFire(pulse);
      case "ice":
        stepIce(pulse, dt);
        break;
      case "star":
        if (m.moonlight && state.pad?.kind === "night" && m.grounded) {
          // A clean landing buys another measured jump. Keep the top-up
          // below the low-gravity threshold so it never alters a takeoff.
          if (m.justLanded > 0) m.moonlight = Math.max(3.49, m.moonlight);
          state.reminder =
            m.moonlight < 1.47
              ? "Star Pulse · Light the steps again"
              : "Starlight · " + (state.pad.order + 1) + " / 5";
          if (state.pad.order === 4) win("afterglow");
        }
        if (padContact(crescent, 5)) state.reminder = "Starlight · Star Pulse";
        break;
      case "highlands":
        if (padContact(fields.highlands.anchor, 7.44)) state.reminder = "Blue pad · Fly to Wingdian Heights";
        if (m.grounded)
          for (let i = 0; i < 3; i++) if (state.pad === kites[2 * i + 1]) win("kite", i, "Ribbon caught");
        break;
      case "copper":
        if (padContact(fields.copper.anchor, 7.44)) state.reminder = "Mine entrance · Ride to Lamp Square";
        for (let i = 0; i < valves.length; i++) {
          if (has("pressure", i) || !padContact(valves[i], 2.05)) continue;
          const open = openValve(state.time, i);
          state.reminder = open ? "Green · land now" : "Red · wait for green";
          if (m.justLanded > 3) {
            if (open) win("pressure", i, "Pipe in tune");
            else {
              play("warn");
              toast("Too soon", "Jump in time with the green band.", 1.6, 2);
            }
          }
        }
        break;
      case "picnic":
        if (m.grounded) for (let i = 0; i < 6; i++) if (state.pad === cups[i]) win("tea", i, "Cup filled");
        break;
      case "bells":
        playBells(dt);
        break;
      case "whistle":
        course(false, dt);
        break;
      case "morning":
        stepClock(night);
        break;
    }
    return false;
  }
  // @frame-end
  return { state, ready, next, solid, has, floor, step, reset, refresh, explain };
}

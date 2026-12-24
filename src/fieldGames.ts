import * as T from "three";
import { wingGates, launchFlag, windBox, printSite, templeSeals, gems, type Region, type Secret } from "./atlas";
import { type Area, type Motion } from "./motion";
import type { Progress } from "./progress";
import type { createHud } from "./hud";
import type { createEffects } from "./effects";
import type { Device } from "./controls";
import { play } from "./audio";
import { score } from "./score";
import { WingRun, Choir, Footprint, beat } from "./trials";
import { trialModels } from "./trialModels";

const drum = templeSeals[2].pos;
const notes = ["choirLow", "choirMid", "choirHigh"];
const lampColours = [gems[0].color, gems[2].color, gems[4].color];
const controls = {
  keys: ["Space to jump · X to dash", "Space to jump · C to pound", "Q"],
  pad: ["A to jump · X to dash", "A to jump · B to pound", "LB"],
  touch: ["Jump, then Wind Dash", "Jump, then Pound", "Pulse"],
} as const;

function rhythmDisplay() {
  const el = document.createElement("div");
  el.id = "choir-beat";
  el.hidden = true;
  el.innerHTML = `<div><b>Choir Stone</b><strong></strong><span></span></div>
    <div class="staff"><i></i><em></em></div><small></small>`;
  const cue = el.querySelector("strong")!,
    counter = el.querySelector("span")!;
  const hint = el.querySelector("small")!,
    arm = el.querySelector("em")!;
  document.getElementById("adventure")!.append(el);
  let lastHint = "",
    lastCue = "",
    lastCount = -1,
    prev = -1,
    assisted = false;
  function update(active: boolean, song: Choir, input: Device, onPad: boolean, reduced: boolean) {
    // Leave the beat of the Choir Stone alone.
    score.lend(8, active);
    if (el.hidden === active) el.hidden = !active;
    if (!active) return;
    const message = onPad ? controls[input][1] : "Move onto the round drum";
    if (lastHint !== message) hint.textContent = lastHint = message;
    const count = song.hits;
    if (lastCount !== count) {
      lastCount = count;
      counter.textContent = count + " / 3";
    }
    const text = !onPad ? "" : song.open ? "Pound!" : song.phase > 0.52 ? "Jump!" : "Ready";
    if (lastCue !== text) {
      cue.textContent = lastCue = text;
      el.classList.toggle("hit", song.open && onPad);
      el.classList.toggle("jump", onPad && text === "Jump!");
    }
    if (assisted !== song.misses >= 2) {
      assisted = song.misses >= 2;
      el.classList.toggle("assist", assisted);
    }
    const frame = reduced ? (song.open ? 100 : 0) : Math.round(200 * Math.abs(0.5 - song.phase));
    if (frame !== prev) {
      arm.style.width = frame + "%";
      prev = frame;
    }
  }
  return update;
}

type Waypoint = (pos: T.Vector3 | null, name: string, region?: Region) => void;
export function fieldGames(
  scene: T.Scene,
  camera: T.Camera,
  progress: Progress,
  m: Motion,
  hud: ReturnType<typeof createHud>,
  vfx: ReturnType<typeof createEffects>,
  waypoint: Waypoint,
) {
  const flight = new WingRun(),
    choir = new Choir(),
    prints = new Footprint();
  const model = trialModels(scene),
    display = rhythmDisplay();
  const lens = new T.Frustum(),
    matrix = new T.Matrix4();
  const site = new T.Sphere(printSite.pos.clone(), 1.72);
  let byStart = false,
    warned = false,
    byDrum = false,
    onPad = false,
    watching = true,
    revision = -1;
  let device: Device = "keys";
  function sync() {
    revision = progress.revision;
    model.live.air = !progress.found.has("race");
    model.live.rock = !progress.found.has("dig");
    model.live.print = !progress.found.has("foot");
  }
  sync();
  function lesson(input: Device) {
    return progress.owned.sense
      ? "Rock · " + controls[input][2] + " to start. Pound on the beat."
      : "Learn Tremor from Mica in Lamp Square.";
  }
  function startLine(input: Device) {
    return progress.owned.wind
      ? "Air · " + controls[input][0] + ". Stay airborne through all three."
      : "Learn Wind Dash from Zephyr, then jump between the flags.";
  }
  function explain(goal: Secret, input: Device) {
    if (goal.id === "foot") {
      prints.marked = true;
      play("thump");
      hud.toast("The Guardian’s print", "Walk until the flag is out of sight. Listen for a footstep.", 5, 3);
    } else if (goal.id === "race") {
      waypoint(launchFlag, "Chequered flag", "sky");
      hud.toast("Winged gates", startLine(input), 4, 3);
    } else if (goal.id === "dig") {
      hud.toast("Choir Stone", lesson(input), 3, 3);
    }
  }
  // @frame-begin
  function run(centre: T.Vector3) {
    const start = centre.distanceToSquared(launchFlag) < 19;
    if (start && !byStart) hud.toast("Winged gates", startLine(device), 4, 2);
    byStart = start;
    const n = flight.cleared;
    flight.step(centre, !m.grounded, m.form === "air", m.dash);
    if (n === flight.cleared) {
      if (n === 2 && !warned && !flight.dashed && centre.distanceToSquared(wingGates[2]) < 18) {
        warned = true;
        hud.toast("Last gate", "Wind Dash through the last ring.", 1, 2);
      }
      return;
    }
    if (flight.cleared === 0) {
      warned = false;
      waypoint(launchFlag, "Chequered flag", "sky");
      hud.toast("Back on the cloud", "Start at the flag. Hold Jump to glide between rings.", 3.2, 2);
      return;
    }
    play("ring");
    vfx.burst(wingGates[n], 0xffdf85, m.reduced ? 2 : 12);
    if (flight.complete) {
      waypoint(windBox.pos, windBox.title, "sky");
      m.delight = 0.7;
      hud.toast("Clean flight!", "Open the Wind Box by the last gate.", 3.5, 3);
    } else {
      hud.toast(
        flight.cleared === 1 ? "Winged gates   1 / 3" : "Winged gates   2 / 3",
        flight.dashed ? "Glide through the next ring." : "Wind Dash before the finish.",
        1.5,
        2,
      );
    }
  }
  function listen(dt: number, centre: T.Vector3, pulsed: boolean) {
    const dist = centre.distanceToSquared(drum);
    const near = dist < 21;
    const h = centre.length() - drum.length();
    onPad = dist - h * h < 2.56;
    if (near && !byDrum && !choir.active) hud.toast("Choir Stone", lesson(device), 4.2, 2);
    byDrum = near;
    if (!near) {
      choir.time = -1;
      return false;
    }
    if (pulsed && m.pulseKind === "rock" && !choir.active) {
      choir.start();
      play("wood");
    }
    if (!choir.active) return false;
    const index = Math.floor(choir.time / beat);
    const previous = choir.hits;
    choir.step(dt, onPad && m.struck);
    if (choir.hits > previous) {
      play(notes[previous]);
      vfx.burst(centre, lampColours[previous], m.reduced ? 2 : 12);
      m.delight = 0.48;
      if (choir.complete) hud.toast("The stone sings!", "Read the inscription on the drum.", 3.5, 3);
    } else if (index !== Math.floor(choir.time / beat)) play(index % 2 ? "wood" : "tap");
    return true;
  }
  function step(dt: number, area: Area, centre: T.Vector3, pulsed: boolean, input: Device) {
    device = input;
    if (revision !== progress.revision) sync();
    if (area === "sky" && model.live.air && !flight.complete) run(centre);
    else if (area !== "sky") {
      byStart = warned = false;
      if (!flight.complete) {
        flight.cleared = 0;
        flight.dashed = false;
      }
    }
    if (area === "meadow" && model.live.print && prints.marked && !prints.complete) {
      prints.step(dt, watching);
      if (prints.complete) {
        play("ridge");
        play("thump");
        waypoint(printSite.pos, "The footprint");
        hud.toast("THOOM!", "Something landed behind you. Go back to the flag.", 4, 3);
      }
    }
    if (area === "cave" && model.live.rock && !choir.complete) return listen(dt, centre, pulsed);
    byDrum = false;
    if (area !== "cave") choir.time = -1;
    return false;
  }
  function frame(area: string, time: number) {
    if (revision !== progress.revision) sync();
    if (area === "meadow" && model.live.print && prints.marked && !prints.complete) {
      // Read the last image, just like the Guardians. A marker at the edge
      // of a wide screen must disappear completely before the shoe appears.
      lens.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      watching = lens.intersectsSphere(site);
    }
    model.frame(area, time, flight, choir, prints, m.reduced);
    display(area === "cave" && choir.active && model.live.rock, choir, device, onPad, m.reduced);
  }
  // @frame-end
  return { step, frame, explain, flight, choir, prints, warmup: model.warmup };
}

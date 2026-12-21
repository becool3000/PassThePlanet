// Three short, in-world puzzles. The simulation owns their clocks, so
// pausing to read the Journal never costs a beat or spoils a flight.
import type { Vector3 } from "three";
import { MOLE } from "./moleconfig";
import { wingGates } from "./atlas";

export class WingRun {
  cleared = 0;
  dashed = false;
  get complete() {
    return this.cleared === wingGates.length;
  }
  // @frame-begin
  step(centre: Vector3, airborne: boolean, air: boolean, dash: boolean) {
    if (this.complete) return;
    if (!airborne) {
      this.cleared = 0;
      this.dashed = false;
      return;
    }
    if (air && dash) this.dashed = true;
    if (!air || (this.cleared === wingGates.length - 1 && !this.dashed)) return;
    const ring = wingGates[this.cleared];
    const rise = centre.length() - ring.length();
    // Require the body inside the ring, with a little room for the wings.
    if (centre.distanceToSquared(ring) - rise * rise < 1.66 ** 2 && Math.abs(rise) < 1.54) this.cleared++;
  }
  // @frame-end
}

// Cue every other beat of The Old Stone Choir. A quick tap on the jump
// button and a ground pound both fit within the two-beat phrase. Progress
// survives a missed beat. Only the actual landing can strike a note.
export const beat = 60 / MOLE.song.bpm;
export const phrase = 2 * beat;
export class Choir {
  time = -1;
  hits = 0;
  last = -1;
  misses = 0;
  get complete() {
    return this.hits === 3;
  }
  get active() {
    return this.time >= 0 && !this.complete;
  }
  get phase() {
    return (this.time / phrase) % 1;
  }
  get window() {
    return this.misses >= 2 ? 0.33 : 0.216;
  }
  get open() {
    return this.time > 0 && this.error <= this.window;
  }
  get error() {
    return Math.abs(this.time - Math.max(1, Math.round(this.time / phrase)) * phrase);
  }
  // @frame-begin
  start() {
    this.time = 0;
    this.last = -1;
  }
  step(dt: number, strike: boolean) {
    if (!this.active) return;
    this.time += dt;
    if (!strike) return;
    const n = Math.max(1, Math.round(this.time / phrase));
    if (!this.open) {
      this.misses++;
      return;
    }
    if (this.last === n) return;
    this.last = n;
    this.hits++;
  }
  // @frame-end
}

export class Footprint {
  marked = false;
  unseen = 0;
  get complete() {
    return this.unseen >= 0.75;
  }
  // @frame-begin
  step(dt: number, visible: boolean) {
    if (!this.marked || this.complete) return;
    this.unseen = visible ? 0 : this.unseen + dt;
  }
  // @frame-end
}

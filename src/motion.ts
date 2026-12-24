import * as T from "three";
import type { Form } from "./drip";
import type { Player } from "./sky";
import type { Accessory } from "./progress";
import { R } from "./world";
import { Tether } from "./tethers";

export type Power =
  | "dive"
  | "jet"
  | "spout"
  | "echo"
  | "skim"
  | "glide"
  | "gust"
  | "wind"
  | "lift"
  | "pound"
  | "dig"
  | "sense"
  | "push"
  | "vine"
  | "bloom"
  | "kindle"
  | "flare"
  | "skate"
  | "freeze"
  | "orbit"
  | "starlight";
export type Skills = Partial<Record<Power, boolean>>;
export const firstPower = {
  air: "glide",
  water: "dive",
  rock: "pound",
  forest: "vine",
  fire: "kindle",
  ice: "skate",
  star: "orbit",
} as const;
export interface Controls {
  jump: boolean;
  held: boolean;
  run: boolean;
  action: boolean;
  actionHeld: boolean;
  down: boolean;
  downHeld: boolean;
  pulse: boolean;
}
export type Area = "meadow" | "sky" | "cave" | "core";
const clamp = T.MathUtils.clamp,
  TAU = Math.PI * 2;

// Where the blade points through a stroke, in radians to the right of the cut.
// The trail and the hero's hands both follow it.
export const strokeEnd = 0.52;
export function bladeAngle(kind: number, k: number) {
  const sweep = T.MathUtils.smoothstep(k, 0.04, strokeEnd);
  return kind === 2 ? 1.2 - TAU * sweep : (kind === 1 ? -1 : 1) * (1.85 - 3.7 * sweep);
}

// Movement is advanced at 60 Hz. The camera and the soft-body response follow
// independently. Times are seconds, speeds metres per second on the tangent plane.
export class Motion {
  readonly horizontal = new T.Vector3();
  readonly tether = new Tether();
  // The blade: progress through a stroke, which stroke, seconds until it is
  // sheathed again and the way it cuts.
  slash = 0;
  slashKind = 0;
  armed = 0;
  readonly aim = new T.Vector3();
  current = 0;
  skating = false;
  moonlight = 0;
  private flared = false;
  private readonly skateUp = new T.Vector3();
  private readonly change = new T.Vector3();
  private readonly heading = new T.Vector3();
  grounded = true;
  onKite = false;
  bank = 0;
  kitePitch = 0;
  floor = 0;
  vy = 0;
  idle = 0;
  impact = 0;
  launch = 0;
  anticipation = 0;
  sting = 0;
  delight = 0;
  shakeDry = 0;
  private soaked = false;
  private rockImpact = 0;
  spin = 0;
  tuck = 0;
  crouch = 0;
  // Thrown to her hands and knees by the ground, from 0 to 1.
  knee = 0;
  // True for the one step in which she goes down.
  felled = false;
  // She has gone down by herself, upright, with her hands in her lap.
  spent = false;
  private stay = 0;
  private unfooted = 0;
  ventHeight = 0;
  private spinEnd = 0;
  private fountainArmed = true;
  flip = 0;
  roll = 0;
  dive = 0;
  skid = 0;
  slam = false;
  reduced = false;
  crown = false;
  accessory: Accessory | "" = "";
  wingSet = 0;
  swimming = false;
  skimming = false;
  floating = false;
  form: Form = "base";
  selected: Form = "base";
  skills: Skills = {};
  area: Area = "meadow";
  vent = false;
  struck = false;
  justLanded = 0;
  jumped = false;
  popped = false;
  splash = false;
  pulse = 0;
  pulseKind: Form = "water";
  boost = 0;
  spouted = false;
  dash = false;
  burrow = 0;
  private boosted: Form = "base";
  private cooldown = 0;
  private airUsed = false;
  private dived = false;
  private airJumped = false;
  private buffer = 0;
  private grace = 0;
  private cut = false;
  private fallForce = 0;
  private sinceLand = 10;
  private sinceJump = 10;
  private chain = 0;
  private flipDir = 0;
  private lock = 0;
  private speedKick = 0;
  private unsteady = 0;
  // Animation uses the same render fraction as the interpolated player root.
  // Keep the previous pose channels on the simulation clock, including on
  // long frames when several movement steps precede a single draw.
  readonly previous = { impact: 0, launch: 0, anticipation: 0, vy: 0, spin: 0, flip: 0, tuck: 0, knee: 0 };
  private rememberPose() {
    const p = this.previous;
    p.impact = this.impact;
    p.launch = this.launch;
    p.anticipation = this.anticipation;
    p.vy = this.vy;
    p.spin = this.spin;
    p.flip = this.flip;
    p.tuck = this.tuck;
  }

  // @frame-begin
  reset(p: Player, area: Area) {
    this.tether.reset();
    this.onKite = false;
    this.slash = 0;
    this.bank = this.kitePitch = 0;
    this.skating = this.flared = false;
    this.current = this.moonlight = 0;
    this.area = area;
    p.velocity = 0;
    this.horizontal.set(0, 0, 0);
    this.floor = p.altitude;
    this.vy = this.roll = this.dive = this.skid = this.spin = this.flip = this.buffer = this.grace = 0;
    this.tuck = this.crouch = this.spinEnd = 0;
    this.previous.knee = this.knee = this.stay = this.unfooted = 0;
    this.felled = false;
    this.fountainArmed = true;
    this.boost = this.lock = this.burrow = this.pulse = this.unsteady = this.cooldown = 0;
    this.airJumped =
      this.airUsed =
      this.dived =
      this.slam =
      this.skimming =
      this.swimming =
      this.floating =
      this.cut =
        false;
    this.spouted = this.dash = this.struck = this.popped = this.splash = this.jumped = false;
    this.chain = this.impact = this.launch = this.idle = this.justLanded = this.speedKick = this.fallForce = 0;
    this.sinceJump = this.sinceLand = 10;
    this.soaked = false;
    this.sting = this.delight = this.shakeDry = this.anticipation = this.rockImpact = 0;
    this.form = this.selected;
    this.grounded = true;
    this.rememberPose();
  }

  choose(form: Form) {
    if (form !== "base" && !this.skills[firstPower[form]]) return false;
    this.selected = form;
    this.form = form;
    return true;
  }

  // The ground is pulled from under her. In the air it waits for her to land.
  topple(seconds: number, spent = false) {
    this.spent = spent;
    this.unfooted = 1.6;
    this.stay = seconds;
  }
  // Lets her up again after this long.
  recover(seconds: number) {
    this.unfooted = 0;
    this.stay = Math.min(this.stay, seconds);
  }
  // Call once a step, before the controls are read.
  totter(dt: number) {
    this.felled = false;
    this.previous.knee = this.knee;
    if (this.unfooted > 0) {
      this.unfooted -= dt;
      if (!this.grounded || this.swimming || this.floating || this.onKite) return;
      this.unfooted = 0;
      this.felled = !this.spent;
      this.horizontal.multiplyScalar(0.3);
      this.roll = this.dive = this.boost = this.burrow = this.buffer = this.slash = 0;
      this.knee = Math.max(this.knee, 0.01);
    }
    if (this.knee <= 0) return;
    this.idle = 0;
    this.stay -= dt;
    this.knee = T.MathUtils.clamp(this.knee + (this.stay > 0 ? dt / (this.spent ? 0.85 : 0.26) : -dt / 1.15), 0, 1);
  }
  // Her hands are on the ground, so nothing else can be asked of her.
  get kneeling() {
    return this.knee > 0.3;
  }

  knock(p: Player, from: T.Vector3) {
    this.tether.reset();
    this.horizontal.copy(p.up).sub(from).projectOnPlane(p.up).normalize().multiplyScalar(8);
    this.unsteady = 0.17;
    this.sting = 0.46;
    this.delight = 0;
    this.roll = this.dive = this.boost = this.burrow = this.buffer = this.spin = this.spinEnd = 0;
    this.slam = false;
    this.rebound(p, 5);
  }

  rebound(p: Player, v: number) {
    p.velocity = v;
    this.grounded = this.cut = false;
    this.grace = this.buffer = 0;
    this.sinceJump = 0;
    this.speedKick = 1;
    this.flipDir = 0;
    this.slam = false;
    this.roll = this.dive = 0;
    this.dived = this.airJumped = false;
    this.jumped = true;
  }

  private burst(dir: T.Vector3, form: Form) {
    this.horizontal
      .copy(dir)
      .normalize()
      .multiplyScalar(form === "water" ? 21 : form === "fire" ? 24 : 18);
    this.dash = true;
    this.boost = 0.23;
    this.cooldown = 0.54;
    this.boosted = form;
  }

  // Running with Water equipped supports Drip at the waterline. Sink has
  // priority even when a touch stick is pushed all the way to its edge.
  private canSkim(c: Controls) {
    return (
      (this.skating || (this.skills.skim && this.selected === "water" && c.run)) &&
      !this.swimming &&
      !c.downHeld &&
      !c.down
    );
  }
  seaFloor(h: number, c: Controls) {
    // A spout starts below both surface planes. Let Drip clear them before
    // resolving a landing, including when Run stays held during the ascent.
    const rising = this.boost > 0 && this.boosted === "water" && !this.dash;
    if (this.swimming || rising) return h + 0.18 * T.MathUtils.smoothstep(-h, 0.92, 1.18);
    return Math.max(this.canSkim(c) ? 0 : -0.87, h);
  }

  // Advance along the surface first, then let the current region clamp the
  // position before resolving radial movement against the new floor in finish().
  begin(dt: number, p: Player, move: T.Vector3, c: Controls, terrain: number) {
    this.rememberPose();
    this.justLanded = 0;
    this.spouted = this.struck = this.jumped = this.popped = this.splash = false;
    this.sinceLand += dt;
    this.sinceJump += dt;
    this.skid = Math.max(0, this.skid - dt);
    this.sting = Math.max(0, this.sting - dt);
    this.delight = Math.max(0, this.delight - dt);
    this.rockImpact = Math.max(0, this.rockImpact - dt);
    this.shakeDry = Math.max(0, this.shakeDry - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.lock = Math.max(0, this.lock - dt);
    this.boost = Math.max(0, this.boost - dt);
    if (!this.boost) this.dash = false;
    if (this.grounded && !this.boost) this.airUsed = false;
    if (this.grounded) this.flared = false;
    this.moonlight = Math.max(0, this.moonlight - dt);
    this.current = Math.max(0, this.current - dt);
    this.burrow = Math.max(0, this.burrow - dt);
    this.unsteady = Math.max(0, this.unsteady - dt);
    this.pulse = Math.max(0, this.pulse - dt);
    this.buffer = c.jump ? 0.14 : Math.max(0, this.buffer - dt);
    this.grace = this.grounded ? 0.105 : Math.max(0, this.grace - dt);
    const ocean = this.area === "meadow" && terrain < -0.92;
    const k = this.skills,
      f = this.selected;
    const wasSkating = this.skating;
    this.skating = !!(
      k.skate &&
      f === "ice" &&
      (c.actionHeld || c.action) &&
      !this.swimming &&
      !this.slam &&
      !this.unsteady &&
      !c.downHeld &&
      !c.down
    );
    if (wasSkating && !this.skating && this.grounded && !c.jump && this.horizontal.lengthSq() > 12 * 12) {
      this.skid = 0.175;
      this.horizontal.multiplyScalar(0.82);
    }
    const wet = ocean && p.altitude < -0.34 && !this.skating;
    const diving = !!k.dive && (c.downHeld || c.down);
    if (!c.held) this.fountainArmed = true;
    const wasWet = this.swimming || this.floating;
    const atSurface = ocean && this.grounded && p.altitude < 0.16 && f === "water";
    this.swimming = !!(
      ocean &&
      k.dive &&
      ((diving && (wet || atSurface || this.swimming)) || (p.altitude < -1 && this.swimming))
    );
    this.floating = wet && !this.swimming;
    this.splash = wet && !wasWet && p.velocity < -3;
    if (wet) this.soaked = true;
    if (this.soaked && !ocean && this.grounded && p.altitude > 0.14) {
      this.soaked = false;
      this.shakeDry = 0.54;
    }
    if (wet || this.roll || this.slam || this.skid || !this.grounded) this.shakeDry = 0;
    this.crouch +=
      ((c.downHeld && !wet && this.grounded && !this.roll ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 25));
    const velocity = this.horizontal;
    const strength = move.length(),
      speed = velocity.length();
    this.heading.copy(strength > 0.06 ? move : speed > 0.4 ? velocity : p.forward).normalize();
    if (strength > 0.06 && speed > 4 && this.grounded && move.dot(velocity) < -0.52 * speed && !this.skid)
      this.skid = 0.155;
    if (c.pulse && !this.pulse && !this.unsteady) {
      let kind: Form | null = null;
      if (f === "forest") {
        if (k.bloom && this.grounded && !wet) {
          kind = f;
          this.rebound(p, 19.45);
        }
      } else if (f === "fire") {
        if (k.flare && !this.flared && !wet && !this.slam) {
          kind = f;
          this.rebound(p, 16.85);
          this.flared = true;
        }
      } else if (f === "ice") {
        if (k.freeze) kind = f;
      } else if (f === "star") {
        if (k.starlight) {
          kind = f;
          this.moonlight = 6.5;
        }
      } else if (k.echo || k.sense) {
        kind = k.sense && (!k.echo || f === "rock" || (!wet && f !== "water")) ? "rock" : "water";
      }
      if (kind) {
        this.pulseKind = kind;
        this.pulse = 1.45;
      }
    }
    if (this.swimming) {
      this.roll = this.dive = this.buffer = this.grace = 0;
      this.slam = this.grounded = false;
      this.dived = this.airJumped = this.airUsed = false;
      const vertical = diving ? -6.7 : c.held ? 6.7 : 0;
      p.velocity += (vertical - p.velocity) * (1 - Math.exp(-dt * 10));
    }
    if (
      (wet || atSurface) &&
      !diving &&
      c.held &&
      k.spout &&
      p.altitude >= -1.18 &&
      this.cooldown === 0 &&
      this.fountainArmed
    ) {
      this.fountainArmed = false;
      this.spouted = true;
      this.dash = false;
      this.swimming = this.floating = false;
      this.rebound(p, 18);
      this.boosted = "water";
      this.boost = 0.36;
      this.cooldown = 0.7;
    }
    if (c.action && f !== "ice" && f !== "forest" && f !== "star" && !this.lock && !this.cooldown && !this.slam) {
      if (((wet && f === "base") || f === "water") && k.jet) {
        this.burst(this.heading, "water");
      } else if (f === "air" && k.wind && !this.airUsed) {
        this.burst(this.heading, "air");
        p.velocity = Math.max(p.velocity, 1.3);
        this.airUsed = true;
      } else if (f === "fire" && k.kindle && !wet) {
        this.burst(this.heading, "fire");
        this.boost = 0.27;
        this.cooldown = 0.62;
        if (!this.grounded) p.velocity = Math.max(1.7, p.velocity);
      } else if (this.grounded && f === "rock" && k.dig && !wet) {
        this.burrow = 0.72;
        this.lock = 0.83;
      } else if (!wet && this.grounded) {
        this.roll = 0.52;
        this.spin = this.spinEnd = 0;
        velocity.copy(this.heading).multiplyScalar(Math.max(11, speed + 1.9));
        this.lock = 0.27;
      } else if (!wet && !this.dived && !this.swimming) {
        this.dive = 0.41;
        this.dived = true;
        this.roll = 0;
        velocity.copy(this.heading).multiplyScalar(Math.max(13.8, speed + 1.75));
        p.velocity = clamp(p.velocity * 0.36 + 0.95, -2.3, 4.1);
        this.cut = false;
      }
    }
    if (c.down && !this.grounded && !wet && !this.swimming && ocean) {
      this.dive = 0.22;
      p.velocity = Math.min(p.velocity, -12);
    } else if (c.down && !this.grounded && !wet && !this.swimming && !ocean) {
      this.slam = true;
      this.dive = this.roll = this.boost = 0;
      velocity.multiplyScalar(0.38);
      p.velocity = -16;
    }
    if (this.buffer > 0 && !this.swimming && !this.slam && !this.unsteady) {
      if (this.grace > 0) {
        const bounce = this.sinceLand < 0.14 && this.fallForce > 6.5;
        const long = this.roll > 0 || (c.downHeld && speed > 4);
        const back = c.downHeld && !long;
        this.chain = bounce && speed > 4 ? (this.chain + 1) % 3 : 0;
        const v = back
          ? 12.1
          : long
            ? 7.8
            : bounce
              ? Math.min(14, 9.9 + 0.27 * (this.fallForce - 6.5) + 0.4 * this.chain)
              : 9.65;
        this.rebound(p, v);
        this.popped = bounce;
        this.burrow = 0;
        this.speedKick = bounce ? 1.22 : 1;
        this.cut = !bounce && !back && !long;
        this.flipDir = back || this.skid > 0 ? -1 : this.chain === 2 ? 1 : 0;
        if (long) {
          velocity.copy(this.heading).multiplyScalar(Math.max(14, speed));
          this.lock = 0;
        }
        if (back) velocity.copy(p.forward).multiplyScalar(-3);
      } else if (
        c.jump &&
        this.sinceJump > 0.16 &&
        k.gust &&
        !this.airJumped &&
        !this.swimming &&
        (f === "air" || f === "base") &&
        p.altitude > this.floor + 0.55 &&
        p.velocity > -7.5
      ) {
        this.rebound(p, 9.35);
        this.airJumped = true;
        this.dash = false;
        this.boosted = "air";
        this.boost = 0.24;
      }
    }
    // Complete the tumble even when jumping out of a roll. The last
    // fraction of a turn eases into a planted pose without slowing travel.
    if (this.roll > 0) {
      if (c.actionHeld && speed > 4 && this.grounded && !this.spinEnd) this.roll = Math.max(this.roll, 0.175);
      this.roll = Math.max(0, this.roll - dt);
      if (this.roll > 0.155) this.spin += dt * (13 + speed * 0.76);
    }
    if (this.spin && this.roll <= 0.155) {
      if (!this.spinEnd) this.spinEnd = TAU * Math.ceil((this.spin + 0.36) / TAU);
      const fraction = this.roll > 0 ? Math.min(1, (1.31 * dt) / (this.roll + dt)) : 0.46;
      this.spin += (this.spinEnd - this.spin) * fraction;
      if (this.spinEnd - this.spin < 0.048) this.spin = this.spinEnd = 0;
    }
    const tuckTarget = this.roll ? Math.min(1, this.roll * 12.5) : 0;
    this.tuck += (tuckTarget - this.tuck) * (1 - Math.exp(-dt * 32));
    this.dive = Math.max(0, this.dive - dt);
    const rolling = this.roll > 0;
    const skimming = ocean && this.canSkim(c);
    this.skimming = !!skimming && p.altitude < 0.16 && this.grounded;
    const stream = this.current && (wet || skimming) ? T.MathUtils.smoothstep(this.current, 0, 0.655) * 10 : 0;
    const target = this.burrow
      ? 13
      : skimming
        ? 13
        : wet
          ? c.run
            ? 8.6
            : 5.9
          : rolling
            ? clamp(speed - 0.05, 8, 18)
            : this.crouch > 0.65 && this.grounded
              ? 3.4
              : c.run
                ? 11
                : 5.45;
    if (this.skating && !this.boost) {
      // Carve a bounded arc without losing speed during a sharp turn.
      // With a neutral stick the skates coast in their current direction.
      const steer = strength > 0.085;
      const push = steer ? 19.6 + stream * 0.5 : Math.max(10.4, speed - dt * 2.8);
      const pace = speed + clamp(push - speed, -dt * 8, dt * 26);
      if (speed < 1.4) velocity.copy(this.heading);
      else if (steer) {
        const yaw = Math.atan2(this.skateUp.crossVectors(velocity, move).dot(p.up), velocity.dot(move));
        const turn = dt * clamp(7 - speed * 0.18, 3.3, 6.5);
        velocity.applyAxisAngle(p.up, clamp(yaw, -turn, turn));
      }
      velocity.setLength(pace);
    } else if ((!this.boost || !this.dash) && !this.unsteady) {
      const pushing = strength > 0.04;
      // Water drag blends the jet back into a swim even with the stick
      // pinned forward. Only an airborne jump carries excess run speed.
      const rate = this.slam
        ? 20
        : this.dive
          ? 6
          : rolling
            ? pushing
              ? 25
              : 8
            : wet
              ? 34 + Math.max(0, speed - 8.6) * 2.2
              : !this.grounded
                ? pushing
                  ? 29
                  : 8
                : this.skid
                  ? 96
                  : pushing
                    ? 55
                    : 65;
      const goal =
        !wet && !this.grounded && pushing && speed > target && velocity.dot(move) > speed * 0.8
          ? Math.max(target, speed - dt * 1.8)
          : target;
      this.change
        .copy(move)
        .multiplyScalar(goal + stream)
        .sub(velocity);
      velocity.add(this.change.clampLength(0, dt * rate));
    }
    if (this.cut && !c.held && p.velocity > 0) {
      p.velocity *= 0.54;
      this.cut = false;
    }
    const gliding = !!(
      k.glide &&
      !this.grounded &&
      !this.slam &&
      !this.dive &&
      !wet &&
      (f === "air" || (f === "base" && c.held && p.velocity <= 0))
    );
    if (!this.swimming) {
      const gravity = this.slam ? 40 : p.velocity > 1.3 ? 23 : p.velocity < -1.3 ? 33 : 15.8;
      p.velocity = Math.max(-28, p.velocity - gravity * dt);
      if (gliding) p.velocity = Math.max(p.velocity, c.held ? -1.7 : -3.1);
      if (this.moonlight > 3.5 && f === "star" && !this.slam) p.velocity = Math.max(p.velocity, -2.15);
      if (this.vent && k.glide && !this.slam && (f === "air" || (f === "base" && c.held))) {
        // Glide can rest on a current. Updraft carries Drip to its top.
        const toTop = (k.lift ? 8.35 : 2.25) - this.ventHeight;
        const speedAtTop = clamp(toTop * 4.2, -1.8, k.lift ? 10 : 4.4);
        p.velocity += clamp(speedAtTop - p.velocity, -dt * 24, dt * 65);
      }
    }
    const free = this.area === "meadow" && !this.slam && !this.unsteady && !this.swimming;
    const grip = free && ((f === "forest" && k.vine) || (f === "star" && k.orbit));
    this.tether.step(dt, grip ? f : "base", c.action || c.actionHeld, p, velocity, this.heading);
    if (this.tether.hook || this.tether.launched) {
      if (this.tether.attached || this.tether.launched) this.rebound(p, p.velocity);
      this.boost = this.roll = this.dive = 0;
      this.slam = this.dash = this.grounded = this.cut = false;
      this.grace = this.buffer = 0;
    }
    this.form = this.boost
      ? this.boosted
      : this.burrow || (this.slam && k.pound) || (this.rockImpact > 0 && f === "base")
        ? "rock"
        : f === "base" && (this.swimming || skimming || (wet && k.dive) || (ocean && diving))
          ? "water"
          : gliding
            ? "air"
            : this.pulse > 1.05 && (f === "base" || this.pulseKind === f)
              ? this.pulseKind
              : f;
    this.idle = speed < 0.07 && this.grounded && !this.jumped ? this.idle + dt : 0;
    p.up.addScaledVector(velocity, dt / (R + p.altitude)).normalize();
  }

  finish(dt: number, p: Player, floor: number) {
    const v = this.horizontal;
    v.projectOnPlane(p.up);
    const slope = floor - this.floor;
    this.floor = floor;
    if (this.roll > 0 && this.grounded && v.lengthSq() > 0.5)
      v.setLength(clamp(v.length() - clamp(slope, -0.24, 0.24) * 1.55, 3, 19));
    p.altitude += p.velocity * dt;
    if (this.swimming) {
      if (p.altitude < floor) {
        p.altitude = floor;
        p.velocity = Math.max(0, p.velocity);
      }
      if (p.altitude > -0.85 && !this.jumped && (p.velocity > 0 || floor > -0.85)) {
        // Surfacing up a steep shore can put the new shore above the
        // floating line within one step. Never snap back inside the bank.
        p.altitude = Math.max(floor, -0.85);
        p.velocity = 0;
        this.swimming = false;
      }
    } else if (p.altitude <= floor || (this.grounded && p.velocity <= 0 && p.altitude - floor < 0.26)) {
      if (!this.grounded && p.velocity < 0) {
        this.justLanded = this.fallForce = this.slam ? Math.max(21, -p.velocity) : -p.velocity;
        this.speedKick = 0;
        this.sinceLand = 0;
        this.struck = this.slam && !!this.skills.pound;
        if (this.struck) this.rockImpact = 0.29;
        this.slam = false;
        this.dive = 0;
        this.airJumped = this.airUsed = this.dived = false;
        this.flipDir = 0;
      }
      this.grounded = true;
      p.altitude = floor;
      p.velocity = 0;
    } else this.grounded = false;
    this.vy = p.velocity;
    const force = clamp((this.fallForce - 0.7) / 22, 0, 1);
    // Let the feet hit before the belly. A three-frame crush, brief hold,
    // one spring back through rest, then a slower settle. All of these are
    // visual channels. Jump buffering and the physical arc stay independent.
    const a = this.sinceLand;
    const contact =
      a < 0.055
        ? 0.1 + 0.9 * T.MathUtils.smoothstep(a, 0, 0.055)
        : a < 0.184
          ? 1 - 1.265 * T.MathUtils.smoothstep(a, 0.073, 0.184)
          : -0.265 * (1 - T.MathUtils.smootherstep(a, 0.184, 0.361));
    this.impact = force * contact * (this.grounded ? 1 : Math.max(0, 1 - 18 * this.sinceJump));
    const j = this.sinceJump;
    this.anticipation =
      j < 0.065 && this.vy > 0 && !this.sting
        ? (0.59 + 0.41 * T.MathUtils.smoothstep(j, 0, 0.016)) * (1 - T.MathUtils.smoothstep(j, 0.016, 0.065))
        : 0;
    this.launch =
      j < 0.235
        ? this.speedKick * T.MathUtils.smoothstep(j, 0.022, 0.096) * (1 - T.MathUtils.smoothstep(j, 0.096, 0.235))
        : 0;
    this.flip = this.flipDir * TAU * T.MathUtils.smootherstep(this.sinceJump, 0.05, 0.61);
  }
  // @frame-end
}

// Sky rides visit the three flowers, the puzzle off the trail and a view
// over town. Extra bends are in the same chart as the local architecture.
import * as T from "three";
import { roadEnds } from "./roads";
import { R, height, bearing, chartDirection, fields, hideaways, scenicLoop, siteFrame } from "./world";
import { wildlife, roostId } from "./wildlife";
import type { Climate } from "./climate";
import type { Controls, Motion } from "./motion";
import type { Player } from "./sky";

type Pass = 1 | 2 | 3 | 4 | [number, number];
const waypoints: Record<Climate, Pass[]> = {
  meadow: [3, [-31, -28], 4, [126, 74], 2, 1, [-132, 67]],
  sea: [2, [23, -12], [-20, 13], [-42, -45], 4, 3, 1, [-12, -167]],
  highlands: [1, 4, [102, -156], 2, 3, [-5, -32], [-53, -31], [-60, -155]],
  copper: [4, [-82, -39], [-18, -32], 2, [100, 22], 3, 1, [-112, 73]],
  forest: [1, [126, -120], [227, -88], 2, [186, 1], 4, 3, [0, 56], [-64, -8]],
  fire: [2, 3, [-102, -110], 1, [132, -5], [56, 29], [-35, 45], 4, [-206, 40]],
  ice: [1, [28, 104], 3, [37, -37], [-68, 14], 2, 4, [21, 259], [10, 212]],
  star: [2, 1, [-39, -48], [28, -21], [4, 54], 3, 4, [-278, 3]],
  picnic: [3, 4, [81, -93], [41, -23], 1, 2, [-25, 87], [-29, -6]],
  bells: [4, 2, [0, 17], [9, 103], 3, [-145, 159], 1, [-240, -25]],
  whistle: [1, 2, 3, 4, [19, 52], [-21, -26], [23, -94]],
  morning: [1, 4, 3, 2, [-20, 46], [4, -38]],
};
export function itinerary(key: Climate) {
  const home = key === "meadow" || key === "sea" ? siteFrame(roadEnds[key]) : fields[key];
  const landmarks = wildlife[key].sites.map(([angle, dist]) => bearing(angle, dist));
  landmarks.push(hideaways[key].dir);
  const loop = scenicLoop(
    waypoints[key].map((p) => (typeof p === "number" ? landmarks[p - 1] : chartDirection(home, ...p))),
  );
  const stops = landmarks.map(loop.nearest);
  const places = landmarks.map((dir, i) => ({
    id: i === 3 ? "wonder-" + key : roostId(key, i),
    dir,
    floor: Math.max(0, height(dir)),
  }));
  return { ...loop, stops, places };
}

// The kite carries Drip only until the rider chooses to leave. Keep the
// normal camera, wheel and fixed-step clock. Look can turn freely while
// the kite banks underneath. Let go and it eases back behind the animal.
const clamp = T.MathUtils.clamp;
const smooth = T.MathUtils.smootherstep;
export class SkyRide {
  private path?: ReturnType<typeof itinerary>;
  private start = 0;
  private stops: number[] = [];
  private elapsed = 0;
  private look = 0;
  private settle = 0;
  private manual = 0;
  // Additional camera tilt, kept separate from the player's orbit.
  overlook = 0;
  private launch = 0;
  private home = new T.Vector3();
  private descent = 0;
  private pace = 0;
  private offset = 0;
  private p0 = new T.Vector3();
  private p1 = new T.Vector3();
  private p2 = new T.Vector3();
  private across = new T.Vector3();
  private route = new T.Vector3();
  readonly heading = new T.Vector3();
  key: Climate = "meadow";
  // Positive distance is measured on the ground. Stop 3 is the local puzzle.
  metres = 0;
  next = 0;
  remaining = 0;
  pitch = 0;
  constructor(
    private p: Player,
    private motion: Motion,
  ) {}
  get destination() {
    return this.path?.places[this.next];
  }
  get speed() {
    return this.pace;
  }
  get length() {
    return this.path?.length || 0;
  }
  board(key: Climate, flower: number) {
    const { p, motion: m } = this;
    this.path = itinerary(key);
    this.key = key;
    this.start = this.path.stops[flower];
    // Unroll exactly one circuit. The launch flower is always the final
    // landing, even if its position is a fraction of a step off the seam.
    const length = this.path.length;
    this.stops = this.path.stops.map((d) => (d > this.start ? d - this.start : d - this.start + length));
    this.elapsed = this.metres = this.pace = this.look = this.offset = this.settle = 0;
    this.pitch = this.manual = this.overlook = 0;
    this.descent = 0;
    this.home.copy(bearing(...wildlife[key].sites[flower]));
    p.up.copy(this.home);
    this.launch = Math.max(0, height(p.up)) + 3.15;
    p.altitude = this.launch;
    m.reset(p, "meadow");
    m.onKite = true;
    m.grounded = false;
    this.path
      .sample(this.start + 11, p.forward)
      .sub(this.path.sample(this.start - 11, this.p2))
      .projectOnPlane(p.up)
      .normalize();
    this.heading.copy(p.forward);
    m.horizontal.copy(this.heading).multiplyScalar(1.25);
    this.notice();
  }
  // @frame-begin
  private notice() {
    this.remaining = this.length - this.metres;
    this.next = -1;
    for (let j = 0; j < this.stops.length; j++) {
      const gap = this.stops[j] - this.metres;
      if (gap >= -4.5 && this.stops[j] < this.length && gap < this.remaining) {
        this.next = j;
        this.remaining = gap;
      }
    }
  }
  step(dt: number, c: Controls, x: number, y: number, yaw: number, tilt = 0) {
    const { p, motion: m, path } = this;
    if (!m.onKite || !path) return;
    if (c.jump || c.down) {
      this.exit(c.jump && !c.down);
      return;
    }
    this.elapsed += dt;
    const d = this.start + this.metres;
    const left = path.length - this.metres;
    const follow = this.heading;
    const side = this.across;
    const ahead = this.p1;
    path
      .sample(d + 21, ahead)
      .sub(path.sample(d + 1, this.p2))
      .projectOnPlane(p.up)
      .normalize();
    // Slow down on the tight bends, even at full boost. Players looking
    // for an animal can brake and bank to either side of the ribbon.
    const bend = clamp(2.8 * side.crossVectors(follow, ahead).dot(p.up), -1, 1);
    const boost = c.run || y > 0.5;
    const glide = c.actionHeld || y < -0.4 ? 6.5 : boost ? 34 : 21;
    const turnLimit = Math.min(glide, m.reduced ? 19 : 34) * (1 - 0.69 * Math.abs(bend));
    // Ease over the drop zone unless the rider is deliberately boosting.
    // Even with no steering there is time to read the sign and hop off.
    const approach = boost || this.next < 0 ? 34 : 7.15 + 13.85 * smooth(this.remaining, 6, 33);
    const speed = Math.min(turnLimit, approach);
    const ramp = smooth(this.elapsed, 0.95, 2.36);
    const easing = 0.243 + 0.757 * smooth(left, 1, 41);
    this.pace += (speed * ramp * easing - this.pace) * (1 - Math.exp(-dt * 5.9));
    this.metres = Math.min(path.length, this.metres + this.pace * dt);
    const at = this.start + this.metres;
    const centre = path.sample(at, this.p0);
    const alt = centre.length() - R;
    p.up.copy(centre).normalize();
    path.sample(at + 11, ahead);
    path.sample(at - 11, this.p2);
    this.route.subVectors(ahead, this.p2).projectOnPlane(p.up).normalize();
    follow
      .lerp(this.route, 1 - Math.exp(-dt * 13))
      .projectOnPlane(p.up)
      .normalize();
    side.crossVectors(follow, p.up).normalize();
    if (this.metres >= path.length) this.descent += dt;
    const lift = smooth(this.elapsed, 0, 2.39) * (1 - smooth(this.descent, 0, 2.155));
    const lean = clamp(x, -1, 1) * lift * smooth(left, 1, 32);
    this.offset += (5.7 * lean - this.offset) * (1 - Math.exp(-dt * 3));
    p.up
      .addScaledVector(side, this.offset / R)
      .lerp(this.home, 1 - lift)
      .normalize();
    p.altitude = T.MathUtils.lerp(this.launch, alt, lift);
    if (!m.reduced) p.altitude += Math.sin(3.17 * this.elapsed) * 0.18 * lift;
    this.pitch +=
      (clamp((ahead.length() - this.p2.length()) / 22, -0.4, 0.4) - this.pitch) * (1 - Math.exp(-dt * 6));
    m.kitePitch = this.pitch * (m.reduced ? 0.099 : 0.461);
    m.bank += ((0.37 * bend - lean * 0.279) * (m.reduced ? 0.23 : 1) - m.bank) * (1 - Math.exp(-dt * 6));
    m.horizontal.copy(follow).projectOnPlane(p.up).normalize().multiplyScalar(Math.max(1.25, this.pace));
    if (yaw !== 0) {
      this.look = Math.atan2(Math.sin(this.look + yaw), Math.cos(this.look + yaw));
      this.settle = 1.64;
    } else {
      this.settle -= dt;
      if (this.settle <= 0) this.look *= Math.exp(-dt * 2.3);
    }
    p.forward.copy(follow).projectOnPlane(p.up).normalize().applyAxisAngle(p.up, this.look);
    this.notice();
    // On a leisurely approach look past the leading edge of the sail.
    // Leave the orbit alone during a boost or while the rider looks around.
    if (yaw !== 0 || tilt !== 0) this.manual = 2.12;
    else this.manual -= dt;
    const glance =
      boost || m.reduced || this.manual > 0 || this.next < 0 ? 0 : 0.718 * (1 - smooth(this.remaining, 6, 56));
    const catchUp = glance > this.overlook ? 5.13 : 2.64;
    this.overlook += clamp((glance - this.overlook) * (1 - Math.exp(-dt * catchUp)), -dt * 0.79, dt * 0.79);
    if (this.descent > 2.154) this.exit(false);
  }
  private exit(jump: boolean) {
    const { p, motion: m } = this;
    m.onKite = false;
    m.bank = m.kitePitch = 0;
    p.velocity = m.vy = -2.5;
    if (jump) {
      m.rebound(p, 9.2);
      m.horizontal.copy(this.heading).multiplyScalar(Math.min(21, Math.max(8, this.pace * 0.86)));
    } else m.horizontal.set(0, 0, 0);
  }
  // @frame-end
}

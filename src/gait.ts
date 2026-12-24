// How Caelumbra walks and runs. The feet lead: each one is planted and carried
// back at the speed of the ground, then swung through to its next contact. The
// hips, spine, arms and head answer the feet. Everything is measured in metres
// from the point on the ground below her, x to her right and `ahead` in front.
import * as T from "three";

const PI = Math.PI,
  TAU = PI * 2,
  clamp = T.MathUtils.clamp,
  mix = T.MathUtils.lerp,
  smooth = T.MathUtils.smoothstep,
  deg = PI / 180;

// Thigh, shin and the shoe about its ankle.
export const thighLong = 0.4,
  shinLong = 0.42,
  ankleHigh = 0.09;
const heel = 0.06,
  toe = 0.155,
  // A leg this long still has a little bend in the knee.
  reach = 0.816;

// One leg from toe-off to contact, as five moments. Thigh forward of straight
// down, knee and pointed foot, all in degrees.
interface Swing {
  at: number[];
  thigh: number[];
  knee: number[];
  point: number[];
}
const walk: Swing = {
    at: [0.16, 0.38, 0.58, 0.77, 0.91],
    thigh: [-1, 15, 25, 27, 24],
    knee: [50, 63, 55, 33, 13],
    point: [14, 2, -6, -8, -8],
  },
  jog: Swing = {
    at: [0.15, 0.34, 0.54, 0.73, 0.89],
    thigh: [-15, 10, 39, 46, 36],
    knee: [54, 96, 92, 62, 30],
    point: [18, 14, 5, 0, 2],
  },
  sprint: Swing = {
    at: [0.14, 0.32, 0.52, 0.71, 0.88],
    thigh: [-20, 12, 54, 68, 47],
    knee: [58, 116, 114, 82, 34],
    point: [20, 15, 6, 2, 4],
  };

// One value for each of the three paces. `r` runs from walk to jog and `q`
// from jog to sprint, so there is no line to cross between them.
const blend = (a: number, b: number, c: number, r: number, q: number) => mix(mix(a, b, r), c, q);

const foot = (side: number) => ({
  side,
  x: side * 0.088,
  y: ankleHigh,
  ahead: 0,
  // Heel up is positive.
  pitch: 0,
  // How far the foot shares the slope of the ground, from 0 to 1.
  flat: 1,
  offX: 0,
  offY: 0,
  offAhead: 0,
  offPitch: 0,
  offFlat: 0,
  delay: 0,
});
const arm = () => ({ swing: 0, elbow: 0, spread: 0, tuck: 0, hand: 0 });

export function createGait() {
  const feet = [foot(-1), foot(1)],
    arms = [arm(), arm()],
    body = {
      // Share of the walk in the pose, and the pace it is drawn at.
      go: 0,
      pace: 0,
      bob: 0,
      shift: 0,
      hipTurn: 0,
      hipRoll: 0,
      chestTurn: 0,
      chestRoll: 0,
      chestPitch: 0,
      lean: 0,
      // Rise of the ground per metre ahead and per metre to the right.
      slope: 0,
      camber: 0,
    },
    // Path of one foot through a swing: seven moments, ends included.
    when = new Float32Array(7),
    path = new Float32Array(21),
    end = new Float32Array(3),
    near = new Float32Array(3),
    out = new Float32Array(3);
  let phase = 0,
    moving = false,
    fresh = true,
    aloft = 0,
    clock = 9,
    drift = 0,
    slow = 0,
    r = 0,
    q = 0,
    stride = 1,
    stance = 0.6,
    // Small paces are drawn smaller, down to a shuffle.
    small = 1;

  // @frame-begin
  // Metres in one full cycle of both legs, from steps a second.
  function strideAt(v: number) {
    const cadence = 1.25 + 1.25 * (1 - Math.exp(-v / 2.2)) + 0.08 * v;
    return (2 * v) / cadence;
  }
  // Ground covered while one foot is down. A walk keeps each foot down for
  // three fifths of the cycle. A run is held to what the leg can reach.
  function planted(v: number, long: number) {
    const share = 0.61 * long,
      most = 0.93 + 0.004 * v;
    return share / (1 + (share / most) ** 12) ** (1 / 12);
  }
  // The ankle over a planted foot: ahead, height and pitch. It rocks over the
  // heel at first and over the toes at last. `k` runs from contact to toe-off.
  function plant(k: number, to: Float32Array) {
    const strike = blend(-0.36, -0.07, 0.02, r, q) * small,
      off = blend(0.98, 1.16, 1.2, r, q) * small,
      from = blend(0.56, 0.42, 0.34, r, q),
      lift = clamp((k - from) / (1 - from), 0, 1),
      pitch = strike * (1 - smooth(k, 0, 0.24)) + off * lift ** 1.8,
      base = blend(0.36, 0.29, 0.31, r, q) * Math.min(1, stride / 1.3) - stance * stride * k,
      c = Math.cos(pitch),
      s = Math.sin(pitch);
    if (pitch < 0) {
      to[0] = base - heel + heel * c + ankleHigh * s;
      to[1] = ankleHigh * c - heel * s;
    } else {
      to[0] = base + toe - toe * c + ankleHigh * s;
      to[1] = ankleHigh * c + toe * s;
    }
    to[2] = pitch;
  }
  // The foot in the air. The knee and hip lead it through five moments, and
  // both ends leave and meet the ground at the speed of the ground.
  function swing(u: number, hipAhead: number, hipHigh: number, to: Float32Array) {
    const pass = (1 - stance) / stance;
    plant(1, end);
    plant(0.985, near);
    when[0] = 0;
    when[6] = 1;
    for (let k = 0; k < 3; k++) {
      path[k] = end[k];
      near[k] = ((end[k] - near[k]) / 0.015) * pass;
    }
    plant(0, end);
    for (let k = 0; k < 3; k++) path[18 + k] = end[k];
    for (let i = 0; i < 5; i++) {
      const thigh = blend(walk.thigh[i], jog.thigh[i], sprint.thigh[i], r, q) * deg * small,
        shin = blend(walk.knee[i], jog.knee[i], sprint.knee[i], r, q) * deg * small - thigh;
      when[i + 1] = blend(walk.at[i], jog.at[i], sprint.at[i], r, q);
      path[i * 3 + 3] = hipAhead + thighLong * Math.sin(thigh) - shinLong * Math.sin(shin);
      path[i * 3 + 4] = hipHigh - thighLong * Math.cos(thigh) - shinLong * Math.cos(shin);
      path[i * 3 + 5] = shin + blend(walk.point[i], jog.point[i], sprint.point[i], r, q) * deg;
    }
    let i = 0;
    while (i < 5 && u > when[i + 1]) i++;
    const h = when[i + 1] - when[i],
      w = (u - when[i]) / h,
      w2 = w * w,
      w3 = w2 * w;
    for (let k = 0; k < 3; k++) {
      const a = path[i * 3 + k],
        b = path[i * 3 + 3 + k],
        // Contact is a level glide back with the ground, so height rests.
        sa = i ? tangent(i, k) : near[k],
        sb = i < 5 ? tangent(i + 1, k) : k ? 0 : -stance * stride * pass;
      to[k] =
        (2 * w3 - 3 * w2 + 1) * a + (w3 - 2 * w2 + w) * h * sa + (3 * w2 - 2 * w3) * b + (w3 - w2) * h * sb;
    }
    // Neither the toe nor the heel may brush the ground on the way through.
    const air = Math.sin(PI * u),
      s = Math.sin(to[2]),
      low = to[1] - ankleHigh * Math.cos(to[2]) - (s > 0 ? (toe + 0.01) * s : -(heel + 0.015) * s),
      need = 0.022 * air - low;
    to[1] += 0.5 * (need + Math.sqrt(need * need + 0.0004 * air * air));
  }
  function tangent(i: number, k: number) {
    const a = when[i] - when[i - 1],
      b = when[i + 1] - when[i];
    return (
      (((path[i * 3 + k] - path[i * 3 - 3 + k]) / a) * b + ((path[i * 3 + 3 + k] - path[i * 3 + k]) / b) * a) / (a + b)
    );
  }

  // Move the cycle on and pose the body over it. `speed` is over the ground,
  // `aside` is how far she travels to the left of where she faces, and `hold`
  // stops the legs, as in a skid.
  function step(t: number, dt: number, speed: number, aside: number, grounded: boolean, hold: boolean, calm: number) {
    aloft = grounded ? 0 : aloft + dt;
    body.pace += (speed - body.pace) * (1 - Math.exp(-18 * dt));
    const pace = Math.max(body.pace, speed * 0.7);
    r = smooth(pace, 1.7, 3.3);
    q = smooth(pace, 4.6, 11.5);
    small = mix(0.35, 1, Math.min(1, pace / 1.1));
    stride = Math.max(0.12, strideAt(pace));
    stance = planted(pace, stride) / stride;
    drift += (clamp(aside, -0.9, 0.9) - drift) * (1 - Math.exp(-20 * dt));

    const goes = speed > 0.3 && grounded;
    if (aloft > 0.1) fresh = true;
    else if (grounded) {
      if (fresh) {
        // Back on the ground: the nearer foot is the one that lands.
        phase = Math.round(phase * 2) / 2 + 0.02;
        clock = 9;
        for (let i = 0; i < 2; i++) feet[i].offX = feet[i].offY = feet[i].offAhead = feet[i].offPitch = feet[i].offFlat = 0;
      } else if (goes && !moving) {
        // From a stand one foot already carries her and the other is passing.
        phase = (feet[0].ahead < feet[1].ahead ? 0.5 : 0) + stance * 0.5;
        clock = 0;
      } else if (!goes && moving) clock = 0;
      moving = goes;
      fresh = false;
    }
    if (goes && !hold) phase += (speed * dt) / stride;
    phase -= Math.floor(phase);
    clock += dt;

    // Weight answers a change of pace: into a start and back from a stop.
    slow += (speed - slow) * (1 - Math.exp(-5.5 * dt));
    body.lean = blend(0.025, 0.1, 0.19, r, q) * body.go + clamp((speed - slow) * 0.026, -0.2, 0.17);

    body.go += ((goes ? 1 : 0) - body.go) * (1 - Math.exp(-(goes ? 13 : 8) * dt));
    const go = body.go,
      size = Math.min(1, pace / 1.2),
      // The right foot lands at 0 and the left at a half.
      cycle = phase * TAU,
      mid = stance * PI,
      low = 2 * cycle - mix(0.045, stance * 0.5, r) * 2 * TAU,
      // A walk rises over the planted leg. A run sinks into it and flies.
      rise = blend(0.021, 0.034, 0.03, r, q) * size;
    body.bob = go * (-rise * Math.cos(low) * mix(0.5, 1, calm) - blend(0.024, 0.042, 0.058, r, q) * size);

    // Standing, the weight wanders from one leg to the other.
    const still = 1 - go,
      sway = Math.sin(t * 0.37 + 0.6 * Math.sin(t * 0.21)) * still,
      breath = Math.sin(t * 1.9);
    body.shift = go * size * blend(0.026, 0.014, 0.01, r, q) * Math.cos(cycle - mid) + 0.02 * sway;
    body.hipRoll = go * size * blend(0.065, 0.085, 0.09, r, q) * Math.cos(cycle - mid) + 0.035 * sway;
    body.hipTurn = go * size * blend(0.1, 0.13, 0.17, r, q) * Math.cos(cycle + 0.3 * r) + 0.03 * sway;
    // The chest turns against the hips, a moment after them.
    body.chestTurn = -go * size * blend(0.09, 0.17, 0.25, r, q) * Math.cos(cycle - 0.2) - 0.02 * sway;
    body.chestRoll = -go * size * blend(0.02, 0.03, 0.035, r, q) * Math.cos(cycle - mid - 0.3) - 0.03 * sway;
    body.chestPitch =
      -go * blend(0, 0.03, 0.06, r, q) + go * size * 0.018 * Math.cos(low - 0.6) + still * 0.012 * breath;

    for (let i = 0; i < 2; i++) {
      const a = arms[i],
        // Each arm goes with the other leg, slightly late, and the forearm and
        // the hand follow after it. No one swings both arms quite alike.
        beat = cycle + (i ? PI : 0) - 0.22,
        own = i ? 1.05 : 0.96;
      a.swing =
        (blend(-1, -12, -15, r, q) +
          blend(25, 33, 46, r, q) * size * own * (Math.cos(beat) + 0.07 * Math.cos(2 * beat + 0.5))) *
        deg;
      a.elbow = (blend(18, 88, 92, r, q) + blend(8, 8, 13, r, q) * size * Math.cos(beat - 0.45)) * deg;
      a.spread = blend(0.3, 0.42, 0.4, r, q);
      a.tuck = blend(0.22, 0, -0.03, r, q);
      a.hand = blend(0.2, 0.24, 0.3, r, q) * size * Math.sin(beat - 0.7);
    }
  }

  // Put both feet where the cycle has them. `hips` holds the hip joints as x,
  // height and ahead. The feet of a standing pose are already in `stand`.
  function place(hips: Float32Array, stand: Float32Array, dt: number) {
    const cd = Math.cos(drift),
      sd = Math.sin(drift),
      wide = blend(0.062, 0.045, 0.03, r, q);
    let first = 0;
    if (clock <= dt) {
      if (!moving) {
        // The foot off the ground, or the one left behind, settles first.
        first =
          feet[1].y - feet[0].y + (Math.abs(feet[1].ahead) - Math.abs(feet[0].ahead)) * 0.3 > 0 ? 1 : 0;
        for (let i = 0; i < 2; i++) feet[i].delay = i === first ? 0 : 0.15;
      }
    }
    for (let i = 0; i < 2; i++) {
      const f = feet[i],
        s = f.side,
        p = (phase + (i ? 0 : 0.5)) % 1;
      let x = stand[i * 4],
        y = stand[i * 4 + 1],
        ahead = stand[i * 4 + 2],
        pitch = stand[i * 4 + 3],
        flat = 1;
      if (moving) {
        if (p < stance) plant(p / stance, out);
        else {
          const u = (p - stance) / (1 - stance);
          swing(u, hips[i * 3 + 2], hips[i * 3 + 1], out);
          flat = Math.cos(PI * u) ** 2;
        }
        x = s * wide * (i ? 1 : 1.06) - sd * out[0];
        ahead = cd * out[0];
        y = out[1];
        pitch = out[2];
      }
      if (clock <= dt) {
        f.offX = f.x - x;
        f.offY = f.y - y;
        f.offAhead = f.ahead - ahead;
        f.offPitch = f.pitch - pitch;
        f.offFlat = f.flat - flat;
      }
      let keep = 0,
        high = 0,
        arc = 0;
      if (moving) keep = high = 1 - T.MathUtils.smootherstep(clock, 0, 0.2);
      else {
        // One settling step for each foot: down where it is, then across.
        const k = clamp((clock - f.delay) / 0.21, 0, 1);
        keep = 1 - T.MathUtils.smootherstep(k, 0, 1);
        high = 1 - smooth(clock, 0, 0.11 + 0.06 * (f.delay ? 0 : 1));
        arc = 0.055 * Math.sin(PI * k) ** 2 * Math.min(1, (Math.abs(f.offAhead) + Math.abs(f.offX)) * 5);
      }
      f.x = x + f.offX * keep;
      f.ahead = ahead + f.offAhead * keep;
      f.y = y + f.offY * high + arc;
      f.pitch = pitch + f.offPitch * high + arc * 3;
      f.flat = flat + f.offFlat * high;
    }
  }
  // How far the hips must sink so that neither planted leg is overstretched.
  function sink(hips: Float32Array) {
    let most = 0;
    for (let i = 0; i < 2; i++) {
      const f = feet[i],
        ground = f.flat * (f.ahead * body.slope + f.x * body.camber),
        x = f.x - hips[i * 3],
        z = f.ahead - hips[i * 3 + 2],
        tall = Math.sqrt(Math.max(0.09, reach * reach - x * x - z * z)),
        over = (hips[i * 3 + 1] - f.y - ground - tall) * f.flat;
      most += 0.5 * (over + Math.sqrt(over * over + 0.00012)) - 0.0004;
    }
    return clamp(most, 0, 0.3);
  }
  // @frame-end

  return {
    feet,
    arms,
    body,
    step,
    place,
    sink,
    // For drawing one moment of the cycle.
    get phase() {
      return phase;
    },
  };
}

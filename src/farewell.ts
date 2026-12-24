// The last flight. Once the planet is in flower, the lens leaves Caelumbra by the
// ring of stones, travels once round the whole world along the road of the story,
// and circles everybody she helped while they say goodbye. Then it comes home.
//
// Everything on the surface gathers round the player's place, so that place is
// sent round the planet under the lens. Caelumbra herself is drawn where she stands.
import * as T from "three";
import { arrivals, mentors } from "./atlas";
import type { Guardians } from "./guardian";
import { flowering, type Line } from "./hollow";
import type { residents } from "./locals";
import type { Player } from "./sky";
import { Obstacles, R, districts, fairgrounds, height, outside } from "./world";

const { clamp, lerp, smoothstep, smootherstep } = T.MathUtils;
const rate = 10,
  // Metres a second between the places, and how long it takes to get there.
  cruise = 33,
  ramp = 3.2,
  // Metres above the ground on the way.
  aloft = 23,
  // Seconds given to a place with a short goodbye.
  linger = 7.8,
  // Seconds to leave the usual view, and to come back to it.
  intro = 4,
  outro = 4.2;

type Stop = {
  at: T.Vector3;
  // What the lens looks at, in metres above that place.
  face: number;
  // How far out and how high it circles.
  far: number[];
  up: number[];
  // How high the sun stands: 1 is noon and 0 is on the horizon.
  sun: number;
  says: Line[];
  // Seconds before it arrives that the first words begin.
  early: number;
  stay?: number;
};
type Orbit = { from: number; sweep: number; hand: number; far: number; up: number; stay: number };

// The line box holds each line for about this long.
const spoken = (l: Line) => 2.7 + l[1].length * 0.055;

export function createFarewell(
  p: Player,
  voices: { step(dt: number): void; say(lines: Line[]): void },
  guardians: Guardians | null,
  people: ReturnType<typeof residents>,
  // Turns the sky to noon over the place where the player is.
  morning: () => void,
) {
  const veil = document.getElementById("veil")!,
    skip = document.getElementById("skipscene")!,
    home = new T.Vector3(0, 1, 0),
    homeward = new T.Vector3(0, 0, -1),
    homeTurn = new T.Quaternion(),
    side = new T.Vector3(),
    eye = new T.Vector3(),
    look = new T.Vector3(),
    dir = new T.Vector3(),
    sunSide = new T.Vector3(1, 0, 0),
    sunward = new T.Vector3(),
    fromPos = new T.Vector3(),
    fromTurn = new T.Quaternion(),
    turn = new T.Quaternion(),
    basis = new T.Matrix4();
  let posts: Obstacles["posts"] = [],
    // Ten samples a second of where the lens is, what it looks at and the sun.
    eyes: Float64Array = new Float64Array(0),
    looks: Float64Array = new Float64Array(0),
    suns: Float64Array = new Float64Array(0),
    cues: { at: number; words: Line[] }[] = [],
    active = false,
    homeAlt = 0,
    homeGround = 0,
    clock = 0,
    end = 0,
    back = 0,
    cue = 0,
    dawned = false,
    leaving = -1,
    nudged = 0;

  // ---------- laying out the way ----------
  // A tall thin post is the trunk of a tree, which is much wider in leaf.
  const girth = (o: Obstacles["posts"][number]) =>
    Math.max(o.width, o.tip) + (o.top - o.bottom > 3 && o.width < 1.1 ? 1.9 : 0);
  const flat = (v: T.Vector3) => v.clone().normalize();
  const near = (at: T.Vector3, metres: number) =>
    posts.filter((o) => o.axis.distanceTo(at) * R < metres + girth(o));
  const inside = (list: Obstacles["posts"], at: T.Vector3, room: number) => {
    const alt = at.length() - R;
    return list.some(
      (o) => alt > o.bottom - 1 && alt < o.top + room && o.axis.distanceTo(flat(at)) * R < girth(o) + room,
    );
  };
  // Open, level ground close to a place, with nothing in the way of the lens.
  function clearing(around: T.Vector3) {
    const mid = flat(around),
      list = near(mid, 26),
      ahead = home.clone().projectOnPlane(mid).normalize(),
      q = new T.Vector3();
    let best = -Infinity,
      found = mid.clone();
    for (let r = 4; r <= 13; r += 1.5)
      for (let a = 0; a < 6.28; a += 0.35) {
        q.copy(mid).addScaledVector(dir.copy(ahead).applyAxisAngle(mid, a), r / R).normalize();
        let room = 9;
        for (const o of list) room = Math.min(room, o.axis.distanceTo(q) * R - girth(o));
        const score = room - r * 0.35 - Math.abs(height(q) - height(mid)) * 1.5;
        if (score > best) {
          best = score;
          found = q.clone();
        }
      }
    return outside(found);
  }
  function round(s: Stop, a: number, far: number, out: T.Vector3) {
    // Angles are measured from the way back to the ring.
    const mid = flat(s.at),
      ahead = new T.Vector3(1, 0.3, 0.2).projectOnPlane(mid).normalize(),
      across = new T.Vector3().crossVectors(mid, ahead);
    return out
      .copy(mid)
      .multiplyScalar(Math.cos(far / R))
      .addScaledVector(ahead.multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a)), Math.sin(far / R));
  }
  function angle(s: Stop, way: T.Vector3) {
    const mid = flat(s.at),
      ahead = new T.Vector3(1, 0.3, 0.2).projectOnPlane(mid).normalize(),
      across = new T.Vector3().crossVectors(mid, ahead);
    return Math.atan2(way.dot(across), way.dot(ahead));
  }
  // Circles a place so that it comes in and goes out along the way it is flying, on
  // the side and at the height with the clearest view.
  function circle(s: Stop, before: Stop | null, after: Stop | null): Orbit {
    const mid = flat(s.at),
      list = near(mid, 24),
      q = new T.Vector3(),
      sight = new T.Vector3(),
      face = mid.clone().multiplyScalar(s.at.length() + s.face),
      whole = Math.PI * 2,
      behind = angle(s, homeward.clone().negate().projectOnPlane(mid)),
      words = s.says.reduce((sum, l) => sum + spoken(l), 0),
      stay = Math.max(s.stay ?? linger, words - s.early + 0.8);
    let best = Infinity,
      found: Orbit | null = null;
    for (const hand of [-1, 1]) {
      const quarter = (hand * Math.PI) / 2,
        from = before ? angle(s, flat(before.at).projectOnPlane(mid).negate()) - quarter : behind,
        to = after ? angle(s, flat(after.at).projectOnPlane(mid)) - quarter : behind;
      let sweep = (((hand * (to - from)) % whole) + whole) % whole;
      if (sweep < 1.7) sweep += whole;
      for (const far of s.far)
        for (const up of s.up) {
          // A turn that is slow to look at and never a crawl.
          let cost = Math.abs((sweep * far) / stay - 4.6) * 1.6 + s.far.indexOf(far) * 0.5 + s.up.indexOf(up) * 0.5;
          for (let i = 0; i <= 40; i++) {
            round(s, from + (hand * sweep * i) / 40, far, q);
            const ground = Math.max(0, height(q)),
              alt = Math.max(ground + 2, s.at.length() - R + up);
            q.setLength(R + alt);
            if (ground + 2 > s.at.length() - R + up + 1) cost += 0.6;
            if (inside(list, q, 0.8)) cost += 2.5;
            for (let k = 0.12; k < 0.86; k += 0.12)
              if (inside(list, sight.copy(q).lerp(face, k), 0)) {
                cost += 0.8;
                break;
              }
          }
          if (cost < best) {
            best = cost;
            found = { from, sweep: hand * sweep, hand, far, up, stay };
          }
        }
    }
    return found!;
  }
  // Rounds off every corner of a track: a weighted mean over the seconds either side.
  function soften(track: number[], width: number, seconds: number) {
    const n = track.length / width,
      reach = Math.ceil(seconds * 3 * rate),
      out = new Float64Array(track.length);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let j = -reach; j <= reach; j++) {
        const w = Math.exp(-0.5 * (j / rate / seconds) ** 2),
          at = clamp(i + j, 0, n - 1);
        sum += w;
        for (let c = 0; c < width; c++) out[i * width + c] += track[at * width + c] * w;
      }
      for (let c = 0; c < width; c++) out[i * width + c] /= sum;
    }
    return out;
  }
  function plan() {
    const her: Stop = {
        at: home.clone().multiplyScalar(R + homeAlt),
        face: 1.5,
        far: [9, 11, 13],
        up: [4.2, 5.5, 7],
        sun: 0.8,
        says: [flowering[0]],
        early: -1.6,
        stay: 9,
      },
      person = (at: T.Vector3, line: number, sun = 0.62): Stop => ({
        at,
        face: 1.5,
        far: [8.5, 10, 7, 12],
        up: [4.2, 5.2, 3.4, 6.5],
        sun,
        says: [flowering[line]],
        early: 1.3,
      }),
      head = new T.Vector3(),
      mica = clearing(arrivals.rock),
      zephyr = clearing(arrivals.air);
    if (guardians) guardians.centre(0, head);
    else head.copy(outside(new T.Vector3(-0.136, 0.977, -0.162).normalize()));
    people.parade(true, { rock: mica, air: zephyr });
    const stops: Stop[] = [
      her,
      { ...person(outside(flat(head)), 1), face: 2, far: [11, 13, 9.5], up: [5, 6.5, 4] },
      person(mica, 2),
      person(mentors.fire, 3, 0.42),
      { ...person(fairgrounds.bells.anchor, 4), face: 4, far: [19, 21, 17], up: [11, 12.5, 9.5], stay: 9.5 },
      person(mentors.ice, 5, 0.5),
      person(mentors.star, 6, 0.1),
      person(mentors.forest, 7, 0.6),
      person(zephyr, 8, 0.7),
      { ...person(mentors.water, 9, 0.45), says: flowering.slice(9), early: 3.2, far: [9.5, 11, 8] },
      { ...her, says: [], stay: 9.5 },
    ];
    const orbits = stops.map((s, i) =>
      circle(s, i ? stops[i - 1] : null, i < stops.length - 1 ? stops[i + 1] : null),
    );
    // Directions, heights over the resting sea and the sun, sample by sample.
    const eyeDir: number[] = [],
      eyeAlt: number[] = [],
      lookDir: number[] = [],
      lookAlt: number[] = [],
      sun: number[] = [],
      need: number[] = [],
      q = new T.Vector3(),
      v = new T.Vector3(),
      face = new T.Vector3();
    const mark = (at: T.Vector3, alt: number, to: T.Vector3, high: number, clear: boolean) => {
      eyeDir.push(at.x, at.y, at.z);
      eyeAlt.push(alt);
      lookDir.push(to.x, to.y, to.z);
      lookAlt.push(high);
      let floor = Math.max(0, height(at)) + 2.2;
      // On the way it goes over whatever it can, and under what hangs above it.
      if (!clear)
        for (const o of posts) {
          if (o.top + 2.4 < Math.max(floor, alt) || o.bottom > alt || o.top > alt + 12) continue;
          if (o.axis.distanceToSquared(at) < ((girth(o) + 1.5) / R) ** 2) floor = o.top + 2.4;
        }
      need.push(floor);
    };
    cues = [];
    stops.forEach((s, i) => {
      const o = orbits[i],
        mid = flat(s.at),
        base = s.at.length() - R;
      let at = sun.length / rate - s.early;
      for (const line of s.says) {
        cues.push({ at: Math.max(1.6, at), words: [line] });
        at += 0.05;
      }
      if (i === stops.length - 1) back = sun.length / rate;
      const count = Math.round(o.stay * rate);
      for (let j = 0; j < count; j++) {
        mark(round(s, o.from + (o.sweep * j) / count, o.far, q), base + o.up, mid, base + s.face, true);
        sun.push(s.sun);
      }
      if (i === stops.length - 1) return;
      // The way over to the next place, along the shortest line.
      const next = stops[i + 1],
        n = orbits[i + 1],
        a = round(s, o.from + o.sweep, o.far, new T.Vector3()).normalize(),
        b = round(next, n.from, n.far, new T.Vector3()).normalize(),
        arc = a.angleTo(b),
        long = arc * R,
        slow = (Math.abs(o.sweep) * o.far) / o.stay,
        stop = (Math.abs(n.sweep) * n.far) / n.stay,
        fast = clamp(long / ramp - (slow + stop) / 2, 6, cruise),
        ramps = ((slow + stop) / 2 + fast) * ramp,
        time = Math.max(2 * ramp, 2 * ramp + (long - ramps) / fast),
        steps = Math.round(time * rate),
        axis = new T.Vector3().crossVectors(a, b).normalize(),
        nextMid = flat(next.at),
        nextBase = next.at.length() - R,
        peak = Math.min(aloft, 6 + long * 0.1),
        speeds = Array.from({ length: steps }, (_, j) => {
          const t = j / rate;
          return Math.min(
            lerp(slow, fast, smoothstep(t, 0, ramp)),
            lerp(fast, stop, smoothstep(t, time - ramp, time)),
          );
        }),
        sum = speeds.reduce((x, y) => x + y, 0);
      let gone = 0;
      for (let j = 0; j < steps; j++) {
        const s1 = (gone / sum) * long,
          ground = Math.max(0, height(q.copy(a).applyAxisAngle(axis, s1 / R)));
        const rise =
          smootherstep(s1, 0, Math.min(90, long * 0.48)) * smootherstep(long - s1, 0, Math.min(110, long * 0.52));
        // Under the great tree there is only room to go low.
        const wood = lerp(6, 60, smoothstep(q.distanceTo(districts.forest.dir) * R, 60, 100)),
          k = s1 / long,
          low = lerp(base + o.up, nextBase + n.up, k),
          alt = Math.min(lerp(low, ground + peak, rise), ground + wood);
        // It looks along the way, and picks each place out as it comes near.
        const ahead = s1 + 36;
        v.copy(a).applyAxisAngle(axis, Math.min(ahead, long) / R);
        const there = Math.max(0, height(v)) + (alt - ground) * 0.42;
        const close = smootherstep(ahead - long, 0, 36),
          leave = smootherstep(j / rate, -0.6, 3);
        face.copy(v).lerp(nextMid, close);
        const high = lerp(there, nextBase + next.face, close);
        face.lerp(mid, 1 - leave).normalize();
        mark(q, alt, face, lerp(base + s.face, high, leave), false);
        sun.push(lerp(s.sun, next.sun, k));
        gone += speeds[j];
      }
    });
    end = (sun.length - 1) / rate;
    // Hills and roofs lift the lens well before it reaches them.
    const reach = Math.round(1.1 * rate),
      high = eyeAlt.map((alt, i) => {
        let top = alt;
        for (let j = Math.max(0, i - reach); j <= Math.min(need.length - 1, i + reach); j++) top = Math.max(top, need[j]);
        return top;
      });
    const e = soften(eyeDir, 3, 0.75),
      ea = soften(high, 1, 0.9),
      l = soften(lookDir, 3, 0.75),
      la = soften(lookAlt, 1, 0.9);
    const lift = (d: Float64Array, alt: Float64Array) => {
      for (let i = 0; i < alt.length; i++) {
        const size = (R + alt[i]) / Math.hypot(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]);
        for (let c = 0; c < 3; c++) d[i * 3 + c] *= size;
      }
      return d;
    };
    eyes = lift(e, ea);
    looks = lift(l, la);
    suns = soften(sun, 1, 1.6);
  }

  function start() {
    if (active) return;
    home.copy(p.up);
    homeAlt = p.altitude;
    homeGround = Math.max(0, height(home));
    homeward.copy(p.forward).projectOnPlane(home).normalize();
    side.crossVectors(homeward, home);
    homeTurn.setFromRotationMatrix(basis.makeBasis(side, home, dir.copy(homeward).negate()));
    plan();
    active = true;
    dawned = false;
    clock = nudged = cue = 0;
    leaving = -1;
    sunSide.copy(side);
    document.body.classList.add("cinema");
  }
  function finish() {
    active = false;
    p.up.copy(home);
    p.forward.copy(homeward);
    p.altitude = homeAlt;
    if (!dawned) morning();
    people.parade(false);
    skip.classList.remove("on");
    veil.classList.remove("on");
    document.body.classList.remove("cinema");
  }
  function hurry() {
    if (!active || leaving >= 0 || clock > end - outro) return;
    leaving = 0;
    veil.classList.add("on", "light");
  }
  skip.addEventListener("click", hurry);
  addEventListener("pointerdown", () => {
    if (active) nudge();
  });

  // @frame-begin
  function nudge() {
    if (leaving < 0 && clock > 0.9 && clock < end - outro) nudged = 3.2;
  }
  function press() {
    if (nudged > 0) hurry();
    else nudge();
  }
  // A smooth curve through the samples.
  function along(track: Float64Array, t: number, out: T.Vector3) {
    const last = track.length / 3 - 1,
      at = clamp(t * rate, 0, last - 0.001),
      i = Math.floor(at),
      u = at - i,
      a = Math.max(0, i - 1) * 3,
      b = i * 3,
      c = Math.min(last, i + 1) * 3,
      d = Math.min(last, i + 2) * 3,
      wa = ((2 - u) * u - 1) * u * 0.5,
      wb = ((3 * u - 5) * u * u + 2) * 0.5,
      wc = ((4 - 3 * u) * u + 1) * u * 0.5,
      wd = (u - 1) * u * u * 0.5;
    return out.set(
      track[a] * wa + track[b] * wb + track[c] * wc + track[d] * wd,
      track[a + 1] * wa + track[b + 1] * wb + track[c + 1] * wc + track[d + 1] * wd,
      track[a + 2] * wa + track[b + 2] * wb + track[c + 2] * wc + track[d + 2] * wd,
    );
  }
  // Each fixed step: the unseen player goes where the lens is looking.
  function step() {
    along(looks, clock, look);
    p.up.copy(look).normalize();
    p.forward.copy(homeward).applyQuaternion(turn.setFromUnitVectors(home, p.up)).projectOnPlane(p.up).normalize();
    p.altitude = Math.max(0, height(p.up)) + (homeAlt - homeGround) * (1 - smoothstep(p.up.distanceTo(home) * R, 0.5, 5));
    p.velocity = 0;
  }
  function stand(actor: T.Object3D, right: T.Vector3, forward: T.Vector3) {
    actor.position.copy(home).multiplyScalar(R + homeAlt);
    actor.quaternion.copy(homeTurn);
    right.copy(side);
    forward.copy(homeward);
  }
  function shoot(camera: T.PerspectiveCamera, dt: number) {
    voices.step(dt);
    if (leaving >= 0) {
      leaving += dt;
      if (leaving > 1) {
        finish();
        return;
      }
    }
    clock += dt;
    nudged = Math.max(0, nudged - dt);
    skip.classList.toggle("on", nudged > 0 && leaving < 0);
    while (leaving < 0 && cue < cues.length && clock > cues[cue].at) voices.say(cues[cue++].words);
    // Noon has to come round to the ring again before she is given back.
    if (!dawned && clock > back + 0.8) {
      dawned = true;
      morning();
    }
    fromPos.copy(camera.position);
    fromTurn.copy(camera.quaternion);
    along(eyes, clock, eye);
    along(looks, clock, look);
    dir.copy(eye).normalize();
    camera.position.copy(eye);
    camera.quaternion.setFromRotationMatrix(basis.lookAt(eye, look, dir));
    const usual = Math.max(1 - smootherstep(clock, 0.6, intro), smootherstep(clock, end - outro, end - 0.2));
    if (usual > 0) {
      turn.copy(camera.quaternion);
      camera.position.lerp(fromPos, usual);
      camera.quaternion.slerpQuaternions(turn, fromTurn, usual);
    }
    if (clock >= end) finish();
  }
  // It is always day under the lens, and nearly dusk over the fallen stars.
  function daylight(sun: T.Vector3, origin: T.Vector3) {
    dir.copy(p.up);
    sunSide.projectOnPlane(dir).normalize();
    const at = clamp(clock * rate, 0, suns.length - 1.001),
      i = Math.floor(at),
      high = lerp(suns[i], suns[i + 1], at - i),
      real = Math.max(1 - smootherstep(clock, 2, 7), smootherstep(clock, back + 2.8, back + 7));
    sunward.copy(dir).multiplyScalar(high).addScaledVector(sunSide, Math.sqrt(1 - high * high)).multiplyScalar(54);
    sun.sub(origin).lerp(sunward, 1 - real).setLength(54).add(origin);
  }
  // @frame-end
  return {
    start,
    step,
    stand,
    shoot,
    daylight,
    press,
    home,
    heed(all: Obstacles) {
      posts = all.posts;
    },
    get active() {
      return active;
    },
    get altitude() {
      return homeAlt;
    },
    // For the test pictures: where each goodbye begins, in seconds.
    get score() {
      return { cues, end, clock, eyes, posts };
    },
  };
}

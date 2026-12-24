// Cloth and hair that hang from a moving body. Strings of beads are pulled by
// weight, by the air and by their own shape, and the corners of the model
// follow the nearest beads. It all happens in the frame of the body, so it is
// the same everywhere on the planet.
import * as T from "three";

export interface Air {
  // Weight beyond what the shape already carries when standing, in m/s².
  pull: T.Vector3;
  // The air, or the water, as it passes the body.
  wind: T.Vector3;
  // How far the body turned since the last frame, undone.
  turn: T.Quaternion;
  drag: number;
  shape: number;
  // Draws the loose end in toward the middle, from 0 to 1.
  close: number;
  flutter: number;
  time: number;
}

// `place` gives each corner its string and its link, both as fractions.
// `closed` joins the strings in a ring, as a skirt. An open row, as hair, ends
// at its first and last string. `guard` keeps one bead out of the body, and
// `mend` does the same for each corner of what is drawn.
export function hang(
  geo: T.BufferGeometry,
  strings: number,
  links: number,
  place: Float32Array,
  closed: boolean,
  guard: (bead: Float32Array, at: number, string: number, link: number) => void,
  mend?: (to: Float32Array, at: number) => void,
) {
  const pos = geo.getAttribute("position") as T.BufferAttribute,
    corners = pos.count,
    faces = geo.getIndex()!.array,
    still = Float32Array.from(pos.array),
    across = links + 1,
    beads = strings * across;
  const rest = new Float32Array(beads * 3),
    bead = new Float32Array(beads * 3),
    speed = new Float32Array(beads * 3),
    old = new Float32Array(beads * 3),
    shown = new Float32Array(beads * 3),
    span = new Float32Array(beads),
    hoop = new Float32Array(beads);
  // Each bead rests in the middle of the corners that belong to it.
  for (let s = 0; s < strings; s++)
    for (let l = 0; l < across; l++) {
      const at = (s * across + l) * 3;
      let sum = 0;
      for (let i = 0; i < corners; i++) {
        let a = Math.abs(place[i * 2] - s);
        if (closed) a = Math.min(a, strings - a);
        // The outer face counts for more than whatever lies inside it.
        const b = place[i * 2 + 1] - l,
          w = Math.exp(-1.6 * a * a - 5 * b * b) * (still[i * 3] ** 2 + still[i * 3 + 2] ** 2);
        sum += w;
        for (let k = 0; k < 3; k++) rest[at + k] += w * still[i * 3 + k];
      }
      for (let k = 0; k < 3; k++) rest[at + k] /= sum;
    }
  const apart = (a: number, b: number) =>
    Math.hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]);
  for (let i = 0; i < beads; i++) {
    if (i % across) span[i] = apart(i * 3, i * 3 - 3);
    hoop[i] = apart(i * 3, ((i + across) % beads) * 3);
  }
  bead.set(rest);
  // Corners in one place share one normal, so shade and ink stay closed.
  const twin = new Uint32Array(corners),
    seen = new Map<string, number>();
  for (let i = 0; i < corners; i++) {
    const key = [0, 1, 2].map((k) => Math.round(still[i * 3 + k] * 4000)).join();
    if (!seen.has(key)) seen.set(key, i);
    twin[i] = seen.get(key)!;
  }
  const normal = new T.BufferAttribute(new Float32Array(corners * 3), 3);
  geo.setAttribute("normal", normal);
  geo.setAttribute("inkNormal", normal);
  pos.setUsage(T.DynamicDrawUsage);
  normal.setUsage(T.DynamicDrawUsage);
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 1.4);
  const v = new T.Vector3();

  // @frame-begin
  // Two beads of a ring may bunch up or spread, within reason.
  function tie(i: number, j: number, length: number) {
    const x = bead[j] - bead[i],
      y = bead[j + 1] - bead[i + 1],
      z = bead[j + 2] - bead[i + 2],
      d = Math.sqrt(x * x + y * y + z * z) + 1e-6,
      want = Math.min(Math.max(d, length * 0.5), length * 1.3),
      k = (0.5 * (d - want)) / d;
    bead[i] += x * k;
    bead[i + 1] += y * k;
    bead[i + 2] += z * k;
    bead[j] -= x * k;
    bead[j + 1] -= y * k;
    bead[j + 2] -= z * k;
  }
  function step(dt: number, air: Air) {
    const n = Math.min(6, Math.max(1, Math.ceil(dt * 100))),
      h = dt / n;
    for (let i = 0; i < beads; i++) {
      if (i % across === 0) continue;
      v.fromArray(bead, i * 3).applyQuaternion(air.turn).toArray(bead, i * 3);
      v.fromArray(speed, i * 3).applyQuaternion(air.turn).toArray(speed, i * 3);
    }
    shown.set(bead);
    for (let part = 0; part < n && dt > 0; part++) {
      old.set(bead);
      for (let i = 0; i < beads; i++) {
        const l = i % across;
        if (!l) continue;
        const s = (i - l) / across,
          at = i * 3,
          // The shape is firm where it is sewn on and loose at the edge.
          firm = air.shape * (1 + 1.5 * (1 - l / links)),
          near = 1 - (air.close * l) / links,
          hold = 1 / (1 + h * air.drag + h * h * firm),
          wave =
            1 +
            air.flutter *
              (Math.sin(air.time * 7.3 - l * 1.1 + s * 1.9) + 0.6 * Math.sin(air.time * 4.1 - l * 0.7 - s * 2.6));
        speed[at] =
          (speed[at] + h * (air.pull.x + air.drag * air.wind.x * wave + firm * (rest[at] * near - bead[at]))) * hold;
        speed[at + 1] =
          (speed[at + 1] + h * (air.pull.y + air.drag * air.wind.y * wave + firm * (rest[at + 1] - bead[at + 1]))) *
          hold;
        speed[at + 2] =
          (speed[at + 2] + h * (air.pull.z + air.drag * air.wind.z * wave + firm * (rest[at + 2] * near - bead[at + 2]))) *
          hold;
        for (let k = at; k < at + 3; k++) bead[k] += speed[k] * h;
      }
      for (let i = 0; i < beads - (closed ? 0 : across); i++)
        if (i % across) tie(i * 3, ((i + across) % beads) * 3, hoop[i]);
      for (let i = 0; i < beads; i++) {
        const l = i % across,
          at = i * 3;
        if (!l) continue;
        guard(bead, at, (i - l) / across, l);
        // Nothing stretches. Each bead keeps its distance from the one above.
        const x = bead[at] - bead[at - 3],
          y = bead[at + 1] - bead[at - 2],
          z = bead[at + 2] - bead[at - 1],
          d = Math.sqrt(x * x + y * y + z * z) + 1e-6,
          k = span[i] / d;
        bead[at] = bead[at - 3] + x * k;
        bead[at + 1] = bead[at - 2] + y * k;
        bead[at + 2] = bead[at - 1] + z * k;
        for (let c = at; c < at + 3; c++) speed[c] = Math.min(9, Math.max(-9, (bead[c] - old[c]) / h));
      }
    }
    // A last look at the body, so no thigh shows through what is drawn.
    for (let i = 0; i < beads; i++) if (i % across) guard(bead, i * 3, Math.floor(i / across), i % across);
    // A knee can meet the cloth at once. It takes a few frames to give way.
    for (let i = 0; i < bead.length; i += 3) {
      const x = bead[i] - shown[i],
        y = bead[i + 1] - shown[i + 1],
        z = bead[i + 2] - shown[i + 2],
        k = Math.min(1, (9 * dt + 0.004) / (Math.sqrt(x * x + y * y + z * z) + 1e-6));
      bead[i] = shown[i] + x * k;
      bead[i + 1] = shown[i + 1] + y * k;
      bead[i + 2] = shown[i + 2] + z * k;
    }
    draw();
  }
  function draw() {
    const to = pos.array as Float32Array,
      n = normal.array;
    for (let i = 0; i < corners; i++) {
      const s = Math.round(place[i * 2]),
        u = place[i * 2] - s,
        l = Math.round(place[i * 2 + 1]),
        g = place[i * 2 + 1] - l;
      let x = 0,
        y = 0,
        z = 0;
      // Three beads along each of three strings blend into one smooth curve, so
      // neighbours never part.
      for (let side = -1; side <= 1; side++)
        for (let down = -1; down <= 1; down++) {
          const w =
              (side ? 0.5 * (0.5 + side * u) ** 2 : 0.75 - u * u) * (down ? 0.5 * (0.5 + down * g) ** 2 : 0.75 - g * g),
            string = closed ? (s + side + strings) % strings : Math.min(strings - 1, Math.max(0, s + side)),
            a = (string * across + Math.min(links, Math.max(0, l + down))) * 3;
          x += w * (bead[a] - rest[a]);
          y += w * (bead[a + 1] - rest[a + 1]);
          z += w * (bead[a + 2] - rest[a + 2]);
        }
      to[i * 3] = still[i * 3] + x;
      to[i * 3 + 1] = still[i * 3 + 1] + y;
      to[i * 3 + 2] = still[i * 3 + 2] + z;
      if (mend) mend(to, i * 3);
    }
    n.fill(0);
    for (let f = 0; f < faces.length; f += 3) {
      const a = faces[f] * 3,
        b = faces[f + 1] * 3,
        c = faces[f + 2] * 3,
        px = to[b] - to[a],
        py = to[b + 1] - to[a + 1],
        pz = to[b + 2] - to[a + 2],
        qx = to[c] - to[a],
        qy = to[c + 1] - to[a + 1],
        qz = to[c + 2] - to[a + 2],
        x = py * qz - pz * qy,
        y = pz * qx - px * qz,
        z = px * qy - py * qx;
      for (let k = f; k < f + 3; k++) {
        const t = twin[faces[k]] * 3;
        n[t] += x;
        n[t + 1] += y;
        n[t + 2] += z;
      }
    }
    for (let i = 0; i < corners; i++) {
      const t = twin[i] * 3;
      if (twin[i] === i) {
        const d = 1 / (Math.sqrt(n[t] * n[t] + n[t + 1] * n[t + 1] + n[t + 2] * n[t + 2]) + 1e-9);
        n[t] *= d;
        n[t + 1] *= d;
        n[t + 2] *= d;
      } else {
        n[i * 3] = n[t];
        n[i * 3 + 1] = n[t + 1];
        n[i * 3 + 2] = n[t + 2];
      }
    }
    pos.needsUpdate = normal.needsUpdate = true;
  }
  // Back to the shape it was made in, after a jump from place to place.
  function reset() {
    bead.set(rest);
    speed.fill(0);
    draw();
  }
  // @frame-end
  draw();
  return { step, reset, rest };
}

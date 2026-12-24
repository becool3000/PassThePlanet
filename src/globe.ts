import * as T from "three";
import { height, climateAt, arcPoint } from "./world";
import { atlasColour } from "./climate";
import { connections, roadEnds } from "./roads";
import { destinations, tally } from "./itinerary";
import type { Progress } from "./progress";
import { sites } from "./hollow";

// A small software globe for the journal, sampling the actual world seed.
// The low-resolution colour map is created only when the atlas is first opened.
export function createGlobe(canvas: HTMLCanvasElement, progress: Progress, pick: (id: string) => void) {
  const size = 380,
    res = 384,
    tau = 2 * Math.PI;
  const map = new Uint32Array(res * res * 2),
    p = new T.Vector3(),
    dir = new T.Vector3();
  const c = canvas.getContext("2d")!;
  canvas.width = canvas.height = size;
  const pixels = c.createImageData(size, size);
  const out = new Uint32Array(pixels.data.buffer);
  for (let y = 0; y < res; y++)
    for (let x = 0; x < 2 * res; x++) {
      p.setFromSphericalCoords(1, ((y + 0.5) * Math.PI) / res, (x * Math.PI) / res);
      const a = height(p);
      map[y * res * 2 + x] = atlasColour(climateAt(p), a);
    }
  const r = size * 0.46;
  const samples: number[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x - size / 2) / r,
        v = (size / 2 - y) / r;
      if (u * u + v * v > 1) continue;
      const z = Math.sqrt(1 - u * u - v * v);
      samples.push(y * size + x, u, v, z, 0.63 + 0.41 * z + 0.29 * v - 0.16 * u);
    }
  let yaw = 0,
    pitch = 0,
    px = 0,
    py = 0;
  let pointer = -1,
    dragged = false,
    sx = 0,
    sy = 0;
  const axis = new T.Quaternion();
  const marks = destinations.map((p) => p.pos);
  const lines = connections.map(([a, b]) =>
    Array.from({ length: 33 }, (_, i) => arcPoint(roadEnds[a], roadEnds[b], i / 32)),
  );
  const pins = marks.map((_, i) => ({
    id: destinations[i].id,
    x: 0,
    y: 0,
    front: false,
    known: false,
    complete: false,
  }));
  const here = new T.Vector3();
  const haze = c.createRadialGradient(size * 0.5, size * 0.5, r * 0.82, size * 0.5, size * 0.5, r);
  haze.addColorStop(0, "#d4fbff00");
  haze.addColorStop(1, "#d4fbff85");
  const half = size / 2;
  function cloud(x: number, y: number, s: number) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    for (const d of [3, 0]) {
      c.fillStyle = d ? "#587fac73" : "#f6ffffda";
      c.beginPath();
      c.ellipse(0, 5 + d, 19, 6, 0, 0, tau);
      c.arc(-11, 2 + d, 7, 0, tau);
      c.arc(-1, -3 + d, 11, 0, tau);
      c.arc(11, 1 + d, 8, 0, tau);
      c.fill();
    }
    c.restore();
  }
  let highlighted = -1;
  function focus(target: T.Vector3) {
    highlighted = marks.indexOf(target);
    dir.copy(target).normalize();
    yaw = Math.atan2(dir.x, dir.z);
    pitch = -Math.asin(Math.max(-1, Math.min(1, dir.y)));
    draw();
  }
  function draw() {
    const cos = Math.cos(pitch),
      sin = Math.sin(pitch);
    for (let i = 0; i < samples.length; i += 5) {
      const u = samples[i + 1],
        v = samples[i + 2],
        z = samples[i + 3],
        l = samples[i + 4];
      const x = (Math.floor(((Math.atan2(u, z * cos + v * sin) + yaw) * res) / Math.PI) + res * 4) % (2 * res);
      const y = Math.min(
        res - 1,
        Math.floor((Math.acos(Math.min(1, Math.max(-1, v * cos - z * sin))) * res) / Math.PI),
      );
      const col = map[y * res * 2 + x];
      const red = Math.min(255, Math.round((col >> 16) * l)),
        green = Math.min(255, Math.round(((col >> 8) & 255) * l)),
        blue = Math.min(255, Math.round((col & 255) * l));
      out[samples[i]] = 0xff000000 | (blue << 16) | (green << 8) | red;
    }
    c.putImageData(pixels, 0, 0);
    axis.setFromEuler(new T.Euler(pitch, yaw, 0, "YXZ")).invert();
    c.fillStyle = haze;
    c.beginPath();
    c.arc(half, half, r, 0, tau);
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = "#fff2acbe";
    c.lineWidth = 1.65;
    c.setLineDash([3, 5]);
    for (const line of lines) {
      c.beginPath();
      let begun = false;
      for (const v of line) {
        dir.copy(v).applyQuaternion(axis);
        if (dir.z <= 0) {
          begun = false;
          continue;
        }
        const x = half + r * dir.x,
          y = half - r * dir.y;
        if (!begun) c.moveTo(x, y);
        else c.lineTo(x, y);
        begun = true;
      }
      c.stroke();
    }
    c.setLineDash([]);
    // Unvisited districts and unlit beacons wear a little cap of cloud.
    for (let i = 0; i < marks.length; i++) {
      const pin = pins[i];
      dir.copy(marks[i]).normalize().applyQuaternion(axis);
      pin.front = dir.z >= 0;
      if (!pin.front) continue;
      pin.x = half + r * dir.x;
      pin.y = half - r * dir.y;
      pin.known =
        destinations[i].island < 0
          ? progress.data.visits.includes(destinations[i].region)
          : progress.found.has("beacon" + destinations[i].island);
      if (!pin.known) cloud(pin.x, pin.y, (destinations[i].island < 0 ? 0.57 : 1.18) * (0.62 + 0.38 * dir.z));
    }
    c.restore();
    for (let i = 0; i < pins.length; i++) {
      const { front, x, y, known, complete } = pins[i];
      if (!front) continue;
      if (i === highlighted) {
        c.strokeStyle = "#ffb239";
        c.lineWidth = 5;
        c.beginPath();
        c.arc(x, y, 14.7, 0, tau);
        c.stroke();
        c.strokeStyle = "#fff5b5";
        c.lineWidth = 2;
        c.stroke();
      }
      c.strokeStyle = "#243e5a";
      c.lineWidth = 2.1;
      c.fillStyle = destinations[i].island >= 0 ? (known ? "#ffb034" : "#fff0b4") : known ? "#71fbe5" : "#fff";
      c.beginPath();
      if (destinations[i].island >= 0) {
        for (let j = 0; j < 10; j++) {
          const a = (j * tau) / 10 - Math.PI / 2;
          const rad = j % 2 ? 4.7 : 9.6;
          c.lineTo(x + rad * Math.cos(a), y + rad * Math.sin(a));
        }
        c.closePath();
      } else c.arc(x, y, 4.8, 0, tau);
      c.fill();
      c.stroke();
      if (complete) {
        c.fillStyle = "#ffce56";
        c.strokeStyle = "#553959";
        c.beginPath();
        c.arc(x, y, 9.5, 0, tau);
        c.fill();
        c.stroke();
        c.lineWidth = 2.8;
        c.beginPath();
        c.moveTo(x - 4.8, y);
        c.lineTo(x - 1.1, y + 3.8);
        c.lineTo(x + 5.1, y - 4);
        c.stroke();
      }
      if (i === highlighted || (highlighted < 0 && destinations[i].island >= 0)) {
        c.textAlign = "center";
        c.font = "bold 14px system-ui";
        c.fillStyle = "#fff5db";
        c.lineWidth = 4;
        const label = destinations[i].name;
        const bx = Math.max(78, Math.min(size - 78, x));
        const by = y < 38 ? y + 33 : y - 22;
        c.strokeText(label, bx, by);
        c.fillText(label, bx, by);
      }
    }
    // Open rifts show through as small violet tears.
    if (progress.data.chapter)
      for (let i = 0; i < sites.length; i++) {
        if (progress.data.rifts & (1 << i)) continue;
        dir.copy(sites[i].pos).normalize().applyQuaternion(axis);
        if (dir.z < 0) continue;
        const x = half + r * dir.x,
          y = half - r * dir.y;
        c.fillStyle = "#b58cff";
        c.strokeStyle = "#2c1d4d";
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(x, y - 9);
        c.lineTo(x + 4.6, y);
        c.lineTo(x, y + 9);
        c.lineTo(x - 4.6, y);
        c.closePath();
        c.fill();
        c.stroke();
      }
    dir.copy(here).normalize().applyQuaternion(axis);
    if (dir.z >= 0) {
      const x = half + r * dir.x,
        y = half - r * dir.y;
      c.fillStyle = "#ff4759";
      c.strokeStyle = "#26375b";
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(x, y, 7.8, 0, tau);
      c.fill();
      c.stroke();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x - 1.8, y - 2.1, 2.4, 0, tau);
      c.fill();
    }
  }
  function rotate(x: number, y: number) {
    yaw = (yaw - x * 0.01 + tau) % tau;
    pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch + y * 0.01));
    draw();
  }
  canvas.onpointerdown = (e) => {
    if (pointer !== -1 || e.button !== 0) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    dragged = false;
    sx = px = e.clientX;
    sy = py = e.clientY;
  };
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) return;
    if (!dragged && Math.hypot(e.clientX - sx, e.clientY - sy) < 5) return;
    dragged = true;
    rotate(e.clientX - px, e.clientY - py);
    px = e.clientX;
    py = e.clientY;
  };
  canvas.onpointerup = (e) => {
    if (pointer !== e.pointerId || dragged) return;
    const rect = canvas.getBoundingClientRect(),
      scale = rect.width / size;
    let best = 15,
      hit = "";
    for (const pin of pins) {
      if (!pin.front) continue;
      const d = Math.hypot(pin.x * scale + rect.x - e.clientX, pin.y * scale + rect.y - e.clientY);
      if (d < best) {
        best = d;
        hit = pin.id;
      }
    }
    if (hit) pick(hit);
  };
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) pointer = -1;
  };
  return {
    show(up: T.Vector3) {
      for (let i = 0; i < pins.length; i++) pins[i].complete = tally(progress, destinations[i]).complete;
      here.copy(up);
      focus(up);
    },
    focus,
    rotate,
  };
}

// Soft surface ambience. Render these original sounds into mono loops a
// section at a time. Quieter than a pickup, with space between the phrases.
import type { Climate } from "./climate";

export const landscapeRate = 16000;
const sr = landscapeRate;
const tau = 2 * Math.PI;
const wave = Math.sin;
type Voice = Climate | "dusk";

// Different lengths keep the nocturnal sounds from always answering the
// same bird. No external samples or media elements are needed.
const lengths: Record<Voice, number> = {
  meadow: 19,
  sea: 17,
  highlands: 18,
  copper: 16,
  forest: 19,
  fire: 15,
  ice: 21,
  star: 23,
  picnic: 17,
  bells: 18,
  whistle: 16,
  morning: 20,
  dusk: 13,
};
export const voices = Object.keys(lengths) as Voice[];

// Short, overlapping envelopes follow a rising call, a falling whistle,
// a resonant bowl or a filtered gust. All voices share the same D major key.
export function* compose(id: Voice, out: Float32Array) {
  const length = lengths[id];
  const n = sr * length;
  if (n !== out.length) throw Error("Unexpected landscape buffer length");
  let seed = 2549 + 193 * voices.indexOf(id);
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const amount = id === "fire" ? 0.244 : id === "sea" ? 0.207 : id === "star" || id === "dusk" ? 0.036 : 0.155;
  const band = id === "fire" ? 0.028 : id === "sea" ? 0.21 : id === "forest" ? 0.136 : 0.084;
  let low = 0,
    mid = 0;
  for (let i = 0; i < n; i++) {
    const x = 2 * rand() - 1;
    low += 0.017 * (x - low);
    mid += band * (x - mid);
    const p = (tau * i) / n;
    const swell = 0.734 + 0.28 * wave((id === "sea" ? 4 : 2) * p) + 0.114 * wave(9 * p + 0.76);
    const fade = Math.min(1, i / 960, (n - i - 1) / 960);
    out[i] = amount * (0.737 * mid + (id === "fire" ? 1.12 : -0.32) * low) * swell * fade;
    if ((i & 8191) === 8191) yield;
  }
  function* call(
    start: number,
    dur: number,
    hz: number,
    end: number,
    gain: number,
    attack = 0.068,
    tremolo = 0,
    texture = 0,
    ringing = 0,
  ) {
    const k = Math.floor(start * sr),
      count = Math.floor(dur * sr);
    let phase = 0,
      wind = 0;
    const step = tau / sr;
    for (let j = 0; j < count; j++) {
      const t = j / sr,
        u = j / (count - 1);
      const bend = hz + (end - hz) * u * (2 - u);
      phase += step * bend * (1 + tremolo * 0.019 * wave(tau * t * 5.19));
      const onset = Math.min(1, t / attack);
      const fade = Math.min(1, (1 - u) * 12);
      const env = ringing ? onset * Math.exp(-u * 4.61) * fade : onset * wave(Math.PI * u) ** 0.82;
      wind += (rand() - 0.5 - wind) * 0.41;
      const body = wave(phase) + ringing * (0.41 * wave(phase * 2.013) + 0.25 * wave(phase * 3.086));
      const tone = body * (1 - texture) + wind * texture * 2.51;
      out[(k + j) % n] += gain * env * tone * (1 - tremolo * 0.34 * (1 - wave(t * tau * 6.77)));
      if ((j & 8191) === 8191) yield;
    }
  }
  function* glass(t: number, note: number, strength: number) {
    yield* call(t, 2.76, note, note * 0.999, strength, 0.012, 0, 0, 0.69);
    yield* call(t + 0.184, 2.05, note * 1.002, note, strength * 0.24, 0.18, 0, 0.07, 0.34);
  }
  function* bird(t: number, f: number) {
    yield* call(t, 0.215, f * 0.72, f, 0.043, 0.009, 0.466);
    yield* call(t + 0.274, 0.177, f, f * 0.65, 0.051, 0.05, 0.145);
    yield* call(t + 0.438, 0.29, f * 0.764, f * 1.12, 0.031, 0.037, 0.67);
  }
  function* pipes(t: number, f: number, level: number) {
    yield* call(t, 2.924, f * 0.975, f, level, 0.91, 0.588, 0.072);
    yield* call(t + 0.32, 2.075, f * 2.006, f * 2, level * 0.44, 0.84, 0.32, 0.085);
  }
  switch (id) {
    case "meadow":
      yield* bird(1.45, 1698);
      yield* bird(2.63, 1327);
      yield* bird(10.322, 1893);
      yield* pipes(6.42, 293.66, 0.023);
      yield* call(14.31, 3.36, 220, 216, 0.03, 0.42, 0.62, 0.37);
      break;
    case "sea":
      for (const t of [1.14, 1.92, 10.1]) {
        yield* call(t, 0.673, 807, 577, 0.047, 0.129, 0.316, 0.066);
        yield* call(t + 0.022, 0.569, 1617, 1146, 0.013, 0.181, 0.197);
      }
      break;
    case "highlands":
      for (const t of [0, 4.42, 10.3, 14.6]) {
        yield* pipes(t, t > 6 ? 369.99 : 440, 0.04);
        for (let k = 0; k < 5; k++) yield* call(t + k * 0.69, 0.577, 183, 99, 0.068, 0.076, 0.113, 0.81);
      }
      break;
    case "copper":
      // Air escapes the piston just before its paired wooden clacks.
      for (let i = 0; i < 6; i++) {
        const t = i * 2.52;
        yield* call(t + 0.54, 0.734, 336, 176, 0.084, 0.043, 0, 0.871);
        yield* call(t + 1.412, 0.26, 186, 133, 0.085, 0.007, 0, 0.385, 1);
        yield* call(t + 1.64, 0.326, 120, 94, 0.088, 0.008, 0.047, 0.281, 1);
      }
      yield* glass(7.54, 293.66, 0.047);
      break;
    case "forest":
      yield* bird(0.745, 1214);
      yield* bird(9.5, 1798);
      yield* bird(11.4, 1433);
      for (const t of [3.29, 3.74, 15.3, 15.67]) {
        yield* call(t, 0.44, 405, 305, 0.051, 0.07, 0.495);
        yield* call(t + 0.039, 0.416, 805, 609, 0.015, 0.092, 0.468);
      }
      for (let j = 0; j < 27; j++) {
        const t = rand() * length;
        yield* call(t, 0.11 + rand() * 0.093, 413 + 122 * rand(), 697 + 106 * rand(), 0.043, 0.007, 0.05, 0, 0.95);
      }
      break;
    case "fire":
      for (let j = 0; j < 135; j++) {
        const t = rand() * length;
        yield* call(
          t,
          0.026 + rand() * 0.096,
          145 + 614 * rand(),
          68,
          0.052 + rand() * 0.086,
          0.002,
          0,
          0.72,
          0.14,
        );
      }
      for (const t of [2.68, 9.53]) yield* call(t, 2.44, 129, 78, 0.06, 0.23, 0.36, 0.338);
      break;
    case "ice":
      for (const t of [1.24, 9.87, 15.71]) {
        yield* pipes(t, 220, 0.04);
        yield* call(t + 0.286, 4.14, 176, 250, 0.044, 1.1, 0.076);
        yield* glass(t + 2.36, 1174.66, 0.035);
        yield* glass(t + 2.937, 880, 0.018);
      }
      break;
    case "star":
      for (const [t, f] of [
        [0.04, 146.83],
        [3.84, 220],
        [7.26, 184.997],
        [12.38, 246.94],
        [16.742, 110],
        [20.7, 164.814],
      ]) {
        yield* call(t, 6.66, f, f, 0.03, 0.49, 0.27);
        yield* call(t + 0.767, 4.87, f * 1.5, f * 1.496, 0.019, 0.96, 0.13);
        yield* glass(t + 1.166, 4 * f, 0.049);
      }
      break;
    case "picnic":
      yield* bird(4.549, 1588);
      yield* bird(13.18, 1832);
      for (const t of [1.36, 8.24, 15.088]) {
        yield* call(t, 2.87, 208, 224, 0.029, 0.425, 0.97, 0.161);
        yield* call(t, 2.542, 416, 448, 0.016, 0.45, 0.901);
        yield* glass(t + 0.934, 739.98, 0.031);
        yield* glass(t + 1.173, 587.33, 0.034);
      }
      break;
    case "bells":
      // The same low, high, middle, low phrase as the gold pedals.
      for (const [i, f] of [293.66, 440, 369.99, 293.66].entries()) {
        yield* glass(1.247 + i * 0.964, f, 0.078);
        yield* glass(11.85 + i * 0.829, f * 0.5, 0.054);
      }
      break;
    case "whistle":
      yield* pipes(0.592, 587.33, 0.047);
      yield* pipes(1.724, 440, 0.042);
      yield* pipes(5.839, 220, 0.037);
      yield* pipes(8.08, 369.99, 0.037);
      yield* pipes(10.82, 293.66, 0.042);
      yield* pipes(11.66, 440, 0.032);
      break;
    case "morning":
      for (const [t, f] of [
        [0.47, 1307],
        [1.63, 1752],
        [5.847, 2142],
        [8.266, 1870],
        [16.25, 1284],
        [17.05, 1098],
      ])
        yield* bird(t, f);
      yield* call(2.534, 6.3, 219, 220, 0.023, 0.7, 0.09);
      yield* call(11.6, 6.3, 293.66, 293.8, 0.02, 0.72, 0.13);
      break;
    case "dusk":
      for (const time of [0.464, 1.62, 3.77, 7.02, 7.56, 9.61, 11.55]) {
        const f = 2381 + rand() * 310;
        for (let i = 0; i < 6; i++) yield* call(time + 0.075 * i, 0.059, f, f * 0.978, 0.021, 0.005, 0.17, 0.049);
      }
      for (const t of [2.437, 4.02, 10.318]) {
        yield* call(t, 0.25, 282, 190, 0.056, 0.024, 0.42, 0.12);
        yield* call(t + 0.275, 0.324, 176, 147, 0.048, 0.013, 0.46, 0.12);
      }
      break;
  }
  // The flute and chime beds have more sustained energy than the calls.
  // Balance the quieter ones here so the crossfade never needs a boost.
  const balance =
    id === "dusk" || id === "meadow"
      ? 1.52
      : id === "forest" || id === "picnic" || id === "morning" || id === "copper"
        ? 1.24
        : 1;
  if (balance !== 1)
    for (let i = 0; i < n; i++) {
      out[i] *= balance;
      if ((i & 32767) === 32767) yield;
    }
}
export const sampleCount = (id: Voice) => lengths[id] * sr;

// Crossfade at boundaries, and make room for the underwater and village
// mixes. Clock and menu transitions don't restart a chorus mid-phrase.
export function fieldSound(ctx: AudioContext, master: GainNode) {
  const gains = new Map<Voice, GainNode>();
  let region: Climate | null = null,
    strength = -1,
    darkness = -1;
  const turn = (key: Voice, level: number, fade: number) =>
    gains.get(key)?.gain.setTargetAtTime(level, ctx.currentTime, fade);
  function update(place: Climate | null, light = 1, depth = 0) {
    const active = place && depth < 1.6 ? place : null;
    const level = active ? Math.round(20 * Math.min(1, 1 - depth / 1.6)) / 20 : 0;
    const bugs = active === "meadow" || active === "forest" || active === "morning" || active === "picnic";
    const dusk = bugs ? Math.round(level * 10 * Math.min(1, Math.max(0, 1 - light * 2.4))) / 10 : 0;
    const loud = level - 0.74 * dusk;
    if (active === region && loud === strength && darkness === dusk) return;
    if (region && region !== active) turn(region, 0, active ? 0.72 : 0.12);
    region = active;
    strength = loud;
    darkness = dusk;
    if (active) turn(active, strength, depth > 0 ? 0.203 : 0.72);
    turn("dusk", dusk, active ? 0.61 : 0.139);
  }
  // Work in bounded slices after the initial gesture so the first lesson
  // and the controls remain responsive on a phone.
  let current = 0;
  let bake: Generator<void> | null = null;
  let sample: AudioBuffer;
  function fill() {
    if (ctx.state === "closed") return;
    const key = voices[current];
    if (!bake) {
      sample = ctx.createBuffer(1, sampleCount(key), sr);
      bake = compose(key, sample.getChannelData(0));
    }
    const until = performance.now() + 3;
    for (let i = 0; i < 8; i++) {
      if (bake.next().done) {
        const gain = ctx.createGain(),
          src = ctx.createBufferSource();
        gain.gain.value = 0;
        gains.set(key, gain);
        src.buffer = sample;
        src.loop = true;
        src.connect(gain).connect(master);
        src.start();
        if (key === region) turn(key, strength, 0.54);
        if (key === "dusk" && darkness > 0) turn(key, darkness, 0.54);
        current++;
        bake = null;
        break;
      }
      if (performance.now() > until) break;
    }
    if (current < voices.length) window.setTimeout(fill, 10);
  }
  window.setTimeout(fill, 1);
  return {
    update,
    state: () => ({ place: region, count: gains.size, strength, darkness }),
  };
}

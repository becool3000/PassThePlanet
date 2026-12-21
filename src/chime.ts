// One small glass strike shared by the family, with a different set of
// resonances for each cut. Render before the first input, never on pickup.
// Delays are in seconds and used by the pickup sparkles as well.
export const shimmerDelay = [0.032, 0.054, 0.062, 0.049, 0.072, 0.043];
// [start, pitch in Hz, amplitude, decay time, initial pitch bend, beating]
type Voice = [number, number, number, number, number?, number?];
const tones: Voice[][] = [
  // Ruby: the brightest, quickest flick of glass.
  [
    [0, 1318.51, 0.185, 0.044, 0.014],
    [0.002, 3262, 0.084, 0.015],
    [0.032, 1975.53, 0.15, 0.039, -0.04, 7],
  ],
  // Emerald: a second, smaller strike a fifth above the first.
  [
    [0, 1046.5, 0.185, 0.061, -0.023],
    [0.004, 2609, 0.072, 0.026],
    [0.054, 1567.98, 0.17, 0.054, 0.016, 5],
    [0.059, 3153, 0.045, 0.037],
  ],
  // Sapphire: a drop falling into a high, watery pair of ringing tones.
  [
    [0, 880, 0.205, 0.08, -0.18],
    [0.008, 1767, 0.065, 0.048, -0.14],
    [0.062, 1318.51, 0.127, 0.083, -0.055, 8],
    [0.099, 2637, 0.048, 0.037],
  ],
  // Amethyst: a soft trill, with a faint detuned companion.
  [
    [0, 987.77, 0.179, 0.078, -0.026],
    [0.049, 1479.98, 0.12, 0.051, 0.011, 11],
    [0.102, 1318.51, 0.093, 0.052],
    [0.154, 1975.53, 0.1, 0.063, -0.022, 10],
  ],
  // Sunstone: a warmer, bell-like body with light high partials.
  [
    [0, 659.26, 0.2, 0.116, 0.02, 3.8],
    [0.002, 1325, 0.098, 0.09],
    [0.008, 2771, 0.059, 0.037],
    [0.072, 987.77, 0.133, 0.106, 0.018, 4.5],
    [0.112, 1975.53, 0.074, 0.078],
  ],
  // Prism: four glints fan out after the strike.
  [
    [0, 783.99, 0.174, 0.104, 0.02],
    [0.043, 1046.5, 0.136, 0.096, -0.01, 4],
    [0.093, 1318.51, 0.123, 0.087, 0.01, 6],
    [0.148, 1567.98, 0.122, 0.091, -0.025, 6],
    [0.215, 2093, 0.102, 0.11, -0.032, 8],
    [0.275, 3135.96, 0.046, 0.066],
  ],
];
const tau = Math.PI * 2;
function voice(
  out: Float32Array,
  rate: number,
  start: number,
  hz: number,
  gain: number,
  decay: number,
  bend = 0,
  beat = 0,
) {
  const offset = Math.round(start * rate);
  const n = Math.min(out.length - offset, Math.ceil(rate * decay * 6));
  // Integrate a quick pitch sweep. The paired oscillator slowly drifts in
  // and out of phase while the high partial rings away.
  const step = (tau * hz) / rate,
    slide = Math.exp(-1 / (rate * 0.013)),
    damp = Math.exp(-1 / (rate * decay));
  const drift = (tau * beat) / rate;
  let phase = 0,
    energy = gain;
  for (let i = 0; i < n; i++) {
    phase += step * (1 + bend);
    const ramp = Math.min(1, i / (rate * 0.00135), (n - i - 1) / (rate * 0.011));
    const wave = beat ? 0.66 * Math.sin(phase) + 0.34 * Math.sin(phase + i * drift) : Math.sin(phase);
    out[offset + i] += ramp * energy * wave;
    energy *= damp;
    bend *= slide;
  }
}

export function gemTone(rate: number, layer: "strike" | "cut", index: number) {
  if (layer === "strike") {
    // Only the short attack steps up during a run. The ear can still
    // recognise each gem and the eighth in a row stays gentle.
    const scale = 2 ** (index / 30);
    const d = new Float32Array(Math.ceil(0.24 * rate));
    voice(d, rate, 0, 1202 * scale, 0.078, 0.022, -0.11);
    voice(d, rate, 0, 2756 * scale, 0.105, 0.019, 0.079);
    voice(d, rate, 0.002, 4292 * scale, 0.075, 0.018, -0.034);
    voice(d, rate, 0.017, 1835 * scale, 0.07, 0.034, -0.06);
    voice(d, rate, 0.004, 3651 * scale, 0.067, 0.034, 0.019, 19);
    voice(d, rate, 0.008, 5243 * scale, 0.038, 0.02, 0.032);
    voice(d, rate, 0.021, 3096 * scale, 0.07, 0.046, -0.023, 13);
    let seed = 14857 + index;
    let last = 0;
    for (let i = 0; i < 0.029 * rate; i++) {
      seed = (seed * 16807) % 2147483647;
      const noise = seed / 1073741824 - 1;
      d[i] += 0.077 * (noise - last) * Math.exp(-i / (rate * 0.0053));
      last = noise;
    }
    return d;
  }
  const group = tones[index];
  const duration = Math.max(...group.map((v) => v[0] + 5.8 * v[3]));
  const d = new Float32Array(Math.ceil(duration * rate));
  for (const row of group) voice(d, rate, ...row);
  // A small cluster of high, slightly inharmonic modes belongs to each
  // crystal. The offsets scatter the specular hits around the second strike.
  const [, key] = group[0],
    spark = shimmerDelay[index];
  const overtone = key < 920 ? key * 4 : key * 2.51;
  voice(d, rate, 0.001, overtone, 0.079, 0.041, 0.006, 13);
  voice(d, rate, spark, overtone * 1.213, 0.08, 0.058, -0.008, 12);
  voice(d, rate, spark + 0.035, overtone * 1.513, 0.044, 0.041, 0.011, 8);
  voice(d, rate, spark + 0.071, overtone * 0.814, 0.056, 0.065, 0.004, 17);
  // Paths through neighbouring facets separate into a short, airy scatter.
  const rays = [1.169, 0.803, 1.097, 0.729, 1.316, 0.933, 1.473];
  for (let n = 0; n < rays.length; n++) {
    const onset = 0.009 + n * 0.013 + (n % 3) * 0.007;
    voice(d, rate, onset, overtone * rays[n], 0.066 - n * 0.004, 0.044 + n * 0.004, 0.004, 6 + n * 2);
  }
  for (let i = 0; i < d.length; i++) d[i] *= 0.8;
  // Two tiny reflections give the shimmer space without an effects bus.
  const near = Math.round(0.024 * rate),
    far = Math.round(0.057 * rate);
  for (let i = d.length - 1; i >= near; i--) d[i] += 0.115 * d[i - near] + (i >= far ? 0.059 * d[i - far] : 0);
  return d;
}

// A quiet swell recorded directly to a looping buffer. There are no
// live oscillators, no media fetch and no changes to the race's music bus.
export function undertow(ctx: AudioContext, destination: GainNode) {
  const seconds = 12,
    sr = 22050;
  const clip = ctx.createBuffer(1, seconds * sr, sr);
  const out = clip.getChannelData(0);
  let seed = 5351,
    low = 0,
    high = 0;
  const tau = Math.PI * 2;
  for (let i = 0; i < out.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = seed / 2147483648 - 1;
    low += 0.023 * (x - low);
    high += 0.091 * (x - high);
    const t = i / sr,
      p = (tau * t) / seconds;
    // All partials end on complete cycles. Fade only the noise at the seam.
    const roll = 0.68 + 0.21 * Math.sin(2 * p) + 0.1 * Math.sin(5 * p);
    const amp = Math.min(1, t * 20, (seconds - t) * 20);
    const chord =
      0.065 * Math.sin(660 * p) +
      0.046 * Math.sin(990 * p + 0.31 * Math.sin(4 * p)) +
      0.034 * Math.sin(1320 * p + 0.55 * Math.sin(3 * p)) +
      0.026 * Math.sin(1978 * p);
    out[i] = roll * (chord + (0.84 * low + 0.13 * high) * amp);
  }
  // Scattered pairs of soft bubble pops.
  for (const t0 of [0.41, 0.58, 2.25, 3.47, 3.58, 3.7, 6.1, 7.72, 7.97, 10.76, 10.87]) {
    const f = 238 + 168 * Math.sin(t0 * 8.12) ** 2;
    for (let i = 0; i < sr * 0.23; i++) {
      const t = i / sr;
      out[Math.floor(t0 * sr) + i] +=
        0.057 * Math.sin(t * tau * f * (1 + t * 3)) * Math.min(1, t * 166) * Math.exp(-t * 31);
    }
  }
  const source = ctx.createBufferSource(),
    gain = ctx.createGain();
  source.buffer = clip;
  source.loop = true;
  gain.gain.value = 0;
  source.connect(gain).connect(destination);
  source.start();
  return gain;
}

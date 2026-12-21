// Lamp Square's house band. A replacement beat if the recording cannot
// be decoded. The chart, practice timing and judgement windows never move.
// Sample the instruments once, then stamp them onto the chart's clock.
type Clock = { firstBeat: number; bpm: number; length: number };
const rate = 24000;
const tau = Math.PI * 2;
const roots = [38, 38, 43, 43, 36, 41, 43, 45]; // Dm, G, C, F, G, A
const tune = [
  [62, 0, 65, 69, 0, 67, 65, 0],
  [0, 0, 62, 0, 0, 57, 60, 0],
  [59, 0, 62, 67, 0, 64, 62, 0],
  [0, 0, 0, 0, 0, 62, 64, 67],
  [60, 0, 64, 67, 0, 64, 62, 0],
  [65, 0, 0, 0, 0, 60, 57, 0],
  [59, 0, 62, 0, 67, 0, 69, 0],
  [64, 0, 61, 0, 0, 57, 0, 61],
];

export function digBeat(ctx: AudioContext, song: Clock) {
  const clip = ctx.createBuffer(1, Math.round(song.length * rate), rate);
  const out = clip.getChannelData(0),
    step = 60 / song.bpm;
  let seed = 31;
  const noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 2147483648 - 1;
  function sample(len: number, f: (t: number) => number) {
    const s = new Float32Array(Math.ceil(len * rate));
    for (let i = 0; i < s.length; i++) s[i] = f(i / rate) * Math.min(1, i / 32, (s.length - i - 1) / 240);
    return s;
  }
  const drum = sample(0.24, (t) => Math.sin(tau * (62 * t + 1.35 * (1 - Math.exp(-55 * t)))) * Math.exp(-19 * t));
  const sand = sample(0.12, (t) => noise() * Math.exp(-40 * t));
  const stick = sample(
    0.105,
    (t) => (Math.sin(tau * 795 * t) + 0.42 * Math.sin(tau * 1810 * t) + 0.6 * noise()) * Math.exp(-47 * t),
  );
  const notes = new Map<number, Float32Array>();
  function note(midi: number) {
    let sound = notes.get(midi);
    if (!sound) {
      const hz = 440 * 2 ** ((midi - 69) / 12);
      const low = midi < 56;
      sound = sample(0.72, (t) => {
        const phase = tau * hz * t;
        const body = (Math.sin(phase) + 0.38 * Math.sin(2 * phase)) * Math.exp(-(low ? 7 : 11) * t);
        return body + 0.33 * Math.sin(phase * (low ? 3 : 4.08)) * Math.exp(-33 * t);
      });
      notes.set(midi, sound);
    }
    return sound;
  }
  function play(beat: number, sound: Float32Array, gain: number) {
    const j = Math.round((song.firstBeat + beat * step) * rate);
    for (let i = 0; i < sound.length && j + i < out.length; i++) out[j + i] += gain * sound[i];
  }
  for (let b = 0; song.firstBeat + b * step < song.length; b++) {
    const bar = Math.floor(b / 4) % 8,
      k = b % 4,
      root = roots[bar];
    // A click on every whole beat, with a heavier downbeat.
    play(b, stick, k === 0 ? 0.155 : 0.108);
    if (k % 2 === 0) play(b, drum, 0.204);
    else play(b, sand, 0.089);
    play(b + 0.5, sand, k === 3 ? 0.072 : 0.047);
    if (k !== 1)
      play(b + (k === 3 ? 0.5 : 0), note(root + (k === 2 ? 7 : k === 3 ? 12 : 0)), k === 0 ? 0.197 : 0.143);
    const row = tune[bar];
    for (let i = 0; i < 2; i++) {
      const pitch = row[2 * k + i];
      if (!pitch || (b % 64 < 8 && b >= 64)) continue;
      play(b + i * 0.5, note(pitch), 0.122);
      play(b + i * 0.5 + 0.75, note(pitch), 0.023);
    }
  }
  const fade = Math.min(rate, out.length);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return clip;
}

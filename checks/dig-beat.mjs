// The alternate rhythm track must line up with the same chart, including the first beat.
import { strict as assert } from "node:assert";
import { digBeat } from "../src/digBeat.ts";
import { MOLE } from "../src/moleconfig.ts";
const context = {
  createBuffer(channels, n, sampleRate) {
    assert.equal(channels, 1);
    const data = new Float32Array(n);
    return { sampleRate, getChannelData: () => data };
  },
};
const { song } = MOLE;
const clip = digBeat(context, song);
const samples = clip.getChannelData(0),
  rate = clip.sampleRate;
assert.equal(samples.length, Math.round(rate * song.length));
let peak = 0;
for (const value of samples) peak = Math.max(peak, Math.abs(value));
assert.ok(peak > 0.3 && peak < 0.9, "the band leaves headroom for a hit sound");
assert.equal(Math.abs(samples.at(-1)), 0);
assert.ok(samples.subarray(0, Math.round(rate * song.firstBeat)).every((x) => x === 0));
let count = 0;
for (let t = song.firstBeat; t < song.length - 1; t = song.firstBeat + (++count * 60) / song.bpm) {
  const i = Math.round(t * rate),
    n = Math.round(0.03 * rate);
  let before = 0,
    after = 0;
  for (let j = 0; j < n; j++) {
    before += samples[i - n + j] ** 2;
    after += samples[i + j] ** 2;
  }
  assert.ok(after > before * 2 && after > 1, "missing attack at beat " + count);
}
console.log(
  "PASS · dig fallback on the " +
    song.bpm +
    " BPM chart · " +
    count +
    " beats before fade-out · peak " +
    peak.toFixed(3),
);

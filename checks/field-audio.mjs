// Probe the actual floats and transitions. No speaker or audio hardware required.
import { strict as assert } from "node:assert";
import { createServer } from "vite";
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const { compose, voices, sampleCount, fieldSound, landscapeRate } = await vite.ssrLoadModule("/src/soundscape.ts");
const { titlesByClimate } = await vite.ssrLoadModule("/src/climate.ts");
await vite.close();
assert.deepEqual(voices, [...Object.keys(titlesByClimate), "dusk"]);
const values = [],
  queue = [],
  samples = [];
global.window = {
  setTimeout(fn) {
    queue.push(fn);
  },
};
let started = 0;
const ctx = {
  currentTime: 0,
  createGain() {
    const gain = {
      value: 0,
      setTargetAtTime(x) {
        this.value = x;
      },
    };
    values.push(gain);
    return { gain, connect() {} };
  },
  createBufferSource() {
    return {
      connect(dest) {
        return dest;
      },
      start() {
        started++;
        assert.ok(this.loop);
      },
    };
  },
  createBuffer(channels, count, sr) {
    assert.equal(channels, 1);
    assert.equal(sr, landscapeRate);
    const out = new Float32Array(count);
    samples.push(out);
    return { getChannelData: () => out };
  },
};
const ambience = fieldSound(ctx, {});
ambience.update("meadow");
while (queue.length) queue.shift()();
assert.equal(started, voices.length);
assert.equal(samples.length, voices.length);
let peak = 0,
  seam = 0,
  bytes = 0;
const energies = new Set();
for (const [i, clip] of samples.entries()) {
  let sum = 0,
    bias = 0;
  const id = voices[i];
  assert.equal(clip.length, sampleCount(id));
  for (const s of clip) {
    sum += s * s;
    bias += s;
    peak = Math.max(peak, Math.abs(s));
  }
  const rms = Math.sqrt(sum / clip.length);
  assert.ok(rms >= 0.012 && rms < 0.026, id + " has a quiet, audible bed");
  assert.ok(Math.abs(bias / clip.length) < 0.001, id + " has no DC offset");
  energies.add(rms.toFixed(6));
  seam = Math.max(seam, Math.abs(clip[0] - clip.at(-1)));
  bytes += clip.byteLength;
  if (id !== "dusk") {
    ambience.update(id);
    for (const [j, v] of values.entries()) assert.equal(v.value, Number(i === j));
  }
}
assert.equal(energies.size, voices.length);
assert.ok(bytes < 16 * 1024 * 1024);
assert.ok(peak < 0.2 && seam < 0.003);
ambience.update("forest", 0);
assert.equal(ambience.state().darkness, 1);
assert.equal(values.at(-1).value, 1);
ambience.update("sea", 1, 5);
assert.ok(values.every((g) => g.value === 0));
ambience.update("morning", 0);
ambience.update(null);
assert.ok(values.every((g) => g.value === 0));
assert.equal(started, voices.length);
console.log("PASS · All 12 climates, dusk, diving, menu silence and source reuse", { bytes, peak, seam });

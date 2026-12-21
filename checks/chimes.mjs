// A pickup is one combo-dependent strike and one permanent cut voice.
// Test the actual raw samples and the flash schedule without a sound device.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { gemTone, shimmerDelay } = await vite.ssrLoadModule("/src/chime.ts");
const { gemShimmer } = await vite.ssrLoadModule("/src/shimmer.ts");
const { gems } = await vite.ssrLoadModule("/src/atlas.ts");
const { jewel } = await vite.ssrLoadModule("/src/gems.ts");
await vite.close();
assert.equal(shimmerDelay.length, gems.length);
assert.equal(new Set(gems.map((g) => g.color)).size, gems.length);
assert.equal(new Set(gems.map((_, i) => JSON.stringify(jewel(i).attributes.position.array))).size, gems.length);
for (const rate of [44100, 48000]) {
  const strikes = Array.from({ length: 8 }, (_, i) => gemTone(rate, "strike", i));
  const cuts = gems.map((_, i) => gemTone(rate, "cut", i));
  let peak = 0,
    maxCorrelation = 0;
  for (const [i, cut] of cuts.entries()) {
    const flash = Math.floor(shimmerDelay[i] * rate);
    let attack = 0,
      second = 0,
      tail = 0;
    for (let j = 0; j < cut.length; j++) {
      if (j < rate * 0.03) attack += cut[j] ** 2;
      if (j >= flash && j < flash + 0.03 * rate) second += cut[j] ** 2;
      if (j > cut.length - rate * 0.005) tail += cut[j] ** 2;
      for (const strike of strikes) peak = Math.max(peak, Math.abs(cut[j] + (strike[j] ?? 0)));
    }
    assert.ok(
      attack > 1 && second > 1 && tail < 0.001 && cut.length < rate,
      "onset, shimmer and decay for " + gems[i].name,
    );
    for (let j = 0; j < i; j++) {
      let cc = 0,
        aa = 0,
        bb = 0;
      for (let n = 0; n < 0.22 * rate; n++) {
        const a = cut[n] + strikes[0][n],
          b = cuts[j][n] + strikes[0][n];
        cc += a * b;
        aa += a * a;
        bb += b * b;
      }
      maxCorrelation = Math.max(maxCorrelation, Math.abs(cc / Math.sqrt(aa * bb)));
    }
  }
  // Loop every type faster than a sprint can pick them up. Include
  // the actual overlapping tails as well as the individual one-shots.
  const sprint = new Float32Array(60 * rate);
  for (let n = 0; n < 900; n++) {
    const strike = strikes[n % 8],
      cut = cuts[(n + Math.floor(n / 8)) % cuts.length];
    const at = Math.round(n * 0.065 * rate);
    for (let j = 0; j < Math.max(cut.length, strike.length); j++)
      sprint[at + j] += (strike[j] ?? 0) + (cut[j] ?? 0);
  }
  const runPeak = sprint.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  assert.ok(runPeak > 0.2 && runPeak < 0.94);
  console.log("PASS · 60 seconds, 900 pickups with overlapping tails · peak", runPeak.toFixed(3));
  assert.ok(peak > 0.2 && peak < 0.92 && maxCorrelation < 0.84);
  console.log(
    "PASS ·",
    rate,
    "Hz ·",
    cuts.length,
    "cuts ×",
    strikes.length,
    "chain steps · peak",
    peak.toFixed(3),
    "· max correlation",
    maxCorrelation.toFixed(3),
  );
}

const eye = new T.Vector3(0, 100, 4),
  pos = new T.Vector3(0, 100, 0),
  scene = new T.Scene();
const fx = gemShimmer(scene);
const draw = scene.children[0];
let shapes = new Set();
for (let i = 0; i < gems.length; i++) {
  fx.pickup(i, pos, i);
  fx.frame(i + shimmerDelay[i], eye, true);
  assert.ok(
    draw.count > 1 && Math.abs(draw.instanceMatrix.array[10] - 1) < 1e-4,
    "first star peaks at the second strike",
  );
  fx.frame(i + 0.129, eye, true);
  shapes.add(Array.from(draw.instanceMatrix.array.slice(0, draw.count * 16)).join(","));
}
assert.equal(shapes.size, gems.length);
for (let i = 0; i < 16; i++) fx.pickup(4, pos, 9);
fx.frame(9.15, eye, true);
assert.ok(draw.count === 88 && draw.instanceMatrix.array.every(Number.isFinite));
fx.frame(9.2, eye, false);
assert.equal(draw.count, 0);
fx.frame(9.2, new T.Vector3(), true);
assert.equal(draw.count, 0);
fx.frame(10, eye, true);
assert.equal(draw.count, 0);
console.log(
  "PASS · Six different silhouettes, colours and bursts. Eight overlapping pickups bounded in one draw.",
);

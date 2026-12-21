// Run with node checks/sea-life.mjs. Sample the surfaces and animated
// instance buffers, including the far pole and both detail settings.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const v = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const mod = (id) => v.ssrLoadModule("/src/" + id + ".ts");
const { climateAt, height, R } = await mod("world"),
  { schools, shoals } = await mod("shoals"),
  { wildSpots } = await mod("habitats"),
  { skylight } = await mod("skylight");
await v.close();
const map = wildSpots();
const spots = schools(map);
const pillars = map.get("stack");
for (const stem of pillars) {
  const wall = stem.position.length() - R;
  assert.ok(wall < height(stem.position.clone().normalize()) - 1);
  assert.ok(wall + stem.scale < 0 && wall + stem.scale > -1);
}
const scene = new T.Scene(),
  run = shoals(scene, map),
  area = new Map(),
  samples = new Set();
const p = new T.Vector3(),
  v3 = new T.Vector3(),
  mat = new T.Matrix4();
const frame = (site, full = true, t = 0) => {
  run(1 / 60, t, site.origin, site.axis, site.origin, true, full, false);
  let n = 0,
    faces = 0;
  for (const batch of scene.children) {
    if (!batch.visible) continue;
    assert.ok(batch.count > 0 && batch.count <= batch.instanceMatrix.count);
    faces += (batch.count * batch.geometry.index.count) / 3;
    for (let j = 0; j < batch.count; j++) {
      batch.getMatrixAt(j, mat);
      p.setFromMatrixPosition(mat);
      assert.ok(mat.elements.every(Number.isFinite));
      assert.ok(mat.determinant() >= -1e-11);
      const y = p.length() - R;
      assert.ok(y < -0.45, "Fish below the surface");
      assert.ok(height(p.normalize()) < y - 0.33, "Fish above the bed");
      n++;
    }
  }
  return [n, faces];
};
let max = 0,
  triangles = 0,
  clearance = Infinity;
for (const site of spots) {
  assert.equal(site.area, climateAt(site.axis));
  area.set(site.area, (area.get(site.area) || 0) + 1);
  for (const q of pillars) {
    const delta = R * site.axis.distanceTo(v3.copy(q.position).normalize());
    if (delta < 22) clearance = Math.min(clearance, Math.abs(delta - site.reach) - q.size);
  }
  const [n, f] = frame(site, true, site.a);
  max = Math.max(max, n);
  triangles = Math.max(triangles, f);
  assert.ok(n >= 5);
  assert.ok(frame(site, false, 3.9 + site.a)[0] < n);
  if (samples.has(site.area)) continue;
  samples.add(site.area);
  // Simulate a swimmer cutting through the school for one short loop.
  for (let j = 0; j < 524; j++) {
    const t = j / 60;
    const foot = v3.copy(site.origin).addScaledVector(site.x, site.reach);
    run(1 / 60, t, foot, site.axis, site.origin, true, true, false);
    if (!(j % 6)) frame(site, true, t);
  }
}
assert.ok(clearance > 2, "Room for each group to turn around its reef");
assert.equal(area.size, 12);
assert.equal(scene.children.length, 4);
assert.ok(triangles < 47000, "Bound the extra draw work on a dive");
const a = spots[0];
run(1 / 60, 0, a.origin, a.axis, a.origin, false, true, false);
assert.ok(scene.children.every((mesh) => !mesh.visible));
const climates = [...area.keys()].map((key) => ({ key, dir: spots.find((q) => q.area === key).axis }));
const air = skylight(climates),
  sky = new T.Color(),
  horizon = new T.Color(),
  tint = new Set();
for (const { dir } of climates) {
  air.colour(dir, 0.85, sky, horizon);
  tint.add(air.reef.getHex());
}
assert.equal(tint.size, 12, "Distinct underwater palettes");
console.log(
  "PASS ·",
  pillars.length,
  "sea stacks ·",
  spots.length,
  "shoals in",
  area.size,
  "climates ·",
  clearance.toFixed(2),
  "m clearance",
);
console.log("Maximum in view", max, "fish", triangles, "triangles");
console.log(Object.fromEntries(area));

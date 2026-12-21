// Repeatable travel over both poles. Measure what would be submitted, and
// check the actual offsets of all instanced scenery against the collection.
import { strict as assert } from "node:assert";
import * as T from "three";
import { createServer } from "vite";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { buildDistrict } = await vite.ssrLoadModule("/src/fieldArt.ts");
const { at } = await vite.ssrLoadModule("/src/excursions.ts");
const { habitats } = await vite.ssrLoadModule("/src/habitats.ts");
const { height, R, fields, siteFrame, arcPoint, chartDirection, climateAt } =
  await vite.ssrLoadModule("/src/world.ts");
const { titlesByClimate } = await vite.ssrLoadModule("/src/climate.ts");
const { pickups, secrets, areaOf } = await vite.ssrLoadModule("/src/atlas.ts");
const { roadEnds, connections } = await vite.ssrLoadModule("/src/roads.ts");
await vite.close();
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(62, 16 / 9, 0.05, 650),
  frame = habitats(scene);
const meshes = scene.children[0].children;
const total = meshes.reduce((n, o) => n + o.count, 0);
const resources = [...pickups, ...secrets].filter((o) => areaOf(o.region) === "meadow");
const point = new T.Vector3(),
  mat = new T.Matrix4(),
  box = new T.Box3(),
  local = new T.Vector3();
for (const id of Object.keys(titlesByClimate))
  assert.ok(
    meshes.some((m) => m.name === id + " landmarks" && m.count > 0),
    id + " has a land or ocean silhouette",
  );
for (const m of meshes) {
  const pos = m.geometry.attributes.position;
  m.geometry.computeBoundingBox();
  for (let j = 0; j < m.count; j++) {
    m.getMatrixAt(j, mat);
    point.setFromMatrixPosition(mat);
    box.copy(m.geometry.boundingBox).applyMatrix4(mat).expandByScalar(0.9);
    const near = resources.filter((g) => box.containsPoint(g.pos));
    if (!near.length) continue;
    for (let k = 0; k < pos.count; k++) {
      local.fromBufferAttribute(pos, k).applyMatrix4(mat);
      for (const g of near) assert.ok(local.distanceToSquared(g.pos) > 0.81, m.name + " clips " + g.id);
    }
  }
}
let worst = 0,
  views = 0,
  layers = 0,
  faces = 0;
const climates = new Map();
function sample(p, detail = true, deep = false) {
  const f = siteFrame(p);
  camera.position.copy(p).multiplyScalar(R + (deep ? height(p) + 1.91 : Math.max(0, height(p)) + 4.49));
  camera.up.copy(p);
  camera.lookAt(camera.position.clone().addScaledVector(f.back, 8).addScaledVector(p, -1.416));
  camera.updateMatrixWorld();
  frame(camera, true, deep, detail);
  const shown = meshes.filter((m) => m.visible);
  const count = shown.reduce((n, m) => n + m.count, 0);
  if (!detail) assert.ok(!shown.some((m) => m.name === "grass landmarks" || m.name === "flowers landmarks"));
  faces = Math.max(
    faces,
    shown.reduce((n, m) => n + (m.count * m.geometry.index.count) / 3, 0),
  );
  worst = Math.max(worst, count);
  layers = Math.max(layers, shown.length);
  views++;
  const region = climateAt(p);
  climates.set(region, Math.max(climates.get(region) ?? 0, count));
  return meshes.map((m) => Array.from(m.instanceMatrix.array.slice(0, 16 * m.count)));
}
const origin = sample(roadEnds.meadow);
for (const [from, to] of connections) {
  for (let j = 0; j <= 24; j++) {
    const p = arcPoint(roadEnds[from], roadEnds[to], j / 24);
    sample(p);
    if (j % 6 === 0) sample(p, false);
    if (height(p) < -5) sample(p, true, true);
  }
}
for (const [id, site] of Object.entries(fields)) {
  assert.equal(climateAt(site.dir), id);
  for (let j = 0; j < 8; j++) sample(chartDirection(site, Math.sin(j * 0.7854) * 62, Math.cos(j * 0.7854) * 62));
}
assert.deepEqual(sample(roadEnds.meadow), origin);
assert.ok(worst < total / 8);
assert.equal(climates.size, Object.keys(titlesByClimate).length);
frame(camera, false, false, true);
assert.equal(scene.children[0].visible, false);
console.log("PASS ·", total, "clusters in", climates.size, "regions ·", views, "camera samples");
console.log("Maximum in view", worst, "clusters ·", faces, "triangles ·", layers, "batches");
console.log("Maximum per region", Object.fromEntries(climates));

// The woods rise more than 40 metres. Recheck the view from the roots,
// the cottages and the heights if more branches are added.
function woodlandViews() {
  const { near } = buildDistrict("forest");
  const site = fields.forest;
  const cam = new T.PerspectiveCamera(57, 16 / 9, 0.05, 650);
  const cone = new T.Frustum(),
    transform = new T.Matrix4();
  near.updateMatrixWorld(true);
  let submitted = 0,
    calls = 0,
    samples = 0,
    full = 0;
  const triangles = (o) => {
    const g = o.geometry;
    return ((g.index?.count ?? g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
  };
  near.traverseVisible((o) => {
    if (o.isMesh) full += triangles(o);
  });
  for (const [x, z, y] of [
    [0, 13, 0],
    [0, 32, 0],
    [-12, -12, 19],
    [3, -6, 39],
    [-40, 0, 14],
    [0, 80, 7],
  ]) {
    const target = at("forest", x, z, y + 1.1);
    cam.up.copy(target).normalize();
    for (let i = 0; i < 8; i++) {
      const f = site.right.clone().applyAxisAngle(site.dir, (i * Math.PI) / 4);
      cam.position.copy(target).addScaledVector(f, -7.5).addScaledVector(cam.up, 2);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      cone.setFromProjectionMatrix(transform.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      near.traverseVisible((o) => {
        if (!o.isMesh || (o.frustumCulled && !cone.intersectsObject(o))) return;
        submitted += triangles(o);
        calls++;
      });
      samples++;
    }
  }
  assert.ok(full > 0 && submitted / samples < full * 0.65, "Skip offscreen woodland");
  assert.ok(calls / samples < 30, "Keep branches batched");
  console.log(
    "PASS · Woodland across",
    samples,
    "views · mean triangles",
    Math.round(submitted / samples),
    "· draws",
    Math.round(calls / samples),
  );
}
woodlandViews();

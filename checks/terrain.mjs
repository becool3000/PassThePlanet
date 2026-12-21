// Check the actual indexed buffers and the landing height above each one.
import { strict as assert } from "node:assert";
import { createServer } from "vite";
import * as T from "three";
const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { R, height, islandSites, terrainSites, landscape } = await vite.ssrLoadModule("/src/world.ts");
const { buildShell } = await vite.ssrLoadModule("/src/terrain.ts");
const { pickups, secrets, mentors, beacons, gems, stars, gates, toeChest } =
  await vite.ssrLoadModule("/src/atlas.ts");
const { jewel, gemBob, gemScale } = await vite.ssrLoadModule("/src/gems.ts");
const { Progress } = await vite.ssrLoadModule("/src/progress.ts");
const scenery = [];
for (const name of ["coast", "aletia", "reef", "villages", "shores", "steps", "routes", "trialModels"]) {
  const source = await vite.ssrLoadModule("/src/" + name + ".ts");
  scenery.push([name, source[name]]);
}
for (const [file, name] of [
  ["constellation", "starCharts"],
  ["blowhole", "createBlowhole"],
]) {
  const source = await vite.ssrLoadModule("/src/" + file + ".ts");
  scenery.push([file, source[name]]);
}
const { buildDistrict } = await vite.ssrLoadModule("/src/fieldArt.ts");
const { sites: zones } = await vite.ssrLoadModule("/src/excursions.ts");
for (const site of ["meadow", ...zones]) {
  scenery.push([site + " district", (s) => s.add(buildDistrict(site).group)]);
}
await vite.close();

function topology(tiles) {
  const ids = new Map(),
    edges = new Map();
  const p = new T.Vector3(),
    q = new T.Vector3(),
    r = new T.Vector3(),
    normal = new T.Vector3();
  function id(v) {
    const key = [v.x, v.y, v.z].join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key);
  }
  function edge(a, b) {
    assert.notEqual(a, b);
    const key = Math.min(a, b) * 1e6 + Math.max(a, b);
    const sign = a < b ? 1 : -1;
    if (edges.has(key)) {
      assert.equal(edges.get(key), -sign, "edge must be shared by oppositely wound neighbours");
      edges.set(key, 0);
    } else edges.set(key, sign);
  }
  let faces = 0,
    bytes = 0;
  for (const tile of tiles) {
    const vertices = tile.getAttribute("position"),
      index = tile.index.array;
    bytes += index.byteLength;
    for (const attr of Object.values(tile.attributes)) bytes += attr.array.byteLength;
    const lookup = Array.from({ length: vertices.count }, (_, i) => id(p.fromBufferAttribute(vertices, i)));
    for (let j = 0; j < index.length; j += 3) {
      p.fromBufferAttribute(vertices, index[j]);
      q.fromBufferAttribute(vertices, index[j + 1]);
      r.fromBufferAttribute(vertices, index[j + 2]);
      normal.crossVectors(q.sub(p), r.sub(p));
      assert.ok(p.dot(normal) > 0, "outward facing triangle");
      const i0 = lookup[index[j]],
        i1 = lookup[index[j + 1]],
        i2 = lookup[index[j + 2]];
      edge(i0, i1);
      edge(i1, i2);
      edge(i2, i0);
      faces++;
    }
  }
  const open = [...edges.values()].filter((x) => x !== 0).length;
  assert.equal(open, 0, "no open edges where patches or detail levels meet");
  assert.equal(ids.size - edges.size + faces, 2, "one closed sphere");
  return { faces, vertices: ids.size, bytes, open };
}
const ground = buildShell(R, height, false, terrainSites),
  sea = buildShell(R, height, true, terrainSites);
console.log("land", topology(ground), "sea", topology(sea));
const meshes = ground.map((geo) => new T.Mesh(geo));
const ray = new T.Raycaster(),
  samples = [];
const sites = [
  ...pickups,
  ...secrets,
  { id: "Queen", pos: mentors.water },
  { id: "foot carving", pos: toeChest },
  ...beacons.map((pos, i) => ({ pos, id: "site" + i })),
];
for (const site of sites) {
  if (site.region === "sky" || site.region === "cave") continue;
  const up = site.pos.clone().normalize();
  ray.set(up.clone().multiplyScalar(R + 90), up.clone().negate());
  const hit = ray.intersectObjects(meshes, false)[0];
  assert.ok(hit, "ground below " + site.id);
  const floor = hit.point.length(),
    diff = floor - R - height(up);
  samples.push({ id: site.id, diff: Math.abs(diff), clearance: site.pos.length() - floor });
}
const worst = samples.sort((a, b) => b.diff - a.diff).slice(0, 4);
console.log("Largest surface errors", worst);
assert.ok(worst[0].diff < 0.09, "keep rendered and simulated ground within 9 cm at landmarks");
for (const sample of samples) assert.ok(sample.clearance > -0.18, sample.id + " is buried");
for (const site of pickups) {
  const sample = samples.find((s) => s.id === site.id);
  if (sample) assert.ok(sample.clearance > 0.57, site.id + " needs room to bob above the ground");
}
console.log("PASS · watertight surfaces and clearances at", samples.length, "sites");

// Check the space swept by a turning, bobbing gem, including its thickest ink
// outline. The terrain test alone misses a pickup embedded in a cabin or kelp.
const vertex = new T.Vector3(),
  nearest = new T.Vector3(),
  triangle = new T.Triangle();
const sizes = gems.map((_, i) => {
  const pos = jewel(i).getAttribute("position");
  let radius = 0;
  for (let j = 0; j < pos.count; j++) radius = Math.max(radius, vertex.fromBufferAttribute(pos, j).length());
  return radius * gemScale(i) * 1.1 + gemBob;
});
const sweep = Math.max(...sizes);
const obstacles = [
  ...secrets,
  ...gates,
  ...stars.map((pos, i) => ({ id: "star" + i, pos })),
  ...Object.entries(mentors).map(([id, pos]) => ({ id, pos })),
];
for (const gem of pickups)
  for (const near of obstacles) assert.ok(gem.pos.distanceTo(near.pos) > 1.5, gem.id + " obscured by " + near.id);
const scene = new T.Scene(),
  progress = new Progress();
const hits = new Set();
for (const [name, add] of scenery) {
  scene.clear();
  add(scene, progress);
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    // Exclude swimming fish, particles and transparent lighting effects.
    if (!o.isMesh || o.isInstancedMesh || o.material.transparent) return;
    const attr = o.geometry.getAttribute("position");
    const verts = Array.from({ length: attr.count }, (_, i) =>
      new T.Vector3().fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld),
    );
    const box = new T.Box3().setFromPoints(verts).expandByScalar(sweep);
    const candidates = pickups.filter((gem) => box.containsPoint(gem.pos));
    if (!candidates.length) return;
    const indices = o.geometry.index?.array ?? Array.from({ length: verts.length }, (_, i) => i);
    for (let i = 0; i < indices.length; i += 3) {
      const a = verts[indices[i]],
        b = verts[indices[i + 1]],
        c = verts[indices[i + 2]];
      const bound = Math.max(a.distanceTo(b), a.distanceTo(c)) + sweep;
      for (const gem of candidates) {
        if (a.distanceToSquared(gem.pos) > bound * bound) continue;
        triangle.set(a, b, c).closestPointToPoint(gem.pos, nearest);
        if (gem.pos.distanceTo(nearest) < sizes[gem.tier]) hits.add(gem.id + " in " + name);
      }
    }
  });
}
assert.deepEqual([...hits], []);
console.log("PASS · room to spin beside geometry and landmarks for", pickups.length, "gems");

// Moving to a new hemisphere must never overwrite the originals. The three
// layers of a tree share an index even when the visible subset changes.
scene.clear();
const planet = landscape(scene),
  camera = new T.PerspectiveCamera(),
  fog = new T.FogExp2(1);
const batches = [];
scene.traverse((o) => {
  if (o.isInstancedMesh) batches.push(o);
});
const treeLayers = batches.filter((mesh) => mesh.castShadow);
const original = treeLayers[0].count;
const up = new T.Vector3(0, 1, 0),
  light = new T.Vector3(0, R + 74, 20);
function view(pos) {
  camera.position.copy(pos);
  planet.update(0, 1, camera, up, light, Math.max(0, R - pos.length()), false, fog);
  for (const layer of treeLayers) assert.equal(layer.count, treeLayers[0].count);
  const roots = treeLayers[0];
  assert.ok(roots.count > 0 && roots.count < original * 0.55);
  for (let i = 0; i < roots.count; i++) {
    const idx = 16 * i + 12;
    const v = new T.Vector3().fromArray(roots.instanceMatrix.array, idx);
    for (const m of treeLayers) {
      const tip = vertex.fromArray(m.instanceMatrix.array, idx);
      assert.ok(tip.distanceTo(v) < 9 && v.angleTo(tip) < 1e-5, "tree layers stay aligned");
    }
  }
  return batches.map((o) => [
    o.count,
    o.instanceMatrix.array.slice(0, 16 * o.count),
    o.instanceColor?.array.slice(0, 3 * o.count),
  ]);
}
const home = up.clone().multiplyScalar(R + 7.1),
  first = view(home);
for (const { dir } of islandSites) view(dir.clone().multiplyScalar(R + 12));
assert.deepEqual(view(home), first);
console.log("PASS · Cross the globe and restore", first[0][0], "local trees out of", original);

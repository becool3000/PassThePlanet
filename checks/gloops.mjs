// Contact, recovery and attack tests on a live enemy with the original world.
import assert from "node:assert/strict";
import * as T from "three";
import { createServer } from "vite";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const { Progress } = await server.ssrLoadModule("/src/progress.ts");
const { createGloops } = await server.ssrLoadModule("/src/gloops.ts");
const { Motion } = await server.ssrLoadModule("/src/motion.ts");
const { point } = await server.ssrLoadModule("/src/atlas.ts");
const { R } = await server.ssrLoadModule("/src/world.ts");
await server.close();

function setup() {
  const scene = new T.Scene(),
    record = new Progress(),
    m = new Motion();
  const foes = createGloops(scene, record, () => {});
  const host = point("meadow", 7, -5);
  const p = {
    up: host.clone().normalize(),
    forward: new T.Vector3(0, 0, -1),
    velocity: 0,
    altitude: host.length() - R,
  };
  m.reset(p, "meadow");
  // A gloop only exists once a rift has called it, and takes a moment to rise.
  foes.summon(host, 1, 1);
  const away = point("meadow", 27, -5);
  for (let i = 0; i < 50; i++) foes.step(1 / 60, "meadow", away, p, m);
  function contact(x = 7, z = -5, y = 0.83) {
    const pos = point("meadow", x, z, y);
    p.up.copy(pos).normalize();
    return foes.step(1 / 60, "meadow", pos, p, m);
  }
  return { scene, contact, record, m, foes, p, host };
}
{
  const { contact, record, foes, p, m } = setup();
  assert.equal(record.hearts, 3);
  assert.ok(contact(7.2, -5));
  assert.equal(record.hearts, 2);
  assert.ok(p.velocity > 0 && m.horizontal.length() > 7 && m.sting > 0);
  for (let i = 0; i < 65; i++) assert.equal(contact(7.2, -5), false);
  assert.equal(record.hearts, 2, "a pileup cannot spend two hearts in a second");
  contact(5, 4);
  assert.equal(record.hearts, 3, "floating heart heals");
  record.hearts = 2;
  contact(5, 4);
  assert.equal(record.hearts, 2, "heart recharges");
  foes.protect();
  for (let i = 0; i < 120; i++) assert.equal(contact(), false);
  assert.equal(record.hearts, 2, "a new arrival has time to move");
}
for (const attack of ["roll", "burrow", "boost", "dive", "struck", "stomp"]) {
  const { contact, record, m, p, foes } = setup();
  if (attack === "stomp") p.velocity = -4;
  else if (attack === "struck") m.struck = true;
  else m[attack] = 0.1;
  assert.ok(!contact(attack === "struck" ? 8.5 : 7, -5, attack === "stomp" ? 1.33 : 0.83));
  assert.equal(foes.defeated, 1, attack);
  assert.equal(record.hearts, 3);
  if (attack === "stomp") assert.ok(p.velocity > 7 && !m.grounded, "a stomp bounces");
  assert.ok(!contact());
  assert.equal(foes.defeated, 1, "one reward per splat");
}
{
  const { contact, scene, foes, host } = setup();
  const disc = scene.children.find((o) => o.isInstancedMesh);
  const color = new T.Color();
  for (let i = 0; i < 32; i++) contact(10, -5);
  foes.frame(1.45, "meadow", host);
  disc.getColorAt(0, color);
  assert.ok(color.r > 0.18, "the hop is signalled before takeoff");
  for (let i = 0; i < 35; i++) contact(10, -5);
  foes.frame(2.03, "meadow", host);
  disc.getColorAt(0, color);
  assert.equal(color.r, 0);
  foes.frame(2.03, "hidden", host);
  assert.equal(disc.count, 0);
}
console.log(
  "PASS · Gloop telegraph, heart pickup, immunity, protected arrival, roll, burrow, dash, dive, slam and stomp",
);
{
  const { contact, m, foes, record } = setup();
  m.pulseKind = "ice";
  m.pulse = 1.45;
  for (let i = 0; i < 170; i++) assert.equal(contact(7, -5), false);
  assert.equal(record.hearts, 3);
  m.skating = true;
  assert.equal(contact(7, -5), false);
  assert.equal(foes.defeated, 1);
  console.log("PASS · Cold Snap buys time beside a gloop and skating shatters the ice");
}

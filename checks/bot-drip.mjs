// Browser integration checks using the game's real stick, D-pad, button,
// movement, area transfer, journal and save paths. Run with an external
// Playwright installation, as for the other browser checks in this project.
import { createRequire } from "node:module";
import { strict as assert } from "node:assert";
import { createServer } from "vite";
import { expedition } from "./expedition.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({
  cacheDir: "node_modules/.vite-journey",
  server: { host: "127.0.0.1", port: 4196, watch: null, hmr: false },
  plugins: [
    {
      name: "fixed-clock-journey",
      enforce: "pre",
      // A test-only clock for stepping through long trips without waiting for
      // software rendering. No extra globals or shortcuts in the published game.
      transform(source, id) {
        if (!id.endsWith("/src/main.ts")) return;
        return (
          source +
          `
        import * as atlas from "./atlas";
        import * as E from "./excursions";
        import * as world from "./world";
        import { connections } from "./roads";
        import { tour } from "/checks/tour.mjs";
        window.testTrip = { P, R, atlas, controls, context, region, step, frame, scene,
          E, world, tour, connections, field:adventure.field.state, motion,
          choosing:()=>adventure.wheel.active,
          right: new T.Vector3(), delta: new T.Vector3() };`
        );
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const errors = [];
const start = server.resolvedUrls.local[0]+"?play";
const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (ev) => {
  if (ev.type() === "error") errors.push(ev.text());
  else if (ev.type() === "log") console.log(ev.text());
});
await page.addInitScript(() => {
  // The long trips cross every border, so begin with the planet already mended.
  // The road from land to land is walked by the story.
  const key = "planet.drip.v1";
  if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ chapter: 3, rifts: 255, gifts: 255 }));
  // Deliver browser-standard pad snapshots, including simultaneous presses.
  const gamepad = {
    connected: true,
    mapping: "standard",
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  };
  navigator.getGamepads = () => (gamepad.connected ? [gamepad] : [null]);
  window.pad = gamepad;
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
});
async function launch() {
  // Cold shader compilation on software WebGL can outlast the navigation default.
  await page.goto(start, { waitUntil: "domcontentloaded", timeout: 150000 });
  await page.waitForFunction(() => !!window.testTrip, null, { polling: 100, timeout: 150000 });
}
function journey(order) {
  const { P, atlas, controls, context, region, step, frame, right, delta } = testTrip;
  function check(ok, key) {
    if (!ok)
      throw Error(
        order.join(" → ") +
          " · " +
          key +
          " · " +
          JSON.stringify([context(), __game.drip(), __game.player(), __game.adventure()]),
      );
  }
  const press = (buttons = [], n = 1, x = 0, y = 0) => {
    pad.axes[0] = x;
    pad.axes[1] = y;
    for (let i = 0; i < pad.buttons.length; i++) {
      pad.buttons[i].pressed = buttons.includes(i);
      pad.buttons[i].value = +pad.buttons[i].pressed;
    }
    controls.poll(context());
    for (let i = 0; i < n && context() !== "menu"; i++) step(1 / 60);
  };
  const tap = (i) => {
    press([i]);
    press();
  };
  const tick = (n) => press([], n);
  function walkTo(pos, swim = false) {
    const start = context();
    const crossing = region() === "meadow" && !swim;
    for (let i = 0; i < (crossing ? 3600 : 450) && start === context(); i++) {
      const tangent = delta.copy(pos).normalize().projectOnPlane(P.up);
      const distance = tangent.length() * (282 + P.altitude);
      const diff = pos.length() - 282 - P.altitude;
      if (distance < 0.36 && (!swim || Math.abs(diff) < 0.53)) break;
      const force = distance < 0.36 ? 0 : Math.min(1, 0.26 + distance * 0.65);
      tangent.normalize();
      right.crossVectors(P.forward, P.up);
      const buttons = swim && Math.abs(diff) > 0.35 ? [diff > 0 ? 0 : 1] : crossing && distance > 4 ? [7] : [];
      press(buttons, 1, force * tangent.dot(right), -force * tangent.dot(P.forward));
    }
    tick(10);
  }
  function open() {
    tap(3);
    check(context() === "menu", "Y opens a mentor");
  }
  const stats = __game.adventure,
    drip = __game.drip;
  const distances = [];
  tick(4);
  check(!stats().learned.length, "fresh save");
  press([], 4, 0.1, 0.06);
  check(drip().speed === 0, "dead zone");
  tap(12);
  check(drip().form === "base", "cannot equip a locked form");
  const head = atlas.point("meadow", 0, 0);
  for (const f of order) {
    if (f !== "water") {
      walkTo(atlas.arrivals[f]);
      tick(f === "air" ? 335 : 280);
      check(region() === (f === "air" ? "sky" : "cave"), "arrive in " + f);
    }
    walkTo(atlas.mentors[f]);
    distances.push(stats().label);
    open();
    tap(0);
    check(drip().selected === f, "free lesson " + f);
    tap(1);
    check(context() !== "menu", "B closes a menu");
    if (f === "water") {
      const before = stats();
      check(before.wallet >= 12, "enough free gems for first paid power");
      open();
      tap(13);
      tap(0);
      tap(0);
      tap(1);
      check(stats().learned.includes("jet") && stats().wallet === before.wallet - 12, "buy once");
      for (let i = 0; i < atlas.currents.length; i++) {
        walkTo(atlas.currents[i], true);
        check(stats().rings === i + 1, "hoop " + (i + 1));
      }
      walkTo(atlas.mentors.water, true);
      check(!drip().swimming, "leave water");
    } else {
      walkTo(atlas.exits[region()]);
      tick(340);
      check(region() === "meadow" && context() === "explore", "ride home");
    }
    walkTo(head);
    check(P.up.distanceTo(head.clone().normalize()) * 282 < 1, "back at headland");
  }
  const forms = ["air", "rock", "water", "base"];
  for (let i = 0; i < 4; i++) {
    tap(12 + i);
    check(drip().selected === forms[i], "D-pad direction " + i);
  }
  press([7], 24, 1, 0);
  check(drip().speed > 10, "trigger to sprint");
  press([7, 0], 7, 1, 0);
  const speed = drip().speed;
  check(drip().vy > 5, "A jumps");
  press([7, 0, 12], 1, 1, 0);
  check(drip().form === "air" && drip().speed >= speed - 0.3, "change in midair");
  press([0], 40);
  check(drip().vy >= -1.71, "hold A to glide");
  press([13]);
  press([1]);
  check(drip().vy < -12 || drip().grounded, "rock drop");
  tick(36);
  press([14]);
  press([2]);
  check(drip().speed > 18, "water dash");
  tick(60);
  tap(15);
  press([2]);
  check(drip().roll > 0, "X rolls");
  press([0]);
  check(!drip().grounded && drip().roll === 0, "cancel roll into jump");
  tick(80);
  tap(9);
  check(stats().journal, "Start opens Journal");
  tap(5);
  check(document.querySelector("#journal .current").textContent.includes("Treasure"), "RB turns page");
  const reading = document.querySelector("#journal .reading");
  pad.axes[3] = 1;
  for (let i = 0; i < 15; i++) controls.poll(context());
  check(reading.scrollTop > 0, "Right stick scrolls the page");
  pad.axes[3] = 0;
  tap(1);
  check(!stats().journal && drip().grounded, "B closes without an extra drop");
  press([5], 15, 0, -1);
  pad.connected = false;
  tick(35);
  check(drip().speed < 0.1 && drip().device === "keys", "disconnect releases the stick and trigger");
  frame(1 / 60);
  return { names: distances, save: stats() };
}

try {
  const keys = process.argv.includes("--expedition") ? [] : ["water", "rock", "air"];
  for (const a of keys)
    for (const b of keys) {
      if (a === b) continue;
      const order = [a, b, keys.find((k) => k !== a && k !== b)];
      await launch();
      const { names, save } = await page.evaluate(journey, order);
      assert.ok(save.saved);
      assert.ok(save.learned.includes("dive") && save.learned.includes("glide") && save.learned.includes("pound"));
      assert.equal(new Set(save.collected).size, save.collected.length);
      assert.equal(save.found - save.wallet, 12);
      await launch();
      const restored = await page.evaluate(() => __game.adventure());
      for (const k of ["learned", "collected", "found", "wallet"]) assert.deepEqual(restored[k], save[k]);
      console.log("PASS", names.join(" → "), "·", save.found, "found ·", save.wallet, "unspent");
      await page.evaluate(() => localStorage.clear());
    }
  if (keys.length)
    console.log("PASS · Six journeys, simulated controller, dive course, purchases, reload, disconnect");
  await launch();
  // On a cold start all 8 houses, the roof and door rows and the cloud
  // bank must stay in view even when the first instance is off screen.
  const clusters = await page.evaluate(() => {
    const { scene, right } = testTrip;
    const village = scene.getObjectByName("villagers").parent;
    const skyline = scene.getObjectByName("Wingdian skyline");
    testTrip.frame(0);
    if (!skyline.visible || village.visible) throw Error("Distant skyline from the headland");
    if (skyline.geometry.index.count > 12000) throw Error("Too many distant cloud triangles");
    const batches = village.children.filter((o) => o.isInstancedMesh);
    for (const batch of batches) {
      const sphere = batch.boundingSphere;
      // A null bound is safe: Three will calculate it for the full batch.
      if (!sphere || !batch.frustumCulled) continue;
      for (let i = 0; i < batch.count; i++) {
        right.fromArray(batch.instanceMatrix.array, i * 16 + 12);
        if (!sphere.containsPoint(right)) throw Error("Culled house or cloud " + i + " / " + batch.count);
      }
    }
    return batches.length;
  });
  assert.ok(clusters >= 4);
  console.log("PASS · Full bounds for", clusters, "cloud city batches after warm-up");
  const report = await page.evaluate(expedition, process.argv.includes("--trace"));
  const walkers = () => page.evaluate(() => __game.guardians().heads);
  const previous = await walkers();
  assert.ok(previous.some((h) => h.steps > 0));
  await launch();
  const resumed = await walkers();
  for (let i = 0; i < previous.length; i++) {
    for (const k of ["dir", "heading"])
      for (let a = 0; a < 3; a++) {
        assert.ok(Math.abs(previous[i][k][a] - resumed[i][k][a]) < 1e-8, "Guardian pose after reload");
      }
  }
  console.log("PASS · Three moving Guardians resume at the last location");
  const after = await page.evaluate(() => __game.adventure());
  assert.equal(after.collected.length, report.total);
  assert.equal(after.found, report.gems);
  assert.equal(after.wallet, report.unspent);
  assert.equal(after.learned.length, report.learned);
  assert.equal(after.pearls, 5);
  assert.deepEqual(after.met, ["oona", "bram", "iri"]);
  assert.equal(after.trail, 5);
  assert.equal(after.companion, "forest");
  assert.equal(after.crown, true);
  assert.equal(after.starsFound, 7);
  assert.equal(after.seals, 7);
  assert.equal(after.memories, 7);
  assert.equal(after.completed.length, report.regions);
  console.log("PASS · Full fresh-save expedition, all regions, all routes and reload", report);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}

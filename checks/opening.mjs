// Production title, settings and playback. Drive the ordinary frame loop
// with a controlled clock and the browser's standard gamepad interface.
import { strict as assert } from "node:assert";
import { openBuild } from "./preview.mjs";
const { browser, url, close } = await openBuild(4192);
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text().slice(0, 180));
  });
  await page.addInitScript(() => {
    let clock = 0,
      next = 0,
      held = -1;
    const callbacks = new Map();
    performance.now = () => clock;
    window.requestAnimationFrame = (fn) => {
      callbacks.set(++next, fn);
      return next;
    };
    window.cancelAnimationFrame = (id) => callbacks.delete(id);
    navigator.getGamepads = () => [
      {
        mapping: "standard",
        connected: true,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === held })),
        axes: [0, 0, 0, 0],
      },
    ];
    window.tick = (key = -1, ms = 20) => {
      clock += ms;
      held = key;
      const batch = [...callbacks.values()];
      callbacks.clear();
      for (const fn of batch) fn(clock);
    };
    if (!localStorage.getItem("planet.drip.v1"))
      localStorage.setItem("planet.drip.v1", JSON.stringify({ found: ["tide0"], volume: 0.7 }));
  });
  page.setDefaultTimeout(150000);
  await page.goto(url);
  const choice = () => page.locator("#title .chosen").getAttribute("data-do");
  const press = async (key) =>
    page.evaluate((n) => {
      tick(n);
      tick();
    }, key);
  const tap = async (id) => {
    const rect = await page.locator("[data-do=" + id + "]").boundingBox();
    assert.ok(rect);
    await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
  };
  assert.equal(await choice(), "play");
  await press(12);
  assert.equal(await choice(), "options");
  await press(0);
  assert.equal(await choice(), "volume");
  await press(0);
  await press(13);
  await press(0);
  await press(1);
  assert.equal(await choice(), "play");
  assert.equal(await page.evaluate(() => __game.steps()), 0);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [960, 540],
    [1920, 800],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll("#title button")].every((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.height > 22
          );
        }),
      ),
      width + "x" + height,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // The film loads after the choice, so give it real time between ticks.
  const filmStarts = async () => {
    for (let i = 0; i < 400; i++) {
      if (!(await page.locator("#title.waiting").count())) return;
      await page.waitForTimeout(100);
      await page.evaluate(() => tick());
    }
    assert.fail("The opening film never started");
  };
  await tap("story");
  await filmStarts();
  await page.evaluate(() => {
    for (let i = 0; i < 26; i++) tick(-1, 250);
  });
  assert.match(await page.locator("#title p").textContent(), /first morning/);
  await tap("skip");
  await page.evaluate(() => {
    tick();
    tick();
  });
  assert.equal(await page.evaluate(() => __game.adventure().collected.length), 1);
  console.log("PASS Menu layout, controller, touch replay, skip, existing save");
  await page.setViewportSize({ width: 640, height: 360 });
  await page.reload({ timeout: 90_000 });
  assert.equal(await choice(), "play");
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem("planet.drip.v1")));
  assert.equal(data.volume, 0.8);
  assert.equal(data.reduced, true);
  await press(13);
  await press(0);
  await filmStarts();
  for (const words of ["first morning", "breath was ice", "neither one won", "which was which", "Half ember", "opened its eyes"]) {
    const caption = await page.evaluate((text) => {
      for (let i = 0; i < 150; i++) {
        tick(-1, 250);
        if (document.querySelector("#title p")?.textContent.includes(text)) return true;
      }
      return false;
    }, words);
    assert.ok(caption, words);
  }
  await page.evaluate(() => {
    for (let i = 0; i < 80 && document.querySelector("#title"); i++) tick(-1, 250);
    tick();
    tick();
  });
  assert.equal(await page.locator("#title").count(), 0);
  assert.equal(await page.evaluate(() => __game.adventure().collected.length), 1);
  console.log("PASS Shared settings, reduced motion and full handoff");
  await page.reload({ timeout: 90_000 });
  await page.evaluate(() => {
    tick(9);
    tick(9);
    tick(9);
  });
  assert.ok(
    await page.evaluate(() => __game.steps() > 0 && !__game.adventure().journal && __game.drip().grounded),
  );
  assert.deepEqual(problems, []);
  console.log("PASS Held Start continues without opening the Journal");
} finally {
  await close();
}

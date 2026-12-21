// Test the production bundle (run npm run build first). Playwright is an
// external check tool, as in the original bots. This check drives browser input,
// including the real Pointer Lock API, simultaneous touch, and denied capture.
import { readFile } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { openBuild } from "./preview.mjs";
const { browser, url: address, close } = await openBuild(4194);
const errors = [];
async function start(touch = false, blocked = false, veteran = false) {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 900, height: 580 },
    hasTouch: touch,
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.addInitScript((disable) => {
    const queue = new Map();
    let tick = 0,
      next = 0;
    window.requestAnimationFrame = (fn) => {
      queue.set(++next, fn);
      return next;
    };
    window.cancelAnimationFrame = (id) => queue.delete(id);
    window.ticks = (n = 3) => {
      while (n > 0) {
        const q = [...queue.values()];
        queue.clear();
        const step = Math.min(3, n);
        tick += (step * 1000) / 60 + 0.000001;
        for (const fn of q) fn(tick);
        n -= step;
      }
    };
    performance.now = () => tick;
    if (disable) {
      HTMLCanvasElement.prototype.requestPointerLock = () =>
        Promise.reject(new DOMException("Test denied", "SecurityError"));
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("storage disabled");
        },
      });
      navigator.getGamepads = () => {
        throw new DOMException("Test denied", "SecurityError");
      };
    }
  }, blocked);
  if (veteran)
    await page.addInitScript(() => {
      localStorage.setItem("wingdianTracks", JSON.stringify({ open: 2, best: [27.2, 0, 0] }));
      localStorage.setItem("wingdianPlumes", "14");
      localStorage.setItem("wingdianSchool", "1");
      localStorage.setItem("wingdianShop", JSON.stringify({ own: [1, 1, 0, 0], wear: 1 }));
      localStorage.setItem("mole.best.v1", JSON.stringify({ Medium: 13.8 }));
      localStorage.setItem("mole.shop.v1", JSON.stringify({ ore: 47, owned: [] }));
    });
  await page.goto(address+"?play", { timeout: 120000 });
  await page.waitForFunction(() => window.__game, null, { polling: 100, timeout: 60000 });
  await page.evaluate(() => ticks(5));
  return page;
}
const waitForLock = (page, value) =>
  page.waitForFunction(
    (locked) => __game.drip().mouseLocked === locked && document.body.classList.contains("mouse-look") === locked,
    value,
    { polling: 50, timeout: 15000 },
  );
const frame = (page) => page.evaluate(() => ticks());
const pos = (page) => page.evaluate(() => __game.player());
const lock = (page) => page.evaluate(() => __game.drip().mouseLocked);
const box = async (page, selector) => {
  const b = await page.locator(selector).boundingBox();
  assert.ok(b, selector + " is visible");
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
try {
  {
    const page = await start();
    assert.ok(!(await lock(page)));
    await page.evaluate(() => {
      window.addEventListener("contextmenu", (event) => (window.prevented = event.defaultPrevented));
    });
    await page.mouse.click(445, 350, { button: "right" });
    assert.ok(await page.evaluate(() => window.prevented));
    assert.ok(!(await lock(page)));
    await page.mouse.click(445, 350);
    await waitForLock(page, true);
    assert.equal(await page.evaluate(() => getComputedStyle(document.pointerLockElement).cursor), "none");
    const wheelStart = await pos(page);
    await page.keyboard.down("Tab");
    await page.mouse.move(390, 287, { steps: 3 });
    await frame(page);
    assert.ok(await page.evaluate(() => __game.adventure().wheel && __game.drip().mouseLocked));
    assert.deepEqual(await pos(page), wheelStart);
    const choice = await page.locator("#form-wheel [aria-selected=true]").getAttribute("data-form");
    assert.equal(choice, "forest");
    await page.keyboard.up("Tab");
    await frame(page);
    assert.match(await page.locator("#direction").innerText(), /Mossbell/);
    assert.equal(await page.evaluate(() => __game.drip().selected), "base");
    await page.mouse.move(445, 350);
    await frame(page);
    console.log(
      "PASS · Locked mouse can aim at a new form without turning the camera, locked slot guides to mentor",
    );
    const before = await pos(page);
    await page.mouse.move(539, 351, { steps: 4 });
    await frame(page);
    assert.ok(Math.abs(before.forward[0] - (await pos(page)).forward[0]) > 0.15, "mouse moves without drag");
    await page.keyboard.press("m");
    await frame(page);
    await waitForLock(page, false);
    assert.ok(await page.evaluate(() => __game.adventure().journal));
    const button = await box(page, "#journal [data-id=page-5]");
    await page.mouse.click(button.x, button.y);
    const option = await box(page, "#journal [data-id=speed]");
    await page.mouse.click(option.x, option.y);
    assert.match(await page.locator("#journal [data-id=speed]").innerText(), /125%/);
    await page.keyboard.press("Escape");
    await waitForLock(page, true);
    await page.keyboard.press("Escape");
    await waitForLock(page, false);
    const ended = await pos(page);
    await page.mouse.move(410, 225);
    await frame(page);
    assert.ok(Math.abs((await pos(page)).forward[0] - ended.forward[0]) < 1e-6);
    await page.mouse.click(420, 250);
    await waitForLock(page, true);
    await page.evaluate(() => {
      __game.visit(2);
      ticks(7);
    });
    await page.keyboard.press("e");
    await frame(page);
    await frame(page);
    assert.equal(await page.evaluate(() => __game.stats().talking), "w2");
    await waitForLock(page, false);
    const speaker = await pos(page);
    await page.keyboard.down("w");
    await page.keyboard.press("x");
    await frame(page);
    await page.keyboard.up("w");
    await frame(page);
    assert.deepEqual(await pos(page), speaker);
    await page.keyboard.press("Escape");
    await frame(page);
    await frame(page);
    await waitForLock(page, true);
    await page.evaluate(() => {
      __game.visit(9);
      ticks(7);
    });
    await page.keyboard.press("e");
    await frame(page);
    await frame(page);
    await waitForLock(page, false);
    assert.ok(await page.locator("#shop").isVisible());
    const exit = await box(page, "#shop .close");
    await page.mouse.click(exit.x, exit.y);
    await frame(page);
    await frame(page);
    assert.ok(!(await page.locator("#shop").isVisible()));
    await waitForLock(page, true);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await waitForLock(page, false);
    console.log("PASS · Conversation freezes movement, shop click, capture returns, blur releases");
    await page.close();
    console.log("PASS · Context menu, lock, relative look, journal, sensitivity, restore, Escape");
  }
  {
    const page = await start(false, true);
    await page.mouse.move(390, 385);
    await page.mouse.down();
    await page.mouse.move(513, 335, { steps: 4 });
    await page.mouse.up();
    await frame(page);
    assert.ok(!(await lock(page)));
    assert.ok(Math.abs((await pos(page)).forward[0]) > 0.16);
    assert.ok(!(await page.evaluate(() => __game.adventure().saved)));
    assert.ok(await page.locator("#temp").isVisible());
    await page.keyboard.down("d");
    await frame(page);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await frame(page);
    assert.ok((await page.evaluate(() => __game.drip().speed)) < 0.35);
    await page.close();
    console.log("PASS · Denied capture, drag fallback, denied storage, blocked gamepad, focus loss");
  }
  {
    const page = await start(true);
    const cdp = await page.context().newCDPSession(page);
    const pad = await box(page, "#pad"),
      jump = await box(page, "#jump"),
      act = await box(page, ".face-KeyX");
    const first = { x: pad.x, y: pad.y - 34, id: 1 },
      second = { ...jump, id: 2 },
      third = { ...act, id: 3 };
    const touch = async (type, ...touchPoints) => {
      await cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
      await frame(page);
    };
    await touch("touchStart", first);
    await touch("touchStart", first, second);
    let d = await page.evaluate(() => __game.drip());
    assert.ok(d.vy > 0 && !d.grounded && d.speed > 0 && d.device === "touch");
    await touch("touchEnd", first);
    await touch("touchStart", first, third);
    d = await page.evaluate(() => __game.drip());
    assert.ok(d.dive > 0, "simultaneous stick and dive");
    await touch("touchEnd");
    assert.ok(!(await lock(page)));
    const slot = await box(page, ".wheel-key");
    await page.touchscreen.tap(slot.x, slot.y);
    await frame(page);
    assert.ok(await page.evaluate(() => __game.adventure().wheel));
    const explorer = await box(page, "#form-wheel [data-form=ice]");
    await page.touchscreen.tap(explorer.x, explorer.y);
    await frame(page);
    assert.ok(!(await page.evaluate(() => __game.adventure().wheel)));
    assert.match(await page.locator("#direction").innerText(), /Skell/);
    const journal = await box(page, "#adventure .book");
    await page.touchscreen.tap(journal.x, journal.y);
    await frame(page);
    assert.ok(await page.evaluate(() => __game.adventure().journal));
    for (const v of [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 320, height: 568 },
    ]) {
      await page.setViewportSize(v);
      for (let i = 0; i < 6; i++) {
        const button = await box(page, "#journal [data-id=page-" + i + "]");
        await page.touchscreen.tap(button.x, button.y);
        const dimensions = await page
          .locator("#journal .reading")
          .evaluate((el) => [el.clientWidth, el.scrollWidth, el.clientHeight]);
        assert.ok(
          dimensions[2] > 100 && dimensions[0] >= dimensions[1] - 2,
          "Page " + i + " fits " + JSON.stringify([v, dimensions]),
        );
      }
    }
    const close = await box(page, "#journal .exit");
    await page.touchscreen.tap(close.x, close.y);
    await frame(page);
    await page.evaluate(() => {
      __game.visit(2);
      ticks(7);
    });
    const talk = await box(page, "#talk");
    await page.touchscreen.tap(talk.x, talk.y);
    await frame(page);
    assert.equal(await page.evaluate(() => __game.stats().talking), "w2");
    const back = await box(page, "#talk");
    await page.touchscreen.tap(back.x, back.y);
    await frame(page);
    await frame(page);
    assert.equal(await page.evaluate(() => __game.stats().talking), "");
    await page.close();
    console.log("PASS · Touch village conversation and dismiss");
    console.log("PASS · Touch stick, jump, dive, Journal at 390×844, 844×390 and 320×568");
  }
  {
    const page = await start();
    await page.addInitScript(() => {
      localStorage.setItem(
        "planet.drip.v1",
        JSON.stringify({
          purchases: ["dive", "pound", "glide", "vine", "kindle", "skate", "orbit"],
          found: ["nest-star-0", "nest-forest-1", "temple", "canopy", "kiln", "mail", "constellation"],
        }),
      );
      window.testPad = { mapping: "standard", connected: true, buttons: [], axes: [] };
      navigator.getGamepads = () => [testPad];
    });
    await page.reload({ timeout: 120000 });
    await page.waitForFunction(() => !!window.__game, null, { polling: 50, timeout: 120000 });
    const gamepad = (buttons = [], axes = [0, 0, 0, 0]) =>
      page.evaluate(
        ({ buttons, axes }) => {
          testPad.buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i) }));
          testPad.axes = axes;
          ticks();
          return [__game.drip().selected, __game.adventure().wheel, __game.drip().grounded];
        },
        { buttons, axes },
      );
    await gamepad();
    await gamepad([0], [0.7, -0.7, 0, 0]);
    const suspended = await pos(page);
    assert.deepEqual(await gamepad([6], [0.7, -0.7, 0, 0]), ["base", true, false]);
    assert.deepEqual(await gamepad([6], [0.7, -0.7, -0.92, -0.94]), ["base", true, false]);
    assert.deepEqual(await pos(page), suspended);
    assert.deepEqual(await gamepad(), ["forest", false, false]);
    await gamepad([6]);
    assert.ok((await gamepad())[1], "Tap LT leaves wheel open");
    await gamepad([], [-0.8, 0.8, 0, 0]);
    assert.equal((await gamepad([0]))[0], "ice");
    await gamepad();
    await gamepad([6], [0, 0, 0.85, -0.85]);
    assert.equal((await gamepad([1]))[0], "ice", "B cancels");
    await gamepad();
    for (const [i, f] of ["base", "water", "air", "rock", "forest", "fire", "ice", "star"].entries()) {
      await page.keyboard.press(String(i + 1));
      assert.equal((await gamepad())[0], f);
    }
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    assert.equal((await gamepad())[1], false);
    await page.keyboard.press("m");
    await frame(page);
    await page.evaluate(() => {
      document.querySelector('#journal [data-id="page-1"]').click();
      document.querySelector('#journal [data-id="friends"]').click();
      document.querySelector('#journal [data-id="friend-forest"]').click();
    });
    assert.equal(await page.evaluate(() => __game.adventure().companion), "forest");
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1080, 670],
    ]) {
      await page.setViewportSize({ width, height });
      // The game clock is parked. Read layout directly without waiting for
      // an animation frame between a viewport resize and the next tick.
      const legible = await page.evaluate(() => {
        const el = document.querySelector("#journal .friends");
        const portraits = el.querySelectorAll(".animal");
        const labels = el.querySelectorAll("button i");
        const card = document.querySelector("#journal .flight-card");
        return (
          portraits.length === 12 &&
          labels.length === 2 &&
          card &&
          card.clientWidth > 200 &&
          card.scrollWidth <= card.clientWidth + 1 &&
          [...portraits, ...labels].every(
            (node) =>
              node.clientWidth > 40 &&
              node.scrollHeight <= node.clientHeight + 1 &&
              node.scrollWidth <= node.clientWidth + 1,
          )
        );
      });
      assert.ok(legible, "Friend portraits and labels fit at " + width);
    }
    console.log("PASS · Invite a companion, Journal card sizes at four widths");
    const choose = (id) =>
      page.evaluate((id) => document.querySelector('#journal [data-id="' + id + '"]').click(), id);
    const adventure = () => page.evaluate(() => __game.adventure());
    const initial = (await adventure()).wallet;
    await choose("pass-forest");
    await choose("decline-forest");
    assert.equal((await adventure()).wallet, initial);
    await choose("pass-forest");
    await choose("purchase-forest");
    assert.equal((await adventure()).wallet, initial - 250);
    await choose("fly-forest-1");
    await gamepad();
    assert.equal((await adventure()).flight.biome, "forest");
    await gamepad([9]);
    assert.equal(await page.evaluate(() => !document.querySelector("#journal").hidden), true);
    const outbound = await pos(page);
    await gamepad();
    assert.deepEqual(await pos(page), outbound);
    await gamepad([1]); // close with B, don't drop
    await gamepad();
    assert.ok((await adventure()).flight);
    await gamepad([0]); // leap off
    assert.equal((await adventure()).flight, null);
    assert.deepEqual((await adventure()).passes, ["forest"]);
    console.log("PASS · Sky ride, purchase, cancellation, Start, B and leap");
    await page.close();
    console.log("PASS · All eight shortcuts, mid-jump wheel, two sticks, pause, cancel and confirm");
  }
  {
    // Real download / file picker round trip across two independent profiles.
    const button = async (page, id) => {
      const selector = "#journal [data-id=" + id + "]";
      await page.locator(selector).evaluate((b) => b.scrollIntoView({ block: "center" }));
      const { x, y } = await box(page, selector);
      await page.mouse.click(x, y);
    };
    const settings = async (page) => {
      await page.keyboard.press("m");
      await frame(page);
      await button(page, "page-5");
    };
    const read = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("planet.drip.v1")));
    const a = await start();
    await a.keyboard.down("w");
    await a.keyboard.down("a");
    await a.keyboard.down("Shift");
    await a.evaluate(() => ticks(17));
    await a.keyboard.up("a");
    await a.evaluate(() => ticks(14));
    await a.keyboard.up("w");
    await a.keyboard.up("Shift");
    await a.evaluate(() => ticks(10));
    const before = await a.evaluate(() => __game.adventure());
    assert.ok(before.wallet >= 5, "collect a sapphire with keyboard movement");
    await settings(a);
    for (const id of ["volume", "volume", "motion", "invert", "detail", "guide"]) await button(a, id);
    assert.equal(await a.evaluate(() => __game.audio().volume), 0);
    const { volume, detail, reduced, invert, guide } = await read(a);
    assert.deepEqual(
      { volume, detail, reduced, invert, guide },
      { volume: 0, detail: false, reduced: true, invert: true, guide: false },
    );
    const get = a.waitForEvent("download");
    await button(a, "export");
    const download = await get;
    const data = await readFile(await download.path());
    assert.equal(JSON.parse(data).format, "planet.drip.v1");
    assert.deepEqual(JSON.parse(data).found, before.collected);
    assert.ok(!("invert" in JSON.parse(data)));
    await button(a, "home");
    await frame(a);
    assert.equal(await a.evaluate(() => __game.adventure().journal), false);
    assert.deepEqual((await pos(a)).up, [0, 1, 0]);
    await a.reload({ timeout: 90000 });
    await a.waitForFunction(() => window.__game, null, { polling: 100, timeout: 60000 });
    await a.evaluate(() => ticks(5));
    const profile = await a.evaluate(() => __game.drip());
    assert.equal(profile.reduced, true);
    assert.equal(profile.detail, false);
    await a.mouse.click(400, 230);
    await waitForLock(a, true);
    await a.mouse.move(400, 270);
    await frame(a);
    assert.ok(
      (await a.evaluate(() => __game.drip().lookPitch)) < profile.lookPitch,
      "invert Y changes camera motion",
    );
    await a.close();
    console.log("PASS · Keyboard route, volume, reduced motion, graphics, invert, home and settings on reload");
    const b = await start();
    await settings(b);
    const choose = async (buffer, expected) => {
      const chooser = b.waitForEvent("filechooser");
      await button(b, "import");
      const file = await chooser;
      await file.setFiles({ name: "drip.json", mimeType: "application/json", buffer });
      await b.getByText(expected, { exact: false }).first().waitFor({ timeout: 10000 });
    };
    await choose(Buffer.from("{broken"), "doesn’t match");
    await button(b, "cancel");
    await choose(data, "Combine adventures?");
    await button(b, "cancel");
    assert.equal(await b.evaluate(() => __game.adventure().wallet), 0);
    await choose(data, "Combine adventures?");
    await button(b, "confirm");
    assert.deepEqual((await read(b)).found, before.collected);
    assert.equal((await read(b)).invert, false);
    assert.equal(await b.evaluate(() => __game.adventure().wallet), before.wallet);
    await b.close();
    console.log("PASS · Download to a new profile, invalid file, cancel, confirm, local preferences retained");
  }
  {
    // Existing Turn 2 records feed the journal, pins and lantern on first
    // load. Listening to a chime must not spend gems or change any trail.
    const page = await start(false, false, true);
    const saved = () => page.evaluate(() => __game.adventure());
    const button = async (id) => {
      const node = page.locator("#journal [data-id=" + id + "]");
      await node.evaluate((b) => b.scrollIntoView({ block: "center" }));
      const rect = await node.boundingBox();
      assert.ok(rect);
      await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    };
    assert.deepEqual((await saved()).keepsakes, ["wings", "lamp"]);
    assert.equal((await saved()).accessory, "");
    await page.keyboard.press("m");
    await frame(page);
    const text = await page.locator("#journal .reading").innerText();
    for (const value of ["27.2 s", "Sunrise orange", "13.8 m", "14 plumes", "47 ore"])
      assert.ok(text.includes(value), value);
    assert.equal(await page.evaluate(() => __game.stats().gliderColor), 0xff5622);
    assert.equal(await page.evaluate(() => __game.stats().charm), "Ruby");
    assert.ok(text.includes("with Ruby"));
    await button("page-1");
    await page.waitForFunction(() => __game.audio().ready, null, { polling: 50, timeout: 20000 });
    await page.evaluate(() => {
      const start = AudioBufferSourceNode.prototype.start;
      window.heard = [];
      AudioBufferSourceNode.prototype.start = function (...args) {
        // Background voices finish rendering asynchronously. Only the two
        // one-shot layers belong to a tap on a gem.
        if (this.buffer && !this.loop) window.heard.push(this.buffer.duration);
        return start.apply(this, args);
      };
    });
    for (let i = 0; i < 6; i++) await button("listen-" + i);
    const voices = await page.evaluate(() => window.heard);
    assert.equal(voices.length, 12);
    assert.ok(
      voices.every((v, i) => i % 2 || Math.abs(v - 0.24) < 0.0001),
      "One strike for each of six cuts",
    );
    const tails = voices.filter((_, i) => i % 2);
    assert.equal(new Set(tails).size, 6, "A different shimmer for each cut");
    assert.ok(tails[0] < tails[1] && tails[1] < tails[2] && tails[4] < tails[5]);
    assert.equal((await saved()).wallet, 0);
    assert.equal((await saved()).trail, -1);
    await button("wear-wings");
    assert.equal((await saved()).accessory, "wings");
    await button("wear-lamp");
    assert.equal((await saved()).accessory, "lamp");
    await button("page-0");
    const landmarks = [
      "meadow",
      "sea",
      "highlands",
      "copper",
      "forest",
      "fire",
      "ice",
      "star",
      "picnic",
      "bells",
      "whistle",
      "morning",
    ];
    for (const [i, key] of landmarks.entries()) {
      await button(i < 8 ? "loc-" + key : "isle-" + (i - 8));
      const id = "spot-" + key;
      const name = (await page.locator("#journal [data-id=" + id + "]").innerText()).trim();
      assert.ok(name.startsWith("Nearest "));
      await button(id);
      await frame(page);
      const guide = (await page.locator("#direction").innerText()).toLowerCase();
      assert.ok(guide.includes(name.slice("Nearest ".length)), name + " arrow");
      await page.keyboard.press("m");
      await frame(page);
    }
    console.log("PASS · Local movement guides in all twelve field notes");
    await button("outing-0");
    await frame(page);
    assert.match(await page.locator("#direction").innerText(), /Meet the Wingdian/);
    await page.keyboard.press("m");
    await frame(page);
    await button("outing-4");
    await frame(page);
    assert.match(await page.locator("#direction").innerText(), /Cave entrance/);
    assert.equal(await page.evaluate(() => localStorage.getItem("wingdianPlumes")), "14");
    await page.close();
    console.log("PASS · Existing activity records, six audible cuts, outfit changes and directions to both games");
  }
  assert.deepEqual(errors, []);
} finally {
  await close();
}

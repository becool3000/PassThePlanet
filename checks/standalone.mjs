// Serve only the bytes in the export. A single HTTP document request gives
// the offline browser a stable storage origin without depending on file URLs.
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const path = resolve(process.argv[2] || join(process.env.PTP_DIST || "dist", "Play-Drip.html"));
const source = readFileSync(path, "utf8");
const url = "http://127.0.0.1:4195/Play-Drip.html";
assert.ok(source.includes("data:image/svg+xml;base64"));
assert.ok((source.match(/data:image\/webp;base64/g) || []).length >= 2);
assert.ok((source.match(/data:audio\/mpeg;base64/g) || []).length >= 55);
assert.ok(
  source.includes("MIT License") && source.includes("simplex-noise/LICENSE") && source.includes("three/LICENSE"),
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 768, height: 480 }, offline: true });
  page.setDefaultNavigationTimeout(150000);
  page.setDefaultTimeout(60000);
  page.on("pageerror", (err) => errors.push(err.message.slice(0, 240)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 240));
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url()) && r.url() !== url) errors.push(r.url().slice(0, 160));
  });
  await page.route(url, (route) => route.fulfill({ path, contentType: "text/html; charset=utf-8" }));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button",{name:"New game"}).click();
  await page.getByRole("button",{name:"Skip intro"}).click();
  await page.waitForFunction(() => window.__game?.steps() > 2);
  await page.mouse.click(320, 240);
  await page.waitForFunction(() => !!document.pointerLockElement);
  const steps = await page.evaluate(() => __game.steps());
  await page.keyboard.down("w");
  await page.waitForFunction((s) => __game.steps() > s + 14, steps);
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  await page.waitForFunction(() => !__game.drip().grounded);
  await page.keyboard.press("m");
  await page.getByText("Treasure", { exact: true }).click();
  await page.getByText("Sunstone", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  await page.keyboard.press("Escape");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button",{name:"Continue"}).click();
  await page.waitForFunction(() => window.__game?.steps() > 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS · Offline launch, mouse lock, movement, Jump, Treasure and reload with no HTTP subresources or browser errors",
  );
} finally {
  await browser.close();
}

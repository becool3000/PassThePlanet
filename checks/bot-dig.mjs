// Headless bot run of the whole Molepeople journey on the built game (npm run build first).
// Software GPU: correctness and counts only, never fps. Usage: NODE_PATH=$(npm root -g) node checks/bot-dig.mjs
// Logic runs on the virtual song clock at 4x (?clock=virtual&speed=4); one run checks the real audio path.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
const PORT = 4181;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const results = [];
const ok = (name, pass, detail = "") => { results.push({ name, pass }); console.log(`${pass ? "PASS" : "FAIL"} ${name} ${detail}`); };
const M = (page) => page.evaluate(() => __game.mole());
// Waits on game conditions; the cap is in game steps (60 per game second), not wall-clock.
async function waitMode(page, modes, gameSecs, sample) {
  const limit = (await page.evaluate(() => __game.steps())) + gameSecs * 60;
  for (;;) {
    const s = await page.evaluate(() => ({ m: __game.mole().mode, n: __game.steps() }));
    if (sample) await sample();
    if (modes.includes(s.m)) return true;
    if (s.n > limit) return false;
    await page.waitForTimeout(100);
  }
}
// Waits for a game condition (a function of __game.mole()), capped in game steps.
async function waitCond(page, fnSrc, gameSecs) {
  const limit = (await page.evaluate(() => __game.steps())) + gameSecs * 60;
  for (;;) {
    const s = await page.evaluate((src) => ({ c: new Function("m", "return " + src)(__game.mole()), n: __game.steps() }), fnSrc);
    if (s.c) return true;
    if (s.n > limit) return false;
    await page.waitForTimeout(100);
  }
}
async function run(browser, query, opts = {}, init) {
  const page = await browser.newPage(opts);
  if (init) await page.addInitScript(init);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${PORT}/?${query}`);
  await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
  return { page, errors };
}
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
try {
  // 1. Full journey (expert, Hard): surface -> cave -> cavern -> dig -> lift -> surface, twice in one page.
  {
    const { page, errors } = await run(browser, "molebot&clock=virtual&speed=4&profile=expert&level=2&trips=2", { viewport: { width: 1280, height: 720 } });
    let maxCalls = 0, maxTris = 0;
    const sample = async () => { const c = await page.evaluate(() => __game.info()); maxCalls = Math.max(maxCalls, c.calls); maxTris = Math.max(maxTris, c.triangles); };
    ok("surface -> led into the cave", await waitMode(page, ["descend"], 40));
    ok("arrive in the cavern", await waitMode(page, ["cavern"], 10));
    const c0 = await M(page);
    ok("cavern attached only underground", c0.cavernIn === true);
    ok("dig starts at the dig face", await waitMode(page, ["dig"], 40, sample));
    ok("Brew on: gold lane glow shows", await waitCond(page, "m.brewOn && m.glow", 60));
    const lost = await page.evaluate(() => __game.loseContext());
    await page.waitForTimeout(1500);
    const a = await page.evaluate(() => __game.steps());
    await page.waitForTimeout(600);
    const b = await page.evaluate(() => __game.steps());
    ok("context lost and restored mid-dig, loop resumes", lost && b > a, `steps ${a}->${b}`);
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
    const h1 = await page.evaluate(() => __game.steps());
    await page.waitForTimeout(700);
    const h2 = await page.evaluate(() => __game.steps());
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
    ok("hidden tab pauses", h1 === h2, `steps ${h1}->${h2}`);
    ok("dig ends with a result", await waitMode(page, ["result"], 120, sample));
    const r = (await M(page)).last;
    const sj = await M(page);
    ok("Brew poured during the song, with sound edge counted", sj.pours > 0, `pours ${sj.pours}`);
    ok("villagers + shopkeeper in the crowd (role 4)", sj.crowdRoles[4] === sj.villagers + 1 && sj.villagers === 10, JSON.stringify(sj.crowdRoles));
    ok("expert holds out for a full Brew (x3) and hits gold carts", sj.fullPours > 0 && r && r.golds > 0, r ? `full pours ${sj.fullPours}, golds ${r.golds}` : "");
    ok("ore includes gold cart pay", r && r.ore === Math.round(r.depth * 10) + r.golds * 15, r ? `ore ${r.ore}` : "");
    ok("expert on Hard: grade S", r && r.grade === "S", r ? `${r.perfects}P ${r.goods}G ${r.misses}M ${r.stumbles}S acc ${(r.accuracy * 100).toFixed(0)}% depth ${r.depth.toFixed(1)} m score ${r.score}` : "no result");
    ok("lift back to the surface", await waitMode(page, ["ascend"], 60));
    ok("back on the surface, cavern detached", (await waitMode(page, ["surface"], 10)) && !(await M(page)).cavernIn);
    ok("draw calls < 500 (heaviest: dig)", maxCalls < 500, `max ${maxCalls}`);
    ok("triangles < 0.5M", maxTris < 500000, `max ${maxTris}`);
    // Memory is compared trip 1 vs trip 2 (both after the context restore, which resets the counters).
    const mem1 = await page.evaluate(() => __game.info());
    ok("second trip: cave, dig, result", (await waitMode(page, ["dig"], 80)) && (await waitMode(page, ["result"], 120)));
    const r2 = (await M(page)).last;
    ok("second trip: state reset (same full score)", r2 && r && r2.score === r.score && r2.notes === r.notes, r2 ? `score ${r.score} -> ${r2.score}` : "");
    ok("second trip: back on the surface", await waitMode(page, ["ascend"], 60) && await waitMode(page, ["surface"], 10));
    const mem2 = await page.evaluate(() => __game.info());
    ok("GPU memory flat across trips", mem2.geometries === mem1.geometries && mem2.textures === mem1.textures, `geo ${mem1.geometries}->${mem2.geometries} tex ${mem1.textures}->${mem2.textures}`);
    const st = await M(page);
    ok("invariants hold", st.invariantFails === 0, st.firstFail);
    ok("no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  // 2. Fall: step off a narrow path, see the tell, land back at the path start, still reach the dig.
  {
    const { page, errors } = await run(browser, "molebot&clock=virtual&speed=4&profile=average&molefall");
    ok("fall tell shows", await waitMode(page, ["fall"], 80));
    ok("put back and still reach the dig", await waitMode(page, ["dig"], 60));
    const st = await M(page);
    ok("one fall, invariants hold", st.falls === 1 && st.invariantFails === 0 && errors.length === 0, `falls ${st.falls} ${st.firstFail} ${errors[0] || ""}`);
    await page.close();
  }
  // 3. Skill sweep (Tiny Throttle FAIR profiles) on every level.
  const table = {};
  for (const level of [0, 1, 2]) for (const prof of ["expert", "average", "thumbs", "newbie"]) {
    const { page, errors } = await run(browser, `molebot&clock=virtual&speed=4&profile=${prof}&level=${level}`);
    await waitMode(page, ["result"], 200);
    const st = await M(page);
    const r = st.last;
    table[`${level}:${prof}`] = r;
    console.log(`     L${level} ${prof}: ${r ? `grade ${r.grade} acc ${(r.accuracy * 100).toFixed(0)}% depth ${r.depth.toFixed(1)} m score ${r.score} streak ${r.bestStreak} (${r.perfects}P ${r.goods}G ${r.misses}M ${r.stumbles}S) gold ${r.golds}/${r.golds + r.goldMisses} spills ${r.spills} pours ${st.pours} full ${st.fullPours} tips ${st.tips} ore ${r.ore}` : "no result"}`);
    ok(`L${level} ${prof} finishes, invariants hold`, !!r && st.invariantFails === 0 && errors.length === 0, st.firstFail || errors[0] || "");
    await page.close();
  }
  const g = (l, p) => (table[`${l}:${p}`] ? table[`${l}:${p}`].accuracy : 0);
  for (const l of [0, 1, 2]) ok(`L${l} skill rewarded (accuracy expert >= average >= thumbs >= newbie)`, g(l, "expert") >= g(l, "average") && g(l, "average") >= g(l, "thumbs") && g(l, "thumbs") >= g(l, "newbie"), [g(l, "expert"), g(l, "average"), g(l, "thumbs"), g(l, "newbie")].map((x) => (x * 100).toFixed(0) + "%").join(" / "));
  ok("Easy is kind: newbie scores grade C or better", ["S", "A", "B", "C"].includes(table["0:newbie"]?.grade), table["0:newbie"]?.grade);
  ok("Easy is kind: newbie digs at least half the expert depth", (table["0:newbie"]?.depth || 0) >= 0.5 * (table["0:expert"]?.depth || 1));
  ok("levels get harder for the average player", g(0, "average") >= g(2, "average"), `${(g(0, "average") * 100).toFixed(0)}% -> ${(g(2, "average") * 100).toFixed(0)}%`);
  // 4. Mutation: the monitor must catch a broken stamina clamp.
  {
    const { page } = await run(browser, "molebot&clock=virtual&speed=4&molemutate");
    await waitMode(page, ["dig"], 80);
    await page.waitForFunction(() => __game.mole().song > 3, null, { timeout: 60000 });
    const st = await M(page);
    ok("monitor catches mutation", st.invariantFails > 0, st.firstFail);
    await page.close();
  }
  // 5. Real audio path: the song file decodes, its clock runs, a real key press is judged.
  {
    const { page, errors } = await run(browser, "molebot&speed=4&profile=expert&level=0");
    await page.keyboard.press("KeyX");
    ok("real audio: dig starts", await waitMode(page, ["dig"], 80));
    const s1 = await M(page);
    await page.waitForTimeout(3000);
    const s2 = await M(page);
    ok("real audio: song decoded, context running", s2.songState === "ready" && !s2.songFailed && s2.audio === "running", `${s2.songState} failed=${s2.songFailed} ${s2.audio}`);
    ok("real audio: song clock advances in real time", s2.song - s1.song > 2.5 && s2.song - s1.song < 3.6, `${s1.song.toFixed(2)} -> ${s2.song.toFixed(2)}`);
    await page.keyboard.press("Escape");
    ok("real audio: Esc leaves the dig", await waitMode(page, ["cavern"], 5));
    ok("real audio: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  // 6. Song file blocked: retry, then a click track; never a blank game.
  {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.route("**/*.mp3", (r) => r.abort());
    await page.goto(`http://localhost:${PORT}/?molebot&speed=4&level=0`);
    await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
    await page.keyboard.press("KeyX");
    ok("blocked song: dig still starts", await waitMode(page, ["dig"], 80));
    const st = await M(page);
    ok("blocked song: click track fallback", st.songFailed === true && st.songState === "ready", `failed=${st.songFailed}`);
    ok("blocked song: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  // 8. Village: talk to a villager, Mother Ore's stall, saved gear, gear changes the dig.
  {
    const { page, errors } = await run(browser, "molebot&clock=virtual&speed=4&molego=v6");
    ok("village: walk up to Loam, talk prompt shows", await waitCond(page, "m.talkNear === 6", 60));
    await page.keyboard.press("KeyE");
    const t1 = await M(page);
    ok("village: E opens the dialogue box on Loam", t1.mode === "talk" && t1.talkWho === 6 && t1.talkLine === 0 && (await page.textContent("#moletalkn")) === "Loam");
    const shown = [await page.textContent("#moletalkl")];
    for (let k = 0; k < 6 && (await M(page)).mode === "talk"; k++) {
      await page.keyboard.press(k % 2 ? "Enter" : "KeyE");
      if ((await M(page)).mode === "talk") shown.push(await page.textContent("#moletalkl"));
    }
    const t3 = await M(page);
    ok("village: E/Enter go through every line, then back to the cavern", t3.mode === "cavern" && t3.talks === 1 && shown.every((l) => l.length > 0), `${shown.length} line(s), ${t3.mode}`);
    ok("village: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  {
    const init = () => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("mole.shop.v1", JSON.stringify({ ore: 100, owned: [] })); } };
    const { page, errors } = await run(browser, "molebot&clock=virtual&speed=4&molego=shop", {}, init);
    ok("shop: walk up to the counter, prompt shows", await waitCond(page, "m.talkNear === m.villagers", 60));
    await page.keyboard.press("KeyE");
    ok("shop: E opens Mother Ore's stall", (await M(page)).mode === "shop");
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    const s1 = await M(page);
    ok("shop: buys Stone Pick (40) and Big Mug (30), refuses Lamp Helmet (50) with 30 ore left", s1.ore === 30 && s1.owned.join() === "pick,mug" && s1.buys === 2, `ore ${s1.ore} owned ${s1.owned}`);
    ok("shop: says not enough ore", (await page.textContent("#moleshopm")) === "Not enough ore");
    await page.keyboard.press("Escape");
    ok("shop: Esc back to the cavern", (await M(page)).mode === "cavern");
    await page.reload();
    await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
    const s2 = await M(page);
    ok("shop: ore and gear saved across a reload", s2.ore === 30 && s2.owned.join() === "pick,mug", `ore ${s2.ore} owned ${s2.owned}`);
    ok("shop: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  {
    const depthWith = async (owned) => {
      const { page } = await run(browser, "molebot&clock=virtual&speed=4&profile=expert&level=0", {}, `localStorage.setItem("mole.shop.v1", JSON.stringify({ ore: 0, owned: ${JSON.stringify(owned)} }))`);
      await waitMode(page, ["result"], 200);
      const st = await M(page);
      await page.close();
      return st;
    };
    const a = await depthWith([]), b = await depthWith(["pick"]);
    const ra = a.last, rb = b.last;
    ok("gear: Stone Pick digs 15% deeper (same hits)", ra && rb && Math.abs(rb.depth / ra.depth - 1.15) < 0.01 && rb.perfects === ra.perfects, ra && rb ? `${ra.depth.toFixed(2)} -> ${rb.depth.toFixed(2)} m` : "");
    ok("gear: owned pick applied to the live rule", b.gear[0] > a.gear[0], `${a.gear[0]} -> ${b.gear[0]}`);
  }
  // 9. Onboarding: practice steps (carts, waiters, Brew) then the song; skippable any time.
  {
    const { page, errors } = await run(browser, "molebot&molepractice&clock=virtual&speed=4&profile=average&level=0");
    ok("practice: first dig opens practice step 1 (carts)", await waitCond(page, "m.practicing && m.pStage === 0", 80));
    const b1 = (await M(page)).big;
    ok("practice: step 1 tells you F and the hits left", /F as a cart/.test(b1) && /3 to go|2 to go|1 to go/.test(b1), b1);
    ok("practice: step 2 (waiters)", await waitCond(page, "m.practicing && m.pStage === 1", 40));
    ok("practice: step 3 (Brew pour)", await waitCond(page, "m.practicing && m.pStage === 2", 40));
    ok("practice: Brew poured, then the real song starts", await waitCond(page, "!m.practicing && m.mode === 'dig' && m.pDone && m.pours >= 1", 60));
    ok("practice: song ends with a result", await waitMode(page, ["result"], 200));
    ok("practice: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  {
    const { page, errors } = await run(browser, "molebot&molepractice&clock=virtual&speed=4&profile=average&level=0");
    await waitCond(page, "m.practicing", 80);
    await page.keyboard.press("Enter");
    const k = await M(page);
    ok("practice: Enter skips straight to the song, even on the first run", !k.practicing && k.pDone && k.skips === 1 && (k.mode === "dig" || k.mode === "loading"), `${k.mode} practicing=${k.practicing}`);
    await page.reload();
    await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
    await waitMode(page, ["dig"], 80);
    const k2 = await M(page);
    ok("practice: once skipped it does not come back", !k2.practicing && k2.pRuns === 0, `pRuns ${k2.pRuns}`);
    ok("practice skip: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  // 10. Deep vein bet: stake paid at the start, double back if the target depth is reached.
  {
    const bet = async (prof) => {
      const { page } = await run(browser, `molebot&clock=virtual&speed=4&profile=${prof}&level=0&molebet=20`, {}, () => { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.setItem("mole.shop.v1", JSON.stringify({ ore: 100, owned: [] })); } });
      await waitMode(page, ["dig"], 80);
      const mid = await M(page);
      await waitMode(page, ["result"], 200);
      const st = await M(page);
      await page.close();
      return { mid, st };
    };
    const e = await bet("expert"), n = await bet("newbie");
    ok("bet: stake taken when the dig starts", e.mid.ore === 80, `ore ${e.mid.ore}`);
    ok("bet: expert reaches the target and wins double", e.st.last.bet === 40 && e.st.ore === 80 + e.st.last.ore + 40, `depth ${e.st.last.depth.toFixed(1)} bet ${e.st.last.bet} ore ${e.st.ore}`);
    ok("bet: the outcome follows the target (newbie)", n.st.last.depth >= 5 ? n.st.last.bet === 40 : n.st.last.bet === -20, `depth ${n.st.last.depth.toFixed(1)} bet ${n.st.last.bet}`);
  }
  // 7. Phone: touch pads show in the dig.
  {
    const { page, errors } = await run(browser, "molebot&clock=virtual&speed=4", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await waitMode(page, ["dig"], 80);
    const vis = await page.evaluate(() => { const el = document.querySelector("#molepads"); const b = el.querySelector(".dig").getBoundingClientRect(); return { shown: getComputedStyle(el).display !== "none", w: b.width, h: b.height }; });
    ok("phone: DIG/DRINK pads shown, 44 px or more", vis.shown && vis.w >= 44 && vis.h >= 44, JSON.stringify(vis));
    ok("phone: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  {
    const { page, errors } = await run(browser, "molebot&clock=virtual&speed=4&molego=shop", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await waitCond(page, "m.talkNear === m.villagers", 60);
    const tp = await page.evaluate(() => { const b = document.querySelector("#moletalkpad").getBoundingClientRect(); return { shown: getComputedStyle(document.querySelector("#moletalkpad")).display !== "none", w: b.width, h: b.height }; });
    ok("phone: TALK pad shown near the stall, 44 px or more", tp.shown && tp.w >= 44 && tp.h >= 44, JSON.stringify(tp));
    await page.tap("#moletalkpad");
    const sm = await M(page);
    await page.tap("#moleshop1");
    const sb = await M(page);
    ok("phone: TALK opens the shop, tapping an item tries to buy it", sm.mode === "shop" && sb.mode === "shop", `${sm.mode} ${sb.mode}`);
    ok("phone: village no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
const passed = results.filter((r) => r.pass).length;
console.log(`bot-dig: ${passed} of ${results.length} PASS`);
process.exit(passed === results.length ? 0 : 1);

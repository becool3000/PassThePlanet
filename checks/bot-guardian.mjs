// Headless checks for the Guardians on the built game (npm run build first).
// Software GPU: correctness and counts only, never fps. Usage: node checks/bot-guardian.mjs
// Waits are capped in game steps (60 per game second), never wall-clock.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
const PORT = 4181;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const results = [];
const ok = (name, pass, detail = "") => { results.push({ name, pass }); console.log(`${pass ? "PASS" : "FAIL"} ${name} ${detail}`); };
const arc = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
async function open(browser, query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${PORT}/?${query}`);
  await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
  return { page, errors };
}
const G = (page) => page.evaluate(() => __game.guardians());
// Wait until cond(stats) holds or gameSecs of game time pass. Returns the last stats.
async function waitG(page, cond, gameSecs) {
  const limit = (await page.evaluate(() => __game.steps())) + gameSecs * 60;
  for (;;) {
    const s = await G(page);
    const n = await page.evaluate(() => __game.steps());
    if (cond(s) || n > limit) return s;
    await page.waitForTimeout(50);
  }
}
// Record every head's position each animation frame inside the page (path length, max jump, rule breaks).
async function startRecorder(page) {
  await page.evaluate(() => {
    const st = __game.guardians();
    const rec = { path: st.heads.map(() => 0), maxJump: 0, bad: [], last: st.heads.map((h) => h.dir), frames: 0 };
    window.__rec = rec;
    const a = (p, q) => Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
    const tick = () => {
      const s = __game.guardians();
      rec.frames++;
      s.heads.forEach((h, i) => {
        const d = a(rec.last[i], h.dir) * s.R;
        rec.path[i] += d;
        rec.maxJump = Math.max(rec.maxJump, d);
        rec.last[i] = h.dir;
        if (h.height < s.minLand) rec.bad.push(`head ${i} on low ground ${h.height.toFixed(2)}`);
        for (const b of s.blocked) if (a(h.dir, b.dir) * s.R < b.radius) rec.bad.push(`head ${i} inside blocked zone`);
        if (h.owed > s.maxOwed || h.owed < 0) rec.bad.push(`head ${i} owed ${h.owed}`);
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
// Turn the camera by an angle (radians) with a mouse drag (0.006 rad per pixel, as in main.ts).
async function turn(page, rad) {
  const px = Math.round(-rad / 0.006);
  await page.mouse.move(640, 500);
  await page.mouse.down();
  const n = Math.max(1, Math.ceil(Math.abs(px) / 40));
  for (let i = 1; i <= n; i++) await page.mouse.move(640 + (px * i) / n, 500);
  await page.mouse.up();
}
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  // 1. Unwatched Guardians (2 and 3, round the planet) step exactly one head-length per day.
  {
    const { page, errors } = await open(browser, "gday=2&gglide=0.5&speed=8&nopeace");
    await startRecorder(page);
    const s = await waitG(page, (s) => s.day >= 12, 40);
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => window.__rec);
    const end = await G(page);
    ok("12 in-game days pass", s.day >= 12, `day ${s.day}`);
    for (const i of [1, 2]) {
      const h = end.heads[i];
      ok(`head ${i} unseen far away`, !h.seen);
      const want = end.day - (h.moving ? 1 : 0);
      ok(`head ${i} steps once per day`, h.steps >= want - 1 && h.steps <= end.day, `steps ${h.steps} days ${end.day}`);
      const perStep = (r.path[i] - (h.moving ? h.progress * end.stepLength : 0)) / h.steps;
      ok(`head ${i} moves one head-length (3 m) per step`, Math.abs(perStep - end.stepLength) < 0.3, `${perStep.toFixed(2)} m/step`);
      ok(`head ${i} keeps furrows`, h.furrows === Math.min(h.steps, 6), `${h.furrows}`);
    }
    ok("no jump bigger than one step between frames", r.maxJump <= end.stepLength + 0.01, `${r.maxJump.toFixed(2)} m`);
    ok("no head on sea, beach or blocked ground", r.bad.length === 0, r.bad.slice(0, 3).join("; "));
    ok("monitor: never moved while seen", end.violations === 0, `violations ${end.violations}`);
    ok("no page errors (run 1)", errors.length === 0, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  // 2. Head 0 stands in view of spawn: watched all day it never moves, owes at most 2 steps,
  //    and takes them once the camera turns away.
  {
    const { page, errors } = await open(browser, "gday=4&gglide=0.5&speed=8&nopeace");
    const seen0 = await G(page);
    ok("head 0 visible from spawn", seen0.heads[0].seen);
    const s = await waitG(page, (s) => s.day >= 4, 30);
    ok("watched head 0 did not move in 4 days", s.heads[0].steps === 0 && !s.heads[0].moving && arc(s.heads[0].dir, seen0.heads[0].dir) === 0, `steps ${s.heads[0].steps}`);
    ok("owed steps capped at 2", s.heads[0].owed === 2, `owed ${s.heads[0].owed}`);
    // Last moment head 0 is known seen: steps can start any time after this, so count days from here.
    const before = await G(page);
    await turn(page, Math.PI);
    const t = await waitG(page, (s) => !s.heads[0].seen, 2);
    ok("turning away hides head 0", before.heads[0].seen && !t.heads[0].seen);
    const dayAtTurn = before.day;
    const u = await waitG(page, (s) => s.heads[0].steps >= 2 && !s.heads[0].moving, 3);
    const extra = u.day - dayAtTurn;
    ok("owed steps taken once unseen", u.heads[0].steps >= 2 && u.heads[0].steps <= 2 + extra, `steps ${u.heads[0].steps}, days since turn ${extra}`);
    const end = await G(page);
    ok("monitor: never moved while seen (run 2)", end.violations === 0, `violations ${end.violations}`);
    ok("no page errors (run 2)", errors.length === 0, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  // 3. Looked at mid-step: it freezes on the spot, then finishes once unseen again.
  {
    const { page, errors } = await open(browser, "gday=3&gglide=20&speed=8&nopeace");
    await turn(page, Math.PI);
    const a = await waitG(page, (s) => s.heads[0].moving && s.heads[0].progress > 0.2, 30);
    ok("head 0 starts a step while unseen", a.heads[0].moving, `progress ${a.heads[0].progress.toFixed(2)}`);
    await page.evaluate(() => __game.guardianWatch(0));
    const b = await waitG(page, (s) => s.heads[0].seen, 2);
    const n0 = await page.evaluate(() => __game.steps());
    await page.waitForFunction((n) => __game.steps() > n + 180, n0, { timeout: 120000 });
    const c = await G(page);
    ok("frozen while watched (3 game s)", b.heads[0].seen && c.heads[0].seen && Math.abs(c.heads[0].progress - b.heads[0].progress) < 1e-9 && arc(c.heads[0].dir, b.heads[0].dir) === 0, `progress ${b.heads[0].progress.toFixed(3)} -> ${c.heads[0].progress.toFixed(3)}`);
    await page.evaluate(() => __game.guardianWatch(-1));
    const d = await waitG(page, (s) => s.heads[0].steps >= 1, 40);
    ok("finishes the step once unseen", d.heads[0].steps >= 1, `steps ${d.heads[0].steps}`);
    ok("monitor: never moved while seen (run 3)", d.violations === 0, `violations ${d.violations}`);
    ok("no page errors (run 3)", errors.length === 0, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  // 4. Mutation: a build that moves while seen must be caught by the monitor.
  {
    const { page } = await open(browser, "gday=1&gglide=0.5&speed=8&gmutate&nopeace");
    const s = await waitG(page, (s) => s.violations > 0, 20);
    ok("mutation caught (moving while seen)", s.violations > 0, `violations ${s.violations}`);
    await page.close();
  }
  // 5. Long run: 60 days, every position legal, pools flat, context loss and hidden tab.
  {
    const { page, errors } = await open(browser, "gday=1&gglide=0.2&speed=8&nopeace");
    await turn(page, Math.PI);
    await startRecorder(page);
    const mem0 = await page.evaluate(() => __game.info());
    await waitG(page, (s) => s.day >= 30, 60);
    const lost = await page.evaluate(() => __game.loseContext());
    await page.waitForTimeout(1500);
    const h1 = await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); return [__game.steps(), __game.guardians().clock]; });
    await page.waitForTimeout(800);
    const h2 = await page.evaluate(() => { const r = [__game.steps(), __game.guardians().clock]; Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); return r; });
    ok("hidden tab freezes the Guardian clock", h1[0] === h2[0] && h1[1] === h2[1], `steps ${h1[0]}->${h2[0]}`);
    const s = await waitG(page, (s) => s.day >= 60, 60);
    const r = await page.evaluate(() => window.__rec);
    const mem1 = await page.evaluate(() => __game.info());
    ok("60 days pass", s.day >= 60, `day ${s.day}`);
    ok("every head keeps walking", s.heads.every((h, i) => i === 0 || h.steps >= 55), s.heads.map((h) => `${h.steps} steps, ${h.stuck} stuck`).join("; "));
    ok("long run: no head on sea, beach or blocked ground", r.bad.length === 0, r.bad.slice(0, 3).join("; "));

    ok("context lost and restored", lost);
    ok("geometries and textures flat", mem1.geometries === mem0.geometries && mem1.textures === mem0.textures, `geo ${mem0.geometries}->${mem1.geometries} tex ${mem0.textures}->${mem1.textures}`);
    ok("monitor: never moved while seen (run 5)", s.violations === 0, `violations ${s.violations}`);
    ok("no page errors (run 5)", errors.length === 0, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  // 6. The player cannot walk through a head: aim at head 0 and run into it.
  {
    const { page, errors } = await open(browser, "speed=4");
    let minDist = 1e9;
    for (let k = 0; k < 6; k++) {
      const { pl, g } = await page.evaluate(() => ({ pl: __game.player(), g: __game.guardians() }));
      const u = pl.up, f = pl.forward, h = g.heads[0].dir;
      const dot = u[0] * h[0] + u[1] * h[1] + u[2] * h[2];
      const t = [h[0] - u[0] * dot, h[1] - u[1] * dot, h[2] - u[2] * dot];
      const fx = f[0] * t[0] + f[1] * t[1] + f[2] * t[2];
      const rx = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
      const fy = rx[0] * t[0] + rx[1] * t[1] + rx[2] * t[2];
      const ang = Math.atan2(fy, fx);
      if (Math.abs(ang) < 0.02) break;
      await turn(page, ang);
    }
    await page.keyboard.down("KeyW");
    await page.keyboard.down("ShiftLeft");
    const n0 = await page.evaluate(() => __game.steps());
    for (;;) {
      const { pl, g, n } = await page.evaluate(() => ({ pl: __game.player(), g: __game.guardians(), n: __game.steps() }));
      minDist = Math.min(minDist, arc(pl.up, g.heads[0].dir) * g.R);
      if (n > n0 + 60 * 14) break;
      await page.waitForTimeout(50);
    }
    await page.keyboard.up("KeyW");
    await page.keyboard.up("ShiftLeft");
    ok("player reaches head 0 but cannot pass through", minDist < 3 && minDist >= 1.85, `closest ${minDist.toFixed(2)} m`);
    ok("no page errors (run 6)", errors.length === 0, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  // 8. Peacekeeping: a quarrel starts near head 0 in full view; the Guardian waits for the tell,
  //    shakes, surges in plain sight, rises between the villagers, pushes them apart, sinks back.
  {
    const { page, errors } = await open(browser, "gquarrel=4&gday=100000&speed=8");
    await page.evaluate(() => __game.guardianWatch(0));
    await page.evaluate(() => {
      const P = __game.guardians().peace;
      const rec = { firstMoveTimer: -1, alertTimer: -1, maxLift: 0, minCentre: 1e9, maxOffset: 0, sat: false, states: new Set(), seenWhileMoving: 0, bad: [], start: null };
      window.__peace = rec;
      const a = (p, q) => Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
      const tick = () => {
        const s = __game.guardians(), h = s.heads[0], q = s.quarrel;
        if (!rec.start) rec.start = h.dir;
        rec.states.add(h.state);
        if (h.state !== "walk" && rec.alertTimer < 0 && q.state === "quarrel") rec.alertTimer = q.timer;
        if (rec.firstMoveTimer < 0 && a(rec.start, h.dir) * s.R > 0.01) rec.firstMoveTimer = q.timer;
        if (h.state === "surge" && h.seen) rec.seenWhileMoving++;
        rec.maxLift = Math.max(rec.maxLift, h.lift);
        if (q.state !== "idle") rec.minCentre = Math.min(rec.minCentre, a(h.dir, q.centre) * s.R);
        rec.maxOffset = Math.max(rec.maxOffset, q.offset);
        if (q.sitting) rec.sat = true;
        if (q.state === "quarrel" && q.responder === -1 && q.inScene) rec.shownBeforeReact = true;
        if (h.height < s.minLand) rec.bad.push("head 0 on low ground");
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const mem0 = await page.evaluate(() => __game.info());
    const a = await waitG(page, (s) => s.quarrel.state === "quarrel", 8);
    ok("quarrel starts near head 0 with villagers shown", a.quarrel.state === "quarrel" && a.quarrel.inScene, `timer ${a.quarrel.timer.toFixed(2)}`);
    const P = a.peace;
    const cd = arc(a.heads[0].dir, a.quarrel.centre) * a.R;
    ok("quarrel within spot range of head 0", cd <= P.spotRange && cd > 5, `${cd.toFixed(1)} m`);
    const pl = await page.evaluate(() => __game.player().up);
    const toHead = arc(pl, a.heads[0].dir) * a.R, toQuarrel = arc(pl, a.quarrel.centre) * a.R;
    ok("quarrel on the side of head 0 facing the player", toQuarrel < toHead, `player to quarrel ${toQuarrel.toFixed(1)} m, to head ${toHead.toFixed(1)} m`);
    const mid = await waitG(page, (s) => s.heads[0].state === "hold", 30);
    const counts = await page.evaluate(() => __game.info());
    const end = await waitG(page, (s) => s.quarrel.state === "idle" && s.heads[0].state === "walk", 40);
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => { const r = window.__peace; return { ...r, states: [...r.states] }; });
    const mem1 = await page.evaluate(() => __game.info());
    ok("villagers shown before any Guardian reacts", r.shownBeforeReact === true);
    ok("tell: no Guardian reaction before the quarrel shows 0.4 s+", r.alertTimer >= Math.max(0.4, P.tellTime) - 0.02, `reacted at ${r.alertTimer.toFixed(2)} s`);
    ok("tell: Guardian shakes before moving", r.firstMoveTimer >= P.tellTime + P.alertTime - 0.05, `first move at ${r.firstMoveTimer.toFixed(2)} s`);
    ok("Guardian goes through alert, surge, rise, hold, sink", ["alert", "surge", "rise", "hold", "sink", "walk"].every((x) => r.states.includes(x)), r.states.join(","));
    ok("moves in plain sight (seen while surging)", r.seenWhileMoving > 0, `${r.seenWhileMoving} frames`);
    ok("reaches the quarrel centre", r.minCentre < 0.05, `${r.minCentre.toFixed(3)} m`);
    ok("rises its full height", Math.abs(r.maxLift - P.riseHeight) < 1e-6, `${r.maxLift.toFixed(2)} m`);
    ok("villagers pushed apart and sit", r.sat && r.maxOffset >= P.gap + P.pushApart - 1e-6, `offset ${r.maxOffset.toFixed(2)} m`);
    ok("sinks back and walks on", end.heads[0].state === "walk" && end.heads[0].lift === 0, `lift ${end.heads[0].lift}`);
    ok("quarrel over, villagers leave the scene", end.quarrel.state === "idle" && !end.quarrel.inScene && end.quarrel.interventions === 1);
    ok("head 0 never on low ground", r.bad.length === 0);
    ok("monitor stays clean (peacekeeping moves are allowed)", end.violations === 0, `violations ${end.violations}`);
    ok("geometries and textures flat after a quarrel", mem1.geometries === mem0.geometries && mem1.textures === mem0.textures, `geo ${mem0.geometries}->${mem1.geometries}`);
    console.log(`counts during the quarrel: ${counts.calls} calls ${counts.triangles} tris`);
    ok("quarrel scene within budget", counts.calls < 500 && counts.triangles < 500000, `${counts.calls} calls`);
    ok("no page errors (run 8)", errors.length === 0, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  // 9. Quarrel rarity: none before firstDay, at least minGapDays apart, each one stopped.
  {
    const { page, errors } = await open(browser, "gday=16&speed=8");
    await turn(page, Math.PI);
    const s = await waitG(page, (s) => s.day >= 40, 700);
    const q = s.quarrel, P = s.peace;
    const gaps = q.days.slice(1).map((d, i) => d - q.days[i]);
    ok("40 days pass (rarity run)", s.day >= 40, `day ${s.day}`);
    ok("no quarrel before the first allowed day", q.days.every((d) => d >= P.firstDay), `days ${q.days.join(",")}`);
    ok("quarrels at least minGapDays apart", gaps.every((g) => g >= P.minGapDays), `gaps ${gaps.join(",")}`);
    ok("quarrels happen but stay uncommon (2-10 in 40 days)", q.quarrels >= 2 && q.quarrels <= 10, `${q.quarrels}`);
    ok("every quarrel stopped by a Guardian, none skipped", q.interventions === q.quarrels && q.skipped === 0, `stopped ${q.interventions} skipped ${q.skipped}`);
    ok("monitor stays clean (rarity run)", s.violations === 0, `violations ${s.violations}`);
    ok("no page errors (run 9)", errors.length === 0, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  // 7. Counts at spawn (head 0 in view) with and without Guardians, same run.
  {
    const counts = [];
    for (const q of ["noguardians", ""]) {
      const { page } = await open(browser, q);
      const n0 = await page.evaluate(() => __game.steps());
      await page.waitForFunction((n) => __game.steps() > n + 120, n0, { timeout: 60000 });
      counts.push(await page.evaluate(() => __game.info()));
      await page.close();
    }
    const dc = counts[1].calls - counts[0].calls, dt = counts[1].triangles - counts[0].triangles;
    console.log(`counts spawn: without ${counts[0].calls} calls ${counts[0].triangles} tris; with ${counts[1].calls} calls ${counts[1].triangles} tris`);
    ok("Guardians add at most 16 draw calls (incl. shadow pass)", dc <= 16, `+${dc}`);
    ok("Guardians add under 10k triangles", dt < 10000, `+${dt}`);
    ok("spawn scene within budget (500 calls, 0.5M tris)", counts[1].calls < 500 && counts[1].triangles < 500000);
  }
} finally {
  await browser.close();
  server.kill();
}
const fails = results.filter((r) => !r.pass).length;
console.log(`bot-guardian: ${results.length - fails} of ${results.length} PASS`);
process.exit(fails ? 1 : 0);

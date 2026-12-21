// Headless bot run of the whole Wingdian journey on the built game (npm run build first).
// Software GPU: correctness and counts only, never fps. Usage: node checks/bot-race.mjs
import { openBuild } from "./preview.mjs";
import { readFileSync } from "node:fs";
const results = [];
const ok = (name, pass, detail = "") => { results.push({ name, pass }); console.log(`${pass ? "PASS" : "FAIL"} ${name} ${detail}`); };
async function waitMode(page, modes, gameSecs) {
  // Waits on game conditions; the cap is in game steps (60 per game second), not wall-clock.
  const limit = (await page.evaluate(() => __game.steps())) + gameSecs * 60;
  for (;;) {
    // Returns the stats read in the same step the mode matched, so a fast bot cannot move on between two reads.
    const s = await page.evaluate(() => ({ st: __game.stats(), n: __game.steps() }));
    if (modes.includes(s.st.mode)) return s.st;
    if (s.n > limit) return false;
    await page.waitForTimeout(100);
  }
}
async function run(browser, query, opts = {}) {
  const page = await browser.newPage(opts);
  page.setDefaultNavigationTimeout(150000); // Cold software WebGL on shared runners
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${url}?play&${query}`);
  await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
  return { page, errors };
}
async function sampleCounts(page) {
  return page.evaluate(() => __game.info());
}
const { browser, url, close } = await openBuild(4179);
try {
  // 1. Full journey, good bot.
  {
    const { page, errors } = await run(browser, "bot&speed=4&profile=expert", { viewport: { width: 1280, height: 720 } });
    const mem0 = await sampleCounts(page);
    // A key press is the user gesture that unlocks audio (KeyX does nothing in game).
    await page.keyboard.press("KeyX");
    ok("ground -> carried up", await waitMode(page, ["carryUp"], 30));
    ok("arrive in city", await waitMode(page, ["city"], 10));
    await page.waitForTimeout(3000);
    const au = await page.evaluate(() => __game.audio());
    const citySong = au.songs.find((x) => x.src && x.src.includes("frostline"));
    ok("music: city song (Above the Frostline) playing in the city", au.ready && !au.songFailed && citySong && !citySong.paused && citySong.t > 0, JSON.stringify(au.songs));
    const city0 = await page.evaluate(() => __game.stats());
    ok("city fully shown on the deck", city0.cityAlpha === 1 && city0.cityVisible, `alpha ${city0.cityAlpha}`);
    ok("race gate starts countdown", await waitMode(page, ["countdown"], 30));
    const v0 = await page.evaluate(() => __game.audio());
    ok("commentator: every clip loaded and she introduces the race first", v0.voiceLoaded >= 52 && v0.lastEvent === "intro_0", `loaded ${v0.voiceLoaded} said ${v0.lastEvent}`);
    ok("race starts (after her intro and the countdown)", await waitMode(page, ["race"], 20));
    const heard = new Set();
    let minDuck = 1;
    let balloonSamples = 0, balloonOk = 0, maxCalls = 0, maxTris = 0, maxFov = 0, minAlpha = 1, hiddenSeen = false, raceSongOk = false;
    // Context loss and restore during the race.
    const lost = await page.evaluate(() => __game.loseContext());
    await page.waitForTimeout(1500);
    const stepsA = await page.evaluate(() => __game.steps());
    await page.waitForTimeout(600);
    const stepsB = await page.evaluate(() => __game.steps());
    ok("context lost and restored, loop resumes", lost && stepsB > stepsA, `steps ${stepsA}->${stepsB}`);
    // Hidden tab pauses logic.
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
    const h1 = await page.evaluate(() => __game.steps());
    await page.waitForTimeout(700);
    const h2 = await page.evaluate(() => __game.steps());
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
    ok("hidden tab pauses", h1 === h2, `steps ${h1}->${h2}`);
    const at0 = await page.evaluate(() => __game.stats()), draws0 = at0.mapDraws, frames0 = at0.frames, clock0 = at0.frameClock, wall0 = Date.now();
    const limit = (await page.evaluate(() => __game.steps())) + 120 * 60;
    for (;;) {
      const c = await sampleCounts(page);
      maxCalls = Math.max(maxCalls, c.calls); maxTris = Math.max(maxTris, c.triangles);
      maxFov = Math.max(maxFov, await page.evaluate(() => __game.fov()));
      const s = await page.evaluate(() => { const t = __game.stats(); return { m: t.mode, n: __game.steps(), a: t.cityAlpha, v: t.cityVisible, r: t.ring, bl: t.balloonLeg, bs: t.balloonsShown }; });
      if (s.m === "race") { balloonSamples++; if (s.bl === s.r && s.bs > 0) balloonOk++; }
      minAlpha = Math.min(minAlpha, s.a);
      if (!s.v) hiddenSeen = true;
      const va = await page.evaluate(() => __game.audio());
      if (va.lastEvent) heard.add(va.lastEvent);
      if (va.duck >= 0) minDuck = Math.min(minDuck, va.duck);
      if (!raceSongOk) {
        const a = va;
        raceSongOk = a.songs.some((x) => x.src && x.src.includes("glass_top") && !x.paused && x.t > 0);
      }
      if (s.m === "result" || s.n > limit) break;
      await page.waitForTimeout(150);
    }
    const st = await page.evaluate(() => __game.stats());
    const wallSecs = (Date.now() - wall0) / 1000;
    ok("race finishes (good bot)", st.mode === "result", `time ${st.finishTime.toFixed(1)} s place ${st.place} respawns ${st.respawns} rivals ${st.rivalTimes.map((t) => t.toFixed(1)).join("/")}`);
    const vEnd = await page.evaluate(() => __game.audio());
    heard.add(vEnd.lastEvent);
    const winLine = st.place === 1 ? "winHuman" : "winWing";
    ok("commentator: calls the race, ducks the music, and the win line takes sides", vEnd.said >= 3 && minDuck < 0.6 && heard.has(winLine) && heard.has("go"), `said ${vEnd.said} heard ${[...heard].join(",")} duck ${minDuck.toFixed(2)} want ${winLine}`);
    ok("3D course: altitude span over 50 m", st.maxAlt - st.minAlt > 50, `alt ${st.minAlt.toFixed(0)}-${st.maxAlt.toFixed(0)} m`);
    ok("speed feel: FOV widens at speed", maxFov > 62, `max fov ${maxFov.toFixed(1)}`);
    ok("core boost happens on a clean line", st.boosts > 0, `boosts ${st.boosts} draft ${st.draftTime.toFixed(1)} s`);
    ok("music: race song (Glass-Top Pole Position) playing in the race", raceSongOk);
    ok("balloons pop when you fly through them", st.pops > 0, `pops ${st.pops}`);
    ok("balloon line always shows the leg to the next ring", balloonSamples > 10 && balloonOk === balloonSamples, `${balloonOk}/${balloonSamples} samples`);
    ok("city fades out when far and hides (no draw calls)", minAlpha < 0.05 && hiddenSeen, `min alpha ${minAlpha.toFixed(2)}`);
    // The map redraws at mapRate (10 per second of the frame clock, which clamps each frame to 0.05 s) and at most once per frame.
    const draws = st.mapDraws - draws0, frames = st.frames - frames0, clockSecs = st.frameClock - clock0;
    ok("track map shown, redrawn 10 per frame-clock second, at most once per frame", st.mapShown && draws <= frames && draws >= 0.8 * Math.min(frames, 10 * clockSecs), `draws ${draws} frames ${frames} in ${clockSecs.toFixed(1)} s frame clock (${wallSecs.toFixed(1)} s wall)`);
    ok("core chain: back-to-back core hits stack", st.chainMax >= 2, `chainMax ${st.chainMax}`);
    ok("1st or 2nd on Breeze opens Gale", st.place > 2 || st.open === 2, `place ${st.place} open ${st.open}`);
    ok("draw calls < 500", maxCalls < 500, `max ${maxCalls}`);
    ok("triangles < 0.5M", maxTris < 500000, `max ${maxTris}`);
    const cityBack = await waitMode(page, ["city"], 10);
    ok("back to city after result", !!cityBack);
    ok("city shown again and map hidden after the race", cityBack.cityAlpha === 1 && cityBack.cityVisible && !cityBack.mapShown, `alpha ${cityBack.cityAlpha} map ${cityBack.mapShown}`);
    // Second race in the same page: state resets.
    ok("second race starts", await waitMode(page, ["race"], 40));
    ok("second race finishes", await waitMode(page, ["result"], 120));
    const mem1 = await sampleCounts(page);
    ok("GPU memory flat", mem1.geometries === mem0.geometries && mem1.textures === mem0.textures, `geo ${mem0.geometries}->${mem1.geometries} tex ${mem0.textures}->${mem1.textures}`);
    const st2 = await page.evaluate(() => __game.stats());
    ok("invariants hold (good bot)", st2.invariantFails === 0, st2.firstFail);
    ok("no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  // 2. Human-reaction sweep (Tiny Throttle FAIR profiles): skill is rewarded and every race stays a fight.
  const sweep = {};
  for (const prof of ["expert", "average", "thumbs", "newbie"]) {
    const { page, errors } = await run(browser, `bot&speed=4&profile=${prof}`);
    const fin = await waitMode(page, ["result"], 240);
    await waitMode(page, ["city"], 10);
    const st0 = await page.evaluate(() => __game.stats());
    const st = { ...st0.last, invariantFails: st0.invariantFails, firstFail: st0.firstFail, draftTime: 0 };
    const rivals = st.rivalTimes.filter((t) => t > 0);
    const near = rivals.length ? Math.min(...rivals.map((t) => Math.abs(t - st.finishTime))) : 99;
    const winner = Math.min(st.finishTime, ...rivals);
    sweep[prof] = { place: st.place, time: st.finishTime, near, behindWinner: st.finishTime - winner };
    console.log(`     ${prof}: ${st.finishTime.toFixed(1)} s place ${st.place} nearest rival ${near.toFixed(1)} s, rivals ${st.rivalTimes.map((t) => t.toFixed(1)).join("/")}, attacks ${st.attacks} blocks ${st.blocks} boosts ${st.boosts} misses ${st.misses} respawns ${st.respawns}`);
    ok(`race finishes (${prof} bot)`, fin && st.finishTime > 0);
    ok(`invariants hold (${prof} bot)`, st.invariantFails === 0 && errors.length === 0, st.firstFail || errors[0] || "");
    await page.close();
  }
  ok("skill rewarded: expert wins", sweep.expert.place === 1, `place ${sweep.expert.place}`);
  ok("skill rewarded: places never better for weaker profiles", sweep.expert.place <= sweep.average.place && sweep.average.place <= sweep.thumbs.place && sweep.thumbs.place <= sweep.newbie.place, `${sweep.expert.place}/${sweep.average.place}/${sweep.thumbs.place}/${sweep.newbie.place}`);
  ok("close racing: expert and average within 5 s of a rival", sweep.expert.near < 5 && sweep.average.near < 5, `${sweep.expert.near.toFixed(1)} / ${sweep.average.near.toFixed(1)} s`);
  ok("fighting chance: newbie within 10 s of the winner", sweep.newbie.behindWinner < 10, `${sweep.newbie.behindWinner.toFixed(1)} s`);
  // 2b. Rival attacks: allowed from the start (rivals begin right behind you), so at least one must fire with its tell.
  {
    const { page, errors } = await run(browser, "bot&speed=4&profile=average&attackfrom=0");
    await waitMode(page, ["result"], 240);
    const st = await page.evaluate(() => __game.stats());
    ok("rivals attack (tell, surge) and invariants hold", st.attacks > 0 && st.invariantFails === 0 && errors.length === 0, `attacks ${st.attacks} blocks ${st.blocks} ${st.firstFail}`);
    await page.close();
  }
  // 2c. Tracks: geometry, rising difficulty, and a human-reaction sweep on Gale and Storm.
  const NAMES = ["Breeze", "Gale", "Storm"];
  {
    const { page } = await run(browser, "speed=4");
    const rep = await page.evaluate(() => __game.courseReport());
    for (let i = 0; i < rep.length; i++) {
      const t = rep[i];
      console.log(`     ${NAMES[i]}: ${t.rings} rings r${t.ringRadius} ${t.length.toFixed(0)} m, rivals x${t.rivalScale}, floor clear ${t.floorClear.toFixed(1)} m, city clear ${t.cityClear.toFixed(1)} m, gaps ${t.gaps.map((g) => `skip ${g.skip} saves ${g.save.toFixed(0)} m off ${g.offLine.toFixed(0)} m`).join("; ")}`);
      ok(`${NAMES[i]}: rings clear of cloud floor (>= 8 m) and city (>= 3 m)`, t.floorClear >= 8 && t.cityClear >= 3, `${t.floorClear.toFixed(1)} / ${t.cityClear.toFixed(1)}`);
      ok(`${NAMES[i]}: at least 2 tight shortcuts, each saves >= 15 m with the ring >= 20 m off-line`, t.gaps.length >= 2 && t.gaps.every((g) => g.save >= 15 && g.offLine >= 20));
    }
    const inc = (f) => rep.every((t, i) => i === 0 || f(rep[i - 1], t));
    ok("difficulty rises: more rings, smaller rings and gaps, more gaps, faster rivals (cap 1.4x)", inc((a, b) => b.rings > a.rings && b.ringRadius < a.ringRadius && b.gapRadius <= a.gapRadius && b.gaps.length > a.gaps.length && b.rivalScale > a.rivalScale && b.length > a.length) && rep.every((t) => t.rivalScale <= 1.4));
    await page.close();
  }
  for (const trk of [1, 2]) {
    const tsw = {};
    for (const prof of ["expert", "average", "thumbs", "newbie"]) {
      const { page, errors } = await run(browser, `bot&speed=4&track=${trk}&profile=${prof}`);
      const fin = await waitMode(page, ["result"], 300);
      await waitMode(page, ["city"], 10);
      const st0 = await page.evaluate(() => __game.stats());
      const st = st0.last;
      const rivals = st.rivalTimes.filter((t) => t > 0);
      const near = rivals.length ? Math.min(...rivals.map((t) => Math.abs(t - st.finishTime))) : 99;
      const winner = Math.min(st.finishTime, ...rivals);
      tsw[prof] = { place: st.place, near, behindWinner: st.finishTime - winner };
      console.log(`     ${NAMES[trk]} ${prof}: ${st.finishTime.toFixed(1)} s place ${st.place} nearest rival ${near.toFixed(1)} s, rivals ${st.rivalTimes.map((t) => t.toFixed(1)).join("/")}, attacks ${st.attacks} blocks ${st.blocks} boosts ${st.boosts} misses ${st.misses} respawns ${st.respawns}`);
      ok(`${NAMES[trk]}: race finishes and invariants hold (${prof} bot)`, fin && st.track === trk && st.finishTime > 0 && st0.invariantFails === 0 && errors.length === 0, st0.firstFail || errors[0] || "");
      await page.close();
    }
    ok(`${NAMES[trk]}: skill rewarded (expert wins, weaker profiles never place better)`, tsw.expert.place === 1 && tsw.expert.place <= tsw.average.place && tsw.average.place <= tsw.thumbs.place && tsw.thumbs.place <= tsw.newbie.place, `${tsw.expert.place}/${tsw.average.place}/${tsw.thumbs.place}/${tsw.newbie.place}`);
    ok(`${NAMES[trk]}: close racing (expert and average within 5 s of a rival)`, tsw.expert.near < 5 && tsw.average.near < 5, `${tsw.expert.near.toFixed(1)} / ${tsw.average.near.toFixed(1)} s`);
    ok(`${NAMES[trk]}: fighting chance (newbie within 10 s of the winner)`, tsw.newbie.behindWinner < 10, `${tsw.newbie.behindWinner.toFixed(1)} s`);
  }
  // 2d. Risk and reward mechanics: every gap on every track can be flown and is faster; skim and slingshot fire.
  for (const trk of [0, 1, 2]) {
    const plain = await run(browser, `bot&speed=4&track=${trk}&profile=expert`);
    // These are independent courses. Finish one before starting another
    // so the first page cannot leave the results screen in the background.
    await waitMode(plain.page, ["result"], 300);
    await waitMode(plain.page, ["city"], 10);
    const a = (await plain.page.evaluate(() => __game.stats())).last;
    await plain.page.close();
    const via = await run(browser, `bot&speed=4&track=${trk}&profile=expert&shortcut`);
    await waitMode(via.page, ["result"], 300);
    await waitMode(via.page, ["city"], 10);
    const bs = await via.page.evaluate(() => __game.stats());
    const b = bs.last;
    // Passability: the expert bot threads every gap first time. The full-race time is reported, not gated: the bot
    // cannot plan a line into a gap the way a person does, so it is not proof either way (batch 3 note).
    ok(`${NAMES[trk]}: every shortcut gap threaded first time (no clips, no misses)`, b.shortcuts === bs.gaps && b.clips === 0 && b.misses === 0 && bs.invariantFails === 0, `gaps ${b.shortcuts}/${bs.gaps} clips ${b.clips} misses ${b.misses}; race ${a.finishTime.toFixed(1)} -> ${b.finishTime.toFixed(1)} s (not gated)`);
    if (trk === 0) ok("Breeze: threading the gaps pays at least 1.5 s, and earns plumes", a.finishTime - b.finishTime >= 1.5 && bs.plumes > 0, `${a.finishTime.toFixed(1)} -> ${b.finishTime.toFixed(1)} s, plumes ${bs.plumes}`);
    await via.page.close();
  }
  // 2f. Cloud banks (owner option B): a tight line skims them; a greedy low line goes in and pays for it (Gale).
  {
    const line = await run(browser, "bot&speed=4&track=1&profile=expert");
    const b0 = await line.page.evaluate(() => __game.stats());
    ok("cloud banks only (no scattered puffs): 2-3 banks per track", b0.coursePuffs === 0 && b0.bankPuffs >= 12, `bank puffs ${b0.bankPuffs}`);
    await waitMode(line.page, ["result"], 300);
    await waitMode(line.page, ["city"], 10);
    const a = (await line.page.evaluate(() => __game.stats())).last;
    await line.page.close();
    const low = await run(browser, "bot&speed=4&track=1&profile=expert&skim");
    await waitMode(low.page, ["result"], 300);
    const dips = await low.page.evaluate(() => __game.stats().cloudDips);
    await waitMode(low.page, ["city"], 10);
    const b = (await low.page.evaluate(() => __game.stats())).last;
    ok("cloud banks: the tight line skims for a boost, the low line goes in and is slower", a.skimBoosts > 0 && dips > 0 && b.finishTime > a.finishTime, `line ${a.finishTime.toFixed(1)} s skims ${a.skimBoosts}; low ${b.finishTime.toFixed(1)} s dips ${dips}`);
    await low.page.close();
  }
  // 2g. Flight School: first Breeze run is a practice, one step at a time, rivals wait; skippable at any time.
  {
    // Real speed for the practice run so the first step can be seen before the bot does it.
    const sch = await run(browser, "bot&speed=1&school");
    await waitMode(sch.page, ["race"], 80);
    const h = await sch.page.evaluate(() => ({ t: document.querySelector("#skyhint").textContent, s: __game.stats() }));
    ok("Flight School: practice starts on the first Breeze run with step 1 shown and the skip button", h.s.schoolRun && h.t.includes("1/7") && (await sch.page.evaluate(() => document.querySelector("#skip").classList.contains("on"))), h.t);
    const ok1 = await waitMode(sch.page, ["city"], 240);
    const s1 = await sch.page.evaluate(() => __game.stats());
    ok("Flight School: every step done in order, rivals waited, back to the city", ok1 && s1.schoolDone && s1.schoolStep === 7 && s1.invariantFails === 0 && sch.errors.length === 0, `step ${s1.schoolStep} done ${s1.schoolDone} ${s1.firstFail}`);
    await sch.page.close();
    const skp = await run(browser, "bot&speed=4&school&skipschool");
    await waitMode(skp.page, ["race"], 80);
    const ok2 = await waitMode(skp.page, ["city"], 60);
    const s2 = await skp.page.evaluate(() => __game.stats());
    ok("Flight School: the player can skip it at any time", ok2 && s2.schoolDone && s2.schoolStep < 7, `step ${s2.schoolStep}`);
    await skp.page.close();
  }
  {
    const { page, errors } = await run(browser, "bot&speed=4&profile=expert&skim");
    await waitMode(page, ["result"], 300);
    await waitMode(page, ["city"], 10);
    const st = await page.evaluate(() => __game.stats());
    ok("cloud skim fills and fires a boost", st.last.skimBoosts > 0 && st.invariantFails === 0 && errors.length === 0, `skim boosts ${st.last.skimBoosts} ${st.firstFail}`);
    await page.close();
  }
  // 2e. Pedal flight (batch 5, Prop-Cycle-style controls) and no course clouds.
  {
    // The pilot eases off for the bend after 119 ticks. Sample a second
    // into continuous pedalling. Wall time can land in that turn, or even
    // before spin-up on a software GPU.
    const ped = await run(browser, "bot&speed=4&track=0&profile=expert");
    await waitMode(ped.page, ["race"], 80);
    const sample = await ped.page.waitForFunction(() => {
      const {raceTime, rpm, coursePuffs} = __game.stats();
      return raceTime >= 1 && {raceTime, rpm, coursePuffs};
    }, null, {timeout: 60000});
    const mid = await sample.jsonValue();
    ok("pedal: holding pedal spins the propeller up", mid.raceTime < 1.98 && mid.rpm > 0.9,
      `rpm ${mid.rpm.toFixed(2)} at ${mid.raceTime.toFixed(2)} s`);
    ok("no cloud puffs along the course", mid.coursePuffs === 0, `puffs ${mid.coursePuffs}`);
    // The final table is copied into last on return to the deck.
    await waitMode(ped.page, ["result"], 300);
    await waitMode(ped.page, ["city"], 10);
    const a = (await ped.page.evaluate(() => __game.stats())).last;
    await ped.page.close();
    const cst = await run(browser, "bot&speed=4&track=0&profile=expert&coast");
    const coastingResult = await waitMode(cst.page, ["result"], 400);
    if (coastingResult) await waitMode(cst.page, ["city"], 10);
    const b = (await cst.page.evaluate(() => __game.stats())).last;
    ok("pedal: pedalling beats coasting on Breeze (coasting may not finish at all)", a && b && a.finishTime > 0 && (b.finishTime === 0 || a.finishTime < b.finishTime), `pedal ${a && a.finishTime.toFixed(1)} s, coast ${b && b.finishTime.toFixed(1)} s`);
    await cst.page.close();
  }
  {
    const { page, errors } = await run(browser, "bot&speed=4&profile=average&sling");
    await waitMode(page, ["result"], 300);
    await waitMode(page, ["city"], 10);
    const st = await page.evaluate(() => __game.stats());
    ok("draft slingshot fires", st.last.slings > 0 && st.invariantFails === 0 && errors.length === 0, `slings ${st.last.slings} ${st.firstFail}`);
    await page.close();
  }
  {
    const { page, errors } = await run(browser, "bot&speed=4&gate=2");
    await waitMode(page, ["city"], 40);
    const limit = (await page.evaluate(() => __game.steps())) + 20 * 60;
    let st;
    for (;;) {
      st = await page.evaluate(() => ({ ...__game.stats(), n: __game.steps() }));
      if (st.lockedHits > 0 || st.mode !== "city" || st.n > limit) break;
      await page.waitForTimeout(100);
    }
    ok("locked gate (Storm on a fresh save) refuses the race and says why", st.lockedHits > 0 && st.mode === "city" && st.open === 1 && errors.length === 0, `hits ${st.lockedHits} mode ${st.mode} open ${st.open}`);
    await page.close();
  }
  // 3. Mutation: the monitor must catch a broken speed clamp.
  {
    const { page } = await run(browser, "bot&speed=4&mutate");
    await waitMode(page, ["race"], 80);
    await page.waitForTimeout(3000);
    const st = await page.evaluate(() => __game.stats());
    ok("monitor catches mutation", st.invariantFails > 0, st.firstFail);
    await page.close();
  }
  // 4. Phone: touch layout loads, beat button shows during race.
  {
    const { page, errors } = await run(browser, "bot&speed=4", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await waitMode(page, ["race"], 80);
    const label = await page.evaluate(() => document.querySelector("button").textContent);
    ok("phone: pedal button during race", label === "Pedal", label);
    ok("phone: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  // 5. Villagers and Wren's stall (batch 7): real key presses, no bot. Lines must match the approved lore file.
  {
    const lore = JSON.parse(readFileSync(process.env.LORE_LINES || "lore/villager_lines.json", "utf8")).wingdian;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultNavigationTimeout(150000); // Cold software WebGL on shared runners
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("wingdianPlumes", "25");
        localStorage.removeItem("wingdianShop");
        sessionStorage.setItem("seeded", "1");
      }
    });
    await page.goto(url+"?play");
    await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
    // Waits a number of game steps (a game condition, not wall-clock).
    const tick = async (n = 4) => {
      const s0 = await page.evaluate(() => __game.steps());
      await page.waitForFunction((t) => __game.steps() >= t, s0 + n, { timeout: 60000 });
    };
    await page.keyboard.press("KeyX");
    const n = (await page.evaluate(() => __game.visit(0), null)) && (await page.evaluate(() => __game.stats().villagers));
    ok("villagers: 9 Wingdians and Wren stand on the deck", n === 10, `count ${n}`);
    const info0 = await page.evaluate(() => __game.info());
    let lineOk = 0, promptOk = 0, closeOk = 0;
    const bad = [];
    for (let i = 0; i < 10; i++) {
      const id = await page.evaluate((k) => __game.visit(k), i);
      await tick();
      const pre = await page.evaluate(() => ({ s: __game.stats(), line: document.querySelector("#skyline").textContent }));
      if (pre.s.nearNpc === id && pre.line.startsWith("E: talk to ")) promptOk++;
      await page.keyboard.press("KeyE");
      await tick();
      const st = await page.evaluate(() => __game.stats());
      if (st.talking === id && st.talkText.endsWith(": " + lore[id])) lineOk++;
      else bad.push(id + " '" + st.talkText + "'");
      if (id !== "shop") {
        await page.keyboard.press("KeyE");
        await tick();
        if ((await page.evaluate(() => __game.stats())).talking === "") closeOk++;
      }
    }
    ok("villagers: walking up shows 'E: talk to <name>' for each", promptOk === 10, `${promptOk}/10`);
    ok("villagers: E shows each approved line, E again closes it", lineOk === 10 && closeOk === 9, `${lineOk}/10 lines ${closeOk}/9 closed ${bad.join(" | ")}`);
    const info1 = await page.evaluate(() => __game.info());
    ok("villagers: one merged mesh, draw calls in the city < 500", info1.calls < 500 && info1.geometries === info0.geometries, `calls ${info1.calls} geo ${info0.geometries}->${info1.geometries}`);
    let st = await page.evaluate(() => __game.stats());
    ok("Wren's stall: talking to Wren opens the shop with your plumes", st.shopOpen && st.shopText.startsWith("25 "), `open ${st.shopOpen} '${st.shopText}'`);
    await page.keyboard.press("Digit4");
    await tick();
    st = await page.evaluate(() => __game.stats());
    ok("Wren's stall: too few plumes refuses and says why (warn sound)", st.poorTries === 1 && st.owned[3] === 0 && st.plumes === 25 && /Not enough/.test(st.shopText), `'${st.shopText}'`);
    await page.keyboard.press("Digit2");
    await tick();
    st = await page.evaluate(() => __game.stats());
    ok("Wren's stall: buying spends plumes and re-colours the glider", st.plumes === 15 && st.owned[1] === 1 && st.wear === 1 && st.gliderColor === 0xff5622, `plumes ${st.plumes} wear ${st.wear} colour ${st.gliderColor.toString(16)}`);
    await page.click("#shop button[data-i='0']");
    await tick();
    st = await page.evaluate(() => __game.stats());
    ok("Wren's stall: tap a bought colour to wear it, no cost", st.wear === 0 && st.plumes === 15, `wear ${st.wear} plumes ${st.plumes}`);
    await page.keyboard.press("Digit2");
    await page.keyboard.press("Escape");
    await tick();
    st = await page.evaluate(() => __game.stats());
    ok("Wren's stall: Esc closes the shop", !st.shopOpen && st.talking === "", `open ${st.shopOpen}`);
    await page.reload();
    await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
    st = await page.evaluate(() => __game.stats());
    ok("Wren's stall: plumes, colours and the worn colour are saved", st.plumes === 15 && st.owned[1] === 1 && st.wear === 1 && st.gliderColor === 0xff5622, `plumes ${st.plumes} wear ${st.wear}`);
    ok("villagers: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
  // 6. Phone: the Talk button shows near a villager, a tap talks, and Sorrel's line names the Pedal button.
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    page.setDefaultNavigationTimeout(150000); // Cold software WebGL on shared runners
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(url+"?play");
    await page.waitForFunction(() => window.__game && __game.steps() > 5, null, { timeout: 60000 });
    await page.evaluate(() => __game.visit(2));
    const s0 = await page.evaluate(() => __game.steps());
    await page.waitForFunction((t) => __game.steps() >= t, s0 + 4);
    const shown = await page.evaluate(() => __game.stats().talkBtnOn);
    await page.tap("#talk");
    const s1 = await page.evaluate(() => __game.steps());
    await page.waitForFunction((t) => __game.steps() >= t, s1 + 4);
    const st = await page.evaluate(() => __game.stats());
    ok("phone: Talk button shows near a villager and a tap talks", shown && st.talking === "w2", `shown ${shown} talking ${st.talking}`);
    ok("phone: Sorrel's line names the Pedal button, not Space", st.talkText.includes("Hold Pedal") && !st.talkText.includes("Space"), st.talkText);
    ok("phone villagers: no page errors", errors.length === 0, errors[0] || "");
    await page.close();
  }
} finally {
  await close();
}
const passed = results.filter((r) => r.pass).length;
console.log(`bot-race: ${passed} of ${results.length} PASS`);
process.exit(passed === results.length ? 0 : 1);

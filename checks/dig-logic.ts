// Node check of the dig rules and auto charts (no browser). Run: node --experimental-strip-types checks/dig-logic.ts
import { MOLE } from "../src/moleconfig.ts";
import { autoChart, createDig, HIT, MISSED, HELD } from "../src/dig.ts";
let fails = 0;
const ok = (name: string, pass: boolean, detail = "") => {
  if (!pass) fails++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name} ${detail}`);
};
const rules = (lv: number) => ({
  bpm: MOLE.song.bpm, firstBeat: MOLE.song.firstBeat, perfect: MOLE.levels[lv].perfect,
  good: MOLE.levels[lv].good, holdLeeway: MOLE.judge.holdLeeway, score: MOLE.score,
});
const beat = 60 / MOLE.song.bpm;
const counts: number[] = [];
for (let lv = 0; lv < 3; lv++) {
  const ch = autoChart(lv, MOLE.chart);
  counts.push(ch.notes.length);
  const last = Math.max(...ch.notes.map((n) => n[0] + n[2]));
  ok(`L${lv} chart inside the song`, ch.notes.every((n) => n[0] >= MOLE.chart.firstBeat) && MOLE.song.firstBeat + last * beat < MOLE.song.length - 2, `last beat ${last}`);
  const gaps = ch.notes.map((n, i, a) => (i ? n[0] - a[i - 1][0] : 9)).filter((g) => g === 0);
  ok(`L${lv} no two notes on one beat`, gaps.length === 0);
  // Perfect player.
  const d = createDig(rules(lv));
  d.load(ch);
  for (let i = 0; i < d.count(); i++) {
    const t = d.noteTime(i);
    d.update(t - 0.001);
    d.press(d.noteLane(i), t);
  }
  for (let t = 0; t < MOLE.song.length + 2; t += 1 / 60) {
    for (let i = 0; i < d.count(); i++) if (d.noteState(i) === 3 && t >= d.noteEnd(i)) d.release(d.noteLane(i), t);
    d.update(t);
  }
  const st = d.stats;
  ok(`L${lv} perfect run: all perfect, grade S`, st.perfects === d.count() && d.accuracy() >= 0.95, `${st.perfects}/${d.count()}`);
  ok(`L${lv} perfect run: streak and mult cap`, st.bestStreak === d.count() && st.mult <= MOLE.score.maxMult);
  // Idle player: every note missed, never negative.
  const e = createDig(rules(lv));
  e.load(ch);
  e.update(999);
  ok(`L${lv} idle run: all missed, score 0, stamina >= 0`, e.stats.misses === e.count() && e.stats.score === 0 && e.stats.stamina >= 0);
}
ok("density ladder Easy < Medium < Hard", counts[0] < counts[1] && counts[1] < counts[2], counts.join(" < "));
ok("Easy is gentle (under 0.6 notes per second)", counts[0] / MOLE.song.length < 0.6, (counts[0] / MOLE.song.length).toFixed(2));
// Window edges and nearest-note rule.
{
  const d = createDig(rules(2));
  d.load({ title: "t", notes: [[10, 0, 0], [11, 0, 0], [12, 1, 2]] });
  const t0 = d.noteTime(0), g = MOLE.levels[2].good;
  ok("press just outside good = stumble", d.press(0, t0 - g - 0.005) === 4);
  ok("press inside good = hit", d.press(0, t0 + g - 0.005) === 2);
  ok("wrong lane = stumble", d.press(1, d.noteTime(1)) === 4);
  ok("nearest note in lane wins", d.press(0, d.noteTime(1) - 0.02) === 1 && d.noteState(1) === HIT);
  d.press(1, d.noteTime(2));
  d.release(1, d.noteTime(2) + beat);
  ok("early hold release breaks it", d.noteState(2) === 5 && d.stats.holdsBroken === 1);
  d.update(99);
  ok("every note judged once", d.stats.judged === 3, `judged ${d.stats.judged}`);
}
// Hold kept to the end, brew and stamina.
{
  const d = createDig(rules(1));
  d.load({ title: "t", notes: [[10, 1, 2], [14, 1, 0], [15, 1, 0], [16, 1, 0], [17, 1, 0], [18, 0, 0]] });
  d.press(1, d.noteTime(0));
  d.update(d.noteEnd(0) + 0.01);
  ok("hold kept to the end finishes", d.noteState(0) === HELD);
  for (let i = 1; i < 5; i++) d.press(1, d.noteTime(i));
  ok("5 perfect drinks (hold + 4 taps) fill 5/8 of the Brew", Math.abs(d.stats.brew - 0.625) < 1e-9, String(d.stats.brew));
  ok("pour works at half", d.pour(d.noteTime(4) + 0.05));
  const before = d.stats.depth;
  d.press(0, d.noteTime(5));
  ok("Brew doubles the dig", Math.abs(d.stats.depth - before - 2 * MOLE.score.depthPerDig) < 1e-9);
  d.update(999);
  ok("Brew runs out", !d.stats.brewOn && d.stats.brew === 0);
}
{
  const d = createDig(rules(1));
  d.load({ title: "t", notes: [[10, 1, 0], [11, 1, 0], [12, 0, 0]] });
  d.update(d.noteTime(1) + 0.2);
  ok("missed drinks drain stamina", Math.abs(d.stats.stamina - (1 - 2 * MOLE.score.staminaMiss)) < 1e-9 && d.noteState(0) === MISSED);
  d.press(0, d.noteTime(2));
  const p = MOLE.score.staminaFloor + (1 - MOLE.score.staminaFloor) * 0.7;
  ok("low stamina weakens digs", Math.abs(d.stats.depth - MOLE.score.depthPerDig * p) < 1e-9);
}
// Easy: a good drink fills half a perfect's Brew; other levels only perfects (batch 4 fairness fix).
{
  const sc = { ...MOLE.score, brewGoodShare: MOLE.levels[0].brewGood };
  const d = createDig({ ...rules(0), score: sc });
  d.load({ title: "t", notes: [[10, 1, 0]] });
  d.press(1, d.noteTime(0) + (MOLE.levels[0].perfect + MOLE.levels[0].good) / 2);
  ok("Easy: a good drink fills Brew by levels[0].brewGood of a perfect", MOLE.levels[0].brewGood > 0 && Math.abs(d.stats.brew - MOLE.score.brewPerPerfect * MOLE.levels[0].brewGood) < 1e-9, `${d.stats.brew}`);
  ok("Medium/Hard: good drinks fill no Brew", MOLE.levels[1].brewGood === 0 && MOLE.levels[2].brewGood === 0);
}
// Batch 5 risk and reward: full Brew pours x3, misses spill a held bar, gold carts pay or cost.
{
  const S = MOLE.score;
  const d = createDig(rules(0));
  d.load({ title: "t", notes: [[10, 0, 0], [12, 0, 0]] });
  d.stats.brew = 1;
  d.pour(d.noteTime(0) - 0.1);
  ok("full Brew pours the full multiplier", d.stats.brewX === S.brewFullMult);
  d.press(0, d.noteTime(0));
  ok("full Brew digs x3", Math.abs(d.stats.depth - S.depthPerDig * S.brewFullMult) < 1e-9, `${d.stats.depth}`);
  const h = createDig(rules(0));
  h.load({ title: "t", notes: [[10, 0, 0], [12, 0, 0]] });
  h.stats.brew = 0.75;
  h.pour(h.noteTime(0) - 5);
  h.stats.brewOn = false;
  h.stats.brew = 0.75;
  h.update(h.noteTime(0) + 0.5);
  ok("a miss while holding a ready Brew spills some", Math.abs(h.stats.brew - (0.75 - S.brewSpill)) < 1e-9 && h.stats.spills === 1, `${h.stats.brew}`);
  // Float rounding must never push a fresh full pour over 1 (run10: 1.0000000000000002).
  let maxBrew = 0;
  for (let k = 0; k < 200; k++) {
    const f = createDig(rules(1));
    f.load({ title: "t", notes: [[10, 0, 0]] });
    f.stats.brew = 1;
    const t0 = 3.1 + k * 0.0371;
    f.pour(t0);
    f.update(t0);
    maxBrew = Math.max(maxBrew, f.stats.brew);
  }
  ok("Brew stays at or under 1 right after a full pour", maxBrew <= 1, `${maxBrew}`);
  const half = createDig(rules(0));
  half.load({ title: "t", notes: [[10, 0, 0]] });
  half.stats.brew = 0.5;
  half.pour(0);
  ok("half Brew pours x2", half.stats.brewX === 2);
  const lo = createDig(rules(0));
  lo.load({ title: "t", notes: [[10, 0, 0]] });
  lo.stats.brew = 0.3;
  lo.update(lo.noteTime(0) + 0.5);
  ok("below half a miss spills nothing", lo.stats.brew === 0.3 && lo.stats.spills === 0);
  const g = createDig(rules(0));
  g.load({ title: "t", notes: [[10, 0, 0, 1], [12, 0, 0, 1]] });
  g.press(0, g.noteTime(0));
  g.update(g.noteTime(1) + 0.5);
  ok("gold cart: perfect pays ore", g.stats.golds === 1 && g.stats.goldOre === S.goldOre);
  ok("gold cart: a miss costs stamina", g.stats.goldMisses === 1 && Math.abs(g.stats.stamina - (1 - S.staminaDig - S.goldMissStamina)) < 1e-9, `${g.stats.stamina}`);
  const gc = [0, 1, 2].map((lv) => autoChart(lv, MOLE.chart).notes.filter((x) => x[3]).length);
  ok("gold carts in every chart (Easy fewest)", gc[0] > 0 && gc[0] <= gc[1] && gc[1] <= gc[2], gc.join("/"));
  const offBeat = [0, 1, 2].every((lv) => autoChart(lv, MOLE.chart).notes.filter((x) => x[3]).every((x) => x[0] % 1 === 0.5));
  ok("gold carts sit on off-beats", offBeat);
  const clash = [0, 1, 2].some((lv) => { const n = autoChart(lv, MOLE.chart).notes; return n.some((a, i) => n.some((b, j) => i !== j && a[1] === b[1] && Math.abs(a[0] - b[0]) < 0.5)); });
  ok("no two notes in one lane closer than half a beat", !clash);
}
// Village config: every villager has an id, a name and at least one line; ids are unique; the shop
// panel has three rows; every item names a real score rule; every string id the lore file can use exists.
{
  const V = MOLE.village;
  const ids = V.npcs.map((n) => n.id);
  ok("village: ids unique, shop id separate", new Set(ids).size === ids.length && !ids.includes(V.shop.id));
  ok("village: every villager has a name and lines", V.npcs.every((n) => n.name.length > 0 && n.lines.length > 0 && n.lines.every((l) => l.length > 0)));
  ok("village: shop has three items with prices", V.items.length === 3 && V.items.every((it) => it.price > 0 && it.stat in MOLE.score));
  const ledges = MOLE.cavern.ledges;
  ok("village: every villager stands on a ledge", V.npcs.every((n) => ledges.some(([x, z, r]) => Math.hypot(n.at[0] - x, n.at[1] - z) <= r - 0.5)));
}
console.log(`dig-logic: ${fails ? "FAIL " + fails : "PASS"} (notes per level ${counts.join("/")})`);
process.exit(fails ? 1 : 0);

// Molepeople dig: note-highway rules with no three.js, DOM or audio, so checks can run it in Node.
// All arrays are made once per chart load; pressing, releasing and updating allocate nothing.

export interface Chart {
  title: string;
  // Notes as [beat, lane, holdBeats, gold?]. lane 0 = DIG, 1 = DRINK. holdBeats 0 = tap. gold 1 = gold cart.
  notes: ([number, number, number] | [number, number, number, number])[];
}
export interface DigRules {
  bpm: number;
  firstBeat: number;
  perfect: number;
  good: number;
  holdLeeway: number;
  score: {
    perfect: number;
    good: number;
    holdPerBeat: number;
    streakStep: number;
    maxMult: number;
    brewPerPerfect: number;
    brewGoodShare: number;
    brewFullMult: number;
    brewSpill: number;
    goldOre: number;
    goldMissStamina: number;
    brewMin: number;
    brewBeats: number;
    staminaStart: number;
    staminaDrink: number;
    staminaMiss: number;
    staminaDig: number;
    staminaFloor: number;
    depthPerDig: number;
    goodShare: number;
  };
}
// Note states.
export const PENDING = 0,
  HIT = 1,
  MISSED = 2,
  HOLDING = 3,
  HELD = 4,
  BROKEN = 5;
// Judgements reported to the view (last event).
export const J_NONE = 0,
  J_PERFECT = 1,
  J_GOOD = 2,
  J_MISS = 3,
  J_STUMBLE = 4;

export function createDig(rules: DigRules) {
  const S = rules.score;
  const beatLen = 60 / rules.bpm;
  let n = 0;
  let time = new Float64Array(0),
    end = new Float64Array(0),
    lane = new Uint8Array(0),
    state = new Uint8Array(0),
    gold = new Uint8Array(0),
    holdBeats = new Float64Array(0);
  const st = {
    score: 0,
    streak: 0,
    bestStreak: 0,
    mult: 1,
    perfects: 0,
    goods: 0,
    misses: 0,
    stumbles: 0,
    holdsDone: 0,
    holdsBroken: 0,
    depth: 0,
    stamina: S.staminaStart,
    brew: 0,
    brewOn: false,
    brewUntil: 0,
    // Brew multiplier while poured: x2 from a part-full bar, brewFullMult from a full one.
    brewX: 2,
    // Brew lost to misses while the bar was held at half or more.
    spills: 0,
    // Gold carts: perfect hits, misses, and the ore they paid.
    golds: 0,
    goldMisses: 0,
    goldOre: 0,
    judged: 0,
    // Last event for the view: judgement, lane, time.
    lastJ: J_NONE,
    lastLane: 0,
    lastT: -1,
    // Counts every event so the view can tell a new one from an old one.
    events: 0,
    digHits: 0,
    drinkHits: 0,
  };
  let windowPerfect = rules.perfect,
    windowGood = rules.good,
    // First note not yet past its window: updates start here, so they never scan the whole song.
    head = 0;

  function load(chart: Chart) {
    n = chart.notes.length;
    time = new Float64Array(n);
    end = new Float64Array(n);
    lane = new Uint8Array(n);
    state = new Uint8Array(n);
    gold = new Uint8Array(n);
    holdBeats = new Float64Array(n);
    const sorted = chart.notes.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (let i = 0; i < n; i++) {
      const [b, l, h] = sorted[i];
      gold[i] = sorted[i][3] ? 1 : 0;
      time[i] = rules.firstBeat + b * beatLen;
      holdBeats[i] = h > 0 ? h : 0;
      end[i] = time[i] + holdBeats[i] * beatLen;
      lane[i] = l ? 1 : 0;
    }
    reset();
  }
  function reset() {
    state.fill(PENDING);
    head = 0;
    st.score = st.streak = st.bestStreak = 0;
    st.mult = 1;
    st.perfects = st.goods = st.misses = st.stumbles = 0;
    st.holdsDone = st.holdsBroken = 0;
    st.depth = 0;
    st.stamina = S.staminaStart;
    st.brew = 0;
    st.brewOn = false;
    st.brewUntil = 0;
    st.brewX = 2;
    st.spills = st.golds = st.goldMisses = st.goldOre = 0;
    st.judged = 0;
    st.lastJ = J_NONE;
    st.lastT = -1;
    st.events = 0;
    st.digHits = st.drinkHits = 0;
  }
  function setWindows(perfect: number, good: number) {
    windowPerfect = perfect;
    windowGood = good;
  }
  function event(j: number, l: number, t: number) {
    st.lastJ = j;
    st.lastLane = l;
    st.lastT = t;
    st.events++;
  }
  function breakStreak() {
    st.streak = 0;
    st.mult = 1;
  }
  function boost(t: number) {
    return st.brewOn && t < st.brewUntil ? st.brewX : 1;
  }
  // A press in a lane at song time t (seconds, from the input's own time stamp).
  // It belongs to the nearest pending note in that lane; outside the good window it is a stumble.
  function press(l: number, t: number) {
    let best = -1,
      bestD = 1e9;
    for (let i = head; i < n; i++) {
      if (time[i] - t > windowGood) break;
      if (lane[i] !== l || state[i] !== PENDING) continue;
      const d = Math.abs(time[i] - t);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0 || bestD > windowGood) {
      st.stumbles++;
      breakStreak();
      event(J_STUMBLE, l, t);
      return J_STUMBLE;
    }
    const perfect = bestD <= windowPerfect;
    state[best] = holdBeats[best] > 0 ? HOLDING : HIT;
    st.judged++;
    st.streak++;
    if (st.streak > st.bestStreak) st.bestStreak = st.streak;
    st.mult = Math.min(S.maxMult, 1 + Math.floor(st.streak / S.streakStep));
    const x = boost(t);
    st.score += (perfect ? S.perfect : S.good) * st.mult * x;
    if (perfect) st.perfects++;
    else st.goods++;
    if (perfect && gold[best]) {
      st.golds++;
      st.goldOre += S.goldOre;
    }
    if (l === 1) {
      st.drinkHits++;
      st.stamina = Math.min(1, st.stamina + S.staminaDrink);
      if (!st.brewOn) st.brew = Math.min(1, st.brew + S.brewPerPerfect * (perfect ? 1 : S.brewGoodShare));
    } else {
      st.digHits++;
      const power = S.staminaFloor + (1 - S.staminaFloor) * st.stamina;
      st.depth += S.depthPerDig * power * (perfect ? 1 : S.goodShare) * x;
      st.stamina = Math.max(0, st.stamina - S.staminaDig);
    }
    event(perfect ? J_PERFECT : J_GOOD, l, t);
    return perfect ? J_PERFECT : J_GOOD;
  }
  // Releasing a lane at song time t finishes or breaks a hold in that lane.
  function release(l: number, t: number) {
    for (let i = head; i < n; i++) {
      if (time[i] > t) break;
      if (lane[i] !== l || state[i] !== HOLDING) continue;
      if (t >= end[i] - rules.holdLeeway) finishHold(i, end[i]);
      else {
        state[i] = BROKEN;
        st.holdsBroken++;
        st.score += Math.floor(((t - time[i]) / beatLen) * S.holdPerBeat) * st.mult;
      }
    }
  }
  function finishHold(i: number, t: number) {
    state[i] = HELD;
    st.holdsDone++;
    st.score += Math.round(holdBeats[i] * S.holdPerBeat) * st.mult * boost(t);
  }
  // Pour the Brew meter (Space). Returns true if it was poured. A full bar pours the bigger multiplier.
  function pour(t: number) {
    if (st.brewOn || st.brew < S.brewMin) return false;
    st.brewOn = true;
    st.brewX = st.brew >= 1 - 1e-9 ? S.brewFullMult : 2;
    st.brewUntil = t + st.brew * S.brewBeats * beatLen;
    return true;
  }
  // Advance to song time t: notes past their window are missed, holds that reach their end finish,
  // and the Brew meter drains while poured.
  function update(t: number) {
    for (let i = head; i < n; i++) {
      if (time[i] + windowGood >= t) break;
      if (state[i] === PENDING) {
        state[i] = MISSED;
        st.judged++;
        st.misses++;
        breakStreak();
        if (lane[i] === 1) st.stamina = Math.max(0, st.stamina - S.staminaMiss);
        if (gold[i]) {
          st.goldMisses++;
          st.stamina = Math.max(0, st.stamina - S.goldMissStamina);
        }
        // Holding a ready Brew is a gamble: a miss spills part of it.
        if (!st.brewOn && st.brew >= S.brewMin) {
          st.brew = Math.max(0, st.brew - S.brewSpill);
          st.spills++;
        }
        event(J_MISS, lane[i], time[i]);
      } else if (state[i] === HOLDING && t >= end[i]) finishHold(i, end[i]);
      if (state[i] !== HOLDING && i === head) head++;
    }
    if (st.brewOn) {
      if (t >= st.brewUntil) {
        st.brewOn = false;
        st.brew = 0;
      } else st.brew = Math.min(1, (st.brewUntil - t) / (S.brewBeats * beatLen));
    }
  }
  function accuracy() {
    return n ? (st.perfects + 0.5 * st.goods) / n : 0;
  }
  return {
    load,
    reset,
    setWindows,
    press,
    release,
    pour,
    update,
    accuracy,
    stats: st,
    count: () => n,
    beatLen,
    noteTime: (i: number) => time[i],
    noteEnd: (i: number) => end[i],
    noteLane: (i: number) => lane[i],
    noteState: (i: number) => state[i],
    noteGold: (i: number) => gold[i],
    head: () => head,
  };
}

export interface ChartShape {
  onset: string;
  firstBeat: number;
  lastBeat: number;
  phrase: number;
  restEvery: number;
  extraMedium: number;
  extraHard: number;
  halfHard: number;
}
// Auto chart (Guitar Hero style ladder): every level shares one backbone of "drink, drink, dig"
// phrases on the beat grid; Medium and Hard add notes where the singing hits hard (onset table).
// level 0 Easy, 1 Medium, 2 Hard. Lane 0 = DIG, 1 = DRINK.
export function autoChart(level: number, C: ChartShape): Chart {
  const notes: [number, number, number][] = [];
  // (gold carts are pushed through notes2, the same array typed with the optional gold flag)
  const s = (beat: number) => Number(C.onset[Math.round(beat * 2)] || 0);
  const notes2 = notes as ([number, number, number] | [number, number, number, number])[];
  const add = (beat: number, lane: number, hold = 0) => notes.push([beat, lane, hold]);
  // Gold carts sit on an off-beat after the phrase's notes: every 4th phrase on Easy, every 2nd above.
  const goldAt = (k: number) => k % C.restEvery === 2 || (level > 0 && k % C.restEvery === 0);
  const goldOff = [3.5, 3.5, 7.5][level] ?? 3.5;
  let k = 0;
  for (let p = C.firstBeat; p + C.phrase <= C.lastBeat; p += C.phrase, k++) {
    if (k % C.restEvery === C.restEvery - 1) {
      // Dance break: the crew dances; Hard keeps one dig on a strong hit.
      if (level === 2 && s(p + 3) >= C.extraHard) add(p + 3, 0);
      continue;
    }
    // Two phrase shapes alternate so the chorus is read, not memorised:
    // A = drink, drink, dig  /  B = dig, drink, dig.
    const B = k % 2 === 1;
    if (goldAt(k)) notes2.push([p + goldOff, 0, 0, 1]);
    if (level === 0) {
      add(p, B ? 0 : 1);
      add(p + 1, 1);
      add(p + 2, 0);
      continue;
    }
    add(p, B ? 0 : 1);
    add(p + 1, 1);
    if (level === 1) {
      add(p + 2, 0, 1);
      if (s(p + 4) >= C.extraMedium) add(p + 4, 1);
      add(p + 6, 0);
      continue;
    }
    add(p + 2, 0);
    add(p + 3, 0);
    add(p + 4, 0);
    if (s(p + 4.5) >= C.halfHard) add(p + 4.5, 1);
    if (s(p + 5) >= C.extraHard) add(p + 5, 1);
    add(p + 6, 0, 1);
  }
  return { title: ["easy", "medium", "hard"][level] || "easy", notes: notes2 };
}

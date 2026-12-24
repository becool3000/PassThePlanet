// Which piece of music plays where. A place keeps its piece until the hero has
// been somewhere else for a few seconds. The story can take over, and the race,
// the dig and the core bring their own music, so everything here steps aside.
import type { Climate } from "./climate";

// Every file has the same loudness. The numbers are the exact length of a loop
// in seconds and how far a piece leans forward (1 is the usual level).
const pieces = {
  title: ["music/title.mp3", 91.4286, 1.2],
  headland: ["music/headland.mp3", 86.4, 1],
  sea: ["music/sea.mp3", 91.4286, 1],
  highlands: ["music/highlands.mp3", 91.4286, 1],
  copper: ["music/copper.mp3", 88.8889, 1],
  wood: ["music/wood.mp3", 90, 1],
  caldera: ["music/caldera.mp3", 93.913, 1],
  frost: ["music/frost.mp3", 87.2727, 1],
  starfall: ["music/starfall.mp3", 92.9032, 1],
  bells: ["music/bells.mp3", 87.2727, 1],
  isles: ["music/isles.mp3", 86.6667, 1],
  cave: ["music/cave.mp3", 88.4211, 1],
  city: ["music/cloud_city.mp3", 87.2727, 1],
  night: ["music/night.mp3", 96, 0.9],
  hollow: ["music/hollow.mp3", 85.7143, 0.9],
  battle: ["music/battle.mp3", 80, 1.12],
  homecoming: ["music/homecoming.mp3", 15, 1.3],
  bridge: ["music/bridge.mp3", 5.5, 1.2],
} as const satisfies Record<string, readonly [string, number, number]>;
type Piece = keyof typeof pieces;
const homes: Record<Climate, Piece> = {
  meadow: "headland",
  sea: "sea",
  highlands: "highlands",
  copper: "copper",
  forest: "wood",
  fire: "caldera",
  ice: "frost",
  star: "starfall",
  bells: "bells",
  picnic: "isles",
  whistle: "isles",
  morning: "isles",
};
// Seconds in a new place before its music comes in.
const patience = 3,
  // How quickly a piece gives way and comes in. About two thirds of a fade.
  easy = 0.9,
  gentle = 1.7,
  prompt = 0.3,
  // An untrimmed MP3 starts with this much of the encoder's silence.
  lead = 1105 / 44100;

let ctx: AudioContext | null = null,
  room: GainNode | null = null,
  out: GainNode | null = null;

// What the rest of the game has said.
let stage: "" | "title" | "film" = "",
  land: Piece | "" = "",
  within: Piece | "" = "",
  lent = 0,
  fighting = false,
  empty = false,
  below = false,
  dark = false,
  nightEnds = 0,
  seen = 0;

// What is happening here.
let playing: Piece | "" = "",
  next: Piece | "" = "",
  since = 0,
  turn = 0,
  soloEnds = 0,
  soloShare = 0,
  spokenEnds = 0,
  share = 1;
type Player = { name: Piece; source: AudioBufferSourceNode; gain: GainNode; from: number; at: number };
let current: Player | null = null;

const kept = new Map<Piece, AudioBuffer>(),
  coming = new Map<Piece, Promise<AudioBuffer | null>>(),
  left = new Map<Piece, { at: number; when: number }>();

// The two short pieces answer a moment on screen, so they stay once loaded. A
// long piece takes about 30 MB unpacked: keep the last three.
const brief = (name: Piece) => name === "homecoming" || name === "bridge";
function load(name: Piece) {
  const ready = kept.get(name);
  if (ready) {
    kept.delete(name);
    kept.set(name, ready);
    return Promise.resolve(ready);
  }
  let job = coming.get(name);
  if (!job) {
    job = fetchPiece(name).finally(() => coming.delete(name));
    coming.set(name, job);
  }
  return job;
}
async function fetchPiece(name: Piece) {
  if (!ctx) return null;
  try {
    const file = await fetch(pieces[name][0]);
    if (!file.ok) return null;
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
    kept.set(name, buffer);
    let long = 0;
    for (const key of kept.keys()) if (!brief(key)) long++;
    for (const key of kept.keys()) {
      if (long <= 3) break;
      if (brief(key) || key === name || key === current?.name) continue;
      kept.delete(key);
      long--;
    }
    return buffer;
  } catch {
    return null;
  }
}
// Fill the browser's cache, so a piece that must not be late is near.
function fetchAhead(name: Piece) {
  fetch(pieces[name][0])
    .then((r) => r.arrayBuffer())
    .catch(() => {});
}

function retire(fade: number) {
  const old = current;
  current = null;
  if (!old || !ctx) return;
  const now = ctx.currentTime,
    length = pieces[old.name][1];
  left.set(old.name, { at: (old.from + now - old.at) % length, when: now });
  old.gain.gain.setTargetAtTime(0, now, fade);
  old.source.onended = () => old.gain.disconnect();
  old.source.stop(now + fade * 7);
}
async function change(name: Piece | "") {
  const id = ++turn,
    fade = name === "battle" || within || lent || stage === "film" ? prompt : playing === "battle" ? gentle : easy;
  playing = name;
  if (!name) {
    retire(fade);
    return;
  }
  const buffer = await load(name);
  if (id !== turn || !ctx || !room) return;
  if (!buffer) {
    // Stay with the old piece, and ask again in a while.
    playing = current?.name ?? "";
    since = ctx.currentTime + 17;
    return;
  }
  retire(fade);
  const now = ctx.currentTime,
    [, length, level] = pieces[name],
    source = ctx.createBufferSource(),
    gain = ctx.createGain(),
    start = buffer.duration > length + 0.02 ? lead : 0,
    before = left.get(name),
    // Back again within a minute: carry on from there.
    from = before && name !== "battle" && now - before.when < 60 ? before.at : 0;
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = start;
  source.loopEnd = Math.min(buffer.duration, start + length);
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(level, now, from || name === "battle" ? fade : Math.min(fade, 0.5));
  source.connect(gain).connect(room);
  source.start(now, start + from);
  current = { name, source, gain, from, at: now };
  if (name === "hollow") {
    fetchAhead("battle");
    void load("bridge");
  } else if (name === "battle") void load("homecoming");
}
// A short piece over the top. The music of the place waits, or leans back.
async function solo(name: "homecoming" | "bridge", under: number, seconds: number) {
  if (!ctx || ctx.currentTime < soloEnds) return;
  const asked = ctx.currentTime;
  soloShare = under;
  soloEnds = asked + seconds;
  const buffer = await load(name);
  if (!buffer || !ctx || !out) {
    soloEnds = 0;
    return;
  }
  const now = ctx.currentTime,
    source = ctx.createBufferSource(),
    gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.value = pieces[name][2];
  source.connect(gain).connect(out);
  source.onended = () => gain.disconnect();
  // Loaded late: join in step with the picture.
  source.start(now, Math.max(0, now - asked - 0.1));
}

// Called once, on the first press.
export function openScore(ac: AudioContext, destination: AudioNode) {
  ctx = ac;
  out = ac.createGain();
  room = ac.createGain();
  out.connect(destination);
  room.connect(out);
  choose(false);
}

// @frame-begin
function choose(leaning: boolean) {
  if (!ctx || !room) return;
  const now = ctx.currentTime;
  let want: Piece | "" = land,
    wait = patience;
  if (lent || stage === "film") {
    want = "";
    wait = 0;
  } else if (stage === "title") {
    want = "title";
    wait = 0;
  } else if (within) {
    want = within;
    wait = 0;
  } else if (fighting) {
    want = "battle";
    wait = 0;
  } else if (empty) want = "hollow";
  if (want !== next) {
    next = want;
    since = now;
  }
  if (want !== playing && now - since >= (playing ? wait : 0)) void change(want);
  const level = Math.min(now < soloEnds ? soloShare : 1, now < spokenEnds ? 0.4 : 1, leaning && !within ? 0.7 : 1);
  if (level !== share) {
    // Out of the way at once for a solo, and back without hurry.
    room.gain.setTargetAtTime(level, now, level < share ? 0.35 : 0.9);
    share = level;
  }
}
// Every frame, with the climate under the hero, or null in the Journal, in a
// conversation and off the surface. Null holds the music and leans it back.
export function scoreFrame(place: Climate | null, day: number, depth: number) {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (place) {
    seen = now;
    below = depth > (below ? 0.3 : 1.2);
    // The nocturne plays through once a night. Then the places sing again.
    if (!dark && day < 0.05) {
      dark = true;
      nightEnds = now + pieces.night[1] + patience;
    } else if (dark && day > 0.35) dark = false;
    land = below ? "sea" : dark && now < nightEnds ? "night" : homes[place];
  }
  choose(!place && now - seen > 0.3);
}
export const score = {
  // A rift fight is on.
  battle(on: boolean) {
    fighting = on;
  },
  // The hero stands where the colour is gone.
  drained(on: boolean) {
    empty = on;
  },
  // A land sinks back into the planet. The music opens out after six seconds.
  homecoming() {
    void solo("homecoming", 0, 13.5);
  },
  // A bridge of light unrolls.
  bridge() {
    void solo("bridge", 0.35, 4.4);
  },
  // Somebody is speaking for this long, and the music leans back to listen.
  listen(seconds: number) {
    if (ctx) spokenEnds = ctx.currentTime + seconds;
  },
  // The cave and the cloud city are places of their own.
  inside(place: "cave" | "city" | "") {
    within = place;
  },
  // Somebody else has the music: 1 the race, 2 the core, 4 the dig, 8 the drum.
  lend(who: number, on: boolean) {
    lent = on ? lent | who : lent & ~who;
  },
};
// @frame-end

// The title, the film, or play. No frame runs behind the first two.
export function scoreStage(now: "" | "title" | "film") {
  stage = now;
  if (now === "title" && !ctx) fetchAhead("title");
  else choose(false);
}
export const scoreState = () => ({ playing, next, stage, land, within, lent, fighting, empty, share, loaded: [...kept.keys()] });

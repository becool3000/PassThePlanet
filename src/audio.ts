// Sky audio: one-shot tones, a 4-stem music loop and a wind loop, all rendered once offline after the first input.
// The music is leo's Tiny Throttle race loop (drums, bass, pad, lead stems), rendered the same way; no narrator voice.
import { CONFIG } from "./config";
import { undertow } from "./undertow";
import type { Climate } from "./climate";
import { fieldSound } from "./soundscape";
import { gemTone, shimmerDelay } from "./chime";
import { openScore, score, scoreFrame, scoreState } from "./score";

const S = CONFIG.sound,
  M = CONFIG.music;
const STEMS = ["drums", "bass", "pad", "lead"] as const;
const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Owner 2026-12-19: Globe Shakers GP songs with vocals removed ("music ok"): city and race.
const SONGS = [CONFIG.music.citySong, CONFIG.music.raceSong];
const songEl: HTMLAudioElement[] = [],
  songGain: GainNode[] = [],
  songTries: number[] = [];
let landscape: ReturnType<typeof fieldSound> | null = null;
let songFailed = false,
  track = 0,
  visits = 0,
  fresh = false,
  songQ = -1;
let ctx: AudioContext | null = null,
  master: GainNode | null = null,
  // Music bus: songs and stems go through it so the commentator can duck them.
  musicBus: GainNode | null = null,
  // All music, at the Music setting. It skips the compressor on the effects.
  musicOut: GainNode | null = null,
  voiceGain: GainNode | null = null,
  bed: GainNode | null = null,
  deepGain: GainNode | null = null,
  deepLast = 0,
  windGain: GainNode | null = null,
  windSrc: AudioBufferSourceNode | null = null,
  ready = false,
  musLast = -1,
  windLast = -1,
  bedOn = -1;
const bufs: Record<string, AudioBuffer> = {};
const stemGain: Record<string, GainNode> = {};
const stemSrc: AudioBufferSourceNode[] = [];

async function tone(hz: number, layer: number, len: number) {
  const off = new OfflineAudioContext(1, Math.ceil(44100 * len), 44100);
  for (const [f, g0] of [
    [hz, 1],
    [layer, 0.35],
  ]) {
    if (!f) continue;
    const o = off.createOscillator(),
      g = off.createGain();
    o.type = "triangle";
    o.frequency.value = f;
    g.gain.setValueAtTime(g0, 0);
    g.gain.exponentialRampToValueAtTime(0.001, len);
    o.connect(g).connect(off.destination);
    o.start();
  }
  return off.startRendering();
}

// One stem, all the same length so they loop together (structure from Tiny Throttle renderStem).
async function stem(kind: (typeof STEMS)[number]) {
  const sky = M.sky,
    chords = sky ? M.skyChords : M.chords,
    arp = sky ? M.skyArp : M.arp;
  const sr = 44100,
    beat = 60 / (sky ? M.skyBpm : M.bpm),
    bar = beat * 4,
    bars = chords.length,
    s16 = beat / 4;
  const oc = new OfflineAudioContext(1, Math.round(bar * bars * sr), sr),
    out = oc.createGain();
  out.connect(oc.destination);
  if (kind === "bass" || kind === "pad") {
    out.gain.setValueAtTime(1, 0);
    for (let k = 0; k < bars * 4; k++) {
      const t = k * beat;
      out.gain.setValueAtTime(sky ? 0.25 : 0.22, t + 0.004);
      out.gain.linearRampToValueAtTime(1, t + beat * 0.7);
    }
  }
  const note = (
    type: OscillatorType,
    f0: number,
    f1: number,
    t: number,
    len: number,
    gain: number,
    dest: AudioNode = out,
  ) => {
    const o = oc.createOscillator(),
      g = oc.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + len + 0.02);
  };
  if (kind === "drums") {
    for (let k = 0; k < bars * 4; k++) {
      const t = k * beat;
      note("sine", 150, 45, t, 0.16, 0.8);
      note("triangle", 320, 95, t, 0.09, 0.22);
      note("square", 2400, 1800, t, 0.012, 0.1);
      if (k % 2 === 1) {
        note("triangle", sky ? 240 : 230, sky ? 170 : 160, t, 0.11, sky ? 0.3 : 0.32);
        note("square", 1760, 1480, t, 0.05, 0.07);
        if (!sky) note("sine", 3520, 3300, t, 0.04, 0.05);
      }
      if (!sky) note("square", 7040, 6800, t + beat / 2, 0.018, 0.025);
      note("sine", 5274, 5100, t + beat / 2, 0.02, 0.03);
      // sky remix only: light "wing flutter" ticks on the 16ths after each off-beat
      if (sky) note("triangle", 3136, 3000, t + beat * 0.75, 0.015, 0.02);
    }
  } else {
    const lp = oc.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value =
      kind === "bass" ? (sky ? 750 : 900) : kind === "pad" ? (sky ? 2600 : 2200) : sky ? 6000 : 5000;
    lp.connect(out);
    chords.forEach(([root, ch], bi) => {
      const t0 = bi * bar;
      if (kind === "bass")
        for (let e = 0; e < 8; e++) {
          const t = t0 + (e * beat) / 2,
            m = root + (e % 2 ? 12 : 0);
          note("sawtooth", midiHz(m), midiHz(m), t, beat * (sky ? 0.42 : 0.45), sky ? 0.18 : 0.2, lp);
          note("square", midiHz(m + 12), midiHz(m + 12), t, beat * 0.3, 0.05, lp);
        }
      if (kind === "pad")
        for (const m of ch)
          for (const c of sky ? [-8, 0, 8] : [-7, 0, 7]) {
            const f = midiHz(m) * Math.pow(2, c / 1200);
            if (sky) {
              note("triangle", f, f, t0, bar * 0.98, 0.09, lp);
              note("sawtooth", f * 2, f * 2, t0, bar * 0.98, 0.02, lp);
            } else note("sawtooth", f, f, t0, bar * 0.98, 0.07, lp);
          }
      if (kind === "lead")
        for (let q = 0; q < 16; q++) {
          const st = arp[q],
            m = ch[st % 3] + 12 * (1 + Math.floor(st / 3));
          if (sky) {
            note("triangle", midiHz(m), midiHz(m), t0 + q * s16, s16 * 0.9, 0.07, lp);
            note("sine", midiHz(m + 12), midiHz(m + 12), t0 + q * s16, s16 * 0.5, 0.025, lp);
          } else note("square", midiHz(m), midiHz(m), t0 + q * s16, s16 * 0.8, 0.045, lp);
        }
    });
  }
  return oc.startRendering();
}

// Wind: band-passed noise, rendered once as a 2 s loop.
async function wind() {
  const sr = 44100,
    len = 2,
    oc = new OfflineAudioContext(1, sr * len, sr);
  const b = oc.createBuffer(1, sr * len, sr),
    d = b.getChannelData(0);
  let seed = 99;
  for (let i = 0; i < d.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    d[i] = seed / 2147483648 - 1;
  }
  const src = oc.createBufferSource(),
    bp = oc.createBiquadFilter(),
    hi = oc.createBiquadFilter();
  src.buffer = b;
  bp.type = "bandpass";
  bp.frequency.value = 700;
  bp.Q.value = 0.7;
  // 1-4 kHz layer so the rush is heard on laptop speakers
  hi.type = "bandpass";
  hi.frequency.value = 2200;
  hi.Q.value = 1.2;
  const g1 = oc.createGain(),
    g2 = oc.createGain();
  g1.gain.value = 0.8;
  g2.gain.value = 0.35;
  src.connect(bp).connect(g1).connect(oc.destination);
  src.connect(hi).connect(g2).connect(oc.destination);
  src.start();
  return oc.startRendering();
}

async function build() {
  if (!ctx || !master) return;
  bufs.ring = await tone(S.ringHz, S.ringHz * 2, 0.35);
  bufs.tick = await tone(S.tickHz, 0, 0.15);
  // Balloon pop: short and bright (1-4 kHz) so it reads on laptop speakers.
  bufs.pop = await tone(S.popHz, S.popHz * 1.5, 0.07);
  bufs.warn = await tone(S.warnHz, S.warnLayerHz, 0.25);
  bufs.boost = await tone(S.ringHz * 1.5, S.ringHz * 3, 0.5);
  bufs.wind = await wind();
  const t0 = ctx.currentTime + 0.05;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  windGain.connect(master);
  windSrc = ctx.createBufferSource();
  windSrc.buffer = bufs.wind;
  windSrc.loop = true;
  windSrc.connect(windGain);
  windSrc.start(t0);
  deepGain=undertow(ctx,master);
  landscape = fieldSound(ctx, master);
  // Songs: one media element per track, streamed, routed through a gain so iOS volume works.
  for (let i = 0; i < SONGS.length; i++) {
    const el = new Audio();
    el.loop = true;
    el.preload = "none";
    el.crossOrigin = "anonymous";
    el.addEventListener("error", () => songError(i));
    const g = ctx.createGain();
    g.gain.value = 0;
    ctx.createMediaElementSource(el).connect(g).connect(musicBus || master);
    songEl.push(el);
    songGain.push(g);
    songTries.push(0);
  }
  ready = true;
}

// Tiny Throttle stems: built only if a song cannot load (fallback) or a test asks for them.
let stemsBuilding = false;
async function buildStems() {
  if (stemsBuilding || !ctx || !master) return;
  stemsBuilding = true;
  for (const k of STEMS) bufs["mus_" + k] = await stem(k);
  bed = ctx.createGain();
  bed.gain.value = 0;
  bed.connect(musicBus || master);
  const t0 = ctx.currentTime + 0.05;
  for (const k of STEMS) {
    const src = ctx.createBufferSource(),
      g = ctx.createGain();
    src.buffer = bufs["mus_" + k];
    src.loop = true;
    g.gain.value = 0;
    src.connect(g).connect(bed);
    src.start(t0);
    stemSrc.push(src);
    stemGain[k] = g;
  }
  musLast = -1;
}

// A song that fails to load is retried once, then the Tiny Throttle stems take over.
function songError(i: number) {
  songTries[i]++;
  if (songTries[i] === 1) {
    songEl[i].load();
    return;
  }
  songFailed = true;
  buildStems();
}

// Load a track just before it is needed (1 = city, 2 = race).
export function prepareSong(track: number) {
  const i = track - 1,
    el = songEl[i];
  if (!el || el.src) return;
  el.src = SONGS[i];
  el.preload = "auto";
  el.load();
}

// A stem fades in over 0.15 of intensity above its entry point.
function fadeIn(intensity: number, from: number) {
  return Math.min(1, Math.max(0, (intensity - from) / 0.15));
}

export function unlockAudio() {
  if (ctx) {
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    return;
  }
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = "playback";
  } catch {
    /* iOS audio session hint not available */
  }
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = S.volume*level;
    makeDripSounds(ctx);
    const comp = ctx.createDynamicsCompressor();
    // Music, a fight and a voice can meet, so the sum ends in a limiter. The
    // gain before it takes back what the limiter adds to quiet sound.
    const sum = ctx.createGain(),
      limit = ctx.createDynamicsCompressor();
    sum.gain.value = 0.82;
    limit.threshold.value = -3;
    limit.knee.value = 0;
    limit.ratio.value = 20;
    limit.attack.value = 0.002;
    limit.release.value = 0.2;
    sum.connect(limit).connect(ctx.destination);
    master.connect(comp).connect(sum);
    musicOut = ctx.createGain();
    musicOut.gain.value = M.level * level * musicLevel;
    musicOut.connect(sum);
    musicBus = ctx.createGain();
    musicBus.connect(musicOut);
    openScore(ctx, musicBus);
    voiceGain = ctx.createGain();
    voiceGain.gain.value = CONFIG.comm.volume;
    voiceGain.connect(master);
    build();
    void loadClips(ctx);
  } catch {
    ctx = null;
  }
}

// Keep the first input responsive even on a 96 kHz device. Synthesize
// once when the planet loads and leave the AudioContext to a user gesture.
const chimeRate=48000;
const flashes=shimmerDelay.map((_,i)=>"cut"+i);
const glints=Array.from({length:8},(_,i)=>"coin"+i);
const chimes=new Map<string,Float32Array>();
export function prepareChimes() {
  if(chimes.size || bufs.cut0)return;
  flashes.forEach((name,i)=>chimes.set(name,gemTone(chimeRate,"cut",i)));
  glints.forEach((name,i)=>chimes.set(name,gemTone(chimeRate,"strike",i)));
}

export function playGem(tier:number,chain=0) {
  play(glints[chain]);
  play(flashes[tier]);
}

// Recorded one-shots from public/sfx. A name with several takes never plays
// the same one twice in a row. The number is its loudness in the mix.
const clips: Record<string, [string[], number]> = {
  bladeSwing: [["sfx/swing_01.mp3", "sfx/swing_02.mp3", "sfx/swing_03.mp3"], 0.3],
  bladeSpin: [["sfx/spin.mp3"], 0.42],
  bladeHit: [["sfx/hit_01.mp3", "sfx/hit_02.mp3", "sfx/hit_03.mp3"], 0.5],
  quake: [["sfx/quake.mp3"], 0.6],
  boom: [["sfx/boom.mp3"], 0.68],
  colourDrain: [["sfx/colour-drain.mp3"], 0.5],
  landBreak: [["sfx/land-break.mp3"], 0.8],
  landHome: [["sfx/land-home.mp3"], 0.95],
  riftOpen: [["sfx/rift-open.mp3"], 0.6],
  riftHeal: [["sfx/rift-heal.mp3"], 0.6],
  thornBreak: [["sfx/thorn-break.mp3"], 0.6],
  hollowWave: [["sfx/hollow-wave_01.mp3", "sfx/hollow-wave_02.mp3"], 0.5],
  hollowVoice: [["sfx/hollow-voice.mp3"], 0.7],
  heartbeat: [["sfx/heartbeat.mp3"], 0.55],
  shardGive: [["sfx/shard-give.mp3"], 0.6],
  bloomRise: [["sfx/bloom-rise.mp3"], 0.58],
};
const lastTake: Record<string, number> = {};
async function loadClips(ac: AudioContext) {
  for (const [files] of Object.values(clips))
    for (const file of files) {
      try {
        bufs[file] = await ac.decodeAudioData(await (await fetch(file)).arrayBuffer());
      } catch {
        // A missing clip stays silent.
      }
    }
}
function playClip(name: string, loud: number) {
  const [files, level] = clips[name];
  let i = Math.floor(Math.random() * files.length);
  if (files.length > 1 && i === lastTake[name]) i = (i + 1) % files.length;
  lastTake[name] = i;
  const b = bufs[files[i]];
  if (!ctx || !b || !master || ctx.state !== "running") return;
  const s = ctx.createBufferSource(),
    g = ctx.createGain();
  s.buffer = b;
  s.playbackRate.value = 0.96 + Math.random() * 0.08;
  g.gain.value = level * loud;
  s.connect(g).connect(master);
  s.start();
}

export function play(name: string, loud = 1) {
  if (clips[name]) return playClip(name, loud);
  const b = bufs[name];
  if (!ctx || !b || !master || ctx.state !== "running") return;
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.connect(master);
  s.start();
}

// Spoken lines, one after another. A new one takes over from the last.
const sayings = new Map<string, Promise<AudioBuffer | null>>();
let speaker: GainNode | null = null,
  spoken = 0;
export function hush() {
  spoken++;
  if (!ctx || !speaker) return;
  speaker.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
  speaker = null;
  score.listen(0);
}
export async function speak(files: string[], seconds: number) {
  if (!ctx || !master || ctx.state !== "running") return;
  hush();
  const turn = spoken,
    ac = ctx,
    asked = ac.currentTime;
  for (const file of files)
    if (!sayings.has(file))
      sayings.set(
        file,
        fetch(file)
          .then((r) => r.arrayBuffer())
          .then((bytes) => ac.decodeAudioData(bytes))
          .catch(() => (sayings.delete(file), null)),
      );
  const takes = await Promise.all(files.map((file) => sayings.get(file)!));
  // Too late to match the words on the page, or somebody else has begun.
  if (turn !== spoken || ac.currentTime - asked > 2.5) return;
  const mouth = ac.createGain();
  mouth.gain.value = 1.6;
  mouth.connect(master);
  speaker = mouth;
  score.listen(seconds);
  let at = ac.currentTime + 0.05;
  for (const take of takes) {
    if (!take) continue;
    const s = ac.createBufferSource();
    s.buffer = take;
    s.connect(mouth);
    s.start(at);
    at += take.duration + 0.35;
  }
}

// Music for the end of the story: 0 under the ground, 1 when the planet blooms
// and -1 for none. Each is fetched the first time it is needed.
const themes: [string, number][] = [
  ["music/the_core.mp3", 1],
  ["music/the_bloom.mp3", 0.74],
];
let themeNow = -1,
  themeGain: GainNode | null = null,
  themeSource: AudioBufferSourceNode | null = null;
export async function theme(i: number) {
  if (i === themeNow) return;
  themeNow = i;
  score.lend(2, i >= 0);
  if (ctx && themeGain && themeSource) {
    themeGain.gain.setTargetAtTime(0, ctx.currentTime, 0.9);
    themeSource.stop(ctx.currentTime + 6);
    themeGain = themeSource = null;
  }
  if (i < 0 || !ctx || !musicBus) return;
  const [file, loud] = themes[i];
  try {
    bufs[file] ??= await ctx.decodeAudioData(await (await fetch(file)).arrayBuffer());
  } catch {
    // The story carries on in silence.
    return;
  }
  if (themeNow !== i) return;
  themeGain = ctx.createGain();
  themeGain.gain.value = 0;
  themeGain.gain.setTargetAtTime(loud, ctx.currentTime, 1.1);
  themeSource = ctx.createBufferSource();
  themeSource.buffer = bufs[file];
  themeSource.loop = true;
  themeSource.connect(themeGain).connect(musicBus);
  themeSource.start();
}
// The page went out of sight, or came back. All sound stops where it is.
let sleep = 0;
export function hushTheme(on: boolean) {
  clearTimeout(sleep);
  if (!ctx || !musicOut) return;
  musicOut.gain.setTargetAtTime(on ? 0 : M.level * level * musicLevel, ctx.currentTime, on ? 0.06 : 0.3);
  const ac = ctx;
  if (on) sleep = window.setTimeout(() => void ac.suspend().catch(() => {}), 300);
  else void ac.resume().catch(() => {});
}

// ---------- Commentator (batch 5) ----------
type Clip = { file: string; who: string | null; sec: number };
const CM = CONFIG.comm;
let voiceIdx: Record<string, Clip[]> | null = null,
  voiceLoading = false,
  voiceLoaded = 0,
  voiceUntil = 0,
  voiceSrc: AudioBufferSourceNode | null = null,
  said = 0,
  lastEvent = "";
const voiceBufs: Record<string, AudioBuffer> = {},
  saidAt: Record<string, number> = {},
  turn: Record<string, number> = {};
// Load the manifest and decode every clip once, just before the race is needed. Failure leaves her silent.
export async function prepareVoice() {
  if (!CM.on || voiceLoading || !ctx) return;
  voiceLoading = true;
  try {
    const r = await fetch(CM.dir + "comm.json");
    const idx = (await r.json()).events as Record<string, Clip[]>;
    // Usable as soon as the manifest is in: a line whose clip is not decoded yet is skipped (say checks voiceBufs).
    voiceIdx = idx;
    const one = async (c: Clip) => {
      try {
        const b = await (await fetch(CM.dir + c.file)).arrayBuffer();
        if (ctx) voiceBufs[c.file] = await ctx.decodeAudioData(b);
        voiceLoaded++;
      } catch {
        /* one clip missing: that line is skipped */
      }
    };
    // Intros and the start line first, then everything else in parallel.
    const first: Promise<void>[] = [],
      rest: Clip[] = [];
    for (const ev in idx)
      for (const c of idx[ev]) (ev.startsWith("intro") || ev === "go" ? first.push(one(c)) : rest.push(c));
    await Promise.all(first);
    await Promise.all(rest.map(one));
  } catch {
    voiceIdx = null;
  }
}
// Speak one line for a moment (who = rival name or null). force cuts in over a line in progress (race end).
// Returns the line's length in seconds when it starts, else 0. Allocates nothing except the one-shot source node.
export function say(ev: string, who: string | null, force: boolean) {
  if (!voiceIdx || !ctx || !voiceGain || !musicBus || ctx.state !== "running") return 0;
  const list = voiceIdx[ev];
  if (!list || list.length === 0) return 0;
  const now = ctx.currentTime;
  if (!force && (now < voiceUntil || now < (saidAt[ev] || -99) + CM.repeat)) return 0;
  let pick: Clip | null = null,
    n = 0;
  for (let i = 0; i < list.length; i++) if (list[i].who === who || list[i].who === null) n++;
  if (n === 0) return 0;
  let k = (turn[ev] = ((turn[ev] || 0) + 1) % n);
  for (let i = 0; i < list.length; i++)
    if (list[i].who === who || list[i].who === null) {
      if (k === 0) {
        pick = list[i];
        break;
      }
      k--;
    }
  const buf = pick ? voiceBufs[pick.file] : null;
  if (!pick || !buf) return 0;
  if (voiceSrc) {
    try {
      voiceSrc.stop();
    } catch {
      /* already ended */
    }
  }
  voiceSrc = ctx.createBufferSource();
  voiceSrc.buffer = buf;
  voiceSrc.connect(voiceGain);
  voiceSrc.start();
  musicBus.gain.cancelScheduledValues(now);
  musicBus.gain.setTargetAtTime(CM.duck, now, CM.duckIn);
  musicBus.gain.setTargetAtTime(1, now + buf.duration, CM.duckOut);
  voiceUntil = now + buf.duration + CM.gap;
  saidAt[ev] = now;
  said++;
  lastEvent = ev;
  return buf.duration;
}
// @frame-begin
// Music: track 0 none, 1 city song, 2 race song. Intensity sets the race song level, urgency lifts its tempo.
// Writes only when the track or the rounded values change.
export function music(want: number, intensity: number, urgency: number) {
  if (!ready || !ctx) return;
  const now = ctx.currentTime;
  if (songFailed) {
    score.lend(1, want > 0);
    stemMusic(want > 0, intensity, urgency, now);
    return;
  }
  if (want !== track) {
    // The cloud city has two pieces and changes between them on every visit.
    if (want === 1) visits++;
    fresh = want === 1 && visits % 2 === 0;
    score.inside(fresh ? "city" : "");
    score.lend(1, want > 0 && !fresh);
    if (track > 0) songGain[track - 1].gain.setTargetAtTime(0, now, 0.5);
    track = want;
    songQ = -1;
    if (track > 0 && !fresh) startSong(track - 1);
  }
  if (track === 0 || fresh) return;
  const q = Math.round(intensity * 20) * 32 + Math.round(urgency * 10);
  if (q === songQ) return;
  songQ = q;
  const level = track === 2 ? M.raceLevel * (0.75 + 0.25 * intensity) : M.cityLevel;
  songGain[track - 1].gain.setTargetAtTime(level, now, 0.5);
  setSongRate(track - 1, 1 + M.songPump * urgency);
}
function stemMusic(on: boolean, intensity: number, urgency: number, now: number) {
  if (!bed || !stemGain.drums) return;
  const o = on ? 1 : 0;
  if (o !== bedOn) {
    bedOn = o;
    bed.gain.setTargetAtTime(o, now, 0.6);
  }
  const q = Math.round(intensity * 20) * 32 + Math.round(urgency * 10);
  if (q === musLast) return;
  musLast = q;
  const X = M.mix;
  stemGain.pad.gain.setTargetAtTime(X[2], now, 0.4);
  stemGain.bass.gain.setTargetAtTime(X[1] * fadeIn(intensity, X[4]), now, 0.4);
  stemGain.drums.gain.setTargetAtTime(X[0] * fadeIn(intensity, X[5]), now, 0.25);
  stemGain.lead.gain.setTargetAtTime(X[3] * fadeIn(intensity, X[6]), now, 0.4);
  const rate = 1 + M.pump * urgency;
  for (let k = 0; k < stemSrc.length; k++)
    stemSrc[k].playbackRate.setTargetAtTime(rate, now, 1.2);
}
export function outsideSound(place: Climate | null, day = 1, depth = 0) {
  landscape?.update(place, day, depth);
  scoreFrame(place, day, depth);
}
// Based on the lens depth. The transition follows the picture when Drip
// looks back at the beach or swims out of the reef.
export function seaLevel(depth:number) {
  if(!ctx || !deepGain)return;
  const next=Math.round(20*Math.min(1,depth/1.6)*(.49+.51*Math.min(1,depth/23)));
  if(deepLast===next)return;
  deepLast=next;
  deepGain.gain.setTargetAtTime(next/20,ctx.currentTime,depth?.34:.11);
}
// Wind rush level (0-1): louder and higher with speed. Writes only when the rounded value changes.
export function windLevel(level: number) {
  if (!ready || !ctx || !windGain || !windSrc) return;
  const q = Math.round(level * 20);
  if (q === windLast) return;
  windLast = q;
  const now = ctx.currentTime;
  windGain.gain.setTargetAtTime(M.wind * level * level, now, 0.15);
  windSrc.playbackRate.setTargetAtTime(0.8 + 0.6 * level, now, 0.15);
}
// @frame-end

// Start a song from the top (the race song restarts every race) and pause the others once faded.
function startSong(i: number) {
  prepareSong(i + 1);
  const el = songEl[i];
  if (i === 1) el.currentTime = 0;
  el.play().catch(() => songError(i));
  for (let k = 0; k < songEl.length; k++)
    if (k !== i) {
      const other = songEl[k];
      setTimeout(() => {
        if (track !== k + 1) other.pause();
      }, 1500);
    }
}
function setSongRate(i: number, rate: number) {
  const el = songEl[i];
  el.preservesPitch = true;
  el.playbackRate = rate;
}

// Test hook: what is loaded and playing.
export function audioState() {
  return {
    ready,
    track,
    songFailed,
    songs: songEl.map((e) => ({ src: e.src.split("/").pop(), paused: e.paused, state: e.readyState, t: e.currentTime })),
    stems: stemSrc.length,
    bed: bedOn,
    windLast,
    sea: deepLast,
    surroundings: landscape?.state(),
    volume: level,
    music: musicLevel,
    score: scoreState(),
    voiceLoaded,
    said,
    lastEvent,
    duck: musicBus ? musicBus.gain.value : -1,
  };
}

// Test hook (same as Tiny Throttle's musicPcm): mix the stems at the given levels into 16-bit PCM, base64.
export function musicPcm(lv: number[]) {
  const d = bufs.mus_drums;
  if (!d) {
    buildStems();
    return null;
  }
  const n = d.length,
    out = new Int16Array(n),
    st = STEMS.map((k) => bufs["mus_" + k].getChannelData(0));
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = 0; k < 4; k++) v += st[k][i] * lv[k];
    out[i] = Math.max(-32767, Math.min(32767, Math.round(Math.tanh(v) * 30000)));
  }
  let b = "";
  const u8 = new Uint8Array(out.buffer);
  for (let i = 0; i < u8.length; i += 8192)
    b += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + 8192)));
  return { sr: d.sampleRate, b64: btoa(b) };
}

let level=1, musicLevel=1;
export function volume(v:number) {
  level=v;
  if(master&&ctx)master.gain.setTargetAtTime(S.volume*level,ctx.currentTime,0.03);
  musicVolume(musicLevel);
}
// The Music setting is a share of the Sound setting.
export function musicVolume(v:number) {
  musicLevel=v;
  if(musicOut&&ctx)musicOut.gain.setTargetAtTime(M.level*level*musicLevel,ctx.currentTime,0.03);
}

// Short original one-shots synthesised once on first interaction.
function makeDripSounds(c:AudioContext) {
  function note(name:string,hz:number,slide:number,duration:number,gain:number,noise=0,delay=0) {
    const b=c.createBuffer(1,Math.ceil((duration+delay)*c.sampleRate),c.sampleRate);
    const d=b.getChannelData(0);
    for(let i=0;i<d.length;i++) {
      const t=i/c.sampleRate-delay;
      if(t<=0) continue;
      const k=t/duration;
      const a=6.2831853*t*(hz+0.5*slide*k);
      const env=Math.min(1,t*200)*Math.exp(-k*5.5)*(1-k);
      d[i]=gain*env*(Math.sin(a)+0.24*Math.sin(2.01*a)+noise*(Math.random()*2-1));
    }
    bufs[name]=b;
  }
  // Lamp Square's practice rhythm shares the dig chart's downbeat.
  note("wood",680,-218,.131,.218,.26);
  note("tap",1230,-161,.099,.134,.27);
  note("choirLow",293.66,1.4,1.13,.38,.022,.058);
  note("choirMid",369.99,.5,1.03,.36,.022,.058);
  note("choirHigh",440,.5,1.05,.355,.022,.058);
  note("hop",245,600,0.22,0.27);
  // The three stone answers stack into one D major chord at the last head.
  note("ridge",146.83,.3,1.64,.27,.002,.25);
  note("kettle",185,-.45,1.48,.235,.002,.32);
  note("bells",220,.9,1.59,.24,.005,.395);
  note("spring",240,1280,0.36,0.34);
  // A soft toe tap precedes a much lower body sound. The quiet pitched
  // return follows the same recovery as the spring in Motion.finish.
  function contact(name: string, heavy: boolean) {
    const b=c.createBuffer(1,Math.ceil(c.sampleRate*0.39),c.sampleRate);
    const d=b.getChannelData(0);
    let noise=0;
    for(let i=0;i<d.length;i++) {
      const t=i/c.sampleRate;
      noise=0.82*noise+0.18*(Math.random()*2-1);
      const toe=Math.min(1,800*t)*Math.exp(-t*79) * (0.145*Math.sin(2*Math.PI*373*t)+0.51*noise);
      const u=Math.max(0,t-0.018), v=Math.max(0,t-0.104);
      const pitch=2*Math.PI*((heavy?72:115)*u+(heavy?2.9:2.1)*(1-Math.exp(-u*43)));
      const hit=Math.min(1,74*u)*Math.exp(-u*(heavy?15:24))*(heavy?0.71:0.385);
      const body=hit*(Math.sin(pitch)+0.157*Math.sin(2.026*pitch)+0.31*noise);
      const bounce=(heavy?0.122:0.082)*Math.min(1,45*v)*Math.exp(-19*v)
        *Math.sin(2*Math.PI*v*((heavy?148:192)+330*v));
      d[i]=(toe+body+bounce)*Math.min(1,(0.39-t)*90);
    }
    bufs[name]=b;
  }
  contact("thump",true);
  contact("land",false);
  note("scuff",83,-24,0.19,0.09,1.36);
  note("step1",134,-49,0.085,0.1,0.29);
  note("step2",162,-75,0.1,0.087,0.37);
  note("stone1",104,-36,.13,.18,.58);
  note("stone2",136,-37,.14,.17,.49);
  note("drop1",248,392,.137,.099,.09);
  note("drop2",295,335,.144,.086,.14);
  note("wisp1",531,93,.15,.028,.46);
  note("wisp2",439,96,.16,.03,.53);
  note("jet",149,466,.42,.17,.7);
  note("flit",493,975,.31,.104,.51);
  note("rumble",101,-65,.78,.39,.46);
  note("spout",278,1369,.64,.28,.38);
  note("drain",482,394,.28,.21,.19);
  note("dunk",381,-302,.55,.28,.17);
  note("whoosh",144,-90,0.29,0.087,1.23);
  note("splash",260,-215,0.42,0.18,0.96);
  note("splat",239,-190,0.35,0.4,0.23);
  note("ouch",330,-270,0.43,0.43,0.03);
  note("change",523,562,0.32,0.18);
  note("sprout",329,722,.49,.16,.095);
  note("frost",2184,-1541,.46,.086,.27);
  note("blaze",113,-63,.367,.225,1.17);
  note("stardust",988,497,1.06,.121,.025,.063);
  note("capture",415,204,.27,.128);
  note("vine",221,427,.225,.14,.097);
  note("sling",391,534,.218,.1,.25);
  note("petal",679,289,0.069,0.052);
  note("echo",454,45,1.3,0.2);
  note("treasure",784,0,0.8,0.27,0,0.105);
  note("pearl",1046,0,1.1,0.25,0,0.22);
  for(const [name,samples] of chimes){
    const buffer=c.createBuffer(1,samples.length,chimeRate);
    buffer.getChannelData(0).set(samples);
    bufs[name]=buffer;
  }
  chimes.clear();
}

// ---------- The opening tale ----------
// Eleven spoken lines, three pieces of music and three effects. The files are
// fetched while the title waits and decoded when the film begins. A missing
// file is silent, and its line keeps the time it would take to read.
const taleFiles = [
  ...Array.from({ length: 11 }, (_, i) => "voice/genesis_" + String(i + 1).padStart(2, "0") + ".mp3"),
  "music/genesis_dark.mp3",
  "music/genesis_sun.mp3",
  "music/genesis_dawn.mp3",
  "sfx/ice-breath.mp3",
  "sfx/flame-breath.mp3",
  "sfx/sun-birth.mp3",
];
const taleParts = { dark: 11, sun: 12, dawn: 13, ice: 14, flame: 15, burst: 16 };
export type TalePart = keyof typeof taleParts;
const taleMusic = 1.15,
  taleVoice = 1.9;
let taleBytes: Promise<ArrayBuffer | null>[] | null = null;
export function prepareTale() {
  taleBytes ??= taleFiles.map((file) =>
    fetch(file)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null),
  );
  return taleBytes;
}
export function tale() {
  const ac = ctx,
    out = ac && master ? ac.createGain() : null,
    music = ac && out ? ac.createGain() : null,
    clips: (AudioBuffer | null)[] = [];
  if (ac && out && music && master && musicOut) {
    out.connect(master);
    music.gain.value = taleMusic;
    music.connect(musicOut);
  }
  let settled = false,
    piece: { source: AudioBufferSourceNode; gain: GainNode } | null = null,
    over = false;
  // Decoding needs no gesture, so the timing is right even with sound blocked.
  const decoder = ac ?? new OfflineAudioContext(1, 1, 44100);
  const reading = prepareTale().map(async (bytes, i) => {
    clips[i] = null;
    try {
      const data = await bytes;
      if (data && !over) clips[i] = await decoder.decodeAudioData(data.slice(0));
    } catch {
      // A missing or broken file stays silent.
    }
  });
  void Promise.all(reading.slice(0, 11)).then(() => (settled = true));
  function start(i: number, dest: AudioNode, loud: number, fade = 0) {
    const clip = clips[i];
    // Sound that is still blocked holds the music back until the first press.
    // A line or an effect would come too late by then.
    if (!ac || !clip || over || (ac.state !== "running" && dest !== music)) return null;
    const source = ac.createBufferSource(),
      gain = ac.createGain();
    source.buffer = clip;
    gain.gain.value = loud;
    if (fade) {
      gain.gain.setValueAtTime(0, ac.currentTime);
      gain.gain.linearRampToValueAtTime(loud, ac.currentTime + fade);
    }
    source.connect(gain).connect(dest);
    source.start();
    return { source, gain };
  }
  return {
    // True once every spoken line has loaded or failed.
    ready: () => settled,
    seconds: (line: number) => clips[line]?.duration ?? 0,
    speak(line: number) {
      const clip = clips[line];
      if (!ac || !music || !out || !clip || !start(line, out, taleVoice)) return;
      // The music leans back for each line and returns after it.
      const now = ac.currentTime;
      music.gain.cancelScheduledValues(now);
      music.gain.setTargetAtTime(taleMusic * 0.42, now, 0.22);
      music.gain.setTargetAtTime(taleMusic, now + clip.duration, 0.35);
    },
    cue(name: TalePart) {
      if (!ac || !out || !music) return;
      const i = taleParts[name];
      if (i > 13) {
        start(i, out, name === "burst" ? 0.6 : 0.3);
        return;
      }
      if (piece) {
        piece.gain.gain.cancelScheduledValues(ac.currentTime);
        piece.gain.gain.setTargetAtTime(0, ac.currentTime, 0.7);
        piece.source.stop(ac.currentTime + 5);
      }
      piece = start(i, music, 1, name === "dark" ? 1.5 : 0.05);
    },
    // Hold everything still while the page is out of sight.
    pause(on: boolean) {
      if (ac && !over) void (on ? ac.suspend() : ac.resume()).catch(() => {});
    },
    end(gently: boolean) {
      over = true;
      if (!ac || !out) return;
      if (ac.state === "suspended") void ac.resume().catch(() => {});
      const now = ac.currentTime,
        fade = gently ? 1.1 : 0.08;
      out.gain.setTargetAtTime(0, now, fade);
      music?.gain.cancelScheduledValues(now);
      music?.gain.setTargetAtTime(0, now, gently ? fade : 0.25);
      setTimeout(() => {
        out.disconnect();
        music?.disconnect();
      }, gently ? 6000 : 1800);
    },
  };
}

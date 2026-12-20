// Sky audio: one-shot tones, a 4-stem music loop and a wind loop, all rendered once offline after the first input.
// The music is leo's Tiny Throttle race loop (drums, bass, pad, lead stems), rendered the same way; no narrator voice.
import { CONFIG } from "./config";

const S = CONFIG.sound,
  M = CONFIG.music;
const STEMS = ["drums", "bass", "pad", "lead"] as const;
const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Owner 2026-12-19: Globe Shakers GP songs with vocals removed ("music ok"): city and race.
const SONGS = [CONFIG.music.citySong, CONFIG.music.raceSong];
const songEl: HTMLAudioElement[] = [],
  songGain: GainNode[] = [],
  songTries: number[] = [];
let songFailed = false,
  track = 0,
  songQ = -1;
let ctx: AudioContext | null = null,
  master: GainNode | null = null,
  // Music bus: songs and stems go through it so the commentator can duck them.
  musicBus: GainNode | null = null,
  voiceGain: GainNode | null = null,
  bed: GainNode | null = null,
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
    master.gain.value = S.volume;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.connect(master);
    voiceGain = ctx.createGain();
    voiceGain.gain.value = CONFIG.comm.volume;
    voiceGain.connect(master);
    build();
  } catch {
    ctx = null;
  }
}

export function play(name: string) {
  const b = bufs[name];
  if (!ctx || !b || !master || ctx.state !== "running") return;
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.connect(master);
  s.start();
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
    stemMusic(want > 0, intensity, urgency, now);
    return;
  }
  if (want !== track) {
    if (track > 0) songGain[track - 1].gain.setTargetAtTime(0, now, 0.5);
    track = want;
    songQ = -1;
    if (track > 0) startSong(track - 1);
  }
  if (track === 0) return;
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

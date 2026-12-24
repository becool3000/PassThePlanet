import {
  gems,
  firstAtlas,
  templeSeals,
  lessons,
  pickups,
  secrets,
  schools,
  regions,
  villagers,
  type Element,
  type Region,
  type Unlock,
} from "./atlas";
import type { Skills } from "./motion";
import type { Climate } from "./climate";
import { MOLE } from "./moleconfig";
import { sightings, species } from "./wildlife";
import { goals, taskKeys, type Task } from "./excursions";
import { after, before, landAt, order } from "./faults";

const KEY = "planet.drip.v1";
// Everything the planet keeps about a journey, on foot, in the sky and below.
const again = "planet.again",
  journals = [
    "planet.guardians.v1",
    "planet.intro",
    "wingdianTracks",
    "wingdianBest",
    "wingdianSchool",
    "wingdianPlumes",
    "wingdianShop",
    MOLE.bestKey,
    MOLE.village.shopKey,
    MOLE.coach.practiceKey,
  ];
// Reload first and clear after, so nothing on the way out can write an old
// journey back.
export function startOver() {
  sessionStorage.setItem(again, "1");
  location.reload();
}
function beginAgain() {
  try {
    if (!sessionStorage.getItem(again)) return;
    sessionStorage.removeItem(again);
    const old = JSON.parse(localStorage.getItem(KEY) || "{}") || {},
      kept = { edition: 2, volume: old.volume, music: old.music, reduced: old.reduced, sensitivity: old.sensitivity, invert: old.invert, detail: old.detail, guide: old.guide };
    for (const key of journals) localStorage.removeItem(key);
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Without storage there is nothing to clear.
  }
}
beginAgain();
// Caelumbra starts with three hearts and can earn three more.
export const maxHearts = 3;
export const mostHearts = 6;
export const beaconValue = 250;
export const flightPrice = 250;
export type Keepsake = "wings" | "lamp";
export type Accessory = Keepsake | "band";
const validKeepsake = (k: string) => k === "wings" || k === "lamp";
type RecordData = {
  found: string[];
  purchases: Unlock[];
  badges: Region[];
  visits: Region[];
  met: string[];
  keepsakes: Keepsake[];
  memories: number;
  accessory: Accessory | "";
  companion: Climate | "";
  flights: Climate[];
  edition: number;
  stars: number;
  seals: number;
  trail: number;
  crown: boolean;
  ribbons: number;
  marks: Partial<Record<Task, number>>;
  volume: number;
  music: number;
  reduced: boolean;
  sensitivity: number;
  invert: boolean;
  detail: boolean;
  guide: boolean;
  // How far the story has gone, and a bit for every closed rift.
  chapter: number;
  rifts: number;
  // A bit for every lost thing Caelumbra carries, and for every one returned.
  pocket: number;
  gifts: number;
};
const allItems = [...pickups, ...secrets];
const allLessons = schools.flatMap((s) => lessons[s]);
const freeLessons = schools.map((s) => lessons[s][0].id);
// What each mended land asks for before its bridge will hold. The first task is
// its mentor's first lesson and the rest are any of its secrets, though these
// ones can always be done with the forms that Caelumbra has by then.
export const tasksEach = 3;
export const tutors: (Element | null)[] = ["water", "air", "rock", "forest", null, "fire", "ice", "star"];
export const errandsFirst = [
  ["rings", "skipChest", "falls", "old"],
  ["kite", "windsock", "star"],
  ["pressure", "strata", "cache"],
  ["canopy", "honey", "beacon2"],
  ["beacon1", "carillon", "parcel1"],
  ["kiln", "furnace", "beacon0"],
  ["mail", "icehouse", "mirror"],
  ["constellation", "beacon3", "meteor"],
];
const secretsOf: string[][] = tutors.map(() => []);
for (const s of secrets) secretsOf[landAt(s.pos.clone().normalize())].push(s.id);
export const loot = new Map(allItems.map((it) => [it.id, it]));
function counter() {
  return { found: 0, total: 0, gems: 0, maxGems: 0, secrets: 0, maxSecrets: 0, pearls: 0, relics: 0 };
}
export type Stats = ReturnType<typeof counter>;
function clean<T extends string>(value: unknown, valid: (key: T) => boolean): T[] {
  if (!Array.isArray(value)) return [];
  return [...new Set<T>(value.filter((v) => typeof v === "string" && valid(v as T)))];
}
const whole = (value: unknown, max: number) =>
  typeof value === "number" && Number.isInteger(value) && value > 0 && value <= max ? value : 0;
export class Progress {
  data: RecordData;
  readonly counts = Object.fromEntries(regions.map((r) => [r, counter()])) as Record<Region, Stats>;
  readonly owned: Skills & Partial<Record<Unlock, boolean>> = {};
  readonly found = new Set<string>();
  readonly cuts = gems.map(() => ({ found: 0, total: 0 }));
  lifetime = 0;
  // A bit for each land whose bridge is given, in a test that starts later on.
  given = 0;
  spent = 0;
  hearts = maxHearts;

  saved = true;
  revision = 0;
  private store?: Storage;
  constructor(storage?: Storage, reduced = false, record?: Partial<RecordData>) {
    this.store = storage;
    let save: Partial<RecordData> = {};
    try {
      save = record || JSON.parse(storage?.getItem(KEY) || "{}") || {};
    } catch {
      this.saved = false;
    }
    this.data = {
      found: clean(save.found, (k) => loot.has(k)),
      purchases: [],
      badges: clean(save.badges, (k) => regions.includes(k)),
      visits: clean(save.visits, (k) => regions.includes(k)),
      met: clean(save.met, (k) => villagers.some((v) => v.id === k)),
      keepsakes: clean<Keepsake>(save.keepsakes, validKeepsake),
      accessory: "",
      companion: "",
      flights: [],
      edition: 2,
      memories: typeof save.memories === "number" ? save.memories & 7 : 0,
      stars: typeof save.stars === "number" ? save.stars & 7 : 0,
      seals: typeof save.seals === "number" ? save.seals & 7 : 0,
      trail: -1,
      crown: false,
      ribbons: 0,
      marks: {},
      volume: typeof save.volume === "number" ? Math.max(0, Math.min(1, save.volume)) : 0.7,
      music: typeof save.music === "number" ? Math.max(0, Math.min(1, save.music)) : 0.8,
      reduced: typeof save.reduced === "boolean" ? save.reduced : reduced,
      detail: save.detail !== false,
      guide: save.guide !== false,
      sensitivity: typeof save.sensitivity === "number" ? Math.max(0.5, Math.min(2, save.sensitivity)) : 1,
      invert: save.invert === true,
      chapter: whole(save.chapter, 9),
      rifts: whole(save.rifts, 255),
      pocket: whole(save.pocket, 255),
      gifts: whole(save.gifts, 255),
    };
    this.hearts = this.maxHearts;
    for (const task of taskKeys) {
      const n = save.marks?.[task];
      if (typeof n === "number" && Number.isInteger(n) && n > 0 && n <= goals[task]) this.data.marks[task] = n;
    }
    if (!this.data.visits.includes("meadow")) this.data.visits.push("meadow");
    for (const it of allItems) {
      const c = this.counts[it.region];
      c.total++;
      this.cuts[it.tier].total++;
      c.maxGems += gems[it.tier].value;
      if ("reward" in it) c.maxSecrets++;
    }
    for (const id of this.data.found) this.credit(id);
    // A completed gem colour from the first atlas still grants its trail.
    // Validate the entire original set rather than trusting a stored flag.
    const earned = typeof save.ribbons === "number" ? save.ribbons : 63;
    for (let i = 0; i < this.cuts.length; i++) {
      if (earned & (1 << i) && firstAtlas.every((item) => item.tier !== i || this.found.has(item.id)))
        this.data.ribbons |= 1 << i;
    }
    // Edition 1 had the twelve districts, before the animals arrived.
    // Keep already earned colours without giving partial sets new ribbons.
    if (!save.edition && save.ribbons !== undefined) {
      for (let i = 0; i < this.cuts.length; i++) {
        if (allItems.every((it) => ("animal" in it && it.animal) || it.tier !== i || this.found.has(it.id))) {
          this.data.ribbons |= 1 << i;
        }
      }
    }
    if (save.companion && species.includes(save.companion) && sightings(this.found, save.companion) > 0)
      this.data.companion = save.companion;
    for (const id of clean<Unlock>(save.purchases, (k) => allLessons.some((l) => l.id === k))) {
      this.purchase(id, false);
    }
    for (const key of clean<Climate>(save.flights, (k) => species.includes(k))) this.pass(key, false);
    if (typeof save.trail === "number" && this.finishedCut(save.trail)) this.data.trail = save.trail;
    this.data.crown = this.found.has("crest") && save.crown === true;
    if (!this.data.crown && save.accessory && this.hasAccessory(save.accessory))
      this.data.accessory = save.accessory;
    if (!storage) this.saved = false;
  }
  // A return trip recognises lifetime value. Buying lessons cannot strand Drip.
  beaconOpen(i: number) {
    return this.lifetime >= beaconValue && this.found.has("beacon" + i);
  }
  get wallet() {
    return this.lifetime - this.spent;
  }
  // The first build stored manual seals. Derive the rest from existing
  // finds so a past win or an imported record always opens the same door.
  get seals() {
    if (this.found.has("temple")) return 7;
    let lit = this.data.seals;
    for (let i = 0; i < templeSeals.length; i++) if (this.found.has(templeSeals[i].id)) lit |= 1 << i;
    return lit;
  }
  get pearls() {
    return this.counts.sea.pearls;
  }
  get relics() {
    return regions.reduce((n, r) => n + this.counts[r].relics, 0);
  }
  // An earned regional badge survives a future turn adding new loot.
  get complete() {
    return this.found.size === loot.size;
  }
  // Secret rewards count towards value. Only the free-standing stones
  // count towards the optional, regional clean-up guide.
  loose(region: Region) {
    const c = this.counts[region];
    return c.total - c.maxSecrets - (c.found - c.secrets);
  }
  compass(region: Region) {
    const c = this.counts[region];
    return this.loose(region) * 4 <= c.total - c.maxSecrets;
  }
  learned(form: Element) {
    return !!this.owned[lessons[form][0].id];
  }
  private credit(id: string) {
    const item = loot.get(id)!;
    const c = this.counts[item.region];
    c.found++;
    this.cuts[item.tier].found++;
    const score = gems[item.tier].value;
    c.gems += score;
    if ("reward" in item) {
      c.secrets++;
      if (item.reward === "pearl") c.pearls++;
      if (item.reward === "relic") c.relics++;
    }
    this.lifetime += score;
    this.found.add(id);
    if (c.total === c.found && !this.data.badges.includes(item.region)) this.data.badges.push(item.region);
  }
  finishedCut(tier: number) {
    const cut = this.cuts[tier];
    return !!cut && cut.total > 0 && (cut.found === cut.total || !!(this.data.ribbons & (1 << tier)));
  }
  invite(key: Climate) {
    if (!species.includes(key) || !sightings(this.found, key)) return false;
    this.data.companion = this.data.companion === key ? "" : key;
    this.save();
    return true;
  }
  wear(tier: number) {
    if (!this.finishedCut(tier)) return;
    this.data.trail = this.data.trail === tier ? -1 : tier;
    this.save();
  }
  award(k: Keepsake) {
    if (this.data.keepsakes.includes(k)) return false;
    this.data.keepsakes.push(k);
    this.save();
    return true;
  }
  remember(i: number) {
    if (!Number.isInteger(i) || i < 0 || i > 2 || this.data.memories & (1 << i)) return false;
    this.data.memories |= 1 << i;
    this.save();
    return true;
  }
  hasAccessory(k: Accessory) {
    return k === "band" ? this.data.memories === 7 : this.data.keepsakes.includes(k);
  }
  dress(k: Accessory | "crown") {
    if (k === "crown" ? !this.found.has("crest") : !this.hasAccessory(k)) return false;
    this.data.crown = k === "crown" && !this.data.crown;
    this.data.accessory = k === "crown" || this.data.accessory === k ? "" : k;
    this.save();
    return true;
  }
  collect(id: string) {
    if (!loot.has(id) || this.found.has(id)) return false;
    this.data.found.push(id);
    this.credit(id);
    this.save();
    return true;
  }
  purchase(id: Unlock, write = true) {
    if (this.owned[id]) return false;
    const lesson = allLessons.find((l) => l.id === id);
    if (!lesson || lesson.price > this.wallet) return false;
    if (!freeLessons.includes(id) && !schools.some((s) => this.learned(s) && lessons[s].includes(lesson)))
      return false;
    this.spent += lesson.price;
    this.owned[id] = true;
    this.data.purchases.push(id);
    if (write) this.save();
    return true;
  }
  pass(key: Climate, write = true) {
    if (this.data.flights.includes(key) || this.wallet < flightPrice || !sightings(this.found, key)) return false;
    this.spent += flightPrice;
    this.data.flights.push(key);
    if (write) this.save();
    return true;
  }
  solved(task: Task) {
    return this.data.marks[task] === goals[task] || this.found.has(task);
  }
  mark(task: Task, bit = 1) {
    const prev = this.data.marks[task] || 0;
    if (prev & bit) return false;
    this.data.marks[task] = prev | bit;
    this.save();
    return true;
  }
  // Heart shards: one from every rift Caelumbra closes.
  get shards() {
    let n = 0;
    for (let bits = this.data.rifts; bits; bits &= bits - 1) n++;
    return n;
  }
  // The first chapter ends when the Hollow wakes and the colour goes.
  wake() {
    this.data.chapter = Math.max(1, this.data.chapter);
    this.save();
  }
  heal(rift: number) {
    this.data.rifts |= 1 << rift;
    this.data.chapter = Math.max(1, this.data.chapter);
    this.save();
    this.settle();
  }
  // The second chapter ends when the heart is whole and the last land has done
  // its part. Returns true when that has just happened.
  settle() {
    if (this.data.chapter !== 1 || this.data.rifts !== 255 || !this.spanned(order[order.length - 1])) return false;
    this.data.chapter = 2;
    this.save();
    return true;
  }
  mended(land: number) {
    return (this.data.rifts & (1 << land)) !== 0;
  }
  // Tasks done in a land, up to three.
  tasks(land: number) {
    const tutor = tutors[land];
    let found = 0;
    for (const id of secretsOf[land]) if (this.found.has(id)) found++;
    if (!tutor) return Math.min(tasksEach, found);
    return (this.learned(tutor) ? 1 : 0) + Math.min(tasksEach - 1, found);
  }
  // Spans of light that a land has raised, and how many its bridge needs. The
  // headland lost nothing, so three will do.
  spans(land: number) {
    if (!this.mended(land)) return 0;
    if (this.given & (1 << land)) return this.spansOf(land);
    return this.tasks(land) + (land && this.data.gifts & (1 << land) ? 1 : 0);
  }
  spansOf(land: number) {
    return tasksEach + (land ? 1 : 0);
  }
  spanned(land: number) {
    return this.spans(land) >= this.spansOf(land);
  }
  // Whether Caelumbra can go to a land yet.
  open(land: number) {
    if (this.data.chapter !== 1 || this.mended(land)) return true;
    const from = before(land);
    return from < 0 || (this.mended(from) && this.spanned(from));
  }
  // The mended land whose bridge is still to be built or crossed, or -1.
  get frontier() {
    if (this.data.chapter !== 1) return -1;
    for (const land of order) {
      if (!this.mended(land)) return -1;
      const next = after(land);
      if (next < 0 || !this.mended(next)) return land;
    }
    return -1;
  }
  // The third chapter ends with the Hollow filled and the planet in flower.
  bloom() {
    this.data.chapter = Math.max(3, this.data.chapter);
    this.save();
  }
  // The story is over once everybody has said goodbye.
  part() {
    this.data.chapter = Math.max(4, this.data.chapter);
    this.save();
  }
  lost(i: number) {
    const bit = 1 << i;
    return (this.data.rifts & bit) !== 0 && ((this.data.pocket | this.data.gifts) & bit) === 0;
  }
  carrying(i: number) {
    const bit = 1 << i;
    return (this.data.pocket & bit) !== 0 && (this.data.gifts & bit) === 0;
  }
  pocket(i: number) {
    this.data.pocket |= 1 << i;
    this.save();
  }
  giveBack(i: number) {
    this.data.gifts |= 1 << i;
    this.hearts = this.maxHearts;
    this.save();
  }
  get returned() {
    let n = 0;
    for (let bits = this.data.gifts; bits; bits &= bits - 1) n++;
    return n;
  }
  // Every second belonging returned adds a heart.
  get maxHearts() {
    return maxHearts + Math.min(3, this.returned >> 1);
  }
  meet(id: string) {
    if (this.data.met.includes(id) || !villagers.some((v) => v.id === id)) return;
    this.data.met.push(id);
    this.save();
  }
  visit(region: Region) {
    if (this.data.visits.includes(region)) return;
    this.data.visits.push(region);
    this.save();
  }
  // Only carry adventure progress. The player's controls, motion preferences
  // and the older activity records stay on their own device.
  backup() {
    const { found, purchases, badges, visits, met, stars, seals, keepsakes, memories } = this.data;
    return JSON.stringify({
      format: KEY,
      edition: this.data.edition,
      ribbons: this.data.ribbons,
      marks: this.data.marks,
      flights: this.data.flights,
      chapter: this.data.chapter,
      rifts: this.data.rifts,
      pocket: this.data.pocket,
      gifts: this.data.gifts,
      found,
      purchases,
      badges,
      visits,
      met,
      stars,
      seals,
      keepsakes,
      memories,
    });
  }
  review(text: string) {
    if (text.length > 65536) throw Error("Oversized save");
    const raw = JSON.parse(text);
    if (raw?.format !== KEY) throw Error("Unknown save");
    const other = new Progress(undefined, false, raw);
    for (const k of ["found", "purchases", "badges", "visits", "met"] as const) {
      if (!Array.isArray(raw[k]) || raw[k].length !== other.data[k].length) throw Error("Incomplete save");
    }
    if (other.data.stars !== raw.stars || other.data.seals !== raw.seals) throw Error("Invalid puzzle data");
    if (raw.memories !== undefined && other.data.memories !== raw.memories) throw Error("Unknown memories");
    if (
      raw.marks !== undefined &&
      (!raw.marks ||
        typeof raw.marks !== "object" ||
        Array.isArray(raw.marks) ||
        Object.keys(raw.marks).length !== Object.keys(other.data.marks).length)
    )
      throw Error("Invalid field records");
    const memories = this.data.memories | other.data.memories;
    const band = memories === 7 && this.data.memories !== 7;
    if (
      raw.keepsakes !== undefined &&
      (!Array.isArray(raw.keepsakes) || raw.keepsakes.length !== other.data.keepsakes.length)
    )
      throw Error("Unknown keepsakes");
    if (
      raw.flights !== undefined &&
      (!Array.isArray(raw.flights) || raw.flights.length !== other.data.flights.length)
    )
      throw Error("Invalid sky passes");
    const passes = other.data.flights.filter((k) => !this.data.flights.includes(k));
    const fresh = other.data.found.filter((id) => !this.found.has(id));
    const purchases = other.data.purchases.filter((id) => !this.owned[id]);
    const awards = other.data.keepsakes.filter((id) => !this.data.keepsakes.includes(id));
    const costs = allLessons.reduce((v, item) => v + (purchases.includes(item.id) ? item.price : 0), 0);
    const wallet =
      this.wallet +
      fresh.reduce((v, id) => v + gems[loot.get(id)!.tier].value, 0) -
      costs -
      flightPrice * passes.length;
    // Two branches can spend the same gem differently. Never delete a
    // purchase or create a debt in order to merge those branches.
    const before = this.revision;
    return {
      finds: fresh.length,
      unlocks: purchases.length + awards.length + passes.length + Number(band),
      wallet,
      apply: () => {
        if (before !== this.revision || wallet < 0) return false;
        for (const id of fresh) {
          this.data.found.push(id);
          this.credit(id);
        }
        for (const id of purchases) this.purchase(id, false);
        for (const key of passes) this.pass(key, false);
        this.data.memories = memories;
        this.data.ribbons |= other.data.ribbons;
        for (const key of taskKeys)
          if (other.data.marks[key]) this.data.marks[key] = (this.data.marks[key] || 0) | other.data.marks[key]!;
        this.data.stars |= other.data.stars;
        this.data.seals |= other.data.seals;
        this.data.rifts |= other.data.rifts;
        this.data.pocket |= other.data.pocket;
        this.data.gifts |= other.data.gifts;
        this.data.chapter = Math.max(this.data.chapter, other.data.chapter);
        this.data.met = [...new Set([...this.data.met, ...other.data.met])];
        this.data.visits = [...new Set([...this.data.visits, ...other.data.visits])];
        this.data.badges = [...new Set([...this.data.badges, ...other.data.badges])];
        this.data.keepsakes.push(...awards);
        this.save();
        return true;
      },
    };
  }
  save() {
    this.revision++;
    try {
      if (this.store) {
        this.store.setItem(KEY, JSON.stringify(this.data));
        this.saved = true;
      }
    } catch {
      this.saved = false;
    }
  }
}
export function loadProgress() {
  let store: Storage | undefined;
  try {
    store = localStorage;
  } catch {
    /* play in memory */
  }
  return new Progress(store, matchMedia("(prefers-reduced-motion: reduce)").matches);
}

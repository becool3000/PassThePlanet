import * as T from "three";
import { play, playGem, volume } from "./audio";
import { type Player, type createSky } from "./sky";
import type { createMole } from "./mole";
import type { Form } from "./drip";
import { type Motion, type Area } from "./motion";
import {
  areaOf,
  point,
  arrivals,
  exits,
  beacons,
  islands,
  teachers,
  mentors,
  villagers,
  schools,
  lessons,
  type Element,
  type Region,
  type Pickup,
  type Secret,
  type Requirement,
  titles,
  pickups,
  secrets,
  gems,
  currents,
  gates,
  vents,
  stars,
  skyChart,
  listeningStone,
  templeSeals,
} from "./atlas";
import { steps } from "./steps";
import type { Landscape } from "./habitats";
import { destinations, landmarkNames, nearestChapter, tally, type Place } from "./itinerary";
import { outcrops, wildTrails } from "./outcrops";
import { wildEffects } from "./wildfx";
import { outside, R, routeDistance, bridgeValue, sprayShelf, climateAt, districtPoint } from "./world";
import { provinces, titlesByClimate } from "./climate";
import { welcome, formTips } from "./forms";
import { loadProgress, Progress, beaconValue } from "./progress";
import { createCataclysm } from "./cataclysm";
import { sites as rifts } from "./hollow";
import type { Guardians } from "./guardian";
import { stoneVoices } from "./memories";
import { createJournal } from "./journal";
import { villageGames, digSite, keepsakeNames } from "./activities";
import { createHud } from "./hud";
import { formWheel } from "./wheel";
import type { createControls } from "./controls";
import type { createEffects } from "./effects";
import { createGloops } from "./gloops";
import { createBlade } from "./blade";
import { createStory } from "./story";
import { createCore } from "./core";
import { emptied } from "./blight";
import { createCrossings } from "./crossings";
import { createWeaving } from "./weaving";
import { createFarewell } from "./farewell";
import { landAt, order } from "./faults";
import type { FlowerBed } from "./meadowGrass";
import { villages } from "./villages";
import { reef } from "./reef";
import { aletia } from "./aletia";
import { starCharts } from "./constellation";
import { fieldGames } from "./fieldGames";
import { createBlowhole } from "./blowhole";
import { shores } from "./shores";
import { coast } from "./coast";
import { routes } from "./routes";
import { waymarks } from "./waymarks";
import { roosts } from "./roosts";
import { roostId, sightings, wildlife } from "./wildlife";
import { SkyRide } from "./flights";
import { finaleKeys } from "./excursions";
import { exploreFields } from "./fieldwork";
import { fieldArt } from "./fieldArt";
import { promptForWonder, riddle, waitForLight, wonderDistance } from "./wonders";
import { fields } from "./world";
import { residents } from "./locals";
import { treasure } from "./treasure";

const hints: Record<Requirement, string> = {
  none: "Open",
  summit: "Land on the platform",
  challenge: "Read the inscription",
  wonder: "Examine the landmark",
  jet: "Dash through coral",
  dig: "Burrow into the mound",
  push: "Use Stone Strength",
  pound: "Slam onto the seal",
  night: "Wait for moonrise",
  current: "Swim the three hoops",
  stars: "Read the star chart",
  echo: "Send an Echo Pulse",
  sense: "Try the Choir Stone",
  unseen: "Mark the footprint",
  fish: "Follow the striped fish",
  pearl: "Bring five Royal Pearls",
  trinity: "Read the three seals",
  spout: "Land on the high shelf",
  wind: "Find the start flag",
  lift: "Ride the updraft",
  skim: "Skim the waves",
};
// Award short movement windows at the moment of contact. A solved
// landmark stays ready until the player asks to examine it.
const immediate = new Set<Requirement>(["pound", "dig", "jet", "spout", "lift", "skim", "wonder"]);
const doorVoices = ["choirLow", "choirMid", "choirHigh"];
const start = point("meadow", 0, 0);
const lift = point("cave", -2.5, 1.5),
  homeSky = point("sky", -16, 0),
  safeSea = point("sea", -8, -15);
const ahead = new T.Vector3(0, 0, -1);
const returnSites: Record<Element, T.Vector3> = {
  water: safeSea,
  air: districtPoint("highlands", 0, 6),
  rock: districtPoint("copper", 0, 6),
  forest: districtPoint("forest", 0, 31),
  fire: districtPoint("fire", 0, 38),
  ice: districtPoint("ice", 0, 36),
  star: districtPoint("star", 0, 30),
};
const shelters = [start, safeSea, ...beacons, ...Object.values(returnSites)];
const shelterLand = shelters.map((s) => landAt(s.clone().normalize()));
function closestShelter(pos: T.Vector3) {
  let best = start,
    d = Infinity;
  // Never across a tear.
  const land = landAt(pos.clone().normalize());
  for (const [i, shelter] of shelters.entries()) {
    if (shelterLand[i] !== land) continue;
    const dist = shelter.distanceToSquared(pos);
    if (dist < d) {
      best = shelter;
      d = dist;
    }
  }
  return best;
}

export function createAdventure(
  scene: T.Scene,
  camera: T.Camera,
  p: Player,
  m: Motion,
  controls: ReturnType<typeof createControls>,
  effects: ReturnType<typeof createEffects>,
  sky: ReturnType<typeof createSky> | null,
  mole: ReturnType<typeof createMole> | null,
  graphics: (high: boolean) => void,
  moon: (sun?: boolean) => void,
  guardians: Guardians | null,
  formations: Landscape,
  told: boolean,
  bed: FlowerBed,
) {
  // ?rift=5 opens beside the fifth rift on the road, with the earlier ones closed
  // and every form learned. Nothing is saved, so it never touches a real adventure.
  const rehearsal = Math.min(rifts.length, Math.floor(Number(new URLSearchParams(location.search).get("rift")) || 0));
  // ?core stands beside the way down. ?core=1 to ?core=4 open at the echo, the
  // giant, the shards or the last moment, ?core=5 on the planet in flower and ?core=6
  // at the start of the last flight.
  const query = new URLSearchParams(location.search).get("core"),
    below = query === null ? -1 : Math.min(6, Math.max(0, Math.floor(Number(query) || 0)));
  // ?waking plays the opening of the story on a planet that nobody has touched.
  const anew = new URLSearchParams(location.search).has("waking");
  // ?bridge=1 to ?bridge=7 stand in a mended land as it gives its last thread of
  // light, to see that bridge raised.
  let giving = Math.min(order.length - 1, Math.max(0, Math.floor(Number(new URLSearchParams(location.search).get("bridge")) || 0)));
  const mended = order.slice(0, Math.max(0, rehearsal - 1, giving)).reduce((bits, land) => bits | (1 << land), 0);
  const progress = anew
    ? new Progress(undefined)
    : below >= 0
      ? new Progress(undefined, false, {
          chapter: below >= 5 ? 3 : 2,
          rifts: 255,
          pocket: 0b01010110,
          gifts: 0b01010110,
          purchases: schools.map((f) => lessons[f][0].id),
        })
      : rehearsal > 0 || giving > 0
      ? new Progress(undefined, false, {
          chapter: 1,
          rifts: mended,
          purchases: schools.map((f) => lessons[f][0].id),
        })
      : loadProgress();
  const ride = new SkyRide(p, m);
  progress.given = giving ? mended & ~(1 << order[giving - 1]) : mended;
  m.skills = progress.owned;
  const games = villageGames(sky, mole, progress);
  // Players returning from earlier turns may already have a record.
  if (sky?.raced) progress.award("wings");
  if (mole?.dug) progress.award("lamp");
  const hud = createHud(progress),
    jewels = treasure(scene, progress),
    foes = createGloops(scene, progress, effects.burst);
  const wheel = formWheel(progress, () => m.selected, choose, controls.flush);
  controls.attachWheel(wheel);
  const field = exploreFields(p, m, progress, hud.toast, effects.burst, waypoint, moon);
  const outdoors = fieldArt(scene, field, progress, m);
  const rocks = outcrops(formations);
  const wild = wildTrails(rocks, p, m, progress, effects.burst, moon);
  const breezes = wildEffects(scene, rocks, progress);
  outdoors.obstacles.join(rocks.obstacles);
  const trials = fieldGames(scene, camera, progress, m, hud, effects, waypoint);
  const charts = starCharts(scene, progress);
  const passage = createBlowhole(scene, progress, hud, effects);
  const stones = stoneVoices(guardians, progress, hud, effects);
  const camps = shores(scene, progress),
    roads = waymarks(scene),
    animals = roosts(scene, progress, m, ride);
  const districts = villages(scene),
    runs = steps(scene, progress);
  const locals = residents(scene, progress),
    paths = routes(scene, progress),
    beach = coast(scene),
    city = aletia(scene, progress),
    garden = reef(scene, progress);
  const feet = new T.Vector3(),
    centre = new T.Vector3(),
    temp = new T.Vector3(),
    right = new T.Vector3();
  let legacyPrompt = false,
    label = "",
    local = "",
    place: Region = "meadow",
    active = false,
    time = 0;
  let tracked: { gem: Pickup; key: Region | Place } | null = null;
  let following: Secret | null = null;
  let target: T.Vector3 | null = null,
    targetArea: Area = "meadow",
    wayName = "",
    night = false,
    lastGate = "";
  let rings = 0,
    starsFound = progress.data.stars,
    ringTimer = 0,
    fishTime = -1,
    fishDone = false;
  const ringPrize = secrets.find((s) => s.id === "rings")!;
  const schoolNames = { ...welcome, water: "Aletian", air: "Wingdian", rock: "Molepeople" };
  let oldArea: Area = "meadow",
    oldRegion: Region = "meadow",
    lastPulse = 0;
  let goal: Secret | null = null,
    gateIndex = -1,
    back = false,
    near: Element | null = null;
  let stage = 0,
    neighbor = -1;
  let playing = false,
    byDig = false,
    windAt = 0,
    asleep = false;
  const playerPos = new T.Vector3();
  const blade = createBlade(scene);
  const crossing = createCrossings(scene, progress);
  const story = createStory(
    scene,
    progress,
    m,
    hud,
    effects,
    foes,
    (pos, title, region) => waypoint(pos, title, region),
    (s) => guidePuzzle(s),
    (pos) => {
      if (target === pos) waypoint(null, "");
    },
    told,
    {
      begin: (home, done) => cataclysm.start(home, m.reduced, done),
      mend: (land, landed, done) => cataclysm.mend(land, m.reduced, landed, done),
      get active() {
        return cataclysm.active;
      },
      get height() {
        return cataclysm.height;
      },
    },
    crossing,
    {
      ready: () =>
        (m.grounded || m.floating) && !m.onKite && !m.tether.hook && !playing && !sky?.talking && !foes.standing(),
      begin: (land, title, done) => weaving.start(land, title, m.reduced, done),
    },
  );
  const core = createCore(
    scene,
    progress,
    m,
    hud,
    effects,
    foes,
    story.tale,
    (pos, area, look) => {
      travel(pos, area);
      p.forward.copy(look).sub(pos).projectOnPlane(p.up).normalize();
    },
    () => moon(true),
    () => farewell.start(),
    bed,
  );
  const cataclysm = createCataclysm(scene, story.tale, () => beside(rifts[0].pos, 19));
  const weaving = createWeaving(
    scene,
    story.tale,
    crossing.weave,
    (dir, at) => {
      travel(outside(dir), "meadow");
      p.forward.copy(at).sub(temp.copy(p.up).multiplyScalar(R + p.altitude)).projectOnPlane(p.up).normalize();
    },
    (at) => effects.burst(at, 0xffd98a, m.reduced ? 5 : 34, 1.8),
  );
  const farewell = createFarewell(p, story.tale, guardians, locals, () => moon(true));
  const aim = () =>
    foes.nearest(centre, m.area) ?? (m.area === "core" ? core.target(centre) : story.heart(centre));
  const fishRoute = [
    point("sea", -12, -30, 3.7),
    point("sea", -16, -31, 3),
    point("sea", -21, -34, 3),
    point("sea", -24, -40, 2),
  ];
  const guideFish = fishRoute[0].clone();
  function settings() {
    m.reduced = progress.data.reduced;
    m.crown = progress.data.crown;
    m.accessory = progress.data.accessory;
    effects.wear(progress.data.trail);
    controls.mouse.settings(progress.data.sensitivity, progress.data.invert);
    volume(progress.data.volume);
    mole?.volume(progress.data.volume);
    graphics(progress.data.detail);
  }
  settings();
  function travel(pos: T.Vector3, area: Area, water = false) {
    if (m.area === "sky" && area !== "sky") sky?.leaveCity();
    if (m.area !== area && (m.area === "cave" || area === "cave")) mole?.passage(area === "cave");
    p.up.copy(pos).normalize();
    p.altitude = pos.length() - R;
    p.velocity = 0;
    p.forward.copy(ahead).projectOnPlane(p.up);
    if (p.forward.lengthSq() < 1e-5) p.forward.set(1, 0, 0).projectOnPlane(p.up);
    p.forward.normalize();
    m.reset(p, area);
    crossing.moved();
    field.reset();
    wild.reset();
    if (water) {
      m.choose("water");
      m.swimming = true;
      m.grounded = false;
    }
    foes.protect();
    if (!tracked && !following) target = null;
    rings = 0;
    label = "";
    effects.burst(pos, 0xffda67, 16);
  }
  // On the ground a few metres to one side of a place, and facing it.
  function beside(pos: T.Vector3, metres: number) {
    const way = new T.Vector3(1, 0, 0).projectOnPlane(pos.clone().normalize()).normalize();
    travel(outside(way.multiplyScalar(metres).add(pos).normalize()), "meadow");
    p.forward.copy(pos).sub(temp.copy(p.up).multiplyScalar(R + p.altitude)).projectOnPlane(p.up).normalize();
  }
  function choose(f: Form) {
    if (!m.choose(f)) {
      if (f !== "base") {
        const t = teachers[f];
        if (!emptied(mentors[f]))
          hud.toast("Find " + t.name, titles[t.region] + " · " + schoolNames[f] + " mentor", 2.6, 2);
        waypoint(mentors[f], t.name);
      }
      return;
    }
    if (f !== "base" && target === mentors[f]) target = null;
    hud.toast(welcome[f] + " form", formTips[f], 1.6);
  }
  function waypoint(dest: T.Vector3 | null, title: string, region: Region = "meadow") {
    tracked = following = null;
    // Nothing can be found in a drained land. Point to the rift that took it.
    if (dest && !progress.open(landAt(temp.copy(dest).normalize()))) {
      hud.toast(title + " is adrift", "The bridge of light comes first.", 4.5, 4);
      story.lead();
      return;
    }
    if (dest && emptied(dest) && !rifts.some((r) => r.pos === dest)) {
      const rift = story.keeper(dest),
        person = Object.values(mentors).includes(dest);
      hud.toast(
        person ? title + " is gone" : "That land has lost its colour",
        "Close “" + rift.title + "” to bring it and its people home.",
        5,
        4,
      );
      dest = rift.pos;
      title = rift.title;
      region = "meadow";
    }
    target = dest;
    targetArea = dest === mentors.air ? "sky" : dest === mentors.rock ? "cave" : areaOf(region);
    wayName = title;
  }
  // A place that Caelumbra can't be carried to yet.
  function afar(pos: T.Vector3) {
    if (!emptied(pos)) return false;
    hud.toast("That land is still dark", "Close its rift, and the way will know you again.", 4, 4);
    return true;
  }
  function nextStep(s: Secret) {
    if (s.needs === "challenge") return field.next(s, night);
    if (s === ringPrize) return currents[rings] ?? s.pos;
    if (s.id === "fish" && !fishDone) return guideFish;
    if (s === skyChart) {
      for (let i = 0; i < stars.length; i++) if (!(starsFound & (1 << i))) return stars[i];
    }
    return s.pos;
  }
  function guidePuzzle(s: Secret, fromChest = false) {
    // The telescope asks for eight particular finds. If any are missing,
    // point to the nearest one, even across the seam at the far pole.
    if (s.id === "northlight" && !field.ready(s)) {
      let nearest = s,
        d = Infinity;
      for (const id of finaleKeys) {
        if (progress.found.has(id)) continue;
        const candidate = secrets.find((v) => v.id === id)!;
        const distance = candidate.pos.distanceToSquared(feet);
        if (distance < d) {
          d = distance;
          nearest = candidate;
        }
      }
      field.explain(s);
      s = nearest;
    } else if (s.id === "almanac" && !field.ready(s)) s = skyChart;
    if (s.id === "race" && !trials.flight.complete) {
      trials.explain(s, controls.device);
      return;
    }
    waypoint(s.pos, s.title, s.region);
    if (emptied(s.pos)) return;
    if (s.id === "carillon" && !fromChest) {
      hud.toast(s.title, s.hint, 5, 4);
      return;
    }
    if (s.needs === "challenge" && !field.ready(s)) field.explain(s);
    else hud.toast(s.title, s.needs === "challenge" ? "The relic is ready to collect." : s.hint, 5, 4);
    following = s;
    target = nextStep(s);
  }
  // Once invited to help, keep going from one stone to the next. A map
  // marker or a mentor selection takes precedence over a previous hunt.
  function hunt(key: Region | Place) {
    const stop = destinations.find((p) => p.key === key);
    const region = stop?.region ?? "wild";
    const list = stop?.stones ?? pickups;
    const score = stop && tally(progress, stop);
    let best = Infinity,
      next: Pickup | null = null,
      drained = false;
    if (!(score?.compass ?? progress.compass(region))) return;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (g.region !== region || progress.lifetime < (g.requires || 0) || progress.found.has(g.id)) continue;
      const d = g.pos.distanceToSquared(feet);
      if (d < best && emptied(g.pos)) drained = true;
      else if (d < best) {
        best = d;
        next = g;
      }
    }
    waypoint(next?.pos ?? null, next ? gems[next.tier].name : "", region);
    tracked = next ? { gem: next, key } : null;
    if (!next) {
      const held = (score?.left ?? progress.loose(region)) > 0;
      hud.toast(
        titles[key],
        drained
          ? "The rest went with the colour. Close the rift that holds this land."
          : held ? "Find " + bridgeValue + " gem value to light the path above the bay." : "All loose gems found.",
        3.5,
        3,
      );
    }
  }
  const journal = createJournal(progress, p.up, {
    form: choose,
    selected: () => m.selected,
    device: () => controls.device,
    waypoint,
    hunt,
    landmark(key) {
      const pos = wild.nearest(key);
      if (pos) waypoint(pos, landmarkNames[key]);
      else hud.toast(titlesByClimate[key], "Give this spot a little time to recover.", 2.5, 2);
    },
    puzzle: guidePuzzle,
    lead: () => story.lead(),
    settings,
    games,
    stones,
    fly(key, index) {
      if (!progress.data.flights.includes(key)) return;
      const id = roostId(key, index);
      if (!progress.found.has(id)) return;
      const stop = pickups.find((g) => g.id === id);
      if (!stop) return;
      if (!progress.open(1)) {
        hud.toast("The wind is lost", "No one can ride it until the way to the Kite Highlands is open.", 4.5, 4);
        return;
      }
      waypoint(null, "");
      travel(stop.pos, "meadow");
      ride.board(key, index);
      hud.toast(
        wildlife[key].name + " · Sky ride",
        "Lean to steer. Jump to leap off or drop to land below.",
        3.7,
        3,
      );
      play("whoosh");
    },
    returnTrip(f) {
      if (!progress.learned(f) || progress.lifetime < beaconValue || afar(returnSites[f])) return;
      waypoint(null, "");
      travel(returnSites[f], "meadow");
      const look = f === "air" || f === "rock" ? arrivals[f] : mentors[f];
      p.forward.copy(look).projectOnPlane(p.up).normalize();
      play("change");
    },
    sail(i) {
      if (!progress.beaconOpen(i) || afar(beacons[i])) return;
      travel(beacons[i], "meadow");
      const face = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), p.up);
      p.forward.set(0, 0, -1).applyQuaternion(face);
      hud.toast(islands[i].name, "The beacon remembers you.", 2.3, 2);
      play("change");
    },
    restored() {
      settings();
      field.refresh();
      starsFound = progress.data.stars;
      if ((tracked && progress.found.has(tracked.gem.id)) || (following && progress.found.has(following.id)))
        waypoint(null, "");
    },
    home() {
      travel(start, "meadow");
      progress.hearts = progress.maxHearts;
    },
    pause() {
      hud.pause();
      controls.release();
      controls.mouse.suspend(true);
    },
    resume() {
      controls.release();
      controls.mouse.suspend(false);
    },
  });
  controls.onMenu(journal.command, journal.scroll);
  hud.book.onclick = () => {
    if (active) journal.open(0, place);
  };

  function placeOf(s: Secret) {
    return s === listeningStone ? charts.location() : s.pos;
  }
  function claim(s: Secret) {
    const prior = progress.seals;
    if (!progress.collect(s.id)) return;
    const spot = placeOf(s);
    if (following === s || target === spot || target === s.pos) waypoint(null, "");
    let echo = "";
    if (progress.seals !== prior) {
      const index = templeSeals.findIndex((t) => t.id === s.id);
      if (index >= 0) {
        echo = " The " + welcome[templeSeals[index].form] + " seal shines in the abyss.";
        if (progress.seals === 7) echo += " The temple is open!";
      }
    }
    m.delight = 0.66;
    playGem(s.tier);
    if (s.reward === "pearl") play("pearl");
    if (!m.reduced) jewels.shimmer(s.tier, spot, time);
    effects.burst(spot, gems[s.tier].color, m.reduced ? 3 : 24);
    const chapter = nearestChapter(s.region, s.pos);
    const cleared = tally(progress, chapter).complete;
    const reward =
      s.reward === "pearl"
        ? " Royal Pearl " +
          progress.pearls +
          " of 5." +
          (progress.pearls === 5 ? " Meet Queen Nymara at the Pearl Palace." : "")
        : "";
    const crossing = progress.lifetime >= beaconValue && progress.lifetime - gems[s.tier].value < beaconValue;
    const returnTrip =
      crossing || (s.region === "wild" && progress.lifetime >= beaconValue)
        ? " Return to beacons you’ve lit from the World page."
        : "";
    const lit =
      progress.lifetime >= bridgeValue && progress.lifetime - gems[s.tier].value < bridgeValue
        ? " The Light Bridge is awake. Jump from the flag above the bay."
        : "";
    const trail = progress.finishedCut(s.tier) ? " " + gems[s.tier].name + " trail unlocked in Treasure." : "";
    journal.discover(
      s.title,
      s.text +
        reward +
        echo +
        trail +
        returnTrip +
        lit +
        (progress.complete
          ? " Every region is complete! The planet remembers its first spark."
          : cleared
            ? " " + chapter.name + " complete!"
            : ""),
      s.reward,
      s.region,
      s.tier,
      s.id === "crown" ? 4 : s.id === "crest" ? 11 : -1,
    );
    label = "";
  }
  function use() {
    if (core.label) return core.use();
    if (near) {
      journal.visit(near, place);
      return true;
    }
    if (neighbor >= 0) {
      const v = villagers[neighbor];
      progress.meet(v.id);
      journal.discover(v.name, v.line, "relic", "sea", -1, 8 + neighbor);
      return true;
    }
    if (gateIndex >= 0) {
      const g = gates[gateIndex];
      if (!progress.owned[g.id]) {
        const f = g.id === "tunnel" ? "rock" : g.id === "windway" ? "air" : "water";
        waypoint(mentors[f], teachers[f].name);
        hud.toast("Path closed", "Unlock this route with " + teachers[f].name + " for 20 gems.");
      } else if (g.id === "tunnel" && !progress.owned.dive && !back) {
        hud.toast("The other side is flooded", "Visit Queen Nymara to learn Ocean’s Blessing.");
      } else {
        const dest = back ? g.pos : g.dest;
        travel(dest, back ? areaOf(g.region) : "meadow", !back && g.id !== "windway");
        play("change");
      }
      return true;
    }
    if (goal) {
      if (goal.needs === "wonder" && waitForLight(goal, night)) {
        moon(night);
        foes.protect();
        play("echo");
        hud.toast(night ? "Waiting for dawn" : "Waiting for night", goal.hint, 4.5, 3);
      } else if (goal.needs === "night" && !night) {
        moon();
        foes.protect();
        play("echo");
        hud.toast("The tide turns", "Moonlight coaxes the clam open.", 2.4, 2);
      } else if (goal.needs === "trinity" && progress.seals !== 7) {
        journal.seals(place);
      } else if (!canOpen(goal) && (goal.id === "race" || goal.id === "foot" || goal.id === "dig")) {
        trials.explain(goal, controls.device);
      } else if (goal === skyChart && starsFound !== 7) {
        const index = stars.findIndex((_, i) => (starsFound & (1 << i)) === 0);
        waypoint(stars[index], "Star light", "sky");
        hud.toast(
          "Sailor’s constellation",
          index === 0
            ? "The first light hangs over the western edge."
            : index === 1
              ? "Look for the light to the south."
              : "A light is shining in the northeast.",
        );
      } else if (canOpen(goal)) claim(goal);
      else if (goal.needs === "challenge") guidePuzzle(goal, true);
      else {
        const s = goal;
        hud.toast(hints[s.needs], s.hint);
      }
      return true;
    }
    return false;
  }
  function canOpen(s: Secret) {
    const k = progress.owned;
    switch (s.needs) {
      case "wonder": {
        const w = riddle(s);
        return w.test(m, p.altitude - (w.pos.length() - R), night);
      }
      case "challenge":
        return field.ready(s);
      case "none":
        return true;
      case "summit":
        return m.grounded && Math.abs(feet.length() - s.pos.length()) < 0.15;
      case "pearl":
        return progress.pearls === 5;
      case "trinity":
        return progress.seals === 7;
      case "unseen":
        return trials.prints.complete;
      case "fish":
        return fishDone;
      case "stars":
        return starsFound === 7;
      case "current":
        return rings === 3;
      case "night":
        return night;
      case "spout":
        return m.grounded && Math.abs(feet.length() - s.pos.length()) < 0.14;
      case "lift":
        return !!k.lift && m.vent && m.form === "air";
      case "skim":
        return !!k.skim && m.form === "water" && m.horizontal.length() > 9 && !m.swimming;
      case "dig":
        return m.burrow > 0;
      case "push":
        return m.form === "rock" && !!k.push;
      case "jet":
        return m.dash && m.boost > 0 && m.form === "water" && !!k.jet;
      case "wind":
        return trials.flight.complete;
      case "pound":
        return m.struck;
      case "echo":
        return charts.revealed();
      case "sense":
        return trials.choir.complete;
    }
  }

  function detect(region: Area) {
    if (region === "core") {
      place = "meadow";
      local = "The heart of the planet";
      return;
    }
    if (region !== "meadow") {
      place = region;
      local = "";
      return;
    }
    const x = (p.up.x * R) / Math.max(p.up.y, 0.05),
      z = (p.up.z * R) / Math.max(p.up.y, 0.05);
    const deep = m.swimming || p.altitude < -1;
    local = "";
    if (p.up.y <= 0.963) {
      const climate = climateAt(p.up);
      place = provinces[climate];
      if (place === "wild") local = titlesByClimate[climate];
      return;
    }
    if (
      (x > -30 &&
        x < 28 &&
        z < -16 &&
        z > -77 &&
        (deep || m.floating || feet.distanceToSquared(mentors.water) < 25)) ||
      deep
    ) {
      place = "sea";
      if (x > 6 && z < -51) local = p.altitude < -22 ? "The Abyss" : "Trench Mouth";
      else if (z < -51) local = "Pearl Palace";
      else if (z < -38) local = "Sunken Kingdom";
      else if (z < -26) local = "Coral Gardens";
      else local = "The Shallows";
    } else place = "meadow";
  }
  function activities(dt: number, region: Area) {
    if (region === "sky" && !progress.found.has("star")) {
      for (let i = 0; i < stars.length; i++) {
        if ((starsFound & (1 << i)) === 0 && centre.distanceToSquared(stars[i]) < 2.4) {
          starsFound |= 1 << i;
          progress.data.stars = starsFound;
          progress.save();
          play("ring");
          if (starsFound === 7) waypoint(skyChart.pos, skyChart.title, skyChart.region);
          else if (target === stars[i] && !following) waypoint(null, "");
          hud.toast(
            "Star chart",
            starsFound === 7 ? "Check the north edge of the city." : "Another light on the north rim chart.",
          );
        }
      }
    }
    if (region !== "meadow") return;
    if (rings > 0 && rings < 3 && (ringTimer -= dt) <= 0) {
      rings = 0;
      hud.toast("Current faded", "Start at the first gold hoop.");
    }
    if (
      m.swimming &&
      !progress.found.has("rings") &&
      rings < 3 &&
      centre.distanceToSquared(currents[rings]) < 7.3
    ) {
      rings++;
      ringTimer = 18;
      if (rings === 3) waypoint(ringPrize.pos, ringPrize.title);
      play("ring");
      hud.toast(
        "Current " + rings + " / 3",
        rings === 3 ? "Find the pearl by the palace." : "Swim through the next gold hoop.",
      );
    }
    if (m.swimming && !fishDone && !progress.found.has("fish") && centre.distanceToSquared(guideFish) < 28) {
      if (fishTime < 0) {
        fishTime = 0;
        hud.toast("A curious fish", "Follow its golden stripes.");
      }
      fishTime = Math.min(3, fishTime + dt * 0.32);
      const a = Math.min(2, Math.floor(fishTime));
      guideFish.lerpVectors(fishRoute[a], fishRoute[a + 1], fishTime - a);
      if (fishTime === 3) {
        fishDone = true;
        play("ring");
        hud.toast("The fish is waiting", "Look beneath its tail for a pearl.");
      }
    }
  }
  function placeHint(region: Area, dt: number) {
    const pulsed = m.pulse > lastPulse;
    lastPulse = m.pulse;
    // Every quest sleeps until its land has its colour back.
    if (asleep) {
      near = goal = null;
      label = "";
      gateIndex = neighbor = -1;
      return;
    }
    const playingNote = trials.step(dt, region, centre, pulsed, controls.device);
    const answer = region === "meadow" && stones.listen(centre, pulsed && m.pulseKind === "rock", controls.device);
    if (answer) {
      m.delight = 0.86;
      if (target === answer) waypoint(null, "");
    }
    const heard = region === "meadow" && pulsed && m.pulseKind === "water" && charts.listen(centre);
    if (heard) {
      m.delight = 0.74;
      waypoint(charts.location(), "Stone toes");
      hud.toast("The listening stone", "Follow its gaze. Look between the toes.", 3.4, 3);
    }
    let min = 11;
    near = null;
    goal = null;
    label = "";
    gateIndex = neighbor = -1;
    for (let i = 0; i < schools.length; i++) {
      const f = schools[i];
      if (areaOf(teachers[f].region) !== region || emptied(mentors[f])) continue;
      const d = feet.distanceToSquared(mentors[f]);
      if (d < min) {
        min = d;
        near = f;
        label = teachers[f].name;
      }
    }
    if (region === "meadow" && progress.found.has("crown") && !emptied(locals.audience) && feet.distanceToSquared(locals.audience) < min) {
      min = feet.distanceToSquared(locals.audience);
      near = "water";
      label = teachers.water.name;
    }
    if (region === "meadow")
      for (let i = 0; i < villagers.length; i++) {
        const d = centre.distanceToSquared(villagers[i].pos);
        if (d < Math.min(min, 6.25) && !emptied(villagers[i].pos)) {
          min = d;
          label = villagers[i].name;
          neighbor = i;
          near = null;
        }
      }
    for (let i = 0; i < gates.length; i++) {
      const gate = gates[i];
      const inDist = region === areaOf(gate.region) ? feet.distanceToSquared(gate.pos) : Infinity;
      const outDist = region === "meadow" ? feet.distanceToSquared(gate.dest) : Infinity;
      const d = Math.min(inDist, outDist);
      if (d < Math.min(7.5, min) && !emptied(gate.pos) && !emptied(gate.dest)) {
        near = null;
        neighbor = -1;
        gateIndex = i;
        min = d;
        back = outDist < inDist;
        label = gate.title;
      }
    }
    let nearest: Secret | null = null,
      shortest = 22 * 22;
    for (let i = 0; i < secrets.length; i++) {
      const s = secrets[i];
      if (progress.lifetime < (s.requires || 0) || areaOf(s.region) !== region || progress.found.has(s.id))
        continue;
      let d = feet.distanceToSquared(placeOf(s));
      if (s.needs === "wonder" && d < 128) d = wonderDistance(s, d, p.altitude);
      if (d < shortest) {
        shortest = d;
        nearest = s;
      }
      if (d < Math.min(min, 6.25)) {
        if (s.needs === "skim" && m.swimming) continue;
        min = d;
        near = null;
        gateIndex = neighbor = -1;
        goal = s;
        const ready = canOpen(s);
        label = ready ? (s.needs === "pearl" ? "Show Nymara the pearls" : s.title) : hints[s.needs];
        if (s.needs === "wonder" && !ready) label = promptForWonder(s, night);
        if (s.id === "foot" && trials.prints.marked && !ready) label = "Look away from the flag";
        if (s.id === "dig" && trials.choir.active) label = "";
        if (ready && immediate.has(s.needs)) {
          claim(s);
          return;
        }
      }
    }
    if (!label && feet.distanceToSquared(sprayShelf) < 7 && progress.lifetime < bridgeValue)
      local = "Light Bridge · " + progress.lifetime + " / " + bridgeValue;
    if (
      pulsed &&
      (m.pulseKind === "water" || m.pulseKind === "rock") &&
      !answer &&
      !playingNote &&
      !heard &&
      nearest
    ) {
      waypoint(placeOf(nearest), nearest.title, nearest.region);
      hud.toast(
        "A hidden echo",
        nearest === listeningStone && charts.revealed() ? "Look between the toes." : nearest.hint,
      );
    }
  }
  function pickup(region: Area, dt: number) {
    jewels.note(dt, false);
    for (let i = 0; i < pickups.length; i++) {
      const g = pickups[i];
      if (
        areaOf(g.region) !== region ||
        g.pos.distanceToSquared(centre) > 1.46 ||
        progress.found.has(g.id) ||
        emptied(g.pos) ||
        progress.lifetime < (g.requires || 0) ||
        (g.platform && p.altitude < g.platform.altitude - 0.09)
      )
        continue;
      const hadGuide = progress.compass(g.region);
      if (!progress.collect(g.id)) continue;
      if (g.container) jewels.crack(g);
      if (g === tracked?.gem) hunt(tracked.key);
      const island = g.region === "wild" ? nearestChapter(g.region, g.pos) : null;
      const stamp = island && tally(progress, island);
      if (progress.lifetime >= beaconValue && progress.lifetime - gems[g.tier].value < beaconValue) {
        hud.toast("Beacon passage", "Use World in the Journal to revisit any beacon you’ve lit.", 3.3, 3);
        play("treasure");
      }
      if (progress.lifetime >= bridgeValue && progress.lifetime - gems[g.tier].value < bridgeValue) {
        hud.toast("The Light Bridge", "Jump from the flag above the bay to reach the sun crown.", 4, 4);
        play("treasure");
      }
      if (!hadGuide && progress.compass(g.region)) {
        hud.toast(
          "Gem compass unlocked",
          "Open Treasure to track loose gems in " + titles[g.region] + ".",
          3.5,
          2,
        );
        play("treasure");
      }
      if (island && stamp?.loose === Math.ceil(island.stones.length * 0.75)) {
        hud.toast("Island compass unlocked", "Open World to track gems on " + island.name + ".", 3.5, 2);
        play("treasure");
      }
      if (g.animal) {
        const count = sightings(progress.found, g.animal),
          family = wildlife[g.animal];
        const complete = count === family.sites.length;
        hud.toast(
          family.name + " · " + count + " / " + family.sites.length,
          complete
            ? "Golden star earned! Choose your friend in Treasure."
            : count === 1
              ? "Invite this friend in Treasure or open World for a sky ride."
              : family.note,
          3.8,
          3,
        );
      }
      const gem = gems[g.tier];
      hud.pickup(g.tier, g.pos, camera);
      if (!m.reduced) jewels.shimmer(g.tier, g.pos, time);
      effects.burst(g.pos, gem.color, m.reduced ? 2 : 7);
      const note = jewels.note(0, true);
      playGem(g.tier, note);
      if (note === 3 || g.tier >= 3 || progress.found.size === 1) m.delight = 0.42;
      if (progress.counts[g.region].found === progress.counts[g.region].total) {
        if (progress.complete)
          journal.discover(
            "The first spark",
            "Every region is complete! Caelumbra has found every gem, pearl and secret on the planet.",
            "pearl",
            g.region,
          );
        else hud.toast(titles[g.region] + " complete!", "All gems and secrets found.", 4, 4);
        play("treasure");
        play("pearl");
      } else if (island && stamp?.complete) {
        hud.toast(island.name + " complete!", "All gems and secrets found on this island.", 4, 4);
        play("pearl");
      } else if (progress.finishedCut(g.tier)) {
        hud.toast(gem.name + " set complete", "Wear the new sparkle trail in Treasure.", 3.6, 3);
        play("treasure");
      } else if (g.tier >= 3 || progress.found.size === 1) {
        hud.toast(
          gem.name + "  +" + gem.value,
          progress.found.size === 1 ? "Trade gems with a mentor for new powers." : "",
          2.25,
        );
      }
    }
  }

  // @frame-begin
  function before(region: Area) {
    feet.copy(p.up).multiplyScalar(R + p.altitude);
    m.vent = false;
    m.ventHeight = 0;
    for (let i = 0; i < vents.length; i++) {
      if ((i === 0 ? "sky" : "meadow") !== region) continue;
      const v = vents[i],
        rise = feet.length() - v.length();
      if (rise >= -1 && rise < 9.1 && feet.distanceToSquared(v) - rise * rise < 4.3) {
        m.vent = true;
        m.ventHeight = rise;
      }
    }
    if (region === "meadow" && !m.onKite) wild.wind();
    if (controls.choice) choose(controls.choice);
  }
  function step(dt: number, region: Area, free: boolean, interact: boolean) {
    active = free;
    if (sky) m.wingSet = sky.wingSet;
    // An activity owns both input and the HUD through its results screen.
    // Present the reward only after the player regains control in the village.
    if (sky?.mode === "race" || mole?.mode === "dig") playing = true;
    if (!active) {
      label = "";
      m.slash = 0;
      return false;
    }
    time += dt;
    feet.copy(p.up).multiplyScalar(R + p.altitude);
    centre.copy(feet).addScaledVector(p.up, 0.83);
    if (m.onKite) {
      m.slash = 0;
      const sky = climateAt(p.up);
      place = provinces[sky];
      const metres = Math.max(0, Math.ceil(ride.remaining));
      const stop = ride.next === 3 ? "Landmark" : ride.next === -1 ? "Landing" : "Flower " + (ride.next + 1);
      local = stop + (metres > 6 ? " · " + metres + " m" : " below");
      label = "";
      if (controls.taps.has("KeyM")) journal.open(0, place);
      return true;
    }
    if (region === "meadow") {
      roads.step(m, centre);
      const ledge = passage.step(p, m, centre);
      if (ledge) waypoint(ledge, "Red flag");
      // The intact coral can push Drip back to the near side.
      feet.copy(p.up).multiplyScalar(R + p.altitude);
      centre.copy(feet).addScaledVector(p.up, 0.83);
    }
    if (playing) {
      playing = false;
      foes.protect();
      const pin = region === "sky" && sky?.raced ? "wings" : region === "cave" && mole?.dug ? "lamp" : null;
      if (pin && progress.award(pin)) {
        play("treasure");
        play("pearl");
        effects.burst(centre, 0xffdc6f, 24);
        m.delight = 0.82;
        hud.toast(keepsakeNames[pin] + " earned!", "Wear it in the Journal’s Treasure page.", 4.3, 4);
      }
    }
    detect(region);
    asleep = region !== "core" && emptied(centre);
    const burned = region === "meadow" && !asleep && field.step(dt, night) && foes.wound(p, m, centre, fields.fire.dir);
    if (region === "meadow" && !asleep) {
      const detail = wild.step(dt, night);
      // A crystal or berry can respond before Drip reaches its centre.
      if (target && !following && !tracked && (target === wild.activated() || target === m.tether.hook?.pos))
        waypoint(null, "");
      local = field.state.reminder || detail || local;
    }
    if (place !== oldRegion) {
      progress.visit(place);
      oldRegion = place;
    }
    if (oldArea !== region) {
      oldArea = region;
      foes.protect();
      if (region === "cave")
        hud.toast("Lamp Square", "Mica is on the left. Follow the gold paths to the dig face.", 3.7, 2, true);
      if (region === "sky")
        hud.toast(
          "Wingdian Heights",
          "Find Zephyr by the first cloud house. The blue circle returns to Kite Peak.",
          3.7,
          2,
          true,
        );
    }
    const gate = sky?.gateHint || "";
    if (gate !== lastGate) {
      lastGate = gate;
      if (gate) hud.toast("Sky Race", gate, 3, 2);
    }
    const digClose = region === "cave" && feet.distanceToSquared(digSite) < 28;
    if (digClose && !byDig) hud.toast("Rhythm dig", "Step onto the gold circle to play or practise.", 2.8, 1);
    byDig = digClose;
    if (controls.taps.has("KeyM")) {
      journal.open(0, place);
      return true;
    }
    if (stage === 0 && time > 0.45) {
      stage = 1;
      if (!progress.found.size)
        hud.toast("The first spark", "Follow a trail of gems or strike out on your own.", 3, 1, true);
    }
    pickup(region, dt);
    if (!asleep) activities(dt, region);
    placeHint(region, dt);
    legacyPrompt = !label;
    if (core.label) label = core.label;
    if (!label) label = (region === "cave" ? mole?.nearby : region === "sky" ? sky?.nearby : "") || "";
    if (journal.active || (interact && use())) return true;
    const stroke = blade.step(dt, m, p, controls.taps.has("KeyF"), centre, aim);
    if (stroke) foes.strike(stroke, region);
    if (crossing.halted() && time > windAt) {
      windAt = time + 7;
      play("whoosh");
      hud.toast("The wind turns you back", "Only a bridge of light will hold.", 3.2, 3);
    }
    if (giving && time > 2) {
      progress.given |= 1 << order[giving - 1];
      progress.revision++;
      giving = 0;
    }
    let chilled = story.step(dt, region, centre, stroke, controls.device, p);
    // The core can carry Caelumbra to another place, so it goes last.
    if (core.step(dt, region, centre, stroke, p)) chilled = true;
    if (m.area !== region) return true;
    if (foes.step(dt, region, centre, p, m) || burned || chilled) {
      if (progress.hearts <= 0) {
        const dest = region === "sky" ? homeSky : region === "cave" ? lift : region === "core" ? core.entry : closestShelter(feet);
        travel(dest, region);
        progress.hearts = progress.maxHearts;
        story.fallen();
        core.fallen();
        hud.toast("Back on your feet", "You kept all your gems.", 3, 4);
      } else if (burned) hud.toast("Hot feet!", "Use Fire on lava or wait on the black stones.", 2.6, 3);
      else if (region === "core") hud.toast("Cold as nothing", "Jump the waves. Step aside when it lunges.", 2.6, 3);
      else if (chilled) hud.toast("Cold as nothing", "Jump over the waves as they reach you.", 2.6, 3);
      else hud.toast("Ouch!", "Swing your blade, stomp or roll.", 2.5, 2);
    }
    return false;
  }
  function frame(dt: number, sunlight: number, eye: T.Vector3, origin: T.Vector3, facing: T.Vector3, establishing = false) {
    night = sunlight < 0.38;
    // Play stands still in a film moment, and the world goes on.
    if (weaving.active || farewell.active) {
      time += dt;
      core.idle(dt);
    }
    const conversing = sky?.talking || mole?.mode === "talk" || mole?.mode === "shop";
    const r = establishing || active || conversing ? m.area : "hidden";
    playerPos.copy(p.up).multiplyScalar(R + p.altitude);
    stones.frame();
    foes.frame(time, r, playerPos);
    blade.frame(m, p.up, origin, r !== "hidden");
    story.frame(dt, r === "meadow", playerPos);
    crossing.frame(dt, time, r === "meadow");
    weaving.frame(dt, time, playerPos);
    core.frame(dt, r, p.up, playerPos);
    jewels.frame(time, r, playerPos, eye, dt, night);
    locals.frame(dt, time, r, playerPos, eye);
    districts.frame(r, time, m.reduced);
    runs.frame(r === "meadow", playerPos);
    paths.frame(time, r, playerPos, rings, starsFound);
    camps.frame(time, r === "meadow", playerPos);
    outdoors.frame(time, sunlight, r === "meadow", playerPos);
    breezes.frame(p.up, playerPos, wild.elapsed(), r === "meadow", night);
    roads.frame(time, r === "meadow", playerPos);
    animals.frame(time, dt, r, origin, facing, eye);
    beach.frame(
      time,
      r === "meadow" || sky?.mode === "carryUp" || sky?.mode === "carryDown",
      playerPos,
      dt,
      m.reduced,
    );
    trials.frame(r, time);
    passage.frame(time, r === "meadow", playerPos);
    const echo = charts.frame(dt, time, r, playerPos);
    if (echo >= 0) play(doorVoices[echo]);
    const note = city.frame(dt, r === "meadow", playerPos, progress.seals);
    if (note >= 0) play(doorVoices[note]);
    garden.frame(time, sunlight, r === "meadow", playerPos, guideFish, progress.data.detail);
    if (following) target = nextStep(following);
    if (target && active && m.area !== "core") {
      right.crossVectors(p.forward, p.up);
      let next = target,
        title = wayName;
      if (m.area === "cave" && targetArea !== "cave") {
        next = exits.cave;
        title = "Take the lift";
      } else if (m.area === "sky" && targetArea !== "sky") {
        next = exits.sky;
        title = "Ride down";
      } else if (m.area === "meadow" && targetArea !== "meadow") {
        next = targetArea === "sky" ? arrivals.air : arrivals.rock;
        title = targetArea === "sky" ? "Meet the Wingdian" : "Cave entrance";
      }
      temp.copy(next).normalize();
      const angle = Math.atan2(temp.dot(right), temp.dot(p.forward));
      const distance = routeDistance(playerPos, next);
      if (distance < 2.2 && next === target && !tracked && (!following || target === following.pos))
        target = following = null;
      const elevation = next.length() - playerPos.length() - 0.83;
      const rise = next === target && distance < 30 && Math.abs(elevation) > 1.6 ? Math.round(elevation) : 0;
      hud.guide(target ? title : "", angle, distance, rise);
    } else hud.guide("", 0, 0);
    hud.frame(
      dt,
      active,
      controls.device,
      m,
      place,
      local,
      label,
      foes.hurt > 0,
      controls.mouse.locked,
      controls.mouse.available,
      legacyPrompt && !!label,
    );
  }
  // @frame-end
  function warmup(on: boolean) {
    charts.warmup(on);
    passage.warmup(on);
    trials.warmup(on);
    camps.warmup(on);
    outdoors.warmup(on);
    breezes.mesh.visible = on;
    districts.warmup(on);
    runs.warmup(on);
    foes.warmup(on);
    blade.warmup(on);
    story.warmup(on);
    crossing.warmup(on);
    core.warmup(on);
    cataclysm.warmup(on);
    weaving.warmup(on);
    jewels.warmup(on);
    locals.warmup(on);
    paths.warmup(on);
    beach.warmup(on);
    city.warmup(on);
    garden.warmup(on);
  }
  if (giving > 0) beside(rifts[order[giving - 1]].pos, 19);
  if (rehearsal > 0) beside(rifts[order[rehearsal - 1]].pos, 19);
  if (below === 5) travel(start, "meadow");
  else if (below > 0) core.rehearse(below);
  else if (below === 0) beside(core.gate, 17);
  return {
    field,
    core,
    cataclysm,
    weaving,
    farewell,
    ride,
    landing(level: number) {
      return field.floor(rocks.floor(p, level));
    },
    obstacles: outdoors.obstacles,
    crossing,
    // Set back on the edge after a fall between the lands.
    caught() {
      travel(crossing.back(temp).clone(), "meadow");
      play("change");
      hud.toast("The light carries you back", "It will not let go of you now.", 3, 3);
    },
    progress,
    settings,
    wheel,
    journal,
    before,
    step,
    frame,
    warmup,
    get quake() {
      return Math.max(story.quake, core.quake);
    },
    get lightBridge() {
      return progress.lifetime >= bridgeValue;
    },
    stats: () => ({
      place,
      local,
      label,
      night,
      hearts: progress.hearts,
      found: progress.lifetime,
      wallet: progress.wallet,
      passes: progress.data.flights.slice(),
      flight: m.onKite ? { biome: ride.key, next: ride.next, distance: ride.metres, length: ride.length } : null,
      completed: progress.data.badges.slice(),
      learned: progress.data.purchases.slice(),
      collected: progress.data.found.slice(),
      gloops: foes.defeated,
      story: story.state,
      core: core.state,
      pearls: progress.pearls,
      rings,
      starsFound,
      seals: progress.seals,
      wingGates: trials.flight.cleared,
      footprint: trials.prints.complete,
      stoneAwake: charts.revealed(),
      coralOpen: passage.gate.open,
      choir: trials.choir.hits,
      choirTime: trials.choir.time,
      guide: tracked?.gem.id ?? "",
      puzzle: following?.id ?? "",
      trail: progress.data.trail,
      companion: progress.data.companion,
      crown: progress.data.crown,
      memories: progress.data.memories,
      keepsakes: progress.data.keepsakes.slice(),
      accessory: m.accessory,
      met: progress.data.met.slice(),
      saved: progress.saved,
      site: m.area === "meadow" ? field.state.site : "",
      marks: { ...progress.data.marks },
      wheel: wheel.active,
      journal: journal.active,
    }),
  };
}

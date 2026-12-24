import * as T from "three";
import {
  gems,
  mentors,
  pickups,
  temple,
  templeSeals,
  villagers,
  schools,
  lessons,
  teachers,
  peoples,
  rumours,
  regions,
  titles,
  clues,
  secrets,
  type Secret,
  beacons,
  islands,
  type Region,
  type Element,
  type Unlock,
} from "./atlas";
import { bridgeValue, sprayShelf, summit } from "./world";
import { backups } from "./backup";
import { memories, type stoneVoices } from "./memories";
import { belongings, shardCount, sites } from "./hollow";
import { after, order } from "./faults";
import type { villageGames } from "./activities";
import { destinations, findStop, landmarkNames, nearestChapter, puzzles, tally, taskNote, type Destination, type Place } from "./itinerary";
import { createGlobe } from "./globe";
import { portrait, portraits, mentorPortrait, welcome } from "./forms";
import { icon, cut } from "./icons";
import { species, wildlife, sightings, roostId } from "./wildlife";
import { titlesByClimate, type Climate } from "./climate";
import { musicVolume, play, playGem } from "./audio";
import { shimmerDelay } from "./chime";
import { silence, voiced } from "./spoken";
import { beaconValue, flightPrice, type Progress } from "./progress";
import type { Form } from "./drip";
import type { Device } from "./controls";

const pages = ["World", "Treasure", "Powers", "Stories", "Controls", "Settings"];
const marks = ["globe", "gem", "star", "scroll", "base", "settings"];
const directions = { water: "Left", rock: "Down", air: "Up", forest: "5", fire: "6", ice: "7", star: "8" };
interface Actions {
  form: (key: Form) => void;
  selected: () => Form;
  device: () => Device;
  waypoint: (dest: T.Vector3 | null, title: string, region?: Region) => void;
  puzzle: (secret: Secret) => void;
  lead: () => void;
  games: ReturnType<typeof villageGames>;
  stones: ReturnType<typeof stoneVoices>;
  hunt: (key: Region | Place) => void;
  landmark: (key: Climate) => void;
  returnTrip: (f: Element) => void;
  sail: (index: number) => void;
  fly: (key: Climate, index: number) => void;
  settings: () => void;
  home: () => void;
  restored: () => void;
  pause: () => void;
  resume: () => void;
}
export function createJournal(progress: Progress, up: T.Vector3, actions: Actions) {
  musicVolume(progress.data.music);
  const el = document.createElement("section");
  el.id = "journal";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "Planet journal");
  el.hidden = true;
  el.innerHTML = `<div class="paper">
    <div class="top-line"><b>${icon("journal")}<span>Planet Journal</span></b>
      <div class="purse">${icon("gem")}<strong></strong></div><button class="exit" aria-label="Close" data-id="close">${icon("close")}</button>
    </div>
    <nav>${pages.map((name, i) => `<button data-id="page-${i}">${icon(marks[i])}<span>${name}</span></button>`).join("")}</nav>
    <div class="reading"></div>
    <div class="feedback" role="status"></div>
  </div>`;
  document.body.append(el);
  const area = el.querySelector<HTMLElement>(".reading")!,
    help = el.querySelector<HTMLElement>(".feedback")!,
    money = el.querySelector("strong")!,
    tabs = el.querySelector("nav")!,
    title = el.querySelector(".top-line span")!;
  const globeCanvas = document.createElement("canvas");
  globeCanvas.setAttribute("aria-label", "Planet globe. Drag to turn or use the location buttons for directions.");
  let globe: ReturnType<typeof createGlobe> | null = null;
  let page = 0,
    active = false,
    selected = 0,
    aloud = false,
    teacher: Element | null = null;
  let picture = -1,
    prize = -1,
    description = "",
    heading = "",
    place: Region = "meadow",
    bonus = "";
  let buttons: HTMLButtonElement[] = [];
  let showingFriends = false;
  let quote: Climate | "" = "";
  const backup = backups(progress, () => open(-3, place), actions.restored);
  function select(n: number, scroll = true) {
    buttons[selected]?.classList.remove("selected");
    if (!buttons.length) return;
    selected = (n + buttons.length) % buttons.length;
    const b = buttons[selected];
    b.classList.add("selected");
    if (scroll) {
      b.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (page === 0) {
        const [type, id] = b.dataset.id!.split("-");
        const entry = findStop(b.dataset.id!);
        if (entry) globe?.focus(entry.pos);
        else if (type === "sail" || type === "ride" || type === "beacon") globe?.focus(beacons[Number(id)]);
      }
    }
  }
  function action(id: string, text: string, cls = "") {
    return `<button class="${cls}" data-id="${id}">${text}</button>`;
  }
  function commerce(f: Element) {
    const person = teachers[f],
      known = progress.learned(f);
    const name = f.charAt(0).toUpperCase() + f.slice(1);
    let message: string = known ? person.hint : person.intro;
    if (known && f === "water") {
      if (progress.found.has("crown"))
        message =
          "When I polish the pearls, I can see you swimming in them now. You’re part of our story, Caelumbra.";
      else if (progress.pearls === 5)
        message = "All five! Bring them to the shell at the Pearl Palace. I will meet you in its reflection.";
      else if (progress.pearls) message = progress.pearls + " of the five pearls are home. " + person.hint;
    }
    if (known && f === "air" && progress.found.has("star"))
      message =
        "You put the stars back. The sailors can find their way home again. Now, have you tried catching a rising wind?";
    if (known && f === "rock" && progress.found.has("bell"))
      message = "I heard that bell from here. See if the southern ledge answers to a Tremor.";
    let s = `<div class="speaker ${f}">${portrait(mentorPortrait[f])}<div><small>${person.title} · ${name}</small><h2>${person.name}</h2>
      <p>${message}</p>${known ? "" : `<p>${person.gift}</p>`}</div></div><div class="lessons">`;
    for (const item of lessons[f]) {
      const got = progress.owned[item.id];
      if (!known && item.price > 0) continue;
      const cost = got ? icon("check") : item.price ? icon("gem") + item.price : "Learn free";
      s += action(
        "buy-" + item.id,
        `<span><b>${item.name}</b><small>${item.text}</small></span><em>${cost}</em>`,
        got ? "owned" : "",
      );
    }
    return s + "</div>";
  }
  function guardians(stories = false) {
    const { stones } = actions;
    if (!stones.available && !progress.data.memories) return "";
    const complete = progress.hasAccessory("band");
    const intro = complete
      ? "The three voices make one chord. Wear the Guardian band from Treasure."
      : progress.owned.sense
        ? "Send a Tremor beside each stone head. Listen to all three for the Guardian band."
        : "Learn Tremor from Mica to hear the Guardians. They leave tracks when nobody is watching.";
    const entries = memories
      .map((m, i) => {
        const heard = stones.heard(i);
        const title = heard ? icon("check") + m.name : icon("marker") + m.name;
        if (stories) return heard ? `<p><b>${m.name}</b> · “${m.line}”</p>` : "";
        return stones.available ? action("stone-" + i, title) : "";
      })
      .join("");
    if (stories && !entries) return "";
    return `<h3>Memories in stone</h3>${stories ? "" : "<p>" + intro + "</p>"}
      <div class="${stories ? "" : "stone-guides"}">${entries}</div>
      ${complete && stories ? action("chord", icon("band") + "Hear all three voices", "hunt") : ""}`;
  }
  function seals() {
    const lit = progress.seals;
    const done = lit === 7;
    const rows = templeSeals
      .map((v, i) => {
        const won = !!(lit & (1 << i));
        const title = welcome[v.form] + " · " + v.name;
        if (won)
          return `<div class="seal-row lit">${icon(v.form)}<div><b>${title}</b><small>Seal lit</small></div>${icon("check")}</div>`;
        return action(
          "seal-" + i,
          icon(v.form) + `<div><b>${title}</b><small>${v.clue}</small></div>` + icon("marker"),
          "seal-row",
        );
      })
      .join("");
    return `<div class="shrine"><h2>${done ? "The temple is open" : "Three voices, one door"}</h2>
      <p>${done ? "A chord rings out from the ruins, east of the sleeping giant." : "The door listens to the tide, the wind and the stone. Choose any unlit seal for directions."}</p>
      ${rows}
      ${action("seal-temple", icon("marker") + "Guide me to the temple", done ? "primary" : "hunt")}
    </div>`;
  }
  // The long story: rifts still open, shards won and things to take home.
  function heartOfThePlanet() {
    if (!progress.data.chapter) return "";
    const whole = progress.shards === shardCount;
    // In the order of the one road round the planet.
    const rows = order
      .map((i) =>
        progress.data.rifts & (1 << i)
          ? `<div class="mended">${icon("check")}${sites[i].title}</div>`
          : progress.open(i)
            ? action("rift-" + i, icon("marker") + sites[i].title)
            : `<div class="adrift">${sites[i].title}<small>Adrift</small></div>`,
      )
      .join("");
    const land = progress.frontier,
      lit = land < 0 ? 0 : progress.spans(land),
      total = land < 0 ? 0 : progress.spansOf(land),
      next = land < 0 ? -1 : after(land),
      goal = next < 0 ? "the core" : next === 4 ? "Three Bells" : titles[sites[next].region];
    const bridge =
      land < 0
        ? ""
        : `<p><b>The bridge of light · ${lit} / ${total}</b><br>${lit < total ? `Every task you finish here gives Queen Nymara another thread of light. When she has them all she will raise the way to ${goal}.` : `The way to ${goal} is open.`}</p>${action("lead-0", icon("marker") + (lit < total ? "Guide me to the next task" : "Guide me to the bridge"), "primary")}`;
    const carried = belongings
      .map((b, i) =>
        b && progress.carrying(i)
          ? action("gift-" + i, icon("marker") + `<span><b>${b.name}</b><small>For ${teachers[b.owner].name}, ${titles[teachers[b.owner].region]}</small></span>`)
          : b && progress.lost(i)
            ? `<p><b>${sites[i].title}</b> · Something was left behind when the ground closed.</p>`
            : "",
      )
      .join("");
    return `<h3>The planet’s heart · ${progress.shards} / ${shardCount}</h3>
      <div class="shards" role="img" aria-label="${progress.shards} of ${shardCount} heart shards">${sites
        .map((_, i) => `<i class="${progress.data.rifts & (1 << i) ? "won" : ""}"></i>`)
        .join("")}</div>
      <p>${whole ? progress.data.chapter > 2
            ? "The planet is in flower, and nobody below it is alone. The way down is still open."
            : progress.data.chapter > 1
              ? "The heart is whole and beating. Far below, something is listening. The way down is open, in the ring of stones on the hill above the bay."
              : "Every land is home. One last kindness, and the way down will open." : "The Hollow has pulled the planet apart. Close a rift to win back a shard of its heart, and that land sinks home with its colour and its people. Then light a bridge to the next. The Hollow fears one form in every land, and that form strikes twice as hard."}</p>
      ${bridge}
      <div class="rifts">${rows}</div>
      ${progress.data.chapter > 1 ? action("rift-0", icon("marker") + "Guide me to the way down", "primary") : ""}
      ${carried ? `<h3>Lost and found · ${progress.returned} / ${belongings.length - 1}</h3><p>Every second belonging you return earns another heart.</p><div class="rifts">${carried}</div>` : ""}`;
  }
  let chapter: Destination;
  function chapterTitle() {
    const score = tally(progress, chapter);
    return `<div><h2>${chapter.name}</h2>
        <small>${score.loose} / ${chapter.stones.length} gems · ${score.secrets} / ${chapter.notes.length} secrets</small></div>
        <p>${chapter.clue}</p>`;
  }
  function animalTile(key: Climate) {
    const i = species.indexOf(key);
    return `<span class="animal" aria-hidden="true" style="background-position:${((i % 4) * 100) / 3}% ${Math.floor(i / 4) * 50}%"></span>`;
  }
  function flights(key: Climate) {
    const family = wildlife[key],
      paid = progress.data.flights.includes(key);
    const count = sightings(progress.found, key);
    let text, buttons;
    if (!count) {
      text = "Meet a friend at a giant flower for a chance to fly together.";
      buttons = action("flower-" + key, icon("marker") + "Find a flower", "hunt");
    } else if (paid) {
      text = "Start at any flower you’ve found. Lean to steer, brake to look around or leap off anywhere.";
      buttons = family.sites
        .map((_, i) =>
          progress.found.has(roostId(key, i))
            ? action("fly-" + key + "-" + i, icon("wings") + "Fly from flower " + (i + 1), "hunt")
            : "",
        )
        .join("");
    } else if (quote === key) {
      text = `A permanent pass for ${titlesByClimate[key]}. You’ll have ${progress.wallet - flightPrice} gems left.`;
      buttons =
        action("purchase-" + key, "Buy pass · " + icon("gem") + flightPrice, "primary") +
        action("decline-" + key, "Go back");
    } else {
      text = "Fly over the three flowers and a hidden landmark. Leap off anywhere. One price for unlimited rides.";
      buttons = action("pass-" + key, icon("wings") + "Sky pass · " + icon("gem") + flightPrice, "hunt");
    }
    return `<div class="flight-card${count ? "" : " asleep"}">
       ${animalTile(key)}<div><b>${count ? family.name + " · " : ""}Sky ride</b><small>${text}</small></div>
       <div class="flights">${buttons}</div></div>`;
  }
  function notebook() {
    const list = puzzles(chapter)
      .map((s) => {
        const collected = progress.found.has(s.id);
        const text = `<span><b>${s.title}</b>
        ${collected ? "" : "<small>" + s.hint + "</small>"}</span>
        <em>${taskNote(progress, s)}${icon(collected ? "check" : "marker")}</em>`;
        return collected ? `<div class="solved">${text}</div>` : action("puzzle-" + s.id, text);
      })
      .join("");
    const i = chapter.island;
    const score = tally(progress, chapter);
    const compass = score.complete
      ? `<span class="collected">${icon("star")}All gems and secrets found</span>`
      : score.compass && score.left
        ? action("hunt-" + chapter.key, icon("marker") + "Track next gem · " + score.left + " left", "hunt")
        : "";
    const key = chapter.key;
    const find = key === "sky" || key === "cave"
      ? ""
      : action("spot-" + key, icon("marker") + "Nearest " + landmarkNames[key].toLowerCase(), "hunt");
    const boat =
      i < 0
        ? ""
        : progress.beaconOpen(i)
          ? action("ride-" + i, icon("star") + "Ride to the beacon", "hunt")
          : `<small>${progress.found.has("beacon" + i) ? "Beacon lit" : "Light the golden beacon"} · Return trips open at ${beaconValue} gem value.</small>`;
    return `<h3>${chapter.name} · Field notes</h3>
      <div class="field-tip">${icon(chapter.stamp)}<span>${chapter.trick}</span>
        ${find || compass ? `<div class="tip-actions">${find}${compass}</div>` : ""}
      </div>
      ${chapter.key === "sky" || chapter.key === "cave" ? "" : flights(chapter.key)}
      <div class="puzzle-list">${list}</div>${boat}`;
  }
  function focusChapter(next: Destination) {
    quote = "";
    chapter = next;
    globe?.focus(chapter.pos);
    const intro = area.querySelector(".chapter");
    if (!intro) return;
    intro.innerHTML = chapterTitle();
    area.querySelector(".notebook")!.innerHTML = notebook();
    buttons = Array.from(area.querySelectorAll("button"));
    for (const b of buttons) {
      if (b.dataset.id === next.id) b.classList.add("near");
      else b.classList.remove("near");
    }
  }
  function atlas() {
    return `<div class="map-layout"><div class="sphere"><div class="chart"></div>
      <small>Drag to turn · Red marks Caelumbra<br>Dotted lines follow gem trails</small>
      </div>
      <div class="regions"><div class="chapter" aria-live="polite">${chapterTitle()}</div>
        <div class="destinations">${destinations
          .map((p) => {
            const ready = tally(progress, p).complete;
            const badge = ready ? '<span class="stamp" aria-label="Complete">✓</span>' : "";
            return action(p.id, icon(p.stamp) + p.name + badge, chapter === p ? "near" : "");
          })
          .join("")}</div>
        </div></div>
        ${heartOfThePlanet()}
        <div class="notes-head">${action("clear", "Clear guide", "subtle")}</div>
        <div class="notebook">${notebook()}</div>
        <div class="shrine-entry">${action(
          "shrine",
          templeSeals
            .map((v, i) => `<span class="${progress.seals & (1 << i) ? "lit" : ""}">${icon(v.form)}</span>`)
            .join("") + `<b>${progress.seals === 7 ? "Temple open" : "The three seals"}</b>${icon("marker")}`,
        )}</div>
        ${
          progress.lifetime >= beaconValue && schools.some((f) => progress.learned(f))
            ? `<h3>Mentor routes</h3><p>Return to a teacher you’ve met. For the villages, land beside the lift or the blue circle.</p><div class="ferries">${schools
                .filter((f) => progress.learned(f))
                .map((f) => action("return-" + f, portrait(mentorPortrait[f]) + teachers[f].name, "hunt"))
                .join("")}</div>`
            : ""
        }
        ${actions.games.board()}
        ${guardians()}
        <h3>Golden beacons</h3>
        <p>Light a beacon on each far shore. At ${beaconValue} gem value, you can ride back to the ones you’ve lit. Gems spent on lessons count.</p>
        <div class="beacons">
        ${islands
          .map((v, i) => {
            const lit = progress.found.has("beacon" + i);
            return `<div>${action("beacon-" + i, icon(lit ? "star" : "marker") + v.name)}${progress.beaconOpen(i) ? action("sail-" + i, "Ride", "hunt") : ""}</div>`;
          })
          .join("")}</div>`;
  }
  function friends() {
    const met = species.filter((k) => sightings(progress.found, k)).length;
    const current = progress.data.companion;
    const summary = current
      ? wildlife[current].name + " is travelling with you"
      : met
        ? "Choose a friend to travel with you"
        : "Find gems in big flowers to meet a friend";
    const small = showingFriends ? "Hide" : current ? "Change" : "View";
    const button = action(
      "friends",
      icon("heart") +
        `<span><b>Wild friends · ${met} / ${species.length}</b>
      <small>${summary}</small></span><strong>${small}</strong>`,
      "friend-book",
    );
    if (!showingFriends) return button;
    return (
      button +
      `<p>Look for three flowers in each biome. Meet one friend to open a sky ride on the World page. Find all three to give your friend a gold star.</p>
      <div class="friends">${species
        .map((key) => {
          const data = wildlife[key];
          const found = sightings(progress.found, key);
          const full = found === data.sites.length;
          const selected = key === current;
          const title = titlesByClimate[key];
          const portrait = animalTile(key);
          const count = `<strong>${full ? icon("star") : ""}${found} / ${data.sites.length}</strong>`;
          if (!found)
            return `<div class="friend asleep">${portrait}<span>${title}<small>Still hiding</small></span>${count}</div>`;
          return action(
            "friend-" + key,
            portrait +
              `<span><b>${data.name}</b><small>${title}</small><i>${selected ? "Send home" : "Invite"}</i></span>` +
              count,
            "friend" + (selected ? " invited" : ""),
          );
        })
        .join(
          "",
        )}</div>${current ? `<p class="animal-note"><b>${wildlife[current].name}</b> · ${wildlife[current].note}</p>${flights(current)}` : ""}`
    );
  }
  function collection() {
    const total = regions.reduce((n, r) => n + progress.counts[r].maxGems, 0);
    const relics = secrets.filter((s) => s.reward === "relic").length;
    return `<div class="tally"><div>${icon("gem")}<b>${progress.lifetime} / ${total}</b>Gem value</div>
      <div>${icon("pearl")}<b>${progress.pearls} / 5</b>Royal pearls</div>
      <div>${icon("scroll")}<b>${progress.relics} / ${relics}</b>Relics</div></div>
      <p>${progress.spent} spent · ${progress.wallet} available. Spending gems keeps your collection intact.</p>
      <div class="jewel-case">
        ${gems
          .map((g, i) => {
            const { found, total } = progress.cuts[i];
            const full = progress.finishedCut(i),
              chosen = progress.data.trail === i;
            const tile = `${cut(i)}<b>${g.name}</b><small>Worth ${g.value}</small>
            <strong class="${full ? "full" : ""}">${found} / ${total}</strong>`;
            const listen = action("listen-" + i, tile + "<small>Hear chime</small>", "ribbon");
            const wear = full
              ? action("trail-" + i, chosen ? "Take off" : "Wear trail", chosen ? "trail wearing" : "trail")
              : "";
            return `<div>${listen}${wear}</div>`;
          })
          .join("")}
      </div><p class="case-tip">Complete a set to wear its sparkle trail.${progress.data.trail >= 0 ? " Wearing the " + gems[progress.data.trail].name + " trail." : ""}</p>
      <div class="milestone">
        ${
          progress.found.has("crest")
            ? action(
                "crown",
                icon("star") + (progress.data.crown ? "Take off sun crown" : "Wear sun crown"),
                "hunt",
              )
            : progress.lifetime >= bridgeValue
              ? action("bridge", icon("marker") + "Guide to the Light Bridge", "hunt")
              : `<b>Light Bridge · ${progress.lifetime} / ${bridgeValue}</b>
             <small>Collect gem value to open a path above the bay. The total includes spent gems.</small>`
        }
      </div>
      ${friends()}
      ${actions.games.wardrobe(actions.stones.available || progress.hasAccessory("band"))}
      <h3>Regional progress</h3>
      <p>Find three quarters of a region’s loose gems to unlock its compass. World also tracks each island separately. Secret rewards stay hidden.</p>
      ${regions
        .map((r) => {
          const c = progress.counts[r],
            cleared = progress.data.badges.includes(r);
          const remaining = progress.loose(r),
            canGuide = remaining > 0 && progress.compass(r);
          const left =
            remaining === 0
              ? "All loose gems found"
              : remaining + " loose gem" + (remaining === 1 ? "" : "s") + " left";
          return `<div class="total">
          <b>${cleared ? icon("star") : ""}${titles[r]}</b>
          <span>${c.gems} / ${c.maxGems} value · ${c.secrets} / ${c.maxSecrets} secrets</span>
          <progress value="${c.found}" max="${c.total}"></progress>
          <small>${left}</small>
          ${canGuide ? action("hunt-" + r, icon("marker") + "Track next gem", "hunt") : ""}</div>`;
        })
        .join("")}
      <h3>Unsolved clues · ${nearestChapter(place, up).name}</h3>
      ${
        nearestChapter(place, up)
          .notes.filter((s) => !progress.found.has(s.id))
          .map((s) => `<p>${s.hint}</p>`)
          .join("") || "<p>You found them all here.</p>"
      }`;
  }
  function powers() {
    const cell = (f: Form) => {
      const learned = f === "base" || progress.learned(f);
      const name = f === "base" ? "Base" : welcome[f];
      const tip = f === "base" ? "Right" : directions[f];
      const selected = actions.selected() === f;
      const id = f === "base" || learned ? "equip-" + f : "loc-" + teachers[f].region;
      const info = selected
        ? "Equipped"
        : !learned
          ? "Find mentor"
          : actions.device() === "touch"
            ? "Equip"
            : "Equip · " + tip;
      return action(
        id,
        portrait(portraits[f]) + `<b>${name}</b><small>${info}</small>`,
        "equip " + f + (selected ? " worn" : "") + (learned ? "" : " seeking"),
      );
    };
    return `<div class="forms">${cell("base")}${schools.map((f) => cell(f)).join("")}</div>
      <p>Hold Tab or LT to choose from eight forms. Tap the form badge on touch. Base adapts to your moves.</p>
      ${schools
        .map((f) => {
          const t = teachers[f];
          const list = progress.learned(f)
            ? lessons[f]
                .map(
                  (l) =>
                    `<p><b>${l.name}</b> · ${progress.owned[l.id] ? l.control : icon("gem") + l.price}<br>${l.text}</p>`,
                )
                .join("")
            : `<p>Visit ${t.name} in ${titles[t.region]} to learn ${lessons[f][0].name} for free.</p>`;
          return `<div class="power-list"><h3>${icon(f)} ${welcome[f]}</h3>${list}</div>`;
        })
        .join("")}`;
  }
  // The peoples Caelumbra has met, and what is said of the last three.
  function twelve() {
    const met = peoples.filter((p) => !p.tutor || progress.learned(p.tutor)),
      left = peoples.length - met.length;
    return `<h3>The twelve peoples · ${met.length} / ${peoples.length + rumours.length}</h3>
      ${met.map((p) => `<p><b>${p.name}</b> · ${p.line}</p>`).join("")}
      ${left ? `<p>${left === 1 ? "One more has" : left + " more have"} somebody waiting to teach you.</p>` : ""}
      <p>Of the last three there are only rumours.</p>
      ${rumours.map((r) => `<p><b>${r[0]}</b> · ${r[1]}</p>`).join("")}`;
  }
  function stories() {
    const entry = (tile: number, name: string, line: string) => `<div class="field-note">${portrait(tile)}
      <p><b>${name}</b><br>${line}</p></div>`;
    const residents = villagers
      .map((v, i) => (progress.data.met.includes(v.id) ? entry(8 + i, v.name, "“" + v.line + "”") : ""))
      .join("");
    return `<div class="speaker">${portrait(progress.data.crown ? 11 : 0)}<div><small>Jamference</small><h2>The wanderer left behind</h2>
      <p>Light and Darkness met. The planet took shape and twelve peoples woke. One spark of that first meeting slipped free. That was you.</p></div></div>
      <h3>People and places</h3>${progress.data.visits.map((r) => `<p><b>${titles[r]}</b> · ${clues[r]}</p>`).join("")}
      ${schools.map((f) => (progress.learned(f) ? entry(mentorPortrait[f], teachers[f].name, "“" + teachers[f].intro + "”") : "")).join("")}
      ${
        progress.learned("water")
          ? `<h3>Voices of Aletia · ${progress.data.met.length} / ${villagers.length}</h3>
        ${residents || "<p>Talk to the people of the Sunken Kingdom to record their stories here.</p>"}`
          : ""
      }
      ${guardians(true)}
      ${twelve()}
      <h3>Field notes</h3>${entry(7, "Black gloops", "They climb out of the rifts and go no further. They crouch just before they leap. Swing your blade, stomp or roll through them. Floating hearts heal you.")}
      ${
        secrets
          .filter((s) => progress.found.has(s.id))
          .map((s) => `<p><b>${s.title}</b> · ${s.text}</p>`)
          .join("") || "<p>Open treasure and discover relics to tell the rest of the story.</p>"
      }`;
  }
  function controls() {
    const rows = [
      ["Move · look", "WASD · mouse", "Left · right stick"],
      ["Run", "Shift", "RT"],
      ["Jump · rise", "Space", "A"],
      ["Roll · dive · dash", "X", "X"],
      ["Blade · press again to combo", "F · left click", "RB"],
      ["Crouch · slam · sink", "C", "B"],
      ["Talk · use", "E", "Y"],
      ["Echo · Tremor", "Q", "LB"],
      ["Form wheel", "Hold Tab", "Hold LT"],
      ["Air · Rock", "↑ · ↓", "D-pad ↑ · ↓"],
      ["Water · Base", "← · →", "D-pad ← · →"],
      ["Journal", "M · Esc to close", "Start · B back"],
      ["Turn pages", "[ and ]", "LB / RB"],
      ["Sky Race", "WASD · Space", "Left stick · A"],
      ["Wren’s colours", "1 / 2 / 3 / 4", "↑ / ↓ / ← / →"],
      ["Dig · Drink · Brew", "F · J · Space", "X · Y · A"],
      ["Level · practice · bet", "↑ ↓ · P · B", "↑ ↓ · X · LB"],
    ];
    return `<h2>Play as Caelumbra</h2><p>Tap Jump for a hop or hold for height. Jump just as you land to spring back up. Roll then jump for distance. Hold Drop and jump from rest for a backflip.</p>
    <p>Click the landscape to hide and lock the mouse. Move to look around. Press Esc to release the pointer. You can still drag if your browser blocks mouse capture.</p>
    <p>On touch, use the stick at left and drag the world to look around. Push fully to run. Tap a form at the top left to keep it active.</p>
    <table><thead><tr><th>Action</th><th>Keyboard</th><th>Gamepad</th></tr></thead><tbody>
    ${rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("")}</tbody></table>
    <p>For gamepads, press a button to connect. If your browser needs it, tap the game once for sound. Use the D-pad or left stick in menus, the right stick to scroll and A to choose.</p>`;
  }
  function settings() {
    const d = progress.data;
    return `<h2>Make it yours</h2><div class="lessons">
      ${action("volume", `<b>Sound</b><em>${Math.round(100 * d.volume)}%</em>`)}
      ${action("music", `<b>Music</b><em>${Math.round(100 * d.music)}%</em>`)}
      ${action("motion", `<b>Reduce motion</b><em>${d.reduced ? "On" : "Off"}</em>`)}
      ${action("detail", `<b>Graphics</b><em>${d.detail ? "Full" : "Light"}</em>`)}
      ${action("speed", `<b>Mouse sensitivity</b><em>${Math.round(100 * d.sensitivity)}%</em>`)}
      ${action("invert", `<b>Invert mouse Y</b><em>${d.invert ? "On" : "Off"}</em>`)}
      ${action("guide", `<b>Control hints</b><em>${d.guide ? "On" : "Off"}</em>`)}
      ${action("home", `<span><b>Return to the headland</b><small>Keep everything you have collected.</small></span>`)}
      </div><p>${progress.saved ? "Progress saves on this device." : "Storage is unavailable. Progress lasts for this session."}</p>
      <h3>Adventure backup</h3><p>Carry Caelumbra’s finds, powers and puzzle progress to another browser. Settings, race and digging records stay here.</p>
      <div class="lessons">${action("export", "Download backup")}${action("import", "Choose a backup to combine")}</div>`;
  }
  const readers = [atlas, collection, powers, stories, controls, settings];
  function render(keep = false) {
    const y = keep ? area.scrollTop : 0;
    const index = keep ? selected : 0;
    tabs.hidden = page < 0;
    el.classList.toggle("conversation", page < 0);
    el.classList.toggle("still", progress.data.reduced);
    title.textContent =
      page === -4
        ? "The three seals"
        : page === -3
          ? "Backup"
          : page === -1
            ? "Mentor"
            : page === -2
              ? picture >= 8 && picture <= 10
                ? "Voices of Aletia"
                : "Discovery"
              : "Planet Journal";
    for (let i = 0; i < pages.length; i++) tabs.children[i].classList.toggle("current", page === i);
    money.textContent = String(progress.wallet);
    area.innerHTML =
      page === -4
        ? seals()
        : page === -3
          ? backup.panel()
          : page === -1 && teacher
            ? commerce(teacher)
            : page === -2
              ? `<div class="discovery">${picture >= 0 ? portrait(picture) : bonus === "gem" && prize >= 0 ? cut(prize) : icon(bonus)}<h2>${heading}</h2><p>${description}</p>
      ${prize >= 0 ? `<div class="award">${cut(prize)}${gems[prize].name} · +${gems[prize].value} gems</div>` : ""}
      ${action("close", "Keep exploring", "primary")}</div>`
              : readers[page]();
    if (page === 0) {
      area.querySelector(".chart")!.append(globeCanvas);
      if (!globe) globe = createGlobe(globeCanvas, progress, choose);
      globe.show(up);
    }
    const input = actions.device();
    help.textContent =
      input === "touch"
        ? page < 0
          ? "Tap a choice or close to return"
          : "Tap a tab to turn the page · Swipe up to read more"
        : input === "pad"
          ? page < 0
            ? "D-pad to choose · A to confirm · B to return"
            : "LB / RB to turn pages · Right stick to scroll · B to return"
          : page < 0
            ? "Arrows to choose · Enter to confirm · Esc to return"
            : "[ ] to turn pages · PgUp / PgDn to scroll · Esc to return";
    buttons = Array.from(area.querySelectorAll("button"));
    area.scrollTop = y;
    select(index, false);
  }
  function open(which: number, r: Region) {
    quote = "";
    page = which;
    place = r;
    if (page === 0) chapter = nearestChapter(place, up);
    if (!active) {
      actions.pause();
      active = true;
      el.hidden = false;
      document.body.classList.add("reading-book");
      el.tabIndex = -1;
      el.focus();
    }
    render();
  }
  function close() {
    backup.clear();
    active = false;
    el.hidden = true;
    if (teacher || aloud) silence();
    aloud = false;
    teacher = null;
    document.body.classList.remove("reading-book");
    actions.resume();
  }
  function choose(id: string) {
    if (id === "close") {
      close();
      return;
    }
    const [what, k] = id.split("-");
    if (what === "page") {
      open(Number(k), place);
      return;
    }
    if (what === "equip") {
      actions.form(k as Form);
      close();
      return;
    }
    if (what === "loc" || what === "isle" || what === "beacon") {
      const entry = findStop(what === "beacon" ? "isle-" + k : id);
      if (!entry) return;
      actions.waypoint(entry.pos, entry.name, entry.region);
      if (page === 0) {
        focusChapter(entry);
        select(
          buttons.findIndex((b) => b.dataset.id === entry.id),
          false,
        );
      }
      help.textContent = "Guiding to " + entry.name + " · Close to follow the arrow";
      return;
    }
    if (what === "spot" && k === chapter.key && k !== "sky" && k !== "cave") {
      close();
      actions.landmark(k as Climate);
      return;
    }
    if (what === "flower") {
      const flower = pickups.find((g) => g.id === roostId(k as Climate, 0));
      if (flower) {
        actions.waypoint(flower.pos, "Wildflower", flower.region);
        close();
      }
      return;
    }
    if (what === "fly") {
      actions.fly(k as Climate, Number(id.split("-")[2]));
      close();
      return;
    }
    if (what === "pass" || what === "purchase" || what === "decline") {
      const key = k as Climate;
      const buy = what === "purchase" && quote === key;
      if (what === "pass" && progress.wallet < flightPrice) {
        help.textContent = "Collect " + (flightPrice - progress.wallet) + " more gems for this pass.";
        play("warn");
        return;
      }
      quote = what === "pass" ? key : "";
      if (buy && progress.pass(key)) {
        play("treasure");
        play("ring");
      }
      render(true);
      const target = buy ? "fly-" : quote ? "purchase-" : "pass-";
      const n = buttons.findIndex((b) => b.dataset.id?.startsWith(target + key));
      if (n >= 0) select(n);
      if (buy) help.textContent = "Pass ready · Choose a flower to take off";
      return;
    }
    if (what === "puzzle") {
      const secret = chapter.notes.find((s) => s.id === k);
      if (secret && !progress.found.has(k)) {
        close();
        actions.puzzle(secret);
      }
      return;
    }
    if (what === "return") {
      actions.returnTrip(k as Element);
      close();
      return;
    }
    if (what === "sail" || what === "ride") {
      actions.sail(Number(k));
      close();
      return;
    }
    if (what === "bridge") {
      actions.waypoint(sprayShelf, "Light Bridge");
      close();
      return;
    }
    if (what === "lead") {
      actions.lead();
      close();
      return;
    }
    if (what === "rift") {
      const i = Number(k);
      if (progress.data.rifts & (1 << i)) actions.waypoint(summit.anchor, "The way to the core");
      else actions.waypoint(sites[i].pos, sites[i].title);
      close();
      return;
    }
    if (what === "gift") {
      const owner = belongings[Number(k)]!.owner;
      actions.waypoint(mentors[owner], teachers[owner].name, teachers[owner].region);
      close();
      return;
    }
    if (what === "shrine") {
      open(-4, place);
      return;
    }
    if (what === "seal") {
      const trial = templeSeals[Number(k)];
      if (k === "temple") actions.waypoint(temple.pos, "Forgotten Temple", "sea");
      else if (trial) actions.waypoint(trial.pos, trial.name, trial.region);
      close();
      return;
    }
    if (what === "chord" && progress.hasAccessory("band")) {
      actions.stones.chord();
      return;
    }
    if (what === "stone") {
      const pos = actions.stones.route(Number(k));
      if (pos) {
        actions.waypoint(pos, memories[Number(k)].name);
        close();
      }
      return;
    }
    if (what === "outing") {
      const route = actions.games.route(Number(k));
      if (route) {
        actions.waypoint(route.pos, route.name, route.region);
        close();
      }
      return;
    }
    if (what === "crown" || (what === "wear" && (k === "wings" || k === "lamp" || k === "band"))) {
      const which = k === "wings" || k === "lamp" || k === "band" ? k : "crown";
      if (!progress.dress(which)) return;
      actions.settings();
      render(true);
      play("treasure");
      return;
    }
    if (what === "listen") {
      const i = Number(k);
      playGem(i);
      const gem = area.querySelector<HTMLElement>('[data-id="' + id + '"] .cut');
      if (!progress.data.reduced && gem?.animate) {
        for (const a of gem.getAnimations()) a.cancel();
        gem.animate(
          [
            { scale: "1", rotate: "0deg" },
            {
              scale: "1.18",
              rotate: "-9deg",
              filter: "brightness(1.6) drop-shadow(0 0 7px #fff7d1)",
              offset: 0.19,
            },
            { scale: "1", rotate: "0deg" },
          ],
          { duration: 360, delay: shimmerDelay[i] * 1000, easing: "ease-out" },
        );
      }
      return;
    }
    if (what === "friends") {
      quote = "";
      showingFriends = !showingFriends;
      render(true);
      if (showingFriends) buttons[selected]?.scrollIntoView({ block: "start" });
      play("tick");
      return;
    }
    if (what === "friend") {
      quote = "";
      const key = k as Climate;
      if (progress.invite(key)) {
        render(true);
        play("ring");
        help.textContent = progress.data.companion ? wildlife[key].note : wildlife[key].name + " flies home.";
      }
      return;
    }
    if (what === "trail") {
      progress.wear(Number(k));
      actions.settings();
      render(true);
      playGem(Number(k));
      help.textContent =
        progress.data.trail < 0
          ? "Trail removed."
          : gems[progress.data.trail].name + " trail on. Move to see it sparkle.";
      return;
    }
    if (what === "hunt") {
      actions.hunt(k as Region | Place);
      close();
      return;
    }
    if (what === "clear") {
      actions.waypoint(null, "");
      close();
      return;
    }
    if (what === "buy" && teacher) {
      if (progress.owned[k as Unlock]) {
        help.textContent = "Already learned.";
        return;
      }
      const item = lessons[teacher].find((l) => l.id === k)!;
      if (!progress.purchase(item.id)) {
        help.textContent = "Find " + (item.price - progress.wallet) + " more gems for " + item.name + ".";
        play("warn");
        return;
      }
      if (item.price === 0) actions.form(teacher);
      play("ring");
      play("treasure");
      render(true);
      help.textContent = item.name + " unlocked · " + item.control;
      return;
    }
    if (what === "export") {
      backup.download();
      return;
    }
    if (what === "import") {
      backup.choose();
      return;
    }
    if (what === "confirm") {
      backup.confirm();
      return;
    }
    if (what === "cancel") {
      backup.clear();
      open(5, place);
      return;
    }
    if (what === "home") {
      actions.home();
      close();
      return;
    }
    const d = progress.data;
    if (what === "motion") d.reduced = !d.reduced;
    else if (what === "detail") d.detail = !d.detail;
    else if (what === "speed") d.sensitivity = d.sensitivity >= 2 ? 0.5 : d.sensitivity + 0.25;
    else if (what === "invert") d.invert = !d.invert;
    else if (what === "guide") d.guide = !d.guide;
    else if (what === "volume") d.volume = d.volume >= 0.99 ? 0 : Math.min(1, (Math.round(4 * d.volume) + 1) / 4);
    else if (what === "music") musicVolume((d.music = d.music >= 0.99 ? 0 : (Math.round(5 * d.music) + 1) / 5));
    progress.save();
    actions.settings();
    render(true);
    play("tick");
  }
  function command(code: string) {
    if (!active) return;
    if (code === "Escape" && page === -3) {
      choose("cancel");
      return;
    }
    if (code === "Escape" || code === "KeyM") {
      close();
      return;
    }
    if (code === "PageDown" || code === "PageUp") {
      area.scrollBy(0, area.clientHeight * 0.8 * (code === "PageDown" ? 1 : -1));
      return;
    }
    if (page >= 0 && (code === "BracketRight" || code === "BracketLeft")) {
      open((page + (code === "BracketRight" ? 1 : -1) + pages.length) % pages.length, place);
    } else if (code === "ArrowUp" || code === "ArrowDown") {
      const n = code === "ArrowUp" ? -1 : 1;
      if (buttons.length) select(selected + n);
      else area.scrollBy(0, n * 100);
    } else if (code === "ArrowLeft" || code === "ArrowRight") {
      const n = code === "ArrowLeft" ? -1 : 1;
      if (page === 0 && globe) globe.rotate(n * 36, 0);
      else if (page === 2) select(selected + n);
      else if (page >= 0) open((page + n + pages.length) % pages.length, place);
    } else if (code === "Enter" || code === "Space" || code === "KeyE") {
      if (buttons[selected]) choose(buttons[selected].dataset.id!);
    }
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopImmediatePropagation();
      if (e.code === "Tab") {
        e.preventDefault();
        select(selected + (e.shiftKey ? -1 : 1));
        return;
      }
      e.preventDefault();
      if (!e.repeat || e.code.startsWith("Arrow")) command(e.code);
    },
    true,
  );
  el.onclick = (e) => {
    if (e.target === el) {
      close();
      return;
    }
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (btn?.dataset.id) {
      const index = buttons.indexOf(btn);
      if (index >= 0 && (btn.dataset.id === "friends" || btn.dataset.id.startsWith("friend-")))
        select(index, false);
      choose(btn.dataset.id);
    }
  };
  return {
    get active() {
      return active;
    },
    open,
    close,
    command,
    scroll(dy: number) {
      if (active) area.scrollBy(0, dy);
    },
    seals(r: Region) {
      open(-4, r);
    },
    visit(f: Element, r: Region) {
      teacher = f;
      progress.hearts = progress.maxHearts;
      open(-1, r);
      voiced(...Array.from(area.querySelectorAll(".speaker p"), (p) => p.textContent!));
    },
    discover(name: string, text: string, reward: string, r: Region, tier = -1, tile = -1) {
      picture = tile;
      prize = tier;
      heading = name;
      description = text;
      bonus = reward === "pearl" ? "pearl" : reward === "relic" ? "scroll" : "gem";
      open(-2, r);
      aloud = voiced(text) > 0;
    },
  };
}

// Link the two village games to the atlas. Their track unlocks, practice
// flags, scoreboards and shops each keep their original storage and rules.
import type { createSky } from "./sky";
import type { createMole } from "./mole";
import { CONFIG } from "./config";
import { MOLE } from "./moleconfig";
import { point } from "./atlas";
import { icon } from "./icons";
import type { Progress, Accessory } from "./progress";

const tracks = CONFIG.TEXT.trackNames;
const wren = CONFIG.villagers.list.find((v) => v.id === "shop")!;
const destinations = [
  ...CONFIG.city.gates.map(([x, z], i) => ({
    name: tracks[i] + " gate",
    region: "sky" as const,
    pos: point("sky", x, z),
  })),
  { name: "Wren’s stall", region: "sky" as const, pos: point("sky", wren.at[0], wren.at[1]) },
  { name: "Rhythm dig", region: "cave" as const, pos: point("cave", ...MOLE.cavern.digSpot) },
  { name: "Mother Ore", region: "cave" as const, pos: point("cave", ...MOLE.village.shop.customer) },
];
const store = CONFIG.city.gates.length;
export const digSite = destinations[store + 1].pos;
export const keepsakeNames = { wings: "Wing pins", lamp: "Glow lantern", band: "Guardian band" };

function guide(index: number, label: string) {
  return `<button data-id="outing-${index}" class="hunt">${icon("marker")}${label}</button>`;
}
function keepsake(k: Accessory, progress: Progress, label: string) {
  const earned = progress.hasAccessory(k);
  const wearing = progress.data.accessory === k;
  const action = wearing ? "Take off" : "Wear";
  return `<div class="souvenir">${icon(k)}
    <div><b>${keepsakeNames[k]}</b><small>${earned ? "Yours to wear" : label}</small></div>
    ${earned ? `<button data-id="wear-${k}" class="hunt">${action}</button>` : ""}</div>`;
}

export function villageGames(
  sky: ReturnType<typeof createSky> | null,
  mole: ReturnType<typeof createMole> | null,
  progress: Progress,
) {
  function route(index: number) {
    if (index < store && (!sky || index >= sky.records().open)) return;
    return destinations[index];
  }
  function wardrobe(guardians: boolean) {
    if (!sky && !mole && !guardians) return "";
    return `<h3>Keepsakes</h3><div class="outing-grid">
      ${sky ? keepsake("wings", progress, "Finish any sky race") : ""}
      ${mole ? keepsake("lamp", progress, "Finish a full rhythm dig") : ""}
      ${guardians ? keepsake("band", progress, "Listen to all three Guardians") : ""}</div>`;
  }
  function board() {
    const race = sky?.records(),
      dig = mole?.records();
    if (!race && !dig) return "";
    const school = race && CONFIG.school.on && !race.schoolDone;
    const gate = school ? "Flight School" : tracks[0];
    return `<h3>Village games</h3>
      <p>Pick a destination for directions. Finish a game to earn something for Caelumbra to wear in Treasure.</p>
      <div class="outing-grid">
      ${
        race
          ? `<section class="outing race">
        <h4>${icon("wings")}Sky races</h4>
        <p>${school ? "Meet Coach Kestra at the Breeze gate." : "Ride through the gold rings."} A top ${CONFIG.race.unlockPlace} finish opens the next course.</p>
        ${tracks
          .map((name, i) => {
            const best = race.bests[i];
            const value = best > 0 ? best.toFixed(1) + " s" : "No time yet";
            return i < race.open
              ? `<div>${guide(i, i === 0 ? gate : name)}<span>${value}</span></div>`
              : `<div><b>${name}</b><span>Place in ${tracks[i - 1]}</span></div>`;
          })
          .join("")}
        <div class="vendor">${guide(store, "Wren’s stall")}<b>${race.plumes} plumes</b></div>
        <small>Wren pairs each canopy with a charm for your glider and wing pins. Wearing ${race.colour} with ${race.charm}.</small>
      </section>`
          : ""
      }
      ${
        dig
          ? `<section class="outing dig">
        <h4>${icon("lamp")}Rhythm dig</h4>
        <p>Follow the gold path from Lamp Square. ${dig.practice ? "Beat your deepest dig or try another level." : "Try a practice round at the dig face."}</p>
        <div>${guide(store + 1, "Dig face")}<span>Best depth</span></div>
        ${MOLE.levels.map((lv, i) => `<div class="shaft"><b>${lv.name}</b><span>${dig.depths[i] > 0 ? dig.depths[i].toFixed(1) + " m" : "No dig yet"}</span></div>`).join("")}
        <div class="vendor">${guide(store + 2, "Mother Ore")}<b>${dig.ore} ore</b></div>
        <small>Trade ore for a pick, mug or helmet to help on your next dig.</small>
      </section>`
          : ""
      }</div>`;
  }
  return { board, wardrobe, route };
}

// One continuous, fresh-save route. The pilot reads the published map and
// player position. It only acts through standard controller inputs. No
// teleporting, invulnerability, free purchases, changes to saves or item grants.
export function expedition(verbose = false) {
  const { P, R, atlas, controls, context, region, step, frame, right, delta } = testTrip;
  const { point, mentors, arrivals, exits, lessons, stars, gates, beacons, pickups, secrets, currents } = atlas;
  const village = testTrip.scene.getObjectByName("villagers").parent;
  const skyline = testTrip.scene.getObjectByName("Wingdian skyline");
  const stats = __game.adventure,
    drip = __game.drip;
  const seen = (id) => stats().collected.includes(id);
  const look = () => {
    const s = stats();
    const up = point(region(), 0, 0).normalize();
    const v = P.up.clone().multiplyScalar(point(region(), 0, 0).length() / P.up.dot(up));
    const factor = 1 + up.y;
    const coords = [
      v.x - up.x * (v.y + (v.x * up.x + v.z * up.z) / factor),
      v.z - up.z * (v.y + (v.x * up.x + v.z * up.z) / factor),
    ];
    return [
      context(),
      ...coords.map((x) => x.toFixed(1)),
      P.altitude.toFixed(1),
      drip().form,
      s.hearts + "hp",
      s.wallet + "g",
      s.label,
      s.collected.length,
    ].join(" ");
  };
  function check(ok, message) {
    if (!ok) throw Error(message + " at " + look());
  }
  function log(message) {
    if (verbose) console.log(message + "  " + look());
  }
  const press = (buttons = [], n = 1, x = 0, y = 0) => {
    pad.axes[0] = x;
    pad.axes[1] = y;
    for (let i = 0; i < pad.buttons.length; i++) {
      pad.buttons[i].pressed = buttons.includes(i);
      pad.buttons[i].value = +pad.buttons[i].pressed;
    }
    controls.poll(context());
    for (let i = 0; i < n && context() !== "menu" && !testTrip.choosing(); i++) step(1 / 60);
  };
  const tap = (i) => {
    press([i]);
    press();
  };
  const pause = (n) => press([], n);
  const dismiss = () => {
    if (context() === "menu") tap(1);
  };
  function menuItem(id) {
    const choices = [...document.querySelectorAll("#journal .reading button")];
    const start = choices.findIndex((b) => b.classList.contains("selected"));
    const index = choices.findIndex((b) => b.dataset.id === id);
    check(index >= 0 && start >= 0, "Find menu item " + id);
    for (let i = start; i !== index; i += Math.sign(index - i)) tap(index < i ? 12 : 13);
    tap(0);
  }
  const pos = (id) => [...pickups, ...secrets].find((i) => i.id === id).pos;
  const here = (x, z, y = 0) => point(region(), x, z, y);
  const loc = () => P.up.clone().multiplyScalar(R + P.altitude);
  const route = (prefix, reverse = false) => {
    const group = pickups.filter((i) => i.id.startsWith(prefix));
    return reverse ? group.reverse() : group;
  };
  const move = (dest, opt = {}) => {
    const { limit = 900, radius = 0.35, buttons = [], swim = false, brake = 8, cap = 1 } = opt;
    const start = context();
    // On open-country runs the stick can point straight into a cliff
    // between consecutive goals. Test progress by position alone. Back up,
    // hop sideways and continue. Do not alter the player or move its goal.
    const steer = !swim && !buttons.includes(0);
    let sample = Infinity, detour = 0, attempts = 0;
    for (let i = 0; i < limit && context() !== "menu" && context() === start; i++) {
      const tangent = delta.copy(dest).normalize().projectOnPlane(P.up);
      const distance = tangent.length() * (R + P.altitude);
      const rise = dest.length() - R - P.altitude;
      if (distance <= radius && (!swim || Math.abs(rise) < 0.42)) break;
      const force = distance <= radius ? 0 : Math.min(1, 0.27 + distance * 0.61, cap);
      tangent.normalize();
      let keys = swim && Math.abs(rise) > 0.27 ? [...buttons, rise > 0 ? 0 : 1] : buttons;
      if (steer && !detour && i % 32 === 0) {
        // Great-circle distance also works on the far side of the planet.
        const remaining=P.up.angleTo(dest)*R;
        if (remaining > 2.3 && sample - remaining < 0.35) {
          detour = 48 + Math.min(12, attempts++) * 14;
          sample = Infinity;
          log("Side step " + attempts + " at " + remaining.toFixed(1) + " m");
        } else sample = remaining;
      }
      if (detour > 0) {
        const turn = attempts % 2 ? 1 : -1;
        tangent.applyAxisAngle(P.up, turn * (detour > 38 ? 2.01 : detour > 12 ? 1.48 : 0.83));
        if (detour <= 36 && detour > 8) keys = [...buttons, 0];
        detour--;
      }
      right.crossVectors(P.forward, P.up);
      press(keys, 1, force * tangent.dot(right), -force * tangent.dot(P.forward));
    }
    if (brake) pause(brake);
  };
  const go = (x, z, opt) => move(here(x, z), opt);
  function hopAcross(prefix, prize) {
    const gems = route(prefix);
    for (const item of [...gems, secrets.find((s) => s.id === prize)]) {
      const target = item.pos;
      move(target, { buttons: [0, 7], cap: 0.67, brake: 65 });
      log(item.id);
      check(drip().grounded && loc().distanceTo(target) < 1.6, "Land on " + item.id);
      if (item.id !== prize) check(seen(item.id), "Collect " + item.id);
    }
    claim(prize);
  }
  function trail(name, reverse = false, opt = {}) {
    for (const g of route(name, reverse)) {
      const target = g.pos.clone();
      if (opt.swim) target.setLength(target.length() - 0.83);
      // Rocks and walls are solid, so leave time to find a way round.
      move(target, { limit: 3000, ...opt });
      dismiss();
      log(g.id);
      check(seen(g.id), "Missed " + g.id);
    }
  }
  function learn(f, ids) {
    move(mentors[f]);
    log("meet " + f);
    tap(3);
    check(stats().journal, "Meet " + f);
    let at = 0;
    for (const id of ids) {
      const i = lessons[f].findIndex((l) => l.id === id);
      while (at < i) {
        tap(13);
        at++;
      }
      tap(0);
      check(stats().learned.includes(id), "Buy " + id);
    }
    tap(1);
    log("learned " + ids.join(","));
  }
  function slam() {
    press([0], 10);
    tap(1);
    pause(16);
  }
  function claim(id) {
    if (!seen(id)) tap(3);
    check(seen(id), "Open " + id);
    dismiss();
    log("found " + id);
  }
  function listen(i) {
    frame(0);
    tap(9);
    menuItem("stone-" + i);
    const guardian = () => loc().fromArray(__game.guardians().heads[i].dir).multiplyScalar(R);
    const start = loc();
    tap(13);
    move(guardian(), { radius: 3.8 });
    frame(0);
    tap(4);
    log("Tremor for Guardian " + i);
    check(stats().memories & (1 << i), "Hear Guardian " + i);
    move(start, { radius: 0.2 });
    if (i > 0) tap(14);
  }
  function gate(id) {
    const { pos, dest } = gates.find((g) => g.id === id);
    move(pos);
    log("travel " + id);
    tap(3);
    check(loc().distanceTo(dest) < 1.3, "Travel through " + id);
    pause(8);
    tap(3);
    check(loc().distanceTo(pos) < 1.3, "Return through " + id);
  }
  function all(f) {
    return lessons[f].map((l) => l.id);
  }
  pause(6);
  check(!stats().learned.length && !stats().collected.length, "Fresh save");
  trail("tide");
  learn("water", ["dive", "jet"]);
  tap(15);
  go(-4, -4);
  trail("bank");
  trail("ridge");
  // The cave opens toward the headland.
  go(33, -17.7);
  move(pos("falls"));
  claim("falls");
  trail("lookout", true);
  go(13, 22);
  go(2, 27);
  move(pos("dev"));
  claim("dev");
  trail("hill", true);
  go(0, 0);
  trail("breeze");
  move(arrivals.air, { limit: 2600, buttons: [7] });
  pause(336);
  check(region() === "sky", "Ride to the sky");
  learn("air", all("air"));
  trail("cloud");
  go(10, -11.7);
  tap(3);
  frame(1 / 60);
  check(context() === "skyshop", "Visit Wren with the controller");
  check(village.visible && !skyline.visible, "Full village on the cloud deck");
  check(document.querySelector("#shop > small").textContent.includes("D-pad"), "Wren explains the D-pad");
  check(document.querySelectorAll("#shop button .cut").length === 4, "Wren pairs a charm with each canopy");
  check(__game.stats().charm === "Sapphire", "The borrowed glider starts with a sapphire");
  const suit = drip().selected;
  tap(12);
  tap(1);
  check(!__game.stats().shopOpen && drip().selected === suit, "Leave the shop without a form change");
  log("Wren's stall");
  move(stars[2]);
  trail("wind", true);
  move(stars[0]);
  // Take off at the chequered flag. Keep the jump held while gliding,
  // with a single dash just before the first hoop.
  move(atlas.launchFlag);
  tap(12);
  for (let i = 0; i < 132 && stats().wingGates < 3; i++) {
    const index = stats().wingGates;
    const dest = atlas.wingGates[index];
    const aim = delta.copy(dest).normalize().projectOnPlane(P.up).normalize();
    right.crossVectors(P.forward, P.up);
    press(i === 15 ? [0, 2, 7] : [0, 7], 1, aim.dot(right), -aim.dot(P.forward));
    if (stats().wingGates > index) log("Winged gate " + (index + 1));
    if (i > 15 && drip().grounded) break;
  }
  check(stats().wingGates === 3, "Fly through three gates");
  move(pos("race"));
  pause(60);
  move(pos("race"));
  claim("race");
  check(stats().seals & 2, "Air seal from the Wind Box");
  trail("loop");
  move(stars[1]);
  log("stars " + stats().starsFound);
  // The optional compass is earned from loose gems. It must not spoil
  // any of the remaining secrets, even with their rewards in range.
  go(3, 7);
  tap(9);
  tap(5);
  menuItem("hunt-sky");
  check(stats().guide.startsWith("plume"), "Track the nearest remaining gem");
  for (let i = 0; i < 4; i++) {
    const id = "plume" + i;
    move(pos(id), { buttons: [0], swim: true, brake: 2 });
    check(seen(id), "Reach " + id);
    dismiss();
  }
  check(!stats().guide, "Compass ends when all loose gems are collected");
  move(pos("gust"));
  pause(90);
  claim("gust");
  // Catch the air current and touch down on the pink house immediately
  // north of it. The canopy is above walking height even at its edge.
  go(11.05, 4.67, { buttons: [0], cap: 0.74, radius: 0.78, brake: 182 });
  log("Cloud roof");
  check(drip().grounded && P.altitude > 74.6, "Land on the cloud house");
  go(-1, 10);
  tap(15);
  pause(60);
  move(pos("star"));
  claim("star");
  go(-14, -6);
  move(exits.sky);
  pause(326);
  check(region() === "meadow", "Ride down");
  go(0, 0, { limit: 2600, buttons: [7] });
  trail("lamp");
  move(arrivals.rock, { limit: 3000, buttons: [7] });
  pause(288);
  check(region() === "cave", "Descend to Lamp Square");
  learn("rock", all("rock"));
  go(0, 2.8);
  tap(3);
  frame(1 / 60);
  check(context() === "shop", "Talk to Mother Ore");
  check(!village.visible && !skyline.visible, "Skip cloud geometry underground");
  check(document.querySelector("#moleshopk").textContent.includes("A buy"), "Stall explains the buttons");
  tap(13);
  tap(1);
  check(context() === "cavern", "Leave Mother Ore");
  go(0, 0);
  trail("ore");
  go(0, -20);
  check(context() === "ready", "Ready to dig");
  check(document.querySelector("#molecard4").textContent.includes("X practice"), "Dig explains the buttons");
  tap(12);
  tap(13);
  tap(2);
  check(context() === "dig", "Start a practice dig");
  frame(1 / 60);
  check(document.querySelector("#molebig").textContent.includes("Press X"), "Practice lesson uses pad buttons");
  tap(2);
  tap(3);
  tap(0);
  tap(1);
  check(context() === "cavern" && drip().selected === "rock", "Return to Rock after practice");
  log("Mother Ore and dig practice");
  go(0, 0);
  for (const g of route("west")) {
    move(g.pos);
    log(g.id);
    check(seen(g.id), "Get " + g.id);
    if (g.id === "west7") slam();
    if (g.id === "west3") {
      move(pos("wall"));
      claim("wall");
      go(-15, -7);
    }
  }
  for (const g of route("south")) {
    move(g.pos);
    log(g.id);
    check(seen(g.id), "Get " + g.id);
    if (g.id === "south2") {
      go(-2.1, 16.95);
      slam();
    }
    if (g.id === "south3") {
      move(pos("dig"));
      tap(13);
      tap(4);
      check(stats().choirTime >= 0 && !seen("dig"), "Tremor wakes the drum");
      for (let note = 1; note <= 3; note++) {
        pause(Math.max(0, Math.round((1.2 * note - stats().choirTime) * 60) - 21));
        press([0], 15);
        tap(1);
        pause(12);
        log("Drum hit " + stats().choir);
        check(stats().choir === note, "Ground pound the drum on time");
      }
      claim("dig");
      check(stats().seals & 4, "Rock seal from the Choir Stone");
      go(0, 17.4);
    }
  }
  move(pos("cache"));
  tap(2);
  claim("cache");
  go(16, 9);
  for (const g of route("east")) {
    move(g.pos);
    log(g.id);
    check(seen(g.id), "Get " + g.id);
    if (g.id === "east3") slam();
    if (g.id === "east4") {
      gate("tunnel");
      go(14, -9);
    }
  }
  go(0, 0);
  move(exits.cave);
  pause(325);
  check(region() === "meadow", "Lift to Lantern Strand");
  go(0, 0, { limit: 3400, buttons: [7] });
  learn("water", all("water").slice(2));
  gate("tidegate");
  tap(13);
  go(-17, -7);
  go(-22, 4);
  move(pos("pots"));
  tap(2);
  claim("pots");
  go(-18, 5);
  for (const g of route("hop", true)) {
    if (g.id === "hop2") slam();
    move(g.pos);
    if (g.id === "hop2") {
      press([0], 25);
      pause(35);
    }
    check(seen(g.id), "Get " + g.id);
    log(g.id);
  }
  go(-20, -5);
  trail("spindrift");
  go(-20, -12.5);
  hopAcross("skip", "skipChest");
  move(pos("foot"));
  tap(3);
  check(!seen("foot"), "A watched footprint stays empty");
  press([7], 57, 0, -1);
  frame(1 / 60);
  frame(1 / 60);
  pause(56);
  check(stats().footprint, "Leave the marked print out of view");
  move(pos("foot"));
  claim("foot");
  listen(0);
  trail("rim");
  go(-5, 0);
  go(8, -4);
  move(pos("bell"));
  slam();
  claim("bell");
  go(17, 10);
  move(pos("palm"));
  claim("palm");
  gate("windway");
  // Let the ferry take us out, then cross the open planet on foot
  // and water. All positions on these routes are unit directions in world space.
  tap(3);
  tap(14);
  for (let i = 0; i < beacons.length; i++) {
    if (i > 0) move(beacons[i], { limit: 7100, buttons: [7], brake: 18 });
    trail("isle" + i + "-");
    move(beacons[i]);
    claim("beacon" + i);
    if (i <= 1) listen(i + 1);
  }
  check(stats().memories === 7, "All Guardians");
  tap(9);
  tap(5);
  menuItem("wear-band");
  tap(1);
  check(stats().accessory === "band", "Wear the Guardian band");
  const beforeSail = stats().wallet;
  tap(9);
  menuItem("sail-1");
  check(
    loc().distanceTo(beacons[1]) < 0.2 && stats().wallet === beforeSail,
    "Travel back for free after visiting",
  );
  // The Journal's home option is available anywhere on the globe.
  tap(9);
  tap(4);
  menuItem("home");
  check(loc().distanceTo(here(0, 0)) < 0.5, "Journal return to headland");
  tap(14);
  go(4, -6);
  go(3, -27);
  go(3, -37, { buttons: [7] });
  claim("wake");
  // Dive under the arches, try the brittle wall, then follow the same
  // line through a Tidal Dash, Water Spout and airborne glide.
  tap(15);
  const mouth = here(-3.68, -32.54).setLength(R - 5.4),
    shore = here(14, -29);
  // Approach the entrance from above so we don't swim into its back wall.
  move(mouth, { brake: 12 });
  move(mouth, { swim: true, brake: 14 });
  log("mouth");
  const aim = shore.clone().projectOnPlane(P.up).normalize();
  right.crossVectors(P.forward, P.up);
  const dx = aim.dot(right),
    dy = -aim.dot(P.forward);
  press([], 36, dx, dy);
  check(!stats().coralOpen && loc().distanceTo(mouth) < 3.23, "An ordinary swim stops at the coral wall");
  press([2], 4, dx, dy);
  pause(34);
  check(stats().coralOpen && P.up.angleTo(here(3, -31.2)) * R < 1.12, "Dash into the skylight shaft");
  press([0], 59);
  check(P.altitude > 0, "Spout through the opening");
  press([0], 54, dx, dy);
  check(drip().form === "air", "Continue straight into a glide");
  press([0], 45, dx, dy);
  pause(45);
  claim("leap");
  move(shore);
  pause(12);
  hopAcross("bridge", "crest");
  tap(9);
  tap(5);
  menuItem("crown");
  tap(1);
  check(stats().crown && !stats().accessory, "Replace the Guardian band with the sun crown");
  tap(14);
  go(-9, -17.8);
  const swim = { swim: true };
  const seabed = (id) => {
    const v = pos(id).clone();
    move(v.setLength(v.length() + 0.34), swim);
    log("seabed " + id);
  };
  for (const g of route("dive")) {
    const target = g.pos.clone();
    move(target.setLength(target.length() - 0.83), g.id === "dive0" ? {} : swim);
    check(seen(g.id), "Swim " + g.id);
    log(g.id);
  }
  move(currents[2], swim);
  check(stats().rings === 3, "Follow the gold hoops");
  seabed("rings");
  claim("rings");
  trail("court", false, swim);
  trail("home", false, swim);
  seabed("old");
  claim("old");
  trail("wreck", true, swim);
  seabed("coral");
  tap(2);
  claim("coral");
  pause(54);
  go(-9, -31, swim);
  const fishPath = [here(-12, -30, 3.7), here(-16, -31, 3), here(-21, -34, 3), here(-24, -40, 2)];
  move(fishPath[0], swim);
  for (let i = 1; i < fishPath.length; i++) {
    for (let j = 1; j <= 4; j++) {
      const v = fishPath[i - 1].clone().lerp(fishPath[i], j / 4);
      move(v.setLength(v.length() - 0.8), swim);
      pause(53);
    }
  }
  seabed("fish");
  claim("fish");
  trail("garden", true, swim);
  seabed("clam");
  if (!stats().night) {
    tap(3);
    for (let i = 0; i < 39 && !stats().night; i++) frame(0.05);
  }
  seabed("clam");
  claim("clam");
  go(-7, -43, swim);
  move(here(-7, -43, 2.2), swim);
  seabed("statue");
  tap(4);
  check(stats().stoneAwake && !seen("statue"), "Echo wakes the carving before we find the chest");
  pause(88);
  move(atlas.toeChest.clone().setLength(atlas.toeChest.length() + 0.21), swim);
  claim("statue");
  trail("drop", false, swim);
  trail("floor", false, swim);
  seabed("abyss");
  claim("abyss");
  seabed("temple");
  check(stats().seals === 7, "Three feats lit the temple without form cycling");
  claim("temple");
  tap(14);
  seabed("crown");
  claim("crown");
  tap(3);
  check(
    stats().journal && document.querySelector(".speaker")?.textContent.includes("our story"),
    "Queen remembers the five pearls at the palace",
  );
  dismiss();
  for (const person of atlas.villagers) {
    const dest = person.pos.clone().setLength(person.pos.length() - 0.3);
    move(dest, swim);
    tap(3);
    check(
      stats().met.includes(person.id) &&
        document.querySelector("#journal .discovery")?.textContent.includes(person.name),
      "Talk to " + person.name,
    );
    dismiss();
  }
  tap(9);
  tap(5);
  tap(5);
  tap(5);
  const lore = document.querySelector("#journal .reading").textContent;
  check(lore.includes("I know that voice."), "The last memory");
  menuItem("chord");
  check(
    atlas.villagers.every((v) => lore.includes(v.line)),
    "All three Aletian memories recorded",
  );
  dismiss();
  testTrip.tour({check,log,press,tap,move,pause,menuItem,learn,all,claim,slam,dismiss,loc,trail,seen,pos,route});
  tap(9);
  tap(5);
  menuItem("trail-0");
  check(stats().trail === 0, "Wear the ruby trail");
  menuItem("trail-0");
  check(stats().trail === -1, "Remove the ruby trail");
  menuItem("trail-5");
  check(stats().trail === 5, "Choose the prism trail");
  menuItem("friends");
  menuItem("friend-star");
  check(stats().companion === "star", "Travel with the comet jelly");
  menuItem("friend-star");
  check(stats().companion === "", "Send the companion home");
  menuItem("friend-forest");
  check(stats().companion === "forest", "Travel with an acorn glider");
  tap(1);
  const missing = [...pickups, ...secrets].filter((g) => !seen(g.id));
  check(!missing.length, "Missing " + missing.map((v) => v.id).join(","));
  check(stats().pearls === 5, "Five pearls");
  check(stats().learned.length === Object.values(lessons).flat().length, "All abilities and shortcuts");
  const done = stats();
  check(done.gloops > 0, "Defeat a gloop");
  check(done.saved && done.completed.length === atlas.regions.length, "Earn every regional badge");
  return {
    gems: done.found,
    unspent: done.wallet,
    total: done.collected.length,
    learned: done.learned.length,
    regions: atlas.regions.length,
    gloops: done.gloops,
    steps: __game.steps(),
  };
}

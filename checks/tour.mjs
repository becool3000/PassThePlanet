// The second half of the same fresh-save journey. All motion is driven by
// gamepad samples, including the new form wheel. Read the authored markers
// and the current pose for navigation, never write game or save state.
export function tour(input) {
  const { P, R, atlas, E, world, frame, field, motion, right, delta } = testTrip;
  const {
    check,
    log,
    press,
    tap,
    move,
    pause,
    menuItem,
    learn,
    all,
    claim,
    slam,
    dismiss,
    loc,
    trail,
    seen,
    pos,
    route,
  } = input;
  const { mentors, beacons, pickups, secrets } = atlas;
  const { at, perches, taskTreasures } = E;
  const stats = __game.adventure;
  const dir = loc();
  const run = { buttons: [7], radius: 0.24 };
  function equip(form) {
    if (motion.selected === form) return;
    const [x, y] = {
      water: [-1, 0],
      air: [0, -1],
      rock: [0, 1],
      base: [1, 0],
      fire: [1, 1],
      star: [1, -1],
      forest: [-1, -1],
      ice: [-1, 1],
    }[form];
    press();
    press([6]);
    check(stats().wheel, "Hold LT");
    press([6], 1, x, y);
    press();
    press();
    check(!stats().wheel && motion.selected === form, "Wheel selects " + form);
  }
  function ride(key) {
    dismiss();
    tap(9);
    if (key === "home") tap(4);
    menuItem(key === "home" ? key : typeof key === "number" ? "sail-" + key : "return-" + key);
    pause(7);
    check(!stats().journal, "Close map from " + key);
  }
  const side = (goal) => dir.copy(goal).normalize().projectOnPlane(P.up).length() * (R + P.altitude);
  function toward(goal, keys = [], cap = 1) {
    delta.copy(goal).normalize().projectOnPlane(P.up).normalize();
    right.crossVectors(P.forward, P.up);
    press(keys, 1, cap * delta.dot(right), -cap * delta.dot(P.forward));
  }
  function show(label) {
    const site = world.fields[field.site];
    const dx = site
      ? [
          (R * P.up.dot(site.right)).toFixed(2),
          (R * P.up.dot(site.back)).toFixed(2),
          (P.altitude - site.floor).toFixed(2),
        ]
      : [];
    log(
      label +
        " [" +
        dx +
        "] " +
        field.reminder +
        " " +
        (motion.grounded ? "on " + field.pad?.kind : "air " + P.velocity.toFixed(1)),
    );
  }
  function approach(goal) {
    equip("water");
    move(goal, { buttons: [7], limit: 8700, radius: 1.02, brake: 15 });
    show("arrival");
    check(loc().distanceTo(goal) < 3.1, "Cross to " + goal.toArray());
  }
  function visit(key) {
    ride("home");
    approach(mentors[key]);
    learn(key, all(key));
    equip(key);
    check(stats().learned.includes(all(key)[0]), "Learn " + key);
    ride(key);
    check(field.site === key, "Unlocked passage to " + key);
    show("Start " + key);
  }
  function open(id) {
    move(pos(id));
    claim(id);
  }
  function hop(p) {
    move(p.centre, { buttons: [0, 7], brake: 57, cap: 0.69 });
    show(p.kind + p.order);
    check(motion.grounded && field.pad === p, "Land on " + p.kind + p.order);
  }
  function done(name) {
    check(stats().marks[name] === E.goals[name], "Complete " + name + " " + stats().marks[name]);
  }
  function islands() {
    for (const [i, k] of ["picnic", "bells", "whistle", "morning"].entries()) {
      ride(i);
      check(loc().distanceTo(beacons[i]) < 1, "Return to " + i);
      equip("base");
      trail("road-camp-" + k + "-");
      show(k);
      check(field.site === k, "Reach island challenge " + k);
      const activity = ["tea", "carillon", "crosswind", "sunrise"][i];
      tap(9);
      const reading = document.querySelector("#journal .reading");
      check(reading.querySelectorAll(".destinations button").length === 14, "All geography pins");
      check(reading.querySelector(".chapter h2")?.textContent === atlas.islands[i].name, "Read local island");
      check(reading.querySelectorAll(".puzzle-list button").length === 2, "This island's task and local wonder");
      check(reading.querySelector('[data-id="puzzle-wonder-' + k + '"]'), "Field notes point to the right wonder");
      menuItem("puzzle-" + activity);
      check(!stats().journal, "Follow local field notes");
      if (i === 0) picnic();
      if (i === 1) chimes();
      if (i === 2) race();
      if (i === 3) sunrise();
      open("parcel" + i);
      trail("fair" + i + "-");
    }
  }
  function picnic() {
    move(at("picnic", -2, 10));
    for (const cup of E.cups) {
      if (cup.order < 6) check(stats().puzzle === "tea", "Follow the next cup");
      hop(cup);
    }
    done("tea");
    claim("tea");
  }
  function chimes() {
    move(pos("carillon"));
    tap(3);
    pause(165);
    for (const i of E.chimePattern) move(E.bells[i]);
    done("carillon");
    open("carillon");
  }
  function race() {
    move(E.gustGates[0], run);
    for (const t of E.gustGates.slice(1)) move(t, { ...run, radius: 1.82, brake: 0 });
    done("crosswind");
    open("crosswind");
  }
  function sunrise() {
    for (const i of [1, 0, 3, 2]) {
      move(E.dial[i]);
      if (i % 2 === 1) for (let f = 0; f < 37; f++) frame(0.05);
      show("dial " + i + " " + stats().night);
    }
    done("sunrise");
    open("sunrise");
  }
  function towns() {
    ride("air");
    equip("base");
    move(at("highlands", -4.5, 11.5));
    for (const k of E.kites) hop(k);
    done("kite");
    claim("kite");
    open("windsock");
    trail("pennant-");
    ride("rock");
    for (const [i, v] of E.valves.entries()) {
      move(v);
      for (let k = 0; k < 180 && !E.openValve(field.time + 0.71, i); k++) press();
      press([0], 26);
      pause(35);
      show("valve " + i);
    }
    done("pressure");
    open("pressure");
    equip("rock");
    move(pos("strata"));
    tap(2);
    pause(48);
    claim("strata");
    trail("pipe-");
  }
  function settle(goal, label, buttons = [], limit = 180, ground = false) {
    const started = !motion.grounded;
    for (let j = 0; j < limit; j++) {
      const distance = side(goal);
      if (motion.grounded && (started || j > 4) && distance < 0.67) break;
      const velocity = motion.horizontal;
      const aim = dir.copy(goal).projectOnPlane(P.up).addScaledVector(velocity, -0.167);
      const cap = Math.min(1, aim.length() * 0.585);
      right.crossVectors(P.forward, P.up);
      if (cap > 0.06) aim.normalize().multiplyScalar(cap);
      press(buttons, 1, aim.dot(right), -aim.dot(P.forward));
    }
    pause(9);
    show(label);
    check(
      motion.grounded && (ground ? side(goal) : loc().distanceTo(goal)) < 1.15,
      "Finish " + label + " " + loc().distanceTo(goal),
    );
  }
  function perch(zone, kind, id) {
    const f = perches.find((p) => p.site === zone && p.kind === kind && p.order === id);
    check(!!f, "Find " + zone + kind + id);
    return f;
  }
  function forest() {
    ride("forest");
    equip("forest");
    const b = (i) => perch("forest", "branch", i);
    const l = (i) => perch("forest", "leaf", i);
    function spring(cap, target) {
      const point = perch("forest", "cap", cap);
      for (let j = 0; j < 220; j++) {
        if (motion.popped && P.velocity > 11) break;
        if ([2, 3, 6].includes(cap)) toward(point.centre, [0, 7], Math.min(0.77, 0.77 * side(point.centre)));
        else toward(point.centre, []);
      }
      show("spring " + cap);
      check(P.velocity > 11, "Launch from cap " + cap);
      settle(target.centre, "cap " + cap + " to " + target.kind + target.order);
    }
    function vine(target) {
      toward(target.centre, [2]);
      const bud = motion.tether.hook;
      check(bud?.kind === "forest", "Attach vine for bough " + target.order);
      for (let j = 0; j < 120 && motion.tether.hook; j++) toward(target.centre, [2]);
      check(!motion.tether.hook && P.velocity > 10, "Reel to " + bud.id);
      settle(target.centre, "vine " + bud.id);
    }
    spring(0, b(0));
    vine(b(1));
    hop(l(8));
    hop(l(9));
    hop(b(9));
    claim("swingseat");
    hop(l(9));
    hop(l(8));
    hop(b(1));
    spring(1, b(2));
    vine(b(3));
    hop(l(0));
    hop(l(1));
    hop(l(2));
    spring(2, b(4));
    vine(b(5));
    hop(l(3));
    hop(l(4));
    spring(3, b(6));
    done("canopy");
    claim("canopy");
    ride("forest");
    equip("forest");
    move(at("forest", 17, 19));
    spring(4, l(5));
    hop(l(6));
    vine(b(7));
    claim("honey");
    spring(5, b(8));
    spring(6, l(7));
    ride("forest");
    equip("forest");
    move(at("forest", -11, 21));
    open("hollow");
    move(E.seedPatch);
    tap(4);
    done("garden");
    settle(pos("garden"), "spring bloom");
    claim("garden");
    ride("forest");
    equip("base");
    trail("root-");
  }
  function ice() {
    ride("ice");
    equip("ice");
    move(at("ice", -4, 25.4));
    for (const [i, goal] of E.arches.entries()) {
      for (let j = 0; j < 153 && side(goal) > 1.04; j++) toward(goal, [2]);
      show("post " + i);
      check(field.skate === i + 1, "Skate " + (i + 1));
      check(seen("post-" + i), "Read the postmark " + i);
    }
    pause(32);
    done("mail");
    open("mail");
    const { mirrors } = E;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 4; j++) {
        if (field.beam > i) break;
        move(mirrors[i]);
        if (field.beam <= i) move(at("ice", -2, 0));
      }
      show("turn " + i);
      check(field.beam > i, "Beam passes mirror " + i);
    }
    done("mirror");
    open("mirror");
    move(E.fountain);
    tap(4);
    done("snowglobe");
    claim("snowglobe");
    move(at("ice", -27, 6.5));
    for (let i = 0; i < 5; i++) hop(perch("ice", "floe", i));
    claim("icehouse");
    ride("ice");
    equip("base");
    trail("snow-");
  }
  // Take each marked trail from the nearest unlocked return point.
  function roadTrip() {
    const returns = {
      meadow: "home",
      sea: "water",
      highlands: "air",
      copper: "rock",
      picnic: 0,
      bells: 1,
      whistle: 2,
      morning: 3,
    };
    for (const [from, to] of testTrip.connections) {
      const id = "road-" + from + "-" + to + "-";
      if (route(id).every((g) => seen(g.id))) continue;
      ride(returns[from] ?? from);
      equip(from === "fire" ? "fire" : "water");
      if (from === "highlands" || from === "copper") {
        const sign = route(id)[0].pos.dot(world.fields[from].right) > 0 ? 1 : -1;
        move(at(from, sign * 9, 5));
        move(at(from, sign * 9, -3));
      }
      for (const g of route(id)) {
        if (seen(g.id)) continue;
        if (field.site !== "fire" && motion.selected !== "water") equip("water");
        if (field.site === "fire" && motion.selected !== "fire") equip("fire");
        for (let j = 0; j < 650; j++) {
          if (side(g.pos) < 1.04) break;
          toward(g.pos, [7]);
        }
        if (!seen(g.id)) move(g.pos, { ...run, limit: 640 });
        dismiss();
        if (!seen(g.id)) show("missing " + g.id + " d=" + side(g.pos) + " alt=" + (g.pos.length() - R));
        check(seen(g.id), "Collect on crossing " + g.id);
      }
      show(from + " to " + to);
    }
  }
  // Optional open country. Use the existing beacon ferries or a mentor's
  // return, then cross the last few hills with skates and ordinary jumps.
  function wildlife() {
    const stops = {
      meadow: "home",
      sea: "water",
      highlands: "air",
      copper: "rock",
      picnic: 0,
      bells: 1,
      whistle: 2,
      morning: 3,
    };
    for (const g of pickups) {
      if (!g.animal || seen(g.id)) continue;
      const k = g.animal;
      ride(stops[k] ?? k);
      // Finish each island separately, even once the shared Far Shores
      // compass could point across the ocean at the other three.
      const last = typeof stops[k] === "number" && g.id.endsWith("-2");
      if (last) {
        tap(9);
        menuItem("isle-" + stops[k]);
        menuItem("hunt-" + k);
        check(stats().guide === g.id, "Follow the last local gem on " + k);
      }
      equip(k === "fire" ? "fire" : "ice");
      if (k === "highlands" || k === "copper") {
        const sign = g.pos.dot(world.fields[k].right) > 0 ? 1 : -1;
        move(at(k, sign * 9, 5));
        move(at(k, sign * 9, -3));
      }
      for (let i = 0; i < 5 && !seen(g.id); i++) {
        if (motion.selected === "fire" && field.site !== "fire") equip("ice");
        const skate = motion.selected === "ice";
        for (let j = 0; j < 321 && !seen(g.id) && side(g.pos) > 1.3; j++) {
          const jump = j === 48 || j === 146 || j === 245;
          toward(g.pos, skate ? (jump ? [0, 2] : [2]) : jump ? [0, 7] : [7]);
        }
        // Dismount after a long skating leg. The walking driver can turn
        // on the spot and jump sideways between close stands of rock.
        if (!seen(g.id) && (side(g.pos)<8 || i>=1)) {
          press();
          move(g.pos, { ...run, limit: i>=1 ? 2200 : 160 });
        }
        dismiss();
      }
      show("Visit " + g.id);
      check(seen(g.id), "Collect the wild gem at " + g.id);
      if (last) check(!stats().guide, "Compass stops on " + k);
    }
  }
  function volcano() {
    ride("home");
    ride("fire");
    equip("fire");
    trail("scoria-");
    for (const [i, basket] of E.braziers.entries()) {
      const spots = [
        [-13.1, 12.2],
        [-6, -14],
        [12.5, 1.1],
      ];
      if (!i) move(at("fire", -11, 23));
      move(at("fire", ...spots[i]), { radius: 1.2, limit: 3000 });
      settle(at("fire", ...spots[i]), "dash start " + i, [], 365, true);
      toward(basket, [2]);
      pause(46);
      show("brazier " + i);
      check(stats().marks.kiln & (1 << i), "Light basket " + i);
    }
    done("kiln");
    move(at("fire", 7, 1.5));
    tap(4);
    settle(pos("kiln"), "Flare over the rim");
    claim("kiln");
    equip("ice");
    pause(99);
    tap(4);
    show("cold snap");
    for (const [i, c] of E.chimneys.entries()) {
      if ((stats().marks.quench || 0) & (1 << i)) continue;
      pause(Math.ceil(motion.pulse * 60) + 1);
      const aim = at("fire", c.x * 0.5, c.z * 0.5);
      move(aim);
      tap(4);
    }
    done("quench");
    equip("fire");
    hop(E.chimneys[2]);
    claim("quench");
    function vent(i, target) {
      const t = E.ventsOfFire[i];
      move(t, { radius: 2, limit: 3000 });
      for (let j = 0; j < 870; j++) {
        if (motion.popped && P.velocity > 18) break;
        if (side(t) > 1.1) toward(t, []);
        else press();
      }
      show("steam " + i);
      check(P.velocity > 18, "Ride vent " + i);
      settle(target.centre, "lift " + i);
    }
    const rock = (i) => perch("fire", "basalt", i);
    vent(1, rock(13));
    hop(rock(14));
    hop(rock(15));
    claim("furnace");
    move(pos("geode"));
    equip("rock");
    slam();
    claim("geode");
    equip("fire");
    vent(2, rock(16));
    tap(4);
    done("sulfur");
    settle(pos("sulfur"), "flare for mail");
    claim("sulfur");
    for (const g of route("fire-basalt-")) {
      if (seen(g.id)) continue;
      const t = g.platform;
      move(t.centre, { radius: 1.8 });
      pause(17);
      if (!seen(g.id)) {
        if (motion.grounded) {
          tap(0);
          pause(23);
        }
        move(t.centre);
        pause(12);
      }
      if (!seen(g.id)) {
        tap(4);
        settle(t.centre, "over " + g.id);
      }
      check(seen(g.id), "Find " + g.id);
    }
  }
  function swing(sun, target, label, high = true) {
    const centre = sun.pos.clone().normalize();
    const velocity = target.clone().projectOnPlane(centre).normalize();
    const approach = centre
      .clone()
      .addScaledVector(velocity, -5.81 / R)
      .normalize();
    const floor = world.height(approach);
    move(approach.multiplyScalar(R + Math.max(0, floor)), { radius: 0.125, brake: 20 });
    toward(target, [2]);
    check(motion.tether.hook === sun, "Capture " + sun.id);
    for (let j = 0; j < 166; j++) {
      if (motion.tether.angle > Math.PI * 0.5 && P.velocity > (high ? 12.98 : 9)) break;
      toward(target, [2]);
    }
    show("swing " + sun.id);
    check(motion.tether.angle > Math.PI * 0.5, "Orbit a quarter turn around " + sun.id);
    toward(target, []);
    check(motion.tether.launched, "Release " + sun.id);
    settle(target, label);
  }
  function stars() {
    ride("home");
    equip("star");
    swing(E.homeSun, pos("homecoming"), "loose thread");
    done("homecoming");
    claim("homecoming");
    ride("star");
    equip("star");
    swing(E.suns[0], pos("meteor"), "meteor");
    claim("meteor");
    move(at("star", -13, -3));
    swing(E.suns[1], at("star", 2, -9), "Stardust", false);
    swing(E.suns[2], at("star", 11, 6), "Eastern sun", false);
    done("constellation");
    move(at("star", 5, 1));
    hop(perch("star", "gemstone", 0));
    claim("constellation");
    open("almanac");
    move(E.crescent);
    tap(4);
    for (let i = 0; i < 5; i++) hop(perch("star", "night", i));
    hop(perch("star", "gemstone", 1));
    done("afterglow");
    claim("afterglow");
    ride("star");
    equip("base");
    trail("stardust-");
    open("northlight");
  }
  // Branch from the ordinary crossings, follow the sapphires and solve
  // all twelve landmarks. No test-only warps, progress writes or clock edits.
  function detours() {
    for (const [key, start] of Object.entries({
      meadow: "home",
      sea: "home",
      highlands: "air",
      copper: "rock",
      forest: "forest",
      fire: "fire",
      ice: "ice",
      star: 3,
      picnic: 1,
      bells: 1,
      whistle: 2,
      morning: 3,
    })) {
      ride(start);
      equip(start === "fire" ? "fire" : "water");
      const coins = route("trail-" + key + "-");
      const id = "wonder-" + key,
        target = pos(id);
      if (start === "air" || start === "rock") {
        const name = start === "air" ? "highlands" : "copper";
        const sign = coins[0].pos.dot(world.fields[name].right) > 0 ? 1 : -1;
        move(at(name, sign * 9, 5));
        move(at(name, sign * 9, -3));
      }
      for (const coin of coins) {
        if (seen(coin.id)) continue;
        if (motion.selected === "fire" && field.site !== "fire") equip("water");
        move(coin.pos, { ...run, limit: 2700 });
        check(seen(coin.id), "Collect " + coin.id + " on the way to " + key);
      }
      const base = target.clone().normalize();
      const back = coins[0].pos.clone().projectOnPlane(base).normalize();
      const behind = (d) =>
        base
          .clone()
          .addScaledVector(back, d / R)
          .setLength(target.length());
      if (key === "picnic") {
        equip("ice");
        for (let i = 0; i < 270 && !seen(id); i++) toward(target, [2]);
      } else if (key === "fire") {
        move(behind(4.14), { radius: 0.17, brake: 11 });
        move(behind(4.14), { swim: true, radius: 0.17, brake: 9 });
        for (let i = 0; i < 23 && !seen(id); i++) toward(target, i === 0 ? [2] : []);
      } else if (key === "highlands" || key === "copper") {
        equip(key === "highlands" ? "air" : "fire");
        move(behind(key === "highlands" ? 5.01 : 3.81), { ...run, brake: 13 });
        if (key === "highlands") for (let j = 0; j < 19; j++) toward(target, [0]);
        for (let j = 0; j < 25 && !seen(id); j++) toward(target, j === 0 ? [2] : []);
      } else {
        move(behind(4.7), run);
        move(target, { swim: key === "sea", radius: 0.162, brake: 14 });
        if (key === "sea") tap(4);
        else if (key === "whistle") {
          equip("forest");
          press([2], 65);
        } else if (key === "ice") {
          equip("fire");
          press([0], 18);
          press([4], 52);
        } else if (key === "star" || key === "morning") {
          equip(key === "star" ? "rock" : "star");
          frame(0);
          if (stats().night !== (key === "star")) {
            tap(3);
            for (let i = 0; i < 43; i++) frame(1 / 20);
          }
          check(stats().night === (key === "star"), "Wait for the right light in " + key);
          tap(key === "star" ? 2 : 4);
        } else {
          equip(key === "meadow" ? "forest" : key === "forest" ? "ice" : "rock");
          press([4], 42);
        }
      }
      check(seen(id), "Complete the " + key + " wonder by performing its trick");
      dismiss();
      show("off road " + key);
    }
  }
  islands();
  towns();
  for (const k of ["forest", "fire", "ice", "star"]) visit(k);
  ice();
  forest();
  roadTrip();
  volcano();
  detours();
  wildlife();
  stars();
  for (const key of E.taskKeys) done(key);
  check(stats().collected.length === pickups.length + secrets.length, "Collect every gem and secret");
  show("Return to the old telescope");
}

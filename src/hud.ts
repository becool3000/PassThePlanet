import { portraits, portrait } from "./forms";
import type { Device } from "./controls";
import type { Form } from "./drip";
import { icon, cut } from "./icons";
import { shimmerDelay } from "./chime";
import { Vector3, type Camera } from "three";
import { titles, gems, type Region } from "./atlas";
import { mostHearts, type Progress } from "./progress";
import type { Motion } from "./motion";
import "./style.css";
import "./games.css";

const cross: Form[] = ["air", "water", "base", "rock"];
const arrows = ["Up", "Left", "Right", "Down"];
const codes: Record<string, string> = {
  Space: "A",
  KeyX: "X",
  KeyC: "B",
  KeyE: "Y",
  KeyQ: "LB",
  KeyF: "RB",
  KeyM: "Start",
  Shift: "RT",
};
export function keycap(code: string, pad: boolean) {
  const k = pad ? (codes[code] ?? code) : code === "Space" ? "Space" : code.replace("Key", "");
  return `<kbd class="${pad ? "gp " + k : ""}">${k}</kbd>`;
}
const face = (code: string, symbol: string, name: string) =>
  `<button data-key="${code}" class="face-${code}" type="button">${icon(symbol)}<span>${name}</span></button>`;
const faceKeys = ["Space", "KeyX", "KeyC", "KeyQ"];
const item = (name: string) => document.getElementById(name)!;

export function createHud(progress: Progress) {
  const root = document.createElement("div");
  root.id = "adventure";
  root.innerHTML = `
    <div class="status">
      <div id="hp" aria-label="Health">${icon("heart").repeat(mostHearts)}</div>
      <div class="wallet">${cut(2)}<strong id="balance">0</strong><span class="income" hidden></span></div>
      <small id="temp" hidden>Session only</small>
    </div>
    <div id="region"><svg id="bearing" aria-hidden="true" viewBox="0 0 260 32" fill="none" stroke="#fffbe0" stroke-width="2"><path d="M4 26Q130 2 256 26M39 13l2 10M84 10l1 10M176 10l-1 10M221 13l-2 10"/><g id="needle"><path fill="#ffb500" d="M130 1l10 13-10 15-10-15z"/><path fill="#ffda60" stroke="none" d="M130 4v20l-7-10z"/></g></svg><span></span></div>
    <button class="book" data-panel="journal" aria-label="Open planet journal">${icon("journal")}<span>Journal</span><b></b></button>
    <div id="picker" aria-label="Choose form">${cross.map((f, i) => `<button aria-label="${f} form" data-key="Arrow${arrows[i]}" class="pick ${f}">${icon(f)}<span>${icon("lock")}</span></button>`).join("")}<button type="button" class="wheel-key" aria-label="Open form wheel" title="Choose a form"></button><small></small></div>
    <div id="touch-actions">${face("KeyX", "roll", "Roll")}${face("KeyC", "down", "Drop")}${face("KeyQ", "star", "Pulse")}${face("KeyF", "blade", "Blade")}</div>
    <div id="lookTip" hidden></div><div id="hints"></div>
    <button class="interact" data-key="KeyE"></button>
    <div id="notice" aria-live="polite" hidden><span></span><small></small></div>
    <div id="direction" hidden></div>
    <div id="hit"></div>`;
  document.body.append(root);
  const hp = item("hp"),
    wallet = item("balance"),
    temp = item("temp");
  const needle = item("needle");
  let previousBearing = 0;
  const picker = item("picker"),
    region = item("region").querySelector("span")!;
  const book = root.querySelector<HTMLButtonElement>(".book")!;
  const interact = root.querySelector<HTMLButtonElement>(".interact")!;
  const notice = item("notice"),
    head = notice.querySelector("span")!,
    sub = notice.querySelector("small")!;
  const hints = item("hints"),
    flash = item("hit"),
    way = item("direction");
  const touch = item("touch-actions"),
    lookTip = item("lookTip");
  let lookText = "";
  const skyTalk = item("talk"),
    caveTalk = item("moletalkpad");
  const coarse = matchMedia("(pointer:coarse)").matches;
  let nativePrompt = false;
  const jump = document.querySelector<HTMLButtonElement>("body > button")!;
  jump.id = "jump";
  let city = false;
  let lastDevice: Device | "" = "",
    lastRegion = "",
    lastLabel = "",
    lastForm = "",
    lastRev = -1,
    hpLast = -1,
    hpMost = 0;
  let duration = 0,
    priority = 0,
    arrival = false,
    lastHint = "",
    wasActive = false,
    wasHurt = false,
    wasWet = false,
    lastWay = "";
  const income = root.querySelector<HTMLElement>(".income")!;
  const socket = root.querySelector<HTMLElement>(".wallet .cut")!;
  const flies = Array.from({ length: 8 }, () => {
    const el = document.createElement("span");
    el.className = "flying cut";
    el.ariaHidden = "true";
    socket.parentElement!.append(el);
    return el;
  });
  const screen = new Vector3();
  let nextFly = 0,
    plus = 0,
    plusTime = 0;
  let shown = 0,
    amount = 0,
    from = 0,
    elapsed = 0;
  function setBalance(value: number) {
    if (value === shown) return;
    shown = value;
    wallet.textContent = String(value);
  }
  // Menus show the settled balance. A prior tip (e.g. directions to a
  // pearl just claimed) shouldn't reappear after a conversation.
  function pause() {
    plus = plusTime = 0;
    income.hidden = true;
    duration = priority = 0;
    notice.hidden = true;
    setBalance((amount = progress.wallet));
  }
  function pickup(tier: number, pos: Vector3, camera: Camera) {
    const g = gems[tier];
    plus += g.value;
    plusTime = 1.2;
    income.hidden = false;
    income.textContent = "+" + plus;
    if (progress.data.reduced || !socket.animate) return;
    screen.copy(pos).project(camera);
    if (screen.z > 1 || Math.abs(screen.x) > 1.1 || Math.abs(screen.y) > 1.1) return;
    const rect = socket.getBoundingClientRect();
    const dx = innerWidth * (0.5 + 0.5 * screen.x) - rect.left - rect.width / 2;
    const dy = innerHeight * (0.5 - 0.5 * screen.y) - rect.top - rect.height / 2;
    const fly = flies[nextFly++ % flies.length];
    fly.getAnimations().forEach((a) => a.cancel());
    fly.style.setProperty("--cut", tier * 20 + "%");
    fly.animate(
      [
        { translate: dx + "px " + dy + "px", scale: "1", rotate: "0deg", opacity: 1 },
        {
          translate: dx * 0.55 + "px " + (dy * 0.28 - 34) + "px",
          scale: "1.19",
          rotate: "-16deg",
          offset: 0.52,
          opacity: 1,
        },
        { translate: "0px 0px", scale: ".58", rotate: "8deg", opacity: 0.9 },
      ],
      { duration: 415, easing: "cubic-bezier(.2,.36,.45,1)" },
    );
    fly.animate(
      [
        { filter: "brightness(1.7) drop-shadow(0 0 9px white)" },
        { filter: "brightness(1) drop-shadow(0 0 7px white)" },
      ],
      { delay: 1000 * shimmerDelay[tier], duration: 141 },
    );
    socket.animate([{ scale: "1" }, { scale: "1.21" }, { scale: "1" }], { duration: 225, delay: 364 });
  }
  function toast(title: string, body = "", seconds = 3, weight = 1, directions = false) {
    if (priority > weight && duration > 0.3) return;
    duration = seconds;
    priority = weight;
    arrival = directions;
    head.textContent = title;
    sub.textContent = body;
    notice.hidden = false;
    notice.getAnimations().forEach((a) => a.cancel());
    if (!progress.data.reduced && notice.animate)
      notice.animate(
        [
          { translate: "0 12px", scale: ".92", opacity: 0 },
          { translate: "0 0", scale: "1", opacity: 1 },
        ],
        { duration: 190, easing: "ease-out" },
      );
  }
  function forms(f: Form) {
    for (let i = 0; i < 4; i++) {
      const k = cross[i],
        b = picker.children[i];
      const locked = k !== "base" && !progress.learned(k);
      b.classList.toggle("locked", locked);
      b.classList.toggle("active", k === f);
      b.setAttribute("aria-pressed", String(k === f));
      const title = k.charAt(0).toUpperCase() + k.slice(1);
      b.setAttribute("title", locked ? "Learn " + title + " from a mentor" : title + " · " + arrows[i]);
    }
    picker.querySelector("small")!.textContent = f;
  }
  function controls(pad: boolean, m: Motion) {
    const f = m.selected,
      k = progress.owned;
    const wet = m.swimming || m.floating;
    const action = m.onKite
      ? "Brake"
      : f === "forest"
        ? "Vine Sling"
        : f === "fire"
          ? "Cinder Dash"
          : f === "ice"
            ? "Skate"
            : f === "star"
              ? "Orbit"
              : !wet && m.grounded && f === "rock" && k.dig
                ? "Burrow"
                : f === "air" && k.wind
                  ? "Wind Dash"
                  : (f === "water" || (f === "base" && wet)) && k.jet
                    ? "Tidal Dash"
                    : wet
                      ? ""
                      : m.grounded
                        ? "Roll"
                        : "Dive";
    const third = m.onKite
      ? "Drop"
      : wet
        ? k.dive
          ? "Sink"
          : ""
        : m.grounded
          ? "Crouch"
          : k.pound
            ? "Pound"
            : "Drop";
    const first = m.onKite
      ? "Leap"
      : wet && k.dive
        ? m.swimming
          ? "Rise"
          : k.spout
            ? "Spout"
            : "Jump"
        : !m.grounded && m.form === "air"
          ? k.gust
            ? "Gust"
            : "Glide"
          : "Jump";
    const fourth = m.onKite
      ? ""
      : f === "forest"
        ? k.bloom && "Bloom"
        : f === "fire"
          ? k.flare && "Flare"
          : f === "ice"
            ? k.freeze && "Freeze"
            : f === "star"
              ? k.starlight && "Starlight"
              : (k.echo || k.sense) && "Pulse";
    const run = m.onKite ? "Boost" : wet ? "Swim fast" : f === "water" && k.skim ? "Run / skim" : "Run";
    const armed = !m.onKite && !m.swimming;
    const key = first + action + third + fourth + pad + run + armed + progress.data.guide;
    if (lastHint === key) return;
    lastHint = key;
    const text = [first, action, third, fourth || ""];
    let html = `<span>${keycap("Shift", pad)} ${run}</span>`;
    for (let i = 0; i < 4; i++) {
      if (i > 0) {
        const b = touch.children[i - 1];
        b.classList.toggle("absent", !text[i]);
        b.querySelector("span")!.textContent = text[i];
      }
      if (!text[i]) continue;
      html += `<span>${keycap(faceKeys[i], pad)} ${text[i]}</span>`;
      if (i > 0) touch.children[i - 1].querySelector("span")!.textContent = text[i];
    }
    touch.children[2].classList.toggle("absent", !fourth);
    touch.children[3].classList.toggle("absent", !armed);
    if (armed) html += `<span>${keycap("KeyF", pad)} Blade</span>`;
    hints.classList.toggle("special", !!fourth || wet || m.onKite || f !== "base");
    hints.innerHTML = html;
    hints.hidden = !progress.data.guide;
    jump.dataset.label = first;
    if (wet !== wasWet || jump.textContent !== first) jump.textContent = first;
    wasWet = wet;
  }
  function frame(
    dt: number,
    active: boolean,
    device: Device,
    m: Motion,
    place: Region,
    local: string,
    label: string,
    hurt: boolean,
    locked: boolean,
    canLock: boolean,
    legacy: boolean,
  ) {
    if (active !== wasActive) {
      wasActive = active;
      document.body.classList.toggle("exploring", active);
      lastHint = "";
      if (!active) {
        pause();
        if (wasWet) jump.textContent = "Jump";
      }
    }
    if (!active) return;
    if (city !== (place === "sky")) {
      city = place === "sky";
      document.body.classList.toggle("in-city", city);
    }
    const pad = device === "pad",
      changed = device !== lastDevice;
    if (changed) {
      lastDevice = device;
      root.dataset.input = device;
      book.querySelector("b")!.innerHTML = keycap("KeyM", pad);
    }
    const look =
      device !== "keys" || !progress.data.guide || locked
        ? ""
        : canLock
          ? "Click to look around"
          : "Drag to look around";
    if (lookText !== look) {
      lookTip.hidden = !look;
      lookTip.textContent = lookText = look;
    }
    const name = local || titles[place];
    if (lastRegion !== name) {
      lastRegion = name;
      region.textContent = name;
    }
    if (hpLast !== progress.hearts || hpMost !== progress.maxHearts) {
      hpLast = progress.hearts;
      hpMost = progress.maxHearts;
      hp.setAttribute("aria-label", hpLast + " of " + hpMost + " hearts");
      for (let i = 0; i < mostHearts; i++) {
        hp.children[i].classList.toggle("lost", i >= hpLast);
        hp.children[i].classList.toggle("unearned", i >= hpMost);
      }
    }
    if (wasHurt !== hurt) {
      wasHurt = hurt;
      flash.classList.toggle("hit", hurt);
    }
    if (changed || lastForm !== m.form || lastRev !== progress.revision) {
      picker.querySelector(".wheel-key")!.innerHTML = portrait(portraits[m.form]) + (device === "touch" ? "" : "<b>" + (pad ? "LT" : "Tab") + "</b>");
      lastForm = m.form;
      forms(m.form);
    }
    if (lastRev !== progress.revision) {
      lastRev = progress.revision;
      if (amount !== progress.wallet) {
        amount = progress.wallet;
        if (amount < shown || !plus || progress.data.reduced) setBalance(amount);
        else {
          from = shown;
          elapsed = 0;
          wallet.animate?.([{ transform: "scale(1.26)" }, { transform: "scale(1)" }], { duration: 230 });
        }
      }
      temp.hidden = progress.saved;
    }
    if (amount !== shown) {
      const t = Math.min(1, (elapsed += dt) / 0.2);
      setBalance(amount - Math.floor((amount - from) * (1 - t) ** 2));
    }
    // Keep the original village touch targets and handlers, but show only
    // one action when Drip can also examine treasure or meet a mentor.
    const native = coarse && device === "touch" && legacy;
    if (changed || label !== lastLabel || nativePrompt !== native) {
      nativePrompt = native;
      document.body.classList.toggle("village-touch", native);
      if (native) {
        const b = city ? skyTalk : caveTalk;
        if (b) b.textContent = label;
      }
      lastLabel = label;
      interact.innerHTML = (device === "touch" ? "" : keycap("KeyE", pad)) + "<span></span>";
      interact.querySelector("span")!.textContent = label;
      interact.hidden = !label || native;
      interact.classList.toggle("show", !!label);
    }
    controls(pad, m);
    if (plusTime > 0 && (plusTime -= dt) <= 0) {
      income.hidden = true;
      plus = 0;
    }
    if (duration > 0) {
      // A nearby name and interaction prompt replace arrival directions.
      // Keep rewards, puzzle clues and damage warnings on their own timers.
      if (arrival && label) duration = Math.min(duration, 0.1);
      duration -= dt;
      if (duration <= 0) {
        notice.hidden = true;
        priority = 0;
      }
    }
  }
  function guide(target: string, angle: number, distance: number, rise = 0) {
    if (lastWay !== target) {
      way.hidden = !target;
      lastWay = target;
      way.innerHTML = "<b>↑</b> <span></span>";
    }
    // The gold marker follows the same heading as the route arrow below.
    // A destination behind the camera stays pinned to the nearer edge.
    const bearing = target ? Math.round(112 * Math.max(-1, Math.min(1, angle / 1.57))) : 0;
    if (previousBearing !== bearing) {
      previousBearing = bearing;
      needle.setAttribute("transform", "translate(" + bearing + " " + (bearing * bearing / 1550) + ")");
    }
    if (!target) return;
    const text =
      target +
      " · " +
      Math.round(distance) +
      " m" +
      (rise ? " · " + Math.abs(rise) + " m " + (rise > 0 ? "above" : "below") : "");
    if (way.lastElementChild!.textContent !== text) way.lastElementChild!.textContent = text;
    (way.firstChild as HTMLElement).style.transform = "rotate(" + angle + "rad)";
  }
  return { frame, toast, book, guide, pickup, pause };
}

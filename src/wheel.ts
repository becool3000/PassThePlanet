import { teachers, titles } from "./atlas";
import type { Device } from "./controls";
import type { Form } from "./drip";
import type { Progress } from "./progress";
import { formTips, portrait, portraits, shortcuts, tint, welcome, wheelOrder } from "./forms";
import { icon } from "./icons";
import { play } from "./audio";
import "./wheel.css";

const step = Math.PI / 4;
const vectorKeys = [
  ["KeyD", "ArrowRight"],
  ["KeyS", "ArrowDown"],
  ["KeyA", "ArrowLeft"],
  ["KeyW", "ArrowUp"],
];
const sectors = wheelOrder
  .map((f, i) => {
    const angle = i * step;
    const shortcut = shortcuts.indexOf(f) + 1;
    return `<button type="button" data-form="${f}" role="option" aria-label="${welcome[f]}"
    style="left:${50 + 37.8 * Math.cos(angle)}%;top:${50 + 37.8 * Math.sin(angle)}%;--accent:#${tint[f].toString(16).padStart(6, "0")}">
    ${portrait(portraits[f])}<i>${icon("lock")}</i><b>${shortcut}</b></button>`;
  })
  .join("");

export function formWheel(
  progress: Progress,
  selected: () => Form,
  choose: (form: Form) => void,
  flush: () => void,
) {
  const root = document.createElement("div");
  root.id = "form-wheel";
  root.hidden = true;
  root.role = "dialog";
  root.setAttribute("aria-label", "Form wheel");
  root.setAttribute("aria-modal", "true");
  root.innerHTML = `<div class="wheel-ring" role="listbox" aria-label="Caelumbra’s forms">
      <div class="wheel-pointer"></div>${sectors}
      <div class="wheel-core" aria-live="polite"><span></span><strong></strong><small></small></div>
    </div>
    <div class="wheel-tip"></div><button type="button" class="wheel-exit" aria-label="Cancel">${icon("close")}</button>`;
  document.body.append(root);
  const ring = root.querySelector<HTMLElement>(".wheel-ring")!;
  const nodes = ring.querySelectorAll<HTMLButtonElement>("[data-form]");
  const centre = root.querySelector<HTMLElement>(".wheel-core")!;
  const help = root.querySelector<HTMLElement>(".wheel-tip")!;
  const directions = new Set<string>();
  let highlighted = -1,
    origin: Device = "keys",
    active = false,
    moved = false,
    held = false,
    neutral = false;
  let x = 0,
    y = 0,
    touchId = -1,
    latched = false;
  const known = (f: Form) => f === "base" || progress.learned(f);
  function point(i: number) {
    if (i === highlighted) return;
    if (highlighted >= 0) {
      nodes[highlighted].setAttribute("aria-selected", "false");
      play("petal");
    }
    highlighted = i;
    const f = wheelOrder[i],
      locked = !known(f);
    const accent = "#" + tint[f].toString(16).padStart(6, "0");
    ring.style.setProperty("--bearing", String(i * 45) + "deg");
    ring.style.setProperty("--accent", accent);
    nodes[i].setAttribute("aria-selected", "true");
    centre.children[0].innerHTML = icon(locked ? "marker" : f);
    centre.children[1].textContent = welcome[f];
    centre.children[2].textContent =
      locked && f !== "base" ? "Find " + teachers[f].name + " · " + titles[teachers[f].region] : formTips[f];
  }
  function aim(dx: number, dy: number) {
    if (Math.abs(dx) + Math.abs(dy) < 0.001) return;
    moved = true;
    point((Math.round(Math.atan2(dy, dx) / step) + 8) % 8);
  }
  function instructions() {
    help.textContent =
      origin === "touch"
        ? "Tap a form · Tap outside to cancel"
        : origin === "pad"
          ? held
            ? "Tilt a stick · Release LT to choose · B to cancel"
            : "Tilt a stick · A to choose · B to cancel"
          : held
            ? "Aim with mouse or arrows · Release Tab"
            : "Aim or press 1–8 · Enter to choose · Esc to cancel";
  }
  function open(device: Device) {
    origin = device;
    flush();
    active = true;
    held = device !== "touch";
    neutral = latched = moved = false;
    touchId = highlighted = -1;
    x = y = 0;
    directions.clear();
    root.dataset.device = device;
    root.classList.toggle("still", progress.data.reduced);
    for (let i = 0; i < 8; i++) {
      const f = wheelOrder[i],
        node = nodes[i],
        locked = !known(f);
      node.classList.toggle("locked", locked);
      node.classList.toggle("equipped", selected() === f);
      node.setAttribute(
        "aria-label",
        welcome[f] + (locked && f !== "base" ? " · Guide to " + teachers[f].name : ""),
      );
      node.setAttribute("aria-selected", "false");
    }
    point(wheelOrder.indexOf(selected()));
    instructions();
    document.body.classList.add("choosing-form");
    root.hidden = false;
  }
  function close(accept = false) {
    if (!active) return;
    active = false;
    root.hidden = true;
    touchId = -1;
    document.body.classList.remove("choosing-form");
    flush();
    if (accept) choose(wheelOrder[highlighted]);
  }
  function release() {
    if (moved || latched) close(true);
    else {
      held = false;
      latched = true;
      instructions();
    }
  }
  function key(code: string, pressed: boolean) {
    if (code === "Tab") {
      if (pressed) {
        if (active) close(moved);
        else open("keys");
      } else if (active && origin === "keys" && held) release();
      return;
    }
    if (!active) return;
    if (!pressed) {
      directions.delete(code);
      return;
    }
    if (code === "Escape" || code === "KeyM") return close();
    if (code === "Enter" || code === "Space" || code === "KeyE") return close(true);
    if (/^Digit[1-8]$/.test(code)) {
      point(wheelOrder.indexOf(shortcuts[Number(code.slice(-1)) - 1]));
      return close(true);
    }
    directions.add(code);
    const [r, d, l, u] = vectorKeys.map((v) => Number(v.some((k) => directions.has(k))));
    aim(r - l, d - u);
  }
  function pad(mask: number, prev: number, lx: number, ly: number, rx: number, ry: number, connected: boolean) {
    const edge = mask & ~prev,
      trigger = 1 << 6;
    if (!active) {
      if (!(edge & trigger)) return false;
      open("pad");
    }
    if (!connected && origin === "pad") {
      close();
      return true;
    }
    if (edge & ((1 << 1) | (1 << 8) | (1 << 9))) {
      close();
      return true;
    }
    // Never inherit a held walking direction. Right stick still works when
    // the player opens the wheel halfway through a running jump.
    if (Math.hypot(lx, ly) < 0.33) neutral = true;
    const dx = Number(!!(mask & (1 << 15))) - Number(!!(mask & (1 << 14)));
    const dy = Number(!!(mask & (1 << 13))) - Number(!!(mask & (1 << 12)));
    if (Math.hypot(rx, ry) > 0.51) aim(rx, ry);
    else if (dx || dy) aim(dx, dy);
    else if (neutral && Math.hypot(lx, ly) > 0.51) aim(lx, ly);
    if (edge & 1 || (latched && edge & trigger)) close(true);
    else if (held && origin === "pad" && !(mask & trigger)) release();
    return true;
  }
  function trace(e: PointerEvent) {
    const box = ring.getBoundingClientRect();
    const dx = (e.clientX - box.x) / box.width - 0.5,
      dy = (e.clientY - box.y) / box.height - 0.5;
    const r = Math.hypot(dx, dy);
    if (r < 0.205 || r > 0.56) return false;
    aim(dx, dy);
    return true;
  }
  function down(e: PointerEvent, locked: boolean) {
    if (!active) {
      open(e.pointerType === "mouse" ? "keys" : "touch");
      held = false;
      instructions();
      return;
    }
    if (locked) return close(e.button === 0);
    if (e.button !== 0 || (e.target as Element).closest(".wheel-exit") || !trace(e)) return close();
    touchId = e.pointerId;
    root.setPointerCapture(e.pointerId);
  }
  root.addEventListener("pointermove", (e) => {
    if (active && (touchId === e.pointerId || e.pointerType === "mouse")) trace(e);
  });
  root.addEventListener("pointerup", (e) => {
    if (active && e.pointerId === touchId) close(trace(e));
  });
  root.addEventListener("pointercancel", (e) => {
    if (e.pointerId === touchId) close();
  });
  document.addEventListener("pointerlockchange", () => {
    if (active && !document.pointerLockElement) close();
  });
  document.addEventListener("mousemove", (e) => {
    if (!active || !document.pointerLockElement) return;
    x += e.movementX;
    y += e.movementY;
    const radius = Math.hypot(x, y);
    if (radius > 78) {
      x *= 78 / radius;
      y *= 78 / radius;
    }
    if (radius > 10) aim(x, y);
  });
  return {
    get active() {
      return active;
    },
    open,
    close,
    pad,
    key,
    down,
  };
}

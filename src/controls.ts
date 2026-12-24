import { unlockAudio } from "./audio";
import { pointerLook } from "./pointer";
import { shortcuts } from "./forms";
import type { formWheel } from "./wheel";
import * as T from "three";
import type { Form } from "./drip";
import type { Controls } from "./motion";

export type Device = "keys" | "touch" | "pad";
type Context =
  | "skytalk"
  | "explore"
  | "fly"
  | "skyshop"
  | "cavern"
  | "dig"
  | "ready"
  | "talk"
  | "shop"
  | "result"
  | "menu"
  | "other";
const forms: Form[] = ["air", "rock", "water", "base"];
const arrows = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const activityButtons = [
  "Enter",
  "Escape",
  "KeyP",
  "KeyE",
  "KeyB",
  null,
  null,
  null,
  null,
  "Enter",
  null,
  null,
  "ArrowUp",
  "ArrowDown",
];
const digButtons = ["Space", "Escape", "KeyF", "KeyJ", null, null, null, null, null, "Enter"];
const normalButtons = [
  "Space",
  "KeyC",
  "KeyX",
  "KeyE",
  "KeyQ",
  "KeyF",
  null,
  "ShiftRight",
  "KeyM",
  "KeyM",
  null,
  null,
  ...arrows,
];
const menuButtons = [
  "Enter",
  "Escape",
  null,
  null,
  "BracketLeft",
  "BracketRight",
  null,
  null,
  "Escape",
  "Escape",
  null,
  null,
  ...arrows,
];
const buttons = ["Space", "KeyC", "KeyX", "KeyE", "KeyQ"];
const neutral = () => 0;
const stickScale = (x: number, y: number) => {
  const r = Math.hypot(x, y);
  return r < 0.17 ? 0 : Math.min(1, (r - 0.17) / 0.81) / r;
};

// Buffer press edges until the next logic step. A quick tap still registers on
// a high-refresh display when no fixed step ran in the last rendered frame.
export function createControls(canvas: HTMLCanvasElement) {
  const keys = new Set<string>(),
    taps = new Set<string>();
  const touch = new Map<number, string>();
  const stick = new T.Vector2();
  const pad = document.querySelector<HTMLElement>("#pad")!;
  const knob = pad.querySelector("i")!;
  const mainButton = document.querySelector("button")!;
  let look = -1,
    padId = -1,
    moveX = 0,
    moveY = 0,
    camX = 0,
    camY = 0;
  let device: Device = matchMedia("(pointer:coarse)").matches ? "touch" : "keys";
  let readPads = typeof navigator.getGamepads === "function";
  let context: Context = "explore";
  let oldMask = 0,
    mask = 0,
    muted = 0;
  let wheel: ReturnType<typeof formWheel> | undefined;
  const roaming = () => context === "explore" || context === "cavern";
  let pendingForm: Form | null = null,
    shopBuy = -1;
  let mouseYaw = 0,
    mousePitch = 0,
    lastX = 0,
    lastY = 0;
  const mouse = pointerLook(
    canvas,
    (x, y, isMouse) => {
      device = isMouse ? "keys" : "touch";
      if (wheel?.active) return;
      mouseYaw += x;
      mousePitch += y;
    },
    () => {
      mouseYaw = mousePitch = 0;
      look = -1;
    },
  );
  const input: Controls = {
    jump: false,
    held: false,
    run: false,
    action: false,
    actionHeld: false,
    down: false,
    downHeld: false,
    pulse: false,
  };
  function down(code: string) {
    taps.add(code);
    const index = arrows.indexOf(code);
    if (index >= 0) pendingForm = forms[index];
    if (code.startsWith("Digit")) {
      shopBuy = Number(code.slice(5)) - 1;
      if (roaming() && shortcuts[shopBuy]) pendingForm = shortcuts[shopBuy];
    }
  }
  function release() {
    wheel?.close();
    keys.clear();
    taps.clear();
    touch.clear();
    stick.set(0, 0);
    moveX = moveY = camX = camY = mousePitch = mouseYaw = 0;
    look = padId = -1;
    knob.style.transform = "";
    pendingForm = null;
    shopBuy = -1;
    muted = mask;
    context = "explore";
  }
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    device = "keys";
    if (
      context === "menu" ||
      context === "talk" ||
      context === "shop" ||
      context === "ready" ||
      context === "result" ||
      context === "dig"
    )
      return;
    if (wheel && roaming() && (e.code === "Tab" || wheel.active)) {
      e.preventDefault();
      if (!e.repeat) wheel.key(e.code, true);
      return;
    }
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (e.repeat) return;
    if (context === "skytalk") {
      if (e.code === "KeyE" || e.code === "Escape" || e.code === "Space" || e.code === "Enter") down("KeyE");
      return;
    }
    if (context === "skyshop" && !(e.code.startsWith("Digit") || e.code === "Escape" || e.code === "KeyE")) return;
    keys.add(e.code);
    down(e.code);
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (wheel?.active) wheel.key(e.code, false);
  });
  window.addEventListener("blur", release);
  function steer(e: PointerEvent) {
    const b = pad.getBoundingClientRect();
    stick
      .set(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2)
      .divideScalar(34)
      .clampLength(0, 1);
    knob.style.transform = "translate(" + stick.x * 34 + "px," + stick.y * 34 + "px)";
  }
  window.addEventListener("pointerdown", (e) => {
    const el = e.target as Element;
    if (el.closest("#shop, #journal, #adventure [data-panel], #adventure [data-map]") || context === "menu")
      return;
    device = e.pointerType === "touch" ? "touch" : "keys";
    if (wheel && roaming() && (wheel.active || el.closest(".wheel-key"))) {
      e.preventDefault();
      wheel.down(e, mouse.locked);
      return;
    }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (mouse.locked) {
      if (e.pointerType === "mouse" && roaming()) down("KeyF");
      return;
    }
    if (context === "explore" || context === "cavern" || context === "fly") mouse.click(e);
    if (e.pointerType !== "mouse") el.setPointerCapture(e.pointerId);
    const button = el.closest("button");
    if (button) {
      const code =
        button === mainButton
          ? "Space"
          : button.id === "talk"
            ? "KeyE"
            : button.id === "skip"
              ? "Enter"
              : button.dataset.key;
      if (code) {
        down(code);
        touch.set(e.pointerId, code);
      }
    } else if (pad.contains(el)) {
      padId = e.pointerId;
      steer(e);
    } else if (context === "explore" || context === "cavern") {
      look = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });
  window.addEventListener("pointermove", (e) => {
    if (wheel?.active) return;
    if (e.pointerId === padId) steer(e);
    if (e.pointerId === look && !mouse.locked) {
      mouse.drag(e.clientX - lastX, e.clientY - lastY, e.pointerType === "mouse");
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });
  function up(e: PointerEvent) {
    touch.delete(e.pointerId);
    if (e.pointerId === look) look = -1;
    if (e.pointerId === padId) {
      padId = -1;
      stick.set(0, 0);
      knob.style.transform = "";
    }
  }
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  const pressed = (i: number) => (mask & ~oldMask & ~muted & (1 << i)) !== 0;
  const held = (i: number) => (mask & ~muted & (1 << i)) !== 0;
  const key = (s: string) => Number(keys.has(s));
  function holding(code: string) {
    if (keys.has(code)) return true;
    for (const v of touch.values()) if (v === code) return true;
    return false;
  }
  let activity: (code: string, down: boolean) => void = neutral;
  let menus: (code: string) => void = neutral;
  let scroll: (dy: number) => void = neutral;
  let menuDir = 0,
    menuRepeat = 0;
  function poll(ctx: Context, dt = 1 / 60) {
    const changed = context !== ctx;
    context = ctx;
    const reading =
      ctx === "menu" ||
      ctx === "skyshop" ||
      ctx === "talk" ||
      ctx === "shop" ||
      ctx === "result" ||
      ctx === "ready" ||
      ctx === "skytalk";
    if (!roaming()) wheel?.close();
    mouse.suspend(reading);
    if (changed && reading) {
      keys.clear();
      touch.clear();
      stick.set(0, 0);
      padId = look = -1;
      knob.style.transform = "";
      // Opening a panel with a deflected stick must not move its selection.
      menuDir = 2;
      menuRepeat = 0;
    }
    if (!readPads) return;
    let pads: (Gamepad | null)[];
    try {
      pads = navigator.getGamepads();
    } catch {
      readPads = false;
      pads = [];
    }
    let gp: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++)
      if (pads[i]?.connected && pads[i]!.mapping === "standard") {
        gp = pads[i];
        break;
      }
    oldMask = mask;
    mask = 0;
    moveX = moveY = camX = camY = 0;
    if (gp) {
      for (let i = 0; i < Math.min(17, gp.buttons.length); i++) if (gp.buttons[i].pressed) mask |= 1 << i;
      const x = gp.axes[0] || 0,
        y = gp.axes[1] || 0,
        rx = gp.axes[2] || 0,
        ry = gp.axes[3] || 0;
      const a = stickScale(x, y),
        b = stickScale(rx, ry);
      moveX = x * a;
      moveY = -y * a;
      camX = rx * b;
      camY = ry * b;
      if (mask || a || b) {
        if (device !== "pad") unlockAudio();
        device = "pad";
      }
    } else if (device === "pad") device = "keys";
    muted &= mask;
    if (roaming() && wheel?.pad(mask & ~muted, oldMask, moveX, -moveY, camX, camY, !!gp)) return;
    if (ctx === "menu") {
      if (camY) scroll(camY * dt * 580);
      const dir = Math.abs(moveY) > 0.55 ? -Math.sign(moveY) : 0;
      if (!dir) menuDir = 0;
      else if (menuDir !== 2 && (dir !== menuDir || (menuRepeat -= dt) <= 0)) {
        menus(dir > 0 ? "ArrowDown" : "ArrowUp");
        menuRepeat = dir === menuDir ? 0.14 : 0.36;
        menuDir = dir;
      }
      for (let i = 0; i < menuButtons.length; i++)
        if (pressed(i) && menuButtons[i]) {
          menus(menuButtons[i]!);
          break;
        }
    } else if (!oldMask && !mask) return;
    else if (ctx === "cavern" || ctx === "explore") {
      for (let i = 0; i < normalButtons.length; i++)
        if (pressed(i) && normalButtons[i]) {
          down(normalButtons[i]!);
        }
    } else if (ctx === "skytalk") {
      if (pressed(0) || pressed(1) || pressed(3)) down("KeyE");
    } else if (ctx === "skyshop") {
      if (pressed(1) || pressed(3)) down("Escape");
      for (let i = 12; i <= 15; i++) if (pressed(i)) shopBuy = i - 12;
    } else if (ctx === "fly") {
      if (pressed(0)) down("Space");
      if (pressed(9) || pressed(1)) down("Enter");
    } else if (ctx !== "other") {
      const codes = ctx === "dig" ? digButtons : activityButtons;
      for (let i = 0; i < codes.length; i++)
        if (codes[i]) {
          if (pressed(i)) activity(codes[i]!, true);
          else if ((oldMask & ~mask & (1 << i)) !== 0) activity(codes[i]!, false);
        }
    }
  }
  // @frame-begin
  function sample() {
    input.jump = taps.has("Space");
    input.held = holding(buttons[0]) || held(0);
    input.down = taps.has("KeyC");
    input.downHeld = holding(buttons[1]) || held(1);
    input.action = taps.has("KeyX");
    input.actionHeld = holding(buttons[2]) || held(2);
    input.pulse = taps.has("KeyQ");
    input.run = keys.has("ShiftLeft") || keys.has("ShiftRight") || stick.lengthSq() > 0.9 || held(7);
    return input;
  }
  function flush() {
    taps.clear();
    pendingForm = null;
    mouseYaw = mousePitch = 0;
    shopBuy = -1;
  }
  // @frame-end
  return {
    sample,
    poll,
    release,
    leaveTitle() {
      release();
      // Ignore a held menu button until released. The next poll drops any
      // unpressed bits, so the first fresh input still works.
      muted |= (1 << 0) | (1 << 1) | (1 << 9) | (1 << 12) | (1 << 13);
    },
    flush,
    taps,
    mouse,
    attachWheel(value: ReturnType<typeof formWheel>) {
      wheel = value;
    },
    onActivity(cb: typeof activity) {
      activity = cb;
    },
    onMenu(cb: typeof menus, move: typeof scroll) {
      menus = cb;
      scroll = move;
    },
    get x() {
      return key("KeyD") - key("KeyA") + stick.x + moveX;
    },
    get y() {
      return key("KeyW") - key("KeyS") - stick.y + moveY;
    },
    get yaw() {
      return mouseYaw - camX * 0.048;
    },
    get pitch() {
      return mousePitch + camY * 0.033;
    },
    get talk() {
      return taps.has("KeyE");
    },
    get buy() {
      return shopBuy;
    },
    get skip() {
      return taps.has("Escape") || taps.has("Enter");
    },
    get device() {
      return device;
    },
    get choice() {
      return pendingForm;
    },
  };
}

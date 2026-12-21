// Pointer Lock requires a real user gesture. Only the WebGL playfield can
// request it. A browser denial leaves drag-look and every other device working.
export function pointerLook(
  canvas: HTMLCanvasElement,
  move: (x: number, y: number, mouse: boolean) => void,
  reset: () => void,
) {
  let suspended = false,
    wanted = false,
    pending = false,
    blocked = false;
  let sensitivity = 1,
    invert = false;
  const available =
    typeof canvas.requestPointerLock === "function" && typeof document.exitPointerLock === "function";
  const locked = () => document.pointerLockElement === canvas;
  function stop(remember = false) {
    if (!remember) wanted = false;
    reset();
    if (locked()) document.exitPointerLock();
  }
  function denied(error?: DOMException) {
    pending = false;
    if (locked()) return;
    wanted = false;
    // Escape can impose a brief cooldown. Let the player click again.
    if (error?.name === "SecurityError" || error?.name === "NotSupportedError") blocked = true;
  }
  function capture() {
    if (suspended || !available || pending || locked() || document.hidden) return;
    wanted = pending = true;
    try {
      // Older engines signal completion only through the document events.
      const request = canvas.requestPointerLock();
      request?.catch(denied);
    } catch (err) {
      denied(err as DOMException);
    }
  }
  document.addEventListener("pointerlockerror", () => denied());
  document.addEventListener("pointerlockchange", () => {
    pending = false;
    if (locked()) {
      blocked = false;
      if (suspended || !wanted || document.hidden) {
        stop(suspended);
        return;
      }
    } else if (!suspended) wanted = false;
    reset();
    document.body.classList.toggle("mouse-look", locked());
  });
  // Keep the original drag sensitivity whether or not the browser allows
  // capture. A user who changes this setting gets the same turn on fallback.
  function rotate(x: number, y: number, mouse: boolean) {
    const speed = mouse ? sensitivity : 1;
    move(-x * 0.006 * speed, y * 0.005 * speed * (mouse && invert ? -1 : 1), mouse);
  }
  document.addEventListener("mousemove", (e) => {
    if (!locked() || suspended || !(e.movementX || e.movementY)) return;
    rotate(e.movementX, e.movementY, true);
  });
  // This document is the game. Secondary clicks must never cover play with
  // a browser context menu, including clicks made before the first lock.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.code !== "Escape" || suspended || (!locked() && !pending)) return;
      stop();
      event.stopImmediatePropagation();
    },
    true,
  );
  window.addEventListener("contextmenu", (event) => event.preventDefault(), true);
  window.addEventListener("blur", () => stop());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  canvas.addEventListener("webglcontextlost", () => stop());
  return {
    get locked() {
      return locked();
    },
    get available() {
      return available && !blocked;
    },
    click(e: PointerEvent) {
      if (e.target === canvas && e.pointerType === "mouse" && e.button === 0) capture();
    },
    drag(x: number, y: number, mouse: boolean) {
      if (suspended || locked()) return;
      rotate(x, y, mouse);
    },
    suspend(value: boolean) {
      if (suspended === value) return;
      suspended = value;
      if (value) stop(true);
      else if (wanted) capture();
    },
    settings(speed: number, reverse: boolean) {
      sensitivity = speed;
      invert = reverse;
    },
  };
}

import { unlockAudio, playGem, prepareTale } from "./audio";
import { startOver, type Progress } from "./progress";
import type { Film } from "./genesis";
import type { Vista } from "./vista";
import { scoreStage } from "./score";
import logo from "./logo.webp?url";
import "./title.css";

export function title(
  progress: Progress,
  apply: () => void,
  begin: (caption: HTMLElement) => Promise<() => Film>,
  release: () => void,
  // The live view behind the menu.
  view: Vista,
) {
  const root = document.createElement("section");
  root.id = "title";
  root.setAttribute("aria-label", "Pass the Planet");
  document.body.classList.add("opening");
  document.body.append(root);
  const data = progress.data;
  let returning = !!(data.found.length || data.visits.length > 1 || data.met.length);
  try {
    returning ||= localStorage.getItem("planet.intro") === "seen";
  } catch {}
  let movie: Film | undefined;
  // The opening has been asked for. The film itself may still be loading.
  let telling = false;
  let selected = 0,
    options = false,
    // Starting over clears the save, so it asks first.
    asking = false,
    done = false,
    elapsed = 0,
    held = "",
    previous = performance.now();
  const events = new AbortController();
  view.open();
  // Let the title settle, then fetch the film quietly behind it.
  const early = setTimeout(() => {
    void import("./genesis").catch(() => {});
    void prepareTale();
  }, 1500);
  // Some browsers let a page they know play at once. Everywhere else the theme
  // waits for the first press of any kind.
  scoreStage("title");
  try {
    const probe = new AudioContext();
    setTimeout(() => {
      if (probe.state === "running" && !done) unlockAudio();
      void probe.close().catch(() => {});
    }, 500);
  } catch {}
  function buttons() {
    return Array.from(root.querySelectorAll("button"));
  }
  function select(i: number) {
    const all = buttons();
    selected = (i + all.length) % all.length;
    all.forEach((b, j) => b.classList.toggle("chosen", selected === j));
    all[selected]?.focus({ preventScroll: true });
  }
  function finish() {
    try {
      localStorage.setItem("planet.intro", "seen");
    } catch {}
    clearTimeout(early);
    movie?.close();
    movie = undefined;
    view.close();
    events.abort();
    root.remove();
    document.body.classList.remove("opening");
    release();
    done = true;
    scoreStage("");
  }
  function choose(id: string) {
    unlockAudio();
    if (id === "play" || id === "skip") {
      playGem(2);
      finish();
      return;
    }
    if (id === "story") {
      telling = true;
      view.close();
      scoreStage("film");
      root.className = "story waiting";
      root.innerHTML = '<p aria-live="polite"></p><button data-do="skip">Skip intro</button>';
      begin(root.querySelector("p")!).then(
        (open) => {
          if (done) return;
          movie = open();
          previous = performance.now();
        },
        // Without its film the game simply begins.
        () => {
          if (!done) finish();
        },
      );
      select(0);
      return;
    }
    if (id === "options" || id === "back" || id === "again") {
      options = id === "options";
      asking = id === "again";
      menu(asking ? 1 : 0);
      return;
    }
    if (id === "wipe") {
      startOver();
      return;
    }
    if (id === "volume") data.volume = ((Math.round(data.volume * 10) + 1) % 11) / 10;
    if (id === "motion") data.reduced = !data.reduced;
    if (id === "detail") data.detail = !data.detail;
    progress.save();
    apply();
    playGem(1);
    menu(selected);
  }
  function menu(index = 0) {
    root.className = (options ? "options " : asking ? "asking " : "") + (data.reduced ? "still" : "");
    const items = options
      ? [
          ["volume", "Volume · " + Math.round(data.volume * 100) + "%"],
          ["motion", "Reduce motion · " + (data.reduced ? "On" : "Off")],
          ["detail", "Graphics · " + (data.detail ? "Full" : "Light")],
          ["back", "Back"],
        ]
      : asking
        ? [
            ["wipe", "Yes, start again"],
            ["back", "Keep my journey"],
          ]
        : [
            ...(returning ? [["play", "Continue"]] : []),
            ["story", returning ? "Replay intro" : "New game"],
            ...(returning ? [["again", "Start from the beginning"]] : []),
            ["options", "Settings"],
          ];
    const question = asking
      ? "<p>This clears every gem, power and mended rift on this device. Your settings stay.</p>"
      : "";
    root.innerHTML = `<h1><img src="${logo}" alt="Pass the Planet"><i>✦</i><i>✦</i><i>✦</i></h1><nav aria-label="${options ? "Settings" : asking ? "Start from the beginning" : "Main menu"}">${question}${items.map(([id, label]) => `<button data-do="${id}">${label}</button>`).join("")}</nav>`;
    buttons().forEach(
      (b, i) =>
        (b.onpointerenter = (e) => {
          if (e.pointerType === "mouse") select(i);
        }),
    );
    select(index);
  }
  function command(key: string) {
    if (key === "Escape") {
      if (telling) finish();
      else if (options || asking) choose("back");
      return;
    }
    if (key === "Enter" || key === "Space") {
      buttons()[selected]?.click();
      return;
    }
    if (!telling) select(selected + (key === "ArrowUp" ? -1 : 1));
  }
  root.onclick = (e) => {
    const id = (e.target as HTMLElement).closest("button")?.dataset.do;
    if (id) choose(id);
  };
  root.oncontextmenu = (e) => e.preventDefault();
  root.onpointerdown = (e) => {
    unlockAudio();
    e.stopPropagation();
  };
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      unlockAudio();
      e.stopImmediatePropagation();
      if (["ArrowDown", "ArrowUp", "Enter", "Space", "Escape", "Tab"].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) command(e.code === "Tab" && e.shiftKey ? "ArrowUp" : e.code);
      }
    },
    { capture: true, signal: events.signal },
  );
  menu();
  return () => {
    if (done) return false;
    let key = "";
    try {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find(
        (p) => p?.connected && p.mapping === "standard",
      );
      if (pad) {
        const pressed = (n: number) => pad.buttons[n]?.pressed;
        key =
          pressed(0) || pressed(9)
            ? "Enter"
            : pressed(1)
              ? "Escape"
              : pressed(12) || pad.axes[1] < -0.6
                ? "ArrowUp"
                : pressed(13) || pad.axes[1] > 0.6
                  ? "ArrowDown"
                  : "";
      }
    } catch {}
    if (key && key !== held) command(key);
    held = key;
    const now = performance.now(),
      dt = Math.min(0.25, (now - previous) / 1000);
    previous = now;
    if (!telling) view.draw(Math.min(0.05, dt), data.reduced);
    else if (movie) {
      elapsed += dt;
      if (elapsed >= movie.length) finish();
      else {
        movie.draw(elapsed);
        root.classList.remove("waiting");
      }
    }
    return true;
  };
}

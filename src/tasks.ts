// The small card that says what the next bridge is waiting for: a lamp for
// every thread of light, and the next thing that would light one.
import "./tasks.css";

export function taskCard() {
  const box = document.createElement("div");
  box.id = "spans";
  const name = document.createElement("b"),
    lamps = document.createElement("span"),
    words = document.createElement("small");
  box.append(name, lamps, words);
  document.querySelector("#adventure")!.append(box);
  let shown = "";
  return {
    // Only touches the page when something has changed.
    show(title: string, lit: number, total: number, next: string) {
      const key = title + lit + total + next;
      if (key === shown) return;
      shown = key;
      box.classList.toggle("on", !!title);
      if (!title) return;
      name.textContent = title;
      words.textContent = next;
      lamps.setAttribute("aria-label", lit + " of " + total + " threads of light");
      lamps.replaceChildren(
        ...Array.from({ length: total }, (_, i) => {
          const lamp = document.createElement("i");
          if (i < lit) lamp.className = "lit";
          return lamp;
        }),
      );
    },
  };
}

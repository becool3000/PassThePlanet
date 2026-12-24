import type { Progress } from "./progress";

// Local file operations are opt-in and run while the Journal has paused play.
// Never display the supplied filename, strings or markup inside the Journal.
export function backups(progress: Progress, preview: () => void, restored: () => void) {
  let review: ReturnType<Progress["review"]> | undefined;
  let message = "";
  let generation = 0;
  function clear() {
    generation++;
    review = undefined;
    message = "";
  }
  function download() {
    const file = new Blob([progress.backup()], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "Caelumbra-" + progress.found.size + "-finds.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
  }
  function choose() {
    const ticket = ++generation;
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = ".json,application/json";
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      try {
        if (file.size > 65536) throw Error("Invalid file size");
        const text = await file.text();
        if (ticket !== generation) return;
        review = progress.review(text);
        const { finds, unlocks, wallet } = review;
        message =
          wallet < 0
            ? `These two saves spent the same gems on different things. Collect ${-wallet} more gem value, then try again.`
            : `New finds · ${finds} &nbsp; New unlocks · ${unlocks} &nbsp; Balance after combining · ${wallet}`;
      } catch {
        if (ticket !== generation) return;
        review = undefined;
        message = "That file doesn’t match this version of Caelumbra’s adventure. Your progress is unchanged.";
      }
      preview();
    };
    picker.click();
  }
  function confirm() {
    if (review?.apply()) {
      restored();
      message = progress.saved
        ? "Your adventures are combined and saved."
        : "Combined for this session. Download a fresh backup to keep it.";
    } else message = "Your adventure is unchanged. Try choosing the file again.";
    review = undefined;
    preview();
  }
  function panel() {
    return `<div class="discovery"><h2>${review ? "Combine adventures?" : "Adventure backup"}</h2>
      <p>${message}</p>
      ${
        review && review.wallet >= 0
          ? `<p>You keep everything you have found and bought. Each gem counts once.</p>
        <button data-id="cancel">Go back</button> <button data-id="confirm" class="primary">Combine</button>`
          : '<button data-id="cancel" class="primary">Back to Settings</button>'
      }</div>`;
  }
  return { clear, panel, download, choose, confirm };
}

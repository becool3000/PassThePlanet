// Run after npm run build. This optional local playtest export is separate
// from the Pages build. The bundle retains the project's existing music.
import { readFileSync, writeFileSync, readdirSync, renameSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { strict as assert } from "node:assert";
const root = process.env.PTP_DIST || "dist";
const target = process.argv[2] || join(root, "Play-Drip.html");
assert.ok(
  extname(target) === ".html" && resolve(target) !== resolve(root, "index.html"),
  "Choose a separate HTML file",
);
const types = {
  ".mp3": "audio/mpeg",
  ".ttf": "font/ttf",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};
const files = (path) =>
  readdirSync(join(root, path))
    .sort()
    .map((name) => path + "/" + name);
const read = (path) => readFileSync(join(root, path), "utf8");
function asset(path) {
  const type = types[extname(path)];
  assert.ok(type, "Unsupported resource " + path);
  return "data:" + type + ";base64," + readFileSync(join(root, path)).toString("base64");
}
let html = read("index.html");
function inline(pattern, convert) {
  const match = html.match(pattern);
  assert.ok(match, "Missing built asset " + pattern);
  html = html.replace(pattern, () => convert(match[1]));
}

inline(/href="\.\/(solen\.png)"/, (path) => 'href="' + asset(path) + '"');
inline(/<link rel="stylesheet"[^>]+href="\.\/(assets\/[^"]+)"[^>]*>/, (path) => {
  let source = read(path);
  for (const image of files("assets").filter((f) => f.endsWith(".webp") || f.endsWith(".ttf"))) {
    source = source.replaceAll("." + image.slice("assets".length), asset(image));
  }
  assert.ok(!source.includes("url(./"), "Unexpected external CSS dependency");
  return "<style>" + source + "</style>";
});

const notices = ["LICENSE", "public/Nunito-OFL.txt", "CREDITS.md", "node_modules/three/LICENSE", "node_modules/simplex-noise/LICENSE"]
  .map((path) => path + "\n" + readFileSync(path, "utf8"))
  .join("\n\n")
  .replaceAll("--", "–");
inline(/<script type="module"[^>]+src="\.\/(assets\/[^"]+)"[^>]*><\/script>/, (path) => {
  let code = read(path);
  for (const track of files("music").filter((f) => f.endsWith(".mp3"))) {
    assert.ok(code.includes(track), "Missing music reference " + track);
    code = code.replaceAll(track, asset(track));
  }
  // The race loads lines using names from comm.json. Keep that lookup
  // intact, with a module-local fetch for the manifest and its clips.
  const voices = Object.fromEntries([...files("voice"), ...files("sfx")].map((path) => [path, asset(path)]));
  const local =
    "const bundledLines=" +
    JSON.stringify(voices) +
    ";\n" +
    "const fetch=(url,options)=>globalThis.fetch(bundledLines[url]??url,options);\n";
  return (
    "<!--\n" +
    notices +
    '\n-->\n<script type="module">\n' +
    local +
    code.replace(/<\/script/gi, "<\\/script") +
    "\n</script>"
  );
});
assert.ok(!html.includes("/assets/"), "Check new resources before distributing the playtest");
writeFileSync(target + ".part", html);
renameSync(target + ".part", target);
console.log("Standalone game", resolve(target), Buffer.byteLength(html), "bytes");

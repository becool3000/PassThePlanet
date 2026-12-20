// Static per-frame check: code between "// @frame-begin" and "// @frame-end" must not allocate,
// look up by name, traverse, chain array helpers, create audio nodes or touch the DOM directly.
import { readFileSync, readdirSync } from "node:fs";
const rules = [
  [/\bnew\s+[A-Z]/, "object creation"],
  [/\.clone\(/, "clone"],
  [/=>/, "closure creation"],
  [/getObjectByName|getElementById|querySelector/, "name lookup"],
  [/\.traverse\(/, "traversal"],
  [/\.(map|filter|forEach|sort|reduce)\(/, "array helper chain"],
  [/create(Oscillator|Gain|BiquadFilter|BufferSource|Panner)/, "audio node creation"],
  [/\.(textContent|innerHTML|innerText)\s*=|\.style\./, "unchecked DOM write"],
  [/getBoundingClientRect|offsetWidth|offsetHeight/, "DOM read"],
];
let fails = 0, regions = 0, lines = 0;
for (const f of readdirSync("src")) {
  if (!f.endsWith(".ts")) continue;
  const src = readFileSync("src/" + f, "utf8").split("\n");
  let on = false;
  src.forEach((l, i) => {
    if (l.includes("@frame-begin")) { on = true; regions++; return; }
    if (l.includes("@frame-end")) { on = false; return; }
    if (!on || l.trim().startsWith("//")) return;
    lines++;
    for (const [re, why] of rules)
      if (re.test(l)) { fails++; console.log(`FAIL src/${f}:${i + 1} ${why}: ${l.trim()}`); }
  });
  if (on) { fails++; console.log(`FAIL src/${f}: unclosed @frame-begin`); }
}
console.log(`static-frame: ${regions} regions, ${lines} lines, ${fails ? "FAIL " + fails : "PASS"}`);
process.exit(fails ? 1 : 0);

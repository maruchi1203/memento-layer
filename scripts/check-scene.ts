// Checks what buildScene hands to the themes. Usage: npm run test:ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseData } from "../src/lib/data.ts";
import { buildScene } from "../src/lib/scene.ts";
import { DEFAULT_SHORTCUT, platformOf, shortcutFrom, shortcutLabel } from "../src/lib/shortcut.ts";
import { fillSvg, svgName } from "../src/lib/svgTheme.ts";

const now = new Date(2026, 11, 14, 17);
const scene = (json: object) => buildScene(parseData(JSON.stringify(json)), now, "windows");
const profile = { birthDate: "1998-03-02", targetAge: 80 };
const memo = (id: string, start?: string, end?: string) => ({ id, title: id, color: "#000", start, end });

// The time left, in each unit. A file without a unit counts weeks.
const counting = { state: "counting", targetAge: 80 };
assert.deepEqual(scene({ profile }).life, { ...counting, count: 2672, unit: "주" });
assert.deepEqual(scene({ profile, unit: "day" }).life, { ...counting, count: 18705, unit: "일" });
assert.deepEqual(scene({ profile, unit: "hour" }).life, { ...counting, count: 18705 * 24 + 7, unit: "시간" });
assert.equal(scene({ profile }).percent, 35.9);

// States without a number
assert.deepEqual([scene({}).life, scene({}).percent], [{ state: "setup" }, 0]);
const past = scene({ profile: { ...profile, targetAge: 20 } });
assert.deepEqual([past.life, past.percent], [{ state: "done", targetAge: 20 }, 100]);

// Nearest deadline first, no deadline last in file order, finished ones gone
const memos = [memo("none 1"), memo("later", "2026-12-01", "2026-12-20"), memo("over", "2026-12-01", "2026-12-13"), memo("none 2"), memo("today", "2026-12-01", "2026-12-14")];
assert.deepEqual(scene({ memos }).memos.map((m) => [m.id, m.dDay]), [["today", "D-day"], ["later", "D-6"], ["none 1", null], ["none 2", null]]);

console.log("scene: ok");

// Themes from a folder: one SVG with {{names}} in it
const starter = readFileSync("src-tauri/memento-core/src/starter-theme.svg", "utf8");
const fill = (svg: string, json: object) => fillSvg(svg, scene(json));
assert.equal(svgName("x.svg", starter), "시작용 틀");
assert.equal(svgName("night.SVG", "<svg/>"), "night");
assert.equal(fill("{{count}}{{unit}} {{ percent }} {{share}}", { profile }), "2,672주 35.9 0.359");
assert.equal(fill("{{count}}|{{message}}", { profile: { ...profile, targetAge: 20 } }), "|20세를 지났어요");
assert.equal(fill("{{hourAngle}} {{minuteAngle}}", {}), "150 0");
// Free text can't break the picture, a typo stays visible, and built-in object names aren't values.
assert.equal(fill("{{memo1}}|{{memo2}}|{{memo2Color}}", { memos: [memo("<b> & \"c\"")] }), "&#60;b&#62; &#38; &#34;c&#34;||none");
assert.equal(fill("{{cuont}} {{constructor}}", {}), "{{cuont}} {{constructor}}");
assert.equal([...fill("{{memo1}}", { memos: [memo("가".repeat(40))] })].length, 24);
assert.equal(fill("{{memoMore}}", { memos: Array.from({ length: 7 }, (_, i) => memo(`m${i}`)) }), "외 2개");
// Every name the starter uses exists.
assert.doesNotMatch(fill(starter, { profile }), /\{\{/);

console.log("svg themes: ok");

// The shortcut: what is recorded, and how each system writes it
const press = (code: string, mods = "") =>
  shortcutFrom({ code, ctrlKey: mods.includes("c"), altKey: mods.includes("a"), shiftKey: mods.includes("s"), metaKey: mods.includes("m") });
assert.equal(press("KeyM", "ca"), DEFAULT_SHORTCUT);
assert.equal(press("F5", "sm"), "Shift+Super+F5");
assert.equal(press("ControlLeft", "c"), null);
assert.equal(press("KeyM"), null);
assert.equal(press("KeyM", "s"), null);
assert.equal(shortcutLabel(DEFAULT_SHORTCUT, "windows"), "Ctrl+Alt+M");
assert.equal(shortcutLabel(DEFAULT_SHORTCUT, "mac"), "⌃⌥M");
assert.equal(shortcutLabel("Shift+Super+Digit1", "windows"), "Shift+Win+1");
assert.equal(shortcutLabel("Shift+Super+Digit1", "linux"), "Shift+Super+1");
assert.equal(platformOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15"), "mac");
assert.equal(platformOf("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15"), "linux");
assert.equal(platformOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/140"), "windows");
assert.equal(scene({ shortcut: "Ctrl+KeyK" }).shortcut, "Ctrl+K");

console.log("shortcut: ok");

// Autostart is on unless the user turned it off, also in files from before it existed
assert.equal(parseData("{}").autostart, true);
assert.equal(parseData('{"autostart":false}').autostart, false);

console.log("autostart: ok");

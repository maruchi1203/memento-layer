// Dev helper: writes a profile into data.json before the settings panel exists.
// Usage: node scripts/seed-data.mjs 1998-03-02 80
// Keeps existing memos; only the profile is replaced.
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";

const [birthDate, age = "80"] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate ?? "")) {
  console.error("usage: node scripts/seed-data.mjs YYYY-MM-DD [targetAge]");
  process.exit(1);
}

// Same path Tauri uses: %APPDATA%\<identifier>\data.json (see src-tauri/memento-core/src/data.rs).
const dir = process.env.MEMENTO_DATA ? null : join(process.env.APPDATA, "com.mementolayer.app");
const file = process.env.MEMENTO_DATA ?? join(dir, "data.json");
if (dir) mkdirSync(dir, { recursive: true });

let data = { version: 1, profile: null, memos: [] };
try {
  data = JSON.parse(readFileSync(file, "utf8"));
} catch {}
data.profile = { birthDate, targetAge: Number(age) };

writeFileSync(file + ".tmp", JSON.stringify(data, null, 2));
renameSync(file + ".tmp", file);
console.log(`wrote ${file}`);

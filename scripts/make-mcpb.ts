// Packs the release exe into memento-layer.mcpb, which Claude Desktop installs on double-click.
// Usage: npm run mcpb (builds the exe first, so the file never holds an old one)
// Format: https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tauri = join(import.meta.dirname, "..", "src-tauri");
const { version } = JSON.parse(readFileSync(join(tauri, "tauri.conf.json"), "utf8"));
const out = join(tauri, "target", "release", "memento-layer.mcpb");

const manifest = {
  manifest_version: "0.3",
  name: "memento-layer",
  display_name: "Memento Layer",
  version,
  description: "남은 시간을 묻고, 바탕화면에 메모를 추가하거나 지워요.",
  long_description:
    "Memento Layer 바탕화면 앱과 함께 쓰는 확장이에요. **앱을 먼저 실행해서 생년월일을 저장해야 해요.** 메모 제목과 남은 시간은 답변을 만들기 위해 AI에게 전달돼요.",
  author: { name: "maruchi1203", url: "https://github.com/maruchi1203" },
  repository: { type: "git", url: "https://github.com/maruchi1203/memento-layer" },
  icon: "icon.png",
  server: {
    type: "binary",
    entry_point: "server/memento-layer.exe",
    mcp_config: { command: "${__dirname}/server/memento-layer.exe", args: ["--mcp"], env: {} },
  },
  // Shown before installing. What the AI reads comes from src-tauri/src/mcp.rs.
  tools: [
    { name: "get_remaining_time", description: "남은 개월, 주, 일을 알려줘요." },
    { name: "list_memos", description: "메모 목록을 보여줘요." },
    { name: "add_memo", description: "메모를 추가해요. 기한은 선택이에요." },
    { name: "delete_memo", description: "메모 하나를 지워요." },
  ],
  compatibility: { platforms: ["win32"] },
};

const stage = mkdtempSync(join(tmpdir(), "memento-mcpb-"));
try {
  mkdirSync(join(stage, "server"));
  writeFileSync(join(stage, "manifest.json"), JSON.stringify(manifest, null, 2));
  copyFileSync(join(tauri, "icons", "icon.png"), join(stage, "icon.png"));
  copyFileSync(join(tauri, "target", "release", "memento-layer.exe"), join(stage, "server", "memento-layer.exe"));
  // An .mcpb is a zip. Windows' own tar can write one; the tar that comes with Git can't.
  const tar = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
  execFileSync(tar, ["--format", "zip", "-cf", out, "-C", stage, "manifest.json", "icon.png", "server"]);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
console.log(`${out} (${(statSync(out).size / 1024 / 1024).toFixed(1)} MB)`);

# MCP server design

Status: approved by the user (2026-12-15).

## Why

Feature 3 of the app: an AI (Claude, GPT and others) can ask how much time is left
and add or remove memos during a conversation. A memo added by the AI shows up on the
wallpaper within a second, because the app already polls `data.json` and reloads on change.

The app will later ship as an installer that starts with Windows. Someone who installs it
must be able to connect an AI without installing Node or cloning the repo.

## Approaches

| | Chosen? | Trade-off |
|---|---|---|
| **B. Same exe, `memento-layer.exe --mcp`** | **Yes** | Installer stays a few MB and needs no runtime. Cost: the time and memo math exists twice (TS for the screen, Rust for MCP). Shared fixtures keep them equal. |
| A'. Node script packed as its own exe | No | Reuses the TS as is, but adds ~70-100 MB of Node runtime to the installer and an extra packaging step. |
| A. `node mcp/server.ts` | No | Fine for a developer, but an installer user has no Node. |
| HTTP server inside the running app | No | Needs the wallpaper app running, and Claude Desktop's local config only launches stdio servers. |

## How it works

- Autostart is for the wallpaper app only. The MCP server is started by the AI client,
  on demand, from the command in its config. Both are the same installed exe.
- `main.rs` checks the arguments first. With `--mcp` it runs the MCP server over stdio
  and never builds the Tauri app (no windows, no tray, no watcher).
- The server reads and writes `data.json` directly, so it works whether or not the
  wallpaper app is running.

### Data file

- Path: `MEMENTO_DATA` if set, else `%APPDATA%\com.mementolayer.app\data.json`, the same
  file `store.rs` uses. The MCP side resolves it without a Tauri `AppHandle`.
- Writes go through a temp file and a rename, like `save_data`. The path and write code
  move into a function both sides call.
- Rust now needs the file's shape (serde structs mirroring `src/lib/data.ts`). `data.ts`
  stays the reference; the fixtures check that Rust reads what TS writes.

### Tools

| Tool | Input | Returns |
|---|---|---|
| `get_remaining_time` | none | weeks, months, days, end date, target age. A plain message when no profile is set or the target age has passed. |
| `list_memos` | none | each memo's id, title, start, end, and for dated memos the weeks it still occupies and its share of remaining life |
| `add_memo` | `title`, optional `deadline` ("YYYY-MM-DD") | the new memo, or the same Korean error the panel shows |
| `delete_memo` | `id` | confirmation, or an error for an unknown id |

- `add_memo` follows the panel's rules: title required, deadline optional, a deadline
  starts today, a past or nonexistent date is refused. Color: the next one after the last
  memo's color in `MEMO_COLORS`.
- Profile editing stays in the panel only.

### Keeping TS and Rust equal

- `fixtures/cases.json` lists inputs and expected outputs once: `remaining()` cases
  (including the month-boundary ones from `try-time.ts`), memo weeks and share, and
  `validateMemo` cases.
- A TS script and `cargo test` both run every case. A mismatch fails the run.

## Which AI clients work (checked 2026-12-25)

Any client that can launch a local (stdio) server works with the same command. Only the
config file differs.

- **Supported by their docs:** Claude Desktop, Claude Code, Codex, Gemini CLI, Antigravity,
  VS Code, GitHub Copilot CLI and app, Cursor, Grok Build, JetBrains, Zed, LM Studio, Jan.
- **Unclear:** ChatGPT desktop accepts stdio servers, but an open bug hides their tools from
  ordinary chats (openai/codex#38162). Gemini desktop is reported to work, but Google's help
  only describes server URLs. Perplexity on Windows is not confirmed.

Claude Desktop also installs the server from `memento-layer.mcpb` (`npm run mcpb`): a zip of the
exe and a manifest, opened with a double-click. The other clients need the config entry.

Memo titles and the remaining time are sent to the AI vendor when a tool returns them,
unless the client runs a local model.

## Rules to keep

1. stdout belongs to the protocol in `--mcp` mode. Nothing else may print to it; logs go to stderr.
2. The single-instance check that comes with autostart must skip `--mcp`, or the server
   would never start while the wallpaper runs.

## Check first (before building the tools)

1. Release builds use `windows_subsystem = "windows"` (no console). Confirm a client can
   still talk to the exe over stdio. Tested 2026-12-25: it can, all 12 checks pass on a release exe.
2. `%APPDATA%` redirection. Tested 2026-12-25 from Claude Code's shell (same MSIX package as
   Claude Desktop): a folder that Claude's process creates goes to a private copy, but writes
   inside a folder that already exists reach the real file. So the MCP side never creates the
   data folder. Confirmed the same day with a server launched by
   Claude Desktop (installed from the .mcpb): the user added and deleted a memo from a chat,
   and both reached the wallpaper.

## Dependencies (download needs the user's OK)

- `rmcp` (official Rust MCP SDK; server, stdio transport and macro features). 3.17.0 is the
  current version on crates.io as of 2026-12-25.
- `tokio` (rmcp's async runtime) and a date crate such as `chrono` for local dates.

## Not in scope

- Web chats (ChatGPT, Gemini, Grok and others in a browser). They run on the vendor's
  servers, so they can only reach a public HTTPS server with sign-in, not a local exe.
- Editing memos or the profile through MCP.
- Packaging, autostart and single instance (shell roadmap, docs/specs/2026-12-14-desktop-shell.md).
- Later: a `set_scene(svg)` tool, so an AI can draw an SVG scene on the wallpaper (for
  example, a candle that shortens as time runs out). Any current model can write the SVG;
  Qwen-SVG (Alibaba, announced, no weights or API yet) could replace it once released.
  Two conditions: show the SVG only through `<img>` so its scripts never run, and add the
  fullscreen pause from the shell roadmap first, because an animated scene runs all day.

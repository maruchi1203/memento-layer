# MCP Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `memento-layer.exe --mcp` lets an AI client read the remaining time and list, add and delete memos.

**Architecture:** A small Rust crate, `memento-core`, holds the data shape, the file access and the math, with no Tauri in it. The Tauri app and the new `mcp.rs` both use it. One fixture file is run by both the TS code and the Rust code, so the two copies of the math cannot drift apart.

**Tech Stack:** Rust 1.100 (project-local toolchain), rmcp 3.17, tokio, chrono, Node 24, `@modelcontextprotocol/sdk` 1.32 (test client only).

**Spec:** `docs/specs/2026-12-15-mcp-server.md`

## Global Constraints

- In `--mcp` mode, stdout carries only the protocol. Logs go to stderr.
- `--mcp` never builds the Tauri app: no window, tray, shortcut or watcher.
- The MCP side never creates the data folder (see Findings).
- The data file is `MEMENTO_DATA` if set, else `%APPDATA%\com.mementolayer.app\data.json`.
- Memo rules and their Korean messages match `src/panel/validate.ts` exactly.
- The profile cannot be changed through MCP.
- Run cargo through the launcher: `node scripts/with-toolchain.mjs cargo ...`
- Ask the user before the first crate download, and before every commit.
- Go one task at a time and explain it. The user must be able to explain this code.

## Findings that shaped this plan (tested 2026-12-25)

Claude Desktop is an MSIX app on this PC, and Windows redirects some of its `%APPDATA%` writes:

| Case | Where the write lands |
|---|---|
| Claude's process creates a **new folder** in `%APPDATA%` | A private copy that the wallpaper never sees |
| The folder **already exists for real**, and Claude's process does temp file + rename inside it | The real file |

So the MCP side must refuse to run its tools when the folder is missing, instead of creating it. The wallpaper app creates the folder when the profile is first saved. This was tested from Claude Code's shell, which runs in the same package. Task 5 confirms it for a server that Claude Desktop launches.

## Review Focus

1. **`data.json` is damaged.** TS falls back to empty data. If MCP did the same, `add_memo` would erase every memo. It must return an error and leave the file untouched. (Task 2)
2. **The app was never run, so there is no folder.** Return a message that says to open the app first, and create nothing. (Tasks 2, 4)
3. **A field this version does not know** (written by a newer app). It must survive an MCP write. (Task 2)
4. **The AI sends `""` as the deadline, or a date such as `2027-02-30`.** `""` means no deadline. The impossible date is refused with "없는 날짜예요." (Tasks 1, 4)
5. **The client disconnects.** The process must exit, or invisible copies pile up. (Task 4)

Known limit, not fixed here: the panel saves its whole in-memory copy, so a memo added by MCP less than a second before a panel save can be lost.

## File Structure

| File | Responsibility |
|---|---|
| `fixtures/cases.json` (new) | Inputs and expected results, shared by TS and Rust |
| `scripts/check-fixtures.ts` (new) | Runs the fixtures against the TS code |
| `src-tauri/memento-core/src/data.rs` (new) | `AppData`, `Profile`, `Memo`, and reading and writing the file |
| `src-tauri/memento-core/src/life.rs` (new) | `remaining`, memo weeks and share, `validate_memo`, colors |
| `src-tauri/memento-core/tests/fixtures.rs` (new) | Runs the fixtures against the Rust code |
| `src-tauri/src/mcp.rs` (new) | The four tools and the stdio server |
| `src-tauri/src/main.rs` | Chooses the wallpaper or MCP |
| `src-tauri/src/store.rs` | Uses `memento-core` for the path and the write |
| `scripts/try-mcp.ts` (new) | Launches the exe like an AI client and checks the tools |

`memento-core` is a separate crate for two reasons. Its tests build in seconds without Tauri. It also avoids a known Windows problem where test programs linked to Tauri fail to start.

---

### Task 1: Shared fixtures, checked by the TS code

**Files:** Create `fixtures/cases.json`, `scripts/check-fixtures.ts`. Modify `package.json`.

**Interfaces:**
- Produces: `fixtures/cases.json` with the arrays `remaining`, `memo` and `validateMemo`. `now` and `lifeEnd` are local time without an offset.

- [x] **Step 1: Write `fixtures/cases.json`.** The numbers come from the current TS code.

```json
{
  "remaining": [
    { "name": "ordinary", "birth": "1998-03-02", "targetAge": 80, "now": "2026-12-14T17:00:00", "expect": { "end": "2078-03-02", "months": 614, "weeks": 2672, "days": 18705 } },
    { "name": "Feb 29 birthday ends on Mar 1", "birth": "2000-02-29", "targetAge": 81, "now": "2026-12-14T17:00:00", "expect": { "end": "2081-03-01", "months": 650, "weeks": 2828, "days": 19800 } },
    { "name": "last hours are D-day", "birth": "1946-12-15", "targetAge": 80, "now": "2026-12-14T17:00:00", "expect": { "end": "2026-12-15", "months": 0, "weeks": 0, "days": 0 } },
    { "name": "end day has begun", "birth": "1946-12-14", "targetAge": 80, "now": "2026-12-14T17:00:00", "expect": null },
    { "name": "long past", "birth": "1930-01-01", "targetAge": 80, "now": "2026-12-14T17:00:00", "expect": null },
    { "name": "7 hours into the month", "birth": "1947-01-14", "targetAge": 80, "now": "2026-12-14T17:00:00", "expect": { "end": "2027-01-14", "months": 0, "weeks": 4, "days": 30 } },
    { "name": "one month and 7 hours", "birth": "1947-01-15", "targetAge": 80, "now": "2026-12-14T17:00:00", "expect": { "end": "2027-01-15", "months": 1, "weeks": 4, "days": 31 } }
  ],
  "memo": [
    { "name": "ahead", "start": "2027-01-01", "end": "2027-03-31", "now": "2026-12-14T17:00:00", "lifeEnd": "2078-03-02T00:00:00", "weeks": 13, "share": 0.004811472689323654 },
    { "name": "in progress", "start": "2026-12-01", "end": "2026-12-20", "now": "2026-12-14T17:00:00", "lifeEnd": "2078-03-02T00:00:00", "weeks": 1, "share": 0.00033635758152216285 },
    { "name": "ends today", "start": "2026-12-14", "end": "2026-12-14", "now": "2026-12-14T17:00:00", "lifeEnd": "2078-03-02T00:00:00", "weeks": 1, "share": 0.00001559273556725258 },
    { "name": "finished", "start": "2026-11-01", "end": "2026-11-30", "now": "2026-12-14T17:00:00", "lifeEnd": "2078-03-02T00:00:00", "weeks": 0, "share": 0 },
    { "name": "cut off at the end of life", "start": "2078-01-01", "end": "2079-01-01", "now": "2026-12-14T17:00:00", "lifeEnd": "2078-03-02T00:00:00", "weeks": 9, "share": 0.0032076484595491028 },
    { "name": "no period", "start": null, "end": null, "now": "2026-12-14T17:00:00", "lifeEnd": "2078-03-02T00:00:00", "weeks": 0, "share": 0 }
  ],
  "validateMemo": [
    { "name": "title only", "title": "운동", "end": "", "today": "2026-12-15", "expect": null },
    { "name": "blank title", "title": "   ", "end": "2027-01-01", "today": "2026-12-15", "expect": "메모 제목을 입력하세요." },
    { "name": "with deadline", "title": "자격증", "end": "2027-03-31", "today": "2026-12-15", "expect": null },
    { "name": "deadline today", "title": "마감", "end": "2026-12-15", "today": "2026-12-15", "expect": null },
    { "name": "past deadline", "title": "마감", "end": "2026-12-14", "today": "2026-12-15", "expect": "기한이 이미 지났어요." },
    { "name": "impossible date", "title": "마감", "end": "2027-02-30", "today": "2026-12-15", "expect": "없는 날짜예요." },
    { "name": "wrong format", "title": "마감", "end": "27/3/31", "today": "2026-12-15", "expect": "날짜는 YYYY-MM-DD 형식이어야 해요." }
  ]
}
```

- [x] **Step 2: Write `scripts/check-fixtures.ts`.** It calls `remaining`, `memoWeeksAhead`, `memoShare` and `validateMemo` for every case. A `null` in `remaining` means a `RangeError` is expected. Shares may differ by at most `1e-9`. It prints each mismatch by name, then `20 cases, N failed`, and exits 1 when N > 0.

- [x] **Step 3: Add the script** `"test:ts": "node scripts/check-fixtures.ts"` to `package.json`.

- [x] **Step 4: Prove that it can fail.** Change 614 to 615 and run `npm run test:ts`. Expected: `ordinary` is reported and the exit code is 1. Change it back. Expected: `20 cases, 0 failed`.

- [x] **Step 5: Commit** (ask first): `Add shared fixtures for the time and memo math`

---

### Task 2: `memento-core`: data file

**Files:** Create `src-tauri/memento-core/Cargo.toml`, `src/lib.rs`, `src/data.rs`. Modify `src-tauri/Cargo.toml`, `src-tauri/src/store.rs`, `package.json`.

**Interfaces:**
- Produces, in `memento_core::data`:
  - `struct AppData { version: u32, profile: Option<Profile>, memos: Vec<Memo>, extra }`
  - `struct Profile { birth_date: String, target_age: i32, extra }`, with camelCase JSON names
  - `struct Memo { id: String, title: String, start: Option<String>, end: Option<String>, color: String, extra }`. A missing date is left out of the JSON, not written as `null`.
  - `extra` is `#[serde(flatten)] serde_json::Map<String, Value>`, which keeps unknown fields.
  - `fn data_path() -> Result<PathBuf, String>`
  - `fn read(path: &Path) -> Result<AppData, String>`
  - `fn write_text(path: &Path, json: &str) -> Result<(), String>`

- [x] **Step 1: Get the user's OK to download** `chrono` 0.4, then create the crate.
  - Its dependencies are `serde` (derive), `serde_json`, `chrono` and `dirs` 7.
  - In `src-tauri/Cargo.toml`, add `[workspace] members = ["memento-core"]` and the dependency `memento-core = { path = "memento-core" }`.
  - Add `"test:rust": "node scripts/with-toolchain.mjs cargo test --manifest-path src-tauri/Cargo.toml -p memento-core"` to `package.json`.

- [x] **Step 2: Write failing tests in `data.rs`.** Each uses its own folder under `std::env::temp_dir()`.

```rust
#[test] fn missing_folder_is_an_error_and_is_not_created() {
    let dir = temp("no-folder"); // a path that does not exist
    let path = dir.join("data.json");
    assert!(read(&path).unwrap_err().contains("Memento Layer"));
    assert!(write_text(&path, "{}").is_err());
    assert!(!dir.exists());
}
#[test] fn missing_file_in_existing_folder_is_empty_data() // profile None, memos empty
#[test] fn damaged_file_is_an_error() // file content "{oops" -> Err, content unchanged
#[test] fn unknown_fields_survive_a_round_trip() {
    let src = r#"{"version":1,"theme":"dark","profile":{"birthDate":"1998-03-02","targetAge":80,"note":"x"},"memos":[{"id":"a","title":"t","color":"#4f8cff","pinned":true}]}"#;
    let data: AppData = serde_json::from_str(src).unwrap();
    let back = serde_json::to_value(&data).unwrap();
    assert_eq!(back, serde_json::from_str::<serde_json::Value>(src).unwrap());
}
```

- [x] **Step 3: Run `npm run test:rust`.** Expected: it does not compile, because the functions do not exist yet.

- [x] **Step 4: Implement.**
  - `data_path` uses `MEMENTO_DATA`, else `dirs::data_dir()` + `com.mementolayer.app\data.json`. It does not read the `APPDATA` variable, because some AI clients launch servers with a reduced environment.
  - `read` with no folder returns `"데이터 폴더가 없어요. Memento Layer 앱을 먼저 실행해서 생년월일을 저장해 주세요."`
  - `read` with a damaged file returns `"data.json을 읽을 수 없어요: {reason}"`.
  - `write_text` writes `data.json.<process id>.tmp`, then renames it. It never creates a folder. A comment there explains the MSIX redirect.

- [x] **Step 5: Run `npm run test:rust`.** Expected: 4 passed.

- [x] **Step 6: Switch `store.rs` to the core.**
  - `store::data_path(app)` is replaced by `memento_core::data::data_path()`, including its use in `lib.rs`.
  - `save_data` keeps its JSON check and `create_dir_all`, then calls `write_text`. Only the app may create the folder.
  - Fix the comments that still mention `mcp/server.ts` and `mcp/store.ts`.

- [x] **Step 7: Check the app.** Run `npm run app` in the user's terminal, add a memo in the panel, and confirm it appears on the wallpaper.

- [x] **Step 8: Commit** (ask first): `Move data file access into memento-core`

---

### Task 3: `memento-core`: the math

**Files:** Create `src-tauri/memento-core/src/life.rs`, `src-tauri/memento-core/tests/fixtures.rs`.

**Interfaces:**
- Consumes: `Memo` from Task 2 and `fixtures/cases.json` from Task 1.
- Produces, in `memento_core::life`:
  - `struct Remaining { end: DateTime<Local>, months: i32, weeks: i64, days: i64 }`
  - `fn parse_date(s: &str) -> Option<NaiveDate>`
  - `fn remaining(birth: NaiveDate, target_age: i32, now: DateTime<Local>) -> Option<Remaining>`. `None` replaces the TS `RangeError`.
  - `fn memo_weeks_ahead(memo: &Memo, now: DateTime<Local>, life_end: DateTime<Local>) -> i64`
  - `fn memo_share(memo: &Memo, now: DateTime<Local>, life_end: DateTime<Local>) -> f64`
  - `fn validate_memo(title: &str, end: &str, today: &str) -> Result<(), String>`
  - `fn next_color(memos: &[Memo]) -> &'static str`

- [x] **Step 1: Write `tests/fixtures.rs`.**
  - It loads the JSON with `include_str!("../../../fixtures/cases.json")`.
  - It has three tests: `remaining_matches_ts`, `memo_matches_ts` and `validate_memo_matches_ts`. Each assert message includes the case name.
  - It uses the same `1e-9` tolerance for shares.
  - A fourth test, `next_color_cycles`, checks: no memos gives `#4f8cff`, a last color of `#4f8cff` gives `#3ecf8e`, `#5ad1e6` gives `#4f8cff`, and an unknown color gives `#4f8cff`.

- [x] **Step 2: Run `npm run test:rust`.** Expected: it does not compile.

- [x] **Step 3: Implement everything except `remaining`,** which stays as `todo!()` with one `TODO(human)`. The memo end date is inclusive, as in `memoRange`.

- [x] **Step 4: Port `remaining()` to Rust.** The user wrote the TS version and asked Claude to write this one. The two traps:
  - `with_year()` returns `None` for Feb 29 in an ordinary year, where JS rolls over to Mar 1.
  - Months are calendar months rounded down, so the day and the clock time both count.

- [x] **Step 5: Run `npm run test:rust` and `npm run test:ts`.** Expected: 8 passed, and `20 cases, 0 failed`.

- [x] **Step 6: Commit** (ask first): `Port the time and memo math to Rust, checked by shared fixtures`

---

### Task 4: The MCP server

**Files:** Create `src-tauri/src/mcp.rs`, `scripts/try-mcp.ts`. Modify `src-tauri/src/main.rs`, `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml`, `package.json`.

**Interfaces:**
- Consumes: everything Tasks 2 and 3 produce.
- Produces: `memento_layer_lib::run_mcp()` and the command `memento-layer.exe --mcp`.

- [x] **Step 1: Get the user's OK to download, then add the crates.**
  - `rmcp = { version = "3.17", features = ["transport-io"] }`. The default features already include `server` and `macros`.
  - `tokio = { version = "1", features = ["rt"] }`
  - `uuid = { version = "1", features = ["v4"] }`
  - `chrono = "0.4"`
  - In `package.json`, move `@modelcontextprotocol/sdk` and `zod` to `devDependencies`. Only the test client uses them now.

- [x] **Step 2: Write `scripts/try-mcp.ts <exe>`.** It uses the SDK's `Client` and `StdioClientTransport`, starts `<exe> --mcp`, and points `MEMENTO_DATA` at a temp folder. It never touches the real data. Checks, in order:

| # | Setup and call | Expected |
|---|---|---|
| 1 | `listTools` | exactly `add_memo`, `delete_memo`, `get_remaining_time`, `list_memos` |
| 2 | folder missing, `list_memos` | `isError`, text contains `Memento Layer`, folder still missing |
| 3 | folder exists, no file, `get_remaining_time` | not an error, text says the birth date is not set |
| 4 | profile 1998-03-02 / 80, `get_remaining_time` | `target_age` 80, `end_date` `2078-03-02`, `weeks` > 0, `today` is today |
| 5 | `add_memo {title:"운동"}` | saved without `start` and `end` |
| 6 | `add_memo {title:"자격증", deadline: today + 30 days}` | `start` is today, `end` is the deadline, the color differs from the memo in check 5 |
| 7 | `add_memo {title:"x", deadline:""}` | saved without dates |
| 8 | `add_memo {title:"x", deadline:"2027-02-30"}` | `isError`, text is `없는 날짜예요.` |
| 9 | `list_memos` | 3 memos, only the dated one has `weeks` and `percent_of_remaining_life` |
| 10 | `delete_memo` with a real id, then again | first succeeds, second is `isError` |
| 11 | file replaced by `{oops`, then `add_memo` | `isError`, file still `{oops` |
| 12 | client closes | the process exits within 3 seconds |

  It prints `12 checks, N failed` and exits 1 when N > 0. Add `"test:mcp": "node scripts/try-mcp.ts"` to `package.json`.

- [x] **Step 3: Run it against the current debug exe.** Expected: it fails at check 1, because the exe ignores `--mcp`. Close the wallpaper that opens.

- [x] **Step 4: Branch in `main.rs`.** If any argument is `--mcp`, call `run_mcp()`, else `run()`. `run_mcp` builds a current-thread tokio runtime, serves over `rmcp::transport::stdio()` and waits. Errors go to stderr with exit code 1.

- [x] **Step 5: Write the tools in `mcp.rs`** with `#[tool_router]` and `#[tool_handler(name = "memento-layer", ...)]`.
  - Every call reads the file again, because the panel may have changed it.
  - Results are JSON text. Problems the user should see use `CallToolResult::error`. `Err(McpError)` would hide the message.
  - `get_remaining_time` returns `today`, `end_date`, `target_age`, `months`, `weeks` and `days`. `today` is there so the AI can turn "3월 말" into a date.
  - `list_memos` returns `id`, `title`, `start` and `end`, plus `weeks` and `percent_of_remaining_life` (rounded to 4 decimals) for dated memos when a profile exists.
  - `add_memo` trims the title, treats a missing or empty deadline as none, runs `validate_memo`, and saves with `next_color` and a new UUID.
  - The tool descriptions are in English. The `deadline` description says `YYYY-MM-DD, inclusive`.

- [x] **Step 6: Run the checks on the debug exe.** Expected: `12 checks, 0 failed`.

- [x] **Step 7: Run the checks on a release exe.** This settles the open question about the windowless exe.
  - Build: `npm run app:build -- --no-bundle`
  - Check: `npm run test:mcp -- src-tauri/target/release/memento-layer.exe`
  - Expected: `12 checks, 0 failed`. If only release fails, stop and bring it to the user.

- [x] **Step 8: Commit** (ask first): `Add an MCP server and a double-click installer for Claude Desktop`

---

### Task 5: Connect real AI clients

**Files:** Modify `docs/specs/2026-12-15-mcp-server.md` (results only).

- [x] **Step 1: The user installs the server in Claude Desktop.** Added on 2026-12-25, because the user asked for an easier way than editing the config by hand.
  - `npm run mcpb` builds the release exe and packs it with `scripts/make-mcpb.ts` into `src-tauri/target/release/memento-layer.mcpb`.
  - Double-click the file and choose Install. Claude Desktop keeps its own copy of the exe, so a new build has to be installed again.
  - If that fails, add it by hand (Settings > Developer > Edit Config) and restart. The path must be absolute:

```json
{ "mcpServers": { "memento-layer": { "command": "C:\\ProgrammingProjects\\memento-layer\\src-tauri\\target\\release\\memento-layer.exe", "args": ["--mcp"] } } }
```

- [x] **Step 2: With the wallpaper running, ask Claude Desktop to add a memo.** Expected: it appears on the wallpaper within about a second. That proves the server writes the real file.

- [ ] **Step 3: Quit the wallpaper, then ask for the remaining time.** Expected: it still answers.

- [ ] **Step 4: The user connects Claude Code** and asks for the memo list:

```powershell
claude mcp add memento-layer -- C:\ProgrammingProjects\memento-layer\src-tauri\target\release\memento-layer.exe --mcp
```

- [ ] **Step 5: The user connects Codex, if they have it,** and asks for the memo list. The ChatGPT desktop app shares this configuration, so try an ordinary chat there too. If the tools do not show up in that chat, record it as the known OpenAI bug (openai/codex#38162). It does not block this plan.

```powershell
codex mcp add memento-layer -- C:\ProgrammingProjects\memento-layer\src-tauri\target\release\memento-layer.exe --mcp
```

- [ ] **Step 6: Record the results in the spec and commit** (ask first): `Record MCP client test results`

## Notes for later work

- **Installer and updates:** Windows locks a running exe. While an AI client keeps the server open, a rebuild or an update of `memento-layer.exe` fails with "access denied". The installer work has to handle this.
- **Single instance:** the check must skip `--mcp`, as the spec says.
- **README:** the connection steps from Task 5 belong in it.

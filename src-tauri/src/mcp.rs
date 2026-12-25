//! The MCP server: `memento-layer.exe --mcp`, started by an AI client, not by the user.
//! It talks JSON over stdin/stdout, so nothing here may print to stdout. Logs go to stderr.
//!
//! Tools return `Err(String)` for a problem, and rmcp sends it as a failed result whose text
//! the AI can read. An `Err(rmcp::ErrorData)` would be a protocol error, which clients may hide.

use chrono::Local;
use memento_core::data::{self, AppData, Memo};
use memento_core::life::{memo_share, memo_weeks_ahead, next_color, parse_date, remaining, validate_memo};
use rmcp::handler::server::wrapper::Parameters;
use rmcp::{ServerHandler, ServiceExt, schemars, tool, tool_handler, tool_router};
use serde_json::json;

struct MementoServer;

// The doc comments on these structs and fields are sent to the AI.

#[derive(serde::Deserialize, schemars::JsonSchema)]
struct AddMemo {
    /// What the memo is about.
    title: String,
    /// Last day of the memo as YYYY-MM-DD, inclusive. Leave out for a memo without a deadline.
    deadline: Option<String>,
}

#[derive(serde::Deserialize, schemars::JsonSchema)]
struct DeleteMemo {
    /// The memo's id, as returned by list_memos.
    id: String,
}

// Every tool reads the file again, because the panel may have changed it in the meantime.
// The tools are not async, so one read-change-write finishes before the next call starts.
#[tool_router]
impl MementoServer {
    #[tool(
        description = "How much of the user's life is left until their target age: whole months, whole weeks and whole days (three separate ways to count the same span, not parts of a sum), and the end date. Also returns today's date.",
        annotations(read_only_hint = true, open_world_hint = false)
    )]
    fn get_remaining_time(&self) -> Result<String, String> {
        let data = load()?;
        let Some(profile) = data.profile else {
            return Ok("생년월일이 아직 저장되지 않았어요. Memento Layer 앱에서 먼저 입력해 주세요.".into());
        };
        let birth = parse_date(&profile.birth_date).ok_or("저장된 생년월일을 읽을 수 없어요.")?;
        let now = Local::now();
        let Some(left) = remaining(birth, profile.target_age, now) else {
            return Ok(format!("목표 나이 {}세가 이미 지났어요.", profile.target_age));
        };
        Ok(json!({
            "today": iso(now),
            "end_date": iso(left.end),
            "target_age": profile.target_age,
            "months": left.months,
            "weeks": left.weeks,
            "days": left.days,
        })
        .to_string())
    }

    #[tool(
        description = "List the user's memos. A memo with a deadline also has the weeks it still takes up and its percentage of the user's remaining life.",
        annotations(read_only_hint = true, open_world_hint = false)
    )]
    fn list_memos(&self) -> Result<String, String> {
        let data = load()?;
        let now = Local::now();
        let life_end = data
            .profile
            .as_ref()
            .and_then(|p| remaining(parse_date(&p.birth_date)?, p.target_age, now))
            .map(|left| left.end);

        let memos: Vec<_> = data
            .memos
            .iter()
            .map(|memo| {
                let mut item = json!({ "id": memo.id, "title": memo.title });
                if let (Some(start), Some(end)) = (&memo.start, &memo.end) {
                    item["start"] = json!(start);
                    item["end"] = json!(end);
                    if let Some(life_end) = life_end {
                        let percent = memo_share(memo, now, life_end) * 100.0;
                        item["weeks"] = json!(memo_weeks_ahead(memo, now, life_end));
                        item["percent_of_remaining_life"] = json!((percent * 10_000.0).round() / 10_000.0);
                    }
                }
                item
            })
            .collect();
        Ok(json!(memos).to_string())
    }

    #[tool(
        description = "Add a memo to the user's wallpaper. With a deadline, it runs from today to that day. Call get_remaining_time first if you need today's date.",
        annotations(destructive_hint = false, open_world_hint = false)
    )]
    fn add_memo(&self, Parameters(input): Parameters<AddMemo>) -> Result<String, String> {
        let today = iso(Local::now());
        let deadline = input.deadline.unwrap_or_default();
        validate_memo(&input.title, &deadline, &today)?;

        let mut data = load()?;
        let dated = !deadline.is_empty();
        let memo = Memo {
            id: uuid::Uuid::new_v4().to_string(),
            title: input.title.trim().into(),
            start: dated.then_some(today),
            end: dated.then_some(deadline),
            color: next_color(&data.memos).into(),
            extra: Default::default(),
        };
        let reply = json!(memo).to_string();
        data.memos.push(memo);
        save(&data)?;
        Ok(reply)
    }

    #[tool(
        description = "Delete one memo for good. Get its id from list_memos.",
        annotations(destructive_hint = true, open_world_hint = false)
    )]
    fn delete_memo(&self, Parameters(input): Parameters<DeleteMemo>) -> Result<String, String> {
        let mut data = load()?;
        let index = data.memos.iter().position(|m| m.id == input.id).ok_or("그 id의 메모가 없어요.")?;
        let memo = data.memos.remove(index);
        save(&data)?;
        Ok(format!("메모를 지웠어요: {}", memo.title))
    }
}

#[tool_handler(
    name = "memento-layer",
    instructions = "Memento Layer is a live wallpaper that shows how much of the user's life is left. Use these tools when the user asks about their remaining time or wants to keep a memo on that wallpaper."
)]
impl ServerHandler for MementoServer {}

fn load() -> Result<AppData, String> {
    data::read(&data::data_path()?)
}

fn save(data: &AppData) -> Result<(), String> {
    let json = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    data::write_text(&data::data_path()?, &json)
}

fn iso(time: chrono::DateTime<Local>) -> String {
    time.format("%Y-%m-%d").to_string()
}

/// Serves until the client closes stdin, then returns so the process can end.
pub fn run_mcp() {
    let runtime = tokio::runtime::Builder::new_current_thread().enable_all().build();
    let result = runtime.map_err(|e| e.to_string()).and_then(|runtime| {
        let served = runtime.block_on(async {
            let service = MementoServer.serve(rmcp::transport::stdio()).await.map_err(|e| e.to_string())?;
            service.waiting().await.map(|_| ()).map_err(|e| e.to_string())
        });
        // Dropping the runtime would wait for the thread that is still reading stdin.
        runtime.shutdown_background();
        served
    });
    if let Err(e) = result {
        eprintln!("[memento] mcp: {e}");
        std::process::exit(1);
    }
}

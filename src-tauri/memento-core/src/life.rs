//! The life and memo math for the MCP server: a port of src/lib/time.ts, src/lib/memo.ts
//! and validateMemo in src/panel/validate.ts. fixtures/cases.json keeps both sides equal,
//! so change a rule there first, then in both languages.

use crate::data::Memo;
use chrono::{DateTime, Datelike, Local, NaiveDate, NaiveTime, TimeDelta};

const MS_PER_DAY: i64 = 86_400_000;

/// Same order as MEMO_COLORS in src/lib/memo.ts.
const MEMO_COLORS: [&str; 6] = ["#4f8cff", "#3ecf8e", "#f5b83d", "#c86bfa", "#ff6b8a", "#5ad1e6"];

#[derive(Debug, Clone, PartialEq)]
pub struct Remaining {
    pub end: DateTime<Local>,
    pub months: i32,
    pub weeks: i64,
    pub days: i64,
}

/// How much time is left from `now` until the birthday at `target_age`.
/// `None` when that birthday has already begun (the TS version throws a RangeError).
pub fn remaining(birth: NaiveDate, target_age: i32, now: DateTime<Local>) -> Option<Remaining> {
    let year = birth.year() + target_age;
    // Feb 29 has no birthday in an ordinary year. JS rolls it over to Mar 1, chrono returns None.
    let birthday = birth.with_year(year).or_else(|| NaiveDate::from_ymd_opt(year, 3, 1))?;
    let end = local_midnight(birthday);
    if end <= now {
        return None;
    }

    let days = (end - now).num_days();
    Some(Remaining { end, months: full_months_between(now, end), weeks: days / 7, days })
}

/// Whole calendar months from `from` to `to` (to >= from), rounded down.
/// The last month only counts once `from`'s day of the month and clock time are reached.
fn full_months_between(from: DateTime<Local>, to: DateTime<Local>) -> i32 {
    let months = (to.year() - from.year()) * 12 + to.month() as i32 - from.month() as i32;
    if (from.day(), from.time()) > (to.day(), to.time()) { months - 1 } else { months }
}

/// Midnight at the start of `date` on this PC's clock.
fn local_midnight(date: NaiveDate) -> DateTime<Local> {
    let midnight = date.and_time(NaiveTime::MIN);
    // Where summer time starts at midnight, 00:00 doesn't exist and the day begins at 01:00.
    midnight
        .and_local_timezone(Local)
        .earliest()
        .or_else(|| (midnight + TimeDelta::hours(1)).and_local_timezone(Local).earliest())
        .expect("a day starts at 00:00 or 01:00")
}

/// Parses exactly "YYYY-MM-DD". `None` for another format or a date that doesn't exist.
pub fn parse_date(s: &str) -> Option<NaiveDate> {
    has_date_format(s).then(|| NaiveDate::parse_from_str(s, "%Y-%m-%d").ok()).flatten()
}

fn has_date_format(s: &str) -> bool {
    s.len() == 10 && s.bytes().enumerate().all(|(i, b)| if i == 4 || i == 7 { b == b'-' } else { b.is_ascii_digit() })
}

/// Ms of the memo that still lie ahead, between `now` and the end of life. 0 without a period.
fn ms_ahead(memo: &Memo, now: DateTime<Local>, life_end: DateTime<Local>) -> i64 {
    let date = |s: &Option<String>| s.as_deref().and_then(parse_date);
    let (Some(start), Some(end)) = (date(&memo.start), date(&memo.end)) else { return 0 };
    let start = local_midnight(start).timestamp_millis();
    // The end date is inclusive, so the memo runs to the next midnight.
    let end = local_midnight(end).timestamp_millis() + MS_PER_DAY;
    (end.min(life_end.timestamp_millis()) - start.max(now.timestamp_millis())).max(0)
}

/// Share of the remaining life (0..1) that this memo still occupies. Finished memos are 0.
pub fn memo_share(memo: &Memo, now: DateTime<Local>, life_end: DateTime<Local>) -> f64 {
    let total = (life_end - now).num_milliseconds();
    if total > 0 { ms_ahead(memo, now, life_end) as f64 / total as f64 } else { 0.0 }
}

/// Remaining weeks the memo still occupies, rounded up so a 3-day memo reads as 1 week.
pub fn memo_weeks_ahead(memo: &Memo, now: DateTime<Local>, life_end: DateTime<Local>) -> i64 {
    let week = 7 * MS_PER_DAY;
    (ms_ahead(memo, now, life_end) + week - 1) / week
}

/// Checks a new memo. The messages are the ones the panel shows. "" means no deadline.
pub fn validate_memo(title: &str, end: &str, today: &str) -> Result<(), String> {
    if title.trim().is_empty() {
        return Err("메모 제목을 입력하세요.".into());
    }
    if end.is_empty() {
        return Ok(());
    }
    if !has_date_format(end) {
        return Err("날짜는 YYYY-MM-DD 형식이어야 해요.".into());
    }
    if parse_date(end).is_none() {
        return Err("없는 날짜예요.".into());
    }
    // "YYYY-MM-DD" strings sort the same way as the dates they name.
    if end < today {
        return Err("기한이 이미 지났어요.".into());
    }
    Ok(())
}

/// The color after the last memo's, so neighbours on the grid stay distinguishable.
pub fn next_color(memos: &[Memo]) -> &'static str {
    let last = memos.last().and_then(|m| MEMO_COLORS.iter().position(|c| *c == m.color));
    last.map_or(MEMO_COLORS[0], |i| MEMO_COLORS[(i + 1) % MEMO_COLORS.len()])
}

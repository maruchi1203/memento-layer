//! Runs fixtures/cases.json against the Rust math. scripts/check-fixtures.ts runs the
//! same file against the TS math, so the two can't start giving different numbers.

use chrono::{DateTime, Local, NaiveDateTime};
use memento_core::data::Memo;
use memento_core::life::*;
use serde::Deserialize;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Cases {
    remaining: Vec<RemainingCase>,
    memo: Vec<MemoCase>,
    validate_memo: Vec<ValidateCase>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RemainingCase {
    name: String,
    birth: String,
    target_age: i32,
    now: String,
    expect: Option<Expected>,
}

#[derive(Deserialize, Debug, PartialEq)]
struct Expected {
    end: String,
    months: i32,
    weeks: i64,
    days: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MemoCase {
    name: String,
    start: Option<String>,
    end: Option<String>,
    now: String,
    life_end: String,
    weeks: i64,
    share: f64,
}

#[derive(Deserialize)]
struct ValidateCase {
    name: String,
    title: String,
    end: String,
    today: String,
    expect: Option<String>,
}

fn cases() -> Cases {
    serde_json::from_str(include_str!("../../../fixtures/cases.json")).unwrap()
}

fn local(s: &str) -> DateTime<Local> {
    NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S").unwrap().and_local_timezone(Local).unwrap()
}

fn memo(start: Option<String>, end: Option<String>, color: &str) -> Memo {
    Memo { id: "x".into(), title: "x".into(), start, end, color: color.into(), extra: Default::default() }
}

#[test]
fn remaining_matches_ts() {
    for c in cases().remaining {
        let actual = remaining(parse_date(&c.birth).unwrap(), c.target_age, local(&c.now)).map(|r| Expected {
            end: r.end.format("%Y-%m-%d").to_string(),
            months: r.months,
            weeks: r.weeks,
            days: r.days,
        });
        assert_eq!(actual, c.expect, "case: {}", c.name);
    }
}

#[test]
fn memo_matches_ts() {
    for c in cases().memo {
        let m = memo(c.start, c.end, "");
        let (now, life_end) = (local(&c.now), local(&c.life_end));
        assert_eq!(memo_weeks_ahead(&m, now, life_end), c.weeks, "case: {}", c.name);
        let share = memo_share(&m, now, life_end);
        assert!((share - c.share).abs() <= 1e-9, "case: {}, got {share}", c.name);
    }
}

#[test]
fn validate_memo_matches_ts() {
    for c in cases().validate_memo {
        assert_eq!(validate_memo(&c.title, &c.end, &c.today).err(), c.expect, "case: {}", c.name);
    }
}

#[test]
fn next_color_cycles() {
    let after = |color: &str| next_color(&[memo(None, None, color)]);
    assert_eq!(next_color(&[]), "#4f8cff");
    assert_eq!(after("#4f8cff"), "#3ecf8e");
    assert_eq!(after("#5ad1e6"), "#4f8cff");
    assert_eq!(after("not a color"), "#4f8cff");
}

// What a memo costs you: how much of your remaining life its date range takes up.
// Plain TS so Node and the MCP server can use it too.
import type { Memo } from "./data.ts";
import { MS_PER_DAY, parseLocalDate } from "./time.ts";

export const MEMO_COLORS = ["#4f8cff", "#3ecf8e", "#f5b83d", "#c86bfa", "#ff6b8a", "#5ad1e6"];

/**
 * [start, end) in ms, or null for a memo without a period.
 * The end date is inclusive, so the range runs to the next midnight.
 */
export function memoRange(memo: Memo): [number, number] | null {
  if (!memo.start || !memo.end) return null;
  return [parseLocalDate(memo.start).getTime(), parseLocalDate(memo.end).getTime() + MS_PER_DAY];
}

/** Today as "YYYY-MM-DD" in local time: the start given to a memo that only has a deadline. */
export function todayString(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Ms of the memo that still lie ahead, between `now` and the end of life. 0 without a period. */
function msAhead(memo: Memo, now: Date, lifeEnd: Date): number {
  const range = memoRange(memo);
  if (!range) return 0;
  const [s, e] = range;
  return Math.max(0, Math.min(e, lifeEnd.getTime()) - Math.max(s, now.getTime()));
}

/** Share of the remaining life (0..1) that this memo still occupies. Finished memos are 0. */
export function memoShare(memo: Memo, now: Date, lifeEnd: Date): number {
  const total = lifeEnd.getTime() - now.getTime();
  return total > 0 ? msAhead(memo, now, lifeEnd) / total : 0;
}

/** Remaining weeks the memo still occupies, rounded up so a 3-day memo reads as 1 week. */
export function memoWeeksAhead(memo: Memo, now: Date, lifeEnd: Date): number {
  return Math.ceil(msAhead(memo, now, lifeEnd) / (7 * MS_PER_DAY));
}

/** Short Korean label for a share, e.g. 0.0031 -> "0.31%". Tiny shares keep two significant digits. */
export function formatShare(share: number): string {
  const pct = share * 100;
  if (pct === 0) return "0%";
  return `${pct >= 1 ? pct.toFixed(1) : pct.toPrecision(2)}%`;
}

// Runs fixtures/cases.json against the TS code. The Rust tests run the same file,
// so the wallpaper (TS) and the MCP server (Rust) can't start giving different numbers.
// Run: npm run test:ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Memo } from "../src/lib/data.ts";
import { memoShare, memoWeeksAhead, todayString } from "../src/lib/memo.ts";
import { parseLocalDate, remaining } from "../src/lib/time.ts";
import { validateMemo } from "../src/panel/validate.ts";

type Cases = {
  remaining: { name: string; birth: string; targetAge: number; now: string; expect: { end: string; months: number; weeks: number; days: number } | null }[];
  memo: { name: string; start: string | null; end: string | null; now: string; lifeEnd: string; weeks: number; share: number }[];
  validateMemo: { name: string; title: string; end: string; today: string; expect: string | null }[];
};

const cases: Cases = JSON.parse(readFileSync(join(import.meta.dirname, "../fixtures/cases.json"), "utf8"));
let total = 0;
let failed = 0;

function check(group: string, name: string, actual: unknown, expected: unknown, same = isDeepStrictEqual(actual, expected)) {
  total += 1;
  if (same) return;
  failed += 1;
  console.log(`FAIL ${group} / ${name}\n  expected ${JSON.stringify(expected)}\n  actual   ${JSON.stringify(actual)}`);
}

/** null when the end has passed. Any other error is a bug, so it is not swallowed. */
function remainingOrNull(birth: string, targetAge: number, now: string) {
  try {
    const { end, months, weeks, days } = remaining(parseLocalDate(birth), targetAge, new Date(now));
    return { end: todayString(end), months, weeks, days };
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

for (const c of cases.remaining) {
  check("remaining", c.name, remainingOrNull(c.birth, c.targetAge, c.now), c.expect);
}

for (const c of cases.memo) {
  const memo: Memo = { id: "x", title: "x", color: "", start: c.start ?? undefined, end: c.end ?? undefined };
  const now = new Date(c.now);
  const lifeEnd = new Date(c.lifeEnd);
  const actual = { weeks: memoWeeksAhead(memo, now, lifeEnd), share: memoShare(memo, now, lifeEnd) };
  // Rust may round the last digits of a division differently, so shares get a tolerance.
  const same = actual.weeks === c.weeks && Math.abs(actual.share - c.share) <= 1e-9;
  check("memo", c.name, actual, { weeks: c.weeks, share: c.share }, same);
}

for (const c of cases.validateMemo) {
  check("validateMemo", c.name, validateMemo(c.title, c.end, c.today), c.expect);
}

console.log(`${total} cases, ${failed} failed`);
process.exitCode = failed > 0 ? 1 : 0;

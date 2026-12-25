// Remaining-time math. Pure functions with no Tauri or browser imports, so the
// MCP server (plain Node) can import this same file and give the same numbers.

export type Remaining = {
  end: Date;
  months: number;
  weeks: number;
  days: number;
};

export const MS_PER_DAY = 86_400_000;

/**
 * Parses "YYYY-MM-DD" as local midnight.
 * Gotcha: new Date("1998-03-02") is UTC midnight, which is 09:00 in Korea.
 */
export function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Whole calendar months from `from` to `to` (to >= from), rounded down.
 * Calendar rule: 3/2 -> 4/2 is one month, whatever the month's length.
 */
function fullMonthsBetween(from: Date, to: Date): number {
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  // The last month only counts once `from`'s day-of-month and clock time are reached.
  const msIntoMonth = (d: Date) => (d.getDate() - 1) * MS_PER_DAY + (d.getTime() - new Date(d).setHours(0, 0, 0, 0));
  if (msIntoMonth(from) > msIntoMonth(to)) months -= 1;
  return months;
}

/** How much time is left from `now` until the birthday at `targetAge`. */
export function remaining(
  birth: Date,
  targetAge: number,
  now: Date,
): Remaining {
  // Copy first: setFullYear mutates, and callers reuse `birth` every second.
  const DeathDate: Date = new Date(birth);
  DeathDate.setFullYear(DeathDate.getFullYear() + targetAge);

  if (DeathDate <= now) {
    throw new RangeError("DeathDate is faster than NowDate.");
  }

  const timeDiff = DeathDate.getTime() - now.getTime();

  const remainingDays: number = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
  const remainingWeeks: number = Math.floor(remainingDays / 7);
  const remainingMonths: number = fullMonthsBetween(now, DeathDate);

  return {
    end: DeathDate,
    months: remainingMonths,
    weeks: remainingWeeks,
    days: remainingDays,
  };
}

const MS_PER_HOUR = 3_600_000;

/** The remaining time as one whole number, rounded down like `remaining`. */
export function countIn(unit: "week" | "day" | "hour", left: Remaining, now: Date): number {
  if (unit === "week") return left.weeks;
  if (unit === "day") return left.days;
  return Math.floor((left.end.getTime() - now.getTime()) / MS_PER_HOUR);
}

/** Share of the whole span from birth to `end` that is already gone, 0 to 1. */
export function livedShare(birth: Date, end: Date, now: Date): number {
  const share = (now.getTime() - birth.getTime()) / (end.getTime() - birth.getTime());
  return Math.min(1, Math.max(0, share));
}

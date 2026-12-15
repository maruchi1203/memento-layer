// Maps a moment in life to a dot in the grid. Plain TS so Node can test it.
import { MS_PER_DAY } from "./time.ts";

export const COLS = 52;
const MS_PER_WEEK = 7 * MS_PER_DAY;

/** Where `now` falls in the grid: the row (age) and column (week since the last birthday). */
export function gridPosition(birth: Date, now: Date) {
  let age = now.getFullYear() - birth.getFullYear();
  const lastBirthday = new Date(birth);
  lastBirthday.setFullYear(birth.getFullYear() + age);
  if (lastBirthday > now) {
    age -= 1;
    lastBirthday.setFullYear(birth.getFullYear() + age);
  }
  const weeks = (now.getTime() - lastBirthday.getTime()) / MS_PER_WEEK;
  // A year is 52 weeks and 1-2 days; those spare days stay in the last dot.
  const week = Math.min(Math.floor(weeks), COLS - 1);
  const progress = Math.min(weeks - week, 1);
  return { age, week, progress };
}

/** The birthday at `age`, in ms. Row `age` of the grid runs from this to the next one. */
export function birthdayMs(birth: Date, age: number): number {
  const d = new Date(birth);
  d.setFullYear(birth.getFullYear() + age);
  return d.getTime();
}

/** [start, end) of one dot. The last dot of a row absorbs the year's spare 1-2 days. */
export function cellRange(rowStart: number, rowEnd: number, col: number): [number, number] {
  const start = rowStart + col * MS_PER_WEEK;
  return [start, col === COLS - 1 ? rowEnd : start + MS_PER_WEEK];
}

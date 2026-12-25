// Turns data.json and the clock into what a theme draws. All the math stays on this side,
// so a theme only decides how things look. Plain TS so Node can test it.
import { UNIT_LABEL, type AppData, type Memo } from "./data.ts";
import { memoRange } from "./memo.ts";
import { shortcutLabel, type Platform } from "./shortcut.ts";
import { MS_PER_DAY, countIn, livedShare, parseLocalDate, remaining } from "./time.ts";

export type Life =
  /** No birth date saved yet. */
  | { state: "setup" }
  /** The target age has been reached. */
  | { state: "done"; targetAge: number }
  | { state: "counting"; targetAge: number; count: number; unit: string };

/** `dDay` is "D-12" or "D-day", or null for a memo without a deadline. */
export type SceneMemo = { id: string; title: string; color: string; dDay: string | null };

export type Scene = {
  life: Life;
  /** Share of life already gone, 0 to 100 with one decimal. */
  percent: number;
  /** Nearest deadline first, then the ones without. Finished memos are left out. */
  memos: SceneMemo[];
  now: Date;
  /** What opens edit mode, as people read it: "Ctrl+Alt+M", or "⌃⌥M" on a Mac. */
  shortcut: string;
};

export function buildScene(data: AppData, now: Date, platform: Platform): Scene {
  return { ...lifeAt(data, now), memos: sortMemos(data.memos, now), now, shortcut: shortcutLabel(data.shortcut, platform) };
}

function lifeAt({ profile, unit }: AppData, now: Date): { life: Life; percent: number } {
  if (!profile) return { life: { state: "setup" }, percent: 0 };
  const { targetAge } = profile;
  const birth = parseLocalDate(profile.birthDate);
  try {
    const left = remaining(birth, targetAge, now);
    return {
      life: { state: "counting", targetAge, count: countIn(unit, left, now), unit: UNIT_LABEL[unit] },
      percent: Math.floor(livedShare(birth, left.end, now) * 1000) / 10,
    };
  } catch {
    // remaining() throws once the target age is reached; the wallpaper must keep drawing.
    return { life: { state: "done", targetAge }, percent: 100 };
  }
}

function sortMemos(memos: Memo[], now: Date): SceneMemo[] {
  return memos
    .map((memo) => ({ memo, end: memoRange(memo)?.[1] ?? null }))
    .filter(({ end }) => end === null || end > now.getTime())
    .sort((a, b) => (a.end ?? Infinity) - (b.end ?? Infinity) || 0) // Infinity - Infinity is NaN.
    .map(({ memo: { id, title, color }, end }) => ({ id, title, color, dDay: end === null ? null : dDay(end, now) }));
}

/** `end` is the midnight after the last day, so the last day itself is D-day. */
function dDay(end: number, now: Date): string {
  const days = Math.ceil((end - now.getTime()) / MS_PER_DAY) - 1;
  return days === 0 ? "D-day" : `D-${days}`;
}

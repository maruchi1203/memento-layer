// Rules for what the settings panel accepts. Plain TS so Node can try it
// (scripts/try-validate.ts) and the MCP server can reuse it later.
import { parseLocalDate, remaining } from "../lib/time.ts";
import { todayString } from "../lib/memo.ts";

const MIN_YEAR = 1900;

/**
 * Checks a profile before it is saved.
 * Returns null when it may be saved, or a message for the user (Korean) when it may not.
 * `birthDate` is the raw "YYYY-MM-DD" string from the date input ("" when empty).
 */
export function validateProfile(
  birthDate: string,
  targetAge: number,
  now: Date,
): string | null {
  if (birthDate === "") return "생년월일을 입력하세요.";

  const bad = dateError(birthDate);
  if (bad) return bad;

  const birth = parseLocalDate(birthDate);
  const y = birth.getFullYear();

  if (y < MIN_YEAR) return `${MIN_YEAR}년 이후 날짜를 입력하세요.`;

  if (birth > now) return "미래의 날짜예요.";

  if (!Number.isInteger(targetAge)) return "목표 나이는 정수로 입력해주세요.";

  try {
    remaining(birth, targetAge, now);
  } catch {
    return `어....... 목표 나이 달성............?`;
  }
  return null;
}

/** Checks a new memo. Same contract as validateProfile: null means it may be saved. */
export function validateMemo(title: string, start: string, end: string, today = todayString()): string | null {
  if (title.trim() === "") return "메모 제목을 입력하세요.";
  // The period is optional. Only an end date is a deadline (MemoSection starts it today);
  // only a start date says nothing about how long it takes, so it is refused.
  if (start === "" && end === "") return null;
  if (end === "") return "종료일(기한)도 입력하세요. 기간 없이 저장하려면 시작일을 비우세요.";
  const bad = (start === "" ? null : dateError(start)) ?? dateError(end);
  if (bad) return bad;
  // A deadline alone starts today, so it can't already be over.
  if (start === "") return end < today ? "기한이 이미 지났어요." : null;
  // "YYYY-MM-DD" strings sort the same way as the dates they name.
  if (end < start) return "종료일이 시작일보다 빨라요.";
  return null;
}

/** Format and real-date check shared by both validators. The date input guarantees neither for MCP callers. */
function dateError(s: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "날짜는 YYYY-MM-DD 형식이어야 해요.";
  const [y, m, d] = s.split("-").map(Number);
  const date = parseLocalDate(s);
  // new Date() quietly turns 02-30 into 03-02; reject anything that doesn't round-trip.
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return "없는 날짜예요.";
  return null;
}

// Prints remaining() for a few tricky inputs so the counting rules can be checked by eye.
// Run: node scripts/try-time.ts   (Node 24 runs TypeScript directly)
import { parseLocalDate, remaining } from "../src/lib/time.ts";

const fixedNow = new Date(2026, 11, 14, 17, 0, 0); // 2026-12-14 17:00 local

const cases: [string, string, number, Date][] = [
  ["평범한 경우: 1998-03-02생, 80세까지", "1998-03-02", 80, fixedNow],
  ["윤일생: 2000-02-29생, 81세 (2081년은 윤년이 아님)", "2000-02-29", 81, fixedNow],
  ["끝나기 하루 전: 1946-12-15생, 80세", "1946-12-15", 80, fixedNow],
  ["끝나는 당일: 1946-12-14생, 80세", "1946-12-14", 80, fixedNow],
  ["이미 지남: 1930-01-01생, 80세", "1930-01-01", 80, fixedNow],
  ["한 달에 7시간 모자람 (0개월이어야 함): 1947-01-14생, 80세", "1947-01-14", 80, fixedNow],
  ["한 달 하고 7시간 (1개월이어야 함): 1947-01-15생, 80세", "1947-01-15", 80, fixedNow],
  ["지금 이 순간 기준: 1998-03-02생, 80세", "1998-03-02", 80, new Date()],
];

// The wallpaper calls remaining() every second with the same Date, so it must not change it.
const birth = parseLocalDate("1998-03-02");
remaining(birth, 80, fixedNow);
remaining(birth, 80, fixedNow);
console.log(`birth 그대로인가: ${birth.toLocaleDateString("ko-KR") === "1998. 3. 2." ? "OK" : "BROKEN " + birth.toLocaleDateString("ko-KR")}\n`);

for (const [label, birth, age, now] of cases) {
  try {
    const r = remaining(parseLocalDate(birth), age, now);
    console.log(`${label}\n  end ${r.end.toLocaleString("ko-KR")} | ${r.months}개월 · ${r.weeks}주 · ${r.days}일\n`);
  } catch (e) {
    console.log(`${label}\n  ERROR ${(e as Error).message}\n`);
  }
}

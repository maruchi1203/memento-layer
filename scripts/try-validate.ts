// Prints validateProfile() for inputs a user could really type into the panel.
// Run: node --watch scripts/try-validate.ts
import { validateProfile } from "../src/panel/validate.ts";

const now = new Date(2026, 11, 15, 17, 0, 0); // 2026-12-15 17:00 local

const cases: [string, string, number][] = [
  ["평범한 입력", "1998-03-02", 80],
  ["생년월일 비어 있음", "", 80],
  ["미래의 생일", "2030-01-01", 80],
  ["오늘 태어남", "2026-12-15", 80],
  ["목표 나이를 이미 넘김 (remaining()이 에러를 던짐)", "1940-01-01", 80],
  ["목표 나이 0", "1998-03-02", 0],
  ["목표 나이 음수", "1998-03-02", -5],
  ["목표 나이 소수점", "1998-03-02", 80.5],
  ["목표 나이 200", "1998-03-02", 200],
  ["입력칸을 지움 (Number(\"\")는 0이 됨)", "1998-03-02", Number("")],
  ["숫자가 아님 (NaN)", "1998-03-02", NaN],
  ["1800년생", "1800-01-01", 300],
  ["없는 날짜 (MCP가 보낼 수 있음)", "2000-02-30", 80],
  ["형식이 다름 (MCP가 보낼 수 있음)", "98/3/2", 80],
];

for (const [label, birth, age] of cases) {
  const result = validateProfile(birth, age, now);
  console.log(`${result === null ? "저장 가능" : "거부    "} | ${label} (${birth || "빈칸"}, ${age})${result ? `\n           → "${result}"` : ""}`);
}

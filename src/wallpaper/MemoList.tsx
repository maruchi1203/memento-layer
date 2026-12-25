// The memos on their sticky note: the nearest deadlines first, then the ones without one.
import type { Memo } from "../lib/data";
import { memoRange } from "../lib/memo";
import { MS_PER_DAY } from "../lib/time";

const MAX_SHOWN = 5;

export function MemoList({ memos, now }: { memos: Memo[]; now: Date }) {
  const t = now.getTime();
  const dated = memos
    .flatMap((m) => {
      const range = memoRange(m);
      return range && range[1] > t ? [{ memo: m, end: range[1] }] : [];
    })
    .sort((a, b) => a.end - b.end);
  const undated = memos.filter((m) => !memoRange(m)).map((m) => ({ memo: m, end: null }));
  const all = [...dated, ...undated];
  // Say how many don't fit, or they would silently disappear.
  const shown = all.length > MAX_SHOWN ? all.slice(0, MAX_SHOWN - 1) : all;

  if (all.length === 0) return <div style={{ fontSize: 28, opacity: 0.55 }}>메모 없음</div>;
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: 30, lineHeight: 1.25 }}>
      {shown.map(({ memo: m, end }) => (
        <li key={m.id} style={{ display: "flex", gap: 8, whiteSpace: "nowrap" }}>
          <span style={{ color: m.color, WebkitTextStroke: `2px ${m.color}` }}>-</span>
          <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{m.title}</span>
          {end !== null && <span style={{ opacity: 0.65 }}>{dDay(end, t)}</span>}
        </li>
      ))}
      {all.length > shown.length && <li style={{ opacity: 0.55 }}>외 {all.length - shown.length}개</li>}
    </ul>
  );
}

/** `end` is the midnight after the last day, so the last day itself is D-day. */
function dDay(end: number, now: number): string {
  const days = Math.ceil((end - now) / MS_PER_DAY) - 1;
  return days === 0 ? "D-day" : `D-${days}`;
}

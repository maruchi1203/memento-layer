// Memos still ahead, under the numbers: what each one will take out of the time left.
// Memos without a period are open to-dos: they come after the dated ones, without numbers.
import type { Memo } from "../lib/data";
import { formatShare, memoRange, memoShare, memoWeeksAhead } from "../lib/memo";
import { MS_PER_DAY } from "../lib/time";

const MAX_SHOWN = 5;

type Props = { memos: Memo[]; now: Date; lifeEnd: Date };

export function MemoList({ memos, now, lifeEnd }: Props) {
  const t = now.getTime();
  const dated = memos
    .flatMap((m) => {
      const range = memoRange(m);
      return range && range[1] > t ? [{ memo: m, start: range[0] }] : [];
    })
    .sort((a, b) => a.start - b.start);
  const undated = memos.filter((m) => !memoRange(m)).map((m) => ({ memo: m, start: null }));
  const shown = [...dated, ...undated].slice(0, MAX_SHOWN);
  if (shown.length === 0) return null;

  return (
    <ul style={{ listStyle: "none", padding: 0, margin: "40px 0 0", display: "grid", gap: 10, fontSize: "1.7vh" }}>
      {shown.map(({ memo: m, start }) => (
        <li key={m.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: m.color, flex: "none" }} />
          <span style={{ opacity: 0.85 }}>{m.title}</span>
          {start !== null && (
            <span style={{ opacity: 0.45 }}>
              {start > t ? `D-${Math.ceil((start - t) / MS_PER_DAY)}` : "진행 중"} · {memoWeeksAhead(m, now, lifeEnd)}주 ·{" "}
              {formatShare(memoShare(m, now, lifeEnd))}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

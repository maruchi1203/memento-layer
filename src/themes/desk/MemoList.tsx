// The memos on their sticky note, in the order the scene gives them.
import type { SceneMemo } from "../../lib/scene";

const MAX_SHOWN = 5;

export function MemoList({ memos }: { memos: SceneMemo[] }) {
  if (memos.length === 0) return <div style={{ fontSize: 28, opacity: 0.55 }}>메모 없음</div>;
  // Say how many don't fit, or they would silently disappear.
  const shown = memos.length > MAX_SHOWN ? memos.slice(0, MAX_SHOWN - 1) : memos;
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: 30, lineHeight: 1.25 }}>
      {shown.map((m) => (
        <li key={m.id} style={{ display: "flex", gap: 8, whiteSpace: "nowrap" }}>
          <span style={{ color: m.color, WebkitTextStroke: `2px ${m.color}` }}>-</span>
          <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{m.title}</span>
          {m.dDay && <span style={{ opacity: 0.65 }}>{m.dDay}</span>}
        </li>
      ))}
      {memos.length > shown.length && <li style={{ opacity: 0.55 }}>외 {memos.length - shown.length}개</li>}
    </ul>
  );
}

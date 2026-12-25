// Add and delete memos. The deadline is optional; a memo with one shows what it costs in remaining life.
import { useState } from "react";
import type { AppData, Memo } from "../lib/data";
import { MEMO_COLORS, formatShare, memoRange, memoShare, memoWeeksAhead, todayString } from "../lib/memo";
import { parseLocalDate, remaining } from "../lib/time";
import { saveData } from "../shell/useDataFile";
import { COLOR } from "../panel/styles";
import { validateMemo } from "../panel/validate";

type Props = { data: AppData; styles: Record<"input" | "button" | "row", React.CSSProperties> };

export function MemoSection({ data, styles }: Props) {
  const [title, setTitle] = useState("");
  const [end, setEnd] = useState("");
  const [color, setColor] = useState(MEMO_COLORS[0]);
  const [touched, setTouched] = useState(false);

  const error = validateMemo(title, end);
  const lifeEnd = lifeEndOf(data);
  const now = new Date();

  async function add() {
    setTouched(true);
    if (error) return;
    const memo: Memo = { id: crypto.randomUUID(), title: title.trim(), color };
    if (end !== "") {
      // Only the deadline is asked for. The memo runs from the day it is written,
      // so the list can still show how much of the remaining time it takes up.
      memo.start = todayString();
      memo.end = end;
    }
    await saveData({ ...data, memos: [...data.memos, memo] });
    setTitle("");
    setEnd("");
    setTouched(false);
    // Next memo gets the next color, so neighbours in the list stay distinguishable.
    setColor(MEMO_COLORS[(MEMO_COLORS.indexOf(color) + 1) % MEMO_COLORS.length]);
  }

  function remove(id: string) {
    return saveData({ ...data, memos: data.memos.filter((m) => m.id !== id) });
  }

  return (
    <>
      <div style={{ ...styles.row, flexWrap: "wrap" }}>
        <input placeholder="메모 (기한은 선택)" value={title} onChange={(e) => setTitle(e.target.value)} style={{ ...styles.input, flex: "1 1 220px" }} />
        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          기한
          <input type="date" value={end} min={todayString()} onChange={(e) => setEnd(e.target.value)} style={styles.input} />
        </label>
        <span style={{ display: "flex", gap: 6 }}>
          {MEMO_COLORS.map((c) => (
            <button key={c} onClick={() => setColor(c)} aria-label={`색 ${c}`}
              style={{ width: 20, height: 20, borderRadius: 10, border: `2px solid ${c === color ? COLOR.text : "transparent"}`, background: c, cursor: "pointer", padding: 0 }} />
          ))}
        </span>
        <button onClick={add} style={styles.button}>추가</button>
      </div>
      {/* Only complain after a first attempt: an empty form isn't a mistake yet. */}
      <p style={{ minHeight: 20, margin: "4px 0 12px", color: COLOR.error }}>{touched ? error : ""}</p>

      {data.memos.length === 0 && <p style={{ color: COLOR.quiet, margin: 0 }}>아직 메모가 없어요.</p>}
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
        {data.memos.map((m) => (
          <li key={m.id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: m.color, flex: "none" }} />
            <span style={{ flex: 1 }}>{m.title}</span>
            <span style={{ color: COLOR.quiet, fontSize: 13 }}>{memoRange(m) ? `${m.start} ~ ${m.end}` : "기간 없음"}</span>
            <span style={{ color: COLOR.quiet, fontSize: 13, minWidth: 150, whiteSpace: "nowrap", textAlign: "right" }}>
              {lifeEnd && memoRange(m) ? `${memoWeeksAhead(m, now, lifeEnd)}주 · 남은 인생의 ${formatShare(memoShare(m, now, lifeEnd))}` : ""}
            </span>
            <button onClick={() => remove(m.id)} aria-label="삭제" style={{ background: "none", border: 0, color: COLOR.quiet, cursor: "pointer", fontSize: 16 }}>✕</button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** End of life from the saved profile, or null when there is none yet (or it is already past). */
function lifeEndOf(data: AppData): Date | null {
  if (!data.profile) return null;
  try {
    return remaining(parseLocalDate(data.profile.birthDate), data.profile.targetAge, new Date()).end;
  } catch {
    return null;
  }
}

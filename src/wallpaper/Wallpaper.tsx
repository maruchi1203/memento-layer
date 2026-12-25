// The wallpaper: a desk with the time left on one sticky note, the memos on another,
// and a notebook where a life is being inked in.
import { useMemo } from "react";
import type { AppData, TimeUnit } from "../lib/data";
import { countIn, livedShare, parseLocalDate, remaining } from "../lib/time";
import { useDataFile, useNow } from "../shell/useDataFile";
import { Desk } from "./desk/Desk";
import { INK, RED_PEN } from "./desk/palette";
import { Notebook, StickyNote } from "./desk/Paper";
import { Watch } from "./desk/Watch";
import { LifeRow } from "./LifeRow";
import { MemoList } from "./MemoList";
import { EditOverlay, useEditMode } from "./EditOverlay";
import "./desk/desk.css";

const fmt = new Intl.NumberFormat("ko-KR");
const UNIT_LABEL: Record<TimeUnit, string> = { week: "주", day: "일", hour: "시간" };

export function Wallpaper() {
  const data = useDataFile();
  const now = useNow();
  const editing = useEditMode();
  return (
    <main style={{ height: "100vh", background: "#c3a383", color: INK }}>
      {/* The whole scene always fits; overflow shows the desk beyond it on other screen shapes. */}
      <svg
        viewBox="0 0 1672 941"
        width="100%"
        height="100%"
        style={{ display: "block", overflow: "visible", fontFamily: '"Nanum Pen Script", "Malgun Gothic", cursive' }}
      >
        <Desk />
        <Watch x={1545} y={700} hours={now.getHours()} minutes={now.getMinutes()} />
        {data && <Papers data={data} now={now} editing={editing} />}
      </svg>
      {editing && data && <EditOverlay data={data} />}
    </main>
  );
}

function Papers({ data, now, editing }: { data: AppData; now: Date; editing: boolean }) {
  const profile = data.profile;
  // Parse once per birth date, not once per second.
  const birth = useMemo(() => (profile ? parseLocalDate(profile.birthDate) : null), [profile?.birthDate]);
  const life = profile && birth ? lifeAt(birth, profile.targetAge, now) : null;

  return (
    <>
      <StickyNote x={215} y={190} size={270} tilt={-3} color="#f6dc7a" shade="#e6c658">
        {!profile ? (
          <Message>트레이 아이콘을 눌러 생년월일을 입력하세요.</Message>
        ) : !life ? (
          <Message>{profile.targetAge}세를 지났어요. 설정에서 목표 나이를 바꿀 수 있어요.</Message>
        ) : (
          <TimeLeft age={profile.targetAge} count={countIn(data.unit, life.left, now)} unit={data.unit} />
        )}
      </StickyNote>
      <StickyNote x={240} y={510} size={270} tilt={2.5} color="#bfd9c4" shade="#a5c7ac">
        <MemoList memos={data.memos} now={now} />
        {/* Hidden while editing: the overlay already says how to leave. */}
        <div style={{ marginTop: "auto", textAlign: "right", fontSize: 21, opacity: editing ? 0 : 0.5 }}>Ctrl+Alt+M 으로 편집</div>
      </StickyNote>
      <Notebook x={595} y={285} w={810} h={445} tilt={-1}>
        <g transform="translate(43 345)">
          <LifeRow percent={life ? Math.floor(life.share * 1000) / 10 : profile ? 100 : 0} />
        </g>
      </Notebook>
    </>
  );
}

/** `null` once the target age is reached: remaining() throws then, and the wallpaper must keep drawing. */
function lifeAt(birth: Date, targetAge: number, now: Date) {
  try {
    const left = remaining(birth, targetAge, now);
    return { left, share: livedShare(birth, left.end, now) };
  } catch {
    return null;
  }
}

function TimeLeft({ age, count, unit }: { age: number; count: number; unit: TimeUnit }) {
  const text = fmt.format(count);
  return (
    <div style={{ textAlign: "center", whiteSpace: "nowrap" }}>
      <div style={{ fontSize: 30 }}>{age}세까지</div>
      {/* Hours need six digits, so longer numbers are written smaller. */}
      <div style={{ fontSize: text.length > 5 ? 84 : 112, lineHeight: "112px", color: RED_PEN }}>{text}</div>
      <div style={{ fontSize: 38, lineHeight: 1 }}>{UNIT_LABEL[unit]}</div>
    </div>
  );
}

const Message = ({ children }: { children: React.ReactNode }) => <div style={{ fontSize: 30, lineHeight: 1.25, wordBreak: "keep-all" }}>{children}</div>;

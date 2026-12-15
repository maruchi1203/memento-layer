// The wallpaper: remaining time as numbers on the left, the life grid on the right.
import { useMemo } from "react";
import { parseLocalDate, remaining } from "../lib/time";
import { useDataFile, useNow } from "../shell/useDataFile";
import { LifeGrid } from "./LifeGrid";
import { MemoList } from "./MemoList";
import { EditOverlay, useEditMode } from "./EditOverlay";

const fmt = new Intl.NumberFormat("ko-KR");

export function Wallpaper() {
  const data = useDataFile();
  const now = useNow();
  const editing = useEditMode();
  const profile = data?.profile;
  // Parse once per birth date, not once per second.
  const birth = useMemo(
    () => (profile ? parseLocalDate(profile.birthDate) : null),
    [profile?.birthDate],
  );

  if (!data) return <Screen />;
  if (!profile || !birth) {
    return (
      <Screen>
        <p style={{ opacity: 0.6 }}>
          트레이 아이콘을 눌러 생년월일을 입력하세요.
        </p>
      </Screen>
    );
  }

  let left;
  try {
    left = remaining(birth, profile.targetAge, now);
  } catch {
    // remaining() throws once the target age is reached; the wallpaper must keep drawing.
    return (
      <Screen>
        <p style={{ opacity: 0.6 }}>
          {profile.targetAge}세를 지났어요. 설정에서 목표 나이를 바꿀 수 있어요.
        </p>
      </Screen>
    );
  }
  const seconds = Math.floor((left.end.getTime() - now.getTime()) / 1000);

  return (
    <Screen>
      <section style={{ flex: "0 0 38%", paddingLeft: "6vw" }}>
        <div style={{ letterSpacing: "0.4em", fontSize: 13, opacity: 0.45 }}>
          MEMENTO MORI
        </div>
        <div style={{ marginTop: 8, fontSize: 18, opacity: 0.6 }}>
          {profile.targetAge}세까지 남은 시간
        </div>
        <div
          style={{
            fontSize: "11vh",
            fontWeight: 200,
            lineHeight: 1.05,
            marginTop: 24,
          }}
        >
          {fmt.format(left.weeks)}
          <span style={{ fontSize: "0.3em", marginLeft: 8, opacity: 0.6 }}>
            주
          </span>
        </div>
        <div
          style={{
            fontSize: "3.2vh",
            fontWeight: 300,
            opacity: 0.75,
            marginTop: 8,
          }}
        >
          {fmt.format(left.months)}개월 · {fmt.format(left.days)}일
        </div>
        <div style={{ fontSize: "2.4vh", marginTop: 40, color: "#ff5a1f" }}>
          {fmt.format(seconds)}초
        </div>
        {/* Hidden while editing: the overlay already says how to leave. */}
        <div style={{ fontSize: "1.3vh", marginTop: 8, opacity: editing ? 0 : 0.35 }}>
          Ctrl+Alt+M 으로 메모 편집
        </div>
        <MemoList memos={data.memos} now={now} lifeEnd={left.end} />
      </section>
      <section style={{ flex: 1, height: "82vh", paddingRight: "5vw" }}>
        <LifeGrid birth={birth} targetAge={profile.targetAge} now={now} memos={data.memos} />
      </section>
      {editing && <EditOverlay data={data} />}
    </Screen>
  );
}

function Screen({ children }: { children?: React.ReactNode }) {
  return (
    <main
      style={{
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b0b0c",
        color: "#e8e4dc",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {children}
    </main>
  );
}

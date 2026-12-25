// A desk with the time left on one sticky note, the memos on another,
// and a notebook where a life is being inked in.
import type { Life } from "../../lib/scene";
import { Stage } from "../Stage";
import type { Theme, ThemeProps } from "../theme";
import { Desk } from "./Desk";
import { LifeRow } from "./LifeRow";
import { MemoList } from "./MemoList";
import { INK, RED_PEN } from "./palette";
import { Notebook, StickyNote } from "./Paper";
import { Watch } from "./Watch";
import "./desk.css";

const fmt = new Intl.NumberFormat("ko-KR");

export const desk: Theme = { id: "desk", name: "책상", Component: DeskTheme };

function DeskTheme({ life, percent, memos, now, shortcut, editing }: ThemeProps) {
  return (
    <Stage width={1672} height={941} background="#c3a383" color={INK} fontFamily='"Nanum Pen Script", "Malgun Gothic", cursive'>
      <Desk />
      <Watch x={1545} y={700} hours={now.getHours()} minutes={now.getMinutes()} />
      <StickyNote x={215} y={190} size={270} tilt={-3} color="#f6dc7a" shade="#e6c658">
        <TimeLeft life={life} />
      </StickyNote>
      <StickyNote x={240} y={510} size={270} tilt={2.5} color="#bfd9c4" shade="#a5c7ac">
        <MemoList memos={memos} />
        {/* Hidden while editing: the overlay already says how to leave. */}
        <div style={{ marginTop: "auto", textAlign: "right", fontSize: 21, opacity: editing ? 0 : 0.5 }}>{shortcut} 으로 편집</div>
      </StickyNote>
      <Notebook x={595} y={285} w={810} h={445} tilt={-1}>
        <g transform="translate(43 345)">
          <LifeRow percent={percent} />
        </g>
      </Notebook>
    </Stage>
  );
}

function TimeLeft({ life }: { life: Life }) {
  if (life.state === "setup") return <Message>트레이 아이콘을 눌러 생년월일을 입력하세요.</Message>;
  if (life.state === "done") return <Message>{life.targetAge}세를 지났어요. 설정에서 목표 나이를 바꿀 수 있어요.</Message>;
  const text = fmt.format(life.count);
  return (
    <div style={{ textAlign: "center", whiteSpace: "nowrap" }}>
      <div style={{ fontSize: 30 }}>{life.targetAge}세까지</div>
      {/* Hours need six digits, so longer numbers are written smaller. */}
      <div style={{ fontSize: text.length > 5 ? 84 : 112, lineHeight: "112px", color: RED_PEN }}>{text}</div>
      <div style={{ fontSize: 38, lineHeight: 1 }}>{life.unit}</div>
    </div>
  );
}

const Message = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontSize: 30, lineHeight: 1.25, wordBreak: "keep-all" }}>{children}</div>
);

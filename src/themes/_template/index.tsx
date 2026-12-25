// Starting point for a new theme: copy this folder, then change the four marked places.
// It is plain on purpose, but it already handles every state the app can be in.
import type { Life } from "../../lib/scene";
import { Stage } from "../Stage";
import type { Theme, ThemeProps } from "../theme";

// 1. Rename the export, and give it an id and a name of its own. Then list it in ../index.ts.
export const template: Theme = { id: "template", name: "템플릿", Component: TemplateTheme };

const INK = "#e8e6e1";
const BAR = { x: 200, y: 560, width: 1520, height: 24 };

function TemplateTheme({ life, percent, memos, shortcut, editing }: ThemeProps) {
  return (
    <Stage width={1920} height={1080} background="#22262b" color={INK} fontFamily='"Segoe UI", "Malgun Gothic", sans-serif'>
      {/* 2. The scenery. Draw past the edges if it should also fill wider screens. */}
      <circle cx={1700} cy={200} r={320} fill="#2b3037" />

      {/* 3. The time left, and how much of life is gone. */}
      <text x={BAR.x} y={420} fontSize={120} fill={INK}>{timeText(life)}</text>
      <rect {...BAR} rx={12} fill="#3a4149" />
      <rect {...BAR} rx={12} width={(BAR.width * percent) / 100} fill={INK} />

      {/* 4. The memos. foreignObject holds HTML, so long titles can wrap or shorten. */}
      <foreignObject x={BAR.x} y={680} width={BAR.width} height={260}>
        {memos.slice(0, 4).map((memo) => (
          <div key={memo.id} style={{ display: "flex", gap: 16, fontSize: 32, lineHeight: 1.5, whiteSpace: "nowrap" }}>
            <span style={{ color: memo.color }}>●</span>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{memo.title}</span>
            <span style={{ opacity: 0.6 }}>{memo.dDay}</span>
          </div>
        ))}
      </foreignObject>

      {!editing && <text x={BAR.x} y={1010} fontSize={22} fill={INK} opacity={0.5}>{shortcut} 으로 편집</text>}
    </Stage>
  );
}

function timeText(life: Life): string {
  switch (life.state) {
    case "setup":
      return "생년월일을 입력하세요";
    case "done":
      return `${life.targetAge}세를 지났어요`;
    case "counting":
      return `${life.count.toLocaleString("ko-KR")}${life.unit}`;
  }
}

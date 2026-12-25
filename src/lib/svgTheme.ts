// A theme that is one SVG file with {{names}} in it. Plain TS so Node can test it.
// src-tauri/memento-core/src/starter-theme.svg lists every name for the people who write themes.
import type { Life, Scene } from "./scene.ts";

const MEMO_SLOTS = 5;
/** SVG text can't shorten itself, so a long title is cut here. */
const MAX_TITLE = 24;

export function fillSvg(svg: string, scene: Scene): string {
  const values = new Map(Object.entries(valuesOf(scene)));
  // An unknown name stays visible, so a typo shows up on screen instead of vanishing.
  return svg.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, name: string) => escapeXml(values.get(name) ?? whole));
}

/** What the settings window calls the theme: its <title>, else the file name. */
export function svgName(file: string, svg: string): string {
  const title = /<title[^>]*>([^<]*)<\/title>/.exec(svg)?.[1].trim();
  return title || file.replace(/\.svg$/i, "");
}

function valuesOf({ life, percent, memos, now, shortcut }: Scene): Record<string, string> {
  const counting = life.state === "counting";
  const minutes = now.getMinutes();
  const values: Record<string, string> = {
    count: counting ? life.count.toLocaleString("ko-KR") : "",
    unit: counting ? life.unit : "",
    targetAge: life.state === "setup" ? "" : String(life.targetAge),
    message: messageOf(life),
    percent: String(percent),
    share: (percent / 100).toFixed(3),
    hourAngle: String((now.getHours() % 12) * 30 + minutes / 2),
    minuteAngle: String(minutes * 6),
    shortcut,
    memoMore: memos.length > MEMO_SLOTS ? `외 ${memos.length - MEMO_SLOTS}개` : "",
  };
  for (let i = 0; i < MEMO_SLOTS; i++) {
    const memo = memos[i];
    const title = [...(memo?.title ?? "")]; // By character, so an emoji is never cut in half.
    values[`memo${i + 1}`] = title.length > MAX_TITLE ? title.slice(0, MAX_TITLE - 1).join("") + "…" : title.join("");
    values[`memo${i + 1}Day`] = memo?.dDay ?? "";
    values[`memo${i + 1}Color`] = memo?.color ?? "none";
  }
  return values;
}

function messageOf(life: Life): string {
  if (life.state === "setup") return "트레이 아이콘을 눌러 생년월일을 입력하세요";
  if (life.state === "done") return `${life.targetAge}세를 지났어요`;
  return "";
}

/** Memo titles are free text, and one "<" would make the whole picture invalid. */
function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

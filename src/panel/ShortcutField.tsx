// Shows the edit shortcut and records a new one from the keyboard.
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { platformOf, shortcutFrom, shortcutLabel } from "../lib/shortcut";
import { COLOR, quietButton, row } from "./styles";

type Props = { value: string; onChange: (shortcut: string) => Promise<void> };

export function ShortcutField({ value, onChange }: Props) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Another app may have taken it before this one started.
    invoke<boolean>("shortcut_works").then((works) => !works && setError("지금은 동작하지 않아요. 다른 단축키로 바꿔 보세요."));
  }, []);

  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.key === "Escape") return setRecording(false);
      const next = shortcutFrom(e);
      if (!next) return;
      setRecording(false);
      invoke("set_shortcut", { keys: next })
        .then(() => onChange(next))
        .then(() => setError(""), (e) => setError(String(e)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [recording, onChange]);

  return (
    <div style={{ ...row, marginBottom: 0 }}>
      메모 편집 단축키
      <button onClick={() => { setRecording(!recording); setError(""); }} aria-label="메모 편집 단축키 바꾸기" style={quietButton}>
        {recording ? "새 단축키를 누르세요" : shortcutLabel(value, platformOf(navigator.userAgent))}
      </button>
      <span aria-live="polite" style={{ fontSize: 13, color: error ? COLOR.error : COLOR.quiet }}>
        {error || (recording ? "Esc를 누르면 취소돼요." : "눌러서 바꿀 수 있어요.")}
      </span>
    </div>
  );
}

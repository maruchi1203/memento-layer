// Shown on the wallpaper only in edit mode (see lib/shortcut.ts), when the window has been
// pulled out from behind the icons and can take clicks and typing.
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { AppData } from "../lib/data";
import { MemoSection } from "./MemoSection";
import { COLOR, button, card, h2, input, row } from "../panel/styles";
import "../panel/scroll.css";

const leave = () => invoke("edit_mode", { on: false });

export function useEditMode(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    invoke<boolean>("is_edit_mode").then(setOn);
    const unlisten = listen<boolean>("edit-mode", (e) => setOn(e.payload));
    return () => {
      unlisten.then((off) => off());
    };
  }, []);
  return on;
}

export function EditOverlay({ data, shortcut }: { data: AppData; shortcut: string }) {
  // Esc goes back behind the icons, like closing a dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="scroll" style={{ position: "fixed", boxSizing: "border-box", maxHeight: "80vh", left: "50%", bottom: "6vh", transform: "translateX(-50%)", width: "min(880px, 90vw)", boxShadow: "0 12px 48px rgba(0,0,0,0.6)", ...card }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ ...h2, margin: 0, flex: 1 }}>편집 모드 · 메모</h2>
        <span style={{ fontSize: 12, color: COLOR.quiet, marginRight: 12 }}>Esc 또는 {shortcut} 단축키로 돌아가기</span>
        <button onClick={leave} style={{ ...button, padding: "4px 12px" }}>완료</button>
      </div>
      <MemoSection data={data} styles={{ input, button, row }} />
    </div>
  );
}

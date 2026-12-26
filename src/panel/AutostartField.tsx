// Whether the app starts with the computer. The system is asked each time the window
// gets focus, because it can also be switched off elsewhere, such as in Task Manager.
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { COLOR, row } from "./styles";

type Props = { onChange: (on: boolean) => Promise<void> };

export function AutostartField({ onChange }: Props) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const ask = () => invoke<boolean>("autostart_enabled").then(setOn);
    ask();
    window.addEventListener("focus", ask);
    return () => window.removeEventListener("focus", ask);
  }, []);

  async function change(next: boolean) {
    try {
      await invoke("set_autostart", { on: next });
      await onChange(next);
      setOn(next);
      setError("");
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <label style={{ ...row, marginBottom: 0 }}>
      <input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} style={{ width: 18, height: 18, margin: 0, accentColor: COLOR.accent }} />
      컴퓨터를 켜면 자동으로 시작
      <span aria-live="polite" style={{ fontSize: 13, color: COLOR.error }}>{error}</span>
    </label>
  );
}

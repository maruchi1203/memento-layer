// Settings window, opened from the tray. Closing it only hides it (see lib.rs).
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { remaining, parseLocalDate } from "../lib/time";
import { saveData, useDataFile } from "../shell/useDataFile";
import { validateProfile } from "./validate";
import { MemoSection } from "./MemoSection";
import { button, card, h2, input, page, row } from "./styles";

const fmt = new Intl.NumberFormat("ko-KR");

export function Panel() {
  const data = useDataFile();
  const [birthDate, setBirthDate] = useState("");
  // Keep what the user typed as text. Storing Number(text) turns "" into 0, and the
  // input then shows "0" and grows to "08" when they type 8.
  const [ageText, setAgeText] = useState("80");
  const targetAge = ageText === "" ? NaN : Number(ageText);
  const [status, setStatus] = useState("");

  // Fill the form once the file has loaded (and again if the MCP server changes it).
  useEffect(() => {
    if (data?.profile) {
      setBirthDate(data.profile.birthDate);
      setAgeText(String(data.profile.targetAge));
    }
  }, [data?.profile?.birthDate, data?.profile?.targetAge]);

  const error = validateProfile(birthDate, targetAge, new Date());
  const preview = error ? null : previewWeeks(birthDate, targetAge);

  async function save() {
    if (!data || error) return;
    await saveData({ ...data, profile: { birthDate, targetAge } });
    setStatus("저장했어요. 바탕화면에 바로 반영돼요.");
  }

  return (
    <main style={page}>
      <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Memento Layer</h1>

      <section style={card}>
        <h2 style={h2}>나</h2>
        <label style={row}>
          생년월일
          <input type="date" value={birthDate} onChange={(e) => { setBirthDate(e.target.value); setStatus(""); }} style={input} />
        </label>
        <label style={row}>
          목표 나이
          <input type="number" value={ageText} onChange={(e) => { setAgeText(e.target.value); setStatus(""); }} style={{ ...input, width: 80 }} />
          세까지
        </label>
        <p style={{ minHeight: 20, margin: "12px 0", color: error ? "#ff7a5c" : "rgba(232,228,220,0.6)" }}>
          {error ?? (preview !== null ? `남은 시간 ${fmt.format(preview)}주` : "")}
        </p>
        <button onClick={save} disabled={!data || !!error} style={button}>저장</button>
        <span style={{ marginLeft: 12, opacity: 0.6 }}>{status}</span>
      </section>

      <section style={card}>
        <h2 style={h2}>메모</h2>
        {data ? <MemoSection data={data} styles={{ input, button, row }} /> : null}
      </section>

      <Diagnostics />
    </main>
  );
}

function previewWeeks(birthDate: string, targetAge: number): number | null {
  try {
    return remaining(parseLocalDate(birthDate), targetAge, new Date()).weeks;
  } catch {
    return null;
  }
}

/** How the wallpaper is attached, plus a button to try again. Useful in bug reports. */
function Diagnostics() {
  const [info, setInfo] = useState<{ mode: string; build: string }>();
  useEffect(() => {
    const refresh = () => invoke<{ mode: string; build: string }>("attach_info").then(setInfo);
    refresh();
    const unlisten = listen("attach-changed", refresh);
    return () => {
      unlisten.then((off) => off());
    };
  }, []);
  return (
    <footer style={{ marginTop: "auto", fontSize: 12, opacity: 0.5, display: "flex", gap: 12, alignItems: "center" }}>
      바탕화면 연결: {info?.mode ?? "…"} · Windows build {info?.build ?? "…"}
      <button onClick={() => invoke("reattach")} style={{ ...button, padding: "4px 10px", fontSize: 12 }}>다시 붙이기</button>
    </footer>
  );
}

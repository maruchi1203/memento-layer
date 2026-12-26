// Settings window, opened from the tray. Closing it only hides it (see lib.rs).
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { UNIT_LABEL, type TimeUnit } from "../lib/data";
import { DEFAULT_SHORTCUT } from "../lib/shortcut";
import { countIn, remaining, parseLocalDate } from "../lib/time";
import { saveData, useDataFile } from "../shell/useDataFile";
import { THEMES, findTheme } from "../themes";
import { useFolderThemes } from "../themes/folder";
import { validateProfile } from "./validate";
import { AutostartField } from "./AutostartField";
import { ShortcutField } from "./ShortcutField";
import { COLOR, button, card, h2, input, page, quietButton, row } from "./styles";
import "./scroll.css";

const fmt = new Intl.NumberFormat("ko-KR");

const UNITS = Object.entries(UNIT_LABEL).map(([id, name]) => ({ id: id as TimeUnit, name }));

export function Panel() {
  const data = useDataFile();
  const themes = [...THEMES, ...useFolderThemes()];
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
  const unit = data?.unit ?? "week";
  const preview = error ? null : previewCount(birthDate, targetAge, unit);

  async function save() {
    if (!data || error) return;
    await saveData({ ...data, profile: { birthDate, targetAge } });
    setStatus("저장했어요. 바탕화면에 바로 반영돼요.");
  }

  return (
    <main className="scroll" style={page}>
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
        <p style={{ minHeight: 20, margin: "12px 0", color: error ? COLOR.error : COLOR.quiet }}>
          {error ?? (preview !== null ? `남은 시간 ${fmt.format(preview)}${UNIT_LABEL[unit]}` : "")}
        </p>
        <button onClick={save} disabled={!data || !!error} style={button}>저장</button>
        <span style={{ marginLeft: 12, color: COLOR.quiet }}>{status}</span>
      </section>

      {/* Saved on click: there is nothing to get wrong, so no save button. */}
      <section style={card}>
        <h2 style={h2}>바탕화면</h2>
        <div style={row}>
          남은 시간 단위
          <Choice label="남은 시간 단위" options={UNITS} value={unit} onPick={(unit) => data && saveData({ ...data, unit })} />
        </div>
        <div style={{ ...row, alignItems: "flex-start" }}>
          <span style={{ padding: "8px 0" }}>테마</span>
          <Choice label="테마" options={themes} value={findTheme(data?.theme ?? "", themes).id} onPick={(theme) => data && saveData({ ...data, theme })} />
        </div>
        <ThemeFolder />
      </section>

      <section style={card}>
        <h2 style={h2}>메모</h2>
        <ShortcutField value={data?.shortcut ?? DEFAULT_SHORTCUT} onChange={async (shortcut) => { if (data) await saveData({ ...data, shortcut }); }} />
      </section>

      <section style={card}>
        <h2 style={h2}>시작</h2>
        <AutostartField onChange={async (autostart) => { if (data) await saveData({ ...data, autostart }); }} />
      </section>

      <Diagnostics />
    </main>
  );
}

type ChoiceProps<T extends string> = { label: string; options: { id: T; name: string }[]; value: T; onPick: (id: T) => void };

/** A row of buttons where one is always picked. */
function Choice<T extends string>({ label, options, value, onPick }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {options.map(({ id, name }) => (
        <button key={id} aria-pressed={id === value} onClick={() => onPick(id)} style={id === value ? button : quietButton}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** The folder is watched, so new files appear in the list by themselves. */
function ThemeFolder() {
  const [error, setError] = useState("");
  return (
    <div style={{ ...row, marginBottom: 0 }}>
      <button onClick={() => invoke("open_themes_folder").then(() => setError(""), (e) => setError(String(e)))} style={quietButton}>
        테마 폴더 열기
      </button>
      <span style={{ fontSize: 13, color: error ? COLOR.error : COLOR.quiet }}>
        {error || "SVG 파일을 넣으면 위 목록에 나타나요. starter.svg를 복사해서 시작하세요."}
      </span>
    </div>
  );
}

function previewCount(birthDate: string, targetAge: number, unit: TimeUnit): number | null {
  const now = new Date();
  try {
    return countIn(unit, remaining(parseLocalDate(birthDate), targetAge, now), now);
  } catch {
    return null;
  }
}

/** How the wallpaper is attached, plus a button to try again. Useful in bug reports. */
function Diagnostics() {
  const [info, setInfo] = useState<{ mode: string; os: string }>();
  useEffect(() => {
    const refresh = () => invoke<{ mode: string; os: string }>("attach_info").then(setInfo);
    refresh();
    const unlisten = listen("attach-changed", refresh);
    return () => {
      unlisten.then((off) => off());
    };
  }, []);
  return (
    <footer style={{ fontSize: 12, color: COLOR.quiet, display: "flex", gap: 12, alignItems: "center" }}>
      바탕화면 연결: {info?.mode ?? "…"} · {info?.os ?? "…"}
      <button onClick={() => invoke("reattach")} style={{ ...quietButton, padding: "4px 10px", fontSize: 12 }}>다시 붙이기</button>
    </footer>
  );
}

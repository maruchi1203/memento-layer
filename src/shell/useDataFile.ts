// Reads data.json through Rust and re-reads it whenever Rust says it changed
// (saved by the panel, or edited by the MCP server).
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { AppData, parseData } from "../lib/data";

/** `undefined` until the first read finishes, so callers can tell "loading" from "empty". */
export function useDataFile(): AppData | undefined {
  const [data, setData] = useState<AppData>();

  useEffect(() => {
    const reload = () => invoke<string | null>("load_data").then((json) => setData(parseData(json)));
    reload();
    const unlisten = listen("data-changed", reload);
    return () => {
      unlisten.then((off) => off());
    };
  }, []);

  return data;
}

/** Writes the whole file. Every window (and the wallpaper) reloads through "data-changed". */
export function saveData(data: AppData): Promise<void> {
  return invoke("save_data", { json: JSON.stringify(data, null, 2) });
}

/** Current time, updated once a second: the wallpaper never needs more than that. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

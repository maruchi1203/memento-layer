// Shape of data.json, the one file shared by the wallpaper, the panel and the MCP server.
// This file is the reference for the format. Rust reads some of it (memento-core/src/data.rs).

import { DEFAULT_SHORTCUT } from "./shortcut.ts";

export type Profile = {
  /** "YYYY-MM-DD", parsed with parseLocalDate. */
  birthDate: string;
  targetAge: number;
};

export type Memo = {
  id: string;
  title: string;
  /** "YYYY-MM-DD". The period is optional, but start and end are always set together. */
  start?: string;
  /** "YYYY-MM-DD", inclusive. */
  end?: string;
  color: string;
};

/** What the wallpaper counts the remaining time in. */
export type TimeUnit = "week" | "day" | "hour";
export const UNIT_LABEL: Record<TimeUnit, string> = { week: "주", day: "일", hour: "시간" };

export type AppData = {
  version: 1;
  unit: TimeUnit;
  /** A theme's id. src/themes falls back to the default for one it doesn't know. */
  theme: string;
  /** Opens and closes edit mode, e.g. "Ctrl+Alt+KeyM". Rust reads it at startup. */
  shortcut: string;
  /** The user's choice. Rust reads it at startup (src-tauri/src/autostart.rs). */
  autostart: boolean;
  profile: Profile | null;
  memos: Memo[];
};

export const EMPTY_DATA: AppData = { version: 1, unit: "week", theme: "desk", shortcut: DEFAULT_SHORTCUT, autostart: true, profile: null, memos: [] };

/** Tolerates a missing or hand-edited file: anything unusable falls back to empty. */
export function parseData(json: string | null): AppData {
  if (!json) return EMPTY_DATA;
  try {
    const raw = JSON.parse(json);
    return {
      version: 1,
      // Files from before these settings existed have none of them.
      unit: raw?.unit === "day" || raw?.unit === "hour" ? raw.unit : "week",
      theme: typeof raw?.theme === "string" ? raw.theme : "desk",
      shortcut: typeof raw?.shortcut === "string" ? raw.shortcut : DEFAULT_SHORTCUT,
      autostart: raw?.autostart !== false,
      profile: raw?.profile?.birthDate ? { birthDate: raw.profile.birthDate, targetAge: Number(raw.profile.targetAge) || 80 } : null,
      memos: Array.isArray(raw?.memos) ? raw.memos : [],
    };
  } catch {
    return EMPTY_DATA;
  }
}

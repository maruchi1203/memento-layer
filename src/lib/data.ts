// Shape of data.json, the one file shared by the wallpaper, the panel and the MCP server.
// Rust never looks inside it, so this file is the single source of truth for the format.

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

export type AppData = {
  version: 1;
  unit: TimeUnit;
  profile: Profile | null;
  memos: Memo[];
};

export const EMPTY_DATA: AppData = { version: 1, unit: "week", profile: null, memos: [] };

/** Tolerates a missing or hand-edited file: anything unusable falls back to empty. */
export function parseData(json: string | null): AppData {
  if (!json) return EMPTY_DATA;
  try {
    const raw = JSON.parse(json);
    return {
      version: 1,
      // Files from before this setting existed have no unit.
      unit: raw?.unit === "day" || raw?.unit === "hour" ? raw.unit : "week",
      profile: raw?.profile?.birthDate ? { birthDate: raw.profile.birthDate, targetAge: Number(raw.profile.targetAge) || 80 } : null,
      memos: Array.isArray(raw?.memos) ? raw.memos : [],
    };
  } catch {
    return EMPTY_DATA;
  }
}

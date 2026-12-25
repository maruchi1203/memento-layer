// The edit shortcut as it is saved ("Ctrl+Alt+KeyM") and as people read it.
// Plain TS so Node can test it.

/** Same as DEFAULT in src-tauri/src/shortcut.rs. */
export const DEFAULT_SHORTCUT = "Ctrl+Alt+KeyM";

type Keys = Pick<KeyboardEvent, "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">;

/** `null` while only modifiers are down, or when none is: a bare key would steal typing. */
export function shortcutFrom(e: Keys): string | null {
  if (/^(Control|Alt|Shift|Meta|OS)/.test(e.code) || e.code === "") return null;
  if (!e.ctrlKey && !e.altKey && !e.metaKey) return null;
  const parts = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Super", e.code];
  return parts.filter(Boolean).join("+");
}

export type Platform = "mac" | "windows" | "linux";

const NAMES: Record<Platform, Record<string, string>> = {
  mac: { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Super: "⌘" },
  windows: { Super: "Win" },
  linux: {},
};

/** "Ctrl+Alt+M" on Windows and Linux, "⌃⌥M" on a Mac. */
export function shortcutLabel(shortcut: string, platform: Platform): string {
  const parts = shortcut.split("+").map((part) => NAMES[platform][part] ?? part.replace(/^(Key|Digit)(?=.$)/, ""));
  return parts.join(platform === "mac" ? "" : "+");
}

export function platformOf(userAgent: string): Platform {
  if (/Mac OS X|Macintosh/.test(userAgent)) return "mac";
  return /Windows/.test(userAgent) ? "windows" : "linux";
}

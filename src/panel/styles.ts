// Shared look for the panel and the edit-mode overlay on the wallpaper.
import type { CSSProperties } from "react";

// Text and background are complementary: opposite hues (35 and 215) far apart in lightness.
// Quiet text is a darker color, not see-through, so it stays readable on every background.
export const COLOR = {
  page: "hsl(215 32% 11%)",
  card: "hsl(215 30% 16%)",
  field: "hsl(215 35% 8%)",
  line: "hsl(215 20% 34%)",
  text: "hsl(35 75% 90%)",
  quiet: "hsl(35 28% 68%)",
  accent: "hsl(35 92% 60%)",
  onAccent: "hsl(215 45% 10%)",
  error: "hsl(8 100% 74%)",
};

export const page: CSSProperties = { height: "100vh", boxSizing: "border-box", padding: 32, display: "grid", alignContent: "start", gap: 20, background: COLOR.page, color: COLOR.text };
// Sets its own text color, because the overlay puts it on a wallpaper with a color of its own.
export const card: CSSProperties = { background: COLOR.card, color: COLOR.text, borderRadius: 12, padding: 24 };
export const h2: CSSProperties = { fontSize: 14, fontWeight: 600, color: COLOR.quiet, margin: "0 0 16px" };
export const row: CSSProperties = { display: "flex", alignItems: "center", gap: 12, marginBottom: 12 };
export const input: CSSProperties = { background: COLOR.field, color: COLOR.text, border: `1px solid ${COLOR.line}`, borderRadius: 6, padding: "6px 10px", font: "inherit", colorScheme: "dark" };
export const button: CSSProperties = { background: COLOR.accent, color: COLOR.onAccent, border: "1px solid transparent", borderRadius: 6, padding: "8px 18px", font: "inherit", fontWeight: 600, cursor: "pointer" };
export const quietButton: CSSProperties = { ...button, background: COLOR.field, color: COLOR.text, borderColor: COLOR.line };

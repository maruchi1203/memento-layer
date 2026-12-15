// Shared look for the panel and the edit-mode overlay on the wallpaper.
import type { CSSProperties } from "react";

export const page: CSSProperties = { minHeight: "100vh", boxSizing: "border-box", padding: 32, display: "flex", flexDirection: "column", gap: 20, background: "#141416", color: "#e8e4dc" };
export const card: CSSProperties = { background: "#1c1c1f", borderRadius: 12, padding: 24 };
export const h2: CSSProperties = { fontSize: 14, fontWeight: 600, opacity: 0.7, margin: "0 0 16px" };
export const row: CSSProperties = { display: "flex", alignItems: "center", gap: 12, marginBottom: 12 };
export const input: CSSProperties = { background: "#0b0b0c", color: "#e8e4dc", border: "1px solid #333", borderRadius: 6, padding: "6px 10px", font: "inherit", colorScheme: "dark" };
export const button: CSSProperties = { background: "#ff5a1f", color: "#0b0b0c", border: 0, borderRadius: 6, padding: "8px 18px", font: "inherit", fontWeight: 600, cursor: "pointer" };

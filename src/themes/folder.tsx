// Themes from the user's folder. The SVG is shown through <img>, where scripts and
// outside links in it don't work, so a theme from a stranger can't touch the app.
import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { fillSvg, svgName } from "../lib/svgTheme";
import type { Theme, ThemeProps } from "./theme";

type ThemeFile = { file: string; svg: string };

/** Empty until the folder has been read. Rust says when a file in it changes. */
export function useFolderThemes(): Theme[] {
  const [themes, setThemes] = useState<Theme[]>([]);
  useEffect(() => {
    const reload = () => invoke<ThemeFile[]>("list_themes").then((files) => setThemes(files.map(toTheme)));
    reload();
    const unlisten = listen("themes-changed", reload);
    return () => {
      unlisten.then((off) => off());
    };
  }, []);
  return themes;
}

const toTheme = ({ file, svg }: ThemeFile): Theme => ({
  // The prefix keeps a file called desk.svg apart from the built-in desk.
  id: `file:${file}`,
  name: svgName(file, svg),
  Component: (props) => <SvgPicture svg={svg} {...props} />,
});

function SvgPicture({ svg, editing: _, ...scene }: ThemeProps & { svg: string }) {
  const filled = fillSvg(svg, scene);
  // The clock ticks every second, but the picture only changes when a value in it does.
  const src = useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(filled)}`, [filled]);
  return <img src={src} alt="" decoding="sync" style={{ display: "block", width: "100vw", height: "100vh" }} />;
}

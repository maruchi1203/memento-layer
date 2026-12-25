import type { ComponentType } from "react";
import type { Scene } from "../lib/scene";

/** What every theme gets. `editing` is true while the edit overlay covers the wallpaper. */
export type ThemeProps = Scene & { editing: boolean };

export type Theme = {
  /** Saved in data.json, so never change it after a release. */
  id: string;
  /** Shown in the settings window. */
  name: string;
  Component: ComponentType<ThemeProps>;
};

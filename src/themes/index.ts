// The themes built into the app. The user's own come from a folder (see folder.tsx).
// To add a built-in one, copy _template and list it here (see README.md).
import { template } from "./_template";
import { desk } from "./desk";
import type { Theme } from "./theme";

/** The first one is the default. The template is only offered while developing. */
export const THEMES: Theme[] = [desk, ...(import.meta.env.DEV ? [template] : [])];

/** Falls back to the default, so a file that names a removed theme still shows something. */
export function findTheme(id: string, themes: Theme[]): Theme {
  return themes.find((theme) => theme.id === id) ?? THEMES[0];
}

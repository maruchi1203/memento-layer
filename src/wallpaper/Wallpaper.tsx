// The wallpaper window: works out the scene and hands it to the chosen theme.
import { buildScene } from "../lib/scene";
import { platformOf } from "../lib/shortcut";
import { useDataFile, useNow } from "../shell/useDataFile";
import { THEMES, findTheme } from "../themes";
import { useFolderThemes } from "../themes/folder";
import { EditOverlay, useEditMode } from "./EditOverlay";

export function Wallpaper() {
  const data = useDataFile();
  const now = useNow();
  const editing = useEditMode();
  const folderThemes = useFolderThemes();
  if (!data) return null;

  const { Component } = findTheme(data.theme, [...THEMES, ...folderThemes]);
  const scene = buildScene(data, now, platformOf(navigator.userAgent));
  return (
    <>
      <Component {...scene} editing={editing} />
      {editing && <EditOverlay data={data} shortcut={scene.shortcut} />}
    </>
  );
}

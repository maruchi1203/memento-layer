import React from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { Wallpaper } from "./wallpaper/Wallpaper";
import { Panel } from "./panel/Panel";

// Both windows load the same page; the window label decides which screen to show.
const label = getCurrentWebviewWindow().label;

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {label === "wallpaper" ? <Wallpaper /> : <Panel />}
  </React.StrictMode>,
);

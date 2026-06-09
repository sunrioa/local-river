import React from "react";
import { createRoot } from "react-dom/client";
import { RiverGuiApp } from "./App";
import { loadDesktopGuiProps } from "./desktopBootstrap";

async function renderApp(): Promise<void> {
  const desktopProps = await loadDesktopGuiProps();

  createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <RiverGuiApp {...desktopProps} />
    </React.StrictMode>
  );
}

void renderApp();

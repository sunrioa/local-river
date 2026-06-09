import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { registerElectronDesktopIpcHandlers } from "./electronIpcHandlers";
import { createNodeDesktopBoundary } from "./nodeDesktopBoundary";

const __dirname = dirname(fileURLToPath(import.meta.url));

let mainWindow: BrowserWindow | undefined;

async function createMainWindow(): Promise<void> {
  const boundary = createNodeDesktopBoundary({
    settingsPath: join(app.getPath("userData"), "local-river-settings.json"),
    defaultVaultPath: process.env.LOCAL_RIVER_VAULT_PATH
  });
  registerElectronDesktopIpcHandlers(ipcMain, boundary, { dialog });

  mainWindow = new BrowserWindow({
    width: 1420,
    height: 920,
    minWidth: 1080,
    minHeight: 720,
    title: "Local River",
    backgroundColor: "#111315",
    webPreferences: {
      preload: join(__dirname, "electronPreload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }: { url: string }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  await loadRenderer(mainWindow);

  if (process.env.LOCAL_RIVER_OPEN_DEVTOOLS === "1") {
    mainWindow.webContents.openDevTools({ mode: "detach" });
  }
}

async function loadRenderer(window: BrowserWindow): Promise<void> {
  const devUrl = process.env.LOCAL_RIVER_GUI_URL;
  if (devUrl) {
    await window.loadURL(devUrl);
    return;
  }

  const rendererHtml = resolve(__dirname, "../../gui/dist/index.html");
  if (!existsSync(rendererHtml)) {
    await window.loadURL(
      `data:text/html,${encodeURIComponent(
        "<main style=\"font-family:system-ui;padding:32px\"><h1>Local River GUI build not found</h1><p>Run npm run gui:build before starting the desktop app.</p></main>"
      )}`
    );
    return;
  }

  await window.loadFile(rendererHtml);
}

app.whenReady().then(() => {
  void createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

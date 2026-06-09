import { contextBridge, ipcRenderer } from "electron";
import { createElectronPreloadApi } from "./electronPreloadApi";

contextBridge.exposeInMainWorld(
  "localRiverDesktop",
  createElectronPreloadApi((channel, ...args) => ipcRenderer.invoke(channel, ...args))
);

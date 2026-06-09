import type { RiverLanguage } from "../../../src/types";
import {
  canPickLocalVault,
  loadGuiVaultIndexFromDirectoryHandle,
  pickAndLoadGuiVaultIndex,
  type BrowserDirectoryHandle
} from "./browserVaultReader";
import type { RiverGuiVaultIndex } from "./guiVaultAdapter";
import { createGuiTaskThread } from "./taskCreation";

export interface RiverGuiVaultSession<THandle = unknown> {
  handle: THandle;
  index: RiverGuiVaultIndex;
}

export interface CreateRiverGuiTaskThreadInput<THandle = unknown> {
  handle: THandle;
  index: RiverGuiVaultIndex;
  title: string;
  providerId: string;
  model: string;
  language: RiverLanguage;
}

export interface RiverGuiVaultStore<THandle = unknown> {
  canPickVault(): boolean;
  pickVault(riverRoot?: string): Promise<RiverGuiVaultSession<THandle>>;
  reloadVault(handle: THandle, riverRoot?: string): Promise<RiverGuiVaultIndex>;
  createTaskThread(input: CreateRiverGuiTaskThreadInput<THandle>): Promise<string>;
}

export const browserGuiVaultStore: RiverGuiVaultStore<BrowserDirectoryHandle> = {
  canPickVault: canPickLocalVault,
  pickVault: pickAndLoadGuiVaultIndex,
  reloadVault: loadGuiVaultIndexFromDirectoryHandle,
  createTaskThread: ({ handle, index, title, providerId, model, language }) =>
    createGuiTaskThread({
      vaultHandle: handle,
      index,
      title,
      providerId,
      model,
      language
    })
};

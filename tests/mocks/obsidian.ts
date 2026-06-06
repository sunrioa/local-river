export interface WorkspaceLeaf {
  setViewState(state: unknown): Promise<void>;
}

export interface TAbstractFile {
  path: string;
}

export interface TFile extends TAbstractFile {
  basename: string;
  extension: string;
}

export interface Vault {
  getAbstractFileByPath(path: string): TAbstractFile | null;
  createFolder(path: string): Promise<void>;
  create(path: string, content: string): Promise<TFile>;
  read(file: TFile): Promise<string>;
  process(file: TFile, update: (content: string) => string): Promise<string>;
  getMarkdownFiles(): TFile[];
}

export class Notice {
  constructor(public message: string) {}
}

export class Plugin {
  app: {
    vault: Vault;
    workspace: {
      getRightLeaf(split: boolean): WorkspaceLeaf;
      revealLeaf(leaf: WorkspaceLeaf): void;
    };
  } = {
    vault: {
      getAbstractFileByPath: () => null,
      createFolder: async () => undefined,
      create: async (path: string) => ({ path, basename: path, extension: "md" }),
      read: async () => "",
      process: async (_file: TFile, update: (content: string) => string) => update(""),
      getMarkdownFiles: () => []
    },
    workspace: {
      getRightLeaf: () => ({ setViewState: async () => undefined }),
      revealLeaf: () => undefined
    }
  };
  addRibbonIcon(): HTMLElement {
    return document.createElement("button");
  }
  addCommand(_command: unknown): void {}
  addSettingTab(): void {}
  registerView(): void {}
  registerEvent(): void {}
  loadData(): Promise<unknown> {
    return Promise.resolve(undefined);
  }
  saveData(): Promise<void> {
    return Promise.resolve();
  }
}

export class PluginSettingTab {
  containerEl: HTMLElement = document.createElement("div");
  constructor(public app: unknown, public plugin: Plugin) {}
  display(): void {}
}

export class Setting {
  constructor(public containerEl: HTMLElement) {}
  setName(): this {
    return this;
  }
  setDesc(): this {
    return this;
  }
  addText(callback?: (component: { setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    callback?.({ setValue: () => undefined, onChange: () => undefined });
    return this;
  }
  addDropdown(callback?: (component: { addOption(value: string, display: string): void; setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    callback?.({ addOption: () => undefined, setValue: () => undefined, onChange: () => undefined });
    return this;
  }
  addButton(callback?: (component: { setButtonText(value: string): void; onClick(callback: () => void): void }) => void): this {
    callback?.({ setButtonText: () => undefined, onClick: () => undefined });
    return this;
  }
}

export class ItemView {
  contentEl: HTMLElement = document.createElement("div");
  constructor(public leaf: unknown) {}
  getViewType(): string {
    return "";
  }
  getDisplayText(): string {
    return "";
  }
  async onOpen(): Promise<void> {}
  async onClose(): Promise<void> {}
}

export function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/$/g, "");
}

export interface RequestUrlParam {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export async function requestUrl(_params: RequestUrlParam): Promise<{ json: unknown; text: string; status: number }> {
  return { json: {}, text: "", status: 200 };
}

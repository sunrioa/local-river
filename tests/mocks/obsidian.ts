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
  on(name: string, callback: (file: TAbstractFile) => void): unknown;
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
      getMarkdownFiles: () => [],
      on: () => ({})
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
  settingEl: HTMLElement;
  nameEl: HTMLElement;
  descEl: HTMLElement;
  controlEl: HTMLElement;

  constructor(public containerEl: HTMLElement) {
    this.settingEl = containerEl.createDiv({ cls: "setting-item" });
    const infoEl = this.settingEl.createDiv({ cls: "setting-item-info" });
    this.nameEl = infoEl.createDiv({ cls: "setting-item-name" });
    this.descEl = infoEl.createDiv({ cls: "setting-item-description" });
    this.controlEl = this.settingEl.createDiv({ cls: "setting-item-control" });
  }
  setName(name: string): this {
    this.nameEl.textContent = name;
    return this;
  }
  setDesc(desc: string): this {
    this.descEl.textContent = desc;
    return this;
  }
  addText(callback?: (component: { inputEl: HTMLInputElement; setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    const inputEl = document.createElement("input");
    inputEl.type = "text";
    this.controlEl.appendChild(inputEl);
    callback?.({
      inputEl,
      setValue: (value: string) => {
        inputEl.value = value;
      },
      onChange: (handler: (value: string) => void) => {
        inputEl.addEventListener("change", () => {
          void handler(inputEl.value);
        });
      }
    });
    return this;
  }
  addDropdown(callback?: (component: { selectEl: HTMLSelectElement; addOption(value: string, display: string): void; setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    const selectEl = document.createElement("select");
    this.controlEl.appendChild(selectEl);
    callback?.({
      selectEl,
      addOption: (value: string, display: string) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = display;
        selectEl.appendChild(option);
      },
      setValue: (value: string) => {
        selectEl.value = value;
      },
      onChange: (handler: (value: string) => void) => {
        selectEl.addEventListener("change", () => {
          void handler(selectEl.value);
        });
      }
    });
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

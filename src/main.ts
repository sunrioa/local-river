import { normalizePath, Notice, Plugin, type TAbstractFile, type WorkspaceLeaf } from "obsidian";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "./constants";
import type { ContextSource, ProviderProfile, RiverSettings } from "./types";
import { RiverSettingTab } from "./settings/RiverSettingTab";
import { mergeSettings } from "./settings/settingsStore";
import { RiverWorkspaceView } from "./ui/RiverWorkspaceView";
import { buildProvider, findProviderProfile } from "./providers/providerRegistry";
import { TaskThreadService } from "./services/taskThreadService";
import { ObsidianRiverVault, type RiverVault } from "./vault/RiverVault";
import { t } from "./i18n";
import { isTaskThreadMarkdownPath, syncOpenActions } from "./services/actionSyncService";
import { keywordSearch, type SearchableNote } from "./services/keywordRetriever";
import { runRiver } from "./services/riverAgent";
import { buildRiverPaths, slugifyTitle } from "./vault/riverPaths";
import {
  buildContextPreview,
  findProjectContextFiles,
  parseDecisionRecords,
  parseMemoryDocument,
  parseSkillDocuments,
  type RiverContextPreview
} from "./core";
import { renderContextPreview } from "./ui/renderers";

export default class LocalRiverPlugin extends Plugin {
  declare settings: RiverSettings;
  private actionSyncQueue: Promise<void> = Promise.resolve();

  async onload(): Promise<void> {
    this.settings = mergeSettings((await this.loadData()) as Partial<RiverSettings> | undefined);
    this.addSettingTab(new RiverSettingTab(this));
    this.registerView(VIEW_TYPE_RIVER_WORKSPACE, (leaf: WorkspaceLeaf) => new RiverWorkspaceView(leaf, this));
    this.addRibbonIcon("workflow", PLUGIN_NAME, () => {
      void this.activateView();
    });
    this.addCommand({
      id: "open-river-workspace",
      name: "Open task workspace",
      callback: () => {
        void this.activateView();
      }
    });
    this.registerActionSyncEvents();
  }

  async activateView(): Promise<void> {
    const leaf = this.app.workspace?.getRightLeaf(true);
    if (!leaf) {
      new Notice(t(this.settings.language, "notice.workspaceUnavailable"));
      return;
    }

    await leaf.setViewState({ type: VIEW_TYPE_RIVER_WORKSPACE, active: true });
    this.app.workspace?.revealLeaf(leaf);
    new Notice(t(this.settings.language, "notice.workspaceOpened"));
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async createTaskFromWorkspace(root: HTMLElement): Promise<void> {
    if (!this.app.vault) {
      new Notice(t(this.settings.language, "notice.vaultUnavailable"));
      return;
    }

    const titleInput = root.querySelector<HTMLInputElement>(".local-river-task-title");
    const title = titleInput?.value.trim();
    if (!title) {
      new Notice(t(this.settings.language, "notice.enterTaskTitle"));
      return;
    }

    try {
      const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
      const provider = this.findWorkspaceProvider(providerSelect?.value);
      const channelId = root.querySelector<HTMLInputElement>(".local-river-channel-id")?.value.trim() || "default";
      const riverVault = new ObsidianRiverVault(this.app.vault);
      const service = new TaskThreadService(riverVault, this.settings.riverRoot);
      const date = new Date().toISOString().slice(0, 10);
      const path = await service.createTask(title, provider.id, provider.defaultModel, date, this.settings.language, channelId);
      await this.syncOpenActionsSafely();
      new Notice(t(this.settings.language, "notice.taskCreated", { path }));
    } catch {
      new Notice(t(this.settings.language, "notice.taskCreateFailed"));
    }
  }

  async askRiverFromWorkspace(root: HTMLElement): Promise<void> {
    if (!this.app.vault) {
      new Notice(t(this.settings.language, "notice.vaultUnavailable"));
      return;
    }

    const title = this.readTaskTitle(root);
    if (!title) {
      new Notice(t(this.settings.language, "notice.enterTaskTitle"));
      return;
    }

    const promptInput = root.querySelector<HTMLTextAreaElement>(".local-river-prompt");
    const prompt = promptInput?.value.trim();
    if (!prompt) {
      new Notice(t(this.settings.language, "notice.enterRiverPrompt"));
      return;
    }

    const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
    const providerProfile = this.findWorkspaceProvider(providerSelect?.value);
    if (providerProfile.apiKey.trim().length === 0) {
      new Notice(t(this.settings.language, "notice.providerApiKeyMissing"));
      return;
    }

    const askButton = root.querySelector<HTMLButtonElement>(".local-river-ask");
    this.setAskRiverBusy(askButton, true);
    try {
      const riverVault = new ObsidianRiverVault(this.app.vault);
      const service = new TaskThreadService(riverVault, this.settings.riverRoot);
      const path = await this.resolveTaskThreadPath(riverVault, service, title, providerProfile);
      const threadMarkdown = await riverVault.read(path);
      const notes = await this.loadSearchableNotes(riverVault, path);
      const sources = keywordSearch(notes, prompt, this.settings.excludedPaths, this.settings.keywordResultLimit);
      renderContextPreview(root, this.buildWorkspaceContextPreview(threadMarkdown, prompt, notes, sources), this.settings.language);
      const turn = await runRiver({
        provider: buildProvider(providerProfile),
        model: providerProfile.defaultModel,
        threadMarkdown,
        prompt,
        timestamp: new Date().toISOString(),
        sources
      });

      await service.appendTurn(path, turn);
      await this.syncOpenActionsSafely();
      if (promptInput) {
        promptInput.value = "";
      }
      new Notice(t(this.settings.language, "notice.riverResponseAppended", { path }));
    } catch {
      new Notice(t(this.settings.language, "notice.riverAskFailed"));
    } finally {
      this.setAskRiverBusy(askButton, false);
    }
  }

  async previewContextFromWorkspace(root: HTMLElement): Promise<void> {
    if (!this.app.vault) {
      new Notice(t(this.settings.language, "notice.vaultUnavailable"));
      return;
    }

    const title = this.readTaskTitle(root);
    if (!title) {
      new Notice(t(this.settings.language, "notice.enterTaskTitle"));
      return;
    }

    const prompt = root.querySelector<HTMLTextAreaElement>(".local-river-prompt")?.value.trim() ?? "";

    try {
      const riverVault = new ObsidianRiverVault(this.app.vault);
      const existingPath = this.findTaskThreadPath(riverVault, title);
      const threadMarkdown = existingPath ? await riverVault.read(existingPath) : `# ${title}\n`;
      const notes = await this.loadSearchableNotes(riverVault, existingPath);
      const sources = prompt ? keywordSearch(notes, prompt, this.settings.excludedPaths, this.settings.keywordResultLimit) : [];
      const preview = this.buildWorkspaceContextPreview(threadMarkdown, prompt, notes, sources);
      renderContextPreview(root, preview, this.settings.language);
      new Notice(t(this.settings.language, "notice.contextPreviewUpdated"));
    } catch {
      new Notice(t(this.settings.language, "notice.contextPreviewFailed"));
    }
  }

  private findWorkspaceProvider(selectedProviderId: string | undefined): ProviderProfile {
    const selectedProvider = this.settings.providers.find((provider) => provider.id === selectedProviderId);
    if (selectedProvider) {
      return selectedProvider;
    }

    return findProviderProfile(this.settings.providers, this.settings.defaultProviderId);
  }

  private readTaskTitle(root: HTMLElement): string | undefined {
    const title = root.querySelector<HTMLInputElement>(".local-river-task-title")?.value.trim();
    return title && title.length > 0 ? title : undefined;
  }

  private async resolveTaskThreadPath(
    vault: RiverVault,
    service: TaskThreadService,
    title: string,
    providerProfile: ProviderProfile
  ): Promise<string> {
    const existingPath = this.findTaskThreadPath(vault, title);
    if (existingPath) {
      return existingPath;
    }

    return service.createTask(
      title,
      providerProfile.id,
      providerProfile.defaultModel,
      new Date().toISOString().slice(0, 10),
      this.settings.language,
      "default"
    );
  }

  private findTaskThreadPath(vault: RiverVault, title: string): string | undefined {
    const slug = slugifyTitle(title) || "untitled-task";
    const paths = buildRiverPaths(this.settings.riverRoot);
    const slugPattern = new RegExp(`^\\d{4}-\\d{2}-\\d{2}_${escapeRegExp(slug)}(?:-\\d+)?\\.md$`);
    return vault
      .listMarkdownFiles()
      .map((file) => normalizePath(file.path))
      .filter((path) => path.startsWith(`${paths.threads}/`) && slugPattern.test(path.split("/").pop() ?? ""))
      .sort()
      .at(-1);
  }

  private async loadSearchableNotes(vault: RiverVault, currentThreadPath: string | undefined): Promise<SearchableNote[]> {
    const currentPath = currentThreadPath ? normalizePath(currentThreadPath) : undefined;
    const notes: SearchableNote[] = [];
    for (const file of vault.listMarkdownFiles()) {
      const path = normalizePath(file.path);
      if ((currentPath && path === currentPath) || !path.endsWith(".md")) {
        continue;
      }
      const content = await vault.read(path);
      notes.push({
        path,
        title: extractMarkdownTitle(content) ?? file.basename ?? path.split("/").pop() ?? path,
        content
      });
    }
    return notes;
  }

  private buildWorkspaceContextPreview(
    threadMarkdown: string,
    prompt: string,
    notes: SearchableNote[],
    keywordSources: ContextSource[]
  ): RiverContextPreview {
    const projectContextFiles = findProjectContextFiles(notes);
    const memoryDocuments = projectContextFiles
      .filter((file) => file.kind === "memory")
      .map((file) => parseMemoryDocument(file.content, { path: file.path }));
    const decisions = projectContextFiles
      .filter((file) => file.kind === "decisions")
      .flatMap((file) => parseDecisionRecords(file.content, file.path));
    const skills = parseSkillDocuments(notes);

    return buildContextPreview({
      threadMarkdown,
      prompt,
      projectContextFiles,
      memoryDocuments,
      decisions,
      skills,
      keywordSources
    });
  }

  private setAskRiverBusy(button: HTMLButtonElement | null, busy: boolean): void {
    if (!button) {
      return;
    }
    button.disabled = busy;
    button.textContent = busy ? t(this.settings.language, "workspace.askRiver") : t(this.settings.language, "workspace.askRiver");
  }

  private registerActionSyncEvents(): void {
    const vault = this.app.vault;
    this.registerEvent(
      vault.on("create", (file: TAbstractFile) => {
        this.syncActionsIfTaskThreadChanged(file);
      })
    );
    this.registerEvent(
      vault.on("modify", (file: TAbstractFile) => {
        this.syncActionsIfTaskThreadChanged(file);
      })
    );
    this.registerEvent(
      vault.on("delete", (file: TAbstractFile) => {
        this.syncActionsIfTaskThreadChanged(file);
      })
    );
  }

  private syncActionsIfTaskThreadChanged(file: TAbstractFile): void {
    if (!isTaskThreadMarkdownPath(file.path, this.settings.riverRoot)) {
      return;
    }

    void this.syncOpenActionsSafely();
  }

  private async syncOpenActionsSafely(): Promise<void> {
    this.actionSyncQueue = this.actionSyncQueue.then(
      () => this.runOpenActionsSync(),
      () => this.runOpenActionsSync()
    );
    return this.actionSyncQueue;
  }

  private async runOpenActionsSync(): Promise<void> {
    try {
      await syncOpenActions(new ObsidianRiverVault(this.app.vault), this.settings.riverRoot, this.settings.language);
    } catch {
      new Notice(t(this.settings.language, "notice.actionSyncFailed"));
    }
  }
}

function extractMarkdownTitle(markdown: string): string | undefined {
  return /^#\s+(.+?)\s*$/m.exec(markdown)?.[1]?.trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

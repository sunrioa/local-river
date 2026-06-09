export type RiverGuiLanguage = "en" | "zh-CN";

export interface RiverGuiCopy {
  actions: string;
  actionOwner: string;
  actionStatus: string;
  actionText: string;
  actor: string;
  agentSessions: string;
  agentCorrection: string;
  agentCommand: string;
  correctionSent: (sessionId: string) => string;
  correctionDeliveryFailed: string;
  correctionPlaceholder: string;
  launchAgent: string;
  launchingAgent: string;
  launchAgentType: string;
  launchAgentWorktree: string;
  launchAgentArgs: string;
  launchAgentInitialPrompt: string;
  launchAgentTransport: string;
  agentLaunched: (sessionId: string, transport?: string) => string;
  agentOutput: string;
  agentRuntime: string;
  changedFiles: string;
  gitDiff: string;
  testResult: string;
  noAgentOutput: string;
  noChangedFiles: string;
  noGitDiff: string;
  runtimeSnapshotUnavailable: string;
  terminalRequiredHint: string;
  askRiver: string;
  askingRiver: string;
  addProvider: string;
  apiKey: string;
  apiKeyPlaceholder: string;
  baseUrl: string;
  bridgeOffline: string;
  bridgeOnline: string;
  bridgeChecking: string;
  bridgeUrl: string;
  bridgeToken: string;
  cancel: string;
  chinese: string;
  context: string;
  createTask: string;
  creatingTask: string;
  decisionBody: string;
  decisionStatus: string;
  decisionTopic: string;
  decisions: string;
  english: string;
  eventAction: string;
  eventDecision: string;
  eventStatusChange: string;
  eventType: string;
  loadVaultBeforeCreate: string;
  keywordSources: string;
  language: string;
  loadVault: string;
  loadingVault: string;
  localFirstWorkspace: string;
  memory: string;
  model: string;
  managedBridge: string;
  managedBridgeAvailable: string;
  managedBridgeUnavailable: string;
  managedBridgeStarted: string;
  managedBridgeStopped: string;
  startBridge: string;
  startingBridge: string;
  stopBridge: string;
  stoppingBridge: string;
  defaultModel: string;
  defaultProvider: string;
  newTask: string;
  noActions: string;
  noAgentSessions: string;
  noContext: string;
  noTasks: string;
  openActions: string;
  openCount: (count: number) => string;
  approvedAt: string;
  approvedBy: string;
  approvedPatterns: string;
  approvePattern: string;
  approvingPattern: string;
  blockedPatternChannels: string;
  loadingPatterns: string;
  noApprovedPatterns: string;
  noPatternCandidates: string;
  patternApproved: (title: string) => string;
  patternCandidates: string;
  patternEvidence: string;
  patternSource: string;
  patterns: string;
  previewContext: string;
  previewingContext: string;
  refreshPatterns: string;
  contextPreviewUpdated: (count: number) => string;
  prompt: string;
  provider: string;
  providerId: string;
  providerName: string;
  providerOptions: string;
  providerProfiles: string;
  providerSettingsSaved: string;
  providerSettingsSavedInMemory: string;
  providerSettingsStorage: (writable: boolean) => string;
  providerTestFailed: string;
  providerTestSucceeded: (latencyMs: number) => string;
  providerType: string;
  refresh: string;
  record: string;
  recordTimelineEvent: string;
  recordingTimelineEvent: string;
  saveSettings: string;
  saveProviders: string;
  saveTimelineEvent: string;
  savingProviders: string;
  settings: string;
  statusFrom: string;
  statusTo: string;
  taskCreated: (path: string) => string;
  taskProviderUpdated: (providerId: string, model: string) => string;
  taskTitle: string;
  testProvider: string;
  testingProvider: string;
  loadingProviders: string;
  removeProvider: string;
  timelineEventSaved: (type: string) => string;
  timelineRequiredFields: string;
  taskThreadExcerpt: string;
  tasks: string;
  threads: string;
  vaultPickerUnsupported: string;
  vaultPreview: string;
  vaultPathSetting: string;
}

const COPY: Record<RiverGuiLanguage, RiverGuiCopy> = {
  en: {
    actions: "Actions",
    actionOwner: "Owner",
    actionStatus: "Action status",
    actionText: "Action",
    actor: "Actor",
    agentSessions: "Agent sessions",
    agentCorrection: "Send correction",
    agentCommand: "Command",
    correctionSent: (sessionId: string) => `Correction queued for ${sessionId}.`,
    correctionDeliveryFailed: "Delivery failed; the session is not currently injectable.",
    correctionPlaceholder: "Reviewer guidance for the selected agent session",
    launchAgent: "Launch agent",
    launchingAgent: "Launching...",
    launchAgentType: "Agent type",
    launchAgentWorktree: "Worktree",
    launchAgentArgs: "Args",
    launchAgentInitialPrompt: "Initial prompt",
    launchAgentTransport: "Transport",
    agentLaunched: (sessionId: string, transport?: string) => `Agent launched: ${sessionId}${transport ? ` (${transport})` : ""}.`,
    agentOutput: "Output",
    agentRuntime: "Runtime",
    changedFiles: "Changed files",
    gitDiff: "Git diff",
    testResult: "Test result",
    noAgentOutput: "No output captured yet",
    noChangedFiles: "No changed files",
    noGitDiff: "No diff yet",
    runtimeSnapshotUnavailable: "Runtime snapshot unavailable",
    terminalRequiredHint: "This agent requires a terminal. Relaunch Codex or Claude Code with PTY transport.",
    askRiver: "Ask River",
    askingRiver: "Asking...",
    addProvider: "Add provider",
    apiKey: "API key",
    apiKeyPlaceholder: "Paste key to set or replace",
    baseUrl: "Base URL",
    bridgeOffline: "Bridge offline",
    bridgeOnline: "Bridge online",
    bridgeChecking: "Checking bridge",
    bridgeUrl: "Bridge URL",
    bridgeToken: "Bridge token",
    cancel: "Cancel",
    chinese: "中文",
    context: "Context",
    createTask: "Create task",
    creatingTask: "Creating...",
    decisionBody: "Decision",
    decisionStatus: "Decision status",
    decisionTopic: "Topic",
    decisions: "Decisions",
    english: "EN",
    eventAction: "Action",
    eventDecision: "Decision",
    eventStatusChange: "Status change",
    eventType: "Event type",
    loadVaultBeforeCreate: "Load a writable Vault before creating a task.",
    keywordSources: "Keyword sources",
    language: "Language",
    loadVault: "Load vault",
    loadingVault: "Loading vault...",
    localFirstWorkspace: "Local-first workspace",
    memory: "Memory",
    model: "Model",
    managedBridge: "Managed Bridge",
    managedBridgeAvailable: "Desktop-managed local Bridge",
    managedBridgeUnavailable: "Managed Bridge is only available in the desktop shell.",
    managedBridgeStarted: "Managed Bridge started.",
    managedBridgeStopped: "Managed Bridge stopped.",
    startBridge: "Start Bridge",
    startingBridge: "Starting...",
    stopBridge: "Stop Bridge",
    stoppingBridge: "Stopping...",
    defaultModel: "Default model",
    defaultProvider: "Default provider",
    newTask: "New task",
    noActions: "No open actions",
    noAgentSessions: "No agent sessions",
    noContext: "No context sources",
    noTasks: "No River task threads",
    openActions: "Open actions",
    openCount: (count: number) => `${count} open`,
    approvedAt: "Approved at",
    approvedBy: "Approved by",
    approvedPatterns: "Approved patterns",
    approvePattern: "Approve",
    approvingPattern: "Approving...",
    blockedPatternChannels: "Pattern mining blocked",
    loadingPatterns: "Loading patterns...",
    noApprovedPatterns: "No approved patterns",
    noPatternCandidates: "No pattern candidates",
    patternApproved: (title: string) => `Pattern approved: ${title}`,
    patternCandidates: "Pattern candidates",
    patternEvidence: "Evidence",
    patternSource: "Source",
    patterns: "Patterns",
    previewContext: "Preview context",
    previewingContext: "Previewing...",
    refreshPatterns: "Refresh patterns",
    contextPreviewUpdated: (count: number) => `Context preview updated from ${count} keyword sources.`,
    prompt: "Prompt",
    provider: "Provider",
    providerId: "Provider ID",
    providerName: "Name",
    providerOptions: "Provider options",
    providerProfiles: "Provider profiles",
    providerSettingsSaved: "Provider settings saved to the Bridge config file.",
    providerSettingsSavedInMemory: "Provider settings saved in the running Bridge. Add RIVER_BRIDGE_CONFIG for persistence across restarts.",
    providerSettingsStorage: (writable: boolean) => (writable ? "Bridge config writable" : "Runtime only"),
    providerTestFailed: "Provider test failed",
    providerTestSucceeded: (latencyMs: number) => `Provider test passed in ${latencyMs} ms.`,
    providerType: "Type",
    refresh: "Refresh vault preview",
    record: "Record",
    recordTimelineEvent: "Record timeline event",
    recordingTimelineEvent: "Saving...",
    saveSettings: "Save settings",
    saveProviders: "Save providers",
    saveTimelineEvent: "Save event",
    savingProviders: "Saving providers...",
    settings: "Settings",
    statusFrom: "From",
    statusTo: "To",
    taskCreated: (path: string) => `Task created: ${path}`,
    taskProviderUpdated: (providerId: string, model: string) => `Task Provider saved: ${providerId} / ${model}`,
    taskTitle: "Task title",
    testProvider: "Test",
    testingProvider: "Testing...",
    loadingProviders: "Loading Provider settings...",
    removeProvider: "Remove provider",
    timelineEventSaved: (type: string) => `Timeline ${type} saved.`,
    timelineRequiredFields: "Fill the required timeline fields before saving.",
    taskThreadExcerpt: "Task thread excerpt",
    tasks: "Tasks",
    threads: "Threads",
    vaultPickerUnsupported: "This browser cannot select a local Vault folder. Use Chrome or a desktop shell.",
    vaultPreview: "Preview data",
    vaultPathSetting: "Vault path"
  },
  "zh-CN": {
    actions: "行动项",
    actionOwner: "负责人",
    actionStatus: "行动项状态",
    actionText: "行动项",
    actor: "记录人",
    agentSessions: "Agent 会话",
    agentCorrection: "发送纠偏",
    agentCommand: "命令",
    correctionSent: (sessionId: string) => `已为 ${sessionId} 排队纠偏。`,
    correctionDeliveryFailed: "投递失败；该会话当前不可注入。",
    correctionPlaceholder: "给选中的 Agent 会话发送纠偏提示",
    launchAgent: "启动 Agent",
    launchingAgent: "正在启动...",
    launchAgentType: "Agent 类型",
    launchAgentWorktree: "Worktree",
    launchAgentArgs: "参数",
    launchAgentInitialPrompt: "初始提示词",
    launchAgentTransport: "传输模式",
    agentLaunched: (sessionId: string, transport?: string) => `Agent 已启动：${sessionId}${transport ? `（${transport}）` : ""}。`,
    agentOutput: "输出流",
    agentRuntime: "运行状态",
    changedFiles: "变更文件",
    gitDiff: "Git Diff",
    testResult: "测试结果",
    noAgentOutput: "暂无输出",
    noChangedFiles: "暂无变更文件",
    noGitDiff: "暂无 diff",
    runtimeSnapshotUnavailable: "运行快照不可用",
    terminalRequiredHint: "该 Agent 需要真实终端。请用 PTY 传输模式重新启动 Codex 或 Claude Code。",
    askRiver: "询问 River",
    askingRiver: "正在询问...",
    addProvider: "新增 Provider",
    apiKey: "API Key",
    apiKeyPlaceholder: "粘贴 Key 以设置或替换",
    baseUrl: "Base URL",
    bridgeOffline: "Bridge 离线",
    bridgeOnline: "Bridge 在线",
    bridgeChecking: "正在检查 Bridge",
    bridgeUrl: "Bridge 地址",
    bridgeToken: "Bridge Token",
    cancel: "取消",
    chinese: "中文",
    context: "上下文",
    createTask: "创建任务",
    creatingTask: "正在创建...",
    decisionBody: "决策内容",
    decisionStatus: "决策状态",
    decisionTopic: "主题",
    decisions: "决策",
    english: "EN",
    eventAction: "行动项",
    eventDecision: "决策",
    eventStatusChange: "状态变更",
    eventType: "事件类型",
    loadVaultBeforeCreate: "请先加载一个可写 Vault，再创建任务。",
    keywordSources: "关键词来源",
    language: "语言",
    loadVault: "加载 Vault",
    loadingVault: "正在加载 Vault...",
    localFirstWorkspace: "本地优先工作台",
    memory: "记忆",
    model: "模型",
    managedBridge: "托管 Bridge",
    managedBridgeAvailable: "桌面壳托管的本地 Bridge",
    managedBridgeUnavailable: "托管 Bridge 仅在桌面壳中可用。",
    managedBridgeStarted: "托管 Bridge 已启动。",
    managedBridgeStopped: "托管 Bridge 已停止。",
    startBridge: "启动 Bridge",
    startingBridge: "正在启动...",
    stopBridge: "停止 Bridge",
    stoppingBridge: "正在停止...",
    defaultModel: "默认模型",
    defaultProvider: "默认 Provider",
    newTask: "新建任务",
    noActions: "暂无未完成行动项",
    noAgentSessions: "暂无 Agent 会话",
    noContext: "暂无上下文来源",
    noTasks: "暂无 River 任务线程",
    openActions: "未完成行动项",
    openCount: (count: number) => `${count} 未完成`,
    approvedAt: "采纳时间",
    approvedBy: "采纳人",
    approvedPatterns: "已采纳 Pattern",
    approvePattern: "采纳",
    approvingPattern: "采纳中...",
    blockedPatternChannels: "禁止挖掘 Pattern 的频道",
    loadingPatterns: "正在加载 Pattern...",
    noApprovedPatterns: "暂无已采纳 Pattern",
    noPatternCandidates: "暂无 Pattern 候选",
    patternApproved: (title: string) => `Pattern 已采纳：${title}`,
    patternCandidates: "Pattern 候选",
    patternEvidence: "证据",
    patternSource: "来源",
    patterns: "Pattern",
    previewContext: "预览上下文",
    previewingContext: "正在预览...",
    refreshPatterns: "刷新 Pattern",
    contextPreviewUpdated: (count: number) => `上下文预览已更新，关键词来源 ${count} 个。`,
    prompt: "提示词",
    provider: "Provider",
    providerId: "Provider ID",
    providerName: "名称",
    providerOptions: "Provider 选项",
    providerProfiles: "Provider 配置",
    providerSettingsSaved: "Provider 设置已保存到 Bridge 配置文件。",
    providerSettingsSavedInMemory: "Provider 设置已保存到当前 Bridge 进程。配置 RIVER_BRIDGE_CONFIG 后可跨重启持久化。",
    providerSettingsStorage: (writable: boolean) => (writable ? "Bridge 配置可写" : "仅当前运行时"),
    providerTestFailed: "Provider 测试失败",
    providerTestSucceeded: (latencyMs: number) => `Provider 测试通过，用时 ${latencyMs} ms。`,
    providerType: "类型",
    refresh: "刷新 Vault 预览",
    record: "记录",
    recordTimelineEvent: "记录时间线事件",
    recordingTimelineEvent: "正在保存...",
    saveSettings: "保存设置",
    saveProviders: "保存 Provider",
    saveTimelineEvent: "保存事件",
    savingProviders: "正在保存 Provider...",
    settings: "设置",
    statusFrom: "原状态",
    statusTo: "新状态",
    taskCreated: (path: string) => `任务已创建：${path}`,
    taskProviderUpdated: (providerId: string, model: string) => `任务 Provider 已保存：${providerId} / ${model}`,
    taskTitle: "任务标题",
    testProvider: "测试",
    testingProvider: "测试中...",
    loadingProviders: "正在加载 Provider 设置...",
    removeProvider: "删除 Provider",
    timelineEventSaved: (type: string) => `时间线 ${type} 已保存。`,
    timelineRequiredFields: "请先填写时间线事件的必填字段。",
    taskThreadExcerpt: "任务线程摘录",
    tasks: "任务",
    threads: "线程",
    vaultPickerUnsupported: "当前浏览器不能选择本地 Vault 文件夹。请使用 Chrome 或桌面壳。",
    vaultPreview: "预览数据",
    vaultPathSetting: "Vault 路径"
  }
};

export function getGuiCopy(language: RiverGuiLanguage): RiverGuiCopy {
  return COPY[language];
}

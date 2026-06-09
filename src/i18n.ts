import type { RiverLanguage } from "./types";

export type TranslationKey =
  | "settings.language.name"
  | "settings.language.desc"
  | "settings.language.zh"
  | "settings.language.en"
  | "settings.riverFolder.name"
  | "settings.riverFolder.desc"
  | "settings.defaultProvider.name"
  | "settings.defaultProvider.desc"
  | "settings.providerSection.name"
  | "settings.providerSection.desc"
  | "settings.providerName.name"
  | "settings.providerName.desc"
  | "settings.baseUrl.name"
  | "settings.baseUrl.desc"
  | "settings.apiKey.name"
  | "settings.apiKey.desc"
  | "settings.defaultModel.name"
  | "settings.defaultModel.desc"
  | "workspace.tasks"
  | "workspace.active"
  | "workspace.waiting"
  | "workspace.blocked"
  | "workspace.closed"
  | "workspace.currentThread"
  | "workspace.context"
  | "workspace.previewContext"
  | "workspace.newTask"
  | "workspace.askRiver"
  | "workspace.syncActions"
  | "workspace.taskTitle"
  | "workspace.channel"
  | "workspace.provider"
  | "workspace.prompt"
  | "workspace.writeHint"
  | "workspace.currentTaskThread"
  | "workspace.keywordRetrieval"
  | "workspace.decisionsAndActions"
  | "workspace.contextPreviewEmpty"
  | "workspace.contextPreviewThread"
  | "workspace.timeline"
  | "workspace.contextPreviewProject"
  | "workspace.contextPreviewMemory"
  | "workspace.contextPreviewDecisions"
  | "workspace.contextPreviewSkills"
  | "workspace.contextPreviewSources"
  | "notice.workspaceUnavailable"
  | "notice.workspaceOpened"
  | "notice.vaultUnavailable"
  | "notice.enterTaskTitle"
  | "notice.enterRiverPrompt"
  | "notice.providerApiKeyMissing"
  | "notice.taskCreated"
  | "notice.riverResponseAppended"
  | "notice.riverAskFailed"
  | "notice.actionSyncFailed"
  | "notice.taskCreateFailed"
  | "notice.contextPreviewUpdated"
  | "notice.contextPreviewFailed";

const COPY: Record<RiverLanguage, Partial<Record<TranslationKey, string>>> = {
  "zh-CN": {
    "settings.language.name": "界面语言",
    "settings.language.desc": "Local River 插件界面和新建任务模板使用的语言。",
    "settings.language.zh": "中文",
    "settings.language.en": "English",
    "settings.riverFolder.name": "River 文件夹",
    "settings.riverFolder.desc": "用于保存任务线程、行动项、决策和 Pattern 的文件夹。",
    "settings.defaultProvider.name": "默认 Provider",
    "settings.defaultProvider.desc": "任务未单独选择 Provider 时使用的默认配置。",
    "settings.providerSection.name": "Provider 配置",
    "settings.providerSection.desc": "API Key 会保存到 Obsidian 插件数据，不写入 River Markdown。",
    "settings.providerName.name": "显示名称",
    "settings.providerName.desc": "Provider 在工作区下拉框中的名称。",
    "settings.baseUrl.name": "Base URL",
    "settings.baseUrl.desc": "OpenAI-compatible 接口地址，例如 https://api.openai.com/v1。",
    "settings.apiKey.name": "API Key",
    "settings.apiKey.desc": "远程模型 API Key。任务创建不会调用模型。",
    "settings.defaultModel.name": "默认模型",
    "settings.defaultModel.desc": "该 Provider 默认写入任务线程的模型名。",
    "workspace.tasks": "任务",
    "workspace.active": "进行中",
    "workspace.waiting": "等待中",
    "workspace.blocked": "已阻塞",
    "workspace.closed": "已关闭",
    "workspace.currentThread": "当前线程",
    "workspace.context": "上下文",
    "workspace.previewContext": "预览上下文",
    "workspace.newTask": "新建任务",
    "workspace.askRiver": "询问 River",
    "workspace.syncActions": "同步行动项",
    "workspace.taskTitle": "任务标题",
    "workspace.channel": "频道",
    "workspace.provider": "Provider",
    "workspace.prompt": "围绕当前任务继续排查...",
    "workspace.writeHint": "新任务会写入 River/Threads，并以 Markdown 作为事实来源。",
    "workspace.currentTaskThread": "当前任务线程",
    "workspace.keywordRetrieval": "Vault 关键词检索",
    "workspace.decisionsAndActions": "决策与行动项",
    "workspace.contextPreviewEmpty": "尚未生成上下文预览",
    "workspace.contextPreviewThread": "当前任务线程",
    "workspace.timeline": "时间线",
    "workspace.contextPreviewProject": "项目上下文",
    "workspace.contextPreviewMemory": "长期记忆",
    "workspace.contextPreviewDecisions": "决策记录",
    "workspace.contextPreviewSkills": "技能",
    "workspace.contextPreviewSources": "关键词来源",
    "notice.workspaceUnavailable": "Local River 工作区不可用",
    "notice.workspaceOpened": "Local River 工作区已打开",
    "notice.vaultUnavailable": "Local River 无法访问当前 Vault",
    "notice.enterTaskTitle": "请先输入任务标题",
    "notice.enterRiverPrompt": "请先输入要询问 River 的问题",
    "notice.providerApiKeyMissing": "请先配置所选 Provider 的 API Key",
    "notice.taskCreated": "已创建 River 任务：{path}",
    "notice.riverResponseAppended": "River 已回复：{path}",
    "notice.riverAskFailed": "River 请求失败，请检查 Provider 配置、网络和模型名称。",
    "notice.actionSyncFailed": "River 行动项索引同步失败，请检查 River/Actions/open.md 路径权限。",
    "notice.taskCreateFailed": "无法创建 River 任务，请检查 River 设置和 Vault 权限。",
    "notice.contextPreviewUpdated": "上下文预览已更新",
    "notice.contextPreviewFailed": "上下文预览失败，请检查 River 文件和 Vault 权限。"
  },
  en: {
    "settings.language.name": "Language",
    "settings.language.desc": "Language used by the Local River UI and new task templates.",
    "settings.language.zh": "中文",
    "settings.language.en": "English",
    "settings.riverFolder.name": "River folder",
    "settings.riverFolder.desc": "Folder used for task threads, actions, decisions, and patterns.",
    "settings.defaultProvider.name": "Default provider",
    "settings.defaultProvider.desc": "Provider used when a task does not override it.",
    "settings.providerSection.name": "Provider settings",
    "settings.providerSection.desc": "API keys are saved in Obsidian plugin data, not River Markdown.",
    "settings.providerName.name": "Display name",
    "settings.providerName.desc": "Name shown in the workspace provider picker.",
    "settings.baseUrl.name": "Base URL",
    "settings.baseUrl.desc": "OpenAI-compatible endpoint, for example https://api.openai.com/v1.",
    "settings.apiKey.name": "API key",
    "settings.apiKey.desc": "Remote model API key. Creating a task does not call the model.",
    "settings.defaultModel.name": "Default model",
    "settings.defaultModel.desc": "Model written to task threads for this provider.",
    "workspace.tasks": "Tasks",
    "workspace.active": "Active",
    "workspace.waiting": "Waiting",
    "workspace.blocked": "Blocked",
    "workspace.closed": "Closed",
    "workspace.currentThread": "Current thread",
    "workspace.context": "Context",
    "workspace.previewContext": "Preview context",
    "workspace.newTask": "New task",
    "workspace.askRiver": "Ask River",
    "workspace.syncActions": "Sync actions",
    "workspace.taskTitle": "Task title",
    "workspace.channel": "Channel",
    "workspace.provider": "Provider",
    "workspace.prompt": "Ask River about this task",
    "workspace.writeHint": "New tasks are written to River/Threads with Markdown as the source of truth.",
    "workspace.currentTaskThread": "Current task thread",
    "workspace.keywordRetrieval": "Vault keyword retrieval",
    "workspace.decisionsAndActions": "Decisions and actions",
    "workspace.contextPreviewEmpty": "No context preview yet",
    "workspace.contextPreviewThread": "Current task thread",
    "workspace.timeline": "Timeline",
    "workspace.contextPreviewProject": "Project context",
    "workspace.contextPreviewMemory": "Memory",
    "workspace.contextPreviewDecisions": "Decisions",
    "workspace.contextPreviewSkills": "Skills",
    "workspace.contextPreviewSources": "Keyword sources",
    "notice.workspaceUnavailable": "Local River workspace is unavailable",
    "notice.workspaceOpened": "Local River workspace opened",
    "notice.vaultUnavailable": "Local River vault is unavailable",
    "notice.enterTaskTitle": "Enter a task title first",
    "notice.enterRiverPrompt": "Enter a question for River first",
    "notice.providerApiKeyMissing": "Configure an API key for the selected Provider first",
    "notice.taskCreated": "Created River task: {path}",
    "notice.riverResponseAppended": "River replied: {path}",
    "notice.riverAskFailed": "River request failed. Check Provider settings, network, and model name.",
    "notice.actionSyncFailed": "Could not sync the River action index. Check permissions for River/Actions/open.md.",
    "notice.taskCreateFailed": "Could not create River task. Check your River settings and vault permissions.",
    "notice.contextPreviewUpdated": "Context preview updated",
    "notice.contextPreviewFailed": "Could not build the context preview. Check River files and vault permissions."
  }
};

const TASK_THREAD_SECTIONS: Record<RiverLanguage, string[]> = {
  "zh-CN": ["当前目标", "背景", "已知约束", "固定上下文", "排查记录", "时间线", "River 回合", "决策", "行动项", "Pattern 候选", "最终总结"],
  en: ["Current Goal", "Background", "Known Constraints", "Pinned Context", "Investigation Log", "Timeline", "River Turns", "Decisions", "Actions", "Pattern Candidates", "Final Summary"]
};

export function t(language: RiverLanguage, key: string, params: Record<string, string> = {}): string {
  const template = COPY[language][key as TranslationKey] ?? COPY.en[key as TranslationKey] ?? key;
  return Object.entries(params).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), template);
}

export function getTaskThreadSections(language: RiverLanguage): string[] {
  return TASK_THREAD_SECTIONS[language];
}

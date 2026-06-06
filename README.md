# Local River

Local River 是一个 Obsidian 插件，用来把 AI 协作围绕“具体任务/项目”沉淀成 Markdown：任务线程、排查记录、决策、行动项和 Pattern 候选都写在 Vault 里的 `River/` 文件夹下。

当前 MVP 已支持：

- 打开 Local River 工作区
- 中英文界面切换
- 配置内置 Provider
- 配置 OpenAI-compatible Base URL、API Key、默认模型
- 按任务选择 Provider
- 创建任务线程 Markdown
- 从工作区调用 Ask River / 询问 River
- 将 River 回复写回任务线程 `## River 回合`
- 自动刷新全局未完成行动项索引 `River/Actions/open.md`

当前 MVP 尚未完整支持：

- 手动同步 Actions 按钮流程
- 决策/Pattern 审批 UI
- Embedding 检索
- 流式输出和可视化任务列表选择

## 安装到 Obsidian

在插件项目目录运行：

```powershell
npm install
npm run build
```

把这些文件复制到你的开发 Vault：

```text
<development-vault>/.obsidian/plugins/local-river/
```

需要复制：

```text
manifest.json
main.js
styles.css
```

然后在 Obsidian 中：

1. 打开对应 Vault。
2. 进入 `设置 -> Community plugins`。
3. 关闭 Restricted mode（如果 Obsidian 要求）。
4. 启用 `Local River`。

建议先用单独的开发 Vault 测试，不要直接在重要 Vault 里试新版本。

## 语言切换

1. 打开 `设置 -> Local River`。
2. 找到 `界面语言 / Language`。
3. 选择 `中文` 或 `English`。

语言会影响：

- Local River 设置页
- Local River 工作区
- Notice 提示
- 新建任务线程的 Markdown 区块标题
- 全局行动项索引 `River/Actions/open.md`

已有任务文件不会自动迁移标题语言。

## 配置 OpenAI-Compatible API

1. 打开 `设置 -> Local River`。
2. 在 `Provider 配置` 中找到 `OpenAI`。
3. 设置 `Base URL`。
   - 官方 OpenAI: `https://api.openai.com/v1`
   - 其他兼容服务：填写服务商提供的 `/v1` 地址
4. 在 `API Key` 中填写你的 key。
5. 在 `默认模型` 中填写模型名，例如 `gpt-4.1`。
6. 在 `默认 Provider` 中选择 `OpenAI`，或在工作区创建任务时单独选择。

API Key 会保存在 Obsidian 插件数据中，不会写入 `River/` Markdown 文件。

注意：创建任务本身不会调用远程模型。只有点击 `询问 River / Ask River` 时，插件才会使用这些远程 API 配置发起模型请求。

## 创建任务线程

1. 点击左侧 Ribbon 的 Local River 图标，或在命令面板执行 `Open task workspace`。
2. 在 `当前线程` 面板输入任务标题。
3. 选择本任务使用的 Provider。
4. 点击 `新建任务`。

插件会创建：

```text
River/Threads/<date>_<slug>.md
```

同时会刷新：

```text
River/Actions/open.md
```

例如：

```text
River/Threads/2026-06-06_shopify-river-agent-可行性.md
```

中文模式下，新任务会包含：

```text
## 当前目标
## 背景
## 已知约束
## 固定上下文
## 排查记录
## River 回合
## 决策
## 行动项
## Pattern 候选
## 最终总结
```

## 询问 River

使用前先确认：

1. `设置 -> Local River -> Provider 配置` 中已经填写所选 Provider 的 `API Key`。
2. OpenAI-compatible Provider 已填写正确 `Base URL`，例如 `https://api.openai.com/v1`。
3. `默认模型` 是该 Provider 可用的模型名。

操作步骤：

1. 点击左侧 Ribbon 的 Local River 图标，或在命令面板执行 `Open task workspace`。
2. 在 `当前线程` 面板输入任务标题。
3. 选择本次要使用的 Provider。
4. 在大文本框输入问题，例如：

```text
查看我的全部 Obsidian，给我总结 Shopify River 的关键观点和待办。
```

5. 点击 `询问 River`。

插件会执行：

1. 用任务标题匹配 `River/Threads` 下最近的同名任务线程。
2. 如果没有匹配任务线程，则自动创建一个新任务线程。
3. 使用你的问题做 Vault 关键词检索。
4. 把当前任务线程和检索到的片段发给所选 Provider。
5. 将模型回复追加到任务线程的 `## River 回合`。
6. 刷新 `River/Actions/open.md`。

当前任务匹配规则：

- 任务标题会被转换成 slug。
- 插件会匹配 `River/Threads/YYYY-MM-DD_<slug>.md` 或 `River/Threads/YYYY-MM-DD_<slug>-N.md`。
- 如果有多个匹配文件，会使用路径排序后最新的一个。

## 建议工作流

1. 每个具体项目或排查目标创建一个任务线程。
2. 在 `当前目标` 写清楚这次任务要解决什么。
3. 在 `背景` 粘贴必要上下文。
4. 在 `排查记录` 持续记录观察、命令输出、链接和中间结论。
5. 在 `决策` 写下已经确认的选择。
6. 在 `行动项` 用 Markdown checkbox 写待办：

```md
- [ ] 配置 OpenAI API Key
- [ ] 验证开发 Vault 中的任务创建
```

当 `River/Threads` 下的任务线程被创建、修改或删除时，插件会自动重建 `River/Actions/open.md`，把所有未完成的 `- [ ]` 行聚合到一个全局文件里。已勾选的 `- [x]` 不会进入 `open.md`。

## 隐私说明

Local River 不会把整个 Vault 自动发送给模型 Provider。点击 `询问 River` 时，插件会把当前任务线程和关键词检索到的片段作为上下文发送给所选 Provider。

Provider API Key 保存在 Obsidian 插件数据里，不写入任务线程 Markdown。任务线程只记录 Provider id、模型名、用户问题、模型回复和经过清理的来源链接。

默认检索排除路径包含常见敏感目录，例如 `Private`、`Diary`、`Finance`、`.obsidian`。更完整的敏感路径管理会在后续 UI 中增强。

## 开发命令

```powershell
npm test
npm run lint
npm run build
```

## Troubleshooting

### 工作区打不开

确认插件已启用，然后用命令面板执行：

```text
Open task workspace
```

### 找不到生成的任务

默认路径是：

```text
River/Threads/
```

如果你改过 `River 文件夹` 设置，请去对应文件夹下找。

### 找不到全局行动项

默认路径是：

```text
River/Actions/open.md
```

如果你刚刚手动编辑过任务线程，确认该任务文件位于 `River/Threads/` 下，并保存一次文件，让 Obsidian 触发修改事件。

### OpenAI API Key 配好了但没有模型回复

确认你点击的是 `询问 River`，不是 `新建任务`。`新建任务` 只写 Markdown，不调用模型。

如果 `询问 River` 失败，请检查：

- Provider 的 `API Key` 是否填写。
- OpenAI-compatible `Base URL` 是否包含 `/v1`。
- 默认模型名是否是该服务商支持的模型。
- 当前网络是否能访问该 Provider。

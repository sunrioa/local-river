export type RiverGuiTaskStatus = "active" | "waiting" | "review" | "done";
export type RiverGuiActionStatus = "open" | "blocked" | "done";
export type RiverGuiAgentStatus = "running" | "waiting" | "idle";

export interface RiverGuiTask {
  id: string;
  title: string;
  path: string;
  project: string;
  status: RiverGuiTaskStatus;
  provider: string;
  model: string;
  updatedAt: string;
  summary: string;
  openActionCount: number;
  risk: "low" | "medium" | "high";
  timelineCount: number;
}

export interface RiverGuiChannel {
  id: string;
  name: string;
  visibility: "public-internal" | "channel-private" | "sensitive" | "restricted";
  threadCount: number;
  description?: string;
  topic?: string;
  allowAgentLaunch?: boolean;
  allowPatternMining?: boolean;
}

export interface RiverGuiContextSource {
  path: string;
  title: string;
  kind: "thread" | "memory" | "decision" | "skill" | "keyword";
  score: number;
  excerpt: string;
}

export interface RiverGuiDecision {
  topic: string;
  decision: string;
  status: "accepted" | "proposed" | "rejected" | "superseded";
}

export interface RiverGuiAction {
  id: string;
  text: string;
  owner: string;
  status: RiverGuiActionStatus;
  sourceThread: string;
}

export interface RiverGuiAgentSession {
  id: string;
  agent: "Codex" | "Claude Code" | "River";
  status: RiverGuiAgentStatus;
  repo: string;
  branch: string;
  lastEvent: string;
  changedFiles: number;
  tests: "passed" | "not run" | "failed";
  reviewerHint?: string;
}

export interface RiverGuiProvider {
  id: string;
  name: string;
  fit: string;
  latency: string;
  cost: string;
}

export interface RiverGuiTurn {
  id: string;
  role: "human" | "river" | "agent" | "system";
  author: string;
  content: string;
  timestamp: string;
  sourcePaths?: string[];
  eventType?: string;
  badge?: string;
}

export interface RiverGuiPreviewState {
  vaultPath: string;
  selectedTask: RiverGuiTask;
  channels: RiverGuiChannel[];
  tasks: RiverGuiTask[];
  providers: RiverGuiProvider[];
  threadTurns: RiverGuiTurn[];
  context: {
    keywordSources: RiverGuiContextSource[];
    memoryFacts: string[];
    decisions: RiverGuiDecision[];
  };
  openActions: RiverGuiAction[];
  agentSessions: RiverGuiAgentSession[];
}

export function createGuiPreviewState(selectedTaskId = "provider-routing"): RiverGuiPreviewState {
  const tasks: RiverGuiTask[] = [
    {
      id: "provider-routing",
      title: "Provider routing",
      path: "River/Threads/2026-06-07_provider-routing.md",
      project: "Local River",
      status: "active",
      provider: "OpenAI",
      model: "gpt-4.1",
      updatedAt: "20:45",
      summary: "Decide how each task chooses an API provider while keeping Markdown as the source of truth.",
      openActionCount: 3,
      risk: "medium",
      timelineCount: 2
    },
    {
      id: "agent-correction",
      title: "Agent correction bridge",
      path: "River/Threads/2026-06-07_agent-correction-bridge.md",
      project: "Team Agents",
      status: "review",
      provider: "Anthropic",
      model: "claude-sonnet-4",
      updatedAt: "19:20",
      summary: "Map reviewer corrections to the correct local coding agent session without forcing work through one chat.",
      openActionCount: 2,
      risk: "high",
      timelineCount: 1
    },
    {
      id: "knowledge-layer",
      title: "Lightweight knowledge layer",
      path: "River/Threads/2026-06-07_knowledge-layer.md",
      project: "Local River",
      status: "waiting",
      provider: "Gemini",
      model: "gemini-1.5-pro",
      updatedAt: "18:10",
      summary: "Keep keyword retrieval first, make embeddings optional, and expose why each context item was included.",
      openActionCount: 1,
      risk: "low",
      timelineCount: 1
    }
  ];
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? tasks[0];

  return {
    vaultPath: "C:/Users/ELAINA/Documents/Obsidian Vault",
    selectedTask,
    channels: [
      { id: "default", name: "default", visibility: "public-internal", threadCount: tasks.length }
    ],
    tasks,
    providers: createDefaultGuiProviders(),
    threadTurns: [
      {
        id: "turn-1",
        role: "human",
        author: "Elaina",
        content: "River should choose Provider by task, not globally. Keep the trace visible in Markdown.",
        timestamp: "20:31"
      },
      {
        id: "turn-2",
        role: "river",
        author: "River",
        content:
          "Recommended path: store provider selection in the thread frontmatter, show it in the workspace, and include the provider name in every River turn header.",
        timestamp: "20:34",
        sourcePaths: ["RIVER_MEMORY.md", "Docs/provider-routing.md"]
      }
    ],
    context: {
      keywordSources: [
        {
          path: "Docs/provider-routing.md",
          title: "Provider routing",
          kind: "keyword",
          score: 9,
          excerpt: "Provider selection is per task thread and must cite source paths."
        },
        {
          path: "RIVER_MEMORY.md",
          title: "River Memory",
          kind: "memory",
          score: 7,
          excerpt: "Reviewer guidance must be inspectable before an agent continues."
        },
        {
          path: "RIVER_DECISIONS.md",
          title: "River Decisions",
          kind: "decision",
          score: 6,
          excerpt: "Embeddings stay optional; keyword retrieval remains the default path."
        }
      ],
      memoryFacts: [
        "Provider selection is per task, not global.",
        "All River answers should be appended to the visible task thread.",
        "Agent session correction must preserve source and reviewer identity."
      ],
      decisions: [
        {
          topic: "RAG default",
          decision: "Keyword retrieval ships first; embeddings are optional.",
          status: "accepted"
        },
        {
          topic: "Agent control",
          decision: "External corrections target a specific agent session.",
          status: "proposed"
        }
      ]
    },
    openActions: [
      {
        id: "action-1",
        text: "Extract Node-compatible Provider HTTP client",
        owner: "River Core",
        status: "open",
        sourceThread: "Provider routing"
      },
      {
        id: "action-2",
        text: "Persist GUI task selection and provider choice",
        owner: "GUI",
        status: "open",
        sourceThread: "Provider routing"
      },
      {
        id: "action-3",
        text: "Design agent-session correction queue",
        owner: "Bridge",
        status: "open",
        sourceThread: "Agent correction bridge"
      },
      {
        id: "action-4",
        text: "Audit sensitive Vault paths before indexing",
        owner: "Security",
        status: "blocked",
        sourceThread: "Knowledge layer"
      }
    ],
    agentSessions: [
      {
        id: "session-codex",
        agent: "Codex",
        status: "running",
        repo: "obsidian-local-river",
        branch: "codex/gui-preview",
        lastEvent: "built TUI package",
        changedFiles: 12,
        tests: "passed"
      },
      {
        id: "session-claude",
        agent: "Claude Code",
        status: "waiting",
        repo: "river-bridge",
        branch: "agent-session-routing",
        lastEvent: "waiting for reviewer correction",
        changedFiles: 4,
        tests: "not run"
      }
    ]
  };
}

export function createDefaultGuiProviders(): RiverGuiProvider[] {
  return [
    { id: "openai", name: "OpenAI", fit: "general planning", latency: "fast", cost: "$$" },
    { id: "anthropic", name: "Anthropic", fit: "long review", latency: "medium", cost: "$$$" },
    { id: "gemini", name: "Gemini", fit: "wide context", latency: "fast", cost: "$" }
  ];
}

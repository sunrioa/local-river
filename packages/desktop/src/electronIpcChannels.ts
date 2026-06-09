export const ELECTRON_IPC_CHANNELS = {
  settingsRead: "local-river:settings:read",
  settingsWrite: "local-river:settings:write",
  vaultCanPick: "local-river:vault:can-pick",
  vaultPick: "local-river:vault:pick",
  vaultReload: "local-river:vault:reload",
  vaultCreateTaskThread: "local-river:vault:create-task-thread",
  bridgeGetManagedStatus: "local-river:bridge:get-managed-status",
  bridgeStartManaged: "local-river:bridge:start-managed",
  bridgeStopManaged: "local-river:bridge:stop-managed",
  riverGetStatus: "local-river:river:get-status",
  riverAsk: "local-river:river:ask",
  riverSendAgentCorrection: "local-river:river:send-agent-correction",
  riverLaunchAgentSession: "local-river:river:launch-agent-session",
  riverGetAgentRuntimeSnapshot: "local-river:river:get-agent-runtime-snapshot",
  riverAppendTimelineEvent: "local-river:river:append-timeline-event",
  riverGetPatternCandidates: "local-river:river:get-pattern-candidates",
  riverGetApprovedPatterns: "local-river:river:get-approved-patterns",
  riverApprovePattern: "local-river:river:approve-pattern",
  riverGetProviderSettings: "local-river:river:get-provider-settings",
  riverSaveProviders: "local-river:river:save-providers",
  riverTestProvider: "local-river:river:test-provider"
} as const;

export type ElectronIpcChannel = (typeof ELECTRON_IPC_CHANNELS)[keyof typeof ELECTRON_IPC_CHANNELS];

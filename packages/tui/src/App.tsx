import React, { useEffect, useMemo, useState } from "react";
import { Box, Text, useApp, useInput } from "ink";
import TextInput from "ink-text-input";
import { buildTuiContextPreview } from "./previewModel";
import { loadVaultIndex, type RiverTuiVaultIndex } from "./vaultIndex";

export interface RiverTuiAppProps {
  vaultPath: string;
  riverRoot?: string;
  initialPrompt?: string;
  keywordResultLimit?: number;
}

export function RiverTuiApp({ vaultPath, riverRoot = "River", initialPrompt = "", keywordResultLimit = 8 }: RiverTuiAppProps): React.ReactElement {
  const { exit } = useApp();
  const [index, setIndex] = useState<RiverTuiVaultIndex | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [prompt, setPrompt] = useState(initialPrompt);

  useEffect(() => {
    let mounted = true;
    loadVaultIndex({ vaultPath, riverRoot })
      .then((loadedIndex) => {
        if (mounted) {
          setIndex(loadedIndex);
          setSelectedIndex(0);
        }
      })
      .catch((reason: unknown) => {
        if (mounted) {
          setError(reason instanceof Error ? reason.message : String(reason));
        }
      });

    return () => {
      mounted = false;
    };
  }, [vaultPath, riverRoot]);

  useInput((input, key) => {
    if (input === "q" || (key.ctrl && input === "c")) {
      exit();
      return;
    }

    if (!index || index.threads.length === 0) {
      return;
    }

    if (key.upArrow || input === "k") {
      setSelectedIndex((current) => Math.max(0, current - 1));
    }

    if (key.downArrow || input === "j") {
      setSelectedIndex((current) => Math.min(index.threads.length - 1, current + 1));
    }
  });

  const selectedThread = index?.threads[selectedIndex];
  const preview = useMemo(() => {
    if (!index || !selectedThread) {
      return undefined;
    }

    return buildTuiContextPreview({
      index,
      selectedThreadPath: selectedThread.path,
      prompt,
      keywordResultLimit
    });
  }, [index, selectedThread, prompt, keywordResultLimit]);

  if (error) {
    return <Text color="red">River TUI failed: {error}</Text>;
  }

  if (!index) {
    return <Text>Loading River vault...</Text>;
  }

  return (
    <Box flexDirection="column" gap={1}>
      <Box borderStyle="round" paddingX={1}>
        <Text bold>River TUI</Text>
        <Text color="gray">  {index.vaultPath}</Text>
      </Box>
      <Box gap={1}>
        <TaskList index={index} selectedIndex={selectedIndex} />
        <ThreadView title={selectedThread?.title ?? "No task thread"} content={selectedThread?.content ?? ""} />
        <ContextPreviewView preview={preview} />
      </Box>
      <Box borderStyle="single" paddingX={1}>
        <Text color="cyan">Prompt </Text>
        <TextInput value={prompt} onChange={setPrompt} placeholder="type to update keyword preview" />
      </Box>
    </Box>
  );
}

function TaskList({ index, selectedIndex }: { index: RiverTuiVaultIndex; selectedIndex: number }): React.ReactElement {
  return (
    <Box width="26%" minWidth={24} borderStyle="single" flexDirection="column" paddingX={1}>
      <Text bold>Tasks ({index.threads.length})</Text>
      {index.threads.length === 0 ? <Text color="gray">No River task threads found</Text> : null}
      {index.threads.slice(0, 16).map((thread, itemIndex) => (
        <Text key={thread.path} color={itemIndex === selectedIndex ? "cyan" : undefined}>
          {itemIndex === selectedIndex ? ">" : " "} {thread.title}
        </Text>
      ))}
    </Box>
  );
}

function ThreadView({ title, content }: { title: string; content: string }): React.ReactElement {
  return (
    <Box width="37%" minWidth={32} borderStyle="single" flexDirection="column" paddingX={1}>
      <Text bold>{title}</Text>
      <Text color="gray">{compact(content, 1600)}</Text>
    </Box>
  );
}

function ContextPreviewView({ preview }: { preview: ReturnType<typeof buildTuiContextPreview> | undefined }): React.ReactElement {
  return (
    <Box width="37%" minWidth={32} borderStyle="single" flexDirection="column" paddingX={1}>
      <Text bold>Context preview</Text>
      {!preview ? <Text color="gray">No context preview</Text> : null}
      {preview ? (
        <>
          <Text color="cyan">Thread</Text>
          <Text color="gray">{compact(preview.threadExcerpt, 320)}</Text>
          <Section title="Project" rows={preview.projectContextFiles.map((file) => `${file.path}: ${compact(file.excerpt, 180)}`)} />
          <Section title="Memory" rows={preview.memoryFacts.map((fact) => fact.text)} />
          <Section title="Decisions" rows={preview.decisions.map((decision) => `${decision.topic}: ${decision.decision}`)} />
          <Section title="Skills" rows={preview.skills.map((skill) => skill.name)} />
          <Section title="Sources" rows={preview.keywordSources.map((source) => source.path)} />
        </>
      ) : null}
    </Box>
  );
}

function Section({ title, rows }: { title: string; rows: string[] }): React.ReactElement {
  return (
    <Box flexDirection="column" marginTop={1}>
      <Text color="cyan">
        {title} ({rows.length})
      </Text>
      {rows.slice(0, 6).map((row, index) => (
        <Text key={`${title}-${index}`} color="gray">
          - {compact(row, 220)}
        </Text>
      ))}
    </Box>
  );
}

function compact(value: string, maxCharacters: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  const characters = Array.from(normalized);
  return characters.length > maxCharacters ? `${characters.slice(0, maxCharacters).join("")}...` : normalized;
}

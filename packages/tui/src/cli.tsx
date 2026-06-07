import React from "react";
import { render } from "ink";
import { RiverTuiApp } from "./App";

interface CliOptions {
  vaultPath: string;
  riverRoot: string;
  prompt: string;
}

const options = parseArgs(process.argv.slice(2));

render(<RiverTuiApp vaultPath={options.vaultPath} riverRoot={options.riverRoot} initialPrompt={options.prompt} />);

function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = {
    vaultPath: process.cwd(),
    riverRoot: "River",
    prompt: ""
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];

    if ((arg === "--vault" || arg === "-v") && next) {
      options.vaultPath = next;
      index += 1;
      continue;
    }

    if (arg === "--river-root" && next) {
      options.riverRoot = next;
      index += 1;
      continue;
    }

    if ((arg === "--query" || arg === "-q") && next) {
      options.prompt = next;
      index += 1;
    }
  }

  return options;
}

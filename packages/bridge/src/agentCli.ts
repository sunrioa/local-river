import { parseAgentShimArgs, runAgentShim } from "./agentShim";

const options = parseAgentShimArgs(process.argv.slice(2));
const result = await runAgentShim(options);

process.exitCode = result.exitCode ?? (result.signal ? 1 : 0);

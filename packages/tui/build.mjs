import { chmod } from "node:fs/promises";
import esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/cli.tsx"],
  outfile: "dist/cli.js",
  bundle: true,
  platform: "node",
  format: "esm",
  banner: {
    js: "#!/usr/bin/env node"
  },
  external: ["ink", "ink-text-input", "react"],
  logLevel: "info"
});

await chmod("dist/cli.js", 0o755);

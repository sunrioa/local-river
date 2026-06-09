import { rm } from "node:fs/promises";
import { build } from "esbuild";

await rm("dist", { recursive: true, force: true });

await build({
  entryPoints: ["src/electronMain.ts"],
  outfile: "dist/electronMain.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  external: ["electron", "obsidian"],
  sourcemap: true
});

await build({
  entryPoints: ["src/electronPreload.ts"],
  outfile: "dist/electronPreload.cjs",
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node20",
  external: ["electron", "obsidian"],
  sourcemap: true
});

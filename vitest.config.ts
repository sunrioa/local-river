import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["tests/setup.ts"]
  },
  resolve: {
    alias: {
      obsidian: resolve(__dirname, "tests/mocks/obsidian.ts")
    }
  }
});

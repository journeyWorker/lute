import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@lute-lang/runtime/bun": resolve(import.meta.dirname, "../runtime/src/bun.ts"),
      "@lute-lang/runtime": resolve(import.meta.dirname, "../runtime/src/index.ts"),
      "@lute-lang/player": resolve(import.meta.dirname, "../player/src/index.ts"),
    },
  },
  test: {
    include: ["test/**/*.test.ts"],
    exclude: ["test/browser/**"],
  },
});

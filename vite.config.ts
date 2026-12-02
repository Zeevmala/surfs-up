import { defineConfig } from "vitest/config";

// Relative base: the same build serves from a user page, a project page or a preview folder.
export default defineConfig({
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 1400 },
  test: { include: ["test/**/*.test.ts"], environment: "node" },
});

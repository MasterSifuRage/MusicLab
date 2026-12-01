import { defineConfig } from "vitest/config";
import path from "path";

// Unit tests cover pure logic (stores, formatters, settings). Audio and network
// modules are mocked per test file, so no DOM or browser is needed.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Never touch a real database / Redis / secrets from the developer's .env.
    env: {
      NODE_ENV: "test",
      REDIS_URL: "",
      JWT_SECRET: "test-secret",
      DATABASE_URL: "postgresql://unused:unused@127.0.0.1:1/unused",
    },
  },
});

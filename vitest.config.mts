import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["./tests/globalSetup.ts"], // runs once: migrate the test database
    setupFiles: ["./tests/setup.ts"], // runs before each test file: use the test database
    fileParallelism: false, // test files share one database, so run them one by one
    testTimeout: 20000,
  },
});

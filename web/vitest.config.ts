import { defineConfig } from "vitest/config";

// Pure logic only (validation, error mapping, dates); screens are checked by
// the build and a browser run (HU-FE-02 Q-6).
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});

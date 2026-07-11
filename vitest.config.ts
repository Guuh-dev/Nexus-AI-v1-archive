import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      reporter: ["text", "json-summary"]
    }
  },
  resolve: {
    alias: {
      "@": new URL("./", import.meta.url).pathname,
      "react-native": new URL("./tests/react-native.mock.ts", import.meta.url).pathname
    }
  }
});

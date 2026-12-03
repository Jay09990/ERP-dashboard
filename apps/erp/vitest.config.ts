import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const appRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@": appRoot,
    },
    // @altrex/ui has no react of its own; resolve it to the app's copy.
    dedupe: ["react", "react-dom"],
  },
  test: {
    environment: "jsdom",
    include: [
      "app/api/**/*.test.ts",
      "features/**/*.test.ts",
      "features/**/*.test.tsx",
    ],
  },
});

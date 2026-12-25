import { defineConfig } from "vitest/config"
import path from "path"
import dotenv from "dotenv"

dotenv.config()

process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://nihongo:nihongo@localhost:54322/nihongo_study?schema=public"

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/lib/**/*.ts", "src/schemas/**/*.ts"],
      exclude: ["src/generated/**", "src/lib/prisma.ts"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
})

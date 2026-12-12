import { fileURLToPath } from "node:url"
import { config } from "dotenv"
import { defineConfig } from "vitest/config"

const root = (path: string) => fileURLToPath(new URL(path, import.meta.url))
config({ path: root(".env.test"), override: true, quiet: true })

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/generated\/(.*)$/, replacement: `${root("prisma/generated")}/$1` },
      { find: /^@\/(.*)$/, replacement: `${root("src")}/$1` },
    ],
  },
  test: {
    globalSetup: "tests/setup.ts",
    fileParallelism: false,
    coverage: { provider: "v8", include: ["src/**"], exclude: ["src/index.ts"], reporter: ["text", "json-summary"], thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 } },
  },
})

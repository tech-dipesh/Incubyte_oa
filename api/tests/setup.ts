import { execSync } from "node:child_process"

/** Brings the test database schema in line with prisma/schema.prisma before any test runs. */
export default function setup() {
  if (!process.env.SKIP_PUSH) execSync("pnpm exec prisma db push --accept-data-loss", { stdio: "inherit" })
}

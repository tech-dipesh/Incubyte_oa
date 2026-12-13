import { execSync } from "node:child_process"

export default function setup() {
  if (!process.env.SKIP_PUSH) execSync("pnpm exec prisma db push --accept-data-loss", { stdio: "inherit" })
}

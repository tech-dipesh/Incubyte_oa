import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/infra/env";
// The pg adapter writes timestamps without an offset and reads them back as UTC, so every
// connection must run in UTC, or a Postgres set to the local zone stores shifted instants.
// pg-pool awaits this hook before handing the connection out, though its type says void.
// eslint-disable-next-line @typescript-eslint/no-misused-promises
const adapter = new PrismaPg({ connectionString: env.DB_URL, onConnect: (client) => client.query("SET TIME ZONE 'UTC'") });
const prisma = new PrismaClient({ adapter });
export { prisma, prisma as db };

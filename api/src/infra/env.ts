import "dotenv/config"
import { z } from "zod"

const schema = z.object({
  DB_URL: z.string("Please enter a DB_URL"),
  JWTKEY: z.string("Please enter a JWTKEY").min(32, "Please enter a JWTKEY of at least 32 characters"),
  WEB_URL: z.string().default("http://localhost:5173"),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
})
const parsed = schema.safeParse(process.env)
if (!parsed.success) { console.error("please enter these env keys, they are missing or invalid and the server won't work:", Object.keys(z.flattenError(parsed.error).fieldErrors)); process.exit(1) }
export const env = parsed.data

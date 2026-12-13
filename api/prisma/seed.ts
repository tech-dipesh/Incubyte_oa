import "dotenv/config"
import { randomBytes } from "node:crypto"
import argon2 from "argon2"
import type { EventInput } from "@/events/schema"
import { db } from "@/infra/db"

const zone = "Asia/Kolkata"

const on = (days: number, time: string) => Temporal.Now.plainDateISO(zone).add({ days }).toZonedDateTime({ timeZone: zone, plainTime: time }).toInstant().toString()

const events: EventInput[] = [
  { code: "IPL-01", name: "Mumbai vs Chennai, T20 League", venue: "Wankhede Stadium, Mumbai", category: "sports", startsAt: on(5, "19:30"), price: 2500, seats: 500 },
  { code: "PLAY-01", name: "Hamlet", venue: "Prithvi Theatre, Mumbai", category: "theatre", startsAt: on(7, "20:00"), price: 800, seats: 80 },
  { code: "ISL-01", name: "Kochi vs Bengaluru, Football League", venue: "JLN Stadium, Kochi", category: "sports", startsAt: on(9, "19:30"), price: 600, seats: 400 },
  { code: "MIC-01", name: "Open Mic Comedy Night", venue: "The Habitat, Mumbai", category: "other", startsAt: on(11, "21:00"), price: 499, seats: 40 },
  { code: "INDIE-01", name: "Indie Rock Festival", venue: "Phoenix Marketcity, Bengaluru", category: "concert", startsAt: on(14, "17:00"), price: 1999, seats: 0 },
  { code: "JAZZ-01", name: "Jazz by the Bay", venue: "Blue Frog, Pune", category: "concert", startsAt: on(20, "21:00"), price: 999, seats: 60 },
  { code: "ROCK-01", name: "Bollywood Nights Live", venue: "NSCI Dome, Mumbai", category: "concert", startsAt: on(30, "19:00"), price: 1499, seats: 100 },
  { code: "TECH-01", name: "React India", venue: "Goa Convention Centre, Goa", category: "conference", startsAt: on(45, "10:00"), price: 4999, seats: 300 },
  { code: "DEV-01", name: "DevOps Days", venue: "NIMHANS Convention Centre, Bengaluru", category: "conference", startsAt: on(60, "09:30"), price: 2999, seats: 250 },
]

async function seed() {
  const password = randomBytes(9).toString("base64url")
  const hashed = await argon2.hash(password)
  const admin = { name: "Admin", email: "admin@example.com", password: hashed, role: "admin" as const }
  // a re-run resets the password, so the one printed below always works
  await db.user.upsert({ where: { email: admin.email }, create: admin, update: { password: hashed, role: "admin" } })
  // existing events are left alone, so bookings made against them stay valid
  for (const event of events) await db.event.upsert({ where: { code: event.code }, create: event, update: {} })
  console.log(`seeded ${String(events.length)} events\nadmin login  email: ${admin.email}  password: ${password}`)
}

await seed().finally(() => db.$disconnect())

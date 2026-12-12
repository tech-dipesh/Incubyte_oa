import request from "supertest"
import { app } from "@/app"
import { db } from "@/infra/db"

export const reset = () => db.$executeRawUnsafe('truncate table "sessions", "bookings", "events", "users" cascade')

export const asha = { name: "Asha Rao", email: "asha@example.com", password: "correct-horse-9" }

export const cookies = (res: request.Response) => ([] as string[]).concat(res.headers["set-cookie"] ?? [])

export async function signUp(details = asha) {
  const agent = request.agent(app)
  await agent.post("/api/auth/register").send(details).expect(201)
  return agent
}

export const ravi = { name: "Ravi Admin", email: "ravi@example.com", password: "admin-pass-42" }

/** Registers a user, promotes them to admin in the database, then logs in again so the token carries the role. */
export async function signUpAdmin() {
  await signUp(ravi)
  await db.user.update({ where: { email: ravi.email }, data: { role: "admin" } })
  const agent = request.agent(app)
  await agent.post("/api/auth/login").send({ email: ravi.email, password: ravi.password }).expect(200)
  return agent
}

export const inDays = (days: number) => Temporal.Now.instant().add({ hours: days * 24 }).toString()

export const concert = { code: "ROCK-01", name: "Arijit Singh Live", venue: "NSCI Dome, Mumbai", category: "concert", startsAt: inDays(30), price: 1499, seats: 100 }

export const lineup = [
  concert,
  { code: "TECH-01", name: "React India", venue: "Goa Convention Centre", category: "conference", startsAt: inDays(10), price: 4999, seats: 300 },
  { code: "IPL-01", name: "MI vs CSK", venue: "Wankhede Stadium, Mumbai", category: "sports", startsAt: inDays(5), price: 2500, seats: 500 },
  { code: "PLAY-01", name: "Hamlet", venue: "Prithvi Theatre, Mumbai", category: "theatre", startsAt: inDays(-1), price: 800, seats: 80 },
  { code: "JAZZ-01", name: "Jazz Night", venue: "Blue Frog, Pune", category: "concert", startsAt: inDays(20), price: 999, seats: 60 },
]

/** Adds the whole lineup through the API, then cancels the jazz night so lists can prove they hide it. */
export async function addLineup() {
  const admin = await signUpAdmin()
  for (const event of lineup) await admin.post("/api/events").send(event).expect(201)
  await db.event.update({ where: { code: "JAZZ-01" }, data: { status: "cancelled" } })
  return admin
}

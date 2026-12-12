import request from "supertest"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { app } from "@/app"
import { db } from "@/infra/db"
import { addLineup, concert, inDays, reset, signUp, signUpAdmin } from "./helpers"

beforeEach(reset)
afterAll(() => db.$disconnect())

describe("POST /api/events", () => {
  it("asks a logged-out visitor to log in", async () => {
    const res = await request(app).post("/api/events").send(concert)
    expect(res.status).toBe(401)
  })

  it("refuses a normal user", async () => {
    const user = await signUp()
    const res = await user.post("/api/events").send(concert)
    expect(res.status).toBe(403)
    expect(res.body.error).toBe("Admins only")
  })

  it("lets an admin add an event, with the code saved in upper case", async () => {
    const admin = await signUpAdmin()
    const res = await admin.post("/api/events").send({ ...concert, code: " rock-01 " })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ id: expect.any(String), code: "ROCK-01", name: concert.name, venue: concert.venue, category: "concert", seats: 100, status: "active" })
    expect(Number(res.body.price)).toBe(1499)
  })

  it("rejects a code another event already uses, whatever its case", async () => {
    const admin = await signUpAdmin()
    await admin.post("/api/events").send(concert).expect(201)
    const res = await admin.post("/api/events").send({ ...concert, code: "rock-01", name: "Another show" })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("Event code ROCK-01 already exists")
  })

  it("explains each invalid field", async () => {
    const admin = await signUpAdmin()
    const res = await admin.post("/api/events").send({ ...concert, name: "", category: "opera", seats: -1, price: -5, startsAt: "tomorrow" })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.fieldErrors).sort()).toEqual(["category", "name", "price", "seats", "startsAt"])
    expect(await db.event.count()).toBe(0)
  })
})

const codes = (res: request.Response) => (res.body as { code: string }[]).map((event) => event.code)

// a local Postgres often runs in the machine's zone (Asia/Kolkata in India), and these must not drift with it
describe("timestamps", () => {
  it("store the true start instant, as any other database client would read it", async () => {
    const admin = await signUpAdmin()
    await admin.post("/api/events").send({ ...concert, startsAt: "2027-01-15T19:30:00+05:30" }).expect(201)
    const [row] = await db.$queryRaw<{ utc: string }[]>`select to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI') as utc from events`
    expect(row?.utc).toBe("2027-01-15T14:00")
  })
})

describe("GET /api/events", () => {
  it("asks a logged-out visitor to log in", async () => {
    expect((await request(app).get("/api/events")).status).toBe(401)
  })

  it("lists only upcoming, active events, soonest first", async () => {
    await addLineup()
    const user = await signUp()
    const res = await user.get("/api/events")
    expect(res.status).toBe(200)
    expect(codes(res)).toEqual(["IPL-01", "TECH-01", "ROCK-01"])
  })
})

describe("GET /api/events/search", () => {
  it.each([
    ["part of a name, in any case", "name=arijit", ["ROCK-01"]],
    ["part of a venue", "venue=mumbai", ["IPL-01", "ROCK-01"]],
    ["category", "category=concert", ["ROCK-01"]],
    ["date range", `from=${encodeURIComponent(inDays(7))}&to=${encodeURIComponent(inDays(25))}`, ["TECH-01"]],
    ["price range", "minPrice=2000&maxPrice=3000", ["IPL-01"]],
    ["several filters at once", "venue=mumbai&maxPrice=2000", ["ROCK-01"]],
  ])("filters by %s, never showing past or cancelled events", async (_label, query, expected) => {
    await addLineup()
    const res = await (await signUp()).get(`/api/events/search?${query}`)
    expect(res.status).toBe(200)
    expect(codes(res)).toEqual(expected)
  })

  it("rejects a price range that runs backwards and an unknown category", async () => {
    const user = await signUp()
    expect((await user.get("/api/events/search?minPrice=500&maxPrice=100")).status).toBe(400)
    expect((await user.get("/api/events/search?category=opera")).status).toBe(400)
  })
})

describe("PUT /api/events/:id", () => {
  const setup = async () => {
    const admin = await signUpAdmin()
    const created = await admin.post("/api/events").send(concert)
    await admin.post("/api/events").send({ ...concert, code: "ROCK-02" })
    return { admin, id: created.body.id as string }
  }

  it("refuses a normal user", async () => {
    const { id } = await setup()
    const res = await (await signUp()).put(`/api/events/${id}`).send({ name: "Changed" })
    expect(res.status).toBe(403)
  })

  it("updates only the fields sent and keeps its own code", async () => {
    const { admin, id } = await setup()
    const res = await admin.put(`/api/events/${id}`).send({ code: "ROCK-01", name: "Arijit Singh, Encore", price: 1999 })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ code: "ROCK-01", name: "Arijit Singh, Encore", venue: concert.venue, seats: 100 })
    expect(Number(res.body.price)).toBe(1999)
  })

  it("rejects a code that another event already uses", async () => {
    const { admin, id } = await setup()
    const res = await admin.put(`/api/events/${id}`).send({ code: "rock-02" })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("Event code ROCK-02 already exists")
  })

  it("lets an admin set seats, but never below 0", async () => {
    const { admin, id } = await setup()
    expect((await admin.put(`/api/events/${id}`).send({ seats: -1 })).status).toBe(400)
    const res = await admin.put(`/api/events/${id}`).send({ seats: 0 })
    expect(res.body.seats).toBe(0)
  })

  it("asks for at least one field", async () => {
    const { admin, id } = await setup()
    const res = await admin.put(`/api/events/${id}`).send({})
    expect(res.status).toBe(400)
  })

  it("answers 404 for an unknown event and 409 for a cancelled one", async () => {
    const { admin, id } = await setup()
    expect((await admin.put("/api/events/no-such-event").send({ name: "Changed" })).status).toBe(404)
    await db.event.update({ where: { id }, data: { status: "cancelled" } })
    const res = await admin.put(`/api/events/${id}`).send({ name: "Changed" })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("This event has been cancelled")
  })
})

describe("DELETE /api/events/:id", () => {
  it("refuses a normal user", async () => {
    const admin = await signUpAdmin()
    const { body } = await admin.post("/api/events").send(concert)
    expect((await (await signUp()).delete(`/api/events/${body.id as string}`)).status).toBe(403)
  })

  it("marks the event cancelled, hides it and cancels its bookings, keeping the records", async () => {
    const admin = await signUpAdmin()
    const { body: event } = await admin.post("/api/events").send(concert)
    const user = await db.user.findUniqueOrThrow({ where: { email: "ravi@example.com" } })
    await db.booking.create({ data: { userId: user.id, eventId: event.id as string, tickets: 2, total: 2998 } })
    const res = await admin.delete(`/api/events/${event.id as string}`)
    expect(res.status).toBe(200)
    expect(res.body.status).toBe("cancelled")
    expect((await admin.get("/api/events")).body).toEqual([])
    const booking = await db.booking.findFirstOrThrow()
    expect(booking.status).toBe("cancelled")
    expect(booking.cancelledAt).not.toBeNull()
  })

  it("answers 404 for an unknown event and 409 when it's already cancelled", async () => {
    const admin = await signUpAdmin()
    const { body } = await admin.post("/api/events").send(concert)
    expect((await admin.delete("/api/events/no-such-event")).status).toBe(404)
    await admin.delete(`/api/events/${body.id as string}`).expect(200)
    expect((await admin.delete(`/api/events/${body.id as string}`)).status).toBe(409)
  })
})

describe("POST /api/events/:id/add-seats", () => {
  const setup = async () => {
    const admin = await signUpAdmin()
    const { body } = await admin.post("/api/events").send(concert)
    return { admin, id: body.id as string }
  }

  it("refuses a normal user", async () => {
    const { id } = await setup()
    expect((await (await signUp()).post(`/api/events/${id}/add-seats`).send({ seats: 50 })).status).toBe(403)
  })

  it("adds seats to what's left", async () => {
    const { admin, id } = await setup()
    const res = await admin.post(`/api/events/${id}/add-seats`).send({ seats: 50 })
    expect(res.status).toBe(200)
    expect(res.body.seats).toBe(150)
  })

  it.each([0, -5, 2.5, "ten"])("rejects %s seats and leaves the count alone", async (seats) => {
    const { admin, id } = await setup()
    expect((await admin.post(`/api/events/${id}/add-seats`).send({ seats })).status).toBe(400)
    expect((await db.event.findUniqueOrThrow({ where: { id } })).seats).toBe(100)
  })

  it("answers 404 for an unknown event and 409 for a cancelled one", async () => {
    const { admin, id } = await setup()
    expect((await admin.post("/api/events/no-such-event/add-seats").send({ seats: 5 })).status).toBe(404)
    await admin.delete(`/api/events/${id}`).expect(200)
    expect((await admin.post(`/api/events/${id}/add-seats`).send({ seats: 5 })).status).toBe(409)
  })
})

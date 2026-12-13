import request from "supertest"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { app } from "@/app"
import { db } from "@/infra/db"
import { asha, concert, inDays, reset, signUp, signUpAdmin } from "./helpers"

beforeEach(reset)
afterAll(() => db.$disconnect())

/** An admin, one event built from the concert fixture, and a logged-in user ready to book it. */
async function setup(changes: Partial<typeof concert> = {}) {
  const admin = await signUpAdmin()
  const { body } = await admin.post("/api/events").send({ ...concert, ...changes })
  const id = body.id as string
  const seats = async () => (await db.event.findUniqueOrThrow({ where: { id } })).seats
  return { admin, id, seats, user: await signUp() }
}

describe("POST /api/events/:id/book", () => {
  it("asks a logged-out visitor to log in", async () => {
    const { id } = await setup()
    expect((await request(app).post(`/api/events/${id}/book`).send({ tickets: 1 })).status).toBe(401)
  })

  it("books tickets, charges price times tickets and takes the seats", async () => {
    const { id, seats, user } = await setup()
    const res = await user.post(`/api/events/${id}/book`).send({ tickets: 2 })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ eventId: id, tickets: 2, status: "confirmed" })
    expect(Number(res.body.total)).toBe(2998)
    expect(res.body.createdAt).toEqual(expect.any(String))
    expect(await seats()).toBe(98)
  })

  it("keeps the total at the price paid, even after the price changes", async () => {
    const { admin, id, user } = await setup()
    await user.post(`/api/events/${id}/book`).send({ tickets: 2 }).expect(201)
    await admin.put(`/api/events/${id}`).send({ price: 9999 }).expect(200)
    expect(Number((await db.booking.findFirstOrThrow()).total)).toBe(2998)
  })

  it.each([0, -1, 2.5, "two", undefined])("rejects %s tickets and leaves the seats alone", async (tickets) => {
    const { id, seats, user } = await setup()
    const res = await user.post(`/api/events/${id}/book`).send({ tickets })
    expect(res.status).toBe(400)
    expect(await seats()).toBe(100)
  })

  it("rejects more tickets than seats left, without touching the seats", async () => {
    const { id, seats, user } = await setup({ seats: 3 })
    const res = await user.post(`/api/events/${id}/book`).send({ tickets: 4 })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("Only 3 seats left")
    expect(await seats()).toBe(3)
  })

  it("says when an event is sold out", async () => {
    const { id, user } = await setup({ seats: 0 })
    const res = await user.post(`/api/events/${id}/book`).send({ tickets: 1 })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("This event is sold out")
  })

  it("refuses an event that has already started", async () => {
    const { id, seats, user } = await setup({ startsAt: inDays(-1) })
    const res = await user.post(`/api/events/${id}/book`).send({ tickets: 1 })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("This event has already started")
    expect(await seats()).toBe(100)
  })

  it("refuses a cancelled event and an unknown one", async () => {
    const { admin, id, user } = await setup()
    await admin.delete(`/api/events/${id}`).expect(200)
    expect((await user.post(`/api/events/${id}/book`).send({ tickets: 1 })).body.error).toBe("This event has been cancelled")
    expect((await user.post("/api/events/no-such-event/book").send({ tickets: 1 })).status).toBe(404)
  })

  it("never sells the last seat twice, even to two people at the same moment", async () => {
    const { id, seats, user } = await setup({ seats: 1 })
    const other = await signUp({ ...asha, email: "meera@example.com" })
    const results = await Promise.all([user.post(`/api/events/${id}/book`).send({ tickets: 1 }), other.post(`/api/events/${id}/book`).send({ tickets: 1 })])
    expect(results.map((res) => res.status).sort()).toEqual([201, 409])
    expect(await seats()).toBe(0)
    expect(await db.booking.count()).toBe(1)
  })
})

describe("GET /api/bookings/me", () => {
  it("asks a logged-out visitor to log in", async () => {
    expect((await request(app).get("/api/bookings/me")).status).toBe(401)
  })

  it("lists only my bookings, newest first, with the event and whether I can still cancel", async () => {
    const { admin, id, user } = await setup()
    const { body: play } = await admin.post("/api/events").send({ ...concert, code: "PLAY-02", name: "Hamlet", startsAt: inDays(3) })
    await user.post(`/api/events/${id}/book`).send({ tickets: 2 }).expect(201)
    await user.post(`/api/events/${play.id as string}/book`).send({ tickets: 1 }).expect(201)
    await admin.post(`/api/events/${id}/book`).send({ tickets: 4 }).expect(201)
    const res = await user.get("/api/bookings/me")
    expect(res.status).toBe(200)
    expect((res.body as { event: { name: string } }[]).map((booking) => booking.event.name)).toEqual(["Hamlet", "Arijit Singh Live"])
    expect(res.body[0]).toMatchObject({ tickets: 1, status: "confirmed", cancellable: true, event: { code: "PLAY-02", venue: concert.venue } })
  })

  it("marks a booking as not cancellable once its event has started", async () => {
    const { id, user } = await setup()
    await user.post(`/api/events/${id}/book`).send({ tickets: 1 }).expect(201)
    await db.event.update({ where: { id }, data: { startsAt: inDays(-1) } })
    expect((await user.get("/api/bookings/me")).body[0].cancellable).toBe(false)
  })
})

describe("POST /api/bookings/:id/cancel", () => {
  const booked = async () => {
    const context = await setup()
    const { body } = await context.user.post(`/api/events/${context.id}/book`).send({ tickets: 2 })
    return { ...context, bookingId: body.id as string }
  }

  it("cancels my booking and gives the seats back", async () => {
    const { bookingId, seats, user } = await booked()
    const res = await user.post(`/api/bookings/${bookingId}/cancel`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ id: bookingId, status: "cancelled", cancelledAt: expect.any(String) })
    expect(await seats()).toBe(100)
  })

  it("won't cancel the same booking twice", async () => {
    const { bookingId, seats, user } = await booked()
    await user.post(`/api/bookings/${bookingId}/cancel`).expect(200)
    const res = await user.post(`/api/bookings/${bookingId}/cancel`)
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("This booking is already cancelled")
    expect(await seats()).toBe(100)
  })

  it("won't cancel someone else's booking", async () => {
    const { bookingId, seats } = await booked()
    const other = await signUp({ ...asha, email: "meera@example.com" })
    const res = await other.post(`/api/bookings/${bookingId}/cancel`)
    expect(res.status).toBe(403)
    expect(res.body.error).toBe("You can only cancel your own bookings")
    expect(await seats()).toBe(98)
  })

  it("won't cancel once the event has started", async () => {
    const { bookingId, id, seats, user } = await booked()
    await db.event.update({ where: { id }, data: { startsAt: inDays(-1) } })
    const res = await user.post(`/api/bookings/${bookingId}/cancel`)
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("This event has already started")
    expect(await seats()).toBe(98)
  })

  it("answers 404 for an unknown booking", async () => {
    const { user } = await booked()
    const res = await user.post("/api/bookings/no-such-booking/cancel")
    expect(res.status).toBe(404)
    expect(res.body.error).toBe("Booking not found")
  })

  it("gives the seats back only once, even when cancel is sent twice at the same moment", async () => {
    const { bookingId, seats, user } = await booked()
    const results = await Promise.all([user.post(`/api/bookings/${bookingId}/cancel`), user.post(`/api/bookings/${bookingId}/cancel`)])
    expect(results.map((res) => res.status).sort()).toEqual([200, 409])
    expect(await seats()).toBe(100)
  })
})

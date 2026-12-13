import type { EventInput, EventUpdate, Search } from "@/events/schema"
import { db } from "@/infra/db"
import { fail } from "@/infra/http"

/** Adds an event. Codes are unique, so a clash is rejected before Postgres has to. */
export async function createEvent(input: EventInput) {
  const taken = await db.event.findUnique({ where: { code: input.code } })
  if (taken) fail(409, `Event code ${input.code} already exists`)
  return db.event.create({ data: input })
}

const upcoming = () => ({ status: "active" as const, startsAt: { gt: Temporal.Now.instant().toString() } })

/** Active events that haven't started yet, soonest first. */
export const listUpcoming = () => db.event.findMany({ where: upcoming(), orderBy: { startsAt: "asc" } })

/** Filters upcoming events. Any filter left out simply doesn't narrow the results. */
export function searchEvents({ name, venue, category, from, to, minPrice, maxPrice }: Search) {
  const where = {
    ...upcoming(),
    AND: [{ startsAt: { gte: from, lte: to } }, { price: { gte: minPrice, lte: maxPrice } }],
    name: name ? { contains: name, mode: "insensitive" as const } : undefined,
    venue: venue ? { contains: venue, mode: "insensitive" as const } : undefined,
    category,
  }
  return db.event.findMany({ where, orderBy: { startsAt: "asc" } })
}

/** Loads an event that can still be changed: it must exist and must not be cancelled. */
async function activeEvent(id: string) {
  const event = await db.event.findUnique({ where: { id } }) ?? fail(404, "Event not found")
  if (event.status === "cancelled") fail(409, "This event has been cancelled")
  return event
}

/** Updates only the fields sent. A new code must not belong to another event. */
export async function updateEvent(id: string, input: EventUpdate) {
  await activeEvent(id)
  const clash = input.code ? await db.event.findFirst({ where: { code: input.code, id: { not: id } } }) : null
  if (clash) fail(409, `Event code ${clash.code} already exists`)
  return db.event.update({ where: { id }, data: input })
}

/** "Deleting" an event cancels it and every booking for it, so nobody loses their booking history. */
export async function cancelEvent(id: string) {
  await activeEvent(id)
  return db.$transaction(async (tx) => {
    await tx.booking.updateMany({ where: { eventId: id, status: "confirmed" }, data: { status: "cancelled", cancelledAt: Temporal.Now.instant().toString() } })
    return tx.event.update({ where: { id }, data: { status: "cancelled" } })
  })
}

export async function addSeats(id: string, seats: number) {
  await activeEvent(id)
  return db.event.update({ where: { id }, data: { seats: { increment: seats } } })
}

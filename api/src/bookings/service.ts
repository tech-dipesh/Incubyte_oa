import { db } from "@/infra/db"
import { fail } from "@/infra/http"

const startedBy = (startsAt: Date) => startsAt.getTime() <= Temporal.Now.instant().epochMilliseconds

/** Works out why a booking was refused, once the atomic seat update has already said no. */
async function refuse(eventId: string): Promise<never> {
  const event = await db.event.findUnique({ where: { id: eventId } }) ?? fail(404, "Event not found")
  if (event.status === "cancelled") fail(409, "This event has been cancelled")
  if (startedBy(event.startsAt)) fail(409, "This event has already started")
  if (event.seats === 0) fail(409, "This event is sold out")
  return fail(409, `Only ${String(event.seats)} seat${event.seats === 1 ? "" : "s"} left`)
}

/**
 * Books tickets for a user. The seat check and the decrement happen in one conditional UPDATE,
 * so two people racing for the last seat can never both get it.
 */
export async function bookTickets(userId: string, eventId: string, tickets: number) {
  const booking = await db.$transaction(async (tx) => {
    const where = { id: eventId, status: "active" as const, startsAt: { gt: Temporal.Now.instant().toString() }, seats: { gte: tickets } }
    const taken = await tx.event.updateMany({ where, data: { seats: { decrement: tickets } } })
    if (taken.count === 0) return null
    const { price } = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { price: true } })
    return tx.booking.create({ data: { userId, eventId, tickets, total: price.mul(tickets) } })
  })
  return booking ?? refuse(eventId)
}

const eventSummary = { id: true, code: true, name: true, venue: true, category: true, startsAt: true, status: true } as const

/** The user's own bookings, newest first, each flagged with whether it can still be cancelled. */
export async function myBookings(userId: string) {
  const bookings = await db.booking.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: { event: { select: eventSummary } } })
  return bookings.map((booking) => ({ ...booking, cancellable: booking.status === "confirmed" && !startedBy(booking.event.startsAt) }))
}

/** Cancels a booking for its owner before the event starts and gives the tickets back to the event. */
export async function cancelBooking(userId: string, bookingId: string) {
  const booking = await db.booking.findUnique({ where: { id: bookingId }, include: { event: { select: { startsAt: true } } } }) ?? fail(404, "Booking not found")
  if (booking.userId !== userId) fail(403, "You can only cancel your own bookings")
  if (booking.status === "cancelled") fail(409, "This booking is already cancelled")
  if (startedBy(booking.event.startsAt)) fail(409, "This event has already started")
  return db.$transaction(async (tx) => {
    // only a still-confirmed booking matches, so a second cancel arriving at the same moment can't return the seats twice
    const flipped = await tx.booking.updateMany({ where: { id: bookingId, status: "confirmed" }, data: { status: "cancelled", cancelledAt: Temporal.Now.instant().toString() } })
    if (flipped.count === 0) fail(409, "This booking is already cancelled")
    await tx.event.update({ where: { id: booking.eventId }, data: { seats: { increment: booking.tickets } } })
    return tx.booking.findUniqueOrThrow({ where: { id: bookingId } })
  })
}

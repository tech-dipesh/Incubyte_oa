import { Router } from "express"
import type { BookInput } from "@/bookings/schema"
import { bookSchema } from "@/bookings/schema"
import { bookTickets } from "@/bookings/service"
import type { Request, Response } from "express"
import type { EventInput, EventUpdate, Search, SeatsInput } from "@/events/schema"
import { eventSchema, searchSchema, seatsSchema, updateSchema } from "@/events/schema"
import { addSeats, cancelEvent, createEvent, listUpcoming, searchEvents, updateEvent } from "@/events/service"
import { me, requireAdmin, requireAuth } from "@/infra/auth"
import { validate } from "@/infra/http"

export const eventRoutes = Router()
eventRoutes.use(requireAuth)

eventRoutes.post("/", requireAdmin, validate(eventSchema), async (req: Request<object, unknown, EventInput>, res: Response) => {
  res.status(201).json(await createEvent(req.body))
})

eventRoutes.get("/", async (_req, res) => { res.json(await listUpcoming()) })

eventRoutes.get("/search", validate(searchSchema, "query"), async (req: Request<object, unknown, unknown, Search>, res: Response) => {
  res.json(await searchEvents(req.query))
})

eventRoutes.put("/:id", requireAdmin, validate(updateSchema), async (req: Request<{ id: string }, unknown, EventUpdate>, res: Response) => {
  res.json(await updateEvent(req.params.id, req.body))
})

eventRoutes.delete("/:id", requireAdmin, async (req: Request<{ id: string }>, res: Response) => {
  res.json(await cancelEvent(req.params.id))
})

eventRoutes.post("/:id/add-seats", requireAdmin, validate(seatsSchema), async (req: Request<{ id: string }, unknown, SeatsInput>, res: Response) => {
  res.json(await addSeats(req.params.id, req.body.seats))
})

eventRoutes.post("/:id/book", validate(bookSchema), async (req: Request<{ id: string }, unknown, BookInput>, res: Response) => {
  res.status(201).json(await bookTickets(me(req).id, req.params.id, req.body.tickets))
})

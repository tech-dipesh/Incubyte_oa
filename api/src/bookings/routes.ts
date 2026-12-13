import { Router } from "express"
import type { Request, Response } from "express"
import { cancelBooking, myBookings } from "@/bookings/service"
import { me, requireAuth } from "@/infra/auth"

export const bookingRoutes = Router()
bookingRoutes.use(requireAuth)

bookingRoutes.get("/me", async (req, res) => { res.json(await myBookings(me(req).id)) })

bookingRoutes.post("/:id/cancel", async (req: Request<{ id: string }>, res: Response) => {
  res.json(await cancelBooking(me(req).id, req.params.id))
})

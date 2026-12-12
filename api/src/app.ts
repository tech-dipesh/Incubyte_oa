import cookieParser from "cookie-parser"
import cors from "cors"
import express from "express"
import { authRoutes } from "@/auth/routes"
import { bookingRoutes } from "@/bookings/routes"
import { eventRoutes } from "@/events/routes"
import { env } from "@/infra/env"
import { errorHandler } from "@/infra/http"

export const app = express()
app.use(cors({ origin: env.WEB_URL, credentials: true }))
app.use(express.json())
app.use(cookieParser())
app.get("/health", (_req, res) => { res.send("ok") })
app.use("/api/auth", authRoutes)
app.use("/api/events", eventRoutes)
app.use("/api/bookings", bookingRoutes)
app.use((_req, res) => { res.status(404).json({ error: "Not found" }) })
app.use(errorHandler)

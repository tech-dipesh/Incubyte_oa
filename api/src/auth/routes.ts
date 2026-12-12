import { Router } from "express"
import type { Request, Response } from "express"
import type { Login, Register } from "@/auth/schema"
import { loginSchema, registerSchema } from "@/auth/schema"
import { findUser, login, register, rotateSession } from "@/auth/service"
import { clearAuthCookies, hash, me, readCookie, requireAuth, startSession } from "@/infra/auth"
import { db } from "@/infra/db"
import { fail, validate } from "@/infra/http"

export const authRoutes = Router()

authRoutes.post("/register", validate(registerSchema), async (req: Request<object, unknown, Register>, res: Response) => {
  const user = await register(req.body)
  await startSession(res, user)
  res.status(201).json(user)
})

authRoutes.post("/login", validate(loginSchema), async (req: Request<object, unknown, Login>, res: Response) => {
  const user = await login(req.body)
  await startSession(res, user)
  res.json(user)
})

authRoutes.get("/me", requireAuth, async (req, res) => { res.json(await findUser(me(req).id)) })

authRoutes.post("/refresh", async (req, res) => {
  const user = await rotateSession(readCookie(req, "refresh")) ?? fail(401, "Please log in")
  await startSession(res, user)
  res.json(user)
})

authRoutes.post("/logout", async (req, res) => {
  const token = readCookie(req, "refresh")
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } })
  clearAuthCookies(res)
  res.status(204).end()
})

import { createHash, randomBytes } from "node:crypto"
import type { NextFunction, Request, Response } from "express"
import jwt from "jsonwebtoken"
import type { Role } from "@/generated/prisma/client"
import { db } from "@/infra/db"
import { env } from "@/infra/env"
import { fail } from "@/infra/http"

const accessMinutes = 15
const refreshDays = 7
const base = { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "lax" } as const
const refreshCookie = { ...base, path: "/api/auth" } as const

export const hash = (token: string) => createHash("sha256").update(token).digest("hex")

export function readCookie(req: Request, name: string) {
  const value: unknown = (req.cookies as Record<string, unknown>)[name]
  return typeof value === "string" ? value : undefined
}

/** Sets the access and refresh cookies together, so they always share the same flags. */
export function setAuthCookies(res: Response, access: string, refresh: string) {
  res.cookie("access", access, { ...base, maxAge: accessMinutes * 60 * 1000 })
  res.cookie("refresh", refresh, { ...refreshCookie, maxAge: refreshDays * 24 * 60 * 60 * 1000 })
}

export function clearAuthCookies(res: Response) {
  res.clearCookie("access", base)
  res.clearCookie("refresh", refreshCookie)
}

/** Opens a session: a short-lived access JWT plus a refresh token stored only as a hash. */
export async function startSession(res: Response, user: { id: string; role: Role }) {
  const refresh = randomBytes(32).toString("base64url")
  const expiresAt = Temporal.Now.instant().add({ hours: refreshDays * 24 }).toString()
  await db.session.create({ data: { userId: user.id, tokenHash: hash(refresh), expiresAt } })
  setAuthCookies(res, jwt.sign({ role: user.role }, env.JWTKEY, { subject: user.id, expiresIn: accessMinutes * 60 }), refresh)
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const payload = jwt.verify(readCookie(req, "access") ?? "", env.JWTKEY)
    if (typeof payload === "string" || !payload.sub) return fail(401, "Please log in")
    req.user = { id: payload.sub, role: payload.role === "admin" ? "admin" : "user" }
    next()
  } catch {
    fail(401, "Please log in")
  }
}

export const me = (req: Request) => req.user ?? fail(401, "Please log in")

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (me(req).role !== "admin") fail(403, "Admins only")
  next()
}

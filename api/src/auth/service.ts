import argon2 from "argon2"
import type { Login, Register } from "@/auth/schema"
import { hash } from "@/infra/auth"
import { db } from "@/infra/db"
import { fail } from "@/infra/http"

const publicUser = { id: true, name: true, email: true, role: true } as const

export async function register({ name, email, password }: Register) {
  const taken = await db.user.findUnique({ where: { email } })
  if (taken) fail(409, "An account with this email already exists")
  return db.user.create({ data: { name, email, password: await argon2.hash(password) }, select: publicUser })
}

export async function login({ email, password }: Login) {
  const user = await db.user.findUnique({ where: { email } })
  const valid = user ? await argon2.verify(user.password, password) : false
  if (!user || !valid) return fail(401, "Email or password is incorrect")
  return findUser(user.id)
}

export const findUser = async (id: string) => await db.user.findUnique({ where: { id }, select: publicUser }) ?? fail(401, "Please log in")

export async function rotateSession(token: string | undefined) {
  if (!token) return null
  const session = await db.session.findFirst({ where: { tokenHash: hash(token), expiresAt: { gt: Temporal.Now.instant().toString() } } })
  if (!session) return null
  await db.session.delete({ where: { id: session.id } })
  return findUser(session.userId)
}

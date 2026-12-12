import request from "supertest"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { app } from "@/app"
import { db } from "@/infra/db"
import { asha, cookies, reset, signUp } from "./helpers"

beforeEach(reset)
afterAll(() => db.$disconnect())

describe("POST /api/auth/register", () => {
  it("creates a user account and logs it in with httpOnly cookies", async () => {
    const res = await request(app).post("/api/auth/register").send(asha)
    expect(res.status).toBe(201)
    expect(res.body).toEqual({ id: expect.any(String), name: "Asha Rao", email: "asha@example.com", role: "user" })
    expect(cookies(res).find((c) => c.startsWith("access="))).toContain("HttpOnly")
    expect(cookies(res).find((c) => c.startsWith("refresh="))).toContain("HttpOnly")
  })

  it("stores an argon2 hash, never the plain password", async () => {
    await request(app).post("/api/auth/register").send(asha)
    const user = await db.user.findUniqueOrThrow({ where: { email: asha.email } })
    expect(user.password).not.toBe(asha.password)
    expect(user.password.startsWith("$argon2id$")).toBe(true)
  })

  it("saves the email trimmed and in lower case", async () => {
    const res = await request(app).post("/api/auth/register").send({ ...asha, email: "  Asha@Example.COM " })
    expect(res.body.email).toBe("asha@example.com")
  })

  it("rejects an email that already has an account", async () => {
    await request(app).post("/api/auth/register").send(asha)
    const res = await request(app).post("/api/auth/register").send({ ...asha, email: "ASHA@example.com" })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe("An account with this email already exists")
  })

  it("rejects a bad email and a short password with a message for each field", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Asha", email: "not-an-email", password: "short" })
    expect(res.status).toBe(400)
    expect(res.body.error.fieldErrors.email).toEqual(["Please enter a valid email"])
    expect(res.body.error.fieldErrors.password).toEqual(["Please enter a password of at least 8 characters"])
  })
})

describe("POST /api/auth/login", () => {
  it("logs in with the right password, whatever the email's case", async () => {
    await signUp()
    const res = await request(app).post("/api/auth/login").send({ email: "ASHA@example.com", password: asha.password })
    expect(res.status).toBe(200)
    expect(res.body.email).toBe(asha.email)
    expect(cookies(res).some((c) => c.startsWith("access="))).toBe(true)
  })

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await signUp()
    const wrong = await request(app).post("/api/auth/login").send({ email: asha.email, password: "wrong-password" })
    const unknown = await request(app).post("/api/auth/login").send({ email: "nobody@example.com", password: "wrong-password" })
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(wrong.body.error).toBe("Email or password is incorrect")
    expect(unknown.body.error).toBe(wrong.body.error)
  })

  it("rejects a login without a password", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: asha.email })
    expect(res.status).toBe(400)
  })
})

describe("GET /api/auth/me", () => {
  it("returns the logged-in user", async () => {
    const agent = await signUp()
    const res = await agent.get("/api/auth/me")
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ name: asha.name, email: asha.email, role: "user" })
  })

  it("answers 401 without a cookie or with a tampered token", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401)
    const res = await request(app).get("/api/auth/me").set("Cookie", "access=not-a-real-token")
    expect(res.status).toBe(401)
    expect(res.body.error).toBe("Please log in")
  })
})

describe("POST /api/auth/refresh", () => {
  it("swaps the refresh token for a new one, so the old one stops working", async () => {
    const res = await request(app).post("/api/auth/register").send(asha)
    const old = cookies(res).find((c) => c.startsWith("refresh="))?.split(";")[0] ?? ""
    const first = await request(app).post("/api/auth/refresh").set("Cookie", old)
    expect(first.status).toBe(200)
    expect(cookies(first).some((c) => c.startsWith("access="))).toBe(true)
    const again = await request(app).post("/api/auth/refresh").set("Cookie", old)
    expect(again.status).toBe(401)
  })

  it("answers 401 with no refresh cookie", async () => {
    expect((await request(app).post("/api/auth/refresh")).status).toBe(401)
  })
})

describe("POST /api/auth/logout", () => {
  it("revokes the session and clears both cookies", async () => {
    const agent = await signUp()
    const res = await agent.post("/api/auth/logout")
    expect(res.status).toBe(204)
    expect(cookies(res).some((c) => c.startsWith("access=;"))).toBe(true)
    expect(await db.session.count()).toBe(0)
    expect((await agent.get("/api/auth/me")).status).toBe(401)
  })
})

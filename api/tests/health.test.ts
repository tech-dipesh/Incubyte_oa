import request from "supertest"
import { describe, expect, it } from "vitest"
import { app } from "@/app"

describe("GET /health", () => {
  it("answers ok so a host can ping the api to keep it awake", async () => {
    const res = await request(app).get("/health")
    expect(res.status).toBe(200)
    expect(res.text).toBe("ok")
  })
})

describe("an unknown route", () => {
  it("answers with a JSON 404 like every other error", async () => {
    const res = await request(app).get("/api/nothing-here")
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: "Not found" })
  })

  it("answers a malformed JSON body with a 400", async () => {
    const res = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{ not json")
    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: "Please send valid JSON" })
  })
})

import type { ErrorRequestHandler, RequestHandler } from "express"
import { z } from "zod"

/** An error that carries the HTTP status the client should see. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export const fail = (status: number, message: string): never => { throw new HttpError(status, message) }

/** Rejects a request before it reaches business logic when the body or query doesn't match the schema. */
export const validate = (schema: z.ZodType, part: "body" | "query" = "body"): RequestHandler => (req, res, next) => {
  const parsed = schema.safeParse(req[part])
  if (!parsed.success) return void res.status(400).json({ error: z.flattenError(parsed.error) })
  // express 5 makes req.query a getter, so the parsed copy is set as an own property instead
  Object.defineProperty(req, part, { value: parsed.data, writable: true })
  next()
}

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message })
  if (err instanceof SyntaxError) return void res.status(400).json({ error: "Please send valid JSON" })
  console.error(err)
  res.status(500).json({ error: "something went wrong" })
}

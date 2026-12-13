import { z } from "zod"
import { Category } from "@/generated/prisma/enums"

const req = (name: string) => z.string(`Please enter a ${name}`)

export const eventSchema = z.object({
  code: req("event code").trim().toUpperCase().min(2, "Please enter at least 2 characters for the event code").max(20, "Please keep the event code under 20 characters").regex(/^[A-Z0-9-]+$/, "Please use only letters, numbers and dashes in the event code, for example ROCK-01"),
  name: req("name").trim().min(3, "Please enter at least 3 characters for the name"),
  venue: req("venue").trim().min(2, "Please enter at least 2 characters for the venue"),
  category: z.enum(Category, "Please enter a valid category, for example concert"),
  startsAt: z.iso.datetime({ offset: true, error: "Please enter a valid date and time, for example 2026-12-31T19:30:00+05:30" }),
  price: z.number("Please enter a price").min(0, "Please enter a price of 0 or more").max(1_000_000, "Please enter a price under 10,00,000"),
  seats: z.int("Please enter a whole number of seats").min(0, "Please enter 0 or more seats"),
})

export type EventInput = z.infer<typeof eventSchema>

const price = (label: string) => z.coerce.number(`Please enter a valid ${label}`).min(0, `Please enter a ${label} of 0 or more`).optional()
const stamp = z.iso.datetime({ offset: true, error: "Please enter a valid date and time, for example 2026-12-31T19:30:00+05:30" }).optional()

export const searchSchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.enum(Category, "Please enter a valid category, for example concert").optional(),
  from: stamp,
  to: stamp,
  minPrice: price("minimum price"),
  maxPrice: price("maximum price"),
})
  .refine(({ minPrice, maxPrice }) => minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice, { error: "Please enter a minimum price that isn't above the maximum price", path: ["maxPrice"] })
  .refine(({ from, to }) => !from || !to || Temporal.Instant.compare(Temporal.Instant.from(from), Temporal.Instant.from(to)) <= 0, { error: "Please enter a start date that isn't after the end date", path: ["to"] })

export type Search = z.infer<typeof searchSchema>

export const updateSchema = eventSchema.partial().refine((input) => Object.keys(input).length > 0, { error: "Please enter at least one field to update" })

export type EventUpdate = z.infer<typeof updateSchema>

export const seatsSchema = z.object({
  seats: z.int("Please enter a whole number of seats").min(1, "Please enter at least 1 seat"),
})

export type SeatsInput = z.infer<typeof seatsSchema>

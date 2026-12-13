import { z } from "zod"

export const bookSchema = z.object({
  tickets: z.int("Please enter a whole number of tickets").min(1, "Please book at least 1 ticket"),
})

export type BookInput = z.infer<typeof bookSchema>

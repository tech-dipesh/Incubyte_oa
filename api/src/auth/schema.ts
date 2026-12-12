import { z } from "zod"

const req = (name: string) => z.string(`Please enter a ${name}`)

export const registerSchema = z.object({
  name: req("name").trim().min(2, "Please enter at least 2 characters for the name"),
  email: req("email").trim().toLowerCase().pipe(z.email("Please enter a valid email")),
  password: req("password").min(8, "Please enter a password of at least 8 characters"),
})

export type Register = z.infer<typeof registerSchema>

export const loginSchema = z.object({
  email: req("email").trim().toLowerCase().pipe(z.email("Please enter a valid email")),
  password: req("password").min(1, "Please enter a password"),
})

export type Login = z.infer<typeof loginSchema>

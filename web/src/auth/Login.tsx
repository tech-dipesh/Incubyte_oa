import { useState } from "react"
import type { SubmitEvent } from "react"
import { Link, useRevalidator } from "react-router"
import { api, errorText } from "@/lib/api"

export default function Login() {
  const { revalidate } = useRevalidator()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError("")
    try {
      await api.post("/api/auth/login", body)
      await revalidate()
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="flex max-w-sm flex-col gap-4">
      <title>Log in · Box Office</title>
      <h1 className="text-2xl font-semibold text-ink">Log in</h1>
      <label className="flex flex-col gap-1 text-sm">Email<input className="input" name="email" type="email" autoComplete="email" required /></label>
      <label className="flex flex-col gap-1 text-sm">Password<input className="input" name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button className="btn-primary self-start" disabled={busy}>{busy ? "Logging in..." : "Log in"}</button>
      <p className="text-sm">No account? <Link className="link" to="/register">Create one</Link></p>
    </form>
  )
}

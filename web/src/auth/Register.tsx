import { useState } from "react"
import type { SubmitEvent } from "react"
import { Link, useRevalidator } from "react-router"
import { api, errorText } from "@/lib/api"

export default function Register() {
  const { revalidate } = useRevalidator()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError("")
    try {
      await api.post("/api/auth/register", body)
      await revalidate()
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="flex max-w-sm flex-col gap-4">
      <title>Create account · Box Office</title>
      <h1 className="text-2xl font-semibold text-ink">Create account</h1>
      <label className="flex flex-col gap-1 text-sm">Name<input className="input" name="name" autoComplete="name" required minLength={2} /></label>
      <label className="flex flex-col gap-1 text-sm">Email<input className="input" name="email" type="email" autoComplete="email" required /></label>
      <label className="flex flex-col gap-1 text-sm">
        Password
        <input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} aria-describedby="password-hint" />
        <span id="password-hint" className="text-[13px] text-muted">At least 8 characters</span>
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button className="btn-primary self-start" disabled={busy}>{busy ? "Creating account..." : "Create account"}</button>
      <p className="text-sm">Have an account? <Link className="link" to="/login">Log in</Link></p>
    </form>
  )
}

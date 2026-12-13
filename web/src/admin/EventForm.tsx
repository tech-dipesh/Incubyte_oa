import { useState } from "react"
import type { SubmitEvent } from "react"
import { api, errorText } from "@/lib/api"
import { fromLocalInput, toLocalInput } from "@/lib/format"
import type { EventItem } from "@/lib/types"

type Props = { event?: EventItem; onSaved: (text: string) => void; onCancel: () => void }

export default function EventForm({ event, onSaved, onCancel }: Props) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const text = (key: string) => { const value = form.get(key); return typeof value === "string" ? value : "" }
    const body = { code: text("code").toUpperCase(), name: text("name"), venue: text("venue"), category: text("category"), startsAt: fromLocalInput(text("startsAt")), price: Number(text("price")), seats: Number(text("seats")) }
    setBusy(true)
    setError("")
    try {
      await (event ? api.put(`/api/events/${event.id}`, body) : api.post("/api/events", body))
      onSaved(event ? `Saved ${body.code}.` : `Created ${body.code}.`)
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-3 border-b border-line pb-5 sm:grid-cols-4">
      <h2 className="font-semibold text-ink sm:col-span-4">{event ? `Edit ${event.code}` : "New event"}</h2>
      <label className="flex flex-col gap-1 text-sm">Code<input className="input uppercase" name="code" defaultValue={event?.code} required minLength={2} maxLength={20} pattern="[A-Za-z0-9\-]+" title="Letters, numbers and dashes" /></label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-3">Name<input className="input" name="name" defaultValue={event?.name} required minLength={3} /></label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">Venue<input className="input" name="venue" defaultValue={event?.venue} required minLength={2} /></label>
      <label className="flex flex-col gap-1 text-sm">
        Category
        <select className="input" name="category" defaultValue={event?.category ?? "concert"}>
          <option value="concert">Concert</option>
          <option value="conference">Conference</option>
          <option value="sports">Sports</option>
          <option value="theatre">Theatre</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">Starts<input className="input" name="startsAt" type="datetime-local" defaultValue={event && toLocalInput(event.startsAt)} required /></label>
      <label className="flex flex-col gap-1 text-sm">Price ₹<input className="input" name="price" type="number" min="0" step="0.01" defaultValue={event?.price} required /></label>
      <label className="flex flex-col gap-1 text-sm">Seats<input className="input" name="seats" type="number" min="0" step="1" defaultValue={event?.seats} required /></label>
      <div className="flex items-end gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? "Saving..." : event ? "Save" : "Create"}</button>
        <button className="link" type="button" onClick={onCancel}>Cancel</button>
      </div>
      {error && <p role="alert" className="text-sm text-danger sm:col-span-4">{error}</p>}
    </form>
  )
}

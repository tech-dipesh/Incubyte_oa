import { useState } from "react"
import type { SubmitEvent } from "react"
import { Navigate } from "react-router"
import EventForm from "@/admin/EventForm"
import { useUser } from "@/auth/user"
import { api, errorText, useFetchData } from "@/lib/api"
import { money, plural, when } from "@/lib/format"
import type { EventItem, Notice } from "@/lib/types"

type Panel = { kind: "new" } | { kind: "edit" | "seats" | "delete"; event: EventItem } | null

type PanelProps = { event: EventItem; onDone: (text: string) => void; onCancel: () => void }

function AddSeats({ event, onDone, onCancel }: PanelProps) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const seats = Number(new FormData(e.currentTarget).get("seats"))
    setBusy(true)
    try {
      const { data } = await api.post<EventItem>(`/api/events/${event.id}/add-seats`, { seats })
      onDone(`Added ${plural(seats, "seat")} to ${event.name}. It now has ${String(data.seats)} left.`)
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-5">
      <label htmlFor="add-seats" className="text-ink">Add seats to {event.name} ({event.seats} left)</label>
      <input id="add-seats" className="input w-24" name="seats" type="number" min="1" step="1" required />
      <button className="btn-primary" disabled={busy}>{busy ? "Adding..." : "Add seats"}</button>
      <button className="link" type="button" onClick={onCancel}>Cancel</button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </form>
  )
}

function DeleteEvent({ event, onDone, onCancel }: PanelProps) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const remove = async () => {
    setBusy(true)
    try {
      await api.delete(`/api/events/${event.id}`)
      onDone(`${event.name} is cancelled, along with every booking for it.`)
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 border-b border-line pb-5">
      <span className="text-ink">Delete {event.name}? This cancels the event and every booking for it.</span>
      <button className="link text-danger hover:text-danger" type="button" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting..." : "Yes, delete"}</button>
      <button className="link" type="button" onClick={onCancel}>Keep it</button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </div>
  )
}

export default function Admin() {
  const user = useUser()
  const { data, error, loading, reload } = useFetchData<EventItem[]>("/api/events")
  const [panel, setPanel] = useState<Panel>(null)
  const [notice, setNotice] = useState<Notice>()
  if (user?.role !== "admin") return <Navigate to="/" replace />
  const open = (next: Panel) => () => { setPanel(next); setNotice(undefined); scrollTo({ top: 0, behavior: "smooth" }) }
  const close = () => { setPanel(null) }
  const finish = (text: string) => { setPanel(null); setNotice({ ok: true, text }); reload() }
  return (
    <div className="flex flex-col gap-4">
      <title>Manage events · Box Office</title>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-ink">Manage events</h1>
        <button className="btn-primary" type="button" onClick={open({ kind: "new" })}>New event</button>
      </div>
      {panel?.kind === "new" && <EventForm key="new" onSaved={finish} onCancel={close} />}
      {panel?.kind === "edit" && <EventForm key={panel.event.id} event={panel.event} onSaved={finish} onCancel={close} />}
      {panel?.kind === "seats" && <AddSeats key={panel.event.id} event={panel.event} onDone={finish} onCancel={close} />}
      {panel?.kind === "delete" && <DeleteEvent key={panel.event.id} event={panel.event} onDone={finish} onCancel={close} />}
      {notice && <p role="status" className="text-ink">{notice.text}</p>}
      {loading && <p role="status">Loading events...</p>}
      {error && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-danger">{error}</p>
          <button className="btn" type="button" onClick={reload}>Try again</button>
        </div>
      )}
      {data?.length === 0 && <p className="text-ink">No upcoming events. Create one with New event.</p>}
      {data && data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th scope="col" className="max-sm:hidden">Code</th>
                <th scope="col">Event</th>
                <th scope="col" className="text-right max-sm:hidden">Price</th>
                <th scope="col" className="text-right max-sm:hidden">Seats</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((event) => (
                <tr key={event.id}>
                  <td className="max-sm:hidden">{event.code}</td>
                  <td>
                    <div className="text-ink">{event.name}</div>
                    <div className="text-[13px] text-muted">{when(event.startsAt)}<span className="sm:hidden"> · {event.code} · {money(event.price)} · {plural(event.seats, "seat")}</span></div>
                  </td>
                  <td className="text-right max-sm:hidden">{money(event.price)}</td>
                  <td className="text-right max-sm:hidden">{event.seats}</td>
                  <td>
                    <div className="flex flex-wrap gap-x-3">
                      <button className="link" type="button" onClick={open({ kind: "edit", event })}>Edit</button>
                      <button className="link" type="button" onClick={open({ kind: "seats", event })}>Add seats</button>
                      <button className="link" type="button" onClick={open({ kind: "delete", event })}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

import { useState } from "react"
import { Link } from "react-router"
import { api, errorText, useFetchData } from "@/lib/api"
import { money, plural, when } from "@/lib/format"
import type { Booking, Notice } from "@/lib/types"

function BookingRow({ booking, onDone }: { booking: Booking; onDone: (notice: Notice) => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const { event, tickets } = booking
  const cancelled = booking.status === "cancelled"
  const note = cancelled ? (event.status === "cancelled" ? "Event cancelled" : "") : booking.cancellable ? null : "Started"
  const status = cancelled ? "Cancelled" : "Confirmed"
  const cancel = async () => {
    setBusy(true)
    try {
      await api.post(`/api/bookings/${booking.id}/cancel`)
      onDone({ ok: true, text: `Cancelled ${plural(tickets, "ticket")} for ${event.name}. The seats are back on sale.` })
    } catch (err) {
      onDone({ ok: false, text: errorText(err) })
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }
  return (
    <tr>
      <td>
        <div className="text-ink">{event.name}</div>
        <div className="text-[13px] text-muted">{event.venue}</div>
        <div className="text-[13px] text-muted sm:hidden">{when(event.startsAt)}</div>
        <div className="text-sm sm:hidden">{plural(tickets, "ticket")} · {money(booking.total)} · {status}</div>
      </td>
      <td className="whitespace-nowrap max-sm:hidden">{when(event.startsAt)}</td>
      <td className="text-right max-sm:hidden">{tickets}</td>
      <td className="text-right max-sm:hidden">{money(booking.total)}</td>
      <td className={cancelled ? "text-muted max-sm:hidden" : "max-sm:hidden"}>{status}</td>
      <td>
        {note !== null && <span className="text-sm text-muted">{note}</span>}
        {note === null && !confirming && <button className="btn" type="button" onClick={() => { setConfirming(true) }}>Cancel</button>}
        {note === null && confirming && (
          <div className="flex flex-wrap items-center gap-x-2 text-sm">
            <span>Cancel {plural(tickets, "ticket")}?</span>
            <button className="link" type="button" disabled={busy} onClick={() => void cancel()}>{busy ? "Cancelling..." : "Yes"}</button>
            <button className="link" type="button" onClick={() => { setConfirming(false) }}>No</button>
          </div>
        )}
      </td>
    </tr>
  )
}

export default function Bookings() {
  const { data, error, loading, reload } = useFetchData<Booking[]>("/api/bookings/me")
  const [notice, setNotice] = useState<Notice>()
  const done = (next: Notice) => { setNotice(next); reload() }
  return (
    <div className="flex flex-col gap-4">
      <title>My bookings · Box Office</title>
      <h1 className="text-2xl font-semibold text-ink">My bookings</h1>
      {notice && <p role={notice.ok ? "status" : "alert"} className={notice.ok ? "text-ink" : "text-danger"}>{notice.text}</p>}
      {loading && <p role="status">Loading your bookings...</p>}
      {error && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-danger">{error}</p>
          <button className="btn" type="button" onClick={reload}>Try again</button>
        </div>
      )}
      {data?.length === 0 && (
        <div className="flex flex-col items-start">
          <p className="text-ink">No bookings yet.</p>
          <Link className="link" to="/">Browse events</Link>
        </div>
      )}
      {data && data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col" className="max-sm:hidden">Starts</th>
                <th scope="col" className="text-right max-sm:hidden">Tickets</th>
                <th scope="col" className="text-right max-sm:hidden">Total</th>
                <th scope="col" className="max-sm:hidden">Status</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>{data.map((booking) => <BookingRow key={booking.id} booking={booking} onDone={done} />)}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}

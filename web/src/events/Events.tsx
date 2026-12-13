import { useState } from "react"
import type { ChangeEvent, SubmitEvent } from "react"
import { Link } from "react-router"
import { api, errorText, useFetchData } from "@/lib/api"
import { fromLocalInput, hasStarted, money, plural, when } from "@/lib/format"
import type { Booking, EventItem, Notice } from "@/lib/types"
import { useDebounced } from "@/lib/useDebounced"

const empty = { name: "", venue: "", category: "", from: "", to: "", minPrice: "", maxPrice: "" }

function searchUrl({ from, to, ...rest }: typeof empty) {
  const range = { from: from && fromLocalInput(`${from}T00:00`), to: to && fromLocalInput(`${to}T23:59:59`) }
  const used = Object.entries({ ...rest, ...range }).filter(([, value]) => value)
  return used.length ? `/api/events/search?${new URLSearchParams(used).toString()}` : "/api/events"
}

function EventRow({ event, onDone }: { event: EventItem; onDone: (notice: Notice) => void }) {
  const [tickets, setTickets] = useState("1")
  const [busy, setBusy] = useState(false)
  const closed = event.seats === 0 ? "Sold out" : hasStarted(event.startsAt) ? "Started" : ""
  const book = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { data } = await api.post<Booking>(`/api/events/${event.id}/book`, { tickets: Number(tickets) })
      onDone({ ok: true, text: `Booked ${plural(data.tickets, "ticket")} for ${event.name}, ${money(data.total)} total.` })
      setTickets("1")
    } catch (err) {
      onDone({ ok: false, text: errorText(err) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <tr>
      <td className="whitespace-nowrap max-sm:hidden">{when(event.startsAt)}</td>
      <td>
        <div className="text-ink">{event.name}</div>
        <div className="text-[13px] text-muted">{event.venue}</div>
        <div className="text-[13px] text-muted sm:hidden">{when(event.startsAt)}</div>
        <div className="text-sm sm:hidden">{money(event.price)} · {event.seats} left</div>
      </td>
      <td className="text-right max-sm:hidden">{money(event.price)}</td>
      <td className="text-right max-sm:hidden">{event.seats}</td>
      <td>
        {closed ? <button className="btn" type="button" disabled>{closed}</button> : (
          <form onSubmit={(e) => void book(e)} className="flex gap-1.5">
            <input className="input w-16" type="number" min="1" max={event.seats} step="1" required value={tickets} onChange={(e) => { setTickets(e.target.value) }} aria-label={`Tickets for ${event.name}`} />
            <button className="btn" disabled={busy}>{busy ? "Booking..." : "Book"}</button>
          </form>
        )}
      </td>
    </tr>
  )
}

export default function Events() {
  const [filters, setFilters] = useState(empty)
  const [more, setMore] = useState(false)
  const [notice, setNotice] = useState<Notice>()
  const settled = useDebounced(filters, 300)
  const url = searchUrl(settled)
  const { data, error, loading, reload } = useFetchData<EventItem[]>(url)
  const hidden = [filters.venue, filters.from, filters.to, filters.minPrice, filters.maxPrice].filter(Boolean).length
  const change = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setFilters({ ...filters, [e.target.name]: e.target.value }) }
  const done = (next: Notice) => { setNotice(next); reload() }
  return (
    <div className="flex flex-col gap-4">
      <title>Events · Box Office</title>
      <h1 className="text-2xl font-semibold text-ink">Events</h1>
      <form role="search" aria-label="Search and filter events" onSubmit={(e) => { e.preventDefault() }} onReset={() => { setFilters(empty) }} className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <input className="input min-w-0 flex-[1_1_240px]" type="search" name="name" value={filters.name} onChange={change} placeholder="Search events" aria-label="Search by event name" />
          <select className="input w-auto flex-[0_1_180px]" name="category" value={filters.category} onChange={change} aria-label="Category">
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
            <option value="other">Other</option>
          </select>
          <button className="link" type="button" aria-expanded={more} onClick={() => { setMore(!more) }}>{more ? "Fewer filters" : `More filters${hidden ? ` (${String(hidden)})` : ""}`}</button>
        </div>
        {more && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <input className="input min-w-0 flex-[1_1_180px]" type="search" name="venue" value={filters.venue} onChange={change} placeholder="Venue or city" aria-label="Venue or city" />
            <label className="flex items-center gap-2">From<input className="input w-auto" type="date" name="from" value={filters.from} onChange={change} /></label>
            <label className="flex items-center gap-2">To<input className="input w-auto" type="date" name="to" value={filters.to} onChange={change} /></label>
            <input className="input w-24" type="number" min="0" name="minPrice" value={filters.minPrice} onChange={change} placeholder="Min ₹" aria-label="Minimum price in rupees" />
            <input className="input w-24" type="number" min="0" name="maxPrice" value={filters.maxPrice} onChange={change} placeholder="Max ₹" aria-label="Maximum price in rupees" />
            <button className="link" type="reset">Clear</button>
          </div>
        )}
      </form>
      {notice && (
        <p role={notice.ok ? "status" : "alert"} className={notice.ok ? "text-ink" : "text-danger"}>
          {notice.text} {notice.ok && <Link className="link" to="/bookings">See My bookings</Link>}
        </p>
      )}
      {loading && <p role="status">Loading events...</p>}
      {error && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-danger">{error}</p>
          <button className="btn" type="button" onClick={reload}>Try again</button>
        </div>
      )}
      {data?.length === 0 && (
        <div className="flex flex-col items-start">
          <p className="text-ink">{url === "/api/events" ? "No upcoming events yet." : "No events match these filters."}</p>
          {url !== "/api/events" && <button className="link" type="button" onClick={() => { setFilters(empty) }}>Clear filters</button>}
        </div>
      )}
      {data && data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th scope="col" className="max-sm:hidden">When</th>
                <th scope="col">Event</th>
                <th scope="col" className="text-right max-sm:hidden">Price</th>
                <th scope="col" className="text-right max-sm:hidden">Left</th>
                <th scope="col">Tickets</th>
              </tr>
            </thead>
            <tbody>{data.map((event) => <EventRow key={event.id} event={event} onDone={done} />)}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}

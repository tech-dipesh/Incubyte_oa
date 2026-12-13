export type Role = "user" | "admin"

export type Category = "concert" | "conference" | "sports" | "theatre" | "other"

export type User = { id: string; name: string; email: string; role: Role }

export type EventItem = { id: string; code: string; name: string; venue: string; category: Category; startsAt: string; price: string; seats: number; status: "active" | "cancelled" }

export type Booking = { id: string; tickets: number; total: string; status: "confirmed" | "cancelled"; createdAt: string; cancellable: boolean; event: Pick<EventItem, "id" | "code" | "name" | "venue" | "startsAt" | "status"> }

export type Notice = { ok: boolean; text: string }

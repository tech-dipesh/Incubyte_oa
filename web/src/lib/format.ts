const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
const dateTime = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

export const money = (value: string | number) => rupees.format(Number(value))

export const when = (iso: string) => dateTime.format(Date.parse(iso))

export const hasStarted = (iso: string) => Date.parse(iso) <= Date.now()

export const plural = (count: number, word: string) => `${String(count)} ${word}${count === 1 ? "" : "s"}`

// datetime-local inputs speak local wall-clock time, the api speaks utc instants
export const fromLocalInput = (value: string) => new Date(value).toISOString()

export function toLocalInput(iso: string) {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

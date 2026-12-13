import { Suspense } from "react"
import { Navigate, NavLink, Outlet, useLoaderData, useLocation, useRevalidator } from "react-router"
import type { loadUser } from "@/auth/user"
import { api } from "@/lib/api"

const tab = ({ isActive }: { isActive: boolean }) => (isActive ? "font-semibold text-ink" : "text-muted hover:text-ink")

export default function App() {
  const user = useLoaderData<typeof loadUser>()
  const { pathname } = useLocation()
  const { revalidate } = useRevalidator()
  const guest = pathname === "/login" || pathname === "/register"
  if (!user && !guest) return <Navigate to="/login" replace />
  if (user && guest) return <Navigate to="/" replace />
  const logout = async () => {
    await api.post("/api/auth/logout")
    await revalidate()
  }
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line">
        <nav aria-label="Main" className="mx-auto flex min-h-14 max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
          <span className="font-semibold text-ink">Box Office</span>
          {user && (
            <>
              <NavLink to="/" end className={tab}>Events</NavLink>
              <NavLink to="/bookings" className={tab}>My bookings</NavLink>
              {user.role === "admin" && <NavLink to="/admin" className={tab}>Manage events</NavLink>}
              <span className="ml-auto flex items-center gap-4 text-sm">
                {user.name}
                <button className="link" type="button" onClick={() => void logout()}>Log out</button>
              </span>
            </>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Suspense fallback={<p role="status">Loading...</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

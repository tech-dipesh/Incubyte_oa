import "@fontsource-variable/plus-jakarta-sans"
import "@/globals.css"
import { lazy, StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter, RouterProvider } from "react-router"
import App from "@/App"
import ErrorPage from "@/ErrorPage"
import { loadUser } from "@/auth/user"

const Events = lazy(() => import("@/events/Events"))
const Bookings = lazy(() => import("@/bookings/Bookings"))
const Admin = lazy(() => import("@/admin/Admin"))
const Login = lazy(() => import("@/auth/Login"))
const Register = lazy(() => import("@/auth/Register"))

const router = createBrowserRouter([
  {
    id: "root", path: "/", element: <App />, loader: loadUser, errorElement: <ErrorPage />, hydrateFallbackElement: <p className="p-6">Loading...</p>,
    children: [
      { index: true, element: <Events /> },
      { path: "bookings", element: <Bookings /> },
      { path: "admin", element: <Admin /> },
      { path: "login", element: <Login /> },
      { path: "register", element: <Register /> },
    ],
  },
])

createRoot(document.getElementById("root")!).render(<StrictMode><RouterProvider router={router} /></StrictMode>)

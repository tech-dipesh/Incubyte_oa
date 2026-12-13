import { isRouteErrorResponse, Link, useRouteError } from "react-router"

export default function ErrorPage() {
  const err = useRouteError()
  const missing = isRouteErrorResponse(err) && err.status === 404
  return (
    <main className="mx-auto flex max-w-5xl flex-col items-start gap-3 px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold text-ink">{missing ? "Page not found" : "Something went wrong"}</h1>
      <p>{missing ? "This page doesn't exist." : "Please reload the page and try again."}</p>
      <Link className="link" to="/">Back to events</Link>
    </main>
  )
}

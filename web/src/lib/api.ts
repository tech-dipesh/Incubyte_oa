import axios from "axios"
import type { InternalAxiosRequestConfig } from "axios"
import { useCallback, useEffect, useState } from "react"

export const api = axios.create({ baseURL: import.meta.env.VITE_API, withCredentials: true, timeout: 15000 })

const noRetry = ["/api/auth/login", "/api/auth/register", "/api/auth/refresh"]
let refreshing: Promise<unknown> | null = null

// an expired access cookie gets one silent refresh, shared by every call that failed at the same time
api.interceptors.response.use(undefined, async (err: unknown) => {
  if (!axios.isAxiosError(err)) throw err
  const config = err.config as (InternalAxiosRequestConfig & { retried?: boolean }) | undefined
  if (err.response?.status !== 401 || !config || config.retried || noRetry.includes(config.url ?? "")) throw err
  config.retried = true
  refreshing ??= api.post("/api/auth/refresh").finally(() => { refreshing = null })
  try {
    await refreshing
  } catch {
    if (config.url !== "/api/auth/me" && location.pathname !== "/login") location.assign("/login")
    throw err
  }
  return api(config)
})

type ApiError = { error?: string | { formErrors?: string[]; fieldErrors?: Record<string, string[] | undefined> } }

export function errorText(err: unknown) {
  if (!axios.isAxiosError<ApiError>(err)) return "Something went wrong. Please try again."
  if (err.code === "ECONNABORTED") return "The server took too long to answer. Please try again."
  if (!err.response) return "Can't reach the server. Check your connection and try again."
  const body = err.response.data.error
  if (typeof body === "string") return body
  const fields = Object.values(body?.fieldErrors ?? {})
  return body?.formErrors?.[0] ?? fields[0]?.[0] ?? "Something went wrong. Please try again."
}

export function useFetchData<T>(url: string) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string>()
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => { controller.abort(); setError("The server took too long to answer. Please try again.") }, 15000)
    const load = async () => {
      try {
        const res = await api.get<T>(url, { signal: controller.signal })
        setData(res.data)
        setError(undefined)
      } catch (err) {
        if (!axios.isCancel(err)) setError(errorText(err))
      } finally {
        clearTimeout(timer)
      }
    }
    void load()
    return () => { clearTimeout(timer); controller.abort() }
  }, [url, version])
  const reload = useCallback(() => { setVersion((count) => count + 1) }, [])
  return { data, error, loading: !data && !error, reload }
}

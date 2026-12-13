import { useRouteLoaderData } from "react-router"
import { api } from "@/lib/api"
import type { User } from "@/lib/types"

export async function loadUser() {
  try {
    return (await api.get<User>("/api/auth/me")).data
  } catch {
    return null
  }
}

export const useUser = () => useRouteLoaderData<typeof loadUser>("root") ?? null

import { useCallback, useEffect, useMemo, useState } from "react"

import { api, SESSION_EXPIRED_EVENT, tokenStorage } from "@/api/client"
import { AuthContext } from "@/auth/authContext"

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)

  // "checking" while a saved token is confirmed with the backend, then "ready"


  // Pages wait for "ready" so they don't flash the logged-out view on refresh
  const [status, setStatus] = useState(() => (tokenStorage.get() ? "checking" : "ready"))

  // Restore the session after a refresh: the token is saved (the user is not)
  useEffect(() => {
    if (!tokenStorage.get()) return

    let cancelled = false

    api
      .get("/users/me")
      .then((response) => {
        if (!cancelled) setUser(response.data)
      })
      .catch(() => {
        // A rejected token = cleared by the 401 handler in api/client.js.

        // If the server is down, we keep the token and simply start logged out
      })
      .finally(() => {
        if (!cancelled) setStatus("ready")
      })

    return () => {
      cancelled = true
    }
  }, [])

  // api/client.js sends this event when the backend rejects the token mid-session
  useEffect(() => {
    const handleExpired = () => setUser(null)
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired)
  }, [])

  const login = useCallback(async (email, password) => {
    const response = await api.post("/auth/login", { email, password })
    tokenStorage.set(response.data.access_token)
    setUser(response.data.user)
    return response.data.user
  }, [])

  // Registration creates the account but returns no token

  // The signup page logs in separately afterward
  const register = useCallback(async (details) => {
    const response = await api.post("/auth/register", details)
    return response.data
  }, [])

  const logout = useCallback(async () => {
    try {
      // Revokes the token on the server, so a copied token = stops working 
      await api.post("/auth/logout")
    } catch {
      // Log out locally even if the server is down or the token already expired
    } finally {
      tokenStorage.clear()
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
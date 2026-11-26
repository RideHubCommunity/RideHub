import { createContext, useContext } from "react"

// The context and hook live apart from AuthProvider.jsx, so that file exports only a component
export const AuthContext = createContext(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>.")
  }
  return context
}

// Where each account type lands after logging in

// Riders go to My Garage until the rider Overview page is built
export function homePathFor(user) {
  return user?.role === "shop" ? "/workshop" : "/rider/garage"
}
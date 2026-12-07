import { Navigate, useLocation } from "@/lib/router"

import { homePathFor, useAuth } from "@/auth/authContext"

// Wraps member routes. role limits a group of routes to "rider" or "shop"


// The backend checks roles as well (this only keeps people out of screens their account can't use :))
export default function ProtectedRoute({ role, children }) {
  const { user, status, loggedOut } = useAuth()
  const location = useLocation()

  if (status === "checking") {
    return (
        <p role="status" className="min-h-screen bg-[#090909] px-5 py-20 text-center text-[#a1a1a1]">        Checking your session…
      </p>
    )
  }

  if (!user) {
    // Someone who just pressed Log out goes to the landing page. Next.js loads the landing page
    // in the background, so without this the member page would send them to /login first.
    if (loggedOut) {
      return <Navigate to="/" replace />
    }
    // Remember where they were going, so login can send them back there
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (role && user.role !== role) {
    return <Navigate to={homePathFor(user)} replace />
  }

  return children
}
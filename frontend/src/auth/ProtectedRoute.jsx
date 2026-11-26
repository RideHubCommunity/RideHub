import { Navigate, Outlet, useLocation } from "react-router-dom"

import { homePathFor, useAuth } from "@/auth/authContext"

// Wraps member routes. role limits a group of routes to "rider" or "shop"


// The backend checks roles as well (this only keeps people out of screens their account can't use :))
export default function ProtectedRoute({ role }) {
  const { user, status } = useAuth()
  const location = useLocation()

  if (status === "checking") {
    return (
        <p role="status" className="min-h-screen bg-[#090909] px-5 py-20 text-center text-[#a1a1a1]">        Checking your session…
      </p>
    )
  }

  if (!user) {
    // Remember where they were going, so login can send them back there
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (role && user.role !== role) {
    return <Navigate to={homePathFor(user)} replace />
  }

  return <Outlet />
}
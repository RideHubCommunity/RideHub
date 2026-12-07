import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MemoryRouter, Outlet, Routes, Route, useLocation } from "react-router-dom"

import ProtectedRoute from "@/auth/ProtectedRoute"
import { AuthContext } from "@/auth/authContext"

// Display the requested page after a login redirect.
function LoginPage() {
  const location = useLocation()

  return (
    <div>
      <h1>Login Page</h1>
      <p>{location.state?.from}</p>
    </div>
  )
}

// Simulate authentication and navigation.
function renderProtectedRoute({
  user = null,
  status = "ready",
  loggedOut = false,
  role,
  path = "/protected",
} = {}) {
  return render(
    <AuthContext.Provider value={{ user, status, loggedOut }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<h1>Landing Page</h1>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/rider" element={<h1>Rider Home</h1>} />
          <Route path="/workshop" element={<h1>Workshop Home</h1>} />

          <Route element={<ProtectedRoute role={role}><Outlet /></ProtectedRoute>}>
            <Route
              path="/protected"
              element={<h1>Protected Content</h1>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

describe("ProtectedRoute", () => {
  it("displays a loading state while checking the session", () => {
    renderProtectedRoute({ status: "checking" })

    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking your session"
    )
  })

  it("redirects unauthenticated users to login", () => {
    renderProtectedRoute()

    expect(screen.getByText("Login Page")).toBeInTheDocument()
  })

  it("remembers the originally requested page", () => {
    renderProtectedRoute()

    expect(screen.getByText("/protected")).toBeInTheDocument()
  })

  it("allows riders to access rider-only pages", () => {
    renderProtectedRoute({
      user: { role: "rider" },
      role: "rider",
    })

    expect(screen.getByText("Protected Content")).toBeInTheDocument()
  })

  it("allows shops to access shop-only pages", () => {
    renderProtectedRoute({
      user: { role: "shop" },
      role: "shop",
    })

    expect(screen.getByText("Protected Content")).toBeInTheDocument()
  })

  it("redirects riders away from shop-only pages", () => {
    renderProtectedRoute({
      user: { role: "rider" },
      role: "shop",
    })

    expect(screen.getByText("Rider Home")).toBeInTheDocument()
  })

  it("redirects shops away from rider-only pages", () => {
    renderProtectedRoute({
      user: { role: "shop" },
      role: "rider",
    })

    expect(screen.getByText("Workshop Home")).toBeInTheDocument()
  })

  it("allows authenticated users to access shared pages", () => {
    renderProtectedRoute({
      user: { role: "rider" },
    })

    expect(screen.getByText("Protected Content")).toBeInTheDocument()
  })
  
  it("sends users who just logged out to the landing page", () => {
    renderProtectedRoute({ loggedOut: true })

    expect(screen.getByText("Landing Page")).toBeInTheDocument()
  })
})
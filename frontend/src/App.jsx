import { BrowserRouter, Link, Route, Routes } from "react-router-dom"

import AuthProvider from "@/auth/AuthProvider"
import ProtectedRoute from "@/auth/ProtectedRoute"
import { useAuth } from "@/auth/authContext"
import PublicLayout from "@/components/layout/PublicLayout"
import HomePage from "@/pages/HomePage"

import RegisterPage from "@/pages/auth/RegisterPage"
import LoginPage from "@/pages/auth/LoginPage"

// Temporary destinations let us check navigation before building each feature.
function PagePlaceholder({ title }) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-4 text-[#a1a1a1]">This page is coming soon.</p>
    </section>
  )
}

function NotFoundPage() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-4 text-[#a1a1a1]">
        Check the address or return to the home page.
      </p>
      <Link to="/" className="mt-6 inline-block underline underline-offset-4">
        Back to RideHub
      </Link>
    </section>
  )
}

// Temporary member page. It proves login, refresh and role checks work until the member layout and the real pages replace it
function MemberPlaceholder({ title }) {
  const { user } = useAuth()
  const accountType = user.role === "shop" ? "mechanic shop" : "rider"

  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-4 text-[#b8b7b2]">
        You're logged in as {user.email} with a {accountType} account.
      </p>
      <p className="mt-2 text-[#a1a1a1]">This page is coming soon.</p>
    </section>
  )
}


export default function App() {
  return (
    <BrowserRouter>
      {/* Inside the router, so pages that use login state can also redirect. */}
      <AuthProvider>
        <Routes>
          {/* All public pages share the same header and background. */}
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="community" element={<PagePlaceholder title="The Community" />} />
            <Route path="mechanics" element={<PagePlaceholder title="Find a Mechanic" />} />
            <Route path="marketplace" element={<PagePlaceholder title="Marketplace" />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            
            {/* Temporary member pages, to test login until the member layout exists. */}
            <Route element={<ProtectedRoute role="rider" />}>
              <Route path="rider/garage" element={<MemberPlaceholder title="My Garage" />} />
            </Route>
            <Route element={<ProtectedRoute role="shop" />}>
              <Route path="workshop" element={<MemberPlaceholder title="Workshop Overview" />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
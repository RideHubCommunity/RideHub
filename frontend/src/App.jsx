import { BrowserRouter, Link, Route, Routes } from "react-router-dom"

import PublicLayout from "@/components/layout/PublicLayout"
import HomePage from "@/pages/HomePage"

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

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* All public pages share the same header and background. */}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route
            path="community"
            element={<PagePlaceholder title="The Community" />}
          />
          <Route
            path="mechanics"
            element={<PagePlaceholder title="Find a Mechanic" />}
          />
          <Route
            path="marketplace"
            element={<PagePlaceholder title="Marketplace" />}
          />
          <Route
            path="login"
            element={<PagePlaceholder title="Log in" />}
          />
          <Route
            path="register"
            element={<PagePlaceholder title="Join RideHub" />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
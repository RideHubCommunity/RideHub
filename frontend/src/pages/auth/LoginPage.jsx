import { useState } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"

import { getErrorMessage } from "@/api/client"
import { homePathFor, useAuth } from "@/auth/authContext"
import AuthPanel from "@/components/auth/AuthPanel"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

export default function LoginPage() {
  const { user, login } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  // Once logged in (now or from an earlier visit), go to the page they were trying to open, or to their account's home page.
  if (user) {
    return <Navigate to={location.state?.from ?? homePathFor(user)} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSubmitting(true)

    try {
      await login(email.trim(), password)
      // No navigate() here: the new user state re-renders this page into the redirect above.
    } catch (err) {
      setError(getErrorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <AuthPanel eyebrow="Welcome back" title="Get back on the road.">
      {location.state?.notice && (
        <p role="status" className="mb-6 border-l-2 border-[#a5444c] bg-white/5 px-4 py-3 text-sm">
          {location.state.notice}
        </p>
      )}

      <form onSubmit={handleSubmit} className="grid gap-5">
        <FormField
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {error && (
          <p role="alert" className="text-sm text-[#e0787f]">
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={submitting}
          className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
        >
          {submitting ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[#a1a1a1]">
        New to RideHub?{" "}
        <Link to="/register" className="font-medium text-[#e8e5dc] underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </AuthPanel>
  )
}
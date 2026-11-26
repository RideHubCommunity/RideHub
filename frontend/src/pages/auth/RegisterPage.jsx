import { Compass, Wrench } from "lucide-react"
import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"

import { getErrorMessage } from "@/api/client"
import { homePathFor, useAuth } from "@/auth/authContext"
import AuthPanel from "@/components/auth/AuthPanel"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// The page says "mechanic", but the backend calls this account type "shop"
const ROLE_OPTIONS = [
  { value: "rider", label: "I'm a rider", description: "Ride, maintain, and connect", Icon: Compass },
  { value: "shop", label: "I'm a mechanic", description: "Build your shop presence", Icon: Wrench },
]

const EMPTY_FORM = {
  email: "",
  password: "",
  displayName: "",
  businessName: "",
  location: "",
}

// The backend rejects unknown fields, so each account type sends only its own
function buildRegistration(role, form) {
  const account = { role, email: form.email.trim(), password: form.password }

  if (role === "rider") {
    return { ...account, display_name: form.displayName.trim() }
  }
  return {
    ...account,
    business_name: form.businessName.trim(),
    location: form.location.trim(),
  }
}

export default function RegisterPage() {
  const { user, register, login } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState("rider")
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={homePathFor(user)} replace />
  }

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setSubmitting(true)

    const details = buildRegistration(role, form)

    try {
      await register(details)
    } catch (err) {
      setError(getErrorMessage(err))
      setSubmitting(false)
      return
    }

    try {
      await login(details.email, details.password)
      // Logged in: the redirect at the top of this component takes over.
    } catch {
      // The account exists even if the automatic login failed, so send them to log in by hand instead of showing an error.
      navigate("/login", {
        replace: true,
        state: { notice: "Your account is ready. Please log in." },
      })
    }
  }

  return (
    <AuthPanel eyebrow="Start your RideHub account" title="How do you RideHub?">
      <form onSubmit={handleSubmit} className="grid gap-5">
        <fieldset>
          <legend className="sr-only">Account type</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map(({ value, label, description, Icon }) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 border px-4 py-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#a5444c]",
                  role === value
                    ? "border-[#a5444c] bg-[#a5444c]/10"
                    : "border-white/10 bg-[#0b0b0b] hover:border-white/25"
                )}
              >
                {/* A real radio button keeps keyboard and screen-reader support. */}
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />
                <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                <span>
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-[#a1a1a1]">{description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <FormField
          id="email"
          name="email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={form.email}
          onChange={updateField}
        />
        <FormField
          id="password"
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use at least 8 characters."
          minLength={8}
          required
          value={form.password}
          onChange={updateField}
        />

        {/* The Figma signup frame has no name fields, but the backend requires them. */}
        {role === "rider" ? (
          <FormField
            id="display-name"
            name="displayName"
            label="Display name"
            autoComplete="nickname"
            hint="Shown on your posts and profile."
            maxLength={100}
            required
            value={form.displayName}
            onChange={updateField}
          />
        ) : (
          <>
            <FormField
              id="business-name"
              name="businessName"
              label="Shop name"
              autoComplete="organization"
              maxLength={200}
              required
              value={form.businessName}
              onChange={updateField}
            />
            <FormField
              id="location"
              name="location"
              label="Location"
              placeholder="City or neighborhood"
              hint="Riders use this to find nearby shops."
              maxLength={200}
              required
              value={form.location}
              onChange={updateField}
            />
          </>
        )}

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
          {submitting
            ? "Creating your account…"
            : role === "rider"
              ? "Create rider account"
              : "Create mechanic account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[#a1a1a1]">
        Already part of the community?{" "}
        <Link to="/login" className="font-medium text-[#e8e5dc] underline underline-offset-4">
          Log in
        </Link>
      </p>
    </AuthPanel>
  )
}
import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

const MIN_PASSWORD_LENGTH = 8
const subtitleClass = "text-sm font-semibold uppercase tracking-[0.15em] text-[#a1a1a1]"
const submitClass = "h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a] sm:justify-self-start"

function Messages({ notice, error }) {
    return (
        <>
            <p role="status" className="text-sm text-[#8fc79a] empty:hidden sm:col-span-2">
                {notice}
            </p>
            {error && (
                <p role="alert" className="text-sm text-[#e0787f] sm:col-span-2">
                    {error}
                </p>
            )}
        </>
    )
}

// The backend asks for the current password before it changes the email.
function EmailForm({ email, onChanged }) {
    const [newEmail, setNewEmail] = useState(email)
    const [password, setPassword] = useState("")
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setNotice("")
        setError("")
        setSaving(true)

        try {
            const response = await api.put("/users/me", { email: newEmail.trim(), current_password: password })
            setPassword("")
            onChanged(response.data)
            setNotice("Email changed. Use the new one next time you log in.")
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <h3 className={`${subtitleClass} sm:col-span-2`}>Email</h3>
            <FormField
                id="security-email"
                name="email"
                label="Email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
            />
            <FormField
                id="security-email-password"
                name="current_password"
                label="Current password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
            />
            <Messages notice={notice} error={error} />
            <Button type="submit" disabled={saving || newEmail.trim() === email} className={submitClass}>
                {saving ? "Saving…" : "Change email"}
            </Button>
        </form>
    )
}

function PasswordForm() {
    const [form, setForm] = useState({ current: "", next: "", repeat: "" })
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setNotice("")

        if (form.next.length < MIN_PASSWORD_LENGTH) {
            setError(`The new password needs at least ${MIN_PASSWORD_LENGTH} characters.`)
            return
        }
        if (form.next !== form.repeat) {
            setError("The two new passwords don't match.")
            return
        }

        setError("")
        setSaving(true)
        try {
            await api.put("/users/me", { current_password: form.current, new_password: form.next })
            setForm({ current: "", next: "", repeat: "" })
            setNotice("Password changed.")
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <h3 className={`${subtitleClass} sm:col-span-2`}>Password</h3>
            <FormField
                id="security-current-password"
                name="current"
                label="Current password"
                type="password"
                autoComplete="current-password"
                required
                className="sm:col-span-2"
                value={form.current}
                onChange={updateField}
            />
            <FormField
                id="security-new-password"
                name="next"
                label="New password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                maxLength={128}
                hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
                required
                value={form.next}
                onChange={updateField}
            />
            <FormField
                id="security-repeat-password"
                name="repeat"
                label="Repeat new password"
                type="password"
                autoComplete="new-password"
                required
                value={form.repeat}
                onChange={updateField}
            />
            <Messages notice={notice} error={error} />
            <Button type="submit" disabled={saving} className={submitClass}>
                {saving ? "Saving…" : "Change password"}
            </Button>
        </form>
    )
}

// "Account & security": the login email and the password.
export default function AccountSecurity({ account, onAccountChanged }) {
    return (
        <div className="grid gap-8">
            <EmailForm email={account.email} onChanged={onAccountChanged} />
            <div className="border-t border-white/10" />
            <PasswordForm />
        </div>
    )
}
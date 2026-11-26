import { UserRound } from "lucide-react"
import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import RemotePhoto from "@/components/common/RemotePhoto"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

// The form uses the backend's own field names, so each input's `name` is the field it changes.
const OPTIONAL_FIELDS = ["location", "riding_experience", "bio", "profile_picture"]

function toForm(rider) {
    const form = { display_name: rider.display_name }
    for (const field of OPTIONAL_FIELDS) form[field] = rider[field] ?? ""
    return form
}

function buildProfile(form) {
    const body = { display_name: form.display_name.trim() }
    // An emptied optional field is sent as null, which clears it.
    for (const field of OPTIONAL_FIELDS) body[field] = form[field].trim() || null
    return body
}

// "Profile information": what other riders see about you.
export default function RiderProfileForm({ rider, onSaved }) {
    const [form, setForm] = useState(() => toForm(rider))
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
        setError("")
        setSaving(true)

        try {
            const response = await api.put("/riders/me", buildProfile(form))
            const renamed = response.data.display_name !== rider.display_name
            onSaved(response.data)
            // The sidebar loads the name once, when you log in or refresh.
            setNotice(renamed ? "Saved. The sidebar shows your new name after a refresh." : "Saved.")
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <div className="flex items-center gap-4 sm:col-span-2">
                <div className="size-20 shrink-0 overflow-hidden rounded-full bg-[#0b0b0b]">
                    <RemotePhoto src={rider.profile_picture} alt="Your profile photo" Fallback={UserRound} className="size-full" />
                </div>
                <p className="text-xs text-[#8a8a8a]">Your photo comes from the link below. Save to update it.</p>
            </div>

            <FormField
                id="profile-name"
                name="display_name"
                label="Display name"
                maxLength={100}
                required
                value={form.display_name}
                onChange={updateField}
            />
            <FormField
                id="profile-location"
                name="location"
                label="Location (optional)"
                placeholder="e.g. Vake, Tbilisi"
                maxLength={200}
                value={form.location}
                onChange={updateField}
            />
            <FormField
                id="profile-experience"
                name="riding_experience"
                label="Riding experience (optional)"
                placeholder="e.g. 8 years"
                maxLength={100}
                value={form.riding_experience}
                onChange={updateField}
            />
            <FormField
                id="profile-photo"
                name="profile_picture"
                label="Photo link (optional)"
                type="url"
                placeholder="https://…"
                maxLength={2048}
                value={form.profile_picture}
                onChange={updateField}
            />
            <FormField
                id="profile-bio"
                name="bio"
                label="About you (optional)"
                multiline
                placeholder="What you ride, where you ride, what you're learning."
                className="sm:col-span-2"
                value={form.bio}
                onChange={updateField}
            />

            <p role="status" className="text-sm text-[#8fc79a] empty:hidden sm:col-span-2">
                {notice}
            </p>
            {error && (
                <p role="alert" className="text-sm text-[#e0787f] sm:col-span-2">
                    {error}
                </p>
            )}

            <Button
                type="submit"
                disabled={saving}
                className="h-12 rounded-none bg-[#842830] px-6 text-white hover:bg-[#9b303a] sm:justify-self-start"
            >
                {saving ? "Saving…" : "Save changes"}
            </Button>
        </form>
    )
}
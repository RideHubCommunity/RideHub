import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

function toForm(mechanic) {
    return {
        displayName: mechanic?.display_name ?? "",
        years: mechanic?.years_experience != null ? String(mechanic.years_experience) : "",
        bio: mechanic?.bio ?? "",
    }
}

function buildMechanic(form, isEdit) {
    const body = { display_name: form.displayName.trim() }
    const years = form.years === "" ? null : Number(form.years)
    const bio = form.bio.trim() || null

    // New mechanics leave empty fields out. Edits send null, which clears an old value.
    if (years !== null || isEdit) body.years_experience = years
    if (bio !== null || isEdit) body.bio = bio
    return body
}

function MechanicForm({ mechanic, onSaved }) {
    const isEdit = Boolean(mechanic)
    const [form, setForm] = useState(() => toForm(mechanic))
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setError("")
        setSaving(true)

        try {
            const body = buildMechanic(form, isEdit)
            const response = isEdit
                ? await api.put(`/shops/me/mechanics/${mechanic.id}`, body)
                : await api.post("/shops/me/mechanics", body)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5">
            <FormField
                id="mechanic-name"
                name="displayName"
                label="Name"
                maxLength={100}
                required
                value={form.displayName}
                onChange={updateField}
            />
            <FormField
                id="mechanic-years"
                name="years"
                label="Years of experience (optional)"
                type="number"
                inputMode="numeric"
                min={0}
                value={form.years}
                onChange={updateField}
            />
            <FormField
                id="mechanic-bio"
                name="bio"
                label="Short bio (optional)"
                multiline
                placeholder="What they're best at."
                value={form.bio}
                onChange={updateField}
            />

            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            <Button type="submit" disabled={saving} className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a]">
                {saving ? "Saving…" : isEdit ? "Save changes" : "Add mechanic"}
            </Button>
        </form>
    )
}

// Adds a mechanic to the team, or edits one when `mechanic` is given.
export default function MechanicDialog({ open, onOpenChange, mechanic, onSaved }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Your team"
            title={mechanic ? "Edit mechanic" : "Add mechanic"}
            description="Mechanics can be named on a job when you complete it."
            wide={false}
        >
            <MechanicForm mechanic={mechanic} onSaved={onSaved} />
        </FormDialog>
    )
}
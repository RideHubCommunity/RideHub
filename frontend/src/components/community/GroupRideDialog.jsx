import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"
import { localDateKey, parseDateTime } from "@/lib/datetime"
import { todayDateString } from "@/lib/format"

function pad(number) {
    return String(number).padStart(2, "0")
}

// The form works in the user's own time zone: a date ("2026-12-01") and a time ("09:00").
function toForm(ride) {
    if (!ride) {
        return { title: "", location: "", date: todayDateString(), time: "09:00", maxRiders: "", description: "" }
    }

    const start = parseDateTime(ride.start_time)
    return {
        title: ride.title,
        location: ride.location,
        date: localDateKey(ride.start_time),
        time: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
        maxRiders: ride.max_riders != null ? String(ride.max_riders) : "",
        description: ride.description ?? "",
    }
}

function buildRide(form, isEdit) {
    const body = {
        title: form.title.trim(),
        location: form.location.trim(),
        // Local date + time -> UTC, the way the backend stores it.
        start_time: new Date(`${form.date}T${form.time}`).toISOString(),
    }
    const maxRiders = form.maxRiders === "" ? null : Number(form.maxRiders)
    const description = form.description.trim() || null

    // New rides leave empty fields out. Edits send null, which clears an old value.
    if (maxRiders !== null || isEdit) body.max_riders = maxRiders
    if (description !== null || isEdit) body.description = description
    return body
}

function GroupRideForm({ ride, onSaved }) {
    const isEdit = Boolean(ride)
    const [form, setForm] = useState(() => toForm(ride))
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    async function handleSubmit(event) {
        event.preventDefault()

        const body = buildRide(form, isEdit)
        if (parseDateTime(body.start_time) <= new Date()) {
            setError("Pick a start time in the future.")
            return
        }

        setError("")
        setSaving(true)
        try {
            const response = isEdit ? await api.put(`/rides/${ride.id}`, body) : await api.post("/rides", body)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <FormField
                id="group-ride-title"
                name="title"
                label="Ride name"
                placeholder="e.g. Sunday ride to Ananuri"
                maxLength={200}
                required
                className="sm:col-span-2"
                value={form.title}
                onChange={updateField}
            />
            <FormField
                id="group-ride-location"
                name="location"
                label="Meeting point"
                placeholder="e.g. Digomi Gulf station"
                maxLength={200}
                required
                className="sm:col-span-2"
                value={form.location}
                onChange={updateField}
            />
            <FormField
                id="group-ride-date"
                name="date"
                label="Date"
                type="date"
                min={todayDateString()}
                required
                value={form.date}
                onChange={updateField}
            />
            <FormField id="group-ride-time" name="time" label="Start time" type="time" required value={form.time} onChange={updateField} />
            <FormField
                id="group-ride-max"
                name="maxRiders"
                label="Most riders (optional)"
                type="number"
                inputMode="numeric"
                min={2}
                hint="Leave empty for no limit."
                className="sm:col-span-2"
                value={form.maxRiders}
                onChange={updateField}
            />
            <FormField
                id="group-ride-description"
                name="description"
                label="Details (optional)"
                multiline
                placeholder="Route, pace, stops, what to bring."
                className="sm:col-span-2"
                value={form.description}
                onChange={updateField}
            />

            {error && (
                <p role="alert" className="text-sm text-[#e0787f] sm:col-span-2">
                    {error}
                </p>
            )}

            <Button
                type="submit"
                disabled={saving}
                className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a] sm:col-span-2"
            >
                {saving ? "Saving…" : isEdit ? "Save changes" : "Organize ride"}
            </Button>
        </form>
    )
}

// Organizes a new group ride, or edits one when `ride` is given.
export default function GroupRideDialog({ open, onOpenChange, ride, onSaved }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Group ride"
            title={ride ? "Edit ride" : "Organize a ride"}
            description="Other riders see it in the Community and can join."
        >
            <GroupRideForm ride={ride} onSaved={onSaved} />
        </FormDialog>
    )
}
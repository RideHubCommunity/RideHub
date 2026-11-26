import { useState } from "react"

import { getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { formatTime, parseDateTime } from "@/lib/datetime"
import { todayDateString } from "@/lib/format"
import { SLOT_LENGTHS, buildSlots, overlaps } from "@/lib/slots"

// Checks the browser can do before asking the backend. "" means all good.
function findProblem(slots, existing) {
    if (slots.length === 0) return "That's too short for one open time. Pick a later end time or shorter slots."
    if (parseDateTime(slots[0].start_time) <= new Date()) return "Open times must start in the future."
    if (slots.some((slot) => existing.some((old) => overlaps(slot, old)))) {
        return "Some of these times overlap open times you already have."
    }
    return ""
}

function AddOpenTimesForm({ existing, onSave }) {
    const [form, setForm] = useState({ date: todayDateString(), from: "10:00", to: "18:00", minutes: "120" })
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    // Worked out on every render, so the preview follows the inputs.
    const slots = form.date && form.from && form.to ? buildSlots(form.date, form.from, form.to, Number(form.minutes)) : []

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    async function handleSubmit(event) {
        event.preventDefault()

        const problem = findProblem(slots, existing)
        if (problem) {
            setError(problem)
            return
        }

        setError("")
        setSaving(true)
        try {
            await onSave(slots)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <FormField
                id="open-date"
                name="date"
                label="Date"
                type="date"
                min={todayDateString()}
                required
                className="sm:col-span-2"
                value={form.date}
                onChange={updateField}
            />
            <FormField id="open-from" name="from" label="From" type="time" required value={form.from} onChange={updateField} />
            <FormField id="open-to" name="to" label="To" type="time" required value={form.to} onChange={updateField} />
            <SelectField
                id="open-length"
                name="minutes"
                label="Length of each open time"
                className="sm:col-span-2"
                value={form.minutes}
                onChange={updateField}
            >
                {SLOT_LENGTHS.map((length) => (
                    <option key={length.minutes} value={length.minutes}>
                        {length.label}
                    </option>
                ))}
            </SelectField>

            <p role="status" className="text-sm text-[#b8b7b2] sm:col-span-2">
                {slots.length > 0
                    ? `This adds ${slots.length} open time${slots.length === 1 ? "" : "s"}, starting at ${slots
                          .map((slot) => formatTime(slot.start_time))
                          .join(", ")}.`
                    : "No open times fit in this range yet."}
            </p>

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
                {saving ? "Saving…" : "Add open times"}
            </Button>
        </form>
    )
}

// Adds a run of back-to-back open times on one day

// existing` are the open times already there. onSave(newSlots)` sends them to the backend.
export default function AddOpenTimesDialog({ open, onOpenChange, existing, onSave }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Availability"
            title="Add open times"
            description="Riders can book any open time. Each one holds one appointment."
            wide={false}
        >
            <AddOpenTimesForm existing={existing} onSave={onSave} />
        </FormDialog>
    )
}
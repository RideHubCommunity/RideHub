import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { appointmentStart, bikeName } from "@/lib/appointments"
import { formatDay } from "@/lib/datetime"

// "Giorgi B. 2021 Honda CB500F Oil change Thu, Nov 26"
function jobLabel(job) {
    return [job.rider.display_name, bikeName(job.motorcycle), job.service.name, formatDay(appointmentStart(job))].join(
        " | "
    )
}

// The mechanic already on the job, as a <select> value ("" = nobody yet).
function mechanicValue(job) {
    return job.mechanic_id != null ? String(job.mechanic_id) : ""
}

// The body for PUT /appointments/{id}/status. Empty optional fields are left out.

// The mechanic is always sent when the shop has mechanics: null clears it.
function buildCompletion(form, hasMechanics) {
    const body = { status: "completed" }
    if (hasMechanics) body.mechanic_id = form.mechanicId ? Number(form.mechanicId) : null
    if (form.mileage !== "") body.final_mileage = Number(form.mileage)
    if (form.cost !== "") body.final_cost = Number(form.cost)

    const notes = form.notes.trim()
    if (notes) body.completion_notes = notes
    return body
}

// "Add service notes": finishes one of the shop's accepted jobs


// `jobs` are the confirmed appointments; `mechanics` are the shop's staff.
export default function CompleteJobForm({ jobs, mechanics, onCompleted }) {
    const [form, setForm] = useState(() => ({
        appointmentId: String(jobs[0].id),
        mechanicId: mechanicValue(jobs[0]),
        mileage: "",
        cost: "",
        notes: "",
    }))
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)
    const hasMechanics = mechanics.length > 0

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    // Another job may already have a mechanic, so show theirs.
    function changeJob(event) {
        const job = jobs.find((item) => String(item.id) === event.target.value)
        setForm((current) => ({ ...current, appointmentId: event.target.value, mechanicId: mechanicValue(job) }))
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setError("")
        setSaving(true)

        try {
            const response = await api.put(
                `/appointments/${form.appointmentId}/status`,
                buildCompletion(form, hasMechanics)
            )
            onCompleted(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <SelectField
                id="job-appointment"
                name="appointmentId"
                label="Customer / motorcycle"
                required
                className="sm:col-span-2"
                value={form.appointmentId}
                onChange={changeJob}
            >
                {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                        {jobLabel(job)}
                    </option>
                ))}
            </SelectField>

            <FormField
                id="job-mileage"
                name="mileage"
                label="Mileage (km)"
                type="number"
                inputMode="numeric"
                min={0}
                hint="If it's higher than the bike's saved mileage, the rider's garage updates too."
                value={form.mileage}
                onChange={updateField}
            />
            <FormField
                id="job-cost"
                name="cost"
                label="Total cost (USD)"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={form.cost}
                onChange={updateField}
            />

            {hasMechanics && (
                <SelectField
                    id="job-mechanic"
                    name="mechanicId"
                    label="Done by (optional)"
                    className="sm:col-span-2"
                    value={form.mechanicId}
                    onChange={updateField}
                >
                    <option value="">Not set</option>
                    {mechanics.map((mechanic) => (
                        <option key={mechanic.id} value={mechanic.id}>
                            {mechanic.display_name}
                        </option>
                    ))}
                </SelectField>
            )}

            {/* The backend has no "parts used" field, so parts go in here too. */}
            <FormField
                id="job-notes"
                name="notes"
                label="Work performed"
                multiline
                placeholder="What was done, and any parts used."
                className="sm:col-span-2"
                value={form.notes}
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
                className="h-12 rounded-none bg-[#842830] px-6 text-white hover:bg-[#9b303a] sm:justify-self-start"
            >
                {saving ? "Saving…" : "Save Completed Job"}
            </Button>
        </form>
    )
}
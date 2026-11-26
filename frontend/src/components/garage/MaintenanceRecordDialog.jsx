import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"
import { todayDateString } from "@/lib/format"

// Suggestions for the service type. The backend accepts any text (so riders can still type something that is not on the list)
const COMMON_SERVICES = [
    "Oil & filter change",
    "Chain clean & lube",
    "Chain & sprockets replacement",
    "Brake fluid replacement",
    "Brake pads replacement",
    "Tire replacement",
    "Coolant change",
    "Valve clearance check",
    "Battery replacement",
    "Annual inspection",
]

// Only send the optional fields that were filled in.
function buildRecord(form) {
    const record = {
        service_type: form.serviceType.trim(),
        service_date: form.serviceDate,
    }
    if (form.mileage !== "") record.mileage = Number(form.mileage)
    if (form.cost !== "") record.cost = Number(form.cost)

    const notes = form.notes.trim()
    if (notes) record.notes = notes

    return record
}

function MaintenanceRecordForm({ motorcycle, onSaved }) {
    const today = todayDateString()
    const [form, setForm] = useState({
        serviceType: "",
        serviceDate: today,
        mileage: String(motorcycle.mileage),
        cost: "",
        notes: "",
    })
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
            const response = await api.post(
                `/motorcycles/${motorcycle.id}/maintenance`,
                buildRecord(form)
            )
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <p className="text-sm text-[#b8b7b2] sm:col-span-2">
                For your {motorcycle.year} {motorcycle.make} {motorcycle.model}
            </p>

            <FormField
                id="service-type"
                name="serviceType"
                label="Service type"
                list="service-type-options"
                placeholder="Choose or type a service"
                maxLength={150}
                required
                className="sm:col-span-2"
                value={form.serviceType}
                onChange={updateField}
            />
            {/* The browser shows these as suggestions under the field. */}
            <datalist id="service-type-options">
                {COMMON_SERVICES.map((service) => (
                    <option key={service} value={service} />
                ))}
            </datalist>

            {/* The backend rejects dates in the future, so the picker stops at today. */}
            <FormField
                id="service-date"
                name="serviceDate"
                label="Service date"
                type="date"
                max={today}
                required
                value={form.serviceDate}
                onChange={updateField}
            />
            <FormField
                id="service-mileage"
                name="mileage"
                label="Mileage (km)"
                type="number"
                inputMode="numeric"
                min={0}
                value={form.mileage}
                onChange={updateField}
            />
            <FormField
                id="service-cost"
                name="cost"
                label="Cost (USD, optional)"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                className="sm:col-span-2"
                value={form.cost}
                onChange={updateField}
            />
            <FormField
                id="service-notes"
                name="notes"
                label="Notes (optional)"
                multiline
                placeholder="Parts used, work performed, anything to remember."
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
                className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a] sm:col-span-2"
            >
                {saving ? "Saving…" : "Save Record"}
            </Button>
        </form>
    )
}

export default function MaintenanceRecordDialog({ open, onOpenChange, motorcycle, onSaved }) {
    function handleSaved(record) {
        onSaved(record)
        onOpenChange(false)
    }

    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Completed work"
            title="Add maintenance record"
            description="Service type and date are required."
        >
            <MaintenanceRecordForm motorcycle={motorcycle} onSaved={handleSaved} />
        </FormDialog>
    )
}
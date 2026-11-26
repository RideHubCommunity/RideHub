import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { COMMON_SERVICES } from "@/lib/maintenance"

function ReminderForm({ motorcycles, onSaved }) {
    const [form, setForm] = useState({
        motorcycleId: String(motorcycles[0].id),
        title: "",
        dueDate: "",
        dueMileage: "",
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

        // The backend needs at least one way to know when the reminder is due.
        if (!form.dueDate && form.dueMileage === "") {
            setError("Add a due date, a due mileage, or both.")
            return
        }

        const reminder = { motorcycle_id: Number(form.motorcycleId), title: form.title.trim() }
        if (form.dueDate) reminder.due_date = form.dueDate
        if (form.dueMileage !== "") reminder.due_mileage = Number(form.dueMileage)

        setSaving(true)
        try {
            const response = await api.post("/reminders", reminder)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <SelectField
                id="reminder-motorcycle"
                name="motorcycleId"
                label="Motorcycle"
                required
                value={form.motorcycleId}
                onChange={updateField}
            >
                {motorcycles.map((bike) => (
                    <option key={bike.id} value={bike.id}>
                        {bike.year} {bike.make} {bike.model}
                    </option>
                ))}
            </SelectField>
            <FormField
                id="reminder-title"
                name="title"
                label="Service type"
                list="reminder-service-options"
                placeholder="Choose or type a service"
                maxLength={200}
                required
                value={form.title}
                onChange={updateField}
            />
            <datalist id="reminder-service-options">
                {COMMON_SERVICES.map((service) => (
                    <option key={service} value={service} />
                ))}
            </datalist>

            <FormField
                id="reminder-date"
                name="dueDate"
                label="Due date"
                type="date"
                value={form.dueDate}
                onChange={updateField}
            />
            <FormField
                id="reminder-mileage"
                name="dueMileage"
                label="Due mileage (km)"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="e.g. 18000"
                value={form.dueMileage}
                onChange={updateField}
            />
            <p className="text-xs text-[#8a8a8a] sm:col-span-2">
                Fill in a date, an odometer reading, or both. Whichever comes first counts.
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
                {saving ? "Saving…" : "Create Reminder"}
            </Button>
        </form>
    )
}

export default function ReminderDialog({ open, onOpenChange, motorcycles, onSaved }) {
    function handleSaved(reminder) {
        onSaved(reminder)
        onOpenChange(false)
    }

    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Future service"
            title="Set a reminder"
            description="Get a heads-up before a service is due."
        >
            <ReminderForm motorcycles={motorcycles} onSaved={handleSaved} />
        </FormDialog>
    )
}
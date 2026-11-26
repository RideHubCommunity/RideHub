import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { todayDateString } from "@/lib/format"
import { COMMON_SERVICES } from "@/lib/maintenance"

// Start from the record being edited, or from the defaults for a new one (a chosen bike and service type, e.g. when recording work for a reminder)
function toForm(record, motorcycles, defaults) {
    if (record) {
        return {
            motorcycleId: String(record.motorcycle_id),
            serviceType: record.service_type,
            serviceDate: record.service_date,
            mileage: record.mileage != null ? String(record.mileage) : "",
            cost: record.cost != null ? String(record.cost) : "",
            notes: record.notes ?? "",
        }
    }

    const motorcycleId = String(defaults?.motorcycleId ?? motorcycles[0].id)
    const bike = motorcycles.find((item) => String(item.id) === motorcycleId)
    return {
        motorcycleId,
        serviceType: defaults?.serviceType ?? "",
        serviceDate: todayDateString(),
        mileage: bike ? String(bike.mileage) : "",
        cost: "",
        notes: "",
    }
}

function buildRecord(form, isEdit) {
    const record = {
        service_type: form.serviceType.trim(),
        service_date: form.serviceDate,
    }
    const optionalFields = {
        mileage: form.mileage === "" ? null : Number(form.mileage),
        cost: form.cost === "" ? null : Number(form.cost),
        notes: form.notes.trim() || null,
    }

    // New records leave empty fields out. Edits send null, which clears an old value.
    for (const [field, value] of Object.entries(optionalFields)) {
        if (value !== null || isEdit) {
            record[field] = value
        }
    }
    return record
}

function MaintenanceRecordForm({ motorcycles, record, defaults, onSaved }) {
    const isEdit = Boolean(record)
    const today = todayDateString()
    const [form, setForm] = useState(() => toForm(record, motorcycles, defaults))
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    const chosenBike = motorcycles.find((bike) => String(bike.id) === form.motorcycleId)
    // Records can't move to another bike, so only new records with several bikes get a choice.
    const canChooseBike = !isEdit && motorcycles.length > 1

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setError("")
        setSaving(true)

        try {
            const body = buildRecord(form, isEdit)
            const response = isEdit
                ? await api.put(`/maintenance/${record.id}`, body)
                : await api.post(`/motorcycles/${form.motorcycleId}/maintenance`, body)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            {canChooseBike ? (
                <SelectField
                    id="record-motorcycle"
                    name="motorcycleId"
                    label="Motorcycle"
                    required
                    className="sm:col-span-2"
                    value={form.motorcycleId}
                    onChange={updateField}
                >
                    {motorcycles.map((bike) => (
                        <option key={bike.id} value={bike.id}>
                            {bike.year} {bike.make} {bike.model}
                        </option>
                    ))}
                </SelectField>
            ) : (
                chosenBike && (
                    <p className="text-sm text-[#b8b7b2] sm:col-span-2">
                        For your {chosenBike.year} {chosenBike.make} {chosenBike.model}
                    </p>
                )
            )}

            <FormField
                id="service-type"
                name="serviceType"
                label="Service type"
                list="record-service-options"
                placeholder="Choose or type a service"
                maxLength={150}
                required
                className="sm:col-span-2"
                value={form.serviceType}
                onChange={updateField}
            />
            {/* The browser shows these as suggestions under the field. */}
            <datalist id="record-service-options">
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

// Adds a maintenance record, or edits one when `record` is given

// motorcycles lists the bikes to choose from; with one bike there's no dropdown

// defaults can pre-fill a new record: { motorcycleId, serviceType }.
export default function MaintenanceRecordDialog({
    open,
    onOpenChange,
    motorcycles,
    record,
    defaults,
    onSaved,
}) {
    function handleSaved(saved) {
        onSaved(saved)
        onOpenChange(false)
    }

    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Completed work"
            title={record ? "Edit maintenance record" : "Add maintenance record"}
            description="Service type and date are required."
        >
            <MaintenanceRecordForm
                motorcycles={motorcycles}
                record={record}
                defaults={defaults}
                onSaved={handleSaved}
            />
        </FormDialog>
    )
}
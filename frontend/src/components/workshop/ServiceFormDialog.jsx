import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"

// The backend's three pricing types, as the shop reads them.
const PRICING_TYPES = [
    { value: "fixed", label: "Fixed price" },
    { value: "starting_at", label: "Starting at" },
    { value: "hourly", label: "Per hour" },
]

function toForm(service) {
    return {
        name: service?.name ?? "",
        description: service?.description ?? "",
        pricingType: service?.pricing_type ?? "fixed",
        price: service?.price != null ? String(service.price) : "",
    }
}

function buildService(form, isEdit) {
    const body = { name: form.name.trim(), pricing_type: form.pricingType }
    const description = form.description.trim() || null
    const price = form.price === "" ? null : Number(form.price)

    // New services leave empty fields out. Edits send null, which clears an old value.
    if (description !== null || isEdit) body.description = description
    if (price !== null || isEdit) body.price = price
    return body
}

function ServiceForm({ service, onSaved, onDelete }) {
    const isEdit = Boolean(service)
    const [form, setForm] = useState(() => toForm(service))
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
            const body = buildService(form, isEdit)
            const response = isEdit
                ? await api.put(`/shops/me/services/${service.id}`, body)
                : await api.post("/shops/me/services", body)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <FormField
                id="service-name"
                name="name"
                label="Service name"
                placeholder="e.g. Oil change"
                maxLength={150}
                required
                className="sm:col-span-2"
                value={form.name}
                onChange={updateField}
            />
            <FormField
                id="service-description"
                name="description"
                label="Short description (optional)"
                placeholder="e.g. 2–3 hours, parts included"
                className="sm:col-span-2"
                value={form.description}
                onChange={updateField}
            />
            <SelectField
                id="service-pricing"
                name="pricingType"
                label="Pricing"
                required
                value={form.pricingType}
                onChange={updateField}
            >
                {PRICING_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                        {type.label}
                    </option>
                ))}
            </SelectField>
            <FormField
                id="service-price"
                name="price"
                label="Price (USD)"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                hint="Leave empty to show “Ask for a quote”."
                value={form.price}
                onChange={updateField}
            />

            {error && (
                <p role="alert" className="text-sm text-[#e0787f] sm:col-span-2">
                    {error}
                </p>
            )}

            <div className="flex flex-wrap gap-3 sm:col-span-2">
                <Button
                    type="submit"
                    disabled={saving}
                    className="h-12 flex-1 rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
                >
                    {saving ? "Saving…" : isEdit ? "Save changes" : "Add service"}
                </Button>
                {isEdit && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onDelete}
                        className="h-12 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
                    >
                        Delete service
                    </Button>
                )}
            </div>
        </form>
    )
}

// Adds a service, or edits one when `service` is given. `onDelete` opens the "are you sure?" step.
export default function ServiceFormDialog({ open, onOpenChange, service, onSaved, onDelete }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="What riders can book"
            title={service ? "Edit service" : "Add service"}
            description="Riders see the name, description and price when they book."
        >
            <ServiceForm service={service} onSaved={onSaved} onDelete={onDelete} />
        </FormDialog>
    )
}
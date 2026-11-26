import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

// Next year's models are often sold early, so allow one year ahead
const MAX_YEAR = new Date().getFullYear() + 1

// Start from an existing motorcycle (edit) or from empty fields (add)


// Inputs always hold text, so numbers become strings here.
function toForm(motorcycle) {
    return {
        make: motorcycle?.make ?? "",
        model: motorcycle?.model ?? "",
        year: motorcycle ? String(motorcycle.year) : "",
        mileage: motorcycle ? String(motorcycle.mileage) : "",
        imageUrl: motorcycle?.image_url ?? "",
    }
}

// Turn the text inputs into the body the backend expects
function buildMotorcycle(form, isEdit) {
    const motorcycle = {
        make: form.make.trim(),
        model: form.model.trim(),
        year: Number(form.year),
        mileage: form.mileage === "" ? 0 : Number(form.mileage),
    }

    const imageUrl = form.imageUrl.trim()
    if (imageUrl) {
        motorcycle.image_url = imageUrl
    } else if (isEdit) {
        // Clearing the link while editing removes the photo. The backend accepts null for that, but rejects an empty string.
        motorcycle.image_url = null
    }
    return motorcycle
}

function MotorcycleForm({ motorcycle, onSaved }) {
    const isEdit = Boolean(motorcycle)
    const [form, setForm] = useState(() => toForm(motorcycle))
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
            const body = buildMotorcycle(form, isEdit)
            const response = isEdit
                ? await api.put(`/motorcycles/${motorcycle.id}`, body)
                : await api.post("/motorcycles", body)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <FormField
                id="bike-make"
                name="make"
                label="Make"
                placeholder="e.g. Triumph"
                maxLength={100}
                required
                value={form.make}
                onChange={updateField}
            />
            <FormField
                id="bike-model"
                name="model"
                label="Model"
                placeholder="e.g. Street Triple RS"
                maxLength={100}
                required
                value={form.model}
                onChange={updateField}
            />
            <FormField
                id="bike-year"
                name="year"
                label="Year"
                type="number"
                inputMode="numeric"
                min={1885}
                max={MAX_YEAR}
                required
                value={form.year}
                onChange={updateField}
            />
            <FormField
                id="bike-mileage"
                name="mileage"
                label="Current mileage (km)"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="0"
                value={form.mileage}
                onChange={updateField}
            />
            {/* The backend stores a photo link, not an uploaded file. */}
            <FormField
                id="bike-image"
                name="imageUrl"
                label="Photo link (optional)"
                type="url"
                placeholder="https://…"
                hint="Paste a link to a photo of your bike."
                maxLength={2048}
                className="sm:col-span-2"
                value={form.imageUrl}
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
                {saving ? "Saving…" : isEdit ? "Save Changes" : "Add to Garage"}
            </Button>
        </form>
    )
}

// Adds a motorcycle, or edits one when `motorcycle` is given.
export default function MotorcycleFormDialog({ open, onOpenChange, motorcycle, onSaved }) {
    function handleSaved(saved) {
        onSaved(saved)
        onOpenChange(false)
    }

    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Virtual garage"
            title={motorcycle ? "Edit motorcycle" : "Add motorcycle"}
            description="Make, model and year are required."
        >
            <MotorcycleForm motorcycle={motorcycle} onSaved={handleSaved} />
        </FormDialog>
    )
}
import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

const EMPTY_FORM = { make: "", model: "", year: "", mileage: "", imageUrl: "" }

// Next year's models are often sold early :))
const MAX_YEAR = new Date().getFullYear() + 1

// Turn the text inputs into the body the backend expects
function buildMotorcycle(form) {
    const motorcycle = {
        make: form.make.trim(),
        model: form.model.trim(),
        year: Number(form.year),
        mileage: form.mileage === "" ? 0 : Number(form.mileage),
    }

    // Leave the photo out when it's empty (the backend rejects an empty string)
    const imageUrl = form.imageUrl.trim()
    if (imageUrl) {
        motorcycle.image_url = imageUrl
    }
    return motorcycle
}

export default function AddMotorcycleDialog({ open, onOpenChange, onAdded }) {
    const [form, setForm] = useState(EMPTY_FORM)
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    // Start with a clean form every time the dialog closes
    function handleOpenChange(nextOpen) {
        if (!nextOpen) {
            setForm(EMPTY_FORM)
            setError("")
        }
        onOpenChange(nextOpen)
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setError("")
        setSaving(true)

        try {
            const response = await api.post("/motorcycles", buildMotorcycle(form))
            onAdded(response.data)
            handleOpenChange(false)
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setSaving(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="rounded-none bg-[#141414] p-6 text-[#e8e5dc] ring-white/10 sm:max-w-2xl sm:p-8">
                <DialogHeader>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Virtual garage
                    </p>
                    <DialogTitle className="text-3xl font-semibold uppercase italic tracking-tight">
                        Add motorcycle
                    </DialogTitle>
                    <DialogDescription className="text-[#a1a1a1]">
                        Make, model and year are required.
                    </DialogDescription>
                </DialogHeader>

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
                    {/* The backend stores a photo link */}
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
                        {saving ? "Adding…" : "Add to Garage"}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
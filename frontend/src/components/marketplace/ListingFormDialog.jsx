import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { COMMON_CATEGORIES, CONDITIONS } from "@/lib/marketplace"

// Fields the seller may leave empty.
const OPTIONAL_FIELDS = ["compatibility", "description", "photo_url"]

function toForm(listing) {
    return {
        title: listing?.title ?? "",
        price: listing ? String(listing.price) : "",
        condition: listing?.condition ?? "like_new",
        category: listing?.category ?? "",
        compatibility: listing?.compatibility ?? "",
        location: listing?.location ?? "",
        description: listing?.description ?? "",
        photo_url: listing?.photo_url ?? "",
    }
}

function buildListing(form, isEdit) {
    const body = {
        title: form.title.trim(),
        price: Number(form.price),
        condition: form.condition,
        category: form.category.trim(),
        location: form.location.trim(),
    }
    // New listings leave empty fields out. Edits send null, which clears an old value.
    for (const field of OPTIONAL_FIELDS) {
        const value = form[field].trim() || null
        if (value !== null || isEdit) body[field] = value
    }
    return body
}

function ListingForm({ listing, onSaved, onDelete }) {
    const isEdit = Boolean(listing)
    const [form, setForm] = useState(() => toForm(listing))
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
            const body = buildListing(form, isEdit)
            const response = isEdit
                ? await api.put(`/marketplace/${listing.id}`, body)
                : await api.post("/marketplace", body)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <FormField
                id="listing-title"
                name="title"
                label="Listing name"
                placeholder="e.g. Öhlins rear shock"
                maxLength={200}
                required
                value={form.title}
                onChange={updateField}
            />
            <FormField
                id="listing-price"
                name="price"
                label="Price (USD)"
                type="number"
                inputMode="decimal"
                min={0.01}
                step="0.01"
                required
                value={form.price}
                onChange={updateField}
            />
            <SelectField
                id="listing-condition"
                name="condition"
                label="Condition"
                required
                value={form.condition}
                onChange={updateField}
            >
                {CONDITIONS.map((condition) => (
                    <option key={condition.value} value={condition.value}>
                        {condition.label}
                    </option>
                ))}
            </SelectField>
            <FormField
                id="listing-category"
                name="category"
                label="Category"
                list="listing-category-options"
                placeholder="Choose or type a category"
                maxLength={100}
                required
                value={form.category}
                onChange={updateField}
            />
            {/* The browser shows these as suggestions under the field. */}
            <datalist id="listing-category-options">
                {COMMON_CATEGORIES.map((category) => (
                    <option key={category} value={category} />
                ))}
            </datalist>
            <FormField
                id="listing-compatibility"
                name="compatibility"
                label="Compatible motorcycles (optional)"
                placeholder="Make, model, and years"
                maxLength={500}
                value={form.compatibility}
                onChange={updateField}
            />
            <FormField
                id="listing-location"
                name="location"
                label="Location"
                placeholder="e.g. Tbilisi"
                maxLength={200}
                required
                value={form.location}
                onChange={updateField}
            />
            <FormField
                id="listing-description"
                name="description"
                label="Description (optional)"
                multiline
                placeholder="Describe condition, mileage, and what's included."
                className="sm:col-span-2"
                value={form.description}
                onChange={updateField}
            />
            <FormField
                id="listing-photo"
                name="photo_url"
                label="Photo link (optional)"
                type="url"
                placeholder="https://…"
                hint="A link to a photo that's already online."
                maxLength={2048}
                className="sm:col-span-2"
                value={form.photo_url}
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
                    {saving ? "Saving…" : isEdit ? "Save changes" : "Publish listing"}
                </Button>
                {isEdit && onDelete && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onDelete}
                        className="h-12 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
                    >
                        Delete listing
                    </Button>
                )}
            </div>
        </form>
    )
}

// Sells a part, or edits a listing when `listing` is given.
export default function ListingFormDialog({ open, onOpenChange, listing, onSaved, onDelete }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow={listing ? "Your listing" : "The parts marketplace"}
            title={listing ? "Edit listing" : "Sell a part"}
            description="Buyers see these details and can message you about it."
        >
            <ListingForm listing={listing} onSaved={onSaved} onDelete={onDelete} />
        </FormDialog>
    )
}
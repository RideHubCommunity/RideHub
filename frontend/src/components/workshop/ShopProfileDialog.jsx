import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

// The form uses the backend's own field names, so each input's `name` is the field it changes.
const OPTIONAL_FIELDS = ["description", "phone", "business_hours", "supported_brands", "image_url"]

function toForm(shop) {
    const form = { business_name: shop.business_name, location: shop.location }
    for (const field of OPTIONAL_FIELDS) form[field] = shop[field] ?? ""
    return form
}

function buildShop(form) {
    const body = { business_name: form.business_name.trim(), location: form.location.trim() }
    // An emptied optional field is sent as null, which clears it.
    for (const field of OPTIONAL_FIELDS) body[field] = form[field].trim() || null
    return body
}

function ShopProfileForm({ shop, onSaved }) {
    const [form, setForm] = useState(() => toForm(shop))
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
            const response = await api.put("/shops/me", buildShop(form))
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <FormField
                id="shop-name"
                name="business_name"
                label="Business name"
                maxLength={200}
                required
                className="sm:col-span-2"
                value={form.business_name}
                onChange={updateField}
            />
            <FormField
                id="shop-location"
                name="location"
                label="Location"
                placeholder="e.g. Vake, Tbilisi"
                maxLength={200}
                required
                value={form.location}
                onChange={updateField}
            />
            <FormField
                id="shop-phone"
                name="phone"
                label="Phone (optional)"
                type="tel"
                maxLength={40}
                value={form.phone}
                onChange={updateField}
            />
            <FormField
                id="shop-hours"
                name="business_hours"
                label="Business hours (optional)"
                placeholder="e.g. Mon–Fri 10:00–19:00, Sat 10:00–15:00"
                maxLength={1000}
                className="sm:col-span-2"
                value={form.business_hours}
                onChange={updateField}
            />
            <FormField
                id="shop-brands"
                name="supported_brands"
                label="Brands you work on (optional)"
                placeholder="e.g. Honda, Yamaha, Kawasaki"
                hint="Separate brands with commas. Riders can search for them on Find a Mechanic."
                maxLength={1000}
                className="sm:col-span-2"
                value={form.supported_brands}
                onChange={updateField}
            />
            <FormField
                id="shop-photo"
                name="image_url"
                label="Photo link (optional)"
                type="url"
                placeholder="https://…"
                hint="A link to a photo of your workshop. Leave empty for no photo."
                maxLength={2048}
                className="sm:col-span-2"
                value={form.image_url}
                onChange={updateField}
            />
            <FormField
                id="shop-description"
                name="description"
                label="About the shop (optional)"
                multiline
                placeholder="What you specialise in, how you work, anything riders should know."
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
                {saving ? "Saving…" : "Save profile"}
            </Button>
        </form>
    )
}

// Edits the public shop profile that riders see on Find a Mechanic.
export default function ShopProfileDialog({ open, onOpenChange, shop, onSaved }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Professional profile"
            title="Edit shop profile"
            description="Riders see this on Find a Mechanic before they book."
        >
            <ShopProfileForm shop={shop} onSaved={onSaved} />
        </FormDialog>
    )
}
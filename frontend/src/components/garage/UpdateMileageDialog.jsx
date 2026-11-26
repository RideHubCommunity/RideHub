import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormDialog from "@/components/common/FormDialog"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"
import { formatKm } from "@/lib/format"

function MileageForm({ motorcycle, onSaved }) {
    const [mileage, setMileage] = useState(String(motorcycle.mileage))
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setError("")
        setSaving(true)

        try {
            // A PUT only changes the fields it sends, so this touches nothing else.
            const response = await api.put(`/motorcycles/${motorcycle.id}`, {
                mileage: Number(mileage),
            })
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5">
            <FormField
                id="odometer"
                label="Odometer reading (km)"
                type="number"
                inputMode="numeric"
                min={0}
                required
                hint={`Last recorded: ${formatKm(motorcycle.mileage)}.`}
                value={mileage}
                onChange={(event) => setMileage(event.target.value)}
            />

            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            <Button
                type="submit"
                disabled={saving}
                className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
            >
                {saving ? "Saving…" : "Update Mileage"}
            </Button>
        </form>
    )
}

export default function UpdateMileageDialog({ open, onOpenChange, motorcycle, onSaved }) {
    function handleSaved(saved) {
        onSaved(saved)
        onOpenChange(false)
    }

    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Odometer"
            title="Update mileage"
            description="Enter the number on your odometer now."
            wide={false}
        >
            <MileageForm motorcycle={motorcycle} onSaved={handleSaved} />
        </FormDialog>
    )
}
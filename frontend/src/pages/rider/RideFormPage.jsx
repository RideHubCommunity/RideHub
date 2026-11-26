import { ArrowLeft } from "lucide-react"
import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { todayDateString } from "@/lib/format"

// Start from an existing ride (edit) or from today with the first bike (add).
function toForm(ride, motorcycles) {
    return {
        title: ride?.title ?? "",
        rideDate: ride?.ride_date ?? todayDateString(),
        motorcycleId: String(ride?.motorcycle_id ?? motorcycles[0].id),
        distance: ride ? String(ride.distance) : "",
        notes: ride?.notes ?? "",
    }
}

function buildRide(form, isEdit) {
    const ride = {
        motorcycle_id: Number(form.motorcycleId),
        title: form.title.trim(),
        ride_date: form.rideDate,
        distance: Number(form.distance),
    }

    const notes = form.notes.trim()
    if (notes) {
        ride.notes = notes
    } else if (isEdit) {
        // Clearing the notes while editing removes them.
        ride.notes = null
    }
    return ride
}

function RideForm({ ride, motorcycles, onSaved }) {
    const isEdit = Boolean(ride)
    const today = todayDateString()
    const [form, setForm] = useState(() => toForm(ride, motorcycles))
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
            const body = buildRide(form, isEdit)
            const response = isEdit
                ? await api.put(`/ride-logs/${ride.id}`, body)
                : await api.post("/ride-logs", body)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <FormField
                id="ride-title"
                name="title"
                label="Ride title"
                placeholder="Give this ride a name"
                maxLength={200}
                required
                value={form.title}
                onChange={updateField}
            />
            {/* The backend rejects future dates, so the picker stops at today. */}
            <FormField
                id="ride-date"
                name="rideDate"
                label="Date"
                type="date"
                max={today}
                required
                value={form.rideDate}
                onChange={updateField}
            />
            <SelectField
                id="ride-motorcycle"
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
            {/* The backend keeps up to two decimal places; step 0.1 keeps it simple. */}
            <FormField
                id="ride-distance"
                name="distance"
                label="Distance (km)"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                required
                value={form.distance}
                onChange={updateField}
            />
            <FormField
                id="ride-notes"
                name="notes"
                label="Notes (optional)"
                multiline
                placeholder="Road conditions, stops, and anything worth remembering."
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
                {saving ? "Saving…" : "Save Ride"}
            </Button>
        </form>
    )
}

// Used for both /rider/journal/new and /rider/journal/:id/edit.
export default function RideFormPage() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [result, setResult] = useState(null)

    // The form needs the rider's bikes, and when editing, the ride itself.
    useEffect(() => {
        let cancelled = false

        Promise.all([api.get("/motorcycles"), id ? api.get(`/ride-logs/${id}`) : null])
            .then(([motorcycles, ride]) => {
                if (!cancelled) {
                    setResult({ id, motorcycles: motorcycles.data, ride: ride?.data ?? null })
                }
            })
            .catch((error) => {
                if (cancelled) return
                const notFound = error.response?.status === 404
                setResult({
                    id,
                    error: notFound ? "This ride isn't in your journal." : getErrorMessage(error),
                })
            })

        return () => {
            cancelled = true
        }
    }, [id])

    const backLink = id ? `/rider/journal/${id}` : "/rider/journal"
    const current = result?.id === id ? result : null

    let body
    if (!current) {
        body = (
            <p role="status" className="text-[#a1a1a1]">
                Loading…
            </p>
        )
    } else if (current.error) {
        body = (
            <p role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                {current.error}
            </p>
        )
    } else if (current.motorcycles.length === 0) {
        body = (
            <p className="text-[#b8b7b2]">
                Rides are logged against a motorcycle.{" "}
                <Link to="/rider/garage" className="underline underline-offset-4">
                    Add one to your garage
                </Link>{" "}
                first.
            </p>
        )
    } else {
        body = (
            <div className="border border-white/10 bg-[#111111] p-6 sm:p-8">
                <RideForm
                    ride={current.ride}
                    motorcycles={current.motorcycles}
                    onSaved={(saved) => navigate(`/rider/journal/${saved.id}`, { replace: true })}
                />
            </div>
        )
    }

    return (
        <div className="grid max-w-3xl gap-6">
            <Link
                to={backLink}
                className="inline-flex items-center gap-2 text-sm text-[#a1a1a1] hover:text-[#e8e5dc]"
            >
                <ArrowLeft aria-hidden="true" className="size-4" />
                {id ? "Back to ride" : "Back to Riding Journal"}
            </Link>

            <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                    Manual ride entry
                </p>
                <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                    {id ? "Edit ride" : "Add a ride"}
                </h1>
            </div>

            {body}
        </div>
    )
}
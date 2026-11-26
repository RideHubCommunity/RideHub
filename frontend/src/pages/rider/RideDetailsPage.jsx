import { ArrowLeft } from "lucide-react"
import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"
import { Button } from "@/components/ui/button"
import { formatDate, formatKm } from "@/lib/format"

// The ride first, then the bike it was ridden on (the ride only stores the bike's id).
async function loadRide(id) {
    const ride = await api.get(`/ride-logs/${id}`)
    const motorcycle = await api.get(`/motorcycles/${ride.data.motorcycle_id}`)
    return { ride: ride.data, motorcycle: motorcycle.data }
}

function BackToJournal() {
    return (
        <Link
            to="/rider/journal"
            className="inline-flex items-center gap-2 text-sm text-[#a1a1a1] hover:text-[#e8e5dc]"
        >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to Riding Journal
        </Link>
    )
}

export default function RideDetailsPage() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [result, setResult] = useState(null)
    const [confirmOpen, setConfirmOpen] = useState(false)

    useEffect(() => {
        let cancelled = false

        loadRide(id)
            .then((data) => {
                if (!cancelled) setResult({ id, data })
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

    async function deleteRide() {
        await api.delete(`/ride-logs/${id}`)
        navigate("/rider/journal", { replace: true })
    }

    const current = result?.id === id ? result : null

    if (!current) {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading ride…
            </p>
        )
    }

    if (current.error) {
        return (
            <div className="grid gap-6">
                <BackToJournal />
                <p role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                    {current.error}
                </p>
            </div>
        )
    }

    const { ride, motorcycle } = current.data
    const bikeName = `${motorcycle.year} ${motorcycle.make} ${motorcycle.model}`

    return (
        <div className="grid gap-6">
            <BackToJournal />

            {/* The bike's photo with the title on top, like the Figma's ride banner. */}
            <section className="relative overflow-hidden border border-white/10">
                <div className="h-72 sm:h-[26rem]">
                    <MotorcyclePhoto motorcycle={motorcycle} decorative className="h-full" />
                </div>
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-to-t from-black/90 via-black/40 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-6 lg:p-10">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#d6d3ca]">
                        {formatDate(ride.ride_date)}
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-5xl">
                        {ride.title}
                    </h1>
                </div>
            </section>

            <dl className="flex flex-wrap gap-x-10 gap-y-4">
                {[
                    ["Distance", formatKm(ride.distance)],
                    ["Motorcycle", bikeName],
                ].map(([label, value]) => (
                    <div key={label} className="flex flex-col-reverse">
                        <dt className="text-xs text-[#8a8a8a]">{label}</dt>
                        <dd className="text-lg font-semibold">{value}</dd>
                    </div>
                ))}
            </dl>

            <section aria-labelledby="ride-notes-title" className="max-w-3xl">
                <h2 id="ride-notes-title" className="text-xl font-semibold uppercase italic tracking-tight">
                    Ride notes
                </h2>
                {/* whitespace-pre-line keeps the line breaks the rider typed. */}
                <p className="mt-2 whitespace-pre-line text-[#b8b7b2]">
                    {ride.notes || "No notes for this ride."}
                </p>
            </section>

            <div className="flex flex-wrap items-center gap-4">
                <Button
                    asChild
                    variant="outline"
                    className="rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                >
                    <Link to={`/rider/journal/${ride.id}/edit`}>Edit Ride</Link>
                </Button>
                <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="text-sm text-[#e0787f] underline-offset-4 hover:underline"
                >
                    Delete ride
                </button>
            </div>

            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title={`Delete "${ride.title}"?`}
                description="This removes the ride from your journal. This can't be undone."
                confirmLabel="Delete ride"
                busyLabel="Deleting…"
                onConfirm={deleteRide}
            />
        </div>
    )
}
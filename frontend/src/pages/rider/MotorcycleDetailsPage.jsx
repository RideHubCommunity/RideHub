import { ArrowLeft, Clock, Wrench } from "lucide-react"
import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import Panel from "@/components/common/Panel"
import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"
import { formatDate, formatKm, formatMoney } from "@/lib/format"
import { describeDue, reminderUrgency } from "@/lib/reminders"

const panelLinkClass = "text-xs text-[#a1a1a1] underline-offset-4 hover:text-[#e8e5dc] hover:underline"

const URGENCY_LABELS = {
    overdue: { text: "Overdue", className: "text-[#e0787f]" },
    soon: { text: "Soon", className: "text-[#d9b26f]" },
}

// Everything this page shows, loaded at the same time. The backend only returns this rider's data and sends records newest first
async function loadMotorcycleDetails(id) {
    const [motorcycle, records, reminders, rides] = await Promise.all([
        api.get(`/motorcycles/${id}`),
        api.get(`/motorcycles/${id}/maintenance`),
        api.get("/reminders", { params: { motorcycle_id: id } }),
        api.get("/ride-logs", { params: { motorcycle_id: id, limit: 3 } }),
    ])

    return {
        motorcycle: motorcycle.data,
        records: records.data,
        reminders: reminders.data.filter((reminder) => !reminder.completed),
        rides: rides.data,
    }
}

function BackToGarage() {
    return (
        <Link
            to="/rider/garage"
            className="inline-flex items-center gap-2 text-sm text-[#a1a1a1] hover:text-[#e8e5dc]"
        >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to My Garage
        </Link>
    )
}

function EmptyNote({ children }) {
    return <p className="text-sm text-[#8a8a8a]">{children}</p>
}

export default function MotorcycleDetailsPage() {
    const { id } = useParams()

    // Each result remembers which motorcycle it belongs to, so a stale. result never shows while a different motorcycle is loading.
    const [result, setResult] = useState(null)

    useEffect(() => {
        let cancelled = false

        loadMotorcycleDetails(id)
            .then((data) => {
                if (!cancelled) setResult({ id, data })
            })
            .catch((error) => {
                if (cancelled) return
                const notFound = error.response?.status === 404
                setResult({
                    id,
                    error: notFound ? "This motorcycle isn't in your garage." : getErrorMessage(error),
                })
            })

        return () => {
            cancelled = true
        }
    }, [id])

    const current = result?.id === id ? result : null

    if (!current) {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading motorcycle…
            </p>
        )
    }

    if (current.error) {
        return (
            <div className="grid gap-6">
                <BackToGarage />
                <p role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                    {current.error}
                </p>
            </div>
        )
    }

    const { motorcycle, records, reminders, rides } = current.data

    return (
        <div className="grid gap-6">
            <BackToGarage />

            <article className="grid border border-white/10 bg-[#111111] lg:grid-cols-[3fr_2fr]">
                <MotorcyclePhoto motorcycle={motorcycle} className="aspect-[4/3] lg:aspect-auto lg:min-h-[28rem]" />

                <div className="flex flex-col justify-center gap-4 p-6 lg:p-10">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Your motorcycle
                    </p>
                    <h1 className="text-4xl font-semibold uppercase italic leading-tight tracking-tight">
                        {motorcycle.year} {motorcycle.make}
                        <span className="block">{motorcycle.model}</span>
                    </h1>
                    <p className="text-[#b8b7b2]">{formatKm(motorcycle.mileage)} on the odometer</p>
                </div>
            </article>

            <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="Details">
                    <dl className="divide-y divide-white/10 text-sm">
                        {[
                            ["Make", motorcycle.make],
                            ["Model", motorcycle.model],
                            ["Year", motorcycle.year],
                            ["Current mileage", formatKm(motorcycle.mileage)],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-4 py-2.5">
                                <dt className="text-[#8a8a8a]">{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                </Panel>

                <Panel title="Upcoming reminders">
                    {reminders.length === 0 ? (
                        <EmptyNote>No open reminders for this motorcycle.</EmptyNote>
                    ) : (
                        <ul className="divide-y divide-white/10">
                            {reminders.map((reminder) => {
                                const label = URGENCY_LABELS[reminderUrgency(reminder, motorcycle.mileage)]
                                return (
                                    <li key={reminder.id} className="flex items-start justify-between gap-4 py-3">
                                        <div className="flex gap-3">
                                            <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#8a8a8a]" />
                                            <div>
                                                <p className="text-sm font-semibold">{reminder.title}</p>
                                                <p className="text-xs text-[#8a8a8a]">
                                                    {describeDue(reminder, motorcycle.mileage)}
                                                </p>
                                            </div>
                                        </div>
                                        {label && (
                                            <span className={`text-[11px] font-semibold uppercase tracking-[0.15em] ${label.className}`}>
                                                {label.text}
                                            </span>
                                        )}
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </Panel>

                <Panel
                    title="Maintenance history"
                    className="lg:col-span-2"
                    action={
                        <Link to="/rider/maintenance" className={panelLinkClass}>
                            Full history
                        </Link>
                    }
                >
                    {records.length === 0 ? (
                        <EmptyNote>No maintenance recorded yet.</EmptyNote>
                    ) : (
                        <ul className="divide-y divide-white/10">
                            {records.map((record) => (
                                <li key={record.id} className="flex items-start justify-between gap-4 py-3">
                                    <div className="flex gap-3">
                                        <Wrench aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#8a8a8a]" />
                                        <div>
                                            <p className="text-sm font-semibold">{record.service_type}</p>
                                            <p className="text-xs text-[#8a8a8a]">
                                                {/* Records made from a completed appointment were logged by the shop. */}
                                                {[
                                                    formatDate(record.service_date),
                                                    record.mileage != null && formatKm(record.mileage),
                                                    record.appointment_id && "Workshop",
                                                ]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </p>
                                        </div>
                                    </div>
                                    {record.cost != null && (
                                        <p className="text-sm font-semibold">{formatMoney(record.cost)}</p>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>

                <Panel
                    title="Recent rides"
                    className="lg:col-span-2"
                    action={
                        <Link to="/rider/journal" className={panelLinkClass}>
                            Riding Journal
                        </Link>
                    }
                >
                    {rides.length === 0 ? (
                        <EmptyNote>No rides logged on this motorcycle yet.</EmptyNote>
                    ) : (
                        <ul className="divide-y divide-white/10">
                            {rides.map((ride) => (
                                <li key={ride.id} className="py-3">
                                    <p className="text-sm font-semibold">{ride.title}</p>
                                    <p className="text-xs text-[#8a8a8a]">
                                        {formatDate(ride.ride_date)} · {formatKm(ride.distance)}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            </div>
        </div>
    )
}
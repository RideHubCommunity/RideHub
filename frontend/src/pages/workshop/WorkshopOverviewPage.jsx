import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import StatusBadge from "@/components/appointments/StatusBadge"
import Initials from "@/components/common/Initials"
import Panel from "@/components/common/Panel"
import { Button } from "@/components/ui/button"
import { appointmentStart, bikeName, sortAppointments } from "@/lib/appointments"
import { formatDay, formatTime, parseDateTime } from "@/lib/datetime"
import { formatDate, formatKm, formatMoney } from "@/lib/format"
import { appointmentDay, dayKey, isOnSchedule } from "@/lib/schedule"

const panelLinkClass = "text-sm text-[#a1a1a1] underline-offset-4 hover:text-[#e8e5dc] hover:underline"
const smallButtonClass = "h-9 rounded-none px-3 text-xs"

// Everything the overview shows comes from these four requests.
async function loadOverview() {
    const shop = (await api.get("/shops/me")).data
    const [appointments, slots, reviews] = await Promise.all([
        fetchAllPages("/appointments/me"),
        api.get(`/shops/${shop.id}/availability`),
        api.get(`/shops/${shop.id}/reviews`, { params: { limit: 1 } }),
    ])

    return {
        shop,
        appointments,
        // Both lists come sorted: open times soonest first, reviews newest first.
        nextSlot: slots.data[0] ?? null,
        latestReview: reviews.data[0] ?? null,
    }
}

// Requests to answer first, then accepted jobs still to do.
function ActionList({ appointments }) {
    const now = new Date()
    const pending = appointments.filter((item) => item.status === "pending").slice(0, 3)
    const upcoming = appointments
        .filter((item) => item.status === "confirmed" && parseDateTime(appointmentStart(item)) >= now)
        .slice(0, 2)
    const items = [...pending, ...upcoming]

    if (items.length === 0) {
        return <p className="text-sm text-[#8a8a8a]">No requests waiting and no accepted jobs coming up.</p>
    }

    return (
        <ul className="divide-y divide-white/10">
            {items.map((item) => {
                const start = appointmentStart(item)
                const isPending = item.status === "pending"
                return (
                    <li key={item.id} className="flex flex-wrap items-center gap-4 py-4">
                        <Initials name={item.rider.display_name} />
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">
                                {item.rider.display_name} · {bikeName(item.motorcycle)}
                            </p>
                            <p className="mt-0.5 text-xs text-[#a1a1a1]">
                                {item.service.name} · {formatDay(start)}, {formatTime(start)}
                            </p>
                        </div>
                        <StatusBadge status={item.status} />
                        <Button
                            asChild
                            className={`${smallButtonClass} bg-[#842830] text-white hover:bg-[#9b303a]`}
                        >
                            <Link to={isPending ? "/workshop/bookings" : "/workshop/completed"}>
                                {isPending ? "Respond" : "Complete job"}
                                <span className="sr-only">
                                    {" "}
                                    for {item.rider.display_name}, {item.service.name}
                                </span>
                            </Link>
                        </Button>
                    </li>
                )
            })}
        </ul>
    )
}

function RecentJobs({ appointments }) {
    // sortAppointments puts the newest finished jobs first.
    const jobs = sortAppointments(appointments.filter((item) => item.status === "completed")).slice(0, 3)

    if (jobs.length === 0) {
        return <p className="text-sm text-[#8a8a8a]">No completed jobs yet.</p>
    }

    return (
        <ul className="divide-y divide-white/10">
            {jobs.map((job) => (
                <li key={job.id} className="py-3">
                    <p className="text-sm font-semibold">
                        {job.service.name} · {bikeName(job.motorcycle)}
                    </p>
                    <p className="mt-1 text-xs text-[#a1a1a1]">
                        {[
                            `Completed ${formatDate(job.date)}`,
                            job.final_mileage != null && formatKm(job.final_mileage),
                            job.final_cost != null && formatMoney(job.final_cost),
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </p>
                </li>
            ))}
        </ul>
    )
}

function TodayList({ items }) {
    if (items.length === 0) {
        return <p className="text-sm text-[#8a8a8a]">Nothing booked today.</p>
    }

    return (
        <ul className="divide-y divide-white/10">
            {items.map((item) => (
                <li key={item.id} className="py-2.5 text-sm text-[#b8b7b2]">
                    <span className="font-semibold text-[#e8e5dc]">{formatTime(appointmentStart(item))}</span> ·{" "}
                    {item.service.name} · {item.rider.display_name}
                    {item.status === "pending" && <span className="text-[#d9b26f]"> (waiting for you)</span>}
                </li>
            ))}
        </ul>
    )
}

export default function WorkshopOverviewPage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)

    useEffect(() => {
        let cancelled = false

        loadOverview()
            .then((data) => {
                if (!cancelled) setState({ status: "ready", ...data })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [reloadKey])

    function retry() {
        setState({ status: "loading" })
        setReloadKey((key) => key + 1)
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading your workshop…
            </p>
        )
    }

    if (state.status === "error") {
        return (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button onClick={retry} variant="outline" className="mt-4 rounded-none">
                    Try again
                </Button>
            </div>
        )
    }

    const { shop, appointments, nextSlot, latestReview } = state
    const todayKey = dayKey(new Date())
    const today = appointments.filter((item) => isOnSchedule(item) && appointmentDay(item) === todayKey)

    return (
        <div className="grid gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        {shop.business_name}
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        Workshop Overview
                    </h1>
                </div>
                <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
                >
                    <Link to="/workshop/profile">Shop profile</Link>
                </Button>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="grid gap-6">
                    <Panel
                        title="Appointment requests"
                        action={
                            <Link to="/workshop/bookings" className={panelLinkClass}>
                                See all
                            </Link>
                        }
                    >
                        <ActionList appointments={appointments} />
                    </Panel>

                    <Panel
                        title="Recently completed"
                        action={
                            <Link to="/workshop/completed" className={panelLinkClass}>
                                Service records
                            </Link>
                        }
                    >
                        <RecentJobs appointments={appointments} />
                    </Panel>
                </div>

                <div className="grid gap-6">
                    <Panel
                        title="Today's schedule"
                        action={
                            <Link to="/workshop/schedule" className={panelLinkClass}>
                                {today.length} booking{today.length === 1 ? "" : "s"}
                            </Link>
                        }
                    >
                        <TodayList items={today} />
                    </Panel>

                    <Panel title="Availability">
                        <div className="grid gap-4">
                            <p className="flex items-center gap-2 text-base font-semibold">
                                <span
                                    aria-hidden="true"
                                    className={`size-2.5 rounded-full ${nextSlot ? "bg-[#6fbf7f]" : "bg-[#5a5a5a]"}`}
                                />
                                {nextSlot ? "Open for bookings" : "No open times"}
                            </p>
                            <p className="text-xs text-[#a1a1a1]">
                                {nextSlot
                                    ? `Next opening: ${formatDay(nextSlot.start_time)} at ${formatTime(nextSlot.start_time)}`
                                    : "Riders can't book you until you add open times."}
                            </p>
                            <Button
                                asChild
                                variant="outline"
                                className="h-10 justify-self-start rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"
                            >
                                <Link to="/workshop/services">Manage open times</Link>
                            </Button>
                        </div>
                    </Panel>

                    <Panel
                        title="Shop rating"
                        action={
                            <span className="text-sm text-[#a1a1a1]">
                                {shop.review_count} review{shop.review_count === 1 ? "" : "s"}
                            </span>
                        }
                    >
                        <p className="text-5xl font-semibold">
                            {shop.review_count > 0 ? shop.average_rating.toFixed(1) : "–"}
                            <span className="sr-only"> out of 5</span>
                        </p>
                        {latestReview?.comment && (
                            <figure className="mt-4 text-xs text-[#a1a1a1]">
                                <blockquote>“{latestReview.comment}”</blockquote>
                                <figcaption className="mt-1">— {latestReview.rider.display_name}</figcaption>
                            </figure>
                        )}
                    </Panel>
                </div>
            </div>
        </div>
    )
}
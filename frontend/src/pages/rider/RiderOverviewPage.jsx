import { Bell, ImageOff, Plus } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { useAuth } from "@/auth/authContext"
import StatusBadge from "@/components/appointments/StatusBadge"
import Panel from "@/components/common/Panel"
import RemotePhoto from "@/components/common/RemotePhoto"
import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"
import PersonAvatar from "@/components/messages/PersonAvatar"
import { Button } from "@/components/ui/button"
import { appointmentStart, bikeName } from "@/lib/appointments"
import { formatDay, formatTime } from "@/lib/datetime"
import { formatDate, formatKm, formatMoney, parseDateOnly } from "@/lib/format"
import { conversationTime, groupConversations } from "@/lib/messages"
import { describeDue, reminderUrgency } from "@/lib/reminders"

const panelLinkClass = "text-sm text-[#a1a1a1] underline-offset-4 hover:text-[#e8e5dc] hover:underline"
const todayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })

// Everything the overview needs, in one go.
async function loadOverview() {
    const [rider, motorcycles, reminders, appointments, rides, inbox, listings, saved] = await Promise.all([
        api.get("/riders/me"),
        api.get("/motorcycles"),
        api.get("/reminders"),
        fetchAllPages("/appointments/me"),
        fetchAllPages("/ride-logs"),
        fetchAllPages("/messages"),
        fetchAllPages("/marketplace", { seller: "me" }),
        api.get("/marketplace/saved"),
    ])

    // The first motorcycle's service history, for the "until next service" bar.
    const mainBike = motorcycles.data[0]
    const records = mainBike ? (await api.get(`/motorcycles/${mainBike.id}/maintenance`)).data : []

    return {
        rider: rider.data,
        motorcycles: motorcycles.data,
        reminders: reminders.data.filter((reminder) => !reminder.completed),
        appointments,
        rides, // newest first
        inbox,
        listings: listings.filter((listing) => listing.status === "active"),
        savedCount: saved.data.length,
        records, // newest first
    }
}

// How far the bike has come towards its nearest mileage reminder, counted from its last
// recorded service. null when there's no mileage reminder or no service to count from.
function serviceProgress(bike, reminders, records) {
    const next = reminders
        .filter((reminder) => reminder.motorcycle_id === bike.id && reminder.due_mileage != null)
        .sort((a, b) => a.due_mileage - b.due_mileage)[0]
    if (!next) return null

    // Start from the latest service of the same kind, or else the latest service of any kind.
    const usable = records.filter((record) => record.mileage != null && record.mileage < next.due_mileage)
    const sameKind = usable.find((record) => record.service_type.toLowerCase() === next.title.toLowerCase())
    const start = (sameKind ?? usable[0])?.mileage
    if (start == null) return null

    const percent = ((bike.mileage - start) / (next.due_mileage - start)) * 100
    return { reminder: next, percent: Math.min(100, Math.max(0, percent)), kmLeft: next.due_mileage - bike.mileage }
}

function greeting(now) {
    const hour = now.getHours()
    if (hour < 12) return "Good morning"
    if (hour < 18) return "Good afternoon"
    return "Good evening"
}

// One sentence under the greeting that sums up what needs doing.
function summaryLine(urgent, waiting) {
    const parts = []
    if (urgent.length > 0) {
        parts.push(`${urgent.length} maintenance reminder${urgent.length === 1 ? " needs" : "s need"} your attention`)
    }
    if (waiting.length === 1) {
        parts.push(`${waiting[0].shop.business_name} hasn't answered your appointment request yet`)
    } else if (waiting.length > 1) {
        parts.push(`${waiting.length} appointment requests are waiting for an answer`)
    }
    return parts.length > 0 ? `${parts.join(", and ")}.` : "Nothing needs your attention. Enjoy the ride."
}

function AttentionRow({ title, details, children }) {
    return (
        <li className="flex flex-wrap items-center justify-between gap-4 border-t border-[#a5444c]/30 px-5 py-4">
            <div className="min-w-0">
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-xs text-[#a1a1a1]">{details}</p>
            </div>
            {children}
        </li>
    )
}

export default function RiderOverviewPage() {
    const { user } = useAuth()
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

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading your overview…
            </p>
        )
    }

    if (state.status === "error") {
        return (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button
                    onClick={() => {
                        setState({ status: "loading" })
                        setReloadKey((key) => key + 1)
                    }}
                    variant="outline"
                    className="mt-4 rounded-none"
                >
                    Try again
                </Button>
            </div>
        )
    }

    const { rider, motorcycles, reminders, appointments, rides, inbox, listings, savedCount, records } = state
    const now = new Date()
    const bikesById = new Map(motorcycles.map((bike) => [bike.id, bike]))

    // Reminders that are overdue or due soon, overdue ones first.
    const urgent = reminders
        .map((reminder) => {
            const bike = bikesById.get(reminder.motorcycle_id)
            return { reminder, bike, urgency: bike ? reminderUrgency(reminder, bike.mileage, now) : "upcoming" }
        })
        .filter((item) => item.urgency !== "upcoming")
        .sort((a, b) => (a.urgency === b.urgency ? 0 : a.urgency === "overdue" ? -1 : 1))
    const waiting = appointments.filter((item) => item.status === "pending")

    const mainBike = motorcycles[0]
    const nextReminder = mainBike && reminders.find((reminder) => reminder.motorcycle_id === mainBike.id)
    const progress = mainBike ? serviceProgress(mainBike, reminders, records) : null

    const thisYear = rides.filter((ride) => parseDateOnly(ride.ride_date).getFullYear() === now.getFullYear())
    const yearKm = thisYear.reduce((total, ride) => total + Number(ride.distance), 0)
    const latestRide = rides[0]

    const conversations = groupConversations(inbox, user.id).slice(0, 2)
    const firstName = rider.display_name.split(" ")[0]

    return (
        <div className="grid grid-cols-1 gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        {todayFormat.format(now)}
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        {greeting(now)}, {firstName}
                    </h1>
                    <p className="mt-2 text-sm text-[#b8b7b2]">{summaryLine(urgent, waiting)}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button asChild className="h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]">
                        <Link to="/rider/journal/new">
                            <Plus aria-hidden="true" />
                            Add a Ride
                        </Link>
                    </Button>
                    <Button
                        asChild
                        variant="outline"
                        className="h-11 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
                    >
                        <Link to="/mechanics">Find a Mechanic</Link>
                    </Button>
                </div>
            </div>

            {(urgent.length > 0 || waiting.length > 0) && (
                <section aria-labelledby="attention-title" className="border border-[#a5444c]/50 bg-[#a5444c]/5">
                    <h2
                        id="attention-title"
                        className="flex items-center gap-2 px-5 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#e0787f]"
                    >
                        <Bell aria-hidden="true" className="size-4" />
                        Needs attention
                    </h2>
                    <ul>
                        {urgent.map(({ reminder, bike, urgency }) => (
                            <AttentionRow
                                key={`reminder-${reminder.id}`}
                                title={`${reminder.title}${urgency === "overdue" ? " (overdue)" : ""}`}
                                details={`${bikeName(bike)} · ${describeDue(reminder, bike.mileage)}`}
                            >
                                <Button
                                    asChild
                                    variant="outline"
                                    className="h-10 rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"
                                >
                                    <Link to="/rider/maintenance">Record maintenance</Link>
                                </Button>
                            </AttentionRow>
                        ))}
                        {waiting.map((appointment) => {
                            const start = appointmentStart(appointment)
                            return (
                                <AttentionRow
                                    key={`appointment-${appointment.id}`}
                                    title="Appointment awaiting approval"
                                    details={`${appointment.shop.business_name} · ${formatDay(start)} at ${formatTime(start)}`}
                                >
                                    <Link to="/rider/appointments" aria-label="See your appointments">
                                        <StatusBadge status="pending" />
                                    </Link>
                                </AttentionRow>
                            )
                        })}
                    </ul>
                </section>
            )}

<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <Panel
                    title="My motorcycles"
                    action={
                        <Link to="/rider/garage" className={panelLinkClass}>
                            View garage
                        </Link>
                    }
                >
                    {!mainBike ? (
                        <p className="text-sm text-[#8a8a8a]">
                            No motorcycles yet.{" "}
                            <Link to="/rider/garage" className="underline underline-offset-4">
                                Add your first one
                            </Link>
                            .
                        </p>
                    ) : (
                        <Link to={`/rider/garage/${mainBike.id}`} className="grid grid-cols-1 gap-4 hover:opacity-90 sm:grid-cols-[12rem_1fr]">
                            <div className="aspect-[4/3] bg-black">
                                <MotorcyclePhoto motorcycle={mainBike} decorative className="size-full" />
                            </div>
                            <div className="grid content-center gap-1">
                                <p className="text-[10px] uppercase tracking-[0.2em] text-[#8a8a8a]">
                                    {motorcycles.length > 1 ? `1 of ${motorcycles.length} motorcycles` : "Your motorcycle"}
                                </p>
                                <p className="text-xl font-semibold">{bikeName(mainBike)}</p>
                                <p className="text-sm text-[#a1a1a1]">{formatKm(mainBike.mileage)}</p>
                                {progress ? (
                                    <div className="mt-3 grid gap-1.5">
                                        {/* The red bar from the Figma: how much of the distance to the next service is used up. */}
                                        <div
                                            role="progressbar"
                                            aria-label={`Distance ridden towards ${progress.reminder.title}`}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-valuenow={Math.round(progress.percent)}
                                            className="h-1.5 bg-white/10"
                                        >
                                            <div className="h-full bg-[#a5444c]" style={{ width: `${progress.percent}%` }} />
                                        </div>
                                        <p className="text-xs text-[#8a8a8a]">
                                            {progress.kmLeft >= 0
                                                ? `${formatKm(progress.kmLeft)} until ${progress.reminder.title}`
                                                : `${progress.reminder.title} is ${formatKm(-progress.kmLeft)} overdue`}
                                        </p>
                                    </div>
                                ) : (
                                    <p className="mt-2 text-xs text-[#8a8a8a]">
                                        {nextReminder
                                            ? `Next: ${nextReminder.title} | ${describeDue(nextReminder, mainBike.mileage)}`
                                            : "No service reminders set."}
                                    </p>
                                )}
                            </div>
                        </Link>
                    )}
                </Panel>

                <Panel
                    title="Riding this year"
                    action={
                        <Link to="/rider/journal" className={panelLinkClass}>
                            Open journal
                        </Link>
                    }
                >
                    <p className="text-4xl font-semibold">{formatKm(yearKm)}</p>
                    <p className="mt-1 text-xs text-[#8a8a8a]">
                        {thisYear.length} ride{thisYear.length === 1 ? "" : "s"} logged in {now.getFullYear()}
                    </p>
                    {latestRide && (
                        <Link
                            to={`/rider/journal/${latestRide.id}`}
                            className="mt-4 block border-t border-white/10 pt-4 hover:opacity-90"
                        >
                            <p className="text-xs text-[#8a8a8a]">Latest ride</p>
                            <p className="text-sm font-semibold">{latestRide.title}</p>
                            <p className="text-xs text-[#a1a1a1]">
                                {formatDate(latestRide.ride_date)} · {formatKm(latestRide.distance)}
                            </p>
                        </Link>
                    )}
                </Panel>

                <Panel
                    title="Recent messages"
                    action={
                        <Link to="/messages" className={panelLinkClass}>
                            View inbox
                        </Link>
                    }
                >
                    {conversations.length === 0 ? (
                        <p className="text-sm text-[#8a8a8a]">No messages yet.</p>
                    ) : (
                        <ul className="divide-y divide-white/10">
                            {conversations.map(({ other, last, unread }) => (
                                <li key={other.id}>
                                    <Link
                                        to={`/messages?with=${other.id}`}
                                        className="flex items-center gap-3 py-3 hover:opacity-90"
                                    >
                                        <PersonAvatar person={other} />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-semibold">
                                                {other.display_name}
                                                {unread > 0 && <span className="ml-2 text-xs text-[#e0787f]">{unread} new</span>}
                                            </span>
                                            <span className="block truncate text-xs text-[#8a8a8a]">{last.content}</span>
                                        </span>
                                        <span className="shrink-0 text-xs text-[#8a8a8a]">{conversationTime(last.created_at)}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>

                <Panel
                    title="Marketplace activity"
                    action={
                        <Link to="/my-listings" className={panelLinkClass}>
                            My listings
                        </Link>
                    }
                >
                    <div className="grid grid-cols-1 gap-4">
                        {listings.length === 0 ? (
                            <p className="text-sm text-[#8a8a8a]">Nothing for sale right now.</p>
                        ) : (
                            <div className="flex items-center gap-3">
                                <div className="h-14 w-20 shrink-0 bg-black">
                                    <RemotePhoto src={listings[0].photo_url} alt="" Fallback={ImageOff} className="size-full" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">{listings[0].title}</p>
                                    <p className="text-xs text-[#8a8a8a]">
                                        {listings.length === 1 ? "For sale" : `For sale, plus ${listings.length - 1} more`}
                                    </p>
                                </div>
                                <p className="font-semibold">{formatMoney(listings[0].price)}</p>
                            </div>
                        )}
                        <Link to="/saved" className="border-t border-white/10 pt-4 text-sm hover:underline">
                            {savedCount} saved part{savedCount === 1 ? "" : "s"}
                        </Link>
                    </div>
                </Panel>
            </div>
        </div>
    )
}
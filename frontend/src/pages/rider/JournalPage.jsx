import { Plus, Wrench } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import StatTile from "@/components/common/StatTile"
import SelectField from "@/components/forms/SelectField"
import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"
import RideListItem from "@/components/journal/RideListItem"
import { Button } from "@/components/ui/button"
import { formatKm } from "@/lib/format"
import { describeDue, reminderUrgency } from "@/lib/reminders"
import { rideStats } from "@/lib/rides"

const redButtonClass = "h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"

// All rides (newest first), the rider's bikes, and their reminders.
async function loadJournal() {
    const [rides, motorcycles, reminders] = await Promise.all([
        fetchAllPages("/ride-logs"),
        api.get("/motorcycles"),
        api.get("/reminders"),
    ])
    return { rides, motorcycles: motorcycles.data, reminders: reminders.data }
}

// The open reminder for this bike that needs attention first, if any is overdue or due soon.
function urgentReminderFor(motorcycle, reminders) {
    const open = reminders.filter(
        (reminder) => reminder.motorcycle_id === motorcycle.id && !reminder.completed
    )
    const withUrgency = (level) =>
        open.find((reminder) => reminderUrgency(reminder, motorcycle.mileage) === level)

    return withUrgency("overdue") ?? withUrgency("soon") ?? null
}

function CurrentMotorcycle({ motorcycle, reminder }) {
    return (
        <aside
            aria-labelledby="current-bike-title"
            className="h-fit border border-white/10 bg-[#111111] p-5"
        >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
                <h2 id="current-bike-title" className="text-lg font-semibold uppercase italic tracking-tight">
                    Current motorcycle
                </h2>
                <Link
                    to={`/rider/garage/${motorcycle.id}`}
                    className="text-xs text-[#a1a1a1] underline-offset-4 hover:text-[#e8e5dc] hover:underline"
                >
                    Details
                </Link>
            </div>

            <MotorcyclePhoto motorcycle={motorcycle} decorative className="mt-4 aspect-[4/3]" />
            <p className="mt-4 text-lg font-semibold">
                {motorcycle.year} {motorcycle.make} {motorcycle.model}
            </p>

            <div className="mt-3 flex justify-between gap-4 border-t border-white/10 pt-3 text-sm">
                <span className="text-[#8a8a8a]">Current mileage</span>
                <span>{formatKm(motorcycle.mileage)}</span>
            </div>

            {reminder && (
                <div className="mt-4 flex gap-3 bg-[#a5444c]/10 p-3 text-sm">
                    <Wrench aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <div>
                        <p className="font-semibold">Service coming up</p>
                        <p className="text-xs text-[#b8b7b2]">
                            {reminder.title} · {describeDue(reminder, motorcycle.mileage)}
                        </p>
                    </div>
                </div>
            )}
        </aside>
    )
}

export default function JournalPage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [bikeFilter, setBikeFilter] = useState("all")

    useEffect(() => {
        let cancelled = false

        loadJournal()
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
                Loading your rides…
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

    const { rides, motorcycles, reminders } = state
    const bikesById = new Map(motorcycles.map((bike) => [bike.id, bike]))

    // The <select> gives text, so turn the chosen id back into a number.
    const visibleRides =
        bikeFilter === "all"
            ? rides
            : rides.filter((ride) => ride.motorcycle_id === Number(bikeFilter))
    const stats = rideStats(visibleRides)

    // The bike from the latest ride, or else the first bike in the garage.
    const currentBike = bikesById.get(rides[0]?.motorcycle_id) ?? motorcycles[0]

    return (
        <div className="grid gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Your road, remembered
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        Riding Journal
                    </h1>
                </div>
                {motorcycles.length > 0 && (
                    <Button asChild className={redButtonClass}>
                        <Link to="/rider/journal/new">
                            <Plus aria-hidden="true" />
                            Add a ride
                        </Link>
                    </Button>
                )}
            </div>

            {/* gap-px over a light background draws thin lines between the tiles. */}
            <dl className="grid grid-cols-2 gap-px border border-white/10 bg-white/10 lg:grid-cols-4">
                <StatTile label="Total distance" value={formatKm(stats.totalKm)} />
                <StatTile label="Rides logged" value={stats.rideCount} />
                <StatTile
                    label="Longest ride"
                    value={stats.longest ? formatKm(stats.longest.distance) : "—"}
                    detail={stats.longest?.title}
                />
                <StatTile label="This month" value={formatKm(stats.monthKm)} />
            </dl>

            <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
                <section aria-labelledby="recent-rides-title">
                    <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
                        <h2
                            id="recent-rides-title"
                            className="text-2xl font-semibold uppercase italic tracking-tight"
                        >
                            Recent rides
                        </h2>
                        {motorcycles.length > 1 && (
                            <SelectField
                                id="ride-filter"
                                label="Show rides for"
                                className="w-full sm:w-64"
                                value={bikeFilter}
                                onChange={(event) => setBikeFilter(event.target.value)}
                            >
                                <option value="all">All motorcycles</option>
                                {motorcycles.map((bike) => (
                                    <option key={bike.id} value={bike.id}>
                                        {bike.year} {bike.make} {bike.model}
                                    </option>
                                ))}
                            </SelectField>
                        )}
                    </div>

                    {motorcycles.length === 0 ? (
                        <p className="border-t border-white/10 py-6 text-[#b8b7b2]">
                            Rides are logged against a motorcycle.{" "}
                            <Link to="/rider/garage" className="underline underline-offset-4">
                                Add one to your garage
                            </Link>{" "}
                            first.
                        </p>
                    ) : visibleRides.length === 0 ? (
                        <p className="border-t border-white/10 py-6 text-[#b8b7b2]">
                            No rides logged yet.
                        </p>
                    ) : (
                        <ul>
                            {visibleRides.map((ride) => (
                                <RideListItem
                                    key={ride.id}
                                    ride={ride}
                                    motorcycle={bikesById.get(ride.motorcycle_id)}
                                />
                            ))}
                        </ul>
                    )}
                </section>

                {currentBike && (
                    <CurrentMotorcycle
                        motorcycle={currentBike}
                        reminder={urgentReminderFor(currentBike, reminders)}
                    />
                )}
            </div>
        </div>
    )
}
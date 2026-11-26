import { ChevronLeft, ChevronRight } from "lucide-react"
import { useEffect, useState } from "react"

import { getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import ScheduleBlock from "@/components/workshop/ScheduleBlock"
import { Button } from "@/components/ui/button"
import { formatDay } from "@/lib/datetime"
import { addDays, appointmentDay, dayKey, isOnSchedule, startOfWeek, weekLabel } from "@/lib/schedule"

const outlineButtonClass = "h-10 rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"

export default function SchedulePage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))

    // Every appointment loads once; moving between weeks happens in the browser.
    useEffect(() => {
        let cancelled = false

        fetchAllPages("/appointments/me")
            .then((appointments) => {
                if (!cancelled) setState({ status: "ready", appointments: appointments.filter(isOnSchedule) })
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

    const todayKey = dayKey(new Date())
    const thisWeekKey = dayKey(startOfWeek(new Date()))
    const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))

    let content
    if (state.status === "loading") {
        content = (
            <p role="status" className="text-[#a1a1a1]">
                Loading schedule…
            </p>
        )
    } else if (state.status === "error") {
        content = (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button onClick={retry} variant="outline" className="mt-4 rounded-none">
                    Try again
                </Button>
            </div>
        )
    } else {
        // The backend sends appointments in time order, so each day's list is already sorted.
        const byDay = new Map()
        for (const appointment of state.appointments) {
            const key = appointmentDay(appointment)
            if (!byDay.has(key)) byDay.set(key, [])
            byDay.get(key).push(appointment)
        }

        content = (
            <ol className="grid border border-white/10 bg-[#111111] xl:grid-cols-7">
                {days.map((day) => {
                    const key = dayKey(day)
                    const items = byDay.get(key) ?? []
                    const isToday = key === todayKey

                    return (
                        <li
                            key={key}
                            className="border-b border-white/10 p-3 last:border-b-0 xl:min-h-96 xl:border-b-0 xl:border-r xl:last:border-r-0"
                        >
                            <h2
                                className={`text-xs font-semibold uppercase tracking-[0.15em] ${
                                    isToday ? "text-[#e8e5dc]" : "text-[#a1a1a1]"
                                }`}
                            >
                                {formatDay(day.toISOString())}
                                {isToday && <span className="ml-2 text-[#e0787f]">Today</span>}
                            </h2>
                            {items.length === 0 ? (
                                <p className="mt-3 text-xs text-[#6f6f6f]">Nothing booked</p>
                            ) : (
                                <ul className="mt-3 grid gap-2">
                                    {items.map((appointment) => (
                                        <ScheduleBlock key={appointment.id} appointment={appointment} />
                                    ))}
                                </ul>
                            )}
                        </li>
                    )
                })}
            </ol>
        )
    }

    return (
        <div className="grid gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        {weekLabel(weekStart)}
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        Workshop Schedule
                    </h1>
                </div>

                <nav aria-label="Choose a week" className="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        className={outlineButtonClass}
                        onClick={() => setWeekStart((current) => addDays(current, -7))}
                    >
                        <ChevronLeft aria-hidden="true" />
                        Previous week
                    </Button>
                    <Button
                        variant="outline"
                        className={outlineButtonClass}
                        disabled={dayKey(weekStart) === thisWeekKey}
                        onClick={() => setWeekStart(startOfWeek(new Date()))}
                    >
                        This week
                    </Button>
                    <Button
                        variant="outline"
                        className={outlineButtonClass}
                        onClick={() => setWeekStart((current) => addDays(current, 7))}
                    >
                        Next week
                        <ChevronRight aria-hidden="true" />
                    </Button>
                </nav>
            </div>

            {content}

            <p className="text-xs text-[#8a8a8a]">
                Red edge: approved · Amber: waiting for your answer · Grey: done. Times show in your own time zone.
            </p>
        </div>
    )
}
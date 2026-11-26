import { Plus, X } from "lucide-react"

import Panel from "@/components/common/Panel"
import { Button } from "@/components/ui/button"
import { formatDay, formatTime, groupByLocalDay } from "@/lib/datetime"

// The shop's open (bookable) times, one row per day. Each time has a remove button.
export default function OpenTimesPanel({ slots, removingId, onAdd, onRemove }) {
    const days = [...groupByLocalDay(slots)]
    const next = slots[0]

    return (
        <Panel
            title="Open times"
            action={
                <Button onClick={onAdd} className="h-10 rounded-none bg-[#842830] px-4 text-white hover:bg-[#9b303a]">
                    <Plus aria-hidden="true" />
                    Add open times
                </Button>
            }
        >
            <div className="grid gap-5">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span
                        aria-hidden="true"
                        className={`size-2.5 rounded-full ${next ? "bg-[#6fbf7f]" : "bg-[#5a5a5a]"}`}
                    />
                    {next ? (
                        <>
                            <span className="font-semibold">Open for bookings</span>
                            <span className="text-[#a1a1a1]">
                                Next available: {formatDay(next.start_time)} at {formatTime(next.start_time)}
                            </span>
                        </>
                    ) : (
                        <span className="text-[#a1a1a1]">No open times. Riders can't book you until you add some.</span>
                    )}
                </p>

                {days.length > 0 && (
                    <ul className="divide-y divide-white/10 border-y border-white/10">
                        {days.map(([key, daySlots]) => {
                            const day = formatDay(daySlots[0].start_time)
                            return (
                                <li key={key} className="grid gap-3 py-3 sm:grid-cols-[9rem_1fr] sm:items-center">
                                    <p className="text-sm font-semibold">{day}</p>
                                    <ul aria-label={`Open times on ${day}`} className="flex flex-wrap gap-2">
                                        {daySlots.map((slot) => {
                                            const label = `${formatTime(slot.start_time)} – ${formatTime(slot.end_time)}`
                                            return (
                                                <li
                                                    key={slot.id}
                                                    className="flex items-center border border-white/10 bg-[#0b0b0b] text-sm"
                                                >
                                                    <span className="py-1.5 pl-3 pr-1">{label}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => onRemove(slot)}
                                                        disabled={removingId != null}
                                                        aria-label={`Remove ${day}, ${label}`}
                                                        className="grid size-8 place-items-center text-[#8a8a8a] hover:text-[#e8e5dc] disabled:opacity-40"
                                                    >
                                                        <X aria-hidden="true" className="size-4" />
                                                    </button>
                                                </li>
                                            )
                                        })}
                                    </ul>
                                </li>
                            )
                        })}
                    </ul>
                )}

                <p className="text-xs text-[#8a8a8a]">
                    Times show in your own time zone. Booked times aren't listed here, and changes here never touch
                    them.
                </p>
            </div>
        </Panel>
    )
}
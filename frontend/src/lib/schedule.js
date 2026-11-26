import { appointmentStart } from "@/lib/appointments"
import { localDateKey } from "@/lib/datetime"

// Declined and cancelled appointments don't take up workshop time.
export function isOnSchedule(appointment) {
    return ["pending", "confirmed", "completed"].includes(appointment.status)
}

// Midnight at the start of the Monday of the week that contains `date`, in the user's time zone.
export function startOfWeek(date) {
    const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    const daysSinceMonday = (monday.getDay() + 6) % 7 // getDay(): Sunday = 0, Monday = 1 …
    monday.setDate(monday.getDate() - daysSinceMonday)
    return monday
}

// The same time `days` days later (or earlier, if negative).
export function addDays(date, days) {
    const next = new Date(date)
    next.setDate(next.getDate() + days)
    return next
}

// A Date's day in the user's time zone, as "YYYY-MM-DD".
export function dayKey(date) {
    return localDateKey(date.toISOString())
}

// An appointment's day in the user's time zone, as "YYYY-MM-DD".
export function appointmentDay(appointment) {
    return localDateKey(appointmentStart(appointment))
}

const rangeFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" })

// "November 23 – 29", or "November 30 – December 6" across two months.
export function weekLabel(weekStart) {
    return rangeFormat.formatRange(weekStart, addDays(weekStart, 6))
}
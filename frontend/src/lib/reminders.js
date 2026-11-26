import { formatDate, formatKm, parseDateOnly } from "@/lib/format"

// How close a reminder must be to count as "due soon".
const SOON_DAYS = 30
const SOON_KM = 500
const DAY_MS = 24 * 60 * 60 * 1000

function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

// How urgent an open reminder is: "overdue", "soon" or "upcoming". A reminder can have a due date, a due mileage, or both (the more urgent one wins)
export function reminderUrgency(reminder, currentMileage, today = new Date()) {
    const checks = []

    if (reminder.due_date) {
        const daysLeft = Math.round((parseDateOnly(reminder.due_date) - startOfDay(today)) / DAY_MS)
        checks.push(daysLeft < 0 ? "overdue" : daysLeft <= SOON_DAYS ? "soon" : "upcoming")
    }
    if (reminder.due_mileage != null) {
        const kmLeft = reminder.due_mileage - currentMileage
        checks.push(kmLeft < 0 ? "overdue" : kmLeft <= SOON_KM ? "soon" : "upcoming")
    }

    if (checks.includes("overdue")) return "overdue"
    if (checks.includes("soon")) return "soon"
    return "upcoming"
}

// "Due Dec 12, 2025", "Due in 214 km", "120 km overdue", or a date and a distance together.
export function describeDue(reminder, currentMileage) {
    const parts = []

    if (reminder.due_date) {
        parts.push(`Due ${formatDate(reminder.due_date)}`)
    }
    if (reminder.due_mileage != null) {
        const kmLeft = reminder.due_mileage - currentMileage
        parts.push(kmLeft >= 0 ? `Due in ${formatKm(kmLeft)}` : `${formatKm(-kmLeft)} overdue`)
    }
    return parts.join(" · ")
}
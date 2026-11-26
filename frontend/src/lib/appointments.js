import { parseDateTime } from "@/lib/datetime"

// What the rider sees for each backend status. The Figma calls "confirmed" "Approved".
export const STATUS_LABELS = {
    pending: "Pending",
    confirmed: "Approved",
    declined: "Declined",
    completed: "Completed",
    cancelled: "Cancelled",
}

// One line under the status in the details pop-up.
export const STATUS_HELP = {
    pending: "Waiting for the shop to accept or decline your request.",
    confirmed: "The shop accepted your request.",
    declined: "The shop declined this request. You can book another time.",
    completed: "The work is done and was added to your maintenance history.",
    cancelled: "This appointment was cancelled.",
}

// Pending and approved appointments are still "open". They are also the only ones the backend lets you cancel.
export function isActive(appointment) {
    return appointment.status === "pending" || appointment.status === "confirmed"
}

// The backend saves the start as a UTC date ("2026-11-26") and a UTC time ("07:30:00").
// Joined with a "Z", the datetime helpers show it in the rider's own time zone.
export function appointmentStart(appointment) {
    return `${appointment.date}T${appointment.time}Z`
}

// "2021 Triumph Street Triple RS"
export function bikeName(bike) {
    return `${bike.year} ${bike.make} ${bike.model}`
}

// Like the design: open appointments first (soonest first), then the history (newest first).
export function sortAppointments(appointments) {
    const startOf = (appointment) => parseDateTime(appointmentStart(appointment)).getTime()

    return [...appointments].sort((a, b) => {
        if (isActive(a) !== isActive(b)) return isActive(a) ? -1 : 1
        return isActive(a) ? startOf(a) - startOf(b) : startOf(b) - startOf(a)
    })
}
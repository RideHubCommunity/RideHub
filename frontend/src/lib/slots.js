import { parseDateTime } from "@/lib/datetime"

// How long each new open time can be.
export const SLOT_LENGTHS = [
    { minutes: 30, label: "30 minutes" },
    { minutes: 60, label: "1 hour" },
    { minutes: 90, label: "1.5 hours" },
    { minutes: 120, label: "2 hours" },
    { minutes: 180, label: "3 hours" },
]

// Only the two fields PUT /shops/me/availability accepts (it rejects extra ones like id).
export function toSlotBody(slot) {
    return { start_time: slot.start_time, end_time: slot.end_time }
}

// The PUT answer also lists booked and hidden slots. The page shows only the open ones, in time order.
export function openSlots(slots) {
    return slots
        .filter((slot) => slot.is_available)
        .sort((a, b) => parseDateTime(a.start_time) - parseDateTime(b.start_time))
}

// Back-to-back slots of `minutes` between two times on one day, e.g. 10:00–18:00 in 2 hours gives 10, 12, 14 and 16

// The date and times are in the user's own time zone. toISOString() turns them into UTC for the backend.
export function buildSlots(date, from, to, minutes) {
    const slots = []
    const end = new Date(`${date}T${to}`)
    let start = new Date(`${date}T${from}`)

    while (start < end) {
        const slotEnd = new Date(start.getTime() + minutes * 60 * 1000)
        if (slotEnd > end) break

        slots.push({ start_time: start.toISOString(), end_time: slotEnd.toISOString() })
        start = slotEnd
    }
    return slots
}

// Two slots overlap when each one starts before the other ends.
export function overlaps(a, b) {
    return (
        parseDateTime(a.start_time) < parseDateTime(b.end_time) &&
        parseDateTime(b.start_time) < parseDateTime(a.end_time)
    )
}
// Date-times from the backend (appointment slots, posts, messages) are in UTC


// These helpers show them in the user's own time zone

// If a time ever arrives without a zone marker, treat it as UTC rather than letting the browser assume local time.
export function parseDateTime(value) {
    return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`)
}

const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" })
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })

// "Thu, Nov 26"
export function formatDay(value) {
    return dayFormat.format(parseDateTime(value))
}

// "9:00 AM"
export function formatTime(value) {
    return timeFormat.format(parseDateTime(value))
}

// The local calendar day of a date-time, as "YYYY-MM-DD", for grouping and filtering by day.
export function localDateKey(value) {
    const date = parseDateTime(value)
    const month = String(date.getMonth() + 1).padStart(2, "0")
    const day = String(date.getDate()).padStart(2, "0")
    return `${date.getFullYear()}-${month}-${day}`
}

// Group slots (already in time order) by their local day:


// Map { "2026-11-26" => [slot, slot], "2026-11-27" => [...] }
export function groupByLocalDay(slots) {
    const days = new Map()
    for (const slot of slots) {
        const key = localDateKey(slot.start_time)
        if (!days.has(key)) days.set(key, [])
        days.get(key).push(slot)
    }
    return days
}
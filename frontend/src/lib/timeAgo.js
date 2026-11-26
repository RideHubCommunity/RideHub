import { parseDateTime } from "@/lib/datetime"

const relative = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" })

// Biggest unit first, with its length in seconds.
const UNITS = [
    ["year", 365 * 24 * 60 * 60],
    ["month", 30 * 24 * 60 * 60],
    ["week", 7 * 24 * 60 * 60],
    ["day", 24 * 60 * 60],
    ["hour", 60 * 60],
    ["minute", 60],
]

// "2 hours ago", "yesterday", "3 weeks ago", or "just now" for under a minute


// Math.trunc drops the part-unit, so 2 h 50 min is still "2 hours ago".
export function timeAgo(value) {
    const seconds = (parseDateTime(value).getTime() - new Date().getTime()) / 1000

    for (const [unit, size] of UNITS) {
        if (Math.abs(seconds) >= size) {
            return relative.format(Math.trunc(seconds / size), unit)
        }
    }
    return "just now"
}
import { formatDay, formatTime, localDateKey, parseDateTime } from "@/lib/datetime"
import { addDays, dayKey } from "@/lib/schedule"

// Turn the inbox (every message, newest first) into one entry per person


// { other, last, unread }. The first message seen for someone is the latest one.
export function groupConversations(messages, myId) {
    const byPerson = new Map()

    for (const message of messages) {
        const mine = message.sender_id === myId
        const other = mine ? message.recipient : message.sender

        if (!byPerson.has(other.id)) byPerson.set(other.id, { other, last: message, unread: 0 })
        if (!mine && !message.is_read) byPerson.get(other.id).unread += 1
    }
    return [...byPerson.values()]
}

const weekdayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short" })
const shortDateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

// For the conversation list: "11:42 AM" today, "Tue" this week, "Nov 3" before that.
export function conversationTime(value) {
    const now = new Date()
    if (localDateKey(value) === dayKey(now)) return formatTime(value)

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const date = parseDateTime(value)
    return date >= addDays(startOfToday, -6) ? weekdayFormat.format(date) : shortDateFormat.format(date)
}

// The divider above each day's messages: "Today", "Yesterday" or "Thu, Nov 26".
export function dayLabel(value) {
    const key = localDateKey(value)
    const today = new Date()

    if (key === dayKey(today)) return "Today"
    if (key === dayKey(addDays(today, -1))) return "Yesterday"
    return formatDay(value)
}

// Sent when the Messages page marks a conversation as read, so the sidebar badge counts again.
export const MESSAGES_READ_EVENT = "ridehub:messages-read"
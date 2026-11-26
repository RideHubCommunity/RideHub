// Shared formatting, so every page shows dates, distances and money the same way

// The backend sends dates like "2025-09-12" with no time or time zone

// new Date would read that as midnight UTC, which is still the previous day in California, so build the date from its parts instead
export function parseDateOnly(value) {
    const [year, month, day] = value.split("-").map(Number)
    return new Date(year, month - 1, day)
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
})

// "2025-09-12" -> "Sep 12, 2025"
export function formatDate(value) {
    return value ? dateFormat.format(parseDateOnly(value)) : ""
}

// 14286 -> "14,286 km". The backend stores every distance in kilometres.
export function formatKm(value) {
    return `${Number(value).toLocaleString("en-US", { maximumFractionDigits: 1 })} km`
}

const moneyFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })

// 126 -> "$126.00"
export function formatMoney(value) {
    return moneyFormat.format(value)
}


// Today as "YYYY-MM-DD" in the rider's own time zone, the format date inputs use.
export function todayDateString() {
    const now = new Date()
    const month = String(now.getMonth() + 1).padStart(2, "0")
    const day = String(now.getDate()).padStart(2, "0")
    return `${now.getFullYear()}-${month}-${day}`
}


const monthDayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

// "2025-10-12" -> "Oct 12" (the Riding Journal shows it in capitals).
export function formatMonthDay(value) {
    return monthDayFormat.format(parseDateOnly(value))
}
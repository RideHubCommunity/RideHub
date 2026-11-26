// Suggestions for service types. The backend accepts any text, so riders can still type something that isn't on the list.
export const COMMON_SERVICES = [
    "Oil & filter change",
    "Chain clean & lube",
    "Chain inspection",
    "Chain & sprockets replacement",
    "Brake fluid replacement",
    "Brake pads replacement",
    "Tire replacement",
    "Coolant change",
    "Valve clearance check",
    "Battery replacement",
    "Annual inspection",
]

// Newest service first, the same order the backend uses.
export function sortRecords(records) {
    return [...records].sort(
        (a, b) => b.service_date.localeCompare(a.service_date) || b.id - a.id
    )
}

// Records made from a completed shop appointment carry that appointment's id.
export function isWorkshopRecord(record) {
    return record.appointment_id != null
}
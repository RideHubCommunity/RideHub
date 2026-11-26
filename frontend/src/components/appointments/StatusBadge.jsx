import { STATUS_LABELS } from "@/lib/appointments"

// Colors follow the Figma: amber pending, green approved, grey completed, red cancelled or declined.
const COLORS = {
    pending: "bg-[#2e2617] text-[#d9b26f]",
    confirmed: "bg-[#1b2a1e] text-[#8fc79a]",
    declined: "bg-[#2e181b] text-[#e0787f]",
    completed: "bg-white/10 text-[#b8b7b2]",
    cancelled: "bg-[#2e181b] text-[#e0787f]",
}

export default function StatusBadge({ status }) {
    return (
        <span
            className={`inline-block px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] ${COLORS[status]}`}
        >
            {STATUS_LABELS[status]}
        </span>
    )
}
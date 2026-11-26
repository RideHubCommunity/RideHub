import StatusBadge from "@/components/appointments/StatusBadge"
import { appointmentStart, bikeName } from "@/lib/appointments"
import { formatTime } from "@/lib/datetime"

// The colored edge tells the status at a glance: red approved, amber waiting, grey done.
const EDGE_COLORS = {
    confirmed: "border-[#a5444c]",
    pending: "border-[#d9b26f]",
    completed: "border-white/20",
}

// One appointment in a schedule day: time, service, who and which bike.
export default function ScheduleBlock({ appointment }) {
    const { rider, motorcycle, service, status } = appointment
    const start = appointmentStart(appointment)

    return (
        <li className={`border-l-2 bg-white/5 p-3 text-xs ${EDGE_COLORS[status]}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <time dateTime={start} className="text-[#a1a1a1]">
                    {formatTime(start)}
                </time>
                {status !== "confirmed" && <StatusBadge status={status} />}
            </div>
            <p className={`mt-1 text-sm font-semibold ${status === "completed" ? "text-[#a1a1a1]" : ""}`}>
                {service.name}
            </p>
            <p className="mt-0.5 text-[#a1a1a1]">
                {rider.display_name} · {bikeName(motorcycle)}
            </p>
        </li>
    )
}
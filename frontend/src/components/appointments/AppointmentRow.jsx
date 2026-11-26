import StatusBadge from "@/components/appointments/StatusBadge"
import { Button } from "@/components/ui/button"
import { appointmentStart, bikeName } from "@/lib/appointments"
import { formatDay, formatTime } from "@/lib/datetime"

// One appointment in the list: status, shop, what and which bike, when, and "View details".
export default function AppointmentRow({ appointment, onView }) {
    const { shop, service, motorcycle } = appointment
    const start = appointmentStart(appointment)
    const when = `${formatDay(start)} · ${formatTime(start)}`

    return (
        <li className="grid gap-4 border border-white/10 bg-[#151515] p-5 sm:grid-cols-[8.5rem_1fr_auto_auto] sm:items-center sm:gap-6 sm:px-8 sm:py-6">
            <div>
                <StatusBadge status={appointment.status} />
            </div>

            <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold">{shop.business_name}</h2>
                <p className="mt-1 text-sm text-[#a1a1a1]">
                    {service.name} · {bikeName(motorcycle)}
                </p>
            </div>

            <time dateTime={start} className="text-sm font-semibold sm:text-right">
                {when}
            </time>

            <Button
                variant="outline"
                onClick={() => onView(appointment)}
                className="h-11 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
            >
                View details
                {/* Every row has the same button text, so screen readers also hear which appointment it opens. */}
                <span className="sr-only">
                    : {shop.business_name}, {when}
                </span>
            </Button>
        </li>
    )
}
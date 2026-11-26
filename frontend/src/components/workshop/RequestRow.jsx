import Initials from "@/components/common/Initials"
import { Button } from "@/components/ui/button"
import { appointmentStart, bikeName } from "@/lib/appointments"
import { formatDay, formatTime } from "@/lib/datetime"

// One pending booking: who, which bike and service, when, the rider's note, and Accept / Decline.
export default function RequestRow({ request, accepting, onAccept, onDecline }) {
    const { rider, motorcycle, service } = request
    const start = appointmentStart(request)

    return (
        <li className="grid gap-4 border border-white/10 bg-[#151515] p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-6 sm:px-8 sm:py-6">
            <Initials name={rider.display_name} />

            <div className="min-w-0">
                <h2 className="text-xl font-semibold uppercase tracking-tight">{rider.display_name}</h2>
                <p className="mt-1 text-sm text-[#a1a1a1]">
                    {bikeName(motorcycle)} · {service.name}
                </p>
                <p className="mt-2 text-sm font-semibold">
                    <time dateTime={start}>
                        {formatDay(start)} · {formatTime(start)}
                    </time>
                </p>
                {request.notes && (
                    <p className="mt-2 whitespace-pre-line text-sm text-[#b8b7b2]">“{request.notes}”</p>
                )}
            </div>

            <div className="flex flex-wrap gap-2">
                <Button
                    onClick={() => onAccept(request)}
                    disabled={accepting}
                    className="h-10 rounded-none bg-[#842830] px-4 text-white hover:bg-[#9b303a]"
                >
                    {accepting ? "Accepting…" : "Accept"}
                    <span className="sr-only"> {rider.display_name}'s request</span>
                </Button>
                <Button
                    variant="outline"
                    onClick={() => onDecline(request)}
                    disabled={accepting}
                    className="h-10 rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"
                >
                    Decline
                    <span className="sr-only"> {rider.display_name}'s request</span>
                </Button>
            </div>
        </li>
    )
}
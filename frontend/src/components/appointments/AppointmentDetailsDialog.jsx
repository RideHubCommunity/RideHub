import ReviewSection from "@/components/appointments/ReviewSection"
import StatusBadge from "@/components/appointments/StatusBadge"
import FormDialog from "@/components/common/FormDialog"
import { Button } from "@/components/ui/button"
import { STATUS_HELP, appointmentStart, bikeName, isActive } from "@/lib/appointments"
import { formatDay, formatTime } from "@/lib/datetime"
import { formatKm, formatMoney } from "@/lib/format"
import { formatServicePrice } from "@/lib/shops"

const sectionTitleClass = "border-b border-white/10 pb-2 text-lg font-semibold uppercase italic tracking-tight"

// One label + value pair. `wide` makes it span both columns, for longer text.
function Detail({ label, wide = false, children }) {
    return (
        <div className={wide ? "sm:col-span-2" : undefined}>
            <dt className="text-xs uppercase tracking-[0.15em] text-[#8a8a8a]">{label}</dt>
            <dd className="mt-1 whitespace-pre-line text-sm">{children}</dd>
        </div>
    )
}

// The "View details" pop-up. Completed appointments also show the work done and the review; open ones can be cancelled.
export default function AppointmentDetailsDialog({ open, onOpenChange, appointment, onCancel }) {
    // Nothing to show until an appointment has been picked once.
    if (!appointment) return null

    const { shop, service, motorcycle, mechanic } = appointment
    const start = appointmentStart(appointment)
    const completed = appointment.status === "completed"

    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            eyebrow="Appointment"
            title={shop.business_name}
            description={`${formatDay(start)} · ${formatTime(start)}`}
        >
            <div className="grid gap-6">
                <div className="grid justify-items-start gap-2">
                    <StatusBadge status={appointment.status} />
                    <p className="text-sm text-[#b8b7b2]">{STATUS_HELP[appointment.status]}</p>
                </div>

                <dl className="grid gap-4 sm:grid-cols-2">
                    <Detail label="Service">
                        {service.name} · {formatServicePrice(service)}
                    </Detail>
                    <Detail label="Motorcycle">{bikeName(motorcycle)}</Detail>
                    <Detail label="Where">{shop.location}</Detail>
                    {mechanic && <Detail label="Mechanic">{mechanic.display_name}</Detail>}
                    {appointment.notes && (
                        <Detail label="Your notes" wide>
                            {appointment.notes}
                        </Detail>
                    )}
                </dl>

                {completed && (
                    <section aria-labelledby="work-done-title" className="grid gap-3">
                        <h3 id="work-done-title" className={sectionTitleClass}>
                            Work done
                        </h3>
                        <dl className="grid gap-4 sm:grid-cols-2">
                            <Detail label="Final cost">
                                {appointment.final_cost != null ? formatMoney(appointment.final_cost) : "Not recorded"}
                            </Detail>
                            <Detail label="Mileage at service">
                                {appointment.final_mileage != null ? formatKm(appointment.final_mileage) : "Not recorded"}
                            </Detail>
                            {appointment.completion_notes && (
                                <Detail label="Mechanic's notes" wide>
                                    {appointment.completion_notes}
                                </Detail>
                            )}
                        </dl>
                    </section>
                )}

                {completed && <ReviewSection appointment={appointment} />}

                {isActive(appointment) && (
                    <Button
                        variant="outline"
                        onClick={onCancel}
                        className="h-11 justify-self-start rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
                    >
                        Cancel appointment
                    </Button>
                )}
            </div>
        </FormDialog>
    )
}
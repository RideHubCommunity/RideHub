import StatusBadge from "@/components/appointments/StatusBadge"
import { bikeName } from "@/lib/appointments"
import { formatDate, formatKm, formatMoney } from "@/lib/format"

function Line({ label, children }) {
    return (
        <div className="border-t border-white/10 py-3">
            <dt className="text-xs text-[#8a8a8a]">{label}</dt>
            <dd className="mt-1 whitespace-pre-line text-sm">{children}</dd>
        </div>
    )
}

// One finished job, laid out like the Figma card.
export default function CompletedJobCard({ job }) {
    // The same date the rider's maintenance history shows for this job.
    const dateAndMileage = [formatDate(job.date), job.final_mileage != null && formatKm(job.final_mileage)]
        .filter(Boolean)
        .join(" · ")

    return (
        <article className="border border-white/10 bg-[#151515] p-6">
            <StatusBadge status="completed" />
            <h2 className="mt-4 text-2xl font-semibold uppercase italic tracking-tight">{job.service.name}</h2>
            <p className="mt-1 text-sm text-[#a1a1a1]">
                {job.rider.display_name} · {bikeName(job.motorcycle)}
            </p>

            <dl className="mt-4">
                <Line label="Date / mileage">{dateAndMileage}</Line>
                {job.mechanic && <Line label="Done by">{job.mechanic.display_name}</Line>}
                <Line label="Work performed">{job.completion_notes || "No notes"}</Line>
                <Line label="Total">{job.final_cost != null ? formatMoney(job.final_cost) : "Not recorded"}</Line>
            </dl>
        </article>
    )
}
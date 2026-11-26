import { Button } from "@/components/ui/button"
import { describeDue, reminderUrgency } from "@/lib/reminders"

const GROUPS = [
    { key: "overdue", title: "Overdue", tone: "text-[#e0787f]", empty: "Nothing overdue." },
    { key: "soon", title: "Due soon", tone: "text-[#d9b26f]", empty: "Nothing due soon." },
    { key: "upcoming", title: "Upcoming", tone: "text-[#a1a1a1]", empty: "No upcoming reminders." },
]

// Open reminders sorted into 3 boxes
export default function ReminderBoard({ reminders, bikesById, onRecordWork, onRemove }) {
    const grouped = { overdue: [], soon: [], upcoming: [] }
    for (const reminder of reminders) {
        const bike = bikesById.get(reminder.motorcycle_id)
        if (bike) {
            grouped[reminderUrgency(reminder, bike.mileage)].push(reminder)
        }
    }

    return (
        <div className="grid gap-4 md:grid-cols-3">
            {GROUPS.map((group) => (
                <section
                    key={group.key}
                    aria-labelledby={`reminders-${group.key}`}
                    className="border border-white/10 bg-[#111111] p-5"
                >
                    <h2
                        id={`reminders-${group.key}`}
                        className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${group.tone}`}
                    >
                        {group.title} ({grouped[group.key].length})
                    </h2>

                    {grouped[group.key].length === 0 ? (
                        <p className="mt-3 text-sm text-[#8a8a8a]">{group.empty}</p>
                    ) : (
                        <ul className="mt-2 divide-y divide-white/10">
                            {grouped[group.key].map((reminder) => {
                                const bike = bikesById.get(reminder.motorcycle_id)
                                return (
                                    <li key={reminder.id} className="py-3">
                                        <p className="font-semibold">{reminder.title}</p>
                                        <p className="text-xs text-[#8a8a8a]">
                                            {bike.year} {bike.make} {bike.model} ·{" "}
                                            {describeDue(reminder, bike.mileage)}
                                        </p>
                                        <div className="mt-3 flex flex-wrap items-center gap-4">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => onRecordWork(reminder)}
                                                className="rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                                            >
                                                Record work
                                                <span className="sr-only">: {reminder.title}</span>
                                            </Button>
                                            <button
                                                type="button"
                                                onClick={() => onRemove(reminder)}
                                                className="text-xs text-[#a1a1a1] underline-offset-4 hover:text-[#e0787f] hover:underline"
                                            >
                                                Remove<span className="sr-only"> reminder: {reminder.title}</span>
                                            </button>
                                        </div>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </section>
            ))}
        </div>
    )
}
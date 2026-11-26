import { Button } from "@/components/ui/button"
import { formatDay, formatTime, parseDateTime } from "@/lib/datetime"

const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short" })
const outlineButtonClass = "h-10 rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"

// One upcoming group ride: when, where, who organizes it, how many are going, and what you can do.
export default function GroupRideCard({
    ride,
    organizerName,
    isOrganizer,
    canJoin,
    joined,
    busy,
    onJoin,
    onLeave,
    onEdit,
    onDelete,
    highlighted,
}) {
    const start = parseDateTime(ride.start_time)
    const full = ride.max_riders != null && ride.participant_count >= ride.max_riders
    const riders =
        ride.max_riders != null
            ? `${ride.participant_count} of ${ride.max_riders} spots taken`
            : `${ride.participant_count} rider${ride.participant_count === 1 ? "" : "s"} going`

    return (
        <article
            id={`ride-${ride.id}`}
            aria-labelledby={`ride-${ride.id}-title`}
            className={`grid gap-5 border bg-[#111111] p-5 sm:grid-cols-[auto_1fr] ${
                highlighted ? "border-[#a5444c]" : "border-white/10"
            }`}
        >
            <span
                aria-hidden="true"
                className="grid h-20 w-16 place-content-center border border-white/10 text-center"
            >
                <span className="text-2xl font-semibold">{start.getDate()}</span>
                <span className="text-xs uppercase text-[#8a8a8a]">{monthFormat.format(start)}</span>
            </span>

            <div className="grid min-w-0 gap-3">
                <div>
                    <h2 id={`ride-${ride.id}-title`} className="text-xl font-semibold">
                        {ride.title}
                    </h2>
                    <p className="text-xs text-[#8a8a8a]">
                        {isOrganizer ? "You're organizing this ride" : `Organized by ${organizerName}`}
                    </p>
                </div>

                <dl className="grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                        <dt className="text-xs text-[#8a8a8a]">When</dt>
                        <dd>
                            <time dateTime={ride.start_time}>
                                {formatDay(ride.start_time)}, {formatTime(ride.start_time)}
                            </time>
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-[#8a8a8a]">Meeting point</dt>
                        <dd>{ride.location}</dd>
                    </div>
                    <div>
                        <dt className="text-xs text-[#8a8a8a]">Riders</dt>
                        <dd>
                            {riders}
                            {full && <span className="ml-2 text-xs font-semibold uppercase text-[#e0787f]">Full</span>}
                        </dd>
                    </div>
                </dl>

                {ride.description && <p className="whitespace-pre-line text-sm text-[#b8b7b2]">{ride.description}</p>}

                <div className="flex flex-wrap gap-2">
                    {canJoin &&
                        (joined ? (
                            <Button variant="outline" disabled={busy} onClick={() => onLeave(ride)} className={outlineButtonClass}>
                                {busy ? "Leaving…" : "Leave ride"}
                            </Button>
                        ) : (
                            <Button
                                disabled={busy || full}
                                onClick={() => onJoin(ride)}
                                className="h-10 rounded-none bg-[#842830] px-4 text-white hover:bg-[#9b303a]"
                            >
                                {busy ? "Joining…" : full ? "Ride is full" : "Join ride"}
                            </Button>
                        ))}
                    {isOrganizer && (
                        <>
                            <Button variant="outline" onClick={() => onEdit(ride)} className={outlineButtonClass}>
                                Edit ride
                            </Button>
                            <Button variant="outline" onClick={() => onDelete(ride)} className={outlineButtonClass}>
                                Cancel ride
                            </Button>
                        </>
                    )}
                </div>
            </div>
        </article>
    )
}
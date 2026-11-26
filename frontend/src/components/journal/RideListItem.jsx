import { Link } from "react-router-dom"

import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"
import { Button } from "@/components/ui/button"
import { formatKm, formatMonthDay } from "@/lib/format"

// One ride in the Riding Journal list: date, the bike's photo, then the details.
export default function RideListItem({ ride, motorcycle }) {
    return (
        <li className="grid gap-4 border-t border-white/10 py-6 sm:grid-cols-[4.5rem_12rem_1fr]">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#a1a1a1]">
                {formatMonthDay(ride.ride_date)}
            </p>

            {/* Rides have no photos of their own, so show the bike that was ridden. */}
            {motorcycle ? (
                <MotorcyclePhoto motorcycle={motorcycle} decorative className="aspect-[4/3]" />
            ) : (
                <div aria-hidden="true" className="hidden sm:block" />
            )}

            <div className="flex flex-col gap-3">
                <h3 className="text-xl font-semibold">{ride.title}</h3>

                <dl>
                    {/* flex-col-reverse shows the number above its label, but screen
                        readers still hear the label first. */}
                    <div className="flex flex-col-reverse">
                        <dt className="text-xs text-[#8a8a8a]">Distance</dt>
                        <dd className="text-lg font-semibold">{formatKm(ride.distance)}</dd>
                    </div>
                </dl>

                {ride.notes && <p className="line-clamp-2 text-sm text-[#b8b7b2]">{ride.notes}</p>}

                <div className="mt-auto flex flex-wrap items-center gap-4">
                    {motorcycle && (
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8a8a8a]">
                            {motorcycle.make} {motorcycle.model}
                        </p>
                    )}
                    <Button
                        asChild
                        variant="outline"
                        className="rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                    >
                        <Link to={`/rider/journal/${ride.id}`}>
                            View Ride<span className="sr-only">: {ride.title}</span>
                        </Link>
                    </Button>
                </div>
            </div>
        </li>
    )
}
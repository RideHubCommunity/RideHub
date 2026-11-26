import { Link } from "react-router-dom"

import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"
import { Button } from "@/components/ui/button"

export default function MotorcycleCard({ motorcycle }) {
    const { id, make, model, year, mileage } = motorcycle

    return (
        <article className="grid h-full border border-white/10 bg-[#111111] sm:grid-cols-2">
            <MotorcyclePhoto motorcycle={motorcycle} className="aspect-[4/3] sm:aspect-auto sm:min-h-64" />

            <div className="flex flex-col p-6">
                <p className="text-xs font-semibold tracking-[0.2em] text-[#a1a1a1]">{year}</p>
                <h2 className="mt-2 text-2xl font-semibold">
                    {make} {model}
                </h2>

                <dl className="mt-6 border-t border-white/10 pt-4">
                    <dt className="text-xs text-[#8a8a8a]">Current mileage</dt>
                    {/* The backend stores distances in kilometres. */}
                    <dd className="mt-1 text-sm">{mileage.toLocaleString()} km</dd>
                </dl>

                <Button
                    asChild
                    variant="outline"
                    className="mt-6 self-start rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white sm:mt-auto"
                >
                    <Link to={`/rider/garage/${id}`}>
                        View Motorcycle
                        {/* Without this, every card's link would just say "View Motorcycle". */}
                        <span className="sr-only">
                            : {year} {make} {model}
                        </span>
                    </Link>
                </Button>
            </div>
        </article>
    )
}
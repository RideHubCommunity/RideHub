import { CalendarDays, MessageSquare, Wrench } from "lucide-react"
import { useEffect, useState } from "react"

import { useNavigate } from "react-router-dom"
import { useAuth } from "@/auth/authContext"
import { api, getErrorMessage } from "@/api/client"
import RemotePhoto from "@/components/common/RemotePhoto"
import Rating from "@/components/mechanics/Rating"
import { Button } from "@/components/ui/button"
import { DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatDay, formatTime } from "@/lib/datetime"
import { formatServicePrice, splitList } from "@/lib/shops"

const sectionTitleClass = "border-b border-white/10 pb-2 text-lg font-semibold uppercase italic tracking-tight"

// Services and the latest reviews load when the profile opens.
export default function ShopProfile({ shop, showBook, onBook }) {
    const [details, setDetails] = useState(null)

    useEffect(() => {
        let cancelled = false

        Promise.all([
            api.get(`/shops/${shop.id}/services`),
            api.get(`/shops/${shop.id}/reviews`, { params: { limit: 3 } }),
        ])
            .then(([services, reviews]) => {
                if (!cancelled) setDetails({ services: services.data, reviews: reviews.data })
            })
            .catch((error) => {
                if (!cancelled) setDetails({ error: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [shop.id])

    const { user } = useAuth()
    const navigate = useNavigate()

    // Opens Messages with this shop. Visitors log in first and come back to Find a Mechanic.
    function messageShop() {
        if (!user) {
            navigate("/login", { state: { from: "/mechanics" } })
            return
        }
        navigate("/messages", {
            state: { recipient: { id: shop.user_id, role: "shop", display_name: shop.business_name } },
        })
    }

    const brands = splitList(shop.supported_brands)
    const nextSlot = shop.slots[0]

    return (
        <div className="grid md:grid-cols-[2fr_3fr]">
            <RemotePhoto
                src={shop.image_url}
                alt={`${shop.business_name} workshop`}
                Fallback={Wrench}
                className="aspect-[4/3] md:aspect-auto"
            />

            <div className="grid content-start gap-5 p-6 sm:p-8">
                <div>
                    {shop.is_verified && (
                        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                            Verified motorcycle specialist
                        </p>
                    )}
                    <DialogTitle className="mt-1 text-3xl font-semibold uppercase italic tracking-tight">
                        {shop.business_name}
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-[#a1a1a1]">
                        {[shop.location, shop.business_hours].filter(Boolean).join(" · ")}
                    </DialogDescription>
                </div>

                <Rating value={shop.average_rating} count={shop.review_count} />

                {shop.description && <p className="text-sm text-[#b8b7b2]">{shop.description}</p>}

                {brands.length > 0 && (
                    <ul aria-label="Brands they work on" className="flex flex-wrap gap-1.5">
                        {brands.map((brand) => (
                            <li
                                key={brand}
                                className="bg-white/5 px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-[#b8b7b2]"
                            >
                                {brand}
                            </li>
                        ))}
                    </ul>
                )}

                {shop.phone && (
                    <p className="text-sm">
                        <span className="text-[#8a8a8a]">Phone: </span>
                        <a href={`tel:${shop.phone}`} className="underline underline-offset-4">
                            {shop.phone}
                        </a>
                    </p>
                )}

                <section aria-labelledby="shop-services-title">
                    <h3 id="shop-services-title" className={sectionTitleClass}>
                        Services & pricing
                    </h3>
                    {!details ? (
                        <p role="status" className="mt-3 text-sm text-[#a1a1a1]">
                            Loading services…
                        </p>
                    ) : details.error ? (
                        <p role="alert" className="mt-3 text-sm text-[#e0787f]">
                            {details.error}
                        </p>
                    ) : details.services.length === 0 ? (
                        <p className="mt-3 text-sm text-[#8a8a8a]">No services listed yet.</p>
                    ) : (
                        <ul className="divide-y divide-white/10">
                            {details.services.map((service) => (
                                <li key={service.id} className="flex justify-between gap-4 py-2.5 text-sm">
                                    <span>{service.name}</span>
                                    <span className="shrink-0 font-semibold">{formatServicePrice(service)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <div className="flex items-center gap-3 bg-white/5 p-3 text-sm">
                    <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                    <div>
                        <p className="font-semibold">Next available</p>
                        <p className="text-xs text-[#a1a1a1]">
                            {nextSlot
                                ? `${formatDay(nextSlot.start_time)} · ${formatTime(nextSlot.start_time)}`
                                : "No open times right now"}
                        </p>
                    </div>
                </div>

                {/* The Figma shows "previous work" photos; the backend has reviews instead. */}
                {details?.reviews?.length > 0 && (
                    <section aria-labelledby="shop-reviews-title">
                        <h3 id="shop-reviews-title" className={sectionTitleClass}>
                            Recent reviews
                        </h3>
                        <ul className="divide-y divide-white/10">
                            {details.reviews.map((review) => (
                                <li key={review.id} className="py-3 text-sm">
                                    <p className="font-semibold">
                                        {review.rider.display_name}
                                        <span className="font-normal text-[#a1a1a1]"> · {review.rating}/5</span>
                                    </p>
                                    {review.comment && <p className="mt-1 text-[#b8b7b2]">{review.comment}</p>}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

<div className="grid gap-3 sm:grid-cols-2">
                    {showBook && (
                        <Button
                            onClick={onBook}
                            disabled={!nextSlot}
                            className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
                        >
                            Book an appointment
                        </Button>
                    )}
                    {user?.id !== shop.user_id && (
                        <Button
                            variant="outline"
                            onClick={messageShop}
                            className="h-12 rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                        >
                            <MessageSquare aria-hidden="true" />
                            Message shop
                        </Button>
                    )}
                </div>
            </div>
        </div>
    )
}
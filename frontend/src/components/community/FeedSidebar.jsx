import { ImageOff, Wrench } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api } from "@/api/client"
import RemotePhoto from "@/components/common/RemotePhoto"
import Rating from "@/components/mechanics/Rating"
import { Button } from "@/components/ui/button"
import { formatDay, formatTime, parseDateTime } from "@/lib/datetime"
import { formatMoney } from "@/lib/format"

const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short" })

function Widget({ title, children }) {
    return (
        <section className="border border-white/10 bg-[#111111] p-5">
            <h2 className="border-b border-white/10 pb-3 text-lg font-semibold uppercase italic tracking-tight">{title}</h2>
            <div className="pt-4">{children}</div>
        </section>
    )
}

// The shop with the best rating, among shops that have reviews.
function topRated(shops) {
    return shops.filter((shop) => shop.review_count > 0).sort((a, b) => b.average_rating - a.average_rating)[0]
}

// Small extras beside the feed. Each one loads on its own, and one that fails is left out instead of breaking the page.
export default function FeedSidebar({ onShowRide, onShowPost }) {
    const [data, setData] = useState(null)

    useEffect(() => {
        let cancelled = false

        Promise.allSettled([
            api.get("/rides", { params: { limit: 3 } }),
            api.get("/posts", { params: { sort: "popular", limit: 3 } }),
            api.get("/shops", { params: { limit: 100 } }),
            api.get("/marketplace", { params: { limit: 1 } }),
        ]).then(([rides, popular, shops, listings]) => {
            const value = (result) => (result.status === "fulfilled" ? result.value.data : null)
            if (!cancelled) {
                setData({
                    rides: value(rides),
                    popular: value(popular),
                    shop: value(shops) && topRated(value(shops)),
                    listing: value(listings)?.[0],
                })
            }
        })

        return () => {
            cancelled = true
        }
    }, [])

    if (!data) {
        return (
            <p role="status" className="text-sm text-[#a1a1a1]">
                Loading…
            </p>
        )
    }

    const { rides, popular, shop, listing } = data

    return (
        <div className="grid content-start gap-5">
            {rides && (
                <Widget title="Upcoming rides">
                    {rides.length === 0 ? (
                        <p className="text-sm text-[#8a8a8a]">No group rides planned yet.</p>
                    ) : (
                        <ul className="grid gap-4">
                            {rides.map((ride) => {
                                const start = parseDateTime(ride.start_time)
                                return (
                                    <li key={ride.id}>
                                        {/* Buttons may only hold inline content, so the lines are spans shown as blocks. */}
                                        <button
                                            type="button"
                                            onClick={() => onShowRide(ride.id)}
                                            className="group flex w-full gap-3 text-left"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="grid w-12 shrink-0 place-content-center border border-white/10 py-1 text-center"
                                            >
                                                <span className="text-sm font-semibold">{start.getDate()}</span>
                                                <span className="text-[10px] uppercase text-[#8a8a8a]">
                                                    {monthFormat.format(start)}
                                                </span>
                                            </span>
                                            <span className="block min-w-0 text-xs text-[#a1a1a1]">
                                                <span className="block text-sm font-semibold text-[#e8e5dc] underline-offset-4 group-hover:underline">
                                                    {ride.title}
                                                </span>
                                                <span className="block">
                                                    {ride.location} | {ride.participant_count} rider
                                                    {ride.participant_count === 1 ? "" : "s"}
                                                </span>
                                                <time dateTime={ride.start_time} className="block">
                                                    {formatDay(ride.start_time)}, {formatTime(ride.start_time)}
                                                </time>
                                            </span>
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </Widget>
            )}

            {popular?.length > 0 && (
                <Widget title="Popular discussions">
                    <ol className="grid gap-3">
                        {popular.map((post, index) => (
                            <li key={post.id} className="border-b border-white/10 pb-3 last:border-0 last:pb-0">
                                <button
                                    type="button"
                                    onClick={() => onShowPost(post.id)}
                                    className="group flex w-full gap-3 text-left"
                                >
                                    <span aria-hidden="true" className="text-xl font-light text-[#6f6f6f]">
                                        {String(index + 1).padStart(2, "0")}
                                    </span>
                                    <span className="block min-w-0">
                                        <span className="line-clamp-2 text-sm font-semibold underline-offset-4 group-hover:underline">
                                            {post.content}
                                        </span>
                                        <span className="mt-0.5 block text-xs text-[#8a8a8a]">
                                            {post.author.display_name} | {post.comment_count} comment
                                            {post.comment_count === 1 ? "" : "s"}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ol>
                </Widget>
            )}

            {shop && (
                <Widget title="Top rated mechanic">
                    <div className="grid gap-4">
                        <div className="flex items-center gap-3">
                            <span
                                aria-hidden="true"
                                className="grid size-10 shrink-0 place-items-center rounded-full bg-[#842830]"
                            >
                                <Wrench className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold">{shop.business_name}</p>
                                <p className="text-xs text-[#8a8a8a]">{shop.location}</p>
                            </div>
                        </div>
                        <Rating value={shop.average_rating} count={shop.review_count} />
                        <Button
                            asChild
                            variant="outline"
                            className="h-10 rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                        >
                            <Link to="/mechanics">Find a Mechanic</Link>
                        </Button>
                    </div>
                </Widget>
            )}

            {listing && (
                <Widget title="Fresh in marketplace">
                    <Link to="/marketplace" className="flex items-center gap-3 hover:opacity-90">
                        <div className="size-16 shrink-0 bg-black">
                            <RemotePhoto src={listing.photo_url} alt="" Fallback={ImageOff} className="size-full" />
                        </div>
                        <div className="min-w-0">
                            <p className="line-clamp-2 text-sm font-semibold">{listing.title}</p>
                            <p className="mt-1 font-semibold">{formatMoney(listing.price)}</p>
                        </div>
                    </Link>
                </Widget>
            )}
        </div>
    )
}
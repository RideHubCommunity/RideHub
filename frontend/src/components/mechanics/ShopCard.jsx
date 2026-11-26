import { Check, Wrench } from "lucide-react"

import RemotePhoto from "@/components/common/RemotePhoto"
import Rating from "@/components/mechanics/Rating"
import { Button } from "@/components/ui/button"
import { formatDay } from "@/lib/datetime"
import { splitList } from "@/lib/shops"

// One shop in the Find a Mechanic grid. `showBook` is false for shop accounts, because only riders can book.
export default function ShopCard({ shop, showBook, onViewProfile, onBook }) {
    const brands = splitList(shop.supported_brands)
    const nextSlot = shop.slots[0]

    return (
        <article className="flex h-full flex-col border border-white/10 bg-[#111111]">
            <div className="relative">
                <RemotePhoto src={shop.image_url} alt="" Fallback={Wrench} className="aspect-[16/10]" />
                {shop.is_verified && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 bg-black/80 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.15em]">
                        <Check aria-hidden="true" className="size-3" />
                        Verified
                    </span>
                )}
            </div>

            <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                    <h2 className="text-xl font-semibold">{shop.business_name}</h2>
                    <Rating value={shop.average_rating} count={shop.review_count} />
                </div>
                <p className="mt-1 text-xs text-[#8a8a8a]">{shop.location}</p>

                {brands.length > 0 && (
                    <ul aria-label="Brands they work on" className="mt-3 flex flex-wrap gap-1.5">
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

                <dl className="mt-4 border-t border-white/10 pt-3 text-xs">
                    <dt className="text-[#8a8a8a]">Next available</dt>
                    <dd className="mt-0.5 font-semibold">
                        {nextSlot ? formatDay(nextSlot.start_time) : "No open times"}
                    </dd>
                </dl>

                <div className={`mt-auto grid gap-2 pt-4 ${showBook ? "grid-cols-2" : ""}`}>
                    <Button
                        variant="outline"
                        onClick={onViewProfile}
                        className="h-10 rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                    >
                        View profile<span className="sr-only">: {shop.business_name}</span>
                    </Button>
                    {showBook && (
                        <Button
                            onClick={onBook}
                            className="h-10 rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
                        >
                            Book<span className="sr-only"> {shop.business_name}</span>
                        </Button>
                    )}
                </div>
            </div>
        </article>
    )
}
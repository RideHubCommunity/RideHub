import { ImageOff } from "lucide-react"

import RemotePhoto from "@/components/common/RemotePhoto"
import { formatMoney } from "@/lib/format"

// A listing as one wide row, for Saved Items and My Listings

// The Active/Sold label shows when `showStatus` is on, and always for sold listings.
export default function ListingRow({ listing, details, showStatus = false, children }) {
    const sold = listing.status === "sold"

    return (
        <li className="flex flex-wrap items-center gap-4 border border-white/10 bg-[#111111] p-3 sm:gap-6 sm:pr-5">
            <div className="h-20 w-28 shrink-0 bg-black">
                <RemotePhoto src={listing.photo_url} alt="" Fallback={ImageOff} className="size-full" />
            </div>

            <div className="min-w-0 flex-1">
                {(showStatus || sold) && (
                    <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.15em] ${
                            sold ? "bg-white/10 text-[#a1a1a1]" : "bg-[#1b2a1e] text-[#8fc79a]"
                        }`}
                    >
                        {sold ? "Sold" : "Active"}
                    </span>
                )}
                <h2 className="mt-1 truncate text-lg font-semibold">{listing.title}</h2>
                <p className="truncate text-xs text-[#8a8a8a]">{details}</p>
            </div>

            <p className="text-lg font-semibold">{formatMoney(listing.price)}</p>
            <div className="flex flex-wrap gap-2">{children}</div>
        </li>
    )
}
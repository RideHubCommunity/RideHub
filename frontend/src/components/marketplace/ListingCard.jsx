import { Bookmark, ImageOff } from "lucide-react"

import RemotePhoto from "@/components/common/RemotePhoto"
import { formatMoney } from "@/lib/format"
import { conditionLabel } from "@/lib/marketplace"

// One listing in the marketplace grid

//The title button covers the whole card (its ::after box), so clicking anywhere opens the details 
export default function ListingCard({ listing, showSave, saved, saving, onOpen, onToggleSave }) {
    return (
        <article className="relative flex flex-col border border-white/10 bg-[#111111] hover:border-white/25">
            <div className="relative aspect-[4/3] bg-black">
                <RemotePhoto src={listing.photo_url} alt="" Fallback={ImageOff} className="size-full" />
                <span className="absolute bottom-3 left-3 bg-black/80 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.15em]">
                    {conditionLabel(listing.condition)}
                </span>
                {showSave && (
                    <button
                        type="button"
                        onClick={() => onToggleSave(listing)}
                        disabled={saving}
                        aria-pressed={saved}
                        aria-label={saved ? `Remove ${listing.title} from saved items` : `Save ${listing.title}`}
                        className="absolute right-3 top-3 z-10 grid size-9 place-items-center bg-black/80 hover:bg-black disabled:opacity-50"
                    >
                        <Bookmark aria-hidden="true" className={`size-4 ${saved ? "fill-[#e8e5dc]" : ""}`} />
                    </button>
                )}
            </div>

            <div className="flex flex-1 flex-col gap-1 p-4">
                <p className="truncate text-[10px] uppercase tracking-[0.15em] text-[#8a8a8a]">
                    {listing.compatibility || listing.category}
                </p>
                <h2>
                    <button
                        type="button"
                        onClick={() => onOpen(listing)}
                        className="text-left text-lg font-semibold after:absolute after:inset-0 focus-visible:underline"
                    >
                        {listing.title}
                    </button>
                </h2>
                <p className="text-xl font-semibold">{formatMoney(listing.price)}</p>
                <p className="mt-auto flex justify-between gap-3 border-t border-white/10 pt-3 text-xs text-[#8a8a8a]">
                    <span className="truncate">{listing.seller.display_name}</span>
                    <span className="truncate">{listing.location}</span>
                </p>
            </div>
        </article>
    )
}
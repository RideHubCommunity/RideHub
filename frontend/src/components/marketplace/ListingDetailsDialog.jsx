import { Bookmark, ImageOff, MessageSquare } from "lucide-react"
import { Link } from "react-router-dom"

import RemotePhoto from "@/components/common/RemotePhoto"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatMoney } from "@/lib/format"
import { conditionLabel } from "@/lib/marketplace"
import { timeAgo } from "@/lib/timeAgo"

function Row({ label, children }) {
    return (
        <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-[#8a8a8a]">{label}</dt>
            <dd className="text-right">{children}</dd>
        </div>
    )
}

// The listing pop-up: photo, price, details, and Save / Message seller.
export default function ListingDetailsDialog({
    open,
    onOpenChange,
    listing,
    isOwn,
    canManage,
    saved,
    saving,
    onToggleSave,
    onMessage,
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none bg-[#141414] p-0 text-[#e8e5dc] ring-white/10 sm:max-w-4xl">
                {listing && (
                    <div className="grid md:grid-cols-2">
                        <div className="aspect-[4/3] bg-black md:aspect-auto md:min-h-96">
                            <RemotePhoto
                                src={listing.photo_url}
                                alt={`Photo of ${listing.title}`}
                                Fallback={ImageOff}
                                className="size-full"
                            />
                        </div>

                        <div className="grid content-start gap-5 p-6 sm:p-8">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                                    {conditionLabel(listing.condition)} condition
                                </p>
                                <DialogTitle className="mt-1 text-3xl font-semibold uppercase italic tracking-tight">
                                    {listing.title}
                                </DialogTitle>
                            </div>

                            <p className="text-3xl font-semibold">{formatMoney(listing.price)}</p>

                            <DialogDescription className="whitespace-pre-line text-sm text-[#b8b7b2]">
                                {listing.description || "The seller didn't add a description."}
                            </DialogDescription>

                            <dl className="divide-y divide-white/10 border-y border-white/10 text-sm">
                                <Row label="Category">{listing.category}</Row>
                                {listing.compatibility && <Row label="Compatible with">{listing.compatibility}</Row>}
                                <Row label="Location">{listing.location}</Row>
                                <Row label="Seller">{listing.seller.display_name}</Row>
                                <Row label="Listed">{timeAgo(listing.created_at)}</Row>
                            </dl>

                            {isOwn ? (
                                <p className="text-sm text-[#b8b7b2]">
                                    This is your listing.{" "}
                                    {canManage && (
                                        <Link to="/my-listings" className="underline underline-offset-4">
                                            Manage it in My Listings
                                        </Link>
                                    )}
                                </p>
                            ) : (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Button
                                        variant="outline"
                                        onClick={() => onToggleSave(listing)}
                                        disabled={saving}
                                        aria-pressed={saved}
                                        className="h-12 rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                                    >
                                        <Bookmark aria-hidden="true" className={saved ? "fill-[#e8e5dc]" : ""} />
                                        {saved ? "Saved" : "Save listing"}
                                    </Button>
                                    <Button
                                        onClick={() => onMessage(listing)}
                                        className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a]"
                                    >
                                        <MessageSquare aria-hidden="true" />
                                        Message seller
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
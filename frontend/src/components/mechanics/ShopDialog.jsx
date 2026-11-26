import BookingPanel from "@/components/mechanics/BookingPanel"
import ShopProfile from "@/components/mechanics/ShopProfile"
import { Dialog, DialogContent } from "@/components/ui/dialog"

// One pop-up with two views
export default function ShopDialog({ open, onOpenChange, shop, view, onViewChange, showBook, onBook, onBooked }) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none bg-[#141414] p-0 text-[#e8e5dc] ring-white/10 sm:max-w-4xl">
                {shop &&
                    (view === "booking" ? (
                        <BookingPanel shop={shop} onBack={() => onViewChange("profile")} onBooked={onBooked} />
                    ) : (
                        <ShopProfile shop={shop} showBook={showBook} onBook={onBook} />
                    ))}
            </DialogContent>
        </Dialog>
    )
}
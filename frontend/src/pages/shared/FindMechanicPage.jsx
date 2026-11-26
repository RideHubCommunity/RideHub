import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { useAuth } from "@/auth/authContext"
import ShopCard from "@/components/mechanics/ShopCard"
import ShopDialog from "@/components/mechanics/ShopDialog"
import ShopFilters from "@/components/mechanics/ShopFilters"
import ShopSearchBar from "@/components/mechanics/ShopSearchBar"
import { Button } from "@/components/ui/button"
import { localDateKey } from "@/lib/datetime"
import { EMPTY_SHOP_FILTERS, matchesShopSearch } from "@/lib/shops"

// Location, service and rating are filtered by the backend


// Each shop's open slots are loaded too, for "Next available" and the date filter.
async function loadShops({ location, service, rating }) {
    const params = {}
    if (location.trim()) params.location = location.trim()
    if (service.trim()) params.service = service.trim()
    if (rating) params.rating = rating

    const shops = await fetchAllPages("/shops", params)
    const slotLists = await Promise.all(shops.map((shop) => api.get(`/shops/${shop.id}/availability`)))
    return shops.map((shop, index) => ({ ...shop, slots: slotLists[index].data }))
}

// The date filter uses the user's own calendar day
function hasSlotOn(shop, dateKey) {
    return !dateKey || shop.slots.some((slot) => localDateKey(slot.start_time) === dateKey)
}

export default function FindMechanicPage() {
    const { user } = useAuth()
    const navigate = useNavigate()

    // `draft` follows the filter inputs; `applied` changes only on "Apply filters".
    const [draft, setDraft] = useState(EMPTY_SHOP_FILTERS)
    const [applied, setApplied] = useState(EMPTY_SHOP_FILTERS)
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [dialog, setDialog] = useState({ open: false, shop: null, view: "profile" })
    const [notice, setNotice] = useState(null)

    // Riders and visitors see "Book"; shop accounts can't book appointments.
    const showBook = user?.role !== "shop"

    // Only the filters the backend handles trigger a new request.
    useEffect(() => {
        let cancelled = false

        loadShops({ location: applied.location, service: applied.service, rating: applied.rating })
            .then((shops) => {
                if (!cancelled) setState({ status: "ready", shops })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [applied.location, applied.service, applied.rating, reloadKey])

    function clearFilters() {
        setDraft(EMPTY_SHOP_FILTERS)
        setApplied(EMPTY_SHOP_FILTERS)
    }

    function openShop(shop, view) {
        setDialog({ open: true, shop, view })
    }

    // Visitors log in first and come back here afterwards.
    function startBooking(shop) {
        if (!user) {
            navigate("/login", { state: { from: "/mechanics" } })
            return
        }
        openShop(shop, "booking")
    }

    function handleBooked() {
        const shopName = dialog.shop.business_name
        setDialog((current) => ({ ...current, open: false }))
        setNotice(`Your request was sent to ${shopName}.`)
        // Reload so "Next available" no longer shows the time that was just taken.
        setReloadKey((key) => key + 1)
    }

    let results
    if (state.status === "loading") {
        results = (
            <p role="status" className="text-[#a1a1a1]">
                Loading shops…
            </p>
        )
    } else if (state.status === "error") {
        results = (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button
                    variant="outline"
                    className="mt-4 rounded-none"
                    onClick={() => {
                        setState({ status: "loading" })
                        setReloadKey((key) => key + 1)
                    }}
                >
                    Try again
                </Button>
            </div>
        )
    } else {
        const visibleShops = state.shops.filter(
            (shop) => matchesShopSearch(shop, applied.search) && hasSlotOn(shop, applied.date)
        )

        results = (
            <section aria-labelledby="shop-results-title" className="grid gap-4">
                <h2 id="shop-results-title" className="text-sm text-[#a1a1a1]">
                    {visibleShops.length} {visibleShops.length === 1 ? "shop" : "shops"}
                </h2>
                {visibleShops.length === 0 ? (
                    <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#8a8a8a]">
                        No shops match these filters.
                    </p>
                ) : (
                    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                        {visibleShops.map((shop) => (
                            <li key={shop.id}>
                                <ShopCard
                                    shop={shop}
                                    showBook={showBook}
                                    onViewProfile={() => openShop(shop, "profile")}
                                    onBook={() => startBooking(shop)}
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        )
    }

    return (
        <div className="mx-auto grid w-full max-w-[1400px] gap-8">
            {/* Title on the left, the search bar on the right, like the Figma. */}
            <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Trusted hands, close to home
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        Find a Mechanic
                    </h1>
                    <p className="mt-2 text-sm text-[#b8b7b2]">
                        Compare motorcycle shops, see what they offer, and request a time that works.
                    </p>
                </div>
                <ShopSearchBar values={draft} onChange={setDraft} onApply={() => setApplied(draft)} />
            </div>

            {notice && (
                <p role="status" className="border-l-2 border-[#a5444c] bg-white/5 px-4 py-3 text-sm">
                    {notice}{" "}
                    <Link to="/rider/appointments" className="underline underline-offset-4">
                        See your appointments
                    </Link>
                </p>
            )}

            <ShopFilters
                values={draft}
                onChange={setDraft}
                onApply={() => setApplied(draft)}
                onClear={clearFilters}
            />

            {results}

            <ShopDialog
                open={dialog.open}
                onOpenChange={(open) => {
                    if (!open) setDialog((current) => ({ ...current, open: false }))
                }}
                shop={dialog.shop}
                view={dialog.view}
                onViewChange={(view) => setDialog((current) => ({ ...current, view }))}
                showBook={showBook}
                onBook={() => startBooking(dialog.shop)}
                onBooked={handleBooked}
            />
        </div>
    )
}
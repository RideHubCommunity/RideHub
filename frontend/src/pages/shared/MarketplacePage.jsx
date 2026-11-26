import { Plus, Search } from "lucide-react"
import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { useAuth } from "@/auth/authContext"
import SelectField from "@/components/forms/SelectField"
import ListingCard from "@/components/marketplace/ListingCard"
import ListingDetailsDialog from "@/components/marketplace/ListingDetailsDialog"
import ListingFormDialog from "@/components/marketplace/ListingFormDialog"
import { Button } from "@/components/ui/button"
import {
    CONDITIONS,
    EMPTY_MARKET_FILTERS,
    PRICE_RANGES,
    SORTS,
    isUnfiltered,
    toListingParams,
} from "@/lib/marketplace"

const tabClass = (active) =>
    `-mb-px shrink-0 border-b-2 px-4 py-3 text-sm font-semibold ${
        active ? "border-[#a5444c] text-[#e8e5dc]" : "border-transparent text-[#8a8a8a] hover:text-[#e8e5dc]"
    }`

export default function MarketplacePage() {
    const { user } = useAuth()
    const navigate = useNavigate()
    const userId = user?.id ?? null

    // `draftSearch` follows the search box; the rest of `applied` changes as soon as a filter does.
    const [draftSearch, setDraftSearch] = useState("")
    const [applied, setApplied] = useState(EMPTY_MARKET_FILTERS)
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [categories, setCategories] = useState([])
    const [savedIds, setSavedIds] = useState(() => new Set())
    const [savingId, setSavingId] = useState(null)
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")

    // Which pop-up is showing ("details" or "sell") and for which listing.
    const [dialog, setDialog] = useState({ type: null, open: false })

    // The backend does the searching, filtering and sorting.
    useEffect(() => {
        let cancelled = false

        fetchAllPages("/marketplace", toListingParams(applied))
            .then((listings) => {
                if (cancelled) return
                // Sold listings stay in the backend for their sellers; buyers only see what's for sale.
                const forSale = listings.filter((listing) => listing.status === "active")
                setState({ status: "ready", listings: forSale })
                // Only an unfiltered list has every category, so the tabs come from that one.
                if (isUnfiltered(applied)) {
                    setCategories([...new Set(forSale.map((listing) => listing.category))].sort())
                }
            })
            .catch((err) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(err) })
            })

        return () => {
            cancelled = true
        }
    }, [applied, reloadKey])

    // Members' bookmarks, so saved listings show as saved.
    useEffect(() => {
        if (userId == null) return
        let cancelled = false

        api.get("/marketplace/saved")
            .then((response) => {
                if (!cancelled) setSavedIds(new Set(response.data.map((listing) => listing.id)))
            })
            .catch(() => {
                // The bookmarks just start empty; saving still works.
            })

        return () => {
            cancelled = true
        }
    }, [userId])

    function applyFilters(changes) {
        setState({ status: "loading" })
        setApplied((current) => ({ ...current, ...changes }))
    }

    function handleSearch(event) {
        event.preventDefault()
        applyFilters({ search: draftSearch })
    }

    function clearSearch() {
        setDraftSearch("")
        applyFilters({ search: "" })
    }

    function openDialog(type, listing) {
        setDialog({ type, open: true, listing })
    }

    function dialogProps(type) {
        return {
            open: dialog.open && dialog.type === type,
            onOpenChange: (open) => {
                if (!open) setDialog((current) => ({ ...current, open: false }))
            },
        }
    }

    // Visitors are sent to log in first, and come back here afterwards.
    function requireLogin() {
        if (user) return true
        navigate("/login", { state: { from: "/marketplace" } })
        return false
    }

    function markSaved(listingId, isSaved) {
        setSavedIds((current) => {
            const next = new Set(current)
            if (isSaved) next.add(listingId)
            else next.delete(listingId)
            return next
        })
    }

    async function toggleSave(listing) {
        if (!requireLogin()) return

        const wasSaved = savedIds.has(listing.id)
        setSavingId(listing.id)
        setNotice("")
        setError("")

        try {
            if (wasSaved) await api.delete(`/marketplace/${listing.id}/save`)
            else await api.post(`/marketplace/${listing.id}/save`)

            markSaved(listing.id, !wasSaved)
            setNotice(wasSaved ? `Removed "${listing.title}" from your saved items.` : `Saved "${listing.title}".`)
        } catch (err) {
            const status = err.response?.status
            // 409: it was saved already (in another tab, say). 404 when removing: it wasn't saved.
            if (!wasSaved && status === 409) markSaved(listing.id, true)
            else if (wasSaved && status === 404) markSaved(listing.id, false)
            else setError(getErrorMessage(err))
        } finally {
            setSavingId(null)
        }
    }

    // The Messages page opens a conversation with the seller about this listing.
    function messageSeller(listing) {
        if (!requireLogin()) return
        navigate("/messages", {
            state: { recipient: listing.seller, listing: { id: listing.id, title: listing.title } },
        })
    }

    function startSelling() {
        if (requireLogin()) openDialog("sell")
    }

    function handleListed(listing) {
        setDialog((current) => ({ ...current, open: false }))
        setError("")
        setNotice(`"${listing.title}" is listed.`)
        setCategories((current) =>
            current.includes(listing.category) ? current : [...current, listing.category].sort()
        )
        // Load again, so the new listing shows up wherever the current filters and sort put it.
        setReloadKey((key) => key + 1)
    }

    let content
    if (state.status === "loading") {
        content = (
            <p role="status" className="text-[#a1a1a1]">
                Loading listings…
            </p>
        )
    } else if (state.status === "error") {
        content = (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button
                    onClick={() => {
                        setState({ status: "loading" })
                        setReloadKey((key) => key + 1)
                    }}
                    variant="outline"
                    className="mt-4 rounded-none"
                >
                    Try again
                </Button>
            </div>
        )
    } else if (state.listings.length === 0) {
        content = (
            <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">
                {isUnfiltered(applied) ? "Nothing for sale yet." : "No listings match. Try other filters."}
            </p>
        )
    } else {
        content = (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {state.listings.map((listing) => (
                    <ListingCard
                        key={listing.id}
                        listing={listing}
                        showSave={listing.seller_id !== userId}
                        saved={savedIds.has(listing.id)}
                        saving={savingId === listing.id}
                        onOpen={(item) => openDialog("details", item)}
                        onToggleSave={toggleSave}
                    />
                ))}
            </div>
        )
    }

    const shown = dialog.listing

    return (
        <div className="mx-auto grid w-full max-w-7xl gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        The parts marketplace
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-5xl">
                        Good parts. New chapters.
                    </h1>
                    <p className="mt-2 text-[#b8b7b2]">Find the missing piece. Pass on something good.</p>
                </div>
                <Button onClick={startSelling} className="h-11 rounded-none bg-[#e8e5dc] px-5 text-[#111111] hover:bg-white">
                    <Plus aria-hidden="true" />
                    Sell a part
                </Button>
            </div>

            <form
                role="search"
                onSubmit={handleSearch}
                className="flex items-center bg-[#e8e5dc] text-[#111111] focus-within:ring-2 focus-within:ring-[#a5444c]"
            >
                <label htmlFor="market-search" className="sr-only">
                    Search listings
                </label>
                <Search aria-hidden="true" className="ml-4 size-5 shrink-0 text-[#5a5a5a]" />
                <input
                    id="market-search"
                    type="search"
                    placeholder="Search parts and descriptions"
                    className="h-14 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-[#6f6f6f]"
                    value={draftSearch}
                    onChange={(event) => setDraftSearch(event.target.value)}
                />
                {applied.search && (
                    <button type="button" onClick={clearSearch} className="px-3 text-sm underline underline-offset-4">
                        Clear
                    </button>
                )}
                <button type="submit" className="h-14 border-l border-black/10 px-6 text-sm font-semibold hover:bg-black/5">
                    Search
                </button>
            </form>

            <div role="group" aria-label="Category" className="flex overflow-x-auto border-b border-white/10">
                {["", ...categories].map((category) => (
                    <button
                        key={category || "all"}
                        type="button"
                        aria-pressed={applied.category === category}
                        onClick={() => applyFilters({ category })}
                        className={tabClass(applied.category === category)}
                    >
                        {category || "All listings"}
                    </button>
                ))}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
                <p className="text-sm text-[#b8b7b2]">
                    {state.status === "ready" &&
                        `${state.listings.length} listing${state.listings.length === 1 ? "" : "s"} for sale`}
                </p>
                <div className="flex flex-wrap gap-3">
                    <SelectField
                        id="market-condition"
                        label="Condition"
                        className="w-40"
                        value={applied.condition}
                        onChange={(event) => applyFilters({ condition: event.target.value })}
                    >
                        <option value="">Any condition</option>
                        {CONDITIONS.map((condition) => (
                            <option key={condition.value} value={condition.value}>
                                {condition.label}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        id="market-price"
                        label="Price"
                        className="w-40"
                        value={applied.price}
                        onChange={(event) => applyFilters({ price: event.target.value })}
                    >
                        {PRICE_RANGES.map((range) => (
                            <option key={range.value} value={range.value}>
                                {range.label}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        id="market-sort"
                        label="Sort by"
                        className="w-48"
                        value={applied.sort}
                        onChange={(event) => applyFilters({ sort: event.target.value })}
                    >
                        {SORTS.map((sort) => (
                            <option key={sort.value} value={sort.value}>
                                {sort.label}
                            </option>
                        ))}
                    </SelectField>
                </div>
            </div>

            <p role="status" className="text-sm text-[#b8b7b2] empty:hidden">
                {notice}
            </p>
            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            {content}

            <ListingDetailsDialog
                {...dialogProps("details")}
                listing={shown}
                isOwn={shown != null && shown.seller_id === userId}
                canManage={user?.role === "rider"}
                saved={shown != null && savedIds.has(shown.id)}
                saving={shown != null && savingId === shown.id}
                onToggleSave={toggleSave}
                onMessage={messageSeller}
            />
            <ListingFormDialog {...dialogProps("sell")} onSaved={handleListed} />
        </div>
    )
}
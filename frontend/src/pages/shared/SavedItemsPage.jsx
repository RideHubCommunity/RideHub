import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import ListingDetailsDialog from "@/components/marketplace/ListingDetailsDialog"
import ListingRow from "@/components/marketplace/ListingRow"
import { Button } from "@/components/ui/button"
import { conditionLabel } from "@/lib/marketplace"

const outlineButtonClass = "h-9 rounded-none border-white/20 bg-transparent px-3 hover:bg-white/10 hover:text-white"

export default function SavedItemsPage() {
    const navigate = useNavigate()
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [removingId, setRemovingId] = useState(null)
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")

    // The listing open in the pop-up. Closing keeps it, so the pop-up doesn't change while it fades out.
    const [details, setDetails] = useState({ open: false })

    // The backend sends saved listings newest-saved first, sold ones included.
    useEffect(() => {
        let cancelled = false

        api.get("/marketplace/saved")
            .then((response) => {
                if (!cancelled) setState({ status: "ready", listings: response.data })
            })
            .catch((err) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(err) })
            })

        return () => {
            cancelled = true
        }
    }, [reloadKey])

    function retry() {
        setState({ status: "loading" })
        setReloadKey((key) => key + 1)
    }

    async function remove(listing) {
        setRemovingId(listing.id)
        setNotice("")
        setError("")

        try {
            await api.delete(`/marketplace/${listing.id}/save`)
        } catch (err) {
            // A 404 means it's already gone from your saved items, which is what we wanted.
            if (err.response?.status !== 404) {
                setError(getErrorMessage(err))
                setRemovingId(null)
                return
            }
        }

        setState((current) => ({ ...current, listings: current.listings.filter((item) => item.id !== listing.id) }))
        setDetails((current) => ({ ...current, open: false }))
        setNotice(`Removed "${listing.title}" from your saved items.`)
        setRemovingId(null)
    }

    function messageSeller(listing) {
        navigate("/messages", {
            state: { recipient: listing.seller, listing: { id: listing.id, title: listing.title } },
        })
    }

    let content
    if (state.status === "loading") {
        content = (
            <p role="status" className="text-[#a1a1a1]">
                Loading saved items…
            </p>
        )
    } else if (state.status === "error") {
        content = (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button onClick={retry} variant="outline" className="mt-4 rounded-none">
                    Try again
                </Button>
            </div>
        )
    } else if (state.listings.length === 0) {
        content = (
            <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">
                Nothing saved yet. Press the bookmark on a listing in the{" "}
                <Link to="/marketplace" className="underline underline-offset-4">
                    Marketplace
                </Link>{" "}
                to keep it here.
            </p>
        )
    } else {
        content = (
            <ul className="grid gap-3">
                {state.listings.map((listing) => (
                    <ListingRow
                        key={listing.id}
                        listing={listing}
                        details={[conditionLabel(listing.condition), listing.compatibility || listing.category, listing.location]
                            .filter(Boolean)
                            .join(" · ")}
                    >
                        <Button
                            variant="outline"
                            onClick={() => setDetails({ open: true, listing })}
                            className={outlineButtonClass}
                        >
                            View
                            <span className="sr-only"> {listing.title}</span>
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => remove(listing)}
                            disabled={removingId === listing.id}
                            className={outlineButtonClass}
                        >
                            {removingId === listing.id ? "Removing…" : "Remove"}
                            <span className="sr-only"> {listing.title}</span>
                        </Button>
                    </ListingRow>
                ))}
            </ul>
        )
    }

    return (
        <div className="grid gap-8">
            <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                    Collected for later
                </p>
                <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                    Saved Items
                </h1>
            </div>

            <section aria-labelledby="saved-parts-title" className="grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 id="saved-parts-title" className="text-2xl font-semibold uppercase italic tracking-tight">
                        Saved parts
                    </h2>
                    <Link
                        to="/marketplace"
                        className="text-sm text-[#a1a1a1] underline-offset-4 hover:text-[#e8e5dc] hover:underline"
                    >
                        Open marketplace
                    </Link>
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
            </section>

            <ListingDetailsDialog
                open={details.open}
                onOpenChange={(open) => {
                    if (!open) setDetails((current) => ({ ...current, open: false }))
                }}
                listing={details.listing}
                isOwn={false}
                canManage
                saved
                saving={removingId != null}
                onToggleSave={remove}
                onMessage={messageSeller}
            />
        </div>
    )
}
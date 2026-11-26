import { Plus } from "lucide-react"
import { useEffect, useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import ListingFormDialog from "@/components/marketplace/ListingFormDialog"
import ListingRow from "@/components/marketplace/ListingRow"
import { Button } from "@/components/ui/button"
import { timeAgo } from "@/lib/timeAgo"

const outlineButtonClass = "h-9 rounded-none border-white/20 bg-transparent px-3 hover:bg-white/10 hover:text-white"

const TABS = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "sold", label: "Sold" },
]

export default function MyListingsPage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [tab, setTab] = useState("all")
    const [busyId, setBusyId] = useState(null)
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")

    // Which pop-up is showing ("form" or "delete") and for which listing.
    const [dialog, setDialog] = useState({ type: null, open: false })

    // seller=me asks for this account's own listings, sold ones included, newest first.
    useEffect(() => {
        let cancelled = false

        fetchAllPages("/marketplace", { seller: "me" })
            .then((listings) => {
                if (!cancelled) setState({ status: "ready", listings })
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

    function openDialog(type, listing) {
        setDialog({ type, open: true, listing })
    }

    function closeDialog() {
        setDialog((current) => ({ ...current, open: false }))
    }

    function dialogProps(type) {
        return {
            open: dialog.open && dialog.type === type,
            onOpenChange: (open) => {
                if (!open) closeDialog()
            },
        }
    }

    function showNotice(text) {
        setError("")
        setNotice(text)
    }

    function replaceListing(updated) {
        setState((current) => ({
            ...current,
            listings: current.listings.map((item) => (item.id === updated.id ? updated : item)),
        }))
    }

    async function setStatus(listing, status) {
        setBusyId(listing.id)
        try {
            const response = await api.put(`/marketplace/${listing.id}`, { status })
            replaceListing(response.data)
            showNotice(
                status === "sold"
                    ? `"${listing.title}" is marked as sold. Buyers won't see it any more.`
                    : `"${listing.title}" is for sale again.`
            )
        } catch (err) {
            setNotice("")
            setError(getErrorMessage(err))
        } finally {
            setBusyId(null)
        }
    }

    function handleSaved(saved) {
        const isEdit = Boolean(dialog.listing)
        setState((current) => ({
            ...current,
            listings: isEdit
                ? current.listings.map((item) => (item.id === saved.id ? saved : item))
                : [saved, ...current.listings],
        }))
        closeDialog()
        showNotice(isEdit ? `"${saved.title}" was updated.` : `"${saved.title}" is listed.`)
    }

    async function deleteListing() {
        const { listing } = dialog
        await api.delete(`/marketplace/${listing.id}`)

        setState((current) => ({ ...current, listings: current.listings.filter((item) => item.id !== listing.id) }))
        closeDialog()
        showNotice(`"${listing.title}" was deleted.`)
    }

    const listings = state.status === "ready" ? state.listings : []
    const counts = {
        all: listings.length,
        active: listings.filter((item) => item.status === "active").length,
        sold: listings.filter((item) => item.status === "sold").length,
    }
    const visible = tab === "all" ? listings : listings.filter((item) => item.status === tab)

    let content
    if (state.status === "loading") {
        content = (
            <p role="status" className="text-[#a1a1a1]">
                Loading your listings…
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
    } else if (visible.length === 0) {
        content = (
            <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">
                {listings.length === 0 ? "You haven't listed anything yet." : "No listings here."}
            </p>
        )
    } else {
        content = (
            <ul className="grid gap-3">
                {visible.map((listing) => {
                    const busy = busyId === listing.id
                    return (
                        <ListingRow
                            key={listing.id}
                            listing={listing}
                            showStatus
                            details={`${listing.category} · listed ${timeAgo(listing.created_at)}`}
                        >
                            <Button
                                variant="outline"
                                onClick={() => openDialog("form", listing)}
                                className={outlineButtonClass}
                            >
                                Edit
                                <span className="sr-only"> {listing.title}</span>
                            </Button>
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() => setStatus(listing, listing.status === "sold" ? "active" : "sold")}
                                className={outlineButtonClass}
                            >
                                {busy ? "Saving…" : listing.status === "sold" ? "Mark as for sale" : "Mark as sold"}
                                <span className="sr-only"> {listing.title}</span>
                            </Button>
                        </ListingRow>
                    )
                })}
            </ul>
        )
    }

    return (
        <div className="grid gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Your marketplace activity
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        My Listings
                    </h1>
                </div>
                <Button
                    onClick={() => openDialog("form")}
                    className="h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"
                >
                    <Plus aria-hidden="true" />
                    Create Listing
                </Button>
            </div>

            <div role="group" aria-label="Show listings" className="flex gap-1 border-b border-white/10">
                {TABS.map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        aria-pressed={tab === item.value}
                        onClick={() => setTab(item.value)}
                        className={`-mb-px border-b-2 px-4 py-3 text-sm font-semibold ${
                            tab === item.value
                                ? "border-[#a5444c] text-[#e8e5dc]"
                                : "border-transparent text-[#8a8a8a] hover:text-[#e8e5dc]"
                        }`}
                    >
                        {item.label}
                        {state.status === "ready" && <span className="ml-1.5 text-xs text-[#8a8a8a]">{counts[item.value]}</span>}
                    </button>
                ))}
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

            <ListingFormDialog
                {...dialogProps("form")}
                listing={dialog.listing}
                onSaved={handleSaved}
                onDelete={() => openDialog("delete", dialog.listing)}
            />
            <ConfirmDialog
                {...dialogProps("delete")}
                title={`Delete "${dialog.listing?.title}"?`}
                description="The listing disappears from the marketplace and from people's saved items. This can't be undone."
                cancelLabel="Keep it"
                confirmLabel="Delete listing"
                busyLabel="Deleting…"
                onConfirm={deleteListing}
            />
        </div>
    )
}
import { useEffect, useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import RequestRow from "@/components/workshop/RequestRow"
import { Button } from "@/components/ui/button"

export default function BookingRequestsPage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")
    const [acceptingId, setAcceptingId] = useState(null)

    // The request being declined. Closing keeps it, so the dialog text doesn't change while it fades out.
    const [declining, setDeclining] = useState({ open: false })

    useEffect(() => {
        let cancelled = false

        // The backend already sorts them soonest first.
        fetchAllPages("/appointments/me", { status: "pending" })
            .then((requests) => {
                if (!cancelled) setState({ status: "ready", requests })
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

    // An answered request isn't pending any more, so it leaves this list.
    function removeRequest(id) {
        setState((current) => ({ ...current, requests: current.requests.filter((item) => item.id !== id) }))
    }

    async function accept(request) {
        setNotice("")
        setError("")
        setAcceptingId(request.id)

        try {
            await api.put(`/appointments/${request.id}/status`, { status: "confirmed" })
            removeRequest(request.id)
            setNotice(`Accepted ${request.rider.display_name}'s booking for ${request.service.name}.`)
        } catch (err) {
            // A 409 means the rider cancelled it a moment ago.
            setError(getErrorMessage(err))
        } finally {
            setAcceptingId(null)
        }
    }

    async function decline() {
        const { request } = declining
        await api.put(`/appointments/${request.id}/status`, { status: "declined" })

        removeRequest(request.id)
        setDeclining((current) => ({ ...current, open: false }))
        setError("")
        setNotice(`Declined ${request.rider.display_name}'s request. That time is open for booking again.`)
    }

    let content
    if (state.status === "loading") {
        content = (
            <p role="status" className="text-[#a1a1a1]">
                Loading booking requests…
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
    } else if (state.requests.length === 0) {
        content = (
            <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">
                No requests waiting. New bookings from riders show up here.
            </p>
        )
    } else {
        content = (
            <ul className="grid gap-3">
                {state.requests.map((request) => (
                    <RequestRow
                        key={request.id}
                        request={request}
                        accepting={acceptingId === request.id}
                        onAccept={accept}
                        onDecline={(item) => setDeclining({ open: true, request: item })}
                    />
                ))}
            </ul>
        )
    }

    return (
        <div className="grid gap-8">
            <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                    {state.status === "ready" ? `${state.requests.length} awaiting response` : "Requests from riders"}
                </p>
                <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                    Booking Requests
                </h1>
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

            <ConfirmDialog
                open={declining.open}
                onOpenChange={(open) => {
                    if (!open) setDeclining((current) => ({ ...current, open: false }))
                }}
                title={`Decline ${declining.request?.rider.display_name}'s request?`}
                description="The rider will see it as declined, and the time opens up for other riders."
                cancelLabel="Keep it"
                confirmLabel="Decline request"
                busyLabel="Declining…"
                onConfirm={decline}
            />
        </div>
    )
}
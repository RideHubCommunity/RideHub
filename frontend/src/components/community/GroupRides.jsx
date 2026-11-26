import { Plus } from "lucide-react"
import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import GroupRideCard from "@/components/community/GroupRideCard"
import GroupRideDialog from "@/components/community/GroupRideDialog"
import { Button } from "@/components/ui/button"
import { parseDateTime } from "@/lib/datetime"

function sortRides(rides) {
    return [...rides].sort((a, b) => parseDateTime(a.start_time) - parseDateTime(b.start_time))
}

// Rides only carry the organizer's rider id, so look up each organizer's name once.
async function loadRides(isRider) {
    const [rides, me] = await Promise.all([
        fetchAllPages("/rides"),
        isRider ? api.get("/riders/me") : Promise.resolve(null),
    ])

    const organizerIds = [...new Set(rides.map((ride) => ride.organizer_id))]
    const profiles = await Promise.all(
        organizerIds.map((id) =>
            api
                .get(`/riders/${id}`)
                .then((response) => response.data)
                .catch(() => null)
        )
    )
    const organizers = Object.fromEntries(
        organizerIds.map((id, index) => [id, profiles[index]?.display_name ?? "a RideHub rider"])
    )

    return { rides, organizers, me: me?.data ?? null }
}

// The "Group Rides" tab of the Community page


export default function GroupRides({ currentUser, target }) {
    const navigate = useNavigate()
    const isRider = currentUser?.role === "rider"

    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [joined, setJoined] = useState({})
    const [busyId, setBusyId] = useState(null)
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")

    // Which pop-up is showing ("ride" or "delete") and for which ride.
    const [dialog, setDialog] = useState({ type: null, open: false })

    useEffect(() => {
        let cancelled = false

        loadRides(isRider)
            .then((data) => {
                if (!cancelled) setState({ status: "ready", ...data })
            })
            .catch((err) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(err) })
            })

        return () => {
            cancelled = true
        }
    }, [isRider, reloadKey])

    
    // Scroll to the ride picked in the Community sidebar, once the list is on screen.
    useEffect(() => {
        if (!target || state.status !== "ready") return
        document.getElementById(`ride-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
    }, [target, state.status])

    function retry() {
        setState({ status: "loading" })
        setReloadKey((key) => key + 1)
    }

    function openDialog(type, ride) {
        setDialog({ type, open: true, ride })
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

    function showMessage(text, isError = false) {
        setNotice(isError ? "" : text)
        setError(isError ? text : "")
    }

    function markJoined(rideId, value) {
        setJoined((current) => ({ ...current, [rideId]: value }))
    }

    function putRide(ride) {
        setState((current) => ({
            ...current,
            rides: sortRides([...current.rides.filter((item) => item.id !== ride.id), ride]),
        }))
    }

    // Join and Leave change the rider count, so ask for the ride again.
    async function refreshRide(rideId) {
        const response = await api.get(`/rides/${rideId}`)
        putRide(response.data)
    }

    async function join(ride) {
        if (!currentUser) {
            navigate("/login", { state: { from: "/community" } })
            return
        }

        setBusyId(ride.id)
        try {
            await api.post(`/rides/${ride.id}/join`)
            markJoined(ride.id, true)
            showMessage(`You're in for "${ride.title}".`)
            await refreshRide(ride.id)
        } catch (err) {
            // The backend answers "You already joined this ride." when you were on it all along.
            if (err.response?.status === 409 && /already joined/i.test(err.response.data?.detail ?? "")) {
                markJoined(ride.id, true)
                showMessage(`You're already on "${ride.title}".`)
            } else {
                showMessage(getErrorMessage(err), true)
            }
        } finally {
            setBusyId(null)
        }
    }

    async function leave(ride) {
        setBusyId(ride.id)
        try {
            await api.delete(`/rides/${ride.id}/join`)
            markJoined(ride.id, false)
            showMessage(`You left "${ride.title}".`)
            await refreshRide(ride.id)
        } catch (err) {
            // "Participation not found." means you weren't on it.
            if (err.response?.status === 404 && /participation/i.test(err.response.data?.detail ?? "")) {
                markJoined(ride.id, false)
                showMessage(`You weren't on "${ride.title}".`)
            } else {
                showMessage(getErrorMessage(err), true)
            }
        } finally {
            setBusyId(null)
        }
    }

    async function handleSaved(saved) {
        const isEdit = Boolean(dialog.ride)
        closeDialog()

        if (isEdit) {
            putRide(saved)
            showMessage(`"${saved.title}" was updated.`)
            return
        }

        // Organizers ride too, so join them to their own ride straight away.
        let ride = saved
        try {
            await api.post(`/rides/${saved.id}/join`)
            markJoined(saved.id, true)
            ride = (await api.get(`/rides/${saved.id}`)).data
        } catch {
            // The ride exists either way; they can still press Join themselves.
        }

        setState((current) => ({
            ...current,
            organizers: { ...current.organizers, [ride.organizer_id]: current.me?.display_name },
        }))
        putRide(ride)
        showMessage(`"${ride.title}" is on the calendar.`)
    }

    async function deleteRide() {
        const { ride } = dialog
        await api.delete(`/rides/${ride.id}`)

        setState((current) => ({ ...current, rides: current.rides.filter((item) => item.id !== ride.id) }))
        closeDialog()
        showMessage(`"${ride.title}" was cancelled.`)
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading group rides…
            </p>
        )
    }

    if (state.status === "error") {
        return (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button onClick={retry} variant="outline" className="mt-4 rounded-none">
                    Try again
                </Button>
            </div>
        )
    }

    const { rides, organizers, me } = state

    return (
        <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-[#b8b7b2]">
                    {currentUser && !isRider
                        ? "Group rides are organized and joined by rider accounts."
                        : "Upcoming rides, soonest first. Times show in your own time zone."}
                </p>
                {isRider && (
                    <Button
                        onClick={() => openDialog("ride")}
                        className="h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"
                    >
                        <Plus aria-hidden="true" />
                        Organize a ride
                    </Button>
                )}
            </div>

            <p role="status" className="text-sm text-[#b8b7b2] empty:hidden">
                {notice}
            </p>
            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            {rides.length === 0 ? (
                <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">No group rides planned yet.</p>
            ) : (
                rides.map((ride) => (
                    <GroupRideCard
                        key={ride.id}
                        ride={ride}
                        organizerName={organizers[ride.organizer_id] ?? "a RideHub rider"}
                        isOrganizer={me != null && ride.organizer_id === me.id}
                        canJoin={!currentUser || isRider}
                        joined={joined[ride.id]}
                        busy={busyId === ride.id}
                        onJoin={join}
                        onLeave={leave}
                        onEdit={(item) => openDialog("ride", item)}
                        onDelete={(item) => openDialog("delete", item)}
                        highlighted={target?.id === ride.id}
                    />
                ))
            )}

            <GroupRideDialog {...dialogProps("ride")} ride={dialog.ride} onSaved={handleSaved} />
            <ConfirmDialog
                {...dialogProps("delete")}
                title={`Cancel "${dialog.ride?.title}"?`}
                description="The ride is removed for everyone who joined. This can't be undone."
                cancelLabel="Keep it"
                confirmLabel="Cancel ride"
                busyLabel="Cancelling…"
                onConfirm={deleteRide}
            />
        </div>
    )
}
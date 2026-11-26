import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import Panel from "@/components/common/Panel"
import CompleteJobForm from "@/components/workshop/CompleteJobForm"
import CompletedJobCard from "@/components/workshop/CompletedJobCard"
import { Button } from "@/components/ui/button"
import { sortAppointments } from "@/lib/appointments"

// Finished jobs for the cards, accepted jobs for the form, and the shop's mechanics.
async function loadJobs() {
    const [completed, confirmed, shop] = await Promise.all([
        fetchAllPages("/appointments/me", { status: "completed" }),
        fetchAllPages("/appointments/me", { status: "confirmed" }),
        api.get("/shops/me"),
    ])
    const mechanics = await api.get(`/shops/${shop.data.id}/mechanics`)

    return { completed: sortAppointments(completed), confirmed, mechanics: mechanics.data }
}

export default function CompletedJobsPage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [notice, setNotice] = useState("")

    // Changing the key gives the form a fresh start after each saved job.
    const [formKey, setFormKey] = useState(0)

    useEffect(() => {
        let cancelled = false

        loadJobs()
            .then((data) => {
                if (!cancelled) setState({ status: "ready", ...data })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [reloadKey])

    function retry() {
        setState({ status: "loading" })
        setReloadKey((key) => key + 1)
    }

    // The finished job moves from the form's list to the cards.
    function handleCompleted(job) {
        setState((current) => ({
            ...current,
            completed: sortAppointments([job, ...current.completed]),
            confirmed: current.confirmed.filter((item) => item.id !== job.id),
        }))
        setFormKey((key) => key + 1)
        setNotice(`Saved "${job.service.name}" for ${job.rider.display_name}. It's in their maintenance history now.`)
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading jobs…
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

    const { completed, confirmed, mechanics } = state

    return (
        <div className="grid gap-8">
            <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                    Customer service history
                </p>
                <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                    Completed Jobs
                </h1>
            </div>

            {completed.length === 0 ? (
                <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">No completed jobs yet.</p>
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {completed.map((job) => (
                        <CompletedJobCard key={job.id} job={job} />
                    ))}
                </div>
            )}

            <Panel title="Add service notes">
                <div className="grid gap-5">
                    <p className="text-sm text-[#b8b7b2]">
                        Finish an accepted job. The notes, mileage and cost go into the rider's maintenance history.
                    </p>
                    <p role="status" className="text-sm text-[#8fc79a] empty:hidden">
                        {notice}
                    </p>

                    {confirmed.length === 0 ? (
                        <p className="text-sm text-[#8a8a8a]">
                            No accepted jobs waiting.{" "}
                            <Link to="/workshop/bookings" className="underline underline-offset-4">
                                Accept a booking request
                            </Link>{" "}
                            first.
                        </p>
                    ) : (
                        <CompleteJobForm
                            key={formKey}
                            jobs={confirmed}
                            mechanics={mechanics}
                            onCompleted={handleCompleted}
                        />
                    )}
                </div>
            </Panel>
        </div>
    )
}
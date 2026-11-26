import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import AppointmentDetailsDialog from "@/components/appointments/AppointmentDetailsDialog"
import AppointmentRow from "@/components/appointments/AppointmentRow"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import { Button } from "@/components/ui/button"
import { sortAppointments } from "@/lib/appointments"

const redButtonClass = "h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"

export default function AppointmentsPage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [notice, setNotice] = useState("")

    // Which pop-up is showing ("details" or "cancel") and for which appointment.


    // Closing keeps the appointment, so the dialog doesn't change while it fades out.
    const [dialog, setDialog] = useState({ type: null, open: false })

    useEffect(() => {
        let cancelled = false

        fetchAllPages("/appointments/me")
            .then((appointments) => {
                if (!cancelled) setState({ status: "ready", appointments: sortAppointments(appointments) })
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

    function openDialog(type, appointment) {
        setDialog({ type, open: true, appointment })
    }

    function dialogProps(type) {
        return {
            open: dialog.open && dialog.type === type,
            onOpenChange: (open) => {
                if (!open) setDialog((current) => ({ ...current, open: false }))
            },
        }
    }

    // DELETE doesn't remove the appointment (the backend marks it "cancelled")

    async function cancelAppointment() {
        const { appointment } = dialog
        const response = await api.delete(`/appointments/${appointment.id}`)

        setState((current) => ({
            ...current,
            appointments: sortAppointments(
                current.appointments.map((item) => (item.id === appointment.id ? response.data : item))
            ),
        }))
        setDialog((current) => ({ ...current, open: false }))
        setNotice(`Your appointment at ${appointment.shop.business_name} was cancelled.`)
    }

    let content
    if (state.status === "loading") {
        content = (
            <p role="status" className="text-[#a1a1a1]">
                Loading appointments…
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
    } else if (state.appointments.length === 0) {
        content = (
            <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">
                No appointments yet. Book a service from{" "}
                <Link to="/mechanics" className="underline underline-offset-4">
                    Find a Mechanic
                </Link>
                .
            </p>
        )
    } else {
        content = (
            <ul className="grid gap-3">
                {state.appointments.map((appointment) => (
                    <AppointmentRow
                        key={appointment.id}
                        appointment={appointment}
                        onView={(item) => openDialog("details", item)}
                    />
                ))}
            </ul>
        )
    }

    return (
        <div className="grid gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Service bookings
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        Appointments
                    </h1>
                </div>
                <Button asChild className={redButtonClass}>
                    <Link to="/mechanics">Find a Mechanic</Link>
                </Button>
            </div>

            <p role="status" className="text-sm text-[#b8b7b2] empty:hidden">
                {notice}
            </p>

            {content}

            <AppointmentDetailsDialog
                {...dialogProps("details")}
                appointment={dialog.appointment}
                onCancel={() => openDialog("cancel", dialog.appointment)}
            />
            <ConfirmDialog
                {...dialogProps("cancel")}
                title={`Cancel your appointment at ${dialog.appointment?.shop.business_name}?`}
                description="The shop will see it as cancelled and the time opens up for other riders. This can't be undone."
                cancelLabel="Keep it"
                confirmLabel="Cancel appointment"
                busyLabel="Cancelling…"
                onConfirm={cancelAppointment}
            />
        </div>
    )
}
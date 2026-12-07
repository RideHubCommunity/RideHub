import { Plus } from "lucide-react"
import { useEffect, useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import AddOpenTimesDialog from "@/components/workshop/AddOpenTimesDialog"
import OpenTimesPanel from "@/components/workshop/OpenTimesPanel"
import ServiceFormDialog from "@/components/workshop/ServiceFormDialog"
import ServiceRow from "@/components/workshop/ServiceRow"
import { Button } from "@/components/ui/button"
import { formatDay, formatTime } from "@/lib/datetime"
import { openSlots, toSlotBody } from "@/lib/slots"

const redButtonClass = "h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"

// The services and open times are listed under the shop's public id, so ask who we are first.
async function loadShopSetup() {
    const shop = await api.get("/shops/me")
    const [services, slots] = await Promise.all([
        api.get(`/shops/${shop.data.id}/services`),
        api.get(`/shops/${shop.data.id}/availability`),
    ])
    return { services: services.data, slots: openSlots(slots.data) }
}

export default function ServicesPage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [notice, setNotice] = useState("")
    const [error, setError] = useState("")
    const [removingId, setRemovingId] = useState(null)

    // Which pop-up is showing ("service", "delete-service" or "open-times") and for which service.
    const [dialog, setDialog] = useState({ type: null, open: false })

    useEffect(() => {
        let cancelled = false

        loadShopSetup()
            .then((data) => {
                if (!cancelled) setState({ status: "ready", ...data })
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

    function openDialog(type, service) {
        setDialog({ type, open: true, service })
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

    function handleServiceSaved(saved) {
        const isEdit = Boolean(dialog.service)
        setState((current) => ({
            ...current,
            services: isEdit
                ? current.services.map((item) => (item.id === saved.id ? saved : item))
                : [...current.services, saved],
        }))
        closeDialog()
        showNotice(isEdit ? `"${saved.name}" was updated.` : `"${saved.name}" was added.`)
    }

    async function deleteService() {
        const { service } = dialog
        // A 409 here means appointments use this service; the dialog shows that message.
        await api.delete(`/shops/me/services/${service.id}`)

        setState((current) => ({ ...current, services: current.services.filter((item) => item.id !== service.id) }))
        closeDialog()
        showNotice(`"${service.name}" was deleted.`)
    }

    // The backend replaces the whole list of open times at once, so every change sends the full new list.
    async function saveSlots(nextSlots) {
        const response = await api.put("/shops/me/availability", nextSlots.map(toSlotBody))
        setState((current) => ({ ...current, slots: openSlots(response.data) }))
    }

    async function addSlots(newSlots) {
        await saveSlots([...state.slots, ...newSlots])
        closeDialog()
        showNotice(
            `Added ${newSlots.length} open time${newSlots.length === 1 ? "" : "s"} on ${formatDay(newSlots[0].start_time)}.`
        )
    }

    async function removeSlot(slot) {
        setRemovingId(slot.id)
        try {
            await saveSlots(state.slots.filter((item) => item.id !== slot.id))
            showNotice(`Removed ${formatDay(slot.start_time)} at ${formatTime(slot.start_time)}.`)
        } catch (err) {
            setNotice("")
            setError(getErrorMessage(err))
        } finally {
            setRemovingId(null)
        }
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading services…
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

    const { services, slots } = state

    return (
        <div className="grid gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        What riders can book
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        Services & Availability
                    </h1>
                </div>
                <Button className={redButtonClass} onClick={() => openDialog("service")}>
                    <Plus aria-hidden="true" />
                    Add Service
                </Button>
            </div>

            <p role="status" className="text-sm text-[#b8b7b2] empty:hidden">
                {notice}
            </p>
            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            <section aria-labelledby="services-title" className="grid gap-3">
                <h2 id="services-title" className="text-2xl font-semibold uppercase italic tracking-tight">
                    Services
                </h2>
                {services.length === 0 ? (
                    <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">
                        No services yet. Add one so riders can book you.
                    </p>
                ) : (
                    <ul className="grid gap-2">
                        {services.map((service) => (
                            <ServiceRow
                                key={service.id}
                                service={service}
                                onEdit={(item) => openDialog("service", item)}
                            />
                        ))}
                    </ul>
                )}
            </section>

            <OpenTimesPanel
                slots={slots}
                removingId={removingId}
                onAdd={() => openDialog("open-times")}
                onRemove={removeSlot}
            />

            <ServiceFormDialog
                {...dialogProps("service")}
                service={dialog.service}
                onSaved={handleServiceSaved}
                onDelete={() => openDialog("delete-service", dialog.service)}
            />
            <ConfirmDialog
                {...dialogProps("delete-service")}
                title={`Delete "${dialog.service?.name}"?`}
                description="Riders won't be able to book it any more. A service that already has appointments can't be deleted; edit it instead."
                cancelLabel="Keep it"
                confirmLabel="Delete service"
                busyLabel="Deleting…"
                onConfirm={deleteService}
            />
            <AddOpenTimesDialog {...dialogProps("open-times")} existing={slots} onSave={addSlots} />
        </div>
    )
}
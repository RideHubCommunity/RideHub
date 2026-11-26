import { Plus } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import SelectField from "@/components/forms/SelectField"
import MaintenanceRecordDialog from "@/components/garage/MaintenanceRecordDialog"
import RecordsTable from "@/components/maintenance/RecordsTable"
import ReminderBoard from "@/components/maintenance/ReminderBoard"
import ReminderDialog from "@/components/maintenance/ReminderDialog"
import { Button } from "@/components/ui/button"
import { sortRecords } from "@/lib/maintenance"

const outlineButtonClass = "h-11 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
const redButtonClass = "h-11 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"

async function loadMaintenance() {
    const [motorcycles, reminders] = await Promise.all([api.get("/motorcycles"), api.get("/reminders")])

    // The backend lists records per motorcycle, so ask for every bike's records at the same time.
    const recordLists = await Promise.all(
        motorcycles.data.map((bike) => api.get(`/motorcycles/${bike.id}/maintenance`))
    )

    return {
        motorcycles: motorcycles.data,
        reminders: reminders.data,
        records: sortRecords(recordLists.flatMap((response) => response.data)),
    }
}

export default function MaintenancePage() {
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [bikeFilter, setBikeFilter] = useState("all")
    const [serviceFilter, setServiceFilter] = useState("all")
    const [notice, setNotice] = useState("")

    // Which pop-up is showing, plus what it's about (a record, a reminder, defaults)

    
    // Closing keeps that data, so the dialog doesn't change while it fades out.
    const [dialog, setDialog] = useState({ type: null, open: false })

    useEffect(() => {
        let cancelled = false

        loadMaintenance()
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

    function openDialog(type, details = {}) {
        setDialog({ type, open: true, ...details })
    }

    function dialogProps(type) {
        return {
            open: dialog.open && dialog.type === type,
            onOpenChange: (open) => {
                if (!open) setDialog((current) => ({ ...current, open: false }))
            },
        }
    }

    // Change part of the loaded data without loading everything again.
    function updateState(changes) {
        setState((current) => ({ ...current, ...changes(current) }))
    }

    async function handleRecordSaved(saved) {
        const reminder = dialog.reminder
        updateState((current) => ({
            records: sortRecords([saved, ...current.records.filter((record) => record.id !== saved.id)]),
        }))

        if (!reminder) {
            setNotice(dialog.record ? "Record updated." : `"${saved.service_type}" was added.`)
            return
        }

        // The work for this reminder is done, so close the reminder too.
        try {
            const response = await api.put(`/reminders/${reminder.id}`, { completed: true })
            updateState((current) => ({
                reminders: current.reminders.map((item) => (item.id === reminder.id ? response.data : item)),
            }))
            setNotice(`Recorded "${saved.service_type}" and closed its reminder.`)
        } catch (error) {
            setNotice(`The work was recorded, but the reminder couldn't be closed: ${getErrorMessage(error)}`)
        }
    }

    function handleReminderSaved(reminder) {
        updateState((current) => ({ reminders: [...current.reminders, reminder] }))
        setNotice(`Reminder "${reminder.title}" was set.`)
    }

    async function deleteRecord() {
        const { record } = dialog
        await api.delete(`/maintenance/${record.id}`)
        updateState((current) => ({ records: current.records.filter((item) => item.id !== record.id) }))
        setDialog((current) => ({ ...current, open: false }))
        setNotice(`"${record.service_type}" was deleted.`)
    }

    async function removeReminder() {
        const { reminder } = dialog
        await api.delete(`/reminders/${reminder.id}`)
        updateState((current) => ({ reminders: current.reminders.filter((item) => item.id !== reminder.id) }))
        setDialog((current) => ({ ...current, open: false }))
        setNotice(`Reminder "${reminder.title}" was removed.`)
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading maintenance…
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

    const { motorcycles, records, reminders } = state
    const bikesById = new Map(motorcycles.map((bike) => [bike.id, bike]))
    const openReminders = reminders.filter((reminder) => !reminder.completed)
    const serviceTypes = [...new Set(records.map((record) => record.service_type))].sort()

    const visibleRecords = records.filter(
        (record) =>
            (bikeFilter === "all" || record.motorcycle_id === Number(bikeFilter)) &&
            (serviceFilter === "all" || record.service_type === serviceFilter)
    )

    return (
        <div className="grid grid-cols-1 gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Across your motorcycles
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        Maintenance
                    </h1>
                </div>
                {motorcycles.length > 0 && (
                    <div className="flex flex-wrap gap-3">
                        <Button variant="outline" className={outlineButtonClass} onClick={() => openDialog("reminder")}>
                            Set Reminder
                        </Button>
                        <Button className={redButtonClass} onClick={() => openDialog("record")}>
                            <Plus aria-hidden="true" />
                            Add Record
                        </Button>
                    </div>
                )}
            </div>

            <p role="status" className="text-sm text-[#b8b7b2] empty:hidden">
                {notice}
            </p>

            {motorcycles.length === 0 ? (
                <p className="text-[#b8b7b2]">
                    Maintenance is tracked per motorcycle.{" "}
                    <Link to="/rider/garage" className="underline underline-offset-4">
                        Add one to your garage
                    </Link>{" "}
                    first.
                </p>
            ) : (
                <>
                    <ReminderBoard
                        reminders={openReminders}
                        bikesById={bikesById}
                        onRecordWork={(reminder) =>
                            openDialog("record", {
                                reminder,
                                defaults: { motorcycleId: reminder.motorcycle_id, serviceType: reminder.title },
                            })
                        }
                        onRemove={(reminder) => openDialog("remove-reminder", { reminder })}
                    />

                    <section aria-labelledby="history-title" className="grid grid-cols-1 gap-4">
                        <h2 id="history-title" className="text-2xl font-semibold uppercase italic tracking-tight">
                            Service history
                        </h2>

                        <div className="flex flex-wrap gap-4">
                            <SelectField
                                id="filter-motorcycle"
                                label="Motorcycle"
                                className="w-full sm:w-64"
                                value={bikeFilter}
                                onChange={(event) => setBikeFilter(event.target.value)}
                            >
                                <option value="all">All motorcycles</option>
                                {motorcycles.map((bike) => (
                                    <option key={bike.id} value={bike.id}>
                                        {bike.year} {bike.make} {bike.model}
                                    </option>
                                ))}
                            </SelectField>
                            <SelectField
                                id="filter-service"
                                label="Service type"
                                className="w-full sm:w-64"
                                value={serviceFilter}
                                onChange={(event) => setServiceFilter(event.target.value)}
                            >
                                <option value="all">All service types</option>
                                {serviceTypes.map((service) => (
                                    <option key={service} value={service}>
                                        {service}
                                    </option>
                                ))}
                            </SelectField>
                        </div>

                        {visibleRecords.length === 0 ? (
                            <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#8a8a8a]">
                                {records.length === 0
                                    ? "No maintenance recorded yet."
                                    : "No records match these filters."}
                            </p>
                        ) : (
                            <RecordsTable
                                records={visibleRecords}
                                bikesById={bikesById}
                                onEdit={(record) => openDialog("record", { record })}
                                onDelete={(record) => openDialog("delete-record", { record })}
                            />
                        )}
                    </section>

                    <MaintenanceRecordDialog
                        {...dialogProps("record")}
                        motorcycles={motorcycles}
                        record={dialog.record}
                        defaults={dialog.defaults}
                        onSaved={handleRecordSaved}
                    />
                    <ReminderDialog
                        {...dialogProps("reminder")}
                        motorcycles={motorcycles}
                        onSaved={handleReminderSaved}
                    />
                    <ConfirmDialog
                        {...dialogProps("delete-record")}
                        title={`Delete "${dialog.record?.service_type}"?`}
                        description="This removes the record from your service history. This can't be undone."
                        confirmLabel="Delete record"
                        busyLabel="Deleting…"
                        onConfirm={deleteRecord}
                    />
                    <ConfirmDialog
                        {...dialogProps("remove-reminder")}
                        title={`Remove the reminder "${dialog.reminder?.title}"?`}
                        description="You won't be reminded about this service any more."
                        confirmLabel="Remove reminder"
                        busyLabel="Removing…"
                        onConfirm={removeReminder}
                    />
                </>
            )}
        </div>
    )
}
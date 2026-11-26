import { ArrowLeft } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatDay, formatTime, groupByLocalDay } from "@/lib/datetime"
import { formatServicePrice } from "@/lib/shops"

// The backend books one of the shop's real open time slots, so the date and time lists come from those slots instead of free typing.
function BookingForm({ shop, motorcycles, services, slots, onBooked }) {
    const slotsByDay = groupByLocalDay(slots)
    const days = [...slotsByDay.keys()]

    const [form, setForm] = useState(() => ({
        motorcycleId: String(motorcycles[0].id),
        serviceId: String(services[0].id),
        day: days[0],
        slotId: String(slotsByDay.get(days[0])[0].id),
        notes: "",
    }))
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)

    function updateField(event) {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    // A different day has different times, so start with that day's first time.
    function changeDay(event) {
        const day = event.target.value
        setForm((current) => ({ ...current, day, slotId: String(slotsByDay.get(day)[0].id) }))
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setError("")
        setSending(true)

        const request = {
            shop_id: shop.id,
            motorcycle_id: Number(form.motorcycleId),
            service_id: Number(form.serviceId),
            availability_id: Number(form.slotId),
        }
        const notes = form.notes.trim()
        if (notes) request.notes = notes

        try {
            const response = await api.post("/appointments", request)
            onBooked(response.data)
        } catch (err) {
            // A 409 here means someone else just booked this time.
            setError(getErrorMessage(err))
            setSending(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
            <SelectField
                id="booking-motorcycle"
                name="motorcycleId"
                label="Motorcycle"
                required
                value={form.motorcycleId}
                onChange={updateField}
            >
                {motorcycles.map((bike) => (
                    <option key={bike.id} value={bike.id}>
                        {bike.year} {bike.make} {bike.model}
                    </option>
                ))}
            </SelectField>
            <SelectField
                id="booking-service"
                name="serviceId"
                label="Service"
                required
                value={form.serviceId}
                onChange={updateField}
            >
                {services.map((service) => (
                    <option key={service.id} value={service.id}>
                        {service.name} · {formatServicePrice(service)}
                    </option>
                ))}
            </SelectField>
            <SelectField id="booking-day" name="day" label="Date" required value={form.day} onChange={changeDay}>
                {days.map((day) => (
                    <option key={day} value={day}>
                        {formatDay(slotsByDay.get(day)[0].start_time)}
                    </option>
                ))}
            </SelectField>
            <SelectField
                id="booking-time"
                name="slotId"
                label="Time"
                required
                value={form.slotId}
                onChange={updateField}
            >
                {slotsByDay.get(form.day).map((slot) => (
                    <option key={slot.id} value={slot.id}>
                        {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
                    </option>
                ))}
            </SelectField>
            <FormField
                id="booking-notes"
                name="notes"
                label="What should the mechanic know? (optional)"
                multiline
                placeholder="Describe the issue, symptoms, or work you need."
                className="sm:col-span-2"
                value={form.notes}
                onChange={updateField}
            />

            {error && (
                <p role="alert" className="text-sm text-[#e0787f] sm:col-span-2">
                    {error}
                </p>
            )}

            <Button
                type="submit"
                disabled={sending}
                className="h-12 rounded-none bg-[#842830] text-white hover:bg-[#9b303a] sm:col-span-2"
            >
                {sending ? "Sending…" : "Send appointment request"}
            </Button>
        </form>
    )
}

// The booking view of the shop pop-up. It loads fresh data each time it opens, so the times shown are the ones still open.
export default function BookingPanel({ shop, onBack, onBooked }) {
    const [data, setData] = useState(null)

    useEffect(() => {
        let cancelled = false

        Promise.all([
            api.get("/motorcycles"),
            api.get(`/shops/${shop.id}/services`),
            api.get(`/shops/${shop.id}/availability`),
        ])
            .then(([motorcycles, services, slots]) => {
                if (!cancelled) {
                    setData({ motorcycles: motorcycles.data, services: services.data, slots: slots.data })
                }
            })
            .catch((error) => {
                if (!cancelled) setData({ error: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [shop.id])

    let body
    if (!data) {
        body = (
            <p role="status" className="text-sm text-[#a1a1a1]">
                Loading open times…
            </p>
        )
    } else if (data.error) {
        body = (
            <p role="alert" className="text-sm text-[#e0787f]">
                {data.error}
            </p>
        )
    } else if (data.motorcycles.length === 0) {
        body = (
            <p className="text-sm text-[#b8b7b2]">
                Appointments are booked for a motorcycle.{" "}
                <Link to="/rider/garage" className="underline underline-offset-4">
                    Add one to your garage
                </Link>{" "}
                first.
            </p>
        )
    } else if (data.services.length === 0) {
        body = <p className="text-sm text-[#b8b7b2]">This shop hasn't listed any services yet.</p>
    } else if (data.slots.length === 0) {
        body = <p className="text-sm text-[#b8b7b2]">This shop has no open times right now. Please check back later.</p>
    } else {
        body = <BookingForm shop={shop} onBooked={onBooked} {...data} />
    }

    return (
        <div className="grid gap-5 p-6 sm:p-8">
            <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 justify-self-start text-sm text-[#a1a1a1] hover:text-[#e8e5dc]"
            >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Back to profile
            </button>

            <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                    Appointment request
                </p>
                <DialogTitle className="mt-1 text-3xl font-semibold uppercase italic tracking-tight">
                    Book {shop.business_name}
                </DialogTitle>
                <DialogDescription className="mt-1 text-sm text-[#a1a1a1]">
                    Pick one of the shop's open times. They'll confirm or decline your request.
                </DialogDescription>
            </div>

            {body}
        </div>
    )
}
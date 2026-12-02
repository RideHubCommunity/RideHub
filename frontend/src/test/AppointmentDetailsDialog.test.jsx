
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import AppointmentDetailsDialog from "@/components/appointments/AppointmentDetailsDialog"
import {
    STATUS_HELP,
    appointmentStart,
} from "@/lib/appointments"
import {
    formatDay,
    formatTime,
} from "@/lib/datetime"
import {
    formatKm,
    formatMoney,
} from "@/lib/format"
import { formatServicePrice } from "@/lib/shops"

// --------------------------------------------------
// Mock the review component
// --------------------------------------------------

vi.mock(
    "@/components/appointments/ReviewSection",
    () => ({
        default: ({ appointment }) => (
            <section aria-label="Appointment review">
                Review for appointment {appointment.id}
            </section>
        ),
    })
)

// --------------------------------------------------
// Test data
// --------------------------------------------------

const appointment = {
    id: 401,
    status: "pending",
    date: "2026-12-05",
    time: "18:30:00",

    shop: {
        id: 201,
        business_name: "Precision Motorcycle Repair",
        location: "San Diego, CA",
    },

    service: {
        id: 301,
        name: "Oil Change",
        price: 89.99,
    },

    motorcycle: {
        id: 101,
        year: 2024,
        make: "Harley-Davidson",
        model: "Street Glide",
        mileage: 12500,
    },

    mechanic: {
        id: 501,
        display_name: "Alex Morgan",
    },

    notes: "Please inspect the oil filter.",
    final_cost: null,
    final_mileage: null,
    completion_notes: null,
}

const completedAppointment = {
    ...appointment,
    status: "completed",
    final_cost: 125.50,
    final_mileage: 12600,
    completion_notes:
        "Replaced engine oil and installed a new filter.",
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function DialogHarness({
    item,
    onCancel,
    initiallyOpen = true,
}) {
    const [open, setOpen] = useState(
        initiallyOpen
    )

    return (
        <>
            <button onClick={() => setOpen(true)}>
                Open appointment
            </button>

            <AppointmentDetailsDialog
                open={open}
                onOpenChange={setOpen}
                appointment={item}
                onCancel={onCancel}
            />
        </>
    )
}

function renderDetails(
    item = appointment,
    initiallyOpen = true
) {
    const onCancel = vi.fn()

    const result = render(
        <DialogHarness
            item={item}
            onCancel={onCancel}
            initiallyOpen={initiallyOpen}
        />
    )

    function updateAppointment(nextItem) {
        result.rerender(
            <DialogHarness
                item={nextItem}
                onCancel={onCancel}
                initiallyOpen={initiallyOpen}
            />
        )
    }

    return {
        ...result,
        onCancel,
        updateAppointment,
    }
}

function getDialog() {
    return screen.getByRole("dialog")
}

function getDetail(label) {
    const term = within(
        getDialog()
    ).getByText(label, {
        exact: true,
        selector: "dt",
    })

    return term.nextElementSibling
}

function cancelButton() {
    return screen.getByRole("button", {
        name: "Cancel appointment",
    })
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("AppointmentDetailsDialog", () => {

    // --------------------------------------------------
    // Dialog rendering and visibility
    // --------------------------------------------------

    it("renders nothing when no appointment is selected", () => {
        renderDetails(null)

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("renders an accessible appointment dialog", () => {
        renderDetails()

        expect(
            getDialog()
        ).toBeInTheDocument()
    })

    it("uses the workshop business name as the dialog title", () => {
        renderDetails()

        expect(
            screen.getByRole("dialog", {
                name: "Precision Motorcycle Repair",
            })
        ).toBeInTheDocument()
    })

    it("displays the Appointment eyebrow", () => {
        renderDetails()

        expect(
            within(getDialog()).getByText(
                "Appointment",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("does not display the dialog when closed", () => {
        renderDetails(appointment, false)

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("opens when the parent changes the open state", async () => {
        const user = userEvent.setup()

        renderDetails(appointment, false)

        await user.click(
            screen.getByRole("button", {
                name: "Open appointment",
            })
        )

        expect(
            getDialog()
        ).toBeInTheDocument()
    })

    it("closes when Escape is pressed", async () => {
        const user = userEvent.setup()

        renderDetails()

        await user.keyboard("{Escape}")

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Date and time
    // --------------------------------------------------

    it("displays the formatted appointment day", () => {
        renderDetails()

        const start = appointmentStart(
            appointment
        )

        expect(
            getDialog()
        ).toHaveTextContent(
            formatDay(start)
        )
    })

    it("displays the formatted appointment time", () => {
        renderDetails()

        const start = appointmentStart(
            appointment
        )

        expect(
            getDialog()
        ).toHaveTextContent(
            formatTime(start)
        )
    })

    it("updates the displayed date when the appointment changes", () => {
        const {
            updateAppointment,
        } = renderDetails()

        const updated = {
            ...appointment,
            date: "2026-12-15",
            time: "21:45:00",
        }

        updateAppointment(updated)

        const start = appointmentStart(
            updated
        )

        expect(
            getDialog()
        ).toHaveTextContent(
            formatDay(start)
        )

        expect(
            getDialog()
        ).toHaveTextContent(
            formatTime(start)
        )
    })

    // --------------------------------------------------
    // Status labels and descriptions
    // --------------------------------------------------

    it.each([
        ["pending", "Pending"],
        ["confirmed", "Approved"],
        ["declined", "Declined"],
        ["completed", "Completed"],
        ["cancelled", "Cancelled"],
    ])(
        "displays the correct label and help text for %s",
        (status, label) => {
            renderDetails({
                ...appointment,
                status,
            })

            expect(
                within(getDialog()).getByText(
                    label,
                    { exact: true }
                )
            ).toBeInTheDocument()

            expect(
                within(getDialog()).getByText(
                    STATUS_HELP[status],
                    { exact: true }
                )
            ).toBeInTheDocument()
        }
    )

    // --------------------------------------------------
    // Appointment information
    // --------------------------------------------------

    it("displays the requested service", () => {
        renderDetails()

        expect(
            getDetail("Service")
        ).toHaveTextContent(
            "Oil Change"
        )
    })

    it("displays the formatted service price", () => {
        renderDetails()

        expect(
            getDetail("Service")
        ).toHaveTextContent(
            formatServicePrice(
                appointment.service
            )
        )
    })

    it("displays the motorcycle year, make and model", () => {
        renderDetails()

        expect(
            getDetail("Motorcycle")
        ).toHaveTextContent(
            "2024 Harley-Davidson Street Glide"
        )
    })

    it("displays the workshop location", () => {
        renderDetails()

        expect(
            getDetail("Where")
        ).toHaveTextContent(
            "San Diego, CA"
        )
    })

    it("displays the assigned mechanic", () => {
        renderDetails()

        expect(
            getDetail("Mechanic")
        ).toHaveTextContent(
            "Alex Morgan"
        )
    })

    it("omits the mechanic field when no mechanic is assigned", () => {
        renderDetails({
            ...appointment,
            mechanic: null,
        })

        expect(
            within(getDialog()).queryByText(
                "Mechanic",
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it("displays the rider's appointment notes", () => {
        renderDetails()

        expect(
            getDetail("Your notes")
        ).toHaveTextContent(
            appointment.notes
        )
    })

    it("omits rider notes when they are null", () => {
        renderDetails({
            ...appointment,
            notes: null,
        })

        expect(
            within(getDialog()).queryByText(
                "Your notes",
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it("omits rider notes when they are empty", () => {
        renderDetails({
            ...appointment,
            notes: "",
        })

        expect(
            within(getDialog()).queryByText(
                "Your notes",
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Completed appointment information
    // --------------------------------------------------

    it("displays the Work done section for completed appointments", () => {
        renderDetails(completedAppointment)

        expect(
            screen.getByRole("region", {
                name: "Work done",
            })
        ).toBeInTheDocument()
    })

    it("displays the formatted final service cost", () => {
        renderDetails(completedAppointment)

        expect(
            getDetail("Final cost")
        ).toHaveTextContent(
            formatMoney(125.50)
        )
    })

    it("displays the formatted mileage at service", () => {
        renderDetails(completedAppointment)

        expect(
            getDetail("Mileage at service")
        ).toHaveTextContent(
            formatKm(12600)
        )
    })

    it("displays the mechanic's completion notes", () => {
        renderDetails(completedAppointment)

        expect(
            getDetail("Mechanic's notes")
        ).toHaveTextContent(
            completedAppointment.completion_notes
        )
    })

    it("displays Not recorded when final cost is missing", () => {
        renderDetails({
            ...completedAppointment,
            final_cost: null,
        })

        expect(
            getDetail("Final cost")
        ).toHaveTextContent(
            "Not recorded"
        )
    })

    it("displays Not recorded when final mileage is missing", () => {
        renderDetails({
            ...completedAppointment,
            final_mileage: null,
        })

        expect(
            getDetail("Mileage at service")
        ).toHaveTextContent(
            "Not recorded"
        )
    })

    it("displays a zero final cost instead of Not recorded", () => {
        renderDetails({
            ...completedAppointment,
            final_cost: 0,
        })

        expect(
            getDetail("Final cost")
        ).toHaveTextContent(
            formatMoney(0)
        )
    })

    it("displays zero mileage instead of Not recorded", () => {
        renderDetails({
            ...completedAppointment,
            final_mileage: 0,
        })

        expect(
            getDetail("Mileage at service")
        ).toHaveTextContent(
            formatKm(0)
        )
    })

    it("omits mechanic notes when no completion notes exist", () => {
        renderDetails({
            ...completedAppointment,
            completion_notes: null,
        })

        expect(
            within(getDialog()).queryByText(
                "Mechanic's notes",
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it.each([
        "pending",
        "confirmed",
        "declined",
        "cancelled",
    ])(
        "does not display completed work for %s appointments",
        (status) => {
            renderDetails({
                ...completedAppointment,
                status,
            })

            expect(
                screen.queryByRole("region", {
                    name: "Work done",
                })
            ).not.toBeInTheDocument()
        }
    )

    // --------------------------------------------------
    // Appointment reviews
    // --------------------------------------------------

    it("displays the review section for completed appointments", () => {
        renderDetails(completedAppointment)

        expect(
            screen.getByRole("region", {
                name: "Appointment review",
            })
        ).toBeInTheDocument()
    })

    it("passes the selected appointment to ReviewSection", () => {
        renderDetails({
            ...completedAppointment,
            id: 999,
        })

        expect(
            screen.getByText(
                "Review for appointment 999"
            )
        ).toBeInTheDocument()
    })

    it.each([
        "pending",
        "confirmed",
        "declined",
        "cancelled",
    ])(
        "does not display a review section for %s appointments",
        (status) => {
            renderDetails({
                ...appointment,
                status,
            })

            expect(
                screen.queryByRole("region", {
                    name: "Appointment review",
                })
            ).not.toBeInTheDocument()
        }
    )

    // --------------------------------------------------
    // Appointment cancellation
    // --------------------------------------------------

    it.each([
        "pending",
        "confirmed",
    ])(
        "allows cancellation of %s appointments",
        (status) => {
            renderDetails({
                ...appointment,
                status,
            })

            expect(
                cancelButton()
            ).toBeEnabled()
        }
    )

    it.each([
        "declined",
        "completed",
        "cancelled",
    ])(
        "does not allow cancellation of %s appointments",
        (status) => {
            renderDetails({
                ...appointment,
                status,
            })

            expect(
                screen.queryByRole("button", {
                    name: "Cancel appointment",
                })
            ).not.toBeInTheDocument()
        }
    )

    it("calls onCancel when Cancel appointment is clicked", async () => {
        const user = userEvent.setup()

        const {
            onCancel,
        } = renderDetails()

        await user.click(
            cancelButton()
        )

        expect(
            onCancel
        ).toHaveBeenCalledTimes(1)
    })

    it("does not automatically cancel an appointment when rendered", () => {
        const {
            onCancel,
        } = renderDetails()

        expect(
            onCancel
        ).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Dynamic appointment updates
    // --------------------------------------------------

    it("updates the status and removes cancellation when completed", () => {
        const {
            updateAppointment,
        } = renderDetails()

        expect(
            cancelButton()
        ).toBeInTheDocument()

        updateAppointment(
            completedAppointment
        )

        expect(
            within(getDialog()).getByText(
                "Completed",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Cancel appointment",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole("region", {
                name: "Work done",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole("region", {
                name: "Appointment review",
            })
        ).toBeInTheDocument()
    })

    it("removes the completed work and review when another active appointment is selected", () => {
        const {
            updateAppointment,
        } = renderDetails(
            completedAppointment
        )

        updateAppointment({
            ...appointment,
            id: 402,
            status: "confirmed",
        })

        expect(
            within(getDialog()).getByText(
                "Approved",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            cancelButton()
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("region", {
                name: "Work done",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("region", {
                name: "Appointment review",
            })
        ).not.toBeInTheDocument()
    })

    it("updates the workshop and service information when another appointment is selected", () => {
        const {
            updateAppointment,
        } = renderDetails()

        updateAppointment({
            ...appointment,
            id: 403,
            shop: {
                id: 202,
                business_name: "Honda Service Center",
                location: "El Cajon, CA",
            },
            service: {
                id: 302,
                name: "Brake Service",
                price: 150,
            },
        })

        expect(
            screen.getByRole("dialog", {
                name: "Honda Service Center",
            })
        ).toBeInTheDocument()

        expect(
            getDetail("Service")
        ).toHaveTextContent(
            "Brake Service"
        )

        expect(
            getDetail("Where")
        ).toHaveTextContent(
            "El Cajon, CA"
        )
    })
})

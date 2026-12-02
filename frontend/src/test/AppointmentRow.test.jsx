
import { describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import AppointmentRow from "@/components/appointments/AppointmentRow"
import { formatDay, formatTime } from "@/lib/datetime"
import { appointmentStart } from "@/lib/appointments"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const motorcycle = {
    id: 101,
    year: 2024,
    make: "Harley-Davidson",
    model: "Street Glide",
    mileage: 12500,
}

const shop = {
    id: 201,
    business_name: "Precision Motorcycle Repair",
}

const service = {
    id: 301,
    name: "Oil Change",
}

const appointment = {
    id: 401,
    status: "pending",
    date: "2026-12-05",
    time: "18:30:00",
    shop,
    service,
    motorcycle,
}

const secondAppointment = {
    id: 402,
    status: "confirmed",
    date: "2026-12-10",
    time: "20:00:00",
    shop: {
        id: 202,
        business_name: "Honda Service Center",
    },
    service: {
        id: 302,
        name: "Brake Service",
    },
    motorcycle: {
        id: 102,
        year: 2023,
        make: "Honda",
        model: "Rebel",
        mileage: 5000,
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderRow(item = appointment) {
    const onView = vi.fn()

    const result = render(
        <ul>
            <AppointmentRow
                appointment={item}
                onView={onView}
            />
        </ul>
    )

    function updateRow(nextAppointment) {
        result.rerender(
            <ul>
                <AppointmentRow
                    appointment={nextAppointment}
                    onView={onView}
                />
            </ul>
        )
    }

    return {
        ...result,
        onView,
        updateRow,
    }
}

function getRow() {
    return screen.getByRole("listitem")
}

function viewButton() {
    return screen.getByRole("button", {
        name: /^view details/i,
    })
}

function timeElement() {
    return getRow().querySelector("time")
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("AppointmentRow", () => {

    // --------------------------------------------------
    // Row rendering and structure
    // --------------------------------------------------

    it("renders an appointment as a list item", () => {
        renderRow()

        expect(
            getRow()
        ).toBeInTheDocument()
    })

    it("renders the workshop name as a heading", () => {
        renderRow()

        expect(
            screen.getByRole("heading", {
                name: shop.business_name,
                level: 2,
            })
        ).toBeInTheDocument()
    })

    it("renders a semantic time element", () => {
        renderRow()

        expect(
            timeElement()
        ).toBeInTheDocument()
    })

    it("renders one View details button per appointment", () => {
        renderRow()

        expect(
            within(getRow()).getAllByRole(
                "button"
            )
        ).toHaveLength(1)

        expect(
            viewButton()
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Appointment status display
    // --------------------------------------------------

    it("displays Pending for pending appointments", () => {
        renderRow({
            ...appointment,
            status: "pending",
        })

        expect(
            screen.getByText("Pending", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays Approved for confirmed appointments", () => {
        renderRow({
            ...appointment,
            status: "confirmed",
        })

        expect(
            screen.getByText("Approved", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays Declined for declined appointments", () => {
        renderRow({
            ...appointment,
            status: "declined",
        })

        expect(
            screen.getByText("Declined", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays Completed for completed appointments", () => {
        renderRow({
            ...appointment,
            status: "completed",
        })

        expect(
            screen.getByText("Completed", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays Cancelled for cancelled appointments", () => {
        renderRow({
            ...appointment,
            status: "cancelled",
        })

        expect(
            screen.getByText("Cancelled", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Workshop, service and motorcycle information
    // --------------------------------------------------

    it("displays the correct workshop business name", () => {
        renderRow(secondAppointment)

        expect(
            screen.getByRole("heading", {
                name: "Honda Service Center",
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("heading", {
                name: shop.business_name,
            })
        ).not.toBeInTheDocument()
    })

    it("displays the requested maintenance service", () => {
        renderRow()

        expect(
            screen.getByText(/Oil Change/i)
        ).toBeInTheDocument()
    })

    it("displays the motorcycle year, make and model", () => {
        renderRow()

        expect(
            screen.getByText(
                /2024 Harley-Davidson Street Glide/i
            )
        ).toBeInTheDocument()
    })

    it("displays the correct service and motorcycle for another appointment", () => {
        renderRow(secondAppointment)

        expect(
            screen.getByText(
                /Brake Service.*2023 Honda Rebel/i
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(/Oil Change/i)
        ).not.toBeInTheDocument()
    })

    it("supports multi-word service names and motorcycle models", () => {
        renderRow({
            ...appointment,
            service: {
                id: 303,
                name: "Full Engine Diagnostic",
            },
            motorcycle: {
                id: 103,
                year: 2021,
                make: "Triumph",
                model: "Street Triple RS",
            },
        })

        expect(
            screen.getByText(
                /Full Engine Diagnostic.*2021 Triumph Street Triple RS/i
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Date, time and UTC formatting
    // --------------------------------------------------

    it("stores the appointment start as a UTC datetime attribute", () => {
        renderRow()

        expect(
            timeElement()
        ).toHaveAttribute(
            "datetime",
            "2026-12-05T18:30:00Z"
        )
    })

    it("displays the formatted appointment day", () => {
        renderRow()

        const start = appointmentStart(
            appointment
        )

        expect(
            timeElement()
        ).toHaveTextContent(
            formatDay(start)
        )
    })

    it("displays the formatted appointment time", () => {
        renderRow()

        const start = appointmentStart(
            appointment
        )

        expect(
            timeElement()
        ).toHaveTextContent(
            formatTime(start)
        )
    })

    it("displays both the formatted day and time", () => {
        renderRow()

        const start = appointmentStart(
            appointment
        )

        expect(
            timeElement()
        ).toHaveTextContent(
            `${formatDay(start)} · ${formatTime(start)}`
        )
    })

    it("preserves midnight UTC in the appointment datetime", () => {
        renderRow({
            ...appointment,
            date: "2026-12-01",
            time: "00:00:00",
        })

        expect(
            timeElement()
        ).toHaveAttribute(
            "datetime",
            "2026-12-01T00:00:00Z"
        )
    })

    // --------------------------------------------------
    // View details button and callback
    // --------------------------------------------------

    it("includes the workshop name in the accessible button name", () => {
        renderRow()

        expect(
            viewButton()
        ).toHaveAccessibleName(
            /view details\s*:\s*Precision Motorcycle Repair/i
        )
    })

    it("includes the appointment day and time in the accessible button name", () => {
        renderRow()

        const start = appointmentStart(
            appointment
        )

        const accessibleName =
            `View details: ${shop.business_name}, ` +
            `${formatDay(start)} · ${formatTime(start)}`

        expect(
            viewButton()
        ).toHaveAccessibleName(
            accessibleName
        )
    })

    it("passes the complete appointment to onView when clicked", async () => {
        const user = userEvent.setup()

        const { onView } = renderRow()

        await user.click(
            viewButton()
        )

        expect(
            onView
        ).toHaveBeenCalledWith(
            appointment
        )

        expect(
            onView
        ).toHaveBeenCalledTimes(1)
    })

    it("does not call onView automatically during rendering", () => {
        const { onView } = renderRow()

        expect(
            onView
        ).not.toHaveBeenCalled()
    })

    it("passes the correct appointment when different rows are clicked", async () => {
        const user = userEvent.setup()
        const onView = vi.fn()

        render(
            <ul>
                <AppointmentRow
                    appointment={appointment}
                    onView={onView}
                />

                <AppointmentRow
                    appointment={secondAppointment}
                    onView={onView}
                />
            </ul>
        )

        await user.click(
            screen.getByRole("button", {
                name: /view details.*Honda Service Center/i,
            })
        )

        await user.click(
            screen.getByRole("button", {
                name: /view details.*Precision Motorcycle Repair/i,
            })
        )

        expect(
            onView
        ).toHaveBeenNthCalledWith(
            1,
            secondAppointment
        )

        expect(
            onView
        ).toHaveBeenNthCalledWith(
            2,
            appointment
        )
    })

    // --------------------------------------------------
    // Dynamic updates
    // --------------------------------------------------

    it("updates the displayed status when an appointment is approved", () => {
        const { updateRow } = renderRow()

        updateRow({
            ...appointment,
            status: "confirmed",
        })

        expect(
            screen.getByText("Approved", {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByText("Pending", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("updates the displayed date and time when appointment props change", () => {
        const { updateRow } = renderRow()

        const updatedAppointment = {
            ...appointment,
            date: "2026-12-15",
            time: "21:45:00",
        }

        updateRow(
            updatedAppointment
        )

        const start = appointmentStart(
            updatedAppointment
        )

        expect(
            timeElement()
        ).toHaveAttribute(
            "datetime",
            "2026-12-15T21:45:00Z"
        )

        expect(
            timeElement()
        ).toHaveTextContent(
            formatDay(start)
        )

        expect(
            timeElement()
        ).toHaveTextContent(
            formatTime(start)
        )
    })

    it("passes the updated appointment to onView after props change", async () => {
        const user = userEvent.setup()

        const {
            updateRow,
            onView,
        } = renderRow()

        const updatedAppointment = {
            ...appointment,
            status: "completed",
        }

        updateRow(
            updatedAppointment
        )

        await user.click(
            viewButton()
        )

        expect(
            onView
        ).toHaveBeenCalledWith(
            updatedAppointment
        )

        expect(
            onView
        ).toHaveBeenCalledTimes(1)
    })
})

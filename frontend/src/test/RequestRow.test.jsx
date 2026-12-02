
import { describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import RequestRow from "@/components/workshop/RequestRow"
import {
    appointmentStart,
} from "@/lib/appointments"
import {
    formatDay,
    formatTime,
} from "@/lib/datetime"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const request = {
    id: 401,
    shop_id: 201,
    motorcycle_id: 101,
    service_id: 301,
    status: "pending",
    date: "2026-12-05",
    time: "18:30:00",
    rider: {
        id: 601,
        display_name: "Jordan Miller",
    },
    motorcycle: {
        id: 101,
        year: 2024,
        make: "Harley-Davidson",
        model: "Street Glide",
        mileage: 12500,
    },
    service: {
        id: 301,
        name: "Oil Change",
        price: 89.99,
    },
    notes: "Please inspect the oil filter.",
}

const secondRequest = {
    ...request,
    id: 402,
    motorcycle_id: 102,
    service_id: 302,
    date: "2026-12-10",
    time: "20:00:00",
    rider: {
        id: 602,
        display_name: "Alex Morgan",
    },
    motorcycle: {
        id: 102,
        year: 2023,
        make: "Honda",
        model: "Rebel",
        mileage: 5000,
    },
    service: {
        id: 302,
        name: "Brake Service",
        price: 150,
    },
    notes: "Check the front brakes.",
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderRow(overrides = {}) {
    const props = {
        request,
        accepting: false,
        onAccept: vi.fn(),
        onDecline: vi.fn(),
        ...overrides,
    }

    const result = render(
        <ul>
            <RequestRow {...props} />
        </ul>
    )

    return {
        ...result,
        props,
        onAccept: props.onAccept,
        onDecline: props.onDecline,
    }
}

function acceptButton() {
    return screen.getByRole("button", {
        name: /^Accept(?!ing)\s*.+request$/i,
    })
}

function declineButton() {
    return screen.getByRole("button", {
        name: /^Decline/i,
    })
}

function acceptingButton() {
    return screen.getByRole("button", {
        name: /^Accepting/i,
    })
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("RequestRow", () => {

    // --------------------------------------------------
    // Rendering and structure - 4 tests
    // --------------------------------------------------

    it("renders a booking request as a list item", () => {
        renderRow()

        expect(
            screen.getByRole("listitem")
        ).toBeInTheDocument()
    })

    it("renders the rider's name as a level-two heading", () => {
        renderRow()

        expect(
            screen.getByRole("heading", {
                name: "Jordan Miller",
                level: 2,
            })
        ).toBeInTheDocument()
    })

    it("renders an Accept button", () => {
        renderRow()

        expect(
            acceptButton()
        ).toBeInTheDocument()
    })

    it("renders a Decline button", () => {
        renderRow()

        expect(
            declineButton()
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Rider, motorcycle and service details - 5 tests
    // --------------------------------------------------

    it("displays the rider's name", () => {
        renderRow()

        expect(
            screen.getByText("Jordan Miller", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays the motorcycle's year", () => {
        renderRow()

        expect(
            screen.getByText(/2024 Harley-Davidson/i)
        ).toBeInTheDocument()
    })

    it("displays the motorcycle's make and model", () => {
        renderRow()

        expect(
            screen.getByText(
                /Harley-Davidson Street Glide/i
            )
        ).toBeInTheDocument()
    })

    it("displays the requested service", () => {
        renderRow()

        expect(
            screen.getByText(/Oil Change/i)
        ).toBeInTheDocument()
    })

    it("displays the motorcycle and service together", () => {
        renderRow()

        expect(
            screen.getByText(
                /2024 Harley-Davidson Street Glide.*Oil Change/i
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Appointment date and time - 4 tests
    // --------------------------------------------------

    it("renders the appointment inside a semantic time element", () => {
        const { container } = renderRow()

        expect(
            container.querySelector("time")
        ).toBeInTheDocument()
    })

    it("provides the correct machine-readable appointment timestamp", () => {
        const { container } = renderRow()

        expect(
            container.querySelector("time")
        ).toHaveAttribute(
            "datetime",
            "2026-12-05T18:30:00Z"
        )
    })

    it("displays the formatted appointment day", () => {
        const { container } = renderRow()

        expect(
            container.querySelector("time")
        ).toHaveTextContent(
            formatDay(appointmentStart(request))
        )
    })

    it("displays the formatted appointment time", () => {
        const { container } = renderRow()

        expect(
            container.querySelector("time")
        ).toHaveTextContent(
            formatTime(appointmentStart(request))
        )
    })

    // --------------------------------------------------
    // Optional rider notes - 4 tests
    // --------------------------------------------------

    it("displays the rider's appointment notes", () => {
        renderRow()

        expect(
            screen.getByText(
                /Please inspect the oil filter/i
            )
        ).toBeInTheDocument()
    })

    it("preserves multiline notes", () => {
        const notes = "Check the brakes.\nInspect the tires."

        renderRow({
            request: {
                ...request,
                notes,
            },
        })

        const paragraph = screen.getByText(
            /Check the brakes.*Inspect the tires/i
        )

        expect(paragraph).toHaveClass(
            "whitespace-pre-line"
        )

        expect(
            paragraph.textContent
        ).toContain(notes)
    })

    it("does not display a notes paragraph when notes are null", () => {
        const { container } = renderRow({
            request: {
                ...request,
                notes: null,
            },
        })

        expect(
            container.querySelector(
                "p.whitespace-pre-line"
            )
        ).not.toBeInTheDocument()
    })

    it("does not display a notes paragraph when notes are empty", () => {
        const { container } = renderRow({
            request: {
                ...request,
                notes: "",
            },
        })

        expect(
            container.querySelector(
                "p.whitespace-pre-line"
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Accept and Decline callbacks - 6 tests
    // --------------------------------------------------

    it("includes the rider's name in the Accept button's accessible name", () => {
        renderRow()

        expect(
            acceptButton()
        ).toHaveAccessibleName(
            /Accept\s*Jordan Miller's request/i
        )
    })

    it("includes the rider's name in the Decline button's accessible name", () => {
        renderRow()

        expect(
            declineButton()
        ).toHaveAccessibleName(
            /Decline\s*Jordan Miller's request/i
        )
    })

    it("passes the complete request to onAccept", async () => {
        const user = userEvent.setup()
        const { onAccept } = renderRow()

        await user.click(acceptButton())

        expect(onAccept).toHaveBeenCalledWith(
            request
        )

        expect(onAccept).toHaveBeenCalledTimes(1)
    })

    it("passes the complete request to onDecline", async () => {
        const user = userEvent.setup()
        const { onDecline } = renderRow()

        await user.click(declineButton())

        expect(onDecline).toHaveBeenCalledWith(
            request
        )

        expect(onDecline).toHaveBeenCalledTimes(1)
    })

    it("does not call onDecline when accepting", async () => {
        const user = userEvent.setup()
        const { onDecline } = renderRow()

        await user.click(acceptButton())

        expect(
            onDecline
        ).not.toHaveBeenCalled()
    })

    it("does not call onAccept when declining", async () => {
        const user = userEvent.setup()
        const { onAccept } = renderRow()

        await user.click(declineButton())

        expect(
            onAccept
        ).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Pending acceptance behavior - 5 tests
    // --------------------------------------------------

    it("enables both action buttons when acceptance is not pending", () => {
        renderRow()

        expect(acceptButton()).toBeEnabled()
        expect(declineButton()).toBeEnabled()
    })

    it("displays Accepting while acceptance is pending", () => {
        renderRow({
            accepting: true,
        })

        expect(
            acceptingButton()
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: /^Accept(?!ing)\s*.+request$/i,
            })
        ).not.toBeInTheDocument()
    })

    it("disables the Accept button while acceptance is pending", () => {
        renderRow({
            accepting: true,
        })

        expect(
            acceptingButton()
        ).toBeDisabled()
    })

    it("disables the Decline button while acceptance is pending", () => {
        renderRow({
            accepting: true,
        })

        expect(
            declineButton()
        ).toBeDisabled()
    })

    it("prevents both callbacks while acceptance is pending", async () => {
        const user = userEvent.setup()

        const {
            onAccept,
            onDecline,
        } = renderRow({
            accepting: true,
        })

        await user.click(acceptingButton())
        await user.click(declineButton())

        expect(
            onAccept
        ).not.toHaveBeenCalled()

        expect(
            onDecline
        ).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Dynamic updates - 2 tests
    // --------------------------------------------------

    it("restores both action buttons when acceptance is no longer pending", () => {
        const {
            rerender,
            props,
        } = renderRow({
            accepting: true,
        })

        expect(
            acceptingButton()
        ).toBeDisabled()

        rerender(
            <ul>
                <RequestRow
                    {...props}
                    accepting={false}
                />
            </ul>
        )

        expect(acceptButton()).toBeEnabled()
        expect(declineButton()).toBeEnabled()
    })

    it("renders multiple requests with independent action states and callbacks", async () => {
        const user = userEvent.setup()
        const onAccept = vi.fn()
        const onDecline = vi.fn()

        render(
            <ul>
                <RequestRow
                    request={request}
                    accepting={true}
                    onAccept={onAccept}
                    onDecline={onDecline}
                />

                <RequestRow
                    request={secondRequest}
                    accepting={false}
                    onAccept={onAccept}
                    onDecline={onDecline}
                />
            </ul>
        )

        const rows = screen.getAllByRole(
            "listitem"
        )

        expect(rows).toHaveLength(2)

        expect(
            within(rows[0]).getByRole(
                "button",
                { name: /^Accepting/i }
            )
        ).toBeDisabled()

        expect(
            within(rows[1]).getByRole(
                "heading",
                { name: "Alex Morgan" }
            )
        ).toBeInTheDocument()

        expect(
            within(rows[1]).getByText(
                /2023 Honda Rebel.*Brake Service/i
            )
        ).toBeInTheDocument()

        const secondAccept = within(
            rows[1]
        ).getByRole("button", {
            name: /^Accept(?!ing)\s*.+request$/i,
        })

        expect(secondAccept).toBeEnabled()

        await user.click(secondAccept)

        expect(onAccept).toHaveBeenCalledWith(
            secondRequest
        )

        expect(onAccept).toHaveBeenCalledTimes(1)
    })
})

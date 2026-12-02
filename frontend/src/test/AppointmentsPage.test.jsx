
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
    act,
    waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"

import AppointmentsPage from "@/pages/rider/AppointmentsPage"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"

// --------------------------------------------------
// API mocks
// --------------------------------------------------

vi.mock("@/api/client", async (importOriginal) => {
    const actual = await importOriginal()

    return {
        ...actual,
        api: {
            ...actual.api,
            delete: vi.fn(),
        },
    }
})

vi.mock("@/api/fetchAllPages", () => ({
    fetchAllPages: vi.fn(),
}))

// ReviewSection has its own independent test suite.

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

// ConfirmDialog will receive independent testing.
// This mock isolates the page's cancellation workflow.

vi.mock(
    "@/components/common/ConfirmDialog",
    () => ({
        default: ({
            open,
            onOpenChange,
            title,
            description,
            cancelLabel,
            confirmLabel,
            onConfirm,
        }) => {
            if (!open) return null

            return (
                <div role="dialog" aria-label={title}>
                    <h2>{title}</h2>
                    <p>{description}</p>

                    <button
                        onClick={() => onOpenChange(false)}
                    >
                        {cancelLabel}
                    </button>

                    <button onClick={onConfirm}>
                        {confirmLabel}
                    </button>
                </div>
            )
        },
    })
)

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

const pendingAppointment = {
    id: 401,
    shop_id: 201,
    motorcycle_id: 101,
    service_id: 301,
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
    motorcycle,
    mechanic: null,
    notes: "Please inspect the oil filter.",
    final_cost: null,
    final_mileage: null,
    completion_notes: null,
}

const confirmedAppointment = {
    ...pendingAppointment,
    id: 402,
    shop_id: 202,
    service_id: 302,
    status: "confirmed",
    date: "2026-12-10",
    time: "20:00:00",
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
    notes: null,
}

const completedAppointment = {
    ...pendingAppointment,
    id: 403,
    shop_id: 203,
    service_id: 303,
    status: "completed",
    date: "2026-11-25",
    shop: {
        id: 203,
        business_name: "Moto Performance",
        location: "Poway, CA",
    },
    service: {
        id: 303,
        name: "Tire Replacement",
        price: 200,
    },
    mechanic: {
        id: 501,
        display_name: "Alex Morgan",
    },
    final_cost: 225,
    final_mileage: 12400,
    completion_notes: "Installed new tires.",
}

const declinedAppointment = {
    ...pendingAppointment,
    id: 404,
    shop_id: 204,
    status: "declined",
    date: "2026-11-15",
    shop: {
        id: 204,
        business_name: "West Coast Motors",
        location: "San Diego, CA",
    },
}

const cancelledAppointment = {
    ...pendingAppointment,
    id: 405,
    shop_id: 205,
    status: "cancelled",
    date: "2026-11-20",
    shop: {
        id: 205,
        business_name: "Valley Motorcycle Shop",
        location: "Ramona, CA",
    },
}

const appointments = [
    declinedAppointment,
    confirmedAppointment,
    cancelledAppointment,
    pendingAppointment,
    completedAppointment,
]

const cancelledPending = {
    ...pendingAppointment,
    status: "cancelled",
}

const cancelledConfirmed = {
    ...confirmedAppointment,
    status: "cancelled",
}

const loadError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to retrieve appointments.",
        },
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function deferred() {
    let resolve
    let reject

    const promise = new Promise((res, rej) => {
        resolve = res
        reject = rej
    })

    return { promise, resolve, reject }
}

function renderPage() {
    return render(
        <MemoryRouter>
            <AppointmentsPage />
        </MemoryRouter>
    )
}

async function renderReady() {
    const result = renderPage()

    await screen.findByRole("heading", {
        name: pendingAppointment.shop.business_name,
    })

    return result
}

function appointmentRow(item) {
    const heading = screen.getByRole("heading", {
        name: item.shop.business_name,
    })

    return heading.closest("li")
}

function appointmentRows() {
    return screen.getAllByRole("listitem")
}

function rowShopNames() {
    return appointmentRows().map((row) =>
        within(row).getByRole("heading").textContent
    )
}

async function openDetails(
    user,
    item = pendingAppointment
) {
    await user.click(
        within(appointmentRow(item)).getByRole(
            "button",
            {
                name: /^View details/i,
            }
        )
    )

    return screen.findByRole("dialog", {
        name: item.shop.business_name,
    })
}

async function openCancellation(
    user,
    item = pendingAppointment
) {
    const details = await openDetails(user, item)

    await user.click(
        within(details).getByRole("button", {
            name: "Cancel appointment",
        })
    )

    return screen.findByRole("dialog", {
        name: `Cancel your appointment at ${item.shop.business_name}?`,
    })
}

async function confirmCancellation(
    user,
    item = pendingAppointment
) {
    const dialog = await openCancellation(
        user,
        item
    )

    await user.click(
        within(dialog).getByRole("button", {
            name: "Cancel appointment",
        })
    )
}

// --------------------------------------------------
// Reset mocks
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()

    fetchAllPages.mockResolvedValue(
        appointments
    )

    api.delete.mockResolvedValue({
        data: cancelledPending,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("AppointmentsPage", () => {

    // --------------------------------------------------
    // Page rendering and navigation - 4 tests
    // --------------------------------------------------

    it("renders the Appointments page heading", async () => {
        await renderReady()

        expect(
            screen.getByRole("heading", {
                name: "Appointments",
                level: 1,
            })
        ).toBeInTheDocument()
    })

    it("displays the Service bookings eyebrow", async () => {
        await renderReady()

        expect(
            screen.getByText("Service bookings")
        ).toBeInTheDocument()
    })

    it("provides a Find a Mechanic navigation link", async () => {
        await renderReady()

        expect(
            screen.getByRole("link", {
                name: "Find a Mechanic",
            })
        ).toHaveAttribute(
            "href",
            "/mechanics"
        )
    })

    it("does not display a cancellation notice initially", async () => {
        await renderReady()

        expect(
            screen.queryByText(
                /Your appointment at .* was cancelled/i
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Loading, errors and retry - 5 tests
    // --------------------------------------------------

    it("displays a loading message while retrieving appointments", async () => {
        const request = deferred()

        fetchAllPages.mockReturnValue(
            request.promise
        )

        renderPage()

        expect(
            screen.getByText(
                /Loading appointments/i
            )
        ).toBeInTheDocument()

        await act(async () => {
            request.resolve(appointments)
        })
    })

    it("retrieves appointments from the current rider endpoint", async () => {
        await renderReady()

        expect(
            fetchAllPages
        ).toHaveBeenCalledWith(
            "/appointments/me"
        )

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(1)
    })

    it("displays an error when appointment retrieval fails", async () => {
        fetchAllPages.mockRejectedValue(
            loadError
        )

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to retrieve appointments."
        )
    })

    it("provides a retry button after a loading error", async () => {
        fetchAllPages.mockRejectedValue(
            loadError
        )

        renderPage()

        expect(
            await screen.findByRole("button", {
                name: "Try again",
            })
        ).toBeInTheDocument()
    })

    it("successfully reloads appointments after retrying", async () => {
        const user = userEvent.setup()

        fetchAllPages
            .mockRejectedValueOnce(loadError)
            .mockResolvedValueOnce(appointments)

        renderPage()

        await user.click(
            await screen.findByRole("button", {
                name: "Try again",
            })
        )

        expect(
            await screen.findByRole("heading", {
                name: pendingAppointment.shop.business_name,
            })
        ).toBeInTheDocument()

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Empty appointment history - 3 tests
    // --------------------------------------------------

    it("displays an empty history message when no appointments exist", async () => {
        fetchAllPages.mockResolvedValue([])

        renderPage()

        expect(
            await screen.findByText(
                /No appointments yet/i
            )
        ).toBeInTheDocument()
    })

    it("provides mechanic navigation from the empty history", async () => {
        fetchAllPages.mockResolvedValue([])

        renderPage()

        await screen.findByText(
            /No appointments yet/i
        )

        const links = screen.getAllByRole(
            "link",
            {
                name: "Find a Mechanic",
            }
        )

        expect(links).toHaveLength(2)

        for (const link of links) {
            expect(link).toHaveAttribute(
                "href",
                "/mechanics"
            )
        }
    })

    it("does not render appointment rows when history is empty", async () => {
        fetchAllPages.mockResolvedValue([])

        renderPage()

        await screen.findByText(
            /No appointments yet/i
        )

        expect(
            screen.queryAllByRole("listitem")
        ).toHaveLength(0)

        expect(
            screen.queryByRole("button", {
                name: /^View details/i,
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Appointment display and sorting - 8 tests
    // --------------------------------------------------

    it("renders all five appointments", async () => {
        await renderReady()

        expect(
            appointmentRows()
        ).toHaveLength(5)
    })

    it("displays the correct pending status", async () => {
        await renderReady()

        expect(
            within(
                appointmentRow(pendingAppointment)
            ).getByText("Pending")
        ).toBeInTheDocument()
    })

    it("displays confirmed appointments as Approved", async () => {
        await renderReady()

        expect(
            within(
                appointmentRow(confirmedAppointment)
            ).getByText("Approved")
        ).toBeInTheDocument()
    })

    it("displays the correct completed status", async () => {
        await renderReady()

        expect(
            within(
                appointmentRow(completedAppointment)
            ).getByText("Completed")
        ).toBeInTheDocument()
    })

    it("displays declined and cancelled appointments", async () => {
        await renderReady()

        expect(
            within(
                appointmentRow(declinedAppointment)
            ).getByText("Declined")
        ).toBeInTheDocument()

        expect(
            within(
                appointmentRow(cancelledAppointment)
            ).getByText("Cancelled")
        ).toBeInTheDocument()
    })

    it("displays the service and motorcycle information", async () => {
        await renderReady()

        const row = appointmentRow(
            pendingAppointment
        )

        expect(
            within(row).getByText(
                /Oil Change.*2024 Harley-Davidson Street Glide/i
            )
        ).toBeInTheDocument()
    })

    it("places active appointments first in chronological order", async () => {
        await renderReady()

        expect(
            rowShopNames().slice(0, 2)
        ).toEqual([
            pendingAppointment.shop.business_name,
            confirmedAppointment.shop.business_name,
        ])
    })

    it("places inactive appointments afterward in reverse chronological order", async () => {
        await renderReady()

        expect(
            rowShopNames()
        ).toEqual([
            pendingAppointment.shop.business_name,
            confirmedAppointment.shop.business_name,
            completedAppointment.shop.business_name,
            cancelledAppointment.shop.business_name,
            declinedAppointment.shop.business_name,
        ])
    })

    // --------------------------------------------------
    // Appointment details dialog - 6 tests
    // --------------------------------------------------

    it("opens the selected appointment details", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDetails(user)

        expect(dialog).toBeInTheDocument()
    })

    it("displays the selected appointment's service and location", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDetails(user)

        expect(
            within(dialog).getByText(
                /Oil Change/i
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                "San Diego, CA"
            )
        ).toBeInTheDocument()
    })

    it("displays the correct details for another appointment", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDetails(
            user,
            confirmedAppointment
        )

        expect(
            within(dialog).getByText(
                /Brake Service/i
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                "El Cajon, CA"
            )
        ).toBeInTheDocument()
    })

    it("allows active appointments to be cancelled", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDetails(user)

        expect(
            within(dialog).getByRole("button", {
                name: "Cancel appointment",
            })
        ).toBeInTheDocument()
    })

    it("displays completed work and the review section for completed appointments", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDetails(
            user,
            completedAppointment
        )

        expect(
            within(dialog).getByRole("heading", {
                name: "Work done",
            })
        ).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                "Installed new tires."
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                "Review for appointment 403"
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).queryByRole("button", {
                name: "Cancel appointment",
            })
        ).not.toBeInTheDocument()
    })

    it("closes appointment details without modifying the appointment", async () => {
        const user = userEvent.setup()

        await renderReady()
        await openDetails(user)

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog", {
                    name: pendingAppointment.shop.business_name,
                })
            ).not.toBeInTheDocument()
        })

        expect(
            api.delete
        ).not.toHaveBeenCalled()

        expect(
            appointmentRows()
        ).toHaveLength(5)
    })

    // --------------------------------------------------
    // Cancellation confirmation - 5 tests
    // --------------------------------------------------

    it("opens a confirmation dialog before cancelling", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openCancellation(user)

        expect(dialog).toBeInTheDocument()
    })

    it("identifies the correct workshop in the confirmation title", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openCancellation(
            user,
            confirmedAppointment
        )

        expect(
            within(dialog).getByRole("heading", {
                name: "Cancel your appointment at Honda Service Center?",
            })
        ).toBeInTheDocument()
    })

    it("warns that cancellation releases the time slot", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openCancellation(user)

        expect(
            within(dialog).getByText(
                /the time opens up for other riders/i
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                /This can't be undone/i
            )
        ).toBeInTheDocument()
    })

    it("does not cancel an appointment before confirmation", async () => {
        const user = userEvent.setup()

        await renderReady()
        await openCancellation(user)

        expect(
            api.delete
        ).not.toHaveBeenCalled()
    })

    it("keeps the appointment when the rider selects Keep it", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openCancellation(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Keep it",
            })
        )

        expect(
            api.delete
        ).not.toHaveBeenCalled()

        expect(
            within(
                appointmentRow(pendingAppointment)
            ).getByText("Pending")
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("dialog", {
                name: /Cancel your appointment at/i,
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Cancellation API and state updates - 9 tests
    // --------------------------------------------------

    it("sends DELETE to the selected appointment endpoint", async () => {
        const user = userEvent.setup()

        await renderReady()
        await confirmCancellation(user)

        expect(
            api.delete
        ).toHaveBeenCalledWith(
            "/appointments/401"
        )

        expect(
            api.delete
        ).toHaveBeenCalledTimes(1)
    })

    it("uses the correct ID when cancelling another appointment", async () => {
        const user = userEvent.setup()

        api.delete.mockResolvedValue({
            data: cancelledConfirmed,
        })

        await renderReady()

        await confirmCancellation(
            user,
            confirmedAppointment
        )

        expect(
            api.delete
        ).toHaveBeenCalledWith(
            "/appointments/402"
        )
    })

    it("updates the appointment status to Cancelled", async () => {
        const user = userEvent.setup()

        await renderReady()
        await confirmCancellation(user)

        await waitFor(() => {
            expect(
                within(
                    appointmentRow(pendingAppointment)
                ).getByText("Cancelled")
            ).toBeInTheDocument()
        })
    })

    it("retains the cancelled appointment in the rider's history", async () => {
        const user = userEvent.setup()

        await renderReady()
        await confirmCancellation(user)

        await waitFor(() => {
            expect(
                within(
                    appointmentRow(pendingAppointment)
                ).getByText("Cancelled")
            ).toBeInTheDocument()
        })

        expect(
            appointmentRows()
        ).toHaveLength(5)
    })

    it("reorders the list after cancellation", async () => {
        const user = userEvent.setup()

        await renderReady()
        await confirmCancellation(user)

        await waitFor(() => {
            expect(
                rowShopNames()
            ).toEqual([
                confirmedAppointment.shop.business_name,
                pendingAppointment.shop.business_name,
                completedAppointment.shop.business_name,
                cancelledAppointment.shop.business_name,
                declinedAppointment.shop.business_name,
            ])
        })
    })

    it("displays a cancellation success notice", async () => {
        const user = userEvent.setup()

        await renderReady()
        await confirmCancellation(user)

        expect(
            await screen.findByText(
                "Your appointment at Precision Motorcycle Repair was cancelled."
            )
        ).toBeInTheDocument()
    })

    it("closes the confirmation dialog after successful cancellation", async () => {
        const user = userEvent.setup()

        await renderReady()
        await confirmCancellation(user)

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog", {
                    name: /Cancel your appointment at/i,
                })
            ).not.toBeInTheDocument()
        })
    })

    it("updates the selected appointment without refetching or changing other appointments", async () => {
        const user = userEvent.setup()

        await renderReady()
        await confirmCancellation(user)

        await screen.findByText(
            "Your appointment at Precision Motorcycle Repair was cancelled."
        )

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(1)

        expect(
            within(
                appointmentRow(confirmedAppointment)
            ).getByText("Approved")
        ).toBeInTheDocument()

        expect(
            within(
                appointmentRow(completedAppointment)
            ).getByText("Completed")
        ).toBeInTheDocument()

        expect(
            within(
                appointmentRow(declinedAppointment)
            ).getByText("Declined")
        ).toBeInTheDocument()
    })

    it("waits for the cancellation response before updating appointment history", async () => {
        const user = userEvent.setup()
        const request = deferred()

        api.delete.mockReturnValue(
            request.promise
        )

        await renderReady()
        await confirmCancellation(user)

        const row = appointmentRows().find(
            (item) => item.textContent.includes(
                pendingAppointment.shop.business_name
            )
        )

        expect(row).toHaveTextContent("Pending")

        expect(
            screen.queryByText(
                "Your appointment at Precision Motorcycle Repair was cancelled."
            )
        ).not.toBeInTheDocument()

        await act(async () => {
            request.resolve({
                data: cancelledPending,
            })
        })

        expect(
            await screen.findByText(
                "Your appointment at Precision Motorcycle Repair was cancelled."
            )
        ).toBeInTheDocument()

        expect(
            within(
                appointmentRow(pendingAppointment)
            ).getByText("Cancelled")
        ).toBeInTheDocument()
    })
})

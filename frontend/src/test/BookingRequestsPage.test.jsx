
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
    act,
    waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import BookingRequestsPage from "@/views/workshop/BookingRequestsPage"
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
            put: vi.fn(),
        },
    }
})

vi.mock("@/api/fetchAllPages", () => ({
    fetchAllPages: vi.fn(),
}))

// ConfirmDialog will be tested independently.

vi.mock("@/components/common/ConfirmDialog", () => ({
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

                <button onClick={() => onOpenChange(false)}>
                    {cancelLabel}
                </button>

                <button onClick={onConfirm}>
                    {confirmLabel}
                </button>
            </div>
        )
    },
}))

// --------------------------------------------------
// Test data
// --------------------------------------------------

const firstRequest = {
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
    ...firstRequest,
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

const thirdRequest = {
    ...firstRequest,
    id: 403,
    service_id: 303,
    date: "2026-12-15",
    rider: {
        id: 603,
        display_name: "Taylor Smith",
    },
    service: {
        id: 303,
        name: "Tire Replacement",
        price: 200,
    },
    notes: null,
}

const requests = [
    firstRequest,
    secondRequest,
    thirdRequest,
]

const loadError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to retrieve booking requests.",
        },
    },
}

const conflictError = {
    response: {
        status: 409,
        data: {
            detail: "The rider has already cancelled this appointment.",
        },
    },
}

const acceptError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to accept this booking.",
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
    return render(<BookingRequestsPage />)
}

async function renderReady() {
    const result = renderPage()

    await screen.findByRole("heading", {
        name: "Jordan Miller",
    })

    return result
}

function requestRow(request = firstRequest) {
    return screen.getByRole("heading", {
        name: request.rider.display_name,
    }).closest("li")
}

function acceptButton(request = firstRequest) {
    return within(requestRow(request)).getByRole(
        "button",
        {
            name: /^Accept(?!ing)\s*.+request$/i,
        }
    )
}

function declineButton(request = firstRequest) {
    return within(requestRow(request)).getByRole(
        "button",
        {
            name: /^Decline/i,
        }
    )
}

async function acceptRequest(
    user,
    request = firstRequest
) {
    await user.click(acceptButton(request))
}

async function openDecline(
    user,
    request = firstRequest
) {
    await user.click(declineButton(request))

    return screen.findByRole("dialog", {
        name: `Decline ${request.rider.display_name}'s request?`,
    })
}

async function declineRequest(
    user,
    request = firstRequest
) {
    const dialog = await openDecline(
        user,
        request
    )

    await user.click(
        within(dialog).getByRole("button", {
            name: "Decline request",
        })
    )
}

// --------------------------------------------------
// Reset mocks
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()

    fetchAllPages.mockResolvedValue(requests)

    api.put.mockResolvedValue({
        data: {
            ...firstRequest,
            status: "confirmed",
        },
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("BookingRequestsPage", () => {

    // --------------------------------------------------
    // Rendering and loading - 5 tests
    // --------------------------------------------------

    it("renders the Booking Requests heading", async () => {
        await renderReady()

        expect(
            screen.getByRole("heading", {
                name: "Booking Requests",
                level: 1,
            })
        ).toBeInTheDocument()
    })

    it("displays the loading message while retrieving requests", async () => {
        const request = deferred()

        fetchAllPages.mockReturnValue(
            request.promise
        )

        renderPage()

        expect(
            screen.getByText(
                /Loading booking requests/i
            )
        ).toBeInTheDocument()

        await act(async () => {
            request.resolve(requests)
        })
    })

    it("displays Requests from riders before loading finishes", async () => {
        const request = deferred()

        fetchAllPages.mockReturnValue(
            request.promise
        )

        renderPage()

        expect(
            screen.getByText("Requests from riders")
        ).toBeInTheDocument()

        await act(async () => {
            request.resolve(requests)
        })
    })

    it("retrieves only pending appointment requests", async () => {
        await renderReady()

        expect(
            fetchAllPages
        ).toHaveBeenCalledWith(
            "/appointments/me",
            { status: "pending" }
        )

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(1)
    })

    it("displays the number of requests awaiting response", async () => {
        await renderReady()

        expect(
            screen.getByText("3 awaiting response")
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Retrieval errors and retry - 4 tests
    // --------------------------------------------------

    it("displays an error when retrieval fails", async () => {
        fetchAllPages.mockRejectedValue(
            loadError
        )

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to retrieve booking requests."
        )
    })

    it("provides a retry button after retrieval fails", async () => {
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

    it("successfully reloads requests after retrying", async () => {
        const user = userEvent.setup()

        fetchAllPages
            .mockRejectedValueOnce(loadError)
            .mockResolvedValueOnce(requests)

        renderPage()

        await user.click(
            await screen.findByRole("button", {
                name: "Try again",
            })
        )

        expect(
            await screen.findByText(
                "3 awaiting response"
            )
        ).toBeInTheDocument()

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("does not display request rows after a retrieval failure", async () => {
        fetchAllPages.mockRejectedValue(
            loadError
        )

        renderPage()

        await screen.findByRole("alert")

        expect(
            screen.queryAllByRole("listitem")
        ).toHaveLength(0)
    })

    // --------------------------------------------------
    // Empty requests - 3 tests
    // --------------------------------------------------

    it("displays the empty requests message", async () => {
        fetchAllPages.mockResolvedValue([])

        renderPage()

        expect(
            await screen.findByText(
                "No requests waiting. New bookings from riders show up here."
            )
        ).toBeInTheDocument()
    })

    it("displays zero requests awaiting response", async () => {
        fetchAllPages.mockResolvedValue([])

        renderPage()

        expect(
            await screen.findByText(
                "0 awaiting response"
            )
        ).toBeInTheDocument()
    })

    it("does not display action buttons when there are no requests", async () => {
        fetchAllPages.mockResolvedValue([])

        renderPage()

        await screen.findByText(
            "0 awaiting response"
        )

        expect(
            screen.queryAllByRole("listitem")
        ).toHaveLength(0)

        expect(
            screen.queryByRole("button", {
                name: /^Accept/i,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: /^Decline/i,
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Request display - 5 tests
    // --------------------------------------------------

    it("renders all pending booking requests", async () => {
        await renderReady()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    it("preserves the request order returned by the backend", async () => {
        fetchAllPages.mockResolvedValue([
            thirdRequest,
            firstRequest,
            secondRequest,
        ])

        await renderReady()

        const names = screen
            .getAllByRole("listitem")
            .map((row) =>
                within(row).getByRole("heading").textContent
            )

        expect(names).toEqual([
            "Taylor Smith",
            "Jordan Miller",
            "Alex Morgan",
        ])
    })

    it("displays the correct rider and service details", async () => {
        await renderReady()

        expect(
            within(requestRow(firstRequest)).getByText(
                /Harley-Davidson Street Glide.*Oil Change/i
            )
        ).toBeInTheDocument()

        expect(
            within(requestRow(secondRequest)).getByText(
                /Honda Rebel.*Brake Service/i
            )
        ).toBeInTheDocument()
    })

    it("displays optional rider notes", async () => {
        await renderReady()

        expect(
            within(requestRow(firstRequest)).getByText(
                /Please inspect the oil filter/i
            )
        ).toBeInTheDocument()

        expect(
            within(requestRow(secondRequest)).getByText(
                /Check the front brakes/i
            )
        ).toBeInTheDocument()
    })

    it("provides enabled Accept and Decline buttons for every request", async () => {
        await renderReady()

        for (const request of requests) {
            expect(
                acceptButton(request)
            ).toBeEnabled()

            expect(
                declineButton(request)
            ).toBeEnabled()
        }
    })

    // --------------------------------------------------
    // Accepting requests - 8 tests
    // --------------------------------------------------

    it("sends the correct confirmed status payload", async () => {
        const user = userEvent.setup()

        await renderReady()
        await acceptRequest(user)

        expect(
            api.put
        ).toHaveBeenCalledWith(
            "/appointments/401/status",
            { status: "confirmed" }
        )

        expect(
            api.put
        ).toHaveBeenCalledTimes(1)
    })

    it("uses the selected appointment ID when accepting", async () => {
        const user = userEvent.setup()

        await renderReady()

        await acceptRequest(
            user,
            secondRequest
        )

        expect(
            api.put
        ).toHaveBeenCalledWith(
            "/appointments/402/status",
            { status: "confirmed" }
        )
    })

    it("removes an accepted request from the pending list", async () => {
        const user = userEvent.setup()

        await renderReady()
        await acceptRequest(user)

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: "Jordan Miller",
                })
            ).not.toBeInTheDocument()
        })

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(2)
    })

    it("updates the pending request counter after acceptance", async () => {
        const user = userEvent.setup()

        await renderReady()
        await acceptRequest(user)

        expect(
            await screen.findByText(
                "2 awaiting response"
            )
        ).toBeInTheDocument()
    })

    it("displays a successful acceptance notification", async () => {
        const user = userEvent.setup()

        await renderReady()
        await acceptRequest(user)

        expect(
            await screen.findByText(
                "Accepted Jordan Miller's booking for Oil Change."
            )
        ).toBeInTheDocument()
    })

    it("retains all unrelated pending requests", async () => {
        const user = userEvent.setup()

        await renderReady()
        await acceptRequest(user)

        await screen.findByText(
            "2 awaiting response"
        )

        expect(
            requestRow(secondRequest)
        ).toBeInTheDocument()

        expect(
            requestRow(thirdRequest)
        ).toBeInTheDocument()
    })

    it("updates the pending list without refetching requests", async () => {
        const user = userEvent.setup()

        await renderReady()
        await acceptRequest(user)

        await screen.findByText(
            "2 awaiting response"
        )

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(1)
    })

    it("displays the empty state after accepting the last request", async () => {
        const user = userEvent.setup()

        fetchAllPages.mockResolvedValue([
            firstRequest,
        ])

        await renderReady()
        await acceptRequest(user)

        expect(
            await screen.findByText(
                "0 awaiting response"
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                /No requests waiting/i
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Pending acceptance behavior - 5 tests
    // --------------------------------------------------

    it("displays Accepting while the request is being processed", async () => {
        const user = userEvent.setup()
        const pending = deferred()

        api.put.mockReturnValue(
            pending.promise
        )

        await renderReady()
        await acceptRequest(user)

        expect(
            within(requestRow()).getByRole(
                "button",
                { name: /^Accepting/i }
            )
        ).toBeInTheDocument()

        await act(async () => {
            pending.resolve({ data: {} })
        })
    })

    it("disables both action buttons on the request being accepted", async () => {
        const user = userEvent.setup()
        const pending = deferred()

        api.put.mockReturnValue(
            pending.promise
        )

        await renderReady()
        await acceptRequest(user)

        expect(
            within(requestRow()).getByRole(
                "button",
                { name: /^Accepting/i }
            )
        ).toBeDisabled()

        expect(
            declineButton()
        ).toBeDisabled()

        await act(async () => {
            pending.resolve({ data: {} })
        })
    })

    it("prevents repeated acceptance of the same pending request", async () => {
        const user = userEvent.setup()
        const pending = deferred()

        api.put.mockReturnValue(
            pending.promise
        )

        await renderReady()
        await acceptRequest(user)

        await user.click(
            within(requestRow()).getByRole(
                "button",
                { name: /^Accepting/i }
            )
        )

        expect(
            api.put
        ).toHaveBeenCalledTimes(1)

        await act(async () => {
            pending.resolve({ data: {} })
        })
    })

    it("keeps the request visible until acceptance succeeds", async () => {
        const user = userEvent.setup()
        const pending = deferred()

        api.put.mockReturnValue(
            pending.promise
        )

        await renderReady()
        await acceptRequest(user)

        expect(
            requestRow()
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "3 awaiting response"
            )
        ).toBeInTheDocument()

        await act(async () => {
            pending.resolve({ data: {} })
        })

        expect(
            await screen.findByText(
                "2 awaiting response"
            )
        ).toBeInTheDocument()
    })

    it("leaves unrelated requests actionable during acceptance", async () => {
        const user = userEvent.setup()
        const pending = deferred()

        api.put.mockReturnValue(
            pending.promise
        )

        await renderReady()
        await acceptRequest(user)

        expect(
            acceptButton(secondRequest)
        ).toBeEnabled()

        expect(
            declineButton(secondRequest)
        ).toBeEnabled()

        await act(async () => {
            pending.resolve({ data: {} })
        })
    })

    // --------------------------------------------------
    // Acceptance errors and retry - 6 tests
    // --------------------------------------------------

    it("displays the conflict error when a rider has cancelled", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValue(
            conflictError
        )

        await renderReady()
        await acceptRequest(user)

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "The rider has already cancelled this appointment."
        )
    })

    it("displays a general acceptance error", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValue(
            acceptError
        )

        await renderReady()
        await acceptRequest(user)

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to accept this booking."
        )
    })

    it("retains the request when acceptance fails", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValue(
            acceptError
        )

        await renderReady()
        await acceptRequest(user)

        await screen.findByRole("alert")

        expect(
            requestRow()
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "3 awaiting response"
            )
        ).toBeInTheDocument()
    })

    it("re-enables both action buttons after acceptance fails", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValue(
            acceptError
        )

        await renderReady()
        await acceptRequest(user)

        await screen.findByRole("alert")

        expect(
            acceptButton()
        ).toBeEnabled()

        expect(
            declineButton()
        ).toBeEnabled()
    })

    it("allows successful acceptance after a failed attempt", async () => {
        const user = userEvent.setup()

        api.put
            .mockRejectedValueOnce(acceptError)
            .mockResolvedValueOnce({
                data: {},
            })

        await renderReady()
        await acceptRequest(user)

        await screen.findByRole("alert")

        await acceptRequest(user)

        expect(
            await screen.findByText(
                "2 awaiting response"
            )
        ).toBeInTheDocument()

        expect(
            api.put
        ).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("does not display a success notification when acceptance fails", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValue(
            acceptError
        )

        await renderReady()
        await acceptRequest(user)

        await screen.findByRole("alert")

        expect(
            screen.queryByText(
                "Accepted Jordan Miller's booking for Oil Change."
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Decline confirmation - 5 tests
    // --------------------------------------------------

    it("opens a confirmation dialog before declining", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDecline(user)

        expect(dialog).toBeInTheDocument()
    })

    it("identifies the selected rider in the confirmation dialog", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDecline(
            user,
            secondRequest
        )

        expect(
            within(dialog).getByRole("heading", {
                name: "Decline Alex Morgan's request?",
            })
        ).toBeInTheDocument()
    })

    it("explains that declining releases the appointment time", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDecline(user)

        expect(
            within(dialog).getByText(
                /the time opens up for other riders/i
            )
        ).toBeInTheDocument()
    })

    it("does not send a decline request before confirmation", async () => {
        const user = userEvent.setup()

        await renderReady()
        await openDecline(user)

        expect(
            api.put
        ).not.toHaveBeenCalled()
    })

    it("retains the request when the workshop selects Keep it", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDecline(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Keep it",
            })
        )

        expect(
            api.put
        ).not.toHaveBeenCalled()

        expect(
            requestRow()
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "3 awaiting response"
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Declining requests - 8 tests
    // --------------------------------------------------

    it("sends the correct declined status payload", async () => {
        const user = userEvent.setup()

        await renderReady()
        await declineRequest(user)

        expect(
            api.put
        ).toHaveBeenCalledWith(
            "/appointments/401/status",
            { status: "declined" }
        )

        expect(
            api.put
        ).toHaveBeenCalledTimes(1)
    })

    it("uses the correct appointment ID when declining another request", async () => {
        const user = userEvent.setup()

        await renderReady()

        await declineRequest(
            user,
            secondRequest
        )

        expect(
            api.put
        ).toHaveBeenCalledWith(
            "/appointments/402/status",
            { status: "declined" }
        )
    })

    it("removes the declined request from the pending list", async () => {
        const user = userEvent.setup()

        await renderReady()
        await declineRequest(user)

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: "Jordan Miller",
                })
            ).not.toBeInTheDocument()
        })

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(2)
    })

    it("updates the request counter after declining", async () => {
        const user = userEvent.setup()

        await renderReady()
        await declineRequest(user)

        expect(
            await screen.findByText(
                "2 awaiting response"
            )
        ).toBeInTheDocument()
    })

    it("displays the decline success notification", async () => {
        const user = userEvent.setup()

        await renderReady()
        await declineRequest(user)

        expect(
            await screen.findByText(
                "Declined Jordan Miller's request. That time is open for booking again."
            )
        ).toBeInTheDocument()
    })

    it("closes the confirmation dialog after a successful decline", async () => {
        const user = userEvent.setup()

        await renderReady()
        await declineRequest(user)

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })
    })

    it("waits for the decline response before removing the request", async () => {
        const user = userEvent.setup()
        const pending = deferred()

        api.put.mockReturnValue(
            pending.promise
        )

        await renderReady()
        await declineRequest(user)

        expect(
            requestRow()
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "3 awaiting response"
            )
        ).toBeInTheDocument()

        await act(async () => {
            pending.resolve({ data: {} })
        })

        expect(
            await screen.findByText(
                "2 awaiting response"
            )
        ).toBeInTheDocument()
    })

    it("displays the empty state after declining the last request", async () => {
        const user = userEvent.setup()

        fetchAllPages.mockResolvedValue([
            firstRequest,
        ])

        await renderReady()
        await declineRequest(user)

        expect(
            await screen.findByText(
                "0 awaiting response"
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                /No requests waiting/i
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Combined workflow - 3 tests
    // --------------------------------------------------

    it("supports accepting one request and declining another", async () => {
        const user = userEvent.setup()

        await renderReady()

        await acceptRequest(
            user,
            firstRequest
        )

        await screen.findByText(
            "2 awaiting response"
        )

        await declineRequest(
            user,
            secondRequest
        )

        expect(
            await screen.findByText(
                "1 awaiting response"
            )
        ).toBeInTheDocument()

        expect(
            requestRow(thirdRequest)
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(1)

        expect(
            api.put
        ).toHaveBeenNthCalledWith(
            1,
            "/appointments/401/status",
            { status: "confirmed" }
        )

        expect(
            api.put
        ).toHaveBeenNthCalledWith(
            2,
            "/appointments/402/status",
            { status: "declined" }
        )
    })

    it("clears an earlier acceptance error after a successful decline", async () => {
        const user = userEvent.setup()

        api.put
            .mockRejectedValueOnce(acceptError)
            .mockResolvedValueOnce({
                data: {},
            })

        await renderReady()
        await acceptRequest(user)

        await screen.findByRole("alert")

        await declineRequest(user)

        await screen.findByText(
            "2 awaiting response"
        )

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("replaces the previous success notice with the latest successful action", async () => {
        const user = userEvent.setup()

        await renderReady()
        await acceptRequest(user)

        await screen.findByText(
            "Accepted Jordan Miller's booking for Oil Change."
        )

        await declineRequest(
            user,
            secondRequest
        )

        expect(
            await screen.findByText(
                "Declined Alex Morgan's request. That time is open for booking again."
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                "Accepted Jordan Miller's booking for Oil Change."
            )
        ).not.toBeInTheDocument()
    })
})

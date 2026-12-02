import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, within, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
    MemoryRouter,
    Routes,
    Route,
    useParams,
} from "react-router-dom"

import RideDetailsPage from "@/pages/rider/RideDetailsPage"
import { api } from "@/api/client"
import { formatDate, formatKm } from "@/lib/format"

// --------------------------------------------------
// API mocks
// --------------------------------------------------

vi.mock("@/api/client", async (importOriginal) => {
    const actual = await importOriginal()

    return {
        ...actual,
        api: {
            ...actual.api,
            get: vi.fn(),
            delete: vi.fn(),
        },
    }
})

// Mock the shared confirmation dialog to isolate
// RideDetailsPage's confirmation and deletion behavior.

vi.mock("@/components/common/ConfirmDialog", () => ({
    default: function MockConfirmDialog({
        open,
        onOpenChange,
        title,
        description,
        confirmLabel,
        onConfirm,
    }) {
        if (!open) return null

        return (
            <div role="dialog" aria-label={title}>
                <h2>{title}</h2>
                <p>{description}</p>

                <button onClick={() => onOpenChange(false)}>
                    Cancel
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

const motorcycle = {
    id: 101,
    make: "Harley-Davidson",
    model: "Street Glide",
    year: 2024,
    mileage: 12500,
    image_url: "https://example.com/motorcycle.jpg",
}

const ride = {
    id: 201,
    motorcycle_id: 101,
    title: "Pacific Coast Highway",
    ride_date: "2026-01-15",
    distance: 150.5,
    notes: "Beautiful coastal ride with ocean views.",
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function mockDetails({
    rideData = ride,
    motorcycleData = motorcycle,
} = {}) {
    api.get.mockImplementation(async (url) => {
        if (url === "/ride-logs/201") {
            return { data: rideData }
        }

        if (
            url === `/motorcycles/${rideData.motorcycle_id}`
        ) {
            return { data: motorcycleData }
        }

        throw new Error(`Unexpected GET: ${url}`)
    })

    api.delete.mockResolvedValue({
        data: null,
    })
}

function EditDestination() {
    const { id } = useParams()

    return <h1>Edit ride destination {id}</h1>
}

function renderDetails() {
    return render(
        <MemoryRouter
            initialEntries={["/rider/journal/201"]}
        >
            <Routes>
                <Route
                    path="/rider/journal/:id"
                    element={<RideDetailsPage />}
                />

                <Route
                    path="/rider/journal/:id/edit"
                    element={<EditDestination />}
                />

                <Route
                    path="/rider/journal"
                    element={<h1>Journal destination</h1>}
                />
            </Routes>
        </MemoryRouter>
    )
}

async function waitForDetails() {
    return screen.findByRole("heading", {
        level: 1,
        name: ride.title,
    })
}

async function openDeleteDialog(user) {
    await user.click(
        screen.getByRole("button", {
            name: "Delete ride",
        })
    )

    return screen.getByRole("dialog")
}

// --------------------------------------------------
// Setup
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()
    mockDetails()
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("RideDetailsPage", () => {

    // --------------------------------------------------
    // Loading and sequential API retrieval
    // --------------------------------------------------

    it("displays a loading status while the ride is pending", () => {
        api.get.mockReturnValue(
            new Promise(() => {})
        )

        renderDetails()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(/loading ride/i)
    })

    it("requests the ride and then its associated motorcycle", async () => {
        renderDetails()

        await waitForDetails()

        expect(api.get).toHaveBeenNthCalledWith(
            1,
            "/ride-logs/201"
        )

        expect(api.get).toHaveBeenNthCalledWith(
            2,
            "/motorcycles/101"
        )

        expect(api.get).toHaveBeenCalledTimes(2)
    })

    it("waits for the ride response before requesting the motorcycle", async () => {
        let resolveRide

        api.get.mockImplementation((url) => {
            if (url === "/ride-logs/201") {
                return new Promise((resolve) => {
                    resolveRide = resolve
                })
            }

            return Promise.resolve({
                data: motorcycle,
            })
        })

        renderDetails()

        expect(api.get).toHaveBeenCalledTimes(1)

        expect(api.get).not.toHaveBeenCalledWith(
            "/motorcycles/101"
        )

        resolveRide({
            data: ride,
        })

        await waitForDetails()

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles/101"
        )
    })

    it("removes the loading status after both requests succeed", async () => {
        renderDetails()

        await waitForDetails()

        expect(
            screen.queryByRole("status")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Ride information and formatting
    // --------------------------------------------------

    it("displays the ride title as the main heading", async () => {
        renderDetails()

        expect(
            await waitForDetails()
        ).toBeInTheDocument()
    })

    it("displays the formatted ride date", async () => {
        renderDetails()

        await waitForDetails()

        expect(
            screen.getByText(
                formatDate(ride.ride_date)
            )
        ).toBeInTheDocument()
    })

    it("displays the distance label and formatted distance", async () => {
        renderDetails()

        await waitForDetails()

        expect(
            screen.getByText("Distance")
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                formatKm(ride.distance)
            )
        ).toBeInTheDocument()
    })

    it("displays the full motorcycle year, make and model", async () => {
        renderDetails()

        await waitForDetails()

        expect(
            screen.getByText("Motorcycle", {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "2024 Harley-Davidson Street Glide"
            )
        ).toBeInTheDocument()
    })

    it("correctly displays a ride with zero distance", async () => {
        mockDetails({
            rideData: {
                ...ride,
                distance: 0,
            },
        })

        renderDetails()

        await waitForDetails()

        expect(
            screen.getByText(formatKm(0))
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Motorcycle photo
    // --------------------------------------------------

    it("displays the associated motorcycle photo", async () => {
        const { container } = renderDetails()

        await waitForDetails()

        const photo = container.querySelector("img")

        expect(photo).toBeInTheDocument()

        expect(photo).toHaveAttribute(
            "src",
            motorcycle.image_url
        )
    })

    it("renders the banner photo as decorative", async () => {
        const { container } = renderDetails()

        await waitForDetails()

        expect(
            container.querySelector("img")
        ).toHaveAttribute("alt", "")

        expect(
            screen.queryByRole("img")
        ).not.toBeInTheDocument()
    })

    it("continues displaying ride details when no photo is available", async () => {
        mockDetails({
            motorcycleData: {
                ...motorcycle,
                image_url: null,
            },
        })

        const { container } = renderDetails()

        await waitForDetails()

        expect(
            container.querySelector("img")
        ).not.toBeInTheDocument()

        expect(
            screen.getByText(
                "2024 Harley-Davidson Street Glide"
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                formatKm(ride.distance)
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Ride notes
    // --------------------------------------------------

    it("displays the Ride notes heading and saved notes", async () => {
        renderDetails()

        await waitForDetails()

        const section = screen.getByRole("region", {
            name: "Ride notes",
        })

        expect(
            within(section).getByRole("heading", {
                name: "Ride notes",
            })
        ).toBeInTheDocument()

        expect(
            within(section).getByText(ride.notes)
        ).toBeInTheDocument()
    })

    it("displays a fallback message when notes are null", async () => {
        mockDetails({
            rideData: {
                ...ride,
                notes: null,
            },
        })

        renderDetails()

        await waitForDetails()

        expect(
            screen.getByText("No notes for this ride.")
        ).toBeInTheDocument()
    })

    it("displays a fallback message when notes are empty", async () => {
        mockDetails({
            rideData: {
                ...ride,
                notes: "",
            },
        })

        renderDetails()

        await waitForDetails()

        expect(
            screen.getByText("No notes for this ride.")
        ).toBeInTheDocument()
    })

    it("preserves line breaks in multiline ride notes", async () => {
        const notes =
            "Stopped for lunch.\nContinued along the coast."

        mockDetails({
            rideData: {
                ...ride,
                notes,
            },
        })

        renderDetails()

        await waitForDetails()

        const paragraph = within(
            screen.getByRole("region", {
                name: "Ride notes",
            })
        ).getByText(
            /stopped for lunch/i
        )

        expect(paragraph.textContent).toBe(notes)

        expect(paragraph).toHaveClass(
            "whitespace-pre-line"
        )
    })

    // --------------------------------------------------
    // Navigation and editing
    // --------------------------------------------------

    it("provides a link back to the Riding Journal", async () => {
        renderDetails()

        await waitForDetails()

        expect(
            screen.getByRole("link", {
                name: "Back to Riding Journal",
            })
        ).toHaveAttribute(
            "href",
            "/rider/journal"
        )
    })

    it("returns to the journal when the back link is clicked", async () => {
        const user = userEvent.setup()

        renderDetails()

        await waitForDetails()

        await user.click(
            screen.getByRole("link", {
                name: "Back to Riding Journal",
            })
        )

        expect(
            screen.getByRole("heading", {
                name: "Journal destination",
            })
        ).toBeInTheDocument()
    })

    it("navigates to the correct ride edit page", async () => {
        const user = userEvent.setup()

        renderDetails()

        await waitForDetails()

        const editLink = screen.getByRole("link", {
            name: "Edit Ride",
        })

        expect(editLink).toHaveAttribute(
            "href",
            "/rider/journal/201/edit"
        )

        await user.click(editLink)

        expect(
            screen.getByRole("heading", {
                name: "Edit ride destination 201",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Delete confirmation and API interaction
    // --------------------------------------------------

    it("keeps the delete confirmation closed initially", async () => {
        renderDetails()

        await waitForDetails()

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole("button", {
                name: "Delete ride",
            })
        ).toBeInTheDocument()

        expect(api.delete).not.toHaveBeenCalled()
    })

    it("opens a confirmation dialog identifying the ride", async () => {
        const user = userEvent.setup()

        renderDetails()

        await waitForDetails()

        const dialog = await openDeleteDialog(user)

        expect(dialog).toHaveAccessibleName(
            'Delete "Pacific Coast Highway"?'
        )

        expect(dialog).toHaveTextContent(
            "This removes the ride from your journal."
        )

        expect(dialog).toHaveTextContent(
            "This can't be undone."
        )

        expect(api.delete).not.toHaveBeenCalled()
    })

    it("cancels deletion without sending an API request", async () => {
        const user = userEvent.setup()

        renderDetails()

        await waitForDetails()

        const dialog = await openDeleteDialog(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Cancel",
            })
        )

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole("heading", {
                name: ride.title,
            })
        ).toBeInTheDocument()

        expect(api.delete).not.toHaveBeenCalled()
    })

    it("deletes the correct ride and returns to the journal", async () => {
        const user = userEvent.setup()

        renderDetails()

        await waitForDetails()

        const dialog = await openDeleteDialog(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Delete ride",
            })
        )

        expect(api.delete).toHaveBeenCalledWith(
            "/ride-logs/201"
        )

        expect(api.delete).toHaveBeenCalledTimes(1)

        expect(
            await screen.findByRole("heading", {
                name: "Journal destination",
            })
        ).toBeInTheDocument()
    })

    it("waits for successful deletion before navigating away", async () => {
        const user = userEvent.setup()

        let resolveDelete

        api.delete.mockReturnValue(
            new Promise((resolve) => {
                resolveDelete = resolve
            })
        )

        renderDetails()

        await waitForDetails()

        const dialog = await openDeleteDialog(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Delete ride",
            })
        )

        expect(api.delete).toHaveBeenCalledTimes(1)

        expect(
            screen.queryByRole("heading", {
                name: "Journal destination",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole("heading", {
                name: ride.title,
            })
        ).toBeInTheDocument()

        resolveDelete({
            data: null,
        })

        await waitFor(() => {
            expect(
                screen.getByRole("heading", {
                    name: "Journal destination",
                })
            ).toBeInTheDocument()
        })
    })

    // --------------------------------------------------
    // Error handling
    // --------------------------------------------------

    it("displays a helpful message when the ride is not found", async () => {
        api.get.mockRejectedValueOnce({
            response: {
                status: 404,
                data: {
                    detail: "Not found",
                },
            },
        })

        renderDetails()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "This ride isn't in your journal."
        )

        expect(api.get).toHaveBeenCalledTimes(1)

        expect(
            screen.queryByRole("button", {
                name: "Delete ride",
            })
        ).not.toBeInTheDocument()
    })

    it("displays general API errors and provides a back link", async () => {
        api.get.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Unable to load ride details.",
                },
            },
        })

        renderDetails()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load ride details."
        )

        expect(
            screen.getByRole("link", {
                name: "Back to Riding Journal",
            })
        ).toHaveAttribute(
            "href",
            "/rider/journal"
        )

        expect(
            screen.queryByRole("status")
        ).not.toBeInTheDocument()
    })

    it("handles errors when retrieving the associated motorcycle", async () => {
        api.get.mockImplementation(async (url) => {
            if (url === "/ride-logs/201") {
                return { data: ride }
            }

            throw {
                response: {
                    status: 500,
                    data: {
                        detail: "Unable to load motorcycle.",
                    },
                },
            }
        })

        renderDetails()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load motorcycle."
        )

        expect(api.get).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("link", {
                name: "Edit Ride",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Delete ride",
            })
        ).not.toBeInTheDocument()
    })
})

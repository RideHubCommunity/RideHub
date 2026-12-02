import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
    MemoryRouter,
    Routes,
    Route,
    useParams,
} from "react-router-dom"

import RideFormPage from "@/pages/rider/RideFormPage"
import { api } from "@/api/client"
import { todayDateString } from "@/lib/format"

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
            post: vi.fn(),
            put: vi.fn(),
        },
    }
})

// --------------------------------------------------
// Test data
// --------------------------------------------------

const motorcycles = [
    {
        id: 101,
        make: "Harley-Davidson",
        model: "Street Glide",
        year: 2024,
        mileage: 12500,
    },
    {
        id: 102,
        make: "Honda",
        model: "Rebel",
        year: 2023,
        mileage: 5000,
    },
]

const existingRide = {
    id: 201,
    motorcycle_id: 102,
    title: "Pacific Coast Highway",
    ride_date: "2026-01-15",
    distance: 150.5,
    notes: "Beautiful coastal ride.",
}

const savedRide = {
    id: 301,
    motorcycle_id: 101,
    title: "Weekend Adventure",
    ride_date: "2026-01-20",
    distance: 125.5,
    notes: "Great weather.",
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function mockForm({
    motorcycleData = motorcycles,
    rideData = existingRide,
} = {}) {
    api.get.mockImplementation(async (url) => {
        if (url === "/motorcycles") {
            return { data: motorcycleData }
        }

        if (url === "/ride-logs/201") {
            return { data: rideData }
        }

        throw new Error(`Unexpected GET: ${url}`)
    })

    api.post.mockResolvedValue({
        data: savedRide,
    })

    api.put.mockResolvedValue({
        data: {
            ...existingRide,
            title: "Updated Ride",
        },
    })
}

function RideDestination() {
    const { id } = useParams()

    return <h1>Ride details {id}</h1>
}

function renderForm(isEdit = false) {
    return render(
        <MemoryRouter
            initialEntries={[
                isEdit
                    ? "/rider/journal/201/edit"
                    : "/rider/journal/new",
            ]}
        >
            <Routes>
                <Route
                    path="/rider/journal/new"
                    element={<RideFormPage />}
                />

                <Route
                    path="/rider/journal/:id/edit"
                    element={<RideFormPage />}
                />

                <Route
                    path="/rider/journal/:id"
                    element={<RideDestination />}
                />

                <Route
                    path="/rider/journal"
                    element={<h1>Journal destination</h1>}
                />

                <Route
                    path="/rider/garage"
                    element={<h1>Garage destination</h1>}
                />
            </Routes>
        </MemoryRouter>
    )
}

async function waitForForm() {
    await screen.findByRole("button", {
        name: "Save Ride",
    })
}

function titleField() {
    return screen.getByLabelText(/^ride title/i)
}

function dateField() {
    return screen.getByLabelText(/^date/i)
}

function motorcycleField() {
    return screen.getByRole("combobox", {
        name: /motorcycle/i,
    })
}

function distanceField() {
    return screen.getByLabelText(/^distance/i)
}

function notesField() {
    return screen.getByLabelText(/^notes/i)
}

function saveButton() {
    return screen.getByRole("button", {
        name: "Save Ride",
    })
}

async function fillRide(user, {
    title = "Weekend Adventure",
    date = "2026-01-20",
    motorcycleId = "101",
    distance = "125.5",
    notes = "Great weather.",
} = {}) {
    await user.clear(titleField())
    await user.type(titleField(), title)

    fireEvent.change(dateField(), {
        target: { value: date },
    })

    await user.selectOptions(
        motorcycleField(),
        motorcycleId
    )

    await user.clear(distanceField())
    await user.type(distanceField(), distance)

    await user.clear(notesField())

    if (notes) {
        await user.type(notesField(), notes)
    }
}

// --------------------------------------------------
// Setup
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()
    mockForm()
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("RideFormPage", () => {

    // --------------------------------------------------
    // Loading and API retrieval
    // --------------------------------------------------

    it("displays a loading status while motorcycles are loading", () => {
        api.get.mockReturnValue(
            new Promise(() => {})
        )

        renderForm()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(/loading/i)

        expect(
            screen.queryByRole("button", {
                name: "Save Ride",
            })
        ).not.toBeInTheDocument()
    })

    it("requests only motorcycles when adding a ride", async () => {
        renderForm()

        await waitForForm()

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles"
        )

        expect(api.get).toHaveBeenCalledTimes(1)

        expect(
            screen.queryByRole("status")
        ).not.toBeInTheDocument()
    })

    it("requests motorcycles and the existing ride when editing", async () => {
        renderForm(true)

        await waitForForm()

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles"
        )

        expect(api.get).toHaveBeenCalledWith(
            "/ride-logs/201"
        )

        expect(api.get).toHaveBeenCalledTimes(2)
    })

    // --------------------------------------------------
    // Add ride form and default values
    // --------------------------------------------------

    it("renders the add ride page heading", async () => {
        renderForm()

        await waitForForm()

        expect(
            screen.getByRole("heading", {
                name: "Add a ride",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText("Manual ride entry")
        ).toBeInTheDocument()
    })

    it("renders all ride entry fields", async () => {
        renderForm()

        await waitForForm()

        expect(titleField()).toBeInTheDocument()
        expect(dateField()).toBeInTheDocument()
        expect(motorcycleField()).toBeInTheDocument()
        expect(distanceField()).toBeInTheDocument()
        expect(notesField()).toBeInTheDocument()
    })

    it("initializes title, distance and notes as empty", async () => {
        renderForm()

        await waitForForm()

        expect(titleField()).toHaveValue("")
        expect(distanceField()).toHaveValue(null)
        expect(notesField()).toHaveValue("")
    })

    it("defaults the ride date to today", async () => {
        renderForm()

        await waitForForm()

        expect(dateField()).toHaveValue(
            todayDateString()
        )
    })

    it("selects the first motorcycle and displays all available bikes", async () => {
        renderForm()

        await waitForForm()

        expect(motorcycleField()).toHaveValue("101")

        expect(
            screen.getByRole("option", {
                name: "2024 Harley-Davidson Street Glide",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole("option", {
                name: "2023 Honda Rebel",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Input validation
    // --------------------------------------------------

    it("requires title, date, motorcycle and distance but not notes", async () => {
        renderForm()

        await waitForForm()

        expect(titleField()).toBeRequired()
        expect(dateField()).toBeRequired()
        expect(motorcycleField()).toBeRequired()
        expect(distanceField()).toBeRequired()
        expect(notesField()).not.toBeRequired()
    })

    it("limits ride titles to 200 characters", async () => {
        renderForm()

        await waitForForm()

        expect(titleField()).toHaveAttribute(
            "maxlength",
            "200"
        )
    })

    it("prevents future ride dates through date constraints", async () => {
        renderForm()

        await waitForForm()

        expect(dateField()).toHaveAttribute(
            "max",
            todayDateString()
        )

        fireEvent.change(dateField(), {
            target: { value: "2099-12-31" },
        })

        expect(dateField()).toBeInvalid()
        expect(dateField().validity.rangeOverflow).toBe(true)
    })

    it("rejects negative distances and supports decimal distances", async () => {
        renderForm()

        await waitForForm()

        expect(distanceField()).toHaveAttribute(
            "min",
            "0"
        )

        expect(distanceField()).toHaveAttribute(
            "step",
            "0.1"
        )

        fireEvent.change(distanceField(), {
            target: { value: "-10" },
        })

        expect(distanceField()).toBeInvalid()

        fireEvent.change(distanceField(), {
            target: { value: "125.5" },
        })

        expect(distanceField()).toBeValid()
    })

    it("does not submit an incomplete required form", async () => {
        const user = userEvent.setup()

        renderForm()

        await waitForForm()

        await user.click(saveButton())

        expect(titleField()).toBeInvalid()
        expect(distanceField()).toBeInvalid()

        expect(api.post).not.toHaveBeenCalled()
        expect(api.put).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Creating rides
    // --------------------------------------------------

    it("submits a new ride using POST with the correct payload", async () => {
        const user = userEvent.setup()

        renderForm()

        await waitForForm()
        await fillRide(user)
        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/ride-logs",
            {
                motorcycle_id: 101,
                title: "Weekend Adventure",
                ride_date: "2026-01-20",
                distance: 125.5,
                notes: "Great weather.",
            }
        )

        expect(api.put).not.toHaveBeenCalled()
    })

    it("trims whitespace from the title and notes", async () => {
        const user = userEvent.setup()

        renderForm()

        await waitForForm()

        await fillRide(user, {
            title: "  Weekend Adventure  ",
            notes: "  Great weather.  ",
        })

        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/ride-logs",
            expect.objectContaining({
                title: "Weekend Adventure",
                notes: "Great weather.",
            })
        )
    })

    it("omits notes from a new ride when notes are empty", async () => {
        const user = userEvent.setup()

        renderForm()

        await waitForForm()

        await fillRide(user, {
            notes: "",
        })

        await user.click(saveButton())

        const payload = api.post.mock.calls[0][1]

        expect(payload).not.toHaveProperty("notes")
    })

    it("submits the selected motorcycle ID and zero distance as numbers", async () => {
        const user = userEvent.setup()

        renderForm()

        await waitForForm()

        await fillRide(user, {
            motorcycleId: "102",
            distance: "0",
        })

        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/ride-logs",
            expect.objectContaining({
                motorcycle_id: 102,
                distance: 0,
            })
        )
    })

    it("navigates to the newly saved ride details page", async () => {
        const user = userEvent.setup()

        renderForm()

        await waitForForm()
        await fillRide(user)
        await user.click(saveButton())

        expect(
            await screen.findByRole("heading", {
                name: "Ride details 301",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Editing existing rides
    // --------------------------------------------------

    it("renders the edit ride heading", async () => {
        renderForm(true)

        await waitForForm()

        expect(
            screen.getByRole("heading", {
                name: "Edit ride",
            })
        ).toBeInTheDocument()
    })

    it("prefills all fields with the existing ride information", async () => {
        renderForm(true)

        await waitForForm()

        expect(titleField()).toHaveValue(
            existingRide.title
        )

        expect(dateField()).toHaveValue(
            existingRide.ride_date
        )

        expect(motorcycleField()).toHaveValue("102")

        expect(distanceField()).toHaveValue(150.5)

        expect(notesField()).toHaveValue(
            existingRide.notes
        )
    })

    it("updates an existing ride using PUT instead of POST", async () => {
        const user = userEvent.setup()

        renderForm(true)

        await waitForForm()

        await fillRide(user, {
            title: "Updated Ride",
            motorcycleId: "101",
            distance: "200.5",
            notes: "Updated ride notes.",
        })

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/ride-logs/201",
            {
                motorcycle_id: 101,
                title: "Updated Ride",
                ride_date: "2026-01-20",
                distance: 200.5,
                notes: "Updated ride notes.",
            }
        )

        expect(api.post).not.toHaveBeenCalled()
    })

    it("sends null when existing ride notes are cleared", async () => {
        const user = userEvent.setup()

        renderForm(true)

        await waitForForm()

        await user.clear(notesField())
        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/ride-logs/201",
            expect.objectContaining({
                notes: null,
            })
        )
    })

    it("navigates to the existing ride details after saving edits", async () => {
        const user = userEvent.setup()

        renderForm(true)

        await waitForForm()

        await user.clear(titleField())
        await user.type(titleField(), "Updated Ride")
        await user.click(saveButton())

        expect(
            await screen.findByRole("heading", {
                name: "Ride details 201",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Saving state, errors and retry
    // --------------------------------------------------

    it("disables the save button while a request is pending", async () => {
        const user = userEvent.setup()

        api.post.mockReturnValue(
            new Promise(() => {})
        )

        renderForm()

        await waitForForm()
        await fillRide(user)
        await user.click(saveButton())

        const button = screen.getByRole("button", {
            name: /saving/i,
        })

        expect(button).toBeDisabled()

        await user.click(button)

        expect(api.post).toHaveBeenCalledTimes(1)
    })

    it("displays submission errors and preserves entered form data", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValueOnce({
            response: {
                status: 400,
                data: {
                    detail: "Unable to save this ride.",
                },
            },
        })

        renderForm()

        await waitForForm()
        await fillRide(user)
        await user.click(saveButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to save this ride."
        )

        expect(titleField()).toHaveValue(
            "Weekend Adventure"
        )

        expect(dateField()).toHaveValue(
            "2026-01-20"
        )

        expect(distanceField()).toHaveValue(125.5)

        expect(notesField()).toHaveValue(
            "Great weather."
        )

        expect(saveButton()).toBeEnabled()
    })

    it("allows retry after a failed ride submission", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Temporary server error.",
                },
            },
        })

        renderForm()

        await waitForForm()
        await fillRide(user)
        await user.click(saveButton())

        await screen.findByRole("alert")

        await user.click(saveButton())

        expect(
            await screen.findByRole("heading", {
                name: "Ride details 301",
            })
        ).toBeInTheDocument()

        expect(api.post).toHaveBeenCalledTimes(2)
    })

    it("displays a helpful message when an existing ride is not found", async () => {
        api.get.mockImplementation(async (url) => {
            if (url === "/motorcycles") {
                return { data: motorcycles }
            }

            throw {
                response: {
                    status: 404,
                    data: {
                        detail: "Not found",
                    },
                },
            }
        })

        renderForm(true)

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "This ride isn't in your journal."
        )

        expect(
            screen.queryByRole("button", {
                name: "Save Ride",
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Missing motorcycles and navigation
    // --------------------------------------------------

    it("displays general errors when form data cannot be loaded", async () => {
        api.get.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Unable to load motorcycles.",
                },
            },
        })

        renderForm()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load motorcycles."
        )

        expect(
            screen.queryByRole("button", {
                name: "Save Ride",
            })
        ).not.toBeInTheDocument()
    })

    it("directs riders without motorcycles to the garage", async () => {
        const user = userEvent.setup()

        mockForm({
            motorcycleData: [],
        })

        renderForm()

        const link = await screen.findByRole("link", {
            name: "Add one to your garage",
        })

        expect(link).toHaveAttribute(
            "href",
            "/rider/garage"
        )

        expect(
            screen.queryByRole("button", {
                name: "Save Ride",
            })
        ).not.toBeInTheDocument()

        await user.click(link)

        expect(
            screen.getByRole("heading", {
                name: "Garage destination",
            })
        ).toBeInTheDocument()
    })

    it("returns to the journal when leaving a new ride form", async () => {
        const user = userEvent.setup()

        renderForm()

        await waitForForm()

        const link = screen.getByRole("link", {
            name: "Back to Riding Journal",
        })

        expect(link).toHaveAttribute(
            "href",
            "/rider/journal"
        )

        await user.type(
            titleField(),
            "Unsaved ride"
        )

        await user.click(link)

        expect(
            screen.getByRole("heading", {
                name: "Journal destination",
            })
        ).toBeInTheDocument()

        expect(api.post).not.toHaveBeenCalled()
    })

    it("returns to ride details when leaving the edit form", async () => {
        const user = userEvent.setup()

        renderForm(true)

        await waitForForm()

        const link = screen.getByRole("link", {
            name: "Back to ride",
        })

        expect(link).toHaveAttribute(
            "href",
            "/rider/journal/201"
        )

        await user.clear(titleField())
        await user.type(titleField(), "Unsaved edit")

        await user.click(link)

        expect(
            screen.getByRole("heading", {
                name: "Ride details 201",
            })
        ).toBeInTheDocument()

        expect(api.put).not.toHaveBeenCalled()
    })
})

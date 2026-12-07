import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Routes, Route } from "react-router-dom"

import JournalPage from "@/views/rider/JournalPage"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { formatKm } from "@/lib/format"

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
        },
    }
})

vi.mock("@/api/fetchAllPages", () => ({
    fetchAllPages: vi.fn(),
}))

// --------------------------------------------------
// Test data
// --------------------------------------------------

const motorcycle1 = {
    id: 101,
    make: "Harley-Davidson",
    model: "Street Glide",
    year: 2024,
    mileage: 12500,
    image_url: "https://example.com/harley.jpg",
}

const motorcycle2 = {
    id: 102,
    make: "Honda",
    model: "Rebel",
    year: 2023,
    mileage: 5000,
    image_url: "https://example.com/honda.jpg",
}

const motorcycles = [motorcycle1, motorcycle2]

function localDateString(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, "0")
    const day = String(date.getDate()).padStart(2, "0")

    return `${year}-${month}-${day}`
}

const today = new Date()

const previousMonth = new Date(
    today.getFullYear(),
    today.getMonth() - 1,
    15
)

const rides = [
    {
        id: 201,
        motorcycle_id: 101,
        title: "Pacific Coast Highway",
        ride_date: localDateString(today),
        distance: 150,
        notes: "Beautiful coastal ride.",
    },
    {
        id: 202,
        motorcycle_id: 102,
        title: "Mountain Adventure",
        ride_date: localDateString(previousMonth),
        distance: 250,
        notes: "Mountain roads.",
    },
    {
        id: 203,
        motorcycle_id: 101,
        title: "Sunday Morning Ride",
        ride_date: localDateString(previousMonth),
        distance: 100,
        notes: null,
    },
]

const overdueReminder = {
    id: 301,
    motorcycle_id: 101,
    title: "Overdue oil change",
    due_date: "2000-01-01",
    due_mileage: 12000,
    completed: false,
}

const soonReminder = {
    id: 302,
    motorcycle_id: 101,
    title: "Upcoming tire inspection",
    due_date: localDateString(today),
    due_mileage: 12500,
    completed: false,
}

const completedReminder = {
    ...overdueReminder,
    id: 303,
    title: "Completed brake service",
    completed: true,
}

const otherBikeReminder = {
    ...overdueReminder,
    id: 304,
    motorcycle_id: 102,
    title: "Honda service reminder",
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function mockJournal({
    rideData = rides,
    motorcycleData = motorcycles,
    reminderData = [],
} = {}) {
    fetchAllPages.mockResolvedValue(rideData)

    api.get.mockImplementation(async (url) => {
        switch (url) {
            case "/motorcycles":
                return { data: motorcycleData }

            case "/reminders":
                return { data: reminderData }

            default:
                throw new Error(`Unexpected GET: ${url}`)
        }
    })
}

function renderJournal() {
    return render(
        <MemoryRouter initialEntries={["/rider/journal"]}>
            <Routes>
                <Route
                    path="/rider/journal"
                    element={<JournalPage />}
                />

                <Route
                    path="/rider/journal/new"
                    element={<h1>Add ride destination</h1>}
                />

                <Route
                    path="/rider/journal/:id"
                    element={<h1>Ride details destination</h1>}
                />

                <Route
                    path="/rider/garage"
                    element={<h1>Garage destination</h1>}
                />

                <Route
                    path="/rider/garage/:id"
                    element={<h1>Motorcycle details destination</h1>}
                />
            </Routes>
        </MemoryRouter>
    )
}

async function waitForJournal() {
    return screen.findByRole("heading", {
        name: "Riding Journal",
    })
}

function getStat(label) {
    const term = screen.getByText(label, {
        exact: true,
    })

    return term.parentElement
}

function getCurrentBike() {
    return screen.getByRole("complementary", {
        name: "Current motorcycle",
    })
}

// --------------------------------------------------
// Test setup
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()
    mockJournal()
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("JournalPage", () => {

    // --------------------------------------------------
    // Loading and data retrieval
    // --------------------------------------------------

    it("displays a loading status while data is pending", () => {
        fetchAllPages.mockReturnValue(
            new Promise(() => {})
        )

        renderJournal()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(/loading your rides/i)
    })

    it("requests rides, motorcycles and reminders", async () => {
        renderJournal()

        await waitForJournal()

        expect(fetchAllPages).toHaveBeenCalledWith(
            "/ride-logs"
        )

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles"
        )

        expect(api.get).toHaveBeenCalledWith(
            "/reminders"
        )

        expect(api.get).toHaveBeenCalledTimes(2)
    })

    it("removes the loading status after data is retrieved", async () => {
        renderJournal()

        await waitForJournal()

        expect(
            screen.queryByRole("status")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Page rendering and navigation
    // --------------------------------------------------

    it("renders the journal and recent rides headings", async () => {
        renderJournal()

        await waitForJournal()

        expect(
            screen.getByRole("heading", {
                name: "Recent rides",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText("Your road, remembered")
        ).toBeInTheDocument()
    })

    it("renders all retrieved rides", async () => {
        renderJournal()

        await waitForJournal()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)

        for (const ride of rides) {
            expect(
                screen.getByRole("heading", {
                    name: ride.title,
                })
            ).toBeInTheDocument()
        }
    })

    it("navigates to the add ride page", async () => {
        const user = userEvent.setup()

        renderJournal()

        await waitForJournal()

        const link = screen.getByRole("link", {
            name: "Add a ride",
        })

        expect(link).toHaveAttribute(
            "href",
            "/rider/journal/new"
        )

        await user.click(link)

        expect(
            screen.getByRole("heading", {
                name: "Add ride destination",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Ride statistics
    // --------------------------------------------------

    it("displays the total distance of all rides", async () => {
        renderJournal()

        await waitForJournal()

        expect(
            getStat("Total distance")
        ).toHaveTextContent(formatKm(500))
    })

    it("displays the total number of logged rides", async () => {
        renderJournal()

        await waitForJournal()

        expect(
            getStat("Rides logged")
        ).toHaveTextContent("3")
    })

    it("displays the longest ride and its title", async () => {
        renderJournal()

        await waitForJournal()

        const stat = getStat("Longest ride")

        expect(stat).toHaveTextContent(formatKm(250))
        expect(stat).toHaveTextContent("Mountain Adventure")
    })

    it("displays the distance ridden this month", async () => {
        renderJournal()

        await waitForJournal()

        expect(
            getStat("This month")
        ).toHaveTextContent(formatKm(150))
    })

    // --------------------------------------------------
    // Motorcycle filtering
    // --------------------------------------------------

    it("displays a filter containing all motorcycles", async () => {
        renderJournal()

        await waitForJournal()

        const filter = screen.getByRole("combobox", {
            name: "Show rides for",
        })

        expect(filter).toHaveValue("all")

        expect(
            within(filter).getByRole("option", {
                name: "All motorcycles",
            })
        ).toBeInTheDocument()

        expect(
            within(filter).getByRole("option", {
                name: "2024 Harley-Davidson Street Glide",
            })
        ).toBeInTheDocument()

        expect(
            within(filter).getByRole("option", {
                name: "2023 Honda Rebel",
            })
        ).toBeInTheDocument()
    })

    it("filters rides by the selected motorcycle", async () => {
        const user = userEvent.setup()

        renderJournal()

        await waitForJournal()

        await user.selectOptions(
            screen.getByRole("combobox"),
            "102"
        )

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(1)

        expect(
            screen.getByRole("heading", {
                name: "Mountain Adventure",
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("heading", {
                name: "Pacific Coast Highway",
            })
        ).not.toBeInTheDocument()
    })

    it("recalculates statistics for the selected motorcycle", async () => {
        const user = userEvent.setup()

        renderJournal()

        await waitForJournal()

        await user.selectOptions(
            screen.getByRole("combobox"),
            "101"
        )

        expect(
            getStat("Total distance")
        ).toHaveTextContent(formatKm(250))

        expect(
            getStat("Rides logged")
        ).toHaveTextContent("2")

        expect(
            getStat("Longest ride")
        ).toHaveTextContent(formatKm(150))

        expect(
            getStat("Longest ride")
        ).toHaveTextContent("Pacific Coast Highway")
    })

    it("restores all rides when the filter is reset", async () => {
        const user = userEvent.setup()

        renderJournal()

        await waitForJournal()

        const filter = screen.getByRole("combobox")

        await user.selectOptions(filter, "102")

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(1)

        await user.selectOptions(filter, "all")

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)

        expect(
            getStat("Total distance")
        ).toHaveTextContent(formatKm(500))

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    it("hides the motorcycle filter when only one bike exists", async () => {
        mockJournal({
            motorcycleData: [motorcycle1],
            rideData: rides.filter(
                (ride) => ride.motorcycle_id === 101
            ),
        })

        renderJournal()

        await waitForJournal()

        expect(
            screen.queryByRole("combobox")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Current motorcycle
    // --------------------------------------------------

    it("displays the motorcycle associated with the latest ride", async () => {
        mockJournal({
            motorcycleData: [
                motorcycle2,
                motorcycle1,
            ],
        })

        renderJournal()

        await waitForJournal()

        const panel = getCurrentBike()

        expect(panel).toHaveTextContent(
            "2024 Harley-Davidson Street Glide"
        )

        expect(panel).toHaveTextContent(
            "Current mileage"
        )

        expect(panel).toHaveTextContent(
            formatKm(12500)
        )
    })

    it("uses the first garage motorcycle when no rides exist", async () => {
        mockJournal({
            rideData: [],
            motorcycleData: [
                motorcycle2,
                motorcycle1,
            ],
        })

        renderJournal()

        await waitForJournal()

        expect(
            getCurrentBike()
        ).toHaveTextContent("2023 Honda Rebel")
    })

    it("keeps the current motorcycle unchanged when filtering rides", async () => {
        const user = userEvent.setup()

        renderJournal()

        await waitForJournal()

        await user.selectOptions(
            screen.getByRole("combobox"),
            "102"
        )

        expect(
            getCurrentBike()
        ).toHaveTextContent(
            "2024 Harley-Davidson Street Glide"
        )
    })

    it("navigates to the current motorcycle details", async () => {
        const user = userEvent.setup()

        renderJournal()

        await waitForJournal()

        const link = within(getCurrentBike()).getByRole(
            "link",
            { name: "Details" }
        )

        expect(link).toHaveAttribute(
            "href",
            "/rider/garage/101"
        )

        await user.click(link)

        expect(
            screen.getByRole("heading", {
                name: "Motorcycle details destination",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Empty states
    // --------------------------------------------------

    it("displays a helpful empty state when no rides exist", async () => {
        mockJournal({
            rideData: [],
        })

        renderJournal()

        await waitForJournal()

        expect(
            screen.getByText("No rides logged yet.")
        ).toBeInTheDocument()

        expect(
            getStat("Total distance")
        ).toHaveTextContent(formatKm(0))

        expect(
            getStat("Rides logged")
        ).toHaveTextContent("0")

        expect(
            screen.getByRole("link", {
                name: "Add a ride",
            })
        ).toBeInTheDocument()
    })

    it("directs users without motorcycles to their garage", async () => {
        const user = userEvent.setup()

        mockJournal({
            rideData: [],
            motorcycleData: [],
        })

        renderJournal()

        await waitForJournal()

        expect(
            screen.queryByRole("link", {
                name: "Add a ride",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("complementary")
        ).not.toBeInTheDocument()

        const garageLink = screen.getByRole("link", {
            name: "Add one to your garage",
        })

        expect(garageLink).toHaveAttribute(
            "href",
            "/rider/garage"
        )

        await user.click(garageLink)

        expect(
            screen.getByRole("heading", {
                name: "Garage destination",
            })
        ).toBeInTheDocument()
    })

    it("displays an empty state when the selected bike has no rides", async () => {
        const user = userEvent.setup()

        mockJournal({
            rideData: rides.filter(
                (ride) => ride.motorcycle_id === 101
            ),
        })

        renderJournal()

        await waitForJournal()

        await user.selectOptions(
            screen.getByRole("combobox"),
            "102"
        )

        expect(
            screen.getByText("No rides logged yet.")
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("listitem")
        ).not.toBeInTheDocument()

        expect(
            getStat("Rides logged")
        ).toHaveTextContent("0")
    })

    // --------------------------------------------------
    // Service reminders
    // --------------------------------------------------

    it("displays an overdue reminder for the current motorcycle", async () => {
        mockJournal({
            reminderData: [overdueReminder],
        })

        renderJournal()

        await waitForJournal()

        const panel = getCurrentBike()

        expect(panel).toHaveTextContent(
            "Service coming up"
        )

        expect(panel).toHaveTextContent(
            overdueReminder.title
        )
    })

    it("prioritizes overdue reminders over upcoming reminders", async () => {
        mockJournal({
            reminderData: [
                soonReminder,
                overdueReminder,
            ],
        })

        renderJournal()

        await waitForJournal()

        const panel = getCurrentBike()

        expect(panel).toHaveTextContent(
            overdueReminder.title
        )

        expect(panel).not.toHaveTextContent(
            soonReminder.title
        )
    })

    it("ignores completed reminders", async () => {
        mockJournal({
            reminderData: [completedReminder],
        })

        renderJournal()

        await waitForJournal()

        const panel = getCurrentBike()

        expect(panel).not.toHaveTextContent(
            "Service coming up"
        )

        expect(panel).not.toHaveTextContent(
            completedReminder.title
        )
    })

    it("ignores reminders belonging to other motorcycles", async () => {
        mockJournal({
            reminderData: [otherBikeReminder],
        })

        renderJournal()

        await waitForJournal()

        const panel = getCurrentBike()

        expect(panel).not.toHaveTextContent(
            "Service coming up"
        )

        expect(panel).not.toHaveTextContent(
            otherBikeReminder.title
        )
    })

    // --------------------------------------------------
    // Error handling and retry
    // --------------------------------------------------

    it("displays an API error and retry button", async () => {
        fetchAllPages.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Unable to load ride history.",
                },
            },
        })

        renderJournal()

        const alert = await screen.findByRole("alert")

        expect(alert).toHaveTextContent(
            "Unable to load ride history."
        )

        expect(
            within(alert).getByRole("button", {
                name: "Try again",
            })
        ).toBeInTheDocument()
    })

    it("successfully reloads the journal after a failed request", async () => {
        const user = userEvent.setup()

        fetchAllPages.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Temporary journal error.",
                },
            },
        })

        renderJournal()

        await screen.findByRole("alert")

        await user.click(
            screen.getByRole("button", {
                name: "Try again",
            })
        )

        await waitForJournal()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)

        expect(fetchAllPages).toHaveBeenCalledTimes(2)
        expect(api.get).toHaveBeenCalledTimes(4)
    })
})

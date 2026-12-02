
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest"
import {
    render,
    screen,
    within,
    waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
    MemoryRouter,
    Routes,
    Route,
    useLocation,
} from "react-router-dom"

import SavedItemsPage from "@/pages/shared/SavedItemsPage"
import { api } from "@/api/client"
import { formatMoney } from "@/lib/format"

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
            delete: vi.fn(),
        },
    }
})

// --------------------------------------------------
// Test data
// --------------------------------------------------

const exhaust = {
    id: 701,
    title: "Harley-Davidson Touring Exhaust",
    description: "Excellent condition touring exhaust.",
    category: "Exhaust",
    compatibility: "Harley-Davidson Touring",
    condition: "like_new",
    status: "active",
    price: 250,
    location: "San Diego, CA",
    photo_url: "https://example.com/exhaust.jpg",
    created_at: "2026-11-20T12:00:00Z",
    seller_id: 601,
    seller: {
        id: 601,
        display_name: "Jordan Miller",
    },
}

const helmet = {
    ...exhaust,
    id: 702,
    title: "Full Face Motorcycle Helmet",
    description: "Brand new motorcycle helmet.",
    category: "Helmets",
    compatibility: null,
    condition: "new",
    status: "active",
    price: 175,
    location: "El Cajon, CA",
    photo_url: null,
    seller_id: 602,
    seller: {
        id: 602,
        display_name: "Alex Morgan",
    },
}

const soldSeat = {
    ...exhaust,
    id: 703,
    title: "Motorcycle Touring Seat",
    description: "Comfortable touring seat.",
    category: "Seats",
    compatibility: null,
    condition: "good",
    status: "sold",
    price: 120,
    location: "Ramona, CA",
    photo_url: null,
    seller_id: 603,
    seller: {
        id: 603,
        display_name: "Taylor Smith",
    },
}

const listings = [
    exhaust,
    helmet,
    soldSeat,
]

const loadError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to retrieve saved items.",
        },
    },
}

const removeError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to remove saved item.",
        },
    },
}

const missingError = {
    response: {
        status: 404,
        data: {
            detail: "Saved listing was not found.",
        },
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function Destination({ title }) {
    const location = useLocation()

    return (
        <>
            <h1>{title}</h1>

            <pre data-testid="navigation-state">
                {JSON.stringify(location.state)}
            </pre>
        </>
    )
}

function renderPage() {
    const user = userEvent.setup()

    return {
        ...render(
            <MemoryRouter initialEntries={["/saved-items"]}>
                <Routes>
                    <Route
                        path="/saved-items"
                        element={<SavedItemsPage />}
                    />

                    <Route
                        path="/marketplace"
                        element={
                            <Destination title="Marketplace destination" />
                        }
                    />

                    <Route
                        path="/messages"
                        element={
                            <Destination title="Messages destination" />
                        }
                    />
                </Routes>
            </MemoryRouter>
        ),
        user,
    }
}

async function readyPage() {
    const result = renderPage()

    await screen.findByRole("heading", {
        name: exhaust.title,
        exact: true,
    })

    return result
}

function listingRow(item = exhaust) {
    return screen.getByRole("heading", {
        name: item.title,
        exact: true,
    }).closest("li")
}

function viewButton(item = exhaust) {
    return within(
        listingRow(item)
    ).getByRole("button", {
        name: /^View/i,
    })
}

function removeButton(item = exhaust) {
    return within(
        listingRow(item)
    ).getByRole("button", {
        name: /^Remove(?!ing)/i,
    })
}

function removingButton(item = exhaust) {
    return within(
        listingRow(item)
    ).getByRole("button", {
        name: /^Removing/i,
    })
}

async function openDetails(user, item = exhaust) {
    await user.click(viewButton(item))

    return screen.getByRole("dialog", {
        name: item.title,
    })
}

function savedButton(dialog) {
    return within(dialog).getByRole("button", {
        name: "Saved",
        exact: true,
    })
}

function navigationState() {
    return JSON.parse(
        screen.getByTestId("navigation-state").textContent
    )
}

beforeEach(() => {
    vi.resetAllMocks()

    api.get.mockResolvedValue({
        data: listings,
    })

    api.delete.mockResolvedValue({
        data: null,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("SavedItemsPage", () => {

    // --------------------------------------------------
    // Page rendering and loading - 5 tests
    // --------------------------------------------------

    it("renders the Saved Items heading and introduction", async () => {
        await readyPage()

        expect(
            screen.getByRole("heading", {
                name: "Saved Items",
                level: 1,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText("Collected for later")
        ).toBeInTheDocument()
    })

    it("renders the accessible Saved parts section", async () => {
        await readyPage()

        expect(
            screen.getByRole("region", {
                name: "Saved parts",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole("heading", {
                name: "Saved parts",
                level: 2,
            })
        ).toBeInTheDocument()
    })

    it("displays the Open marketplace navigation link", async () => {
        await readyPage()

        expect(
            screen.getByRole("link", {
                name: "Open marketplace",
            })
        ).toHaveAttribute("href", "/marketplace")
    })

    it("displays a loading status while retrieving saved items", () => {
        api.get.mockReturnValue(
            new Promise(() => {})
        )

        renderPage()

        expect(
            screen.getByText(/^Loading saved items/i)
        ).toHaveAttribute("role", "status")

        expect(
            screen.queryByRole("listitem")
        ).not.toBeInTheDocument()
    })

    it("replaces the loading state with saved listing rows", async () => {
        await readyPage()

        expect(
            screen.queryByText(/^Loading saved items/i)
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    // --------------------------------------------------
    // Retrieval and error recovery - 4 tests
    // --------------------------------------------------

    it("retrieves saved listings from the correct API endpoint", async () => {
        await readyPage()

        expect(api.get).toHaveBeenCalledWith(
            "/marketplace/saved"
        )

        expect(api.get).toHaveBeenCalledTimes(1)
    })

    it("displays a retrieval error and retry action", async () => {
        api.get.mockRejectedValueOnce(loadError)

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to retrieve saved items."
        )

        expect(
            screen.getByRole("button", {
                name: "Try again",
            })
        ).toBeEnabled()
    })

    it("retries retrieval successfully after an error", async () => {
        api.get.mockRejectedValueOnce(loadError)

        const { user } = renderPage()

        await screen.findByRole("alert")

        await user.click(
            screen.getByRole("button", {
                name: "Try again",
            })
        )

        await screen.findByRole("heading", {
            name: exhaust.title,
        })

        expect(api.get).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("displays the loading state again during a retry", async () => {
        api.get
            .mockRejectedValueOnce(loadError)
            .mockReturnValueOnce(
                new Promise(() => {})
            )

        const { user } = renderPage()

        await screen.findByRole("alert")

        await user.click(
            screen.getByRole("button", {
                name: "Try again",
            })
        )

        expect(
            screen.getByText(/^Loading saved items/i)
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Listing display and formatting - 7 tests
    // --------------------------------------------------

    it("preserves the saved listing order returned by the backend", async () => {
        await readyPage()

        const titles = screen
            .getAllByRole("listitem")
            .map((row) =>
                within(row).getByRole("heading").textContent
            )

        expect(titles).toEqual([
            exhaust.title,
            helmet.title,
            soldSeat.title,
        ])
    })

    it("includes both active and sold saved listings", async () => {
        await readyPage()

        expect(listingRow(exhaust)).toBeInTheDocument()
        expect(listingRow(helmet)).toBeInTheDocument()
        expect(listingRow(soldSeat)).toBeInTheDocument()
    })

    it("displays a Sold badge only for sold listings", async () => {
        await readyPage()

        expect(
            within(listingRow(soldSeat)).getByText(
                "Sold",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            within(listingRow(exhaust)).queryByText(
                "Active",
                { exact: true }
            )
        ).not.toBeInTheDocument()

        expect(
            within(listingRow(exhaust)).queryByText(
                "Sold",
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it("displays formatted prices for saved listings", async () => {
        await readyPage()

        for (const item of listings) {
            expect(
                within(listingRow(item)).getByText(
                    formatMoney(item.price),
                    { exact: true }
                )
            ).toBeInTheDocument()
        }
    })

    it("displays human-readable listing conditions", async () => {
        await readyPage()

        expect(
            listingRow(exhaust)
        ).toHaveTextContent("Like new")

        expect(
            listingRow(helmet)
        ).toHaveTextContent("New")

        expect(
            listingRow(soldSeat)
        ).toHaveTextContent("Good")
    })

    it("uses compatibility when available and category as a fallback", async () => {
        await readyPage()

        expect(
            listingRow(exhaust)
        ).toHaveTextContent(
            "Harley-Davidson Touring"
        )

        expect(
            listingRow(helmet)
        ).toHaveTextContent("Helmets")

        expect(
            listingRow(soldSeat)
        ).toHaveTextContent("Seats")
    })

    it("displays each listing location and available row actions", async () => {
        await readyPage()

        for (const item of listings) {
            expect(
                listingRow(item)
            ).toHaveTextContent(item.location)

            expect(viewButton(item)).toBeEnabled()
            expect(removeButton(item)).toBeEnabled()
        }
    })

    // --------------------------------------------------
    // Empty states and navigation - 4 tests
    // --------------------------------------------------

    it("displays the empty saved items message", async () => {
        api.get.mockResolvedValueOnce({
            data: [],
        })

        renderPage()

        expect(
            await screen.findByText(
                /Nothing saved yet\./i
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("listitem")
        ).not.toBeInTheDocument()
    })

    it("provides a marketplace link inside the empty state", async () => {
        api.get.mockResolvedValueOnce({
            data: [],
        })

        renderPage()

        await screen.findByText(
            /Nothing saved yet\./i
        )

        expect(
            screen.getByRole("link", {
                name: "Marketplace",
                exact: true,
            })
        ).toHaveAttribute("href", "/marketplace")
    })

    it("navigates to Marketplace using the section header link", async () => {
        const { user } = await readyPage()

        await user.click(
            screen.getByRole("link", {
                name: "Open marketplace",
            })
        )

        expect(
            screen.getByRole("heading", {
                name: "Marketplace destination",
            })
        ).toBeInTheDocument()
    })

    it("navigates to Marketplace using the empty state link", async () => {
        api.get.mockResolvedValueOnce({
            data: [],
        })

        const { user } = renderPage()

        await screen.findByText(
            /Nothing saved yet\./i
        )

        await user.click(
            screen.getByRole("link", {
                name: "Marketplace",
                exact: true,
            })
        )

        expect(
            screen.getByRole("heading", {
                name: "Marketplace destination",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Listing details - 5 tests
    // --------------------------------------------------

    it("opens the actual listing details dialog", async () => {
        const { user } = await readyPage()

        const dialog = await openDetails(user)

        expect(dialog).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                exhaust.description
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                exhaust.seller.display_name
            )
        ).toBeInTheDocument()
    })

    it("opens details for the correct selected listing", async () => {
        const { user } = await readyPage()

        const dialog = await openDetails(
            user,
            helmet
        )

        expect(
            within(dialog).getByText(
                helmet.description
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                helmet.seller.display_name
            )
        ).toBeInTheDocument()
    })

    it("initializes the details bookmark as saved", async () => {
        const { user } = await readyPage()

        const dialog = await openDetails(user)

        expect(
            savedButton(dialog)
        ).toHaveAttribute("aria-pressed", "true")

        expect(
            within(dialog).queryByRole("button", {
                name: "Save listing",
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("allows users to view details of a sold saved listing", async () => {
        const { user } = await readyPage()

        const dialog = await openDetails(
            user,
            soldSeat
        )

        expect(
            within(dialog).getByText(
                soldSeat.description
            )
        ).toBeInTheDocument()

        expect(
            savedButton(dialog)
        ).toBeEnabled()
    })

    it("dismisses listing details without modifying saved items", async () => {
        const { user } = await readyPage()

        await openDetails(user)

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)

        expect(api.delete).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Removing saved items - 7 tests
    // --------------------------------------------------

    it("removes a saved item using the correct DELETE endpoint", async () => {
        const { user } = await readyPage()

        await user.click(removeButton())

        expect(api.delete).toHaveBeenCalledWith(
            "/marketplace/701/save"
        )

        expect(api.post).not.toHaveBeenCalled()

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: exhaust.title,
                })
            ).not.toBeInTheDocument()
        })
    })

    it("removes only the selected listing from the saved list", async () => {
        const { user } = await readyPage()

        await user.click(removeButton(helmet))

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: helmet.title,
                })
            ).not.toBeInTheDocument()
        })

        expect(api.delete).toHaveBeenCalledWith(
            "/marketplace/702/save"
        )

        expect(listingRow(exhaust)).toBeInTheDocument()
        expect(listingRow(soldSeat)).toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(2)
    })

    it("displays a successful removal notice", async () => {
        const { user } = await readyPage()

        await user.click(removeButton())

        expect(
            await screen.findByText(
                `Removed "${exhaust.title}" from your saved items.`
            )
        ).toHaveAttribute("role", "status")
    })

    it("removes a saved item without reloading the entire list", async () => {
        const { user } = await readyPage()

        await user.click(removeButton())

        await screen.findByText(
            `Removed "${exhaust.title}" from your saved items.`
        )

        expect(api.get).toHaveBeenCalledTimes(1)
    })

    it("removes a saved listing through the details dialog", async () => {
        const { user } = await readyPage()

        const dialog = await openDetails(user)

        await user.click(savedButton(dialog))

        expect(api.delete).toHaveBeenCalledWith(
            "/marketplace/701/save"
        )

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(
            screen.queryByRole("heading", {
                name: exhaust.title,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(2)
    })

    it("allows sold listings to be removed from saved items", async () => {
        const { user } = await readyPage()

        await user.click(removeButton(soldSeat))

        expect(api.delete).toHaveBeenCalledWith(
            "/marketplace/703/save"
        )

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: soldSeat.title,
                })
            ).not.toBeInTheDocument()
        })

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(2)
    })

    it("displays the empty state after removing the final saved item", async () => {
        api.get.mockResolvedValueOnce({
            data: [exhaust],
        })

        const { user } = await readyPage()

        await user.click(removeButton())

        expect(
            await screen.findByText(
                /Nothing saved yet\./i
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("listitem")
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole("link", {
                name: "Marketplace",
                exact: true,
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Pending operations and errors - 6 tests
    // --------------------------------------------------

    it("disables a pending removal and prevents repeated requests", async () => {
        let resolveRequest

        api.delete.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = await readyPage()

        await user.click(removeButton())

        const pending = removingButton()

        expect(pending).toBeDisabled()

        expect(
            removeButton(helmet)
        ).toBeEnabled()

        expect(listingRow(exhaust)).toBeInTheDocument()

        await user.click(pending)
        await user.click(pending)

        expect(api.delete).toHaveBeenCalledTimes(1)

        resolveRequest({
            data: null,
        })

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: exhaust.title,
                })
            ).not.toBeInTheDocument()
        })
    })

    it("disables the details bookmark while removal is pending", async () => {
        let resolveRequest

        api.delete.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = await readyPage()

        const dialog = await openDetails(user)

        await user.click(savedButton(dialog))

        expect(
            savedButton(dialog)
        ).toBeDisabled()

        await user.click(savedButton(dialog))

        expect(api.delete).toHaveBeenCalledTimes(1)

        resolveRequest({
            data: null,
        })

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })
    })

    it("preserves a saved listing when removal fails", async () => {
        api.delete.mockRejectedValueOnce(removeError)

        const { user } = await readyPage()

        await user.click(removeButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to remove saved item."
        )

        expect(listingRow(exhaust)).toBeInTheDocument()

        expect(removeButton()).toBeEnabled()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    it("allows a failed removal to be retried successfully", async () => {
        api.delete.mockRejectedValueOnce(removeError)

        const { user } = await readyPage()

        await user.click(removeButton())

        await screen.findByRole("alert")

        await user.click(removeButton())

        await screen.findByText(
            `Removed "${exhaust.title}" from your saved items.`
        )

        expect(api.delete).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("heading", {
                name: exhaust.title,
            })
        ).not.toBeInTheDocument()
    })

    it("treats a 404 removal response as an already removed bookmark", async () => {
        api.delete.mockRejectedValueOnce(missingError)

        const { user } = await readyPage()

        await user.click(removeButton())

        expect(
            await screen.findByText(
                `Removed "${exhaust.title}" from your saved items.`
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("heading", {
                name: exhaust.title,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("keeps the details dialog open when removal fails", async () => {
        api.delete.mockRejectedValueOnce(removeError)

        const { user } = await readyPage()

        const dialog = await openDetails(user)

        await user.click(savedButton(dialog))

        await waitFor(() => {
            expect(
                savedButton(dialog)
            ).toBeEnabled()
        })

        expect(dialog).toBeInTheDocument()

        expect(
            savedButton(dialog)
        ).toHaveAttribute("aria-pressed", "true")

        await user.keyboard("{Escape}")

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to remove saved item."
        )

        expect(listingRow(exhaust)).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Seller messaging - 2 tests
    // --------------------------------------------------

    it("navigates to Messages with the saved listing's seller and listing information", async () => {
        const { user } = await readyPage()

        const dialog = await openDetails(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Message seller",
            })
        )

        expect(
            screen.getByRole("heading", {
                name: "Messages destination",
            })
        ).toBeInTheDocument()

        expect(navigationState()).toEqual({
            recipient: exhaust.seller,
            listing: {
                id: exhaust.id,
                title: exhaust.title,
            },
        })
    })

    it("passes the correct seller information for another saved listing", async () => {
        const { user } = await readyPage()

        const dialog = await openDetails(
            user,
            helmet
        )

        await user.click(
            within(dialog).getByRole("button", {
                name: "Message seller",
            })
        )

        expect(navigationState()).toEqual({
            recipient: helmet.seller,
            listing: {
                id: helmet.id,
                title: helmet.title,
            },
        })
    })
})

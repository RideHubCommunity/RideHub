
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

import MarketplacePage from "@/pages/shared/MarketplacePage"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { useAuth } from "@/auth/authContext"

// --------------------------------------------------
// Mocks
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

vi.mock("@/api/fetchAllPages", () => ({
    fetchAllPages: vi.fn(),
}))

vi.mock("@/auth/authContext", () => ({
    useAuth: vi.fn(),
}))

// --------------------------------------------------
// Test data
// --------------------------------------------------

const currentUser = {
    id: 501,
    display_name: "Giorgi",
    role: "rider",
}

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
    description: "Brand new helmet.",
    category: "Helmets",
    compatibility: null,
    condition: "new",
    price: 175,
    photo_url: null,
    seller_id: 602,
    seller: {
        id: 602,
        display_name: "Alex Morgan",
    },
}

const ownListing = {
    ...exhaust,
    id: 703,
    title: "Motorcycle Tool Kit",
    category: "Tools",
    compatibility: null,
    condition: "good",
    price: 80,
    seller_id: currentUser.id,
    seller: currentUser,
}

const soldListing = {
    ...exhaust,
    id: 704,
    title: "Sold Motorcycle Seat",
    category: "Seats",
    status: "sold",
}

const secondExhaust = {
    ...exhaust,
    id: 705,
    title: "Performance Slip-On Exhaust",
    price: 350,
}

const listings = [
    exhaust,
    helmet,
    ownListing,
    soldListing,
    secondExhaust,
]

const publishedListing = {
    ...ownListing,
    id: 706,
    title: "Motorcycle Riding Gloves",
    category: "Gear",
    price: 75,
    condition: "like_new",
    description: null,
    compatibility: null,
    photo_url: null,
}

const loadError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to load marketplace listings.",
        },
    },
}

const saveError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to update saved items.",
        },
    },
}

const conflictError = {
    response: {
        status: 409,
        data: {
            detail: "Listing is already saved.",
        },
    },
}

const missingSaveError = {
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

    const result = render(
        <MemoryRouter initialEntries={["/marketplace"]}>
            <Routes>
                <Route
                    path="/marketplace"
                    element={<MarketplacePage />}
                />

                <Route
                    path="/login"
                    element={
                        <Destination title="Login destination" />
                    }
                />

                <Route
                    path="/messages"
                    element={
                        <Destination title="Messages destination" />
                    }
                />

                <Route
                    path="/my-listings"
                    element={
                        <Destination title="My Listings destination" />
                    }
                />
            </Routes>
        </MemoryRouter>
    )

    return {
        ...result,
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

function searchInput() {
    return screen.getByRole("searchbox", {
        name: "Search listings",
    })
}

function searchButton() {
    return screen.getByRole("button", {
        name: "Search",
        exact: true,
    })
}

function categoryButton(name) {
    return within(
        screen.getByRole("group", {
            name: "Category",
        })
    ).getByRole("button", {
        name,
        exact: true,
    })
}

function listingButton(item = exhaust) {
    return screen.getByRole("button", {
        name: item.title,
        exact: true,
    })
}

function saveButton(item = exhaust) {
    return screen.getByRole("button", {
        name: `Save ${item.title}`,
        exact: true,
    })
}

function removeButton(item = exhaust) {
    return screen.getByRole("button", {
        name: `Remove ${item.title} from saved items`,
        exact: true,
    })
}

function listingDialog(item = exhaust) {
    return screen.getByRole("dialog", {
        name: item.title,
    })
}

async function openListing(user, item = exhaust) {
    await user.click(listingButton(item))

    return listingDialog(item)
}

function sellButton() {
    return screen.getByRole("button", {
        name: "Sell a part",
        exact: true,
    })
}

function navigationState() {
    return JSON.parse(
        screen.getByTestId("navigation-state").textContent
    )
}

function useVisitor() {
    useAuth.mockReturnValue({
        user: null,
        status: "ready",
    })
}

async function openSellForm(user) {
    await user.click(sellButton())

    return screen.getByRole("dialog", {
        name: "Sell a part",
    })
}

async function fillSellForm(user) {
    const dialog = within(
        screen.getByRole("dialog", {
            name: "Sell a part",
        })
    )

    await user.type(
        dialog.getByLabelText(/^Listing name/i),
        "Motorcycle Riding Gloves"
    )

    await user.type(
        dialog.getByLabelText(/^Price \(USD\)/i),
        "75"
    )

    await user.type(
        dialog.getByLabelText(/^Category/i),
        "Gear"
    )

    await user.type(
        dialog.getByLabelText(/^Location/i),
        "San Diego, CA"
    )
}

function publishButton() {
    return screen.getByRole("button", {
        name: "Publish listing",
        exact: true,
    })
}

beforeEach(() => {
    vi.resetAllMocks()

    useAuth.mockReturnValue({
        user: currentUser,
        status: "ready",
    })

    fetchAllPages.mockResolvedValue(listings)

    api.get.mockResolvedValue({
        data: [],
    })

    api.post.mockResolvedValue({
        data: {},
    })

    api.delete.mockResolvedValue({
        data: null,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("MarketplacePage", () => {

    // --------------------------------------------------
    // Page rendering and loading - 5 tests
    // --------------------------------------------------

    it("renders the marketplace heading and introduction", async () => {
        await readyPage()

        expect(
            screen.getByRole("heading", {
                name: "Good parts. New chapters.",
                level: 1,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "Find the missing piece. Pass on something good."
            )
        ).toBeInTheDocument()
    })

    it("renders the search form and selling action", async () => {
        await readyPage()

        expect(
            screen.getByRole("search")
        ).toBeInTheDocument()

        expect(searchInput()).toBeInTheDocument()
        expect(searchButton()).toBeEnabled()
        expect(sellButton()).toBeEnabled()
    })

    it("renders the default condition, price, and sort controls", async () => {
        await readyPage()

        expect(
            screen.getByLabelText(/^Condition/i)
        ).toHaveValue("")

        expect(
            screen.getByLabelText(/^Price$/i)
        ).toHaveValue("any")

        expect(
            screen.getByLabelText(/^Sort by/i)
        ).toHaveValue("newest")
    })

    it("displays a loading status while retrieving listings", () => {
        fetchAllPages.mockReturnValue(
            new Promise(() => {})
        )

        renderPage()

        expect(
            screen.getByText(/^Loading listings/i)
        ).toHaveAttribute("role", "status")

        expect(
            screen.queryByRole("article")
        ).not.toBeInTheDocument()
    })

    it("replaces the loading state with listing results", async () => {
        await readyPage()

        expect(
            screen.queryByText(/^Loading listings/i)
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("article")
        ).toHaveLength(4)
    })

    // --------------------------------------------------
    // Listing retrieval and errors - 5 tests
    // --------------------------------------------------

    it("retrieves marketplace listings with the default sort", async () => {
        await readyPage()

        expect(fetchAllPages).toHaveBeenCalledWith(
            "/marketplace",
            { sort: "newest" }
        )
    })

    it("retrieves saved listings for an authenticated member", async () => {
        await readyPage()

        expect(api.get).toHaveBeenCalledWith(
            "/marketplace/saved"
        )
    })

    it("does not retrieve saved listings for a visitor", async () => {
        useVisitor()

        await readyPage()

        expect(api.get).not.toHaveBeenCalled()
    })

    it("displays an error when retrieving listings fails", async () => {
        fetchAllPages.mockRejectedValueOnce(loadError)

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load marketplace listings."
        )

        expect(
            screen.getByRole("button", {
                name: "Try again",
            })
        ).toBeEnabled()
    })

    it("retries listing retrieval successfully after an error", async () => {
        fetchAllPages.mockRejectedValueOnce(loadError)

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

        expect(fetchAllPages).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Listing display and categories - 7 tests
    // --------------------------------------------------

    it("displays only active listings", async () => {
        await readyPage()

        expect(
            screen.getAllByRole("article")
        ).toHaveLength(4)

        expect(
            screen.queryByRole("heading", {
                name: soldListing.title,
            })
        ).not.toBeInTheDocument()
    })

    it("preserves the order returned by the backend", async () => {
        await readyPage()

        const titles = screen
            .getAllByRole("article")
            .map((card) =>
                within(card).getByRole("heading").textContent
            )

        expect(titles).toEqual([
            exhaust.title,
            helmet.title,
            ownListing.title,
            secondExhaust.title,
        ])
    })

    it("displays the correct plural listing count", async () => {
        await readyPage()

        expect(
            screen.getByText("4 listings for sale")
        ).toBeInTheDocument()
    })

    it("displays the singular listing count for one result", async () => {
        fetchAllPages.mockResolvedValueOnce([exhaust])

        await readyPage()

        expect(
            screen.getByText("1 listing for sale")
        ).toBeInTheDocument()
    })

    it("generates unique alphabetically sorted category tabs", async () => {
        await readyPage()

        const tabs = within(
            screen.getByRole("group", {
                name: "Category",
            })
        ).getAllByRole("button")

        expect(
            tabs.map((tab) => tab.textContent.trim())
        ).toEqual([
            "All listings",
            "Exhaust",
            "Helmets",
            "Tools",
        ])
    })

    it("selects All listings by default and excludes sold-only categories", async () => {
        await readyPage()

        expect(
            categoryButton("All listings")
        ).toHaveAttribute("aria-pressed", "true")

        expect(
            screen.queryByRole("button", {
                name: "Seats",
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("displays the unfiltered empty marketplace message", async () => {
        fetchAllPages.mockResolvedValueOnce([])

        renderPage()

        expect(
            await screen.findByText(
                "Nothing for sale yet."
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText("0 listings for sale")
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Search functionality - 6 tests
    // --------------------------------------------------

    it("does not retrieve new listings while typing a draft search", async () => {
        const { user } = await readyPage()

        await user.type(searchInput(), "helmet")

        expect(searchInput()).toHaveValue("helmet")
        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    it("submits a search using the Search button", async () => {
        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([helmet])

        await user.type(searchInput(), "helmet")
        await user.click(searchButton())

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "newest",
                search: "helmet",
            }
        )

        await screen.findByText("1 listing for sale")

        expect(
            screen.queryByRole("heading", {
                name: exhaust.title,
            })
        ).not.toBeInTheDocument()
    })

    it("trims search whitespace before sending query parameters", async () => {
        const { user } = await readyPage()

        await user.type(
            searchInput(),
            "  touring exhaust  "
        )

        await user.click(searchButton())

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "newest",
                search: "touring exhaust",
            }
        )
    })

    it("supports submitting a search with Enter", async () => {
        const { user } = await readyPage()

        await user.type(
            searchInput(),
            "helmet{Enter}"
        )

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "newest",
                search: "helmet",
            }
        )
    })

    it("clears an applied search and reloads the unfiltered marketplace", async () => {
        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([helmet])

        await user.type(searchInput(), "helmet")
        await user.click(searchButton())

        await screen.findByText("1 listing for sale")

        await user.click(
            screen.getByRole("button", {
                name: "Clear",
                exact: true,
            })
        )

        expect(searchInput()).toHaveValue("")

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            { sort: "newest" }
        )

        await screen.findByText("4 listings for sale")

        expect(
            screen.queryByRole("button", {
                name: "Clear",
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("displays a filtered empty state when no search results match", async () => {
        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([])

        await user.type(
            searchInput(),
            "nonexistent motorcycle part"
        )

        await user.click(searchButton())

        expect(
            await screen.findByText(
                "No listings match. Try other filters."
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Filtering and sorting - 7 tests
    // --------------------------------------------------

    it("applies a selected category immediately", async () => {
        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([helmet])

        await user.click(categoryButton("Helmets"))

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "newest",
                category: "Helmets",
            }
        )

        expect(
            categoryButton("Helmets")
        ).toHaveAttribute("aria-pressed", "true")

        await screen.findByText("1 listing for sale")
    })

    it("preserves the full category list when filtered results are returned", async () => {
        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([helmet])

        await user.click(categoryButton("Helmets"))

        await screen.findByText("1 listing for sale")

        expect(
            categoryButton("Exhaust")
        ).toBeInTheDocument()

        expect(
            categoryButton("Tools")
        ).toBeInTheDocument()
    })

    it("clears the category filter through All listings", async () => {
        const { user } = await readyPage()

        await user.click(categoryButton("Helmets"))
        await user.click(categoryButton("All listings"))

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            { sort: "newest" }
        )

        expect(
            categoryButton("All listings")
        ).toHaveAttribute("aria-pressed", "true")
    })

    it("applies the selected listing condition", async () => {
        const { user } = await readyPage()

        await user.selectOptions(
            screen.getByLabelText(/^Condition/i),
            "like_new"
        )

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "newest",
                condition: "like_new",
            }
        )
    })

    it("converts a price range into backend query parameters", async () => {
        const { user } = await readyPage()

        await user.selectOptions(
            screen.getByLabelText(/^Price$/i),
            "100-300"
        )

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "newest",
                min_price: 100,
                max_price: 300,
            }
        )
    })

    it("supports changing the price sorting direction", async () => {
        const { user } = await readyPage()

        const sort = screen.getByLabelText(/^Sort by/i)

        await user.selectOptions(sort, "price_asc")

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            { sort: "price_asc" }
        )

        await user.selectOptions(sort, "price_desc")

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            { sort: "price_desc" }
        )
    })

    it("combines search, category, condition, price, and sort filters", async () => {
        const { user } = await readyPage()

        await user.type(searchInput(), "exhaust")
        await user.click(searchButton())

        await user.click(categoryButton("Exhaust"))

        await user.selectOptions(
            screen.getByLabelText(/^Condition/i),
            "like_new"
        )

        await user.selectOptions(
            screen.getByLabelText(/^Price$/i),
            "100-300"
        )

        await user.selectOptions(
            screen.getByLabelText(/^Sort by/i),
            "price_asc"
        )

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "price_asc",
                search: "exhaust",
                category: "Exhaust",
                condition: "like_new",
                min_price: 100,
                max_price: 300,
            }
        )
    })

    // --------------------------------------------------
    // Listing details and ownership - 4 tests
    // --------------------------------------------------

    it("opens the actual listing details dialog", async () => {
        const { user } = await readyPage()

        const dialog = await openListing(user)

        expect(
            within(dialog).getByText(exhaust.description)
        ).toBeInTheDocument()

        expect(
            within(dialog).getByRole("button", {
                name: "Message seller",
            })
        ).toBeInTheDocument()
    })

    it("dismisses listing details with Escape", async () => {
        const { user } = await readyPage()

        await openListing(user)
        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(listingButton()).toBeInTheDocument()
    })

    it("hides the bookmark action on the user's own listing card", async () => {
        await readyPage()

        expect(
            screen.queryByRole("button", {
                name: `Save ${ownListing.title}`,
            })
        ).not.toBeInTheDocument()

        expect(
            listingButton(ownListing)
        ).toBeInTheDocument()
    })

    it("allows the owner to navigate from listing details to My Listings", async () => {
        const { user } = await readyPage()

        const dialog = await openListing(
            user,
            ownListing
        )

        expect(
            within(dialog).getByText(
                /This is your listing\./i
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).queryByRole("button", {
                name: "Message seller",
            })
        ).not.toBeInTheDocument()

        await user.click(
            within(dialog).getByRole("link", {
                name: "Manage it in My Listings",
            })
        )

        expect(
            screen.getByRole("heading", {
                name: "My Listings destination",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Bookmark functionality - 10 tests
    // --------------------------------------------------

    it("initializes saved bookmark states from the backend", async () => {
        api.get.mockResolvedValueOnce({
            data: [exhaust],
        })

        await readyPage()

        expect(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        ).toHaveAttribute("aria-pressed", "true")

        expect(
            saveButton(helmet)
        ).toHaveAttribute("aria-pressed", "false")
    })

    it("saves a listing using the correct POST endpoint", async () => {
        const { user } = await readyPage()

        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace/701/save"
        )

        await screen.findByRole("button", {
            name: `Remove ${exhaust.title} from saved items`,
        })
    })

    it("updates the bookmark state and success notice after saving", async () => {
        const { user } = await readyPage()

        await user.click(saveButton())

        expect(
            await screen.findByText(
                `Saved "${exhaust.title}".`
            )
        ).toHaveAttribute("role", "status")

        expect(
            removeButton()
        ).toHaveAttribute("aria-pressed", "true")
    })

    it("removes a saved listing using the correct DELETE endpoint", async () => {
        api.get.mockResolvedValueOnce({
            data: [exhaust],
        })

        const { user } = await readyPage()

        const button = await screen.findByRole("button", {
            name: `Remove ${exhaust.title} from saved items`,
        })

        await user.click(button)

        expect(api.delete).toHaveBeenCalledWith(
            "/marketplace/701/save"
        )

        expect(
            await screen.findByRole("button", {
                name: `Save ${exhaust.title}`,
                exact: true,
            })
        ).toHaveAttribute("aria-pressed", "false")
    })

    it("displays a success notice when removing a saved item", async () => {
        api.get.mockResolvedValueOnce({
            data: [exhaust],
        })

        const { user } = await readyPage()

        await user.click(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        )

        expect(
            await screen.findByText(
                `Removed "${exhaust.title}" from your saved items.`
            )
        ).toHaveAttribute("role", "status")
    })

    it("keeps saved states independent for different listings", async () => {
        const { user } = await readyPage()

        await user.click(saveButton(helmet))

        await screen.findByRole("button", {
            name: `Remove ${helmet.title} from saved items`,
        })

        expect(
            saveButton(exhaust)
        ).toHaveAttribute("aria-pressed", "false")

        expect(
            removeButton(helmet)
        ).toHaveAttribute("aria-pressed", "true")

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace/702/save"
        )
    })

    it("synchronizes the details dialog with the saved card state", async () => {
        const { user } = await readyPage()

        await user.click(saveButton())

        await screen.findByRole("button", {
            name: `Remove ${exhaust.title} from saved items`,
        })

        const dialog = await openListing(user)

        expect(
            within(dialog).getByRole("button", {
                name: "Saved",
                exact: true,
            })
        ).toHaveAttribute("aria-pressed", "true")
    })

    it("synchronizes the listing card after saving through the details dialog", async () => {
        const { user } = await readyPage()

        const dialog = await openListing(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Save listing",
            })
        )

        expect(
            await within(dialog).findByRole("button", {
                name: "Saved",
                exact: true,
            })
        ).toHaveAttribute("aria-pressed", "true")

        await user.keyboard("{Escape}")

        expect(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        ).toHaveAttribute("aria-pressed", "true")
    })

    it("disables a pending bookmark action and prevents duplicate requests", async () => {
        let resolveRequest

        api.post.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = await readyPage()

        await user.click(saveButton())

        expect(saveButton()).toBeDisabled()
        expect(saveButton(helmet)).toBeEnabled()

        await user.click(saveButton())
        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledTimes(1)

        resolveRequest({ data: {} })

        expect(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        ).toBeEnabled()
    })

    it("does not reload the marketplace after a bookmark change", async () => {
        const { user } = await readyPage()

        await user.click(saveButton())

        await screen.findByRole("button", {
            name: `Remove ${exhaust.title} from saved items`,
        })

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    // --------------------------------------------------
    // Bookmark errors and conflicts - 5 tests
    // --------------------------------------------------

    it("allows saving even if initial bookmark retrieval fails", async () => {
        api.get.mockRejectedValueOnce(saveError)

        const { user } = await readyPage()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()

        await user.click(saveButton())

        expect(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        ).toBeInTheDocument()
    })

    it("displays a save error and allows the action to be retried", async () => {
        api.post.mockRejectedValueOnce(saveError)

        const { user } = await readyPage()

        await user.click(saveButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to update saved items."
        )

        expect(saveButton()).toBeEnabled()

        expect(
            saveButton()
        ).toHaveAttribute("aria-pressed", "false")

        await user.click(saveButton())

        await screen.findByRole("button", {
            name: `Remove ${exhaust.title} from saved items`,
        })

        expect(api.post).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("preserves the saved state when removal fails", async () => {
        api.get.mockResolvedValueOnce({
            data: [exhaust],
        })

        api.delete.mockRejectedValueOnce(saveError)

        const { user } = await readyPage()

        await user.click(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        )

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to update saved items."
        )

        expect(removeButton()).toBeEnabled()

        expect(
            removeButton()
        ).toHaveAttribute("aria-pressed", "true")
    })

    it("reconciles a 409 conflict when the listing was already saved", async () => {
        api.post.mockRejectedValueOnce(conflictError)

        const { user } = await readyPage()

        await user.click(saveButton())

        expect(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        ).toHaveAttribute("aria-pressed", "true")

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("reconciles a 404 when a saved listing was already removed", async () => {
        api.get.mockResolvedValueOnce({
            data: [exhaust],
        })

        api.delete.mockRejectedValueOnce(
            missingSaveError
        )

        const { user } = await readyPage()

        await user.click(
            await screen.findByRole("button", {
                name: `Remove ${exhaust.title} from saved items`,
            })
        )

        expect(
            await screen.findByRole("button", {
                name: `Save ${exhaust.title}`,
                exact: true,
            })
        ).toHaveAttribute("aria-pressed", "false")

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Visitor authentication - 4 tests
    // --------------------------------------------------

    it("allows visitors to browse and open listing details", async () => {
        useVisitor()

        const { user } = await readyPage()

        expect(
            screen.getAllByRole("article")
        ).toHaveLength(4)

        expect(
            await openListing(user)
        ).toBeInTheDocument()
    })

    it("redirects visitors to login when saving a listing", async () => {
        useVisitor()

        const { user } = await readyPage()

        await user.click(saveButton())

        expect(
            screen.getByRole("heading", {
                name: "Login destination",
            })
        ).toBeInTheDocument()

        expect(navigationState()).toEqual({
            from: "/marketplace",
        })

        expect(api.post).not.toHaveBeenCalled()
    })

    it("redirects visitors to login when messaging a seller", async () => {
        useVisitor()

        const { user } = await readyPage()

        const dialog = await openListing(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Message seller",
            })
        )

        expect(
            screen.getByRole("heading", {
                name: "Login destination",
            })
        ).toBeInTheDocument()

        expect(navigationState()).toEqual({
            from: "/marketplace",
        })
    })

    it("redirects visitors to login when attempting to sell a part", async () => {
        useVisitor()

        const { user } = await readyPage()

        await user.click(sellButton())

        expect(
            screen.getByRole("heading", {
                name: "Login destination",
            })
        ).toBeInTheDocument()

        expect(navigationState()).toEqual({
            from: "/marketplace",
        })

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Messaging - 2 tests
    // --------------------------------------------------

    it("navigates authenticated members to Messages with seller and listing information", async () => {
        const { user } = await readyPage()

        const dialog = await openListing(user)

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

    it("passes the correct seller and listing when another item is selected", async () => {
        const { user } = await readyPage()

        const dialog = await openListing(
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

    // --------------------------------------------------
    // Publishing listings - 5 tests
    // --------------------------------------------------

    it("opens the actual Sell a part form for authenticated members", async () => {
        const { user } = await readyPage()

        const dialog = await openSellForm(user)

        expect(
            within(dialog).getByLabelText(/^Listing name/i)
        ).toBeInTheDocument()

        expect(
            publishButton()
        ).toBeEnabled()
    })

    it("publishes a listing and reloads marketplace results", async () => {
        api.post.mockResolvedValueOnce({
            data: publishedListing,
        })

        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([
            ...listings,
            publishedListing,
        ])

        await openSellForm(user)
        await fillSellForm(user)
        await user.click(publishButton())

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace",
            {
                title: "Motorcycle Riding Gloves",
                price: 75,
                condition: "like_new",
                category: "Gear",
                location: "San Diego, CA",
            }
        )

        expect(
            await screen.findByRole("heading", {
                name: publishedListing.title,
            })
        ).toBeInTheDocument()

        expect(fetchAllPages).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()

        expect(
            screen.getByText("5 listings for sale")
        ).toBeInTheDocument()
    })

    it("displays a publication notice and adds the new category", async () => {
        api.post.mockResolvedValueOnce({
            data: publishedListing,
        })

        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([
            ...listings,
            publishedListing,
        ])

        await openSellForm(user)
        await fillSellForm(user)
        await user.click(publishButton())

        expect(
            await screen.findByText(
                `"${publishedListing.title}" is listed.`
            )
        ).toHaveAttribute("role", "status")

        await screen.findByRole("heading", {
            name: publishedListing.title,
        })

        expect(
            categoryButton("Gear")
        ).toBeInTheDocument()
    })

    it("preserves applied filters when refreshing after publication", async () => {
        api.post.mockResolvedValueOnce({
            data: publishedListing,
        })

        const { user } = await readyPage()

        fetchAllPages.mockResolvedValueOnce([helmet])

        await user.click(categoryButton("Helmets"))

        await screen.findByText("1 listing for sale")

        fetchAllPages.mockResolvedValueOnce([helmet])

        await openSellForm(user)
        await fillSellForm(user)
        await user.click(publishButton())

        await screen.findByText(
            `"${publishedListing.title}" is listed.`
        )

        await waitFor(() => {
            expect(fetchAllPages).toHaveBeenCalledTimes(3)
        })

        expect(fetchAllPages).toHaveBeenLastCalledWith(
            "/marketplace",
            {
                sort: "newest",
                category: "Helmets",
            }
        )

        expect(
            categoryButton("Helmets")
        ).toHaveAttribute("aria-pressed", "true")

        expect(
            categoryButton("Gear")
        ).toBeInTheDocument()
    })

    it("keeps the publication form open when publishing fails", async () => {
        api.post.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Unable to publish listing.",
                },
            },
        })

        const { user } = await readyPage()

        const dialog = await openSellForm(user)

        await fillSellForm(user)
        await user.click(publishButton())

        expect(
            await within(dialog).findByRole("alert")
        ).toHaveTextContent(
            "Unable to publish listing."
        )

        expect(dialog).toBeInTheDocument()
        expect(publishButton()).toBeEnabled()

        expect(
            within(dialog).getByLabelText(/^Listing name/i)
        ).toHaveValue("Motorcycle Riding Gloves")

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })
})

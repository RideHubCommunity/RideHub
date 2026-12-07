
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

import MyListingsPage from "@/views/shared/MyListingsPage"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { formatMoney } from "@/lib/format"
import { timeAgo } from "@/lib/timeAgo"

// --------------------------------------------------
// Mocks
// --------------------------------------------------

vi.mock("@/api/client", async (importOriginal) => {
    const actual = await importOriginal()

    return {
        ...actual,
        api: {
            ...actual.api,
            post: vi.fn(),
            put: vi.fn(),
            delete: vi.fn(),
        },
    }
})

vi.mock("@/api/fetchAllPages", () => ({
    fetchAllPages: vi.fn(),
}))

vi.mock("@/components/common/ConfirmDialog", () => ({
    default: function MockConfirmDialog({
        open,
        onOpenChange,
        title,
        description,
        cancelLabel,
        confirmLabel,
        onConfirm,
    }) {
        if (!open) return null

        return (
            <div role="dialog" aria-label={title}>
                <h2>{title}</h2>
                <p>{description}</p>

                <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                >
                    {cancelLabel}
                </button>

                <button
                    type="button"
                    onClick={onConfirm}
                >
                    {confirmLabel}
                </button>
            </div>
        )
    },
}))

// --------------------------------------------------
// Test data
// --------------------------------------------------

const seller = {
    id: 501,
    display_name: "Giorgi",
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
    seller_id: seller.id,
    seller,
}

const helmet = {
    ...exhaust,
    id: 702,
    title: "Full Face Motorcycle Helmet",
    category: "Helmets",
    compatibility: null,
    description: "Brand new helmet.",
    condition: "new",
    price: 175,
    photo_url: null,
    status: "sold",
}

const tools = {
    ...exhaust,
    id: 703,
    title: "Motorcycle Tool Kit",
    category: "Tools",
    compatibility: null,
    description: null,
    condition: "good",
    price: 80,
    photo_url: null,
    status: "active",
}

const listings = [
    exhaust,
    helmet,
    tools,
]

const newListing = {
    ...tools,
    id: 704,
    title: "Motorcycle Riding Gloves",
    category: "Gear",
    condition: "like_new",
    price: 75,
}

const updatedListing = {
    ...exhaust,
    title: "Updated Touring Exhaust",
    price: 225,
}

const soldExhaust = {
    ...exhaust,
    status: "sold",
}

const activeHelmet = {
    ...helmet,
    status: "active",
}

const loadError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to load your listings.",
        },
    },
}

const updateError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to update listing status.",
        },
    },
}

const formError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to save your listing.",
        },
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderPage() {
    const user = userEvent.setup()

    return {
        ...render(<MyListingsPage />),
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

function tabButton(name) {
    return within(
        screen.getByRole("group", {
            name: "Show listings",
        })
    ).getByRole("button", {
        name: new RegExp(`^${name}\\s*\\d*$`, "i"),
    })
}

function editButton(item = exhaust) {
    return within(
        listingRow(item)
    ).getByRole("button", {
        name: /^Edit/i,
    })
}

function soldButton(item = exhaust) {
    return within(
        listingRow(item)
    ).getByRole("button", {
        name: /^Mark as sold/i,
    })
}

function relistButton(item = helmet) {
    return within(
        listingRow(item)
    ).getByRole("button", {
        name: /^Mark as for sale/i,
    })
}

function createButton() {
    return screen.getByRole("button", {
        name: "Create Listing",
        exact: true,
    })
}

async function openCreate(user) {
    await user.click(createButton())

    return screen.getByRole("dialog", {
        name: "Sell a part",
    })
}

async function openEdit(user, item = exhaust) {
    await user.click(editButton(item))

    return screen.getByRole("dialog", {
        name: "Edit listing",
    })
}

async function openDelete(user, item = exhaust) {
    const dialog = await openEdit(user, item)

    await user.click(
        within(dialog).getByRole("button", {
            name: "Delete listing",
            exact: true,
        })
    )

    return screen.getByRole("dialog", {
        name: `Delete "${item.title}"?`,
    })
}

function formFields(dialog) {
    const form = within(dialog)

    return {
        title: form.getByLabelText(/^Listing name/i),
        price: form.getByLabelText(/^Price \(USD\)/i),
        condition: form.getByLabelText(/^Condition/i),
        category: form.getByLabelText(/^Category/i),
        location: form.getByLabelText(/^Location/i),
        description: form.getByLabelText(/^Description/i),
        compatibility: form.getByLabelText(
            /^Compatible motorcycles/i
        ),
        photo: form.getByLabelText(/^Photo link/i),
    }
}

async function fillCreate(user, dialog) {
    const fields = formFields(dialog)

    await user.type(fields.title, newListing.title)
    await user.type(fields.price, "75")
    await user.type(fields.category, "Gear")
    await user.type(fields.location, "San Diego, CA")
}

function publishButton(dialog) {
    return within(dialog).getByRole("button", {
        name: "Publish listing",
        exact: true,
    })
}

function saveButton(dialog) {
    return within(dialog).getByRole("button", {
        name: "Save changes",
        exact: true,
    })
}

async function fillEdit(user, dialog) {
    const fields = formFields(dialog)

    await user.clear(fields.title)
    await user.type(fields.title, updatedListing.title)

    await user.clear(fields.price)
    await user.type(fields.price, "225")
}

beforeEach(() => {
    vi.resetAllMocks()

    fetchAllPages.mockResolvedValue(listings)

    api.post.mockResolvedValue({
        data: newListing,
    })

    api.put.mockResolvedValue({
        data: updatedListing,
    })

    api.delete.mockResolvedValue({
        data: null,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("MyListingsPage", () => {

    // --------------------------------------------------
    // Page rendering and loading - 5 tests
    // --------------------------------------------------

    it("renders the My Listings heading and introduction", async () => {
        await readyPage()

        expect(
            screen.getByRole("heading", {
                name: "My Listings",
                level: 1,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText("Your marketplace activity")
        ).toBeInTheDocument()
    })

    it("displays the Create Listing action", async () => {
        await readyPage()

        expect(createButton()).toBeEnabled()
    })

    it("renders all three listing filter tabs", async () => {
        await readyPage()

        expect(tabButton("All")).toBeInTheDocument()
        expect(tabButton("Active")).toBeInTheDocument()
        expect(tabButton("Sold")).toBeInTheDocument()
    })

    it("displays a loading status while retrieving listings", () => {
        fetchAllPages.mockReturnValue(
            new Promise(() => {})
        )

        renderPage()

        expect(
            screen.getByText(/^Loading your listings/i)
        ).toHaveAttribute("role", "status")

        expect(
            screen.queryByRole("listitem")
        ).not.toBeInTheDocument()
    })

    it("replaces the loading state with listing rows", async () => {
        await readyPage()

        expect(
            screen.queryByText(/^Loading your listings/i)
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    // --------------------------------------------------
    // Retrieval and error handling - 4 tests
    // --------------------------------------------------

    it("retrieves only the current account's listings", async () => {
        await readyPage()

        expect(fetchAllPages).toHaveBeenCalledWith(
            "/marketplace",
            { seller: "me" }
        )

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    it("displays an error when listing retrieval fails", async () => {
        fetchAllPages.mockRejectedValueOnce(loadError)

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load your listings."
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

    it("displays an empty state when the user has no listings", async () => {
        fetchAllPages.mockResolvedValueOnce([])

        renderPage()

        expect(
            await screen.findByText(
                "You haven't listed anything yet."
            )
        ).toBeInTheDocument()

        expect(createButton()).toBeEnabled()

        expect(tabButton("All")).toHaveTextContent(/0$/)
        expect(tabButton("Active")).toHaveTextContent(/0$/)
        expect(tabButton("Sold")).toHaveTextContent(/0$/)
    })

    // --------------------------------------------------
    // Listing display and counts - 6 tests
    // --------------------------------------------------

    it("preserves the listing order returned by the backend", async () => {
        await readyPage()

        const titles = screen
            .getAllByRole("listitem")
            .map((row) =>
                within(row).getByRole("heading").textContent
            )

        expect(titles).toEqual([
            exhaust.title,
            helmet.title,
            tools.title,
        ])
    })

    it("displays both active and sold listings", async () => {
        await readyPage()

        expect(listingRow(exhaust)).toBeInTheDocument()
        expect(listingRow(helmet)).toBeInTheDocument()
        expect(listingRow(tools)).toBeInTheDocument()
    })

    it("displays the correct status badges", async () => {
        await readyPage()

        expect(
            within(listingRow(exhaust)).getByText(
                "Active",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            within(listingRow(helmet)).getByText(
                "Sold",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays formatted prices for each listing", async () => {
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

    it("displays the category and relative listing date", async () => {
        await readyPage()

        expect(
            listingRow(exhaust)
        ).toHaveTextContent(exhaust.category)

        expect(
            listingRow(exhaust)
        ).toHaveTextContent(
            `listed ${timeAgo(exhaust.created_at)}`
        )
    })

    it("displays the correct total, active, and sold counts", async () => {
        await readyPage()

        expect(tabButton("All")).toHaveTextContent(/3$/)
        expect(tabButton("Active")).toHaveTextContent(/2$/)
        expect(tabButton("Sold")).toHaveTextContent(/1$/)
    })

    // --------------------------------------------------
    // Tab filtering - 6 tests
    // --------------------------------------------------

    it("selects the All tab by default", async () => {
        await readyPage()

        expect(tabButton("All")).toHaveAttribute(
            "aria-pressed",
            "true"
        )

        expect(tabButton("Active")).toHaveAttribute(
            "aria-pressed",
            "false"
        )

        expect(tabButton("Sold")).toHaveAttribute(
            "aria-pressed",
            "false"
        )
    })

    it("filters the list to active items", async () => {
        const { user } = await readyPage()

        await user.click(tabButton("Active"))

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(2)

        expect(listingRow(exhaust)).toBeInTheDocument()
        expect(listingRow(tools)).toBeInTheDocument()

        expect(
            screen.queryByRole("heading", {
                name: helmet.title,
            })
        ).not.toBeInTheDocument()

        expect(tabButton("Active")).toHaveAttribute(
            "aria-pressed",
            "true"
        )
    })

    it("filters the list to sold items", async () => {
        const { user } = await readyPage()

        await user.click(tabButton("Sold"))

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(1)

        expect(listingRow(helmet)).toBeInTheDocument()

        expect(tabButton("Sold")).toHaveAttribute(
            "aria-pressed",
            "true"
        )
    })

    it("restores all listings when switching back to All", async () => {
        const { user } = await readyPage()

        await user.click(tabButton("Sold"))
        await user.click(tabButton("All"))

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    it("filters listings locally without making additional requests", async () => {
        const { user } = await readyPage()

        await user.click(tabButton("Active"))
        await user.click(tabButton("Sold"))
        await user.click(tabButton("All"))

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    it("displays the filtered empty state when no listings match", async () => {
        fetchAllPages.mockResolvedValueOnce([
            exhaust,
            tools,
        ])

        const { user } = await readyPage()

        await user.click(tabButton("Sold"))

        expect(
            screen.getByText("No listings here.")
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("listitem")
        ).not.toBeInTheDocument()

        expect(tabButton("Sold")).toHaveTextContent(/0$/)
    })

    // --------------------------------------------------
    // Creating listings - 5 tests
    // --------------------------------------------------

    it("opens the actual listing creation form", async () => {
        const { user } = await readyPage()

        const dialog = await openCreate(user)

        expect(dialog).toBeInTheDocument()

        expect(
            formFields(dialog).title
        ).toHaveValue("")

        expect(
            publishButton(dialog)
        ).toBeEnabled()
    })

    it("creates a listing using the marketplace POST endpoint", async () => {
        const { user } = await readyPage()

        const dialog = await openCreate(user)

        await fillCreate(user, dialog)
        await user.click(publishButton(dialog))

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace",
            {
                title: newListing.title,
                price: 75,
                condition: "like_new",
                category: "Gear",
                location: "San Diego, CA",
            }
        )

        expect(api.put).not.toHaveBeenCalled()

        await screen.findByRole("heading", {
            name: newListing.title,
        })
    })

    it("prepends a newly created listing without refetching", async () => {
        const { user } = await readyPage()

        const dialog = await openCreate(user)

        await fillCreate(user, dialog)
        await user.click(publishButton(dialog))

        await screen.findByRole("heading", {
            name: newListing.title,
        })

        const rows = screen.getAllByRole("listitem")

        expect(rows).toHaveLength(4)

        expect(
            within(rows[0]).getByRole("heading")
        ).toHaveTextContent(newListing.title)

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    it("updates the listing counts and displays a publication notice", async () => {
        const { user } = await readyPage()

        const dialog = await openCreate(user)

        await fillCreate(user, dialog)
        await user.click(publishButton(dialog))

        expect(
            await screen.findByText(
                `"${newListing.title}" is listed.`
            )
        ).toHaveAttribute("role", "status")

        expect(tabButton("All")).toHaveTextContent(/4$/)
        expect(tabButton("Active")).toHaveTextContent(/3$/)
        expect(tabButton("Sold")).toHaveTextContent(/1$/)

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("replaces the empty state after creating the first listing", async () => {
        fetchAllPages.mockResolvedValueOnce([])

        const { user } = renderPage()

        await screen.findByText(
            "You haven't listed anything yet."
        )

        const dialog = await openCreate(user)

        await fillCreate(user, dialog)
        await user.click(publishButton(dialog))

        await screen.findByRole("heading", {
            name: newListing.title,
        })

        expect(
            screen.queryByText(
                "You haven't listed anything yet."
            )
        ).not.toBeInTheDocument()

        expect(tabButton("All")).toHaveTextContent(/1$/)
        expect(tabButton("Active")).toHaveTextContent(/1$/)
    })

    // --------------------------------------------------
    // Editing listings - 5 tests
    // --------------------------------------------------

    it("opens the edit form with the selected listing's data", async () => {
        const { user } = await readyPage()

        const dialog = await openEdit(user)
        const fields = formFields(dialog)

        expect(fields.title).toHaveValue(exhaust.title)
        expect(fields.price).toHaveValue(exhaust.price)
        expect(fields.category).toHaveValue(exhaust.category)
        expect(fields.description).toHaveValue(exhaust.description)
    })

    it("opens the correct edit form for a different listing", async () => {
        const { user } = await readyPage()

        const dialog = await openEdit(user, helmet)
        const fields = formFields(dialog)

        expect(fields.title).toHaveValue(helmet.title)
        expect(fields.price).toHaveValue(helmet.price)
        expect(fields.condition).toHaveValue("new")
    })

    it("updates the selected listing through the correct PUT endpoint", async () => {
        const { user } = await readyPage()

        const dialog = await openEdit(user)

        await fillEdit(user, dialog)
        await user.click(saveButton(dialog))

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/701",
            {
                title: updatedListing.title,
                price: 225,
                condition: exhaust.condition,
                category: exhaust.category,
                location: exhaust.location,
                compatibility: exhaust.compatibility,
                description: exhaust.description,
                photo_url: exhaust.photo_url,
            }
        )

        expect(api.post).not.toHaveBeenCalled()

        await screen.findByRole("heading", {
            name: updatedListing.title,
        })
    })

    it("replaces the edited listing without duplicating or refetching it", async () => {
        const { user } = await readyPage()

        const dialog = await openEdit(user)

        await fillEdit(user, dialog)
        await user.click(saveButton(dialog))

        await screen.findByRole("heading", {
            name: updatedListing.title,
        })

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)

        expect(
            screen.queryByRole("heading", {
                name: exhaust.title,
            })
        ).not.toBeInTheDocument()

        expect(
            listingRow(updatedListing)
        ).toHaveTextContent(
            formatMoney(225)
        )

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    it("closes the edit form and displays an update notice", async () => {
        const { user } = await readyPage()

        const dialog = await openEdit(user)

        await fillEdit(user, dialog)
        await user.click(saveButton(dialog))

        expect(
            await screen.findByText(
                `"${updatedListing.title}" was updated.`
            )
        ).toHaveAttribute("role", "status")

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()

        expect(tabButton("All")).toHaveTextContent(/3$/)
    })

    // --------------------------------------------------
    // Marking as sold - 5 tests
    // --------------------------------------------------

    it("displays Mark as sold for active listings", async () => {
        await readyPage()

        expect(soldButton(exhaust)).toBeEnabled()
        expect(soldButton(tools)).toBeEnabled()
    })

    it("updates the listing status to sold using the correct endpoint", async () => {
        api.put.mockResolvedValueOnce({
            data: soldExhaust,
        })

        const { user } = await readyPage()

        await user.click(soldButton())

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/701",
            { status: "sold" }
        )

        await waitFor(() => {
            expect(
                relistButton(exhaust)
            ).toBeEnabled()
        })
    })

    it("updates the status badge and available action after marking sold", async () => {
        api.put.mockResolvedValueOnce({
            data: soldExhaust,
        })

        const { user } = await readyPage()

        await user.click(soldButton())

        await waitFor(() => {
            expect(
                within(listingRow(exhaust)).getByText(
                    "Sold",
                    { exact: true }
                )
            ).toBeInTheDocument()
        })

        expect(
            relistButton(exhaust)
        ).toBeEnabled()

        expect(
            within(listingRow(exhaust)).queryByRole(
                "button",
                { name: /^Mark as sold/i }
            )
        ).not.toBeInTheDocument()
    })

    it("updates counts and removes a newly sold item from the Active tab", async () => {
        api.put.mockResolvedValueOnce({
            data: soldExhaust,
        })

        const { user } = await readyPage()

        await user.click(tabButton("Active"))
        await user.click(soldButton())

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: exhaust.title,
                })
            ).not.toBeInTheDocument()
        })

        expect(tabButton("All")).toHaveTextContent(/3$/)
        expect(tabButton("Active")).toHaveTextContent(/1$/)
        expect(tabButton("Sold")).toHaveTextContent(/2$/)

        await user.click(tabButton("Sold"))

        expect(listingRow(exhaust)).toBeInTheDocument()
        expect(listingRow(helmet)).toBeInTheDocument()
    })

    it("displays the sold notice without reloading the listings", async () => {
        api.put.mockResolvedValueOnce({
            data: soldExhaust,
        })

        const { user } = await readyPage()

        await user.click(soldButton())

        expect(
            await screen.findByText(
                `"${exhaust.title}" is marked as sold. Buyers won't see it any more.`
            )
        ).toHaveAttribute("role", "status")

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    // --------------------------------------------------
    // Relisting sold items - 4 tests
    // --------------------------------------------------

    it("displays Mark as for sale for sold listings", async () => {
        await readyPage()

        expect(relistButton(helmet)).toBeEnabled()
    })

    it("updates a sold listing to active using the correct endpoint", async () => {
        api.put.mockResolvedValueOnce({
            data: activeHelmet,
        })

        const { user } = await readyPage()

        await user.click(relistButton())

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/702",
            { status: "active" }
        )

        await waitFor(() => {
            expect(
                soldButton(helmet)
            ).toBeEnabled()
        })
    })

    it("updates counts and removes a relisted item from the Sold tab", async () => {
        api.put.mockResolvedValueOnce({
            data: activeHelmet,
        })

        const { user } = await readyPage()

        await user.click(tabButton("Sold"))
        await user.click(relistButton())

        expect(
            await screen.findByText("No listings here.")
        ).toBeInTheDocument()

        expect(tabButton("All")).toHaveTextContent(/3$/)
        expect(tabButton("Active")).toHaveTextContent(/3$/)
        expect(tabButton("Sold")).toHaveTextContent(/0$/)

        await user.click(tabButton("Active"))

        expect(listingRow(helmet)).toBeInTheDocument()
    })

    it("displays a success notice after relisting a sold item", async () => {
        api.put.mockResolvedValueOnce({
            data: activeHelmet,
        })

        const { user } = await readyPage()

        await user.click(relistButton())

        expect(
            await screen.findByText(
                `"${helmet.title}" is for sale again.`
            )
        ).toHaveAttribute("role", "status")

        expect(fetchAllPages).toHaveBeenCalledTimes(1)
    })

    // --------------------------------------------------
    // Pending operations and errors - 5 tests
    // --------------------------------------------------

    it("disables the pending status action and prevents duplicate requests", async () => {
        let resolveRequest

        api.put.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = await readyPage()

        await user.click(soldButton())

        const pending = within(
            listingRow(exhaust)
        ).getByRole("button", {
            name: /^Saving/i,
        })

        expect(pending).toBeDisabled()

        expect(soldButton(tools)).toBeEnabled()

        await user.click(pending)
        await user.click(pending)

        expect(api.put).toHaveBeenCalledTimes(1)

        resolveRequest({
            data: soldExhaust,
        })

        await waitFor(() => {
            expect(
                relistButton(exhaust)
            ).toBeEnabled()
        })
    })

    it("preserves the active status when marking sold fails", async () => {
        api.put.mockRejectedValueOnce(updateError)

        const { user } = await readyPage()

        await user.click(soldButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to update listing status."
        )

        expect(soldButton()).toBeEnabled()

        expect(
            within(listingRow(exhaust)).getByText(
                "Active",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(tabButton("Active")).toHaveTextContent(/2$/)
    })

    it("preserves the sold status when relisting fails", async () => {
        api.put.mockRejectedValueOnce(updateError)

        const { user } = await readyPage()

        await user.click(relistButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to update listing status."
        )

        expect(relistButton()).toBeEnabled()

        expect(
            within(listingRow(helmet)).getByText(
                "Sold",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(tabButton("Sold")).toHaveTextContent(/1$/)
    })

    it("allows a failed status update to be retried successfully", async () => {
        api.put
            .mockRejectedValueOnce(updateError)
            .mockResolvedValueOnce({
                data: soldExhaust,
            })

        const { user } = await readyPage()

        await user.click(soldButton())
        await screen.findByRole("alert")

        await user.click(soldButton())

        await waitFor(() => {
            expect(
                relistButton(exhaust)
            ).toBeEnabled()
        })

        expect(api.put).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("keeps the edit form open and preserves values when saving fails", async () => {
        api.put.mockRejectedValueOnce(formError)

        const { user } = await readyPage()

        const dialog = await openEdit(user)

        await fillEdit(user, dialog)
        await user.click(saveButton(dialog))

        expect(
            await within(dialog).findByRole("alert")
        ).toHaveTextContent(
            "Unable to save your listing."
        )

        expect(dialog).toBeInTheDocument()

        expect(
            formFields(dialog).title
        ).toHaveValue(updatedListing.title)

        expect(
            formFields(dialog).price
        ).toHaveValue(225)

        expect(saveButton(dialog)).toBeEnabled()
    })

    // --------------------------------------------------
    // Deletion and confirmation - 5 tests
    // --------------------------------------------------

    it("opens deletion confirmation with the selected listing and warning", async () => {
        const { user } = await readyPage()

        const dialog = await openDelete(user)

        expect(dialog).toBeInTheDocument()

        expect(
            within(dialog).getByText(
                /The listing disappears from the marketplace/i
            )
        ).toBeInTheDocument()

        expect(
            within(dialog).getByRole("button", {
                name: "Keep it",
            })
        ).toBeEnabled()

        expect(api.delete).not.toHaveBeenCalled()
    })

    it("cancels deletion without removing the listing", async () => {
        const { user } = await readyPage()

        const dialog = await openDelete(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Keep it",
            })
        )

        expect(api.delete).not.toHaveBeenCalled()

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()

        expect(listingRow(exhaust)).toBeInTheDocument()
    })

    it("deletes the selected listing using the correct DELETE endpoint", async () => {
        const { user } = await readyPage()

        const dialog = await openDelete(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Delete listing",
                exact: true,
            })
        )

        expect(api.delete).toHaveBeenCalledWith(
            "/marketplace/701"
        )

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: exhaust.title,
                })
            ).not.toBeInTheDocument()
        })

        expect(listingRow(helmet)).toBeInTheDocument()
        expect(listingRow(tools)).toBeInTheDocument()
    })

    it("updates listing counts and displays a deletion notice without refetching", async () => {
        const { user } = await readyPage()

        const dialog = await openDelete(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Delete listing",
                exact: true,
            })
        )

        expect(
            await screen.findByText(
                `"${exhaust.title}" was deleted.`
            )
        ).toHaveAttribute("role", "status")

        expect(tabButton("All")).toHaveTextContent(/2$/)
        expect(tabButton("Active")).toHaveTextContent(/1$/)
        expect(tabButton("Sold")).toHaveTextContent(/1$/)

        expect(fetchAllPages).toHaveBeenCalledTimes(1)

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("displays the empty state after deleting the final listing", async () => {
        fetchAllPages.mockResolvedValueOnce([exhaust])

        const { user } = await readyPage()

        const dialog = await openDelete(user)

        await user.click(
            within(dialog).getByRole("button", {
                name: "Delete listing",
                exact: true,
            })
        )

        expect(
            await screen.findByText(
                "You haven't listed anything yet."
            )
        ).toBeInTheDocument()

        expect(tabButton("All")).toHaveTextContent(/0$/)
        expect(tabButton("Active")).toHaveTextContent(/0$/)
        expect(tabButton("Sold")).toHaveTextContent(/0$/)

        expect(createButton()).toBeEnabled()
    })
})

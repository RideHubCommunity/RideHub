
import { describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import ListingRow from "@/components/marketplace/ListingRow"
import { formatMoney } from "@/lib/format"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const listing = {
    id: 701,
    title: "Harley-Davidson Touring Exhaust",
    category: "Exhaust",
    compatibility: "Harley-Davidson Touring",
    condition: "like_new",
    status: "active",
    price: 250,
    location: "San Diego, CA",
    photo_url: "https://example.com/exhaust.jpg",
    seller: {
        id: 601,
        display_name: "Jordan Miller",
    },
}

const soldListing = {
    ...listing,
    id: 702,
    title: "Full Face Motorcycle Helmet",
    category: "Helmets",
    compatibility: null,
    condition: "new",
    status: "sold",
    price: 175.50,
    photo_url: "https://example.com/helmet.jpg",
}

const defaultDetails = "Exhaust · Like new"

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderRow(overrides = {}) {
    const props = {
        listing,
        details: defaultDetails,
        ...overrides,
    }

    const result = render(
        <ul>
            <ListingRow {...props} />
        </ul>
    )

    return {
        ...result,
        props,
    }
}

function getRow(item = listing) {
    return screen.getByRole("heading", {
        name: item.title,
        exact: true,
    }).closest("li")
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ListingRow", () => {

    // --------------------------------------------------
    // Rendering and listing information - 7 tests
    // --------------------------------------------------

    it("renders the listing as a semantic list item", () => {
        renderRow()

        expect(
            screen.getByRole("listitem")
        ).toBeInTheDocument()
    })

    it("renders the listing title as a level-two heading", () => {
        renderRow()

        expect(
            screen.getByRole("heading", {
                name: listing.title,
                level: 2,
            })
        ).toBeInTheDocument()
    })

    it("displays the supplied listing details", () => {
        renderRow()

        expect(
            screen.getByText(defaultDetails, {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays custom details supplied by the parent", () => {
        renderRow({
            details: "Jordan Miller · San Diego, CA",
        })

        expect(
            screen.getByText(
                "Jordan Miller · San Diego, CA",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays the formatted listing price", () => {
        renderRow()

        expect(
            screen.getByText(
                formatMoney(listing.price),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays a price containing cents", () => {
        renderRow({
            listing: {
                ...listing,
                price: 175.50,
            },
        })

        expect(
            screen.getByText(
                formatMoney(175.50),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays a zero-price listing", () => {
        renderRow({
            listing: {
                ...listing,
                price: 0,
            },
        })

        expect(
            screen.getByText(
                formatMoney(0),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Active and sold status - 7 tests
    // --------------------------------------------------

    it("hides the Active label by default", () => {
        renderRow()

        expect(
            screen.queryByText("Active", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("displays Active when showStatus is true", () => {
        renderRow({
            showStatus: true,
        })

        expect(
            screen.getByText("Active", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("hides Active when showStatus is explicitly false", () => {
        renderRow({
            showStatus: false,
        })

        expect(
            screen.queryByText("Active", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("always displays Sold even when showStatus is omitted", () => {
        renderRow({
            listing: soldListing,
        })

        expect(
            screen.getByText("Sold", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays Sold when showStatus is explicitly false", () => {
        renderRow({
            listing: soldListing,
            showStatus: false,
        })

        expect(
            screen.getByText("Sold", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("displays Sold instead of Active when showStatus is true", () => {
        renderRow({
            listing: soldListing,
            showStatus: true,
        })

        expect(
            screen.getByText("Sold", {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByText("Active", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("applies different status styles to active and sold listings", () => {
        render(
            <ul>
                <ListingRow
                    listing={listing}
                    details={defaultDetails}
                    showStatus={true}
                />

                <ListingRow
                    listing={soldListing}
                    details="Helmets · New"
                    showStatus={true}
                />
            </ul>
        )

        expect(
            screen.getByText("Active", {
                exact: true,
            })
        ).toHaveClass(
            "bg-[#1b2a1e]",
            "text-[#8fc79a]"
        )

        expect(
            screen.getByText("Sold", {
                exact: true,
            })
        ).toHaveClass(
            "bg-white/10",
            "text-[#a1a1a1]"
        )
    })

    // --------------------------------------------------
    // Photo rendering - 3 tests
    // --------------------------------------------------

    it("renders the remote listing photo", () => {
        renderRow()

        const photo = getRow().querySelector("img")

        expect(photo).toBeInTheDocument()

        expect(photo).toHaveAttribute(
            "src",
            listing.photo_url
        )
    })

    it("renders the listing photo as decorative", () => {
        renderRow()

        expect(
            getRow().querySelector("img")
        ).toHaveAttribute("alt", "")
    })

    it("retains listing information when the photo is missing", () => {
        renderRow({
            listing: {
                ...listing,
                photo_url: null,
            },
        })

        expect(
            getRow().querySelector("img")
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole("heading", {
                name: listing.title,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                formatMoney(listing.price),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Child actions and callbacks - 6 tests
    // --------------------------------------------------

    it("renders without child action buttons", () => {
        renderRow()

        expect(
            screen.queryByRole("button")
        ).not.toBeInTheDocument()
    })

    it("renders a supplied child action button", () => {
        renderRow({
            children: (
                <button type="button">
                    View details
                </button>
            ),
        })

        expect(
            screen.getByRole("button", {
                name: "View details",
            })
        ).toBeInTheDocument()
    })

    it("renders multiple supplied action buttons", () => {
        renderRow({
            children: (
                <>
                    <button type="button">
                        Edit listing
                    </button>

                    <button type="button">
                        Mark as sold
                    </button>

                    <button type="button">
                        Delete listing
                    </button>
                </>
            ),
        })

        const row = within(getRow())

        expect(
            row.getAllByRole("button")
        ).toHaveLength(3)

        expect(
            row.getByRole("button", {
                name: "Edit listing",
            })
        ).toBeInTheDocument()

        expect(
            row.getByRole("button", {
                name: "Mark as sold",
            })
        ).toBeInTheDocument()

        expect(
            row.getByRole("button", {
                name: "Delete listing",
            })
        ).toBeInTheDocument()
    })

    it("allows a supplied child action to invoke its callback", async () => {
        const user = userEvent.setup()
        const onEdit = vi.fn()

        renderRow({
            children: (
                <button
                    type="button"
                    onClick={() => onEdit(listing)}
                >
                    Edit listing
                </button>
            ),
        })

        await user.click(
            screen.getByRole("button", {
                name: "Edit listing",
            })
        )

        expect(onEdit).toHaveBeenCalledWith(listing)
        expect(onEdit).toHaveBeenCalledTimes(1)
    })

    it("keeps multiple child action callbacks independent", async () => {
        const user = userEvent.setup()
        const onEdit = vi.fn()
        const onDelete = vi.fn()

        renderRow({
            children: (
                <>
                    <button
                        type="button"
                        onClick={() => onEdit(listing)}
                    >
                        Edit listing
                    </button>

                    <button
                        type="button"
                        onClick={() => onDelete(listing)}
                    >
                        Delete listing
                    </button>
                </>
            ),
        })

        await user.click(
            screen.getByRole("button", {
                name: "Edit listing",
            })
        )

        expect(onEdit).toHaveBeenCalledTimes(1)
        expect(onDelete).not.toHaveBeenCalled()

        await user.click(
            screen.getByRole("button", {
                name: "Delete listing",
            })
        )

        expect(onDelete).toHaveBeenCalledWith(listing)
        expect(onDelete).toHaveBeenCalledTimes(1)
        expect(onEdit).toHaveBeenCalledTimes(1)
    })

    it("preserves the disabled state of a supplied action button", async () => {
        const user = userEvent.setup()
        const onRemove = vi.fn()

        renderRow({
            children: (
                <button
                    type="button"
                    disabled
                    onClick={onRemove}
                >
                    Removing...
                </button>
            ),
        })

        const button = screen.getByRole("button", {
            name: "Removing...",
        })

        expect(button).toBeDisabled()

        await user.click(button)

        expect(onRemove).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Dynamic updates - 4 tests
    // --------------------------------------------------

    it("updates the status when an active listing becomes sold", () => {
        const { rerender, props } = renderRow({
            showStatus: true,
        })

        expect(
            screen.getByText("Active", {
                exact: true,
            })
        ).toBeInTheDocument()

        rerender(
            <ul>
                <ListingRow
                    {...props}
                    listing={{
                        ...listing,
                        status: "sold",
                    }}
                />
            </ul>
        )

        expect(
            screen.getByText("Sold", {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByText("Active", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("updates the displayed price when the listing changes", () => {
        const { rerender, props } = renderRow()

        rerender(
            <ul>
                <ListingRow
                    {...props}
                    listing={{
                        ...listing,
                        price: 300,
                    }}
                />
            </ul>
        )

        expect(
            screen.getByText(
                formatMoney(300),
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                formatMoney(listing.price),
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it("updates the title and details when listing information changes", () => {
        const { rerender, props } = renderRow()

        rerender(
            <ul>
                <ListingRow
                    {...props}
                    listing={{
                        ...listing,
                        title: "Updated Touring Exhaust",
                    }}
                    details="Exhaust · Good"
                />
            </ul>
        )

        expect(
            screen.getByRole("heading", {
                name: "Updated Touring Exhaust",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText("Exhaust · Good", {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByText(defaultDetails, {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("updates the available child actions when the parent changes them", () => {
        const { rerender, props } = renderRow({
            children: (
                <button type="button">
                    Mark as sold
                </button>
            ),
        })

        expect(
            screen.getByRole("button", {
                name: "Mark as sold",
            })
        ).toBeInTheDocument()

        rerender(
            <ul>
                <ListingRow
                    {...props}
                    listing={{
                        ...listing,
                        status: "sold",
                    }}
                >
                    <button type="button">
                        View details
                    </button>
                </ListingRow>
            </ul>
        )

        expect(
            screen.queryByRole("button", {
                name: "Mark as sold",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole("button", {
                name: "View details",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Multiple listings - 3 tests
    // --------------------------------------------------

    it("renders multiple listings in the supplied order", () => {
        render(
            <ul>
                <ListingRow
                    listing={listing}
                    details={defaultDetails}
                />

                <ListingRow
                    listing={soldListing}
                    details="Helmets · New"
                />
            </ul>
        )

        const rows = screen.getAllByRole("listitem")

        expect(rows).toHaveLength(2)

        expect(
            within(rows[0]).getByRole("heading")
        ).toHaveTextContent(listing.title)

        expect(
            within(rows[1]).getByRole("heading")
        ).toHaveTextContent(soldListing.title)
    })

    it("maintains independent listing prices and statuses", () => {
        render(
            <ul>
                <ListingRow
                    listing={listing}
                    details={defaultDetails}
                    showStatus={true}
                />

                <ListingRow
                    listing={soldListing}
                    details="Helmets · New"
                    showStatus={true}
                />
            </ul>
        )

        const activeRow = within(getRow(listing))
        const soldRow = within(getRow(soldListing))

        expect(
            activeRow.getByText("Active", {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            soldRow.getByText("Sold", {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            activeRow.getByText(
                formatMoney(listing.price),
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            soldRow.getByText(
                formatMoney(soldListing.price),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("invokes the correct action for each independent listing row", async () => {
        const user = userEvent.setup()
        const onView = vi.fn()

        render(
            <ul>
                <ListingRow
                    listing={listing}
                    details={defaultDetails}
                >
                    <button
                        type="button"
                        onClick={() => onView(listing)}
                    >
                        View details
                    </button>
                </ListingRow>

                <ListingRow
                    listing={soldListing}
                    details="Helmets · New"
                >
                    <button
                        type="button"
                        onClick={() => onView(soldListing)}
                    >
                        View details
                    </button>
                </ListingRow>
            </ul>
        )

        await user.click(
            within(getRow(soldListing)).getByRole(
                "button",
                { name: "View details" }
            )
        )

        expect(
            onView
        ).toHaveBeenNthCalledWith(1, soldListing)

        await user.click(
            within(getRow(listing)).getByRole(
                "button",
                { name: "View details" }
            )
        )

        expect(
            onView
        ).toHaveBeenNthCalledWith(2, listing)

        expect(onView).toHaveBeenCalledTimes(2)
    })
})

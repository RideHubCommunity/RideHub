
import { describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import ListingCard from "@/components/marketplace/ListingCard"
import { formatMoney } from "@/lib/format"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const listing = {
    id: 701,
    title: "Harley-Davidson Touring Exhaust",
    description: "Excellent condition touring exhaust.",
    category: "Exhaust",
    compatibility: "Harley-Davidson Touring",
    condition: "like_new",
    price: 250,
    location: "San Diego, CA",
    photo_url: "https://example.com/exhaust.jpg",
    seller: {
        id: 601,
        display_name: "Jordan Miller",
    },
}

const secondListing = {
    ...listing,
    id: 702,
    title: "Full Face Motorcycle Helmet",
    category: "Helmets",
    compatibility: null,
    condition: "new",
    price: 175.50,
    location: "El Cajon, CA",
    photo_url: "https://example.com/helmet.jpg",
    seller: {
        id: 602,
        display_name: "Alex Morgan",
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderCard(overrides = {}) {
    const props = {
        listing,
        showSave: true,
        saved: false,
        saving: false,
        onOpen: vi.fn(),
        onToggleSave: vi.fn(),
        ...overrides,
    }

    const result = render(
        <ListingCard {...props} />
    )

    return {
        ...result,
        props,
        onOpen: props.onOpen,
        onToggleSave: props.onToggleSave,
    }
}

function titleButton(item = listing) {
    return screen.getByRole("button", {
        name: item.title,
        exact: true,
    })
}

function saveButton(item = listing) {
    return screen.getByRole("button", {
        name: `Save ${item.title}`,
        exact: true,
    })
}

function removeSavedButton(item = listing) {
    return screen.getByRole("button", {
        name: `Remove ${item.title} from saved items`,
        exact: true,
    })
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ListingCard", () => {

    // --------------------------------------------------
    // Rendering and listing information - 7 tests
    // --------------------------------------------------

    it("renders the listing as a semantic article", () => {
        renderCard()

        expect(
            screen.getByRole("article")
        ).toBeInTheDocument()
    })

    it("renders the listing title as a level-two heading", () => {
        renderCard()

        expect(
            screen.getByRole("heading", {
                name: listing.title,
                level: 2,
            })
        ).toBeInTheDocument()
    })

    it("renders the listing title as an interactive button", () => {
        renderCard()

        expect(
            titleButton()
        ).toBeEnabled()
    })

    it("displays the formatted listing price", () => {
        renderCard()

        expect(
            screen.getByText(
                formatMoney(listing.price),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays a price containing cents", () => {
        renderCard({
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

    it("displays the seller's name", () => {
        renderCard()

        expect(
            screen.getByText(
                "Jordan Miller",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays the listing location", () => {
        renderCard()

        expect(
            screen.getByText(
                "San Diego, CA",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Condition labels - 5 tests
    // --------------------------------------------------

    it.each([
        ["new", "New"],
        ["like_new", "Like new"],
        ["good", "Good"],
        ["fair", "Fair"],
        ["refurbished", "refurbished"],
    ])("displays condition %s as %s", (condition, label) => {
        renderCard({
            listing: {
                ...listing,
                condition,
            },
        })

        expect(
            screen.getByText(label, {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Compatibility and category fallback - 3 tests
    // --------------------------------------------------

    it("displays compatibility when it is provided", () => {
        renderCard()

        expect(
            screen.getByText(
                "Harley-Davidson Touring",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                "Exhaust",
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it("displays the category when compatibility is null", () => {
        renderCard({
            listing: {
                ...listing,
                compatibility: null,
            },
        })

        expect(
            screen.getByText(
                "Exhaust",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays the category when compatibility is empty", () => {
        renderCard({
            listing: {
                ...listing,
                compatibility: "",
            },
        })

        expect(
            screen.getByText(
                "Exhaust",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Photo rendering - 3 tests
    // --------------------------------------------------

    it("renders the listing's remote photo", () => {
        const { container } = renderCard()

        const photo = container.querySelector("img")

        expect(photo).toBeInTheDocument()

        expect(photo).toHaveAttribute(
            "src",
            listing.photo_url
        )
    })

    it("renders the listing photo as decorative", () => {
        const { container } = renderCard()

        expect(
            container.querySelector("img")
        ).toHaveAttribute("alt", "")
    })

    it("retains the listing information when no photo is available", () => {
        const { container } = renderCard({
            listing: {
                ...listing,
                photo_url: null,
            },
        })

        expect(
            container.querySelector("img")
        ).not.toBeInTheDocument()

        expect(
            titleButton()
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                formatMoney(listing.price),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Opening listing details - 4 tests
    // --------------------------------------------------

    it("passes the complete listing to onOpen", async () => {
        const user = userEvent.setup()
        const { onOpen } = renderCard()

        await user.click(titleButton())

        expect(
            onOpen
        ).toHaveBeenCalledWith(listing)
    })

    it("calls onOpen exactly once per title click", async () => {
        const user = userEvent.setup()
        const { onOpen } = renderCard()

        await user.click(titleButton())

        expect(
            onOpen
        ).toHaveBeenCalledTimes(1)
    })

    it("does not toggle the saved state when opening details", async () => {
        const user = userEvent.setup()
        const { onToggleSave } = renderCard()

        await user.click(titleButton())

        expect(
            onToggleSave
        ).not.toHaveBeenCalled()
    })

    it("allows opening details using the keyboard", async () => {
        const user = userEvent.setup()
        const { onOpen } = renderCard()

        titleButton().focus()

        expect(
            titleButton()
        ).toHaveFocus()

        await user.keyboard("{Enter}")

        expect(
            onOpen
        ).toHaveBeenCalledWith(listing)
    })

    // --------------------------------------------------
    // Save and bookmark functionality - 8 tests
    // --------------------------------------------------

    it("displays a Save button when saving is available", () => {
        renderCard()

        expect(
            saveButton()
        ).toBeInTheDocument()
    })

    it("hides the bookmark button when showSave is false", () => {
        renderCard({
            showSave: false,
        })

        expect(
            screen.queryByRole("button", {
                name: `Save ${listing.title}`,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(1)
    })

    it("marks an unsaved listing as not pressed", () => {
        renderCard()

        expect(
            saveButton()
        ).toHaveAttribute(
            "aria-pressed",
            "false"
        )
    })

    it("marks a saved listing as pressed", () => {
        renderCard({
            saved: true,
        })

        expect(
            removeSavedButton()
        ).toHaveAttribute(
            "aria-pressed",
            "true"
        )
    })

    it("provides the correct removal label for a saved listing", () => {
        renderCard({
            saved: true,
        })

        expect(
            removeSavedButton()
        ).toHaveAccessibleName(
            `Remove ${listing.title} from saved items`
        )

        expect(
            screen.queryByRole("button", {
                name: `Save ${listing.title}`,
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("passes the complete listing to onToggleSave when saving", async () => {
        const user = userEvent.setup()
        const { onToggleSave } = renderCard()

        await user.click(saveButton())

        expect(
            onToggleSave
        ).toHaveBeenCalledWith(listing)

        expect(
            onToggleSave
        ).toHaveBeenCalledTimes(1)
    })

    it("passes the complete listing to onToggleSave when removing a saved item", async () => {
        const user = userEvent.setup()

        const { onToggleSave } = renderCard({
            saved: true,
        })

        await user.click(removeSavedButton())

        expect(
            onToggleSave
        ).toHaveBeenCalledWith(listing)

        expect(
            onToggleSave
        ).toHaveBeenCalledTimes(1)
    })

    it("does not open listing details when toggling the bookmark", async () => {
        const user = userEvent.setup()
        const { onOpen } = renderCard()

        await user.click(saveButton())

        expect(
            onOpen
        ).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Pending save behavior - 4 tests
    // --------------------------------------------------

    it("disables the Save button while saving", () => {
        renderCard({
            saving: true,
        })

        expect(
            saveButton()
        ).toBeDisabled()
    })

    it("disables the removal button while updating a saved listing", () => {
        renderCard({
            saved: true,
            saving: true,
        })

        expect(
            removeSavedButton()
        ).toBeDisabled()
    })

    it("prevents repeated bookmark actions while saving", async () => {
        const user = userEvent.setup()

        const { onToggleSave } = renderCard({
            saving: true,
        })

        await user.click(saveButton())

        expect(
            onToggleSave
        ).not.toHaveBeenCalled()
    })

    it("still allows listing details to be opened while saving", async () => {
        const user = userEvent.setup()

        const { onOpen } = renderCard({
            saving: true,
        })

        expect(
            titleButton()
        ).toBeEnabled()

        await user.click(titleButton())

        expect(
            onOpen
        ).toHaveBeenCalledWith(listing)
    })

    // --------------------------------------------------
    // Dynamic updates - 3 tests
    // --------------------------------------------------

    it("updates the bookmark label and pressed state when saved changes", () => {
        const {
            rerender,
            props,
        } = renderCard()

        expect(
            saveButton()
        ).toHaveAttribute(
            "aria-pressed",
            "false"
        )

        rerender(
            <ListingCard
                {...props}
                saved={true}
            />
        )

        expect(
            removeSavedButton()
        ).toHaveAttribute(
            "aria-pressed",
            "true"
        )
    })

    it("re-enables the bookmark button when saving finishes", () => {
        const {
            rerender,
            props,
        } = renderCard({
            saving: true,
        })

        expect(
            saveButton()
        ).toBeDisabled()

        rerender(
            <ListingCard
                {...props}
                saving={false}
            />
        )

        expect(
            saveButton()
        ).toBeEnabled()
    })

    it("renders multiple listings with independent actions and bookmark states", async () => {
        const user = userEvent.setup()
        const onOpen = vi.fn()
        const onToggleSave = vi.fn()

        render(
            <>
                <ListingCard
                    listing={listing}
                    showSave={true}
                    saved={false}
                    saving={false}
                    onOpen={onOpen}
                    onToggleSave={onToggleSave}
                />

                <ListingCard
                    listing={secondListing}
                    showSave={true}
                    saved={true}
                    saving={false}
                    onOpen={onOpen}
                    onToggleSave={onToggleSave}
                />
            </>
        )

        const cards = screen.getAllByRole("article")

        expect(cards).toHaveLength(2)

        expect(
            within(cards[0]).getByRole("button", {
                name: `Save ${listing.title}`,
            })
        ).toHaveAttribute(
            "aria-pressed",
            "false"
        )

        expect(
            within(cards[1]).getByRole("button", {
                name: `Remove ${secondListing.title} from saved items`,
            })
        ).toHaveAttribute(
            "aria-pressed",
            "true"
        )

        await user.click(
            titleButton(secondListing)
        )

        expect(
            onOpen
        ).toHaveBeenCalledWith(secondListing)

        await user.click(
            saveButton(listing)
        )

        expect(
            onToggleSave
        ).toHaveBeenCalledWith(listing)

        expect(onOpen).toHaveBeenCalledTimes(1)
        expect(onToggleSave).toHaveBeenCalledTimes(1)
    })
})

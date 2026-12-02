
import { describe, expect, it, vi } from "vitest"
import { useState } from "react"
import {
    render,
    screen,
    within,
    waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"

import ListingDetailsDialog from "@/components/marketplace/ListingDetailsDialog"
import { formatMoney } from "@/lib/format"
import { timeAgo } from "@/lib/timeAgo"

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
    status: "active",
    price: 250,
    location: "San Diego, CA",
    photo_url: "https://example.com/exhaust.jpg",
    created_at: "2026-11-20T12:00:00Z",
    seller: {
        id: 601,
        display_name: "Jordan Miller",
    },
}

const secondListing = {
    ...listing,
    id: 702,
    title: "Full Face Motorcycle Helmet",
    description: "Brand new motorcycle helmet.",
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

function renderDetails(overrides = {}) {
    const props = {
        open: true,
        onOpenChange: vi.fn(),
        listing,
        isOwn: false,
        canManage: false,
        saved: false,
        saving: false,
        onToggleSave: vi.fn(),
        onMessage: vi.fn(),
        ...overrides,
    }

    const result = render(
        <MemoryRouter>
            <ListingDetailsDialog {...props} />
        </MemoryRouter>
    )

    return {
        ...result,
        props,
        onOpenChange: props.onOpenChange,
        onToggleSave: props.onToggleSave,
        onMessage: props.onMessage,
    }
}

function DialogHarness({ onChange }) {
    const [open, setOpen] = useState(false)

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
            >
                Open listing
            </button>

            <ListingDetailsDialog
                open={open}
                onOpenChange={(value) => {
                    setOpen(value)
                    onChange(value)
                }}
                listing={listing}
                isOwn={false}
                canManage={false}
                saved={false}
                saving={false}
                onToggleSave={vi.fn()}
                onMessage={vi.fn()}
            />
        </>
    )
}

function getDialog(item = listing) {
    return screen.getByRole("dialog", {
        name: item.title,
    })
}

function saveButton() {
    return screen.getByRole("button", {
        name: "Save listing",
        exact: true,
    })
}

function savedButton() {
    return screen.getByRole("button", {
        name: "Saved",
        exact: true,
    })
}

function messageButton() {
    return screen.getByRole("button", {
        name: "Message seller",
        exact: true,
    })
}

function detailValue(label) {
    const term = screen.getByText(label, {
        exact: true,
        selector: "dt",
    })

    return term.parentElement.querySelector("dd")
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ListingDetailsDialog", () => {

    // --------------------------------------------------
    // Dialog visibility and dismissal - 5 tests
    // --------------------------------------------------

    it("renders an accessible dialog when open", () => {
        renderDetails()

        expect(
            getDialog()
        ).toBeInTheDocument()
    })

    it("does not display the dialog when closed", () => {
        renderDetails({
            open: false,
        })

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("does not display listing information when no listing is selected", () => {
        renderDetails({
            open: false,
            listing: null,
        })

        expect(
            screen.queryByText(listing.title)
        ).not.toBeInTheDocument()
    })

    it("opens the dialog when the parent changes its open state", async () => {
        const user = userEvent.setup()

        render(
            <MemoryRouter>
                <DialogHarness onChange={vi.fn()} />
            </MemoryRouter>
        )

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()

        await user.click(
            screen.getByRole("button", {
                name: "Open listing",
            })
        )

        expect(
            getDialog()
        ).toBeInTheDocument()
    })

    it("closes the dialog with Escape and notifies the parent", async () => {
        const user = userEvent.setup()
        const onChange = vi.fn()

        render(
            <MemoryRouter>
                <DialogHarness onChange={onChange} />
            </MemoryRouter>
        )

        await user.click(
            screen.getByRole("button", {
                name: "Open listing",
            })
        )

        expect(
            getDialog()
        ).toBeInTheDocument()

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(
            onChange
        ).toHaveBeenCalledWith(false)
    })

    // --------------------------------------------------
    // Listing information - 7 tests
    // --------------------------------------------------

    it("displays the listing title", () => {
        renderDetails()

        expect(
            within(getDialog()).getByRole("heading", {
                name: listing.title,
            })
        ).toBeInTheDocument()
    })

    it("displays the formatted listing price", () => {
        renderDetails()

        expect(
            screen.getByText(
                formatMoney(listing.price),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays prices containing cents", () => {
        renderDetails({
            listing: secondListing,
        })

        expect(
            screen.getByText(
                formatMoney(secondListing.price),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays the seller's description", () => {
        renderDetails()

        expect(
            screen.getByText(
                listing.description,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("provides an accessible dialog description", () => {
        renderDetails()

        expect(
            getDialog()
        ).toHaveAccessibleDescription(
            listing.description
        )
    })

    it("displays a fallback when the description is null", () => {
        renderDetails({
            listing: {
                ...listing,
                description: null,
            },
        })

        expect(
            screen.getByText(
                "The seller didn't add a description."
            )
        ).toBeInTheDocument()
    })

    it("displays a fallback when the description is empty", () => {
        renderDetails({
            listing: {
                ...listing,
                description: "",
            },
        })

        expect(
            screen.getByText(
                "The seller didn't add a description."
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Condition labels - 4 tests
    // --------------------------------------------------

    it.each([
        ["new", "New condition"],
        ["like_new", "Like new condition"],
        ["good", "Good condition"],
        ["fair", "Fair condition"],
    ])("displays condition %s correctly", (condition, label) => {
        renderDetails({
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
    // Listing details - 7 tests
    // --------------------------------------------------

    it("displays the listing category", () => {
        renderDetails()

        expect(
            detailValue("Category")
        ).toHaveTextContent("Exhaust")
    })

    it("displays compatibility when provided", () => {
        renderDetails()

        expect(
            detailValue("Compatible with")
        ).toHaveTextContent(
            "Harley-Davidson Touring"
        )
    })

    it("omits the compatibility row when compatibility is null", () => {
        renderDetails({
            listing: {
                ...listing,
                compatibility: null,
            },
        })

        expect(
            screen.queryByText("Compatible with", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("omits the compatibility row when compatibility is empty", () => {
        renderDetails({
            listing: {
                ...listing,
                compatibility: "",
            },
        })

        expect(
            screen.queryByText("Compatible with", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("displays the listing location", () => {
        renderDetails()

        expect(
            detailValue("Location")
        ).toHaveTextContent("San Diego, CA")
    })

    it("displays the seller's name", () => {
        renderDetails()

        expect(
            detailValue("Seller")
        ).toHaveTextContent("Jordan Miller")
    })

    it("displays the formatted relative listing date", () => {
        renderDetails()

        expect(
            detailValue("Listed")
        ).toHaveTextContent(
            timeAgo(listing.created_at)
        )
    })

    // --------------------------------------------------
    // Photo rendering - 3 tests
    // --------------------------------------------------

    it("renders the listing photo using its remote URL", () => {
        renderDetails()

        expect(
            screen.getByRole("img", {
                name: `Photo of ${listing.title}`,
            })
        ).toHaveAttribute(
            "src",
            listing.photo_url
        )
    })

    it("provides descriptive alternative text for the listing photo", () => {
        renderDetails()

        expect(
            screen.getByRole("img", {
                name: `Photo of ${listing.title}`,
            })
        ).toHaveAttribute(
            "alt",
            `Photo of ${listing.title}`
        )
    })

    it("retains listing details when the photo is missing", () => {
        renderDetails({
            listing: {
                ...listing,
                photo_url: null,
            },
        })

        expect(
            screen.queryByRole("img", {
                name: `Photo of ${listing.title}`,
            })
        ).not.toBeInTheDocument()

        expect(
            getDialog()
        ).toBeInTheDocument()

        expect(
            detailValue("Seller")
        ).toHaveTextContent("Jordan Miller")
    })

    // --------------------------------------------------
    // Ownership and management permissions - 6 tests
    // --------------------------------------------------

    it("identifies a listing belonging to the current user", () => {
        renderDetails({
            isOwn: true,
        })

        expect(
            screen.getByText(
                /This is your listing\./i
            )
        ).toBeInTheDocument()
    })

    it("displays the management link when the owner can manage listings", () => {
        renderDetails({
            isOwn: true,
            canManage: true,
        })

        expect(
            screen.getByRole("link", {
                name: "Manage it in My Listings",
            })
        ).toHaveAttribute(
            "href",
            "/my-listings"
        )
    })

    it("hides the management link when the owner cannot manage listings", () => {
        renderDetails({
            isOwn: true,
            canManage: false,
        })

        expect(
            screen.queryByRole("link", {
                name: "Manage it in My Listings",
            })
        ).not.toBeInTheDocument()
    })

    it("does not allow users to save their own listing through the dialog", () => {
        renderDetails({
            isOwn: true,
        })

        expect(
            screen.queryByRole("button", {
                name: "Save listing",
                exact: true,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Saved",
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("does not allow users to message themselves through their listing", () => {
        renderDetails({
            isOwn: true,
        })

        expect(
            screen.queryByRole("button", {
                name: "Message seller",
            })
        ).not.toBeInTheDocument()
    })

    it("shows buyer actions instead of owner management actions for another seller's listing", () => {
        renderDetails({
            isOwn: false,
            canManage: true,
        })

        expect(
            saveButton()
        ).toBeInTheDocument()

        expect(
            messageButton()
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                /This is your listing\./i
            )
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("link", {
                name: "Manage it in My Listings",
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Save and bookmark functionality - 7 tests
    // --------------------------------------------------

    it("displays an enabled Save listing button for an unsaved listing", () => {
        renderDetails()

        expect(
            saveButton()
        ).toBeEnabled()

        expect(
            saveButton()
        ).toHaveAttribute(
            "aria-pressed",
            "false"
        )
    })

    it("displays Saved and the pressed state for a saved listing", () => {
        renderDetails({
            saved: true,
        })

        expect(
            savedButton()
        ).toHaveAttribute(
            "aria-pressed",
            "true"
        )

        expect(
            screen.queryByRole("button", {
                name: "Save listing",
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("passes the complete listing to onToggleSave when saving", async () => {
        const user = userEvent.setup()
        const { onToggleSave } = renderDetails()

        await user.click(saveButton())

        expect(
            onToggleSave
        ).toHaveBeenCalledWith(listing)

        expect(
            onToggleSave
        ).toHaveBeenCalledTimes(1)
    })

    it("passes the complete listing to onToggleSave when removing a saved listing", async () => {
        const user = userEvent.setup()

        const { onToggleSave } = renderDetails({
            saved: true,
        })

        await user.click(savedButton())

        expect(
            onToggleSave
        ).toHaveBeenCalledWith(listing)

        expect(
            onToggleSave
        ).toHaveBeenCalledTimes(1)
    })

    it("disables the Save listing button during a pending save", () => {
        renderDetails({
            saving: true,
        })

        expect(
            saveButton()
        ).toBeDisabled()
    })

    it("disables the Saved button during a pending update", () => {
        renderDetails({
            saved: true,
            saving: true,
        })

        expect(
            savedButton()
        ).toBeDisabled()
    })

    it("prevents duplicate save actions while a save is pending", async () => {
        const user = userEvent.setup()

        const { onToggleSave } = renderDetails({
            saving: true,
        })

        await user.click(saveButton())

        expect(
            onToggleSave
        ).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Messaging functionality - 4 tests
    // --------------------------------------------------

    it("displays an enabled Message seller button", () => {
        renderDetails()

        expect(
            messageButton()
        ).toBeEnabled()
    })

    it("passes the complete listing to onMessage", async () => {
        const user = userEvent.setup()
        const { onMessage } = renderDetails()

        await user.click(messageButton())

        expect(
            onMessage
        ).toHaveBeenCalledWith(listing)

        expect(
            onMessage
        ).toHaveBeenCalledTimes(1)
    })

    it("keeps messaging and saving callbacks independent", async () => {
        const user = userEvent.setup()

        const {
            onMessage,
            onToggleSave,
        } = renderDetails()

        await user.click(messageButton())

        expect(
            onMessage
        ).toHaveBeenCalledWith(listing)

        expect(
            onToggleSave
        ).not.toHaveBeenCalled()

        await user.click(saveButton())

        expect(
            onToggleSave
        ).toHaveBeenCalledWith(listing)

        expect(
            onMessage
        ).toHaveBeenCalledTimes(1)
    })

    it("allows messaging the seller while a save operation is pending", async () => {
        const user = userEvent.setup()

        const { onMessage } = renderDetails({
            saving: true,
        })

        expect(
            saveButton()
        ).toBeDisabled()

        expect(
            messageButton()
        ).toBeEnabled()

        await user.click(messageButton())

        expect(
            onMessage
        ).toHaveBeenCalledWith(listing)
    })

    // --------------------------------------------------
    // Dynamic updates - 3 tests
    // --------------------------------------------------

    it("updates the bookmark label and pressed state when saved changes", () => {
        const {
            rerender,
            props,
        } = renderDetails()

        expect(
            saveButton()
        ).toHaveAttribute(
            "aria-pressed",
            "false"
        )

        rerender(
            <MemoryRouter>
                <ListingDetailsDialog
                    {...props}
                    saved={true}
                />
            </MemoryRouter>
        )

        expect(
            savedButton()
        ).toHaveAttribute(
            "aria-pressed",
            "true"
        )
    })

    it("re-enables the save action when the pending operation finishes", () => {
        const {
            rerender,
            props,
        } = renderDetails({
            saving: true,
        })

        expect(
            saveButton()
        ).toBeDisabled()

        rerender(
            <MemoryRouter>
                <ListingDetailsDialog
                    {...props}
                    saving={false}
                />
            </MemoryRouter>
        )

        expect(
            saveButton()
        ).toBeEnabled()
    })

    it("updates listing details and callbacks when a different listing is selected", async () => {
        const user = userEvent.setup()

        const {
            rerender,
            props,
            onMessage,
            onToggleSave,
        } = renderDetails()

        rerender(
            <MemoryRouter>
                <ListingDetailsDialog
                    {...props}
                    listing={secondListing}
                />
            </MemoryRouter>
        )

        expect(
            getDialog(secondListing)
        ).toBeInTheDocument()

        expect(
            detailValue("Seller")
        ).toHaveTextContent("Alex Morgan")

        expect(
            detailValue("Location")
        ).toHaveTextContent("El Cajon, CA")

        expect(
            screen.getByText(
                formatMoney(secondListing.price),
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("heading", {
                name: listing.title,
            })
        ).not.toBeInTheDocument()

        await user.click(messageButton())

        expect(
            onMessage
        ).toHaveBeenCalledWith(secondListing)

        await user.click(saveButton())

        expect(
            onToggleSave
        ).toHaveBeenCalledWith(secondListing)
    })
})

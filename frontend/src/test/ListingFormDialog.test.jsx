
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest"
import { useState } from "react"
import {
    render,
    screen,
    within,
    waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import ListingFormDialog from "@/components/marketplace/ListingFormDialog"
import { api } from "@/api/client"
import {
    COMMON_CATEGORIES,
    CONDITIONS,
} from "@/lib/marketplace"

// --------------------------------------------------
// API mocks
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

// --------------------------------------------------
// Test data
// --------------------------------------------------

const listing = {
    id: 701,
    title: "Harley-Davidson Touring Exhaust",
    price: 250,
    condition: "like_new",
    category: "Exhaust",
    compatibility: "Harley-Davidson Touring",
    location: "San Diego, CA",
    description: "Excellent condition touring exhaust.",
    photo_url: "https://example.com/exhaust.jpg",
    status: "active",
    seller: {
        id: 601,
        display_name: "Jordan Miller",
    },
}

const newListing = {
    id: 702,
    title: "Motorcycle Helmet",
    price: 175.50,
    condition: "like_new",
    category: "Helmets",
    location: "San Diego, CA",
    status: "active",
}

const requiredBody = {
    title: "Motorcycle Helmet",
    price: 175.50,
    condition: "like_new",
    category: "Helmets",
    location: "San Diego, CA",
}

const serverError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to save this listing.",
        },
    },
}

const validationError = {
    response: {
        status: 422,
        data: {
            detail: "The listing price is invalid.",
        },
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function DialogHarness({
    listing: selectedListing,
    onSaved,
    onDelete,
    onOpenChange,
}) {
    const [open, setOpen] = useState(false)

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
            >
                Open listing form
            </button>

            <ListingFormDialog
                open={open}
                listing={selectedListing}
                onOpenChange={(value) => {
                    setOpen(value)
                    onOpenChange(value)
                }}
                onSaved={(saved) => {
                    onSaved(saved)
                    setOpen(false)
                }}
                onDelete={onDelete}
            />
        </>
    )
}

async function openForm(overrides = {}) {
    const user = userEvent.setup()

    const props = {
        listing: undefined,
        onSaved: vi.fn(),
        onDelete: undefined,
        onOpenChange: vi.fn(),
        ...overrides,
    }

    const result = render(
        <DialogHarness {...props} />
    )

    await user.click(
        screen.getByRole("button", {
            name: "Open listing form",
        })
    )

    return {
        ...result,
        user,
        props,
        onSaved: props.onSaved,
        onDelete: props.onDelete,
        onOpenChange: props.onOpenChange,
    }
}

function fields() {
    return {
        title: screen.getByLabelText(/^Listing name/i),
        price: screen.getByLabelText(/^Price \(USD\)/i),
        condition: screen.getByLabelText(/^Condition/i),
        category: screen.getByLabelText(/^Category/i),
        compatibility: screen.getByLabelText(
            /^Compatible motorcycles/i
        ),
        location: screen.getByLabelText(/^Location/i),
        description: screen.getByLabelText(/^Description/i),
        photo: screen.getByLabelText(/^Photo link/i),
    }
}

function publishButton() {
    return screen.getByRole("button", {
        name: "Publish listing",
        exact: true,
    })
}

function saveButton() {
    return screen.getByRole("button", {
        name: "Save changes",
        exact: true,
    })
}

async function replaceValue(user, field, value) {
    await user.clear(field)

    if (value !== "") {
        await user.type(field, String(value))
    }
}

async function fillRequired(user, overrides = {}) {
    const values = {
        title: "Motorcycle Helmet",
        price: "175.50",
        condition: "like_new",
        category: "Helmets",
        location: "San Diego, CA",
        ...overrides,
    }

    const form = fields()

    await replaceValue(user, form.title, values.title)
    await replaceValue(user, form.price, values.price)

    await user.selectOptions(
        form.condition,
        values.condition
    )

    await replaceValue(
        user,
        form.category,
        values.category
    )

    await replaceValue(
        user,
        form.location,
        values.location
    )
}

beforeEach(() => {
    vi.resetAllMocks()

    api.post.mockResolvedValue({
        data: newListing,
    })

    api.put.mockResolvedValue({
        data: listing,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ListingFormDialog", () => {

    // --------------------------------------------------
    // Dialog rendering and defaults - 6 tests
    // --------------------------------------------------

    it("does not render the dialog when closed", () => {
        render(
            <ListingFormDialog
                open={false}
                onOpenChange={vi.fn()}
                onSaved={vi.fn()}
            />
        )

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("opens the Sell a part dialog for a new listing", async () => {
        await openForm()

        expect(
            screen.getByRole("dialog", {
                name: "Sell a part",
            })
        ).toBeInTheDocument()
    })

    it("displays the marketplace eyebrow and dialog description", async () => {
        await openForm()

        expect(
            screen.getByText("The parts marketplace")
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "Buyers see these details and can message you about it."
            )
        ).toBeInTheDocument()
    })

    it("initializes new listing text fields as empty", async () => {
        await openForm()

        const form = fields()

        expect(form.title).toHaveValue("")
        expect(form.price).toHaveValue(null)
        expect(form.category).toHaveValue("")
        expect(form.compatibility).toHaveValue("")
        expect(form.location).toHaveValue("")
        expect(form.description).toHaveValue("")
        expect(form.photo).toHaveValue("")
    })

    it("defaults the listing condition to like new", async () => {
        await openForm()

        expect(
            fields().condition
        ).toHaveValue("like_new")
    })

    it("displays Publish listing without edit actions", async () => {
        await openForm()

        expect(
            publishButton()
        ).toBeEnabled()

        expect(
            screen.queryByRole("button", {
                name: "Save changes",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Delete listing",
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Editing and prefilled fields - 5 tests
    // --------------------------------------------------

    it("opens the Edit listing dialog for an existing listing", async () => {
        await openForm({ listing })

        expect(
            screen.getByRole("dialog", {
                name: "Edit listing",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText("Your listing")
        ).toBeInTheDocument()
    })

    it("prefills all required listing fields when editing", async () => {
        await openForm({ listing })

        const form = fields()

        expect(form.title).toHaveValue(listing.title)
        expect(form.price).toHaveValue(listing.price)
        expect(form.condition).toHaveValue(listing.condition)
        expect(form.category).toHaveValue(listing.category)
        expect(form.location).toHaveValue(listing.location)
    })

    it("prefills all optional listing fields when editing", async () => {
        await openForm({ listing })

        const form = fields()

        expect(form.compatibility).toHaveValue(
            listing.compatibility
        )

        expect(form.description).toHaveValue(
            listing.description
        )

        expect(form.photo).toHaveValue(
            listing.photo_url
        )
    })

    it("converts null optional fields to empty inputs", async () => {
        await openForm({
            listing: {
                ...listing,
                compatibility: null,
                description: null,
                photo_url: null,
            },
        })

        const form = fields()

        expect(form.compatibility).toHaveValue("")
        expect(form.description).toHaveValue("")
        expect(form.photo).toHaveValue("")
    })

    it("displays Save changes instead of Publish listing when editing", async () => {
        await openForm({ listing })

        expect(
            saveButton()
        ).toBeEnabled()

        expect(
            screen.queryByRole("button", {
                name: "Publish listing",
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Field options and constraints - 5 tests
    // --------------------------------------------------

    it("provides all four listing condition options", async () => {
        await openForm()

        const options = within(
            fields().condition
        ).getAllByRole("option")

        expect(
            options.map((option) => ({
                value: option.value,
                label: option.textContent.trim(),
            }))
        ).toEqual(CONDITIONS)
    })

    it("provides all common category suggestions", async () => {
        await openForm()

        const category = fields().category

        expect(category).toHaveAttribute(
            "list",
            "listing-category-options"
        )

        const datalist = document.getElementById(
            "listing-category-options"
        )

        expect(datalist).toBeInTheDocument()

        expect(
            Array.from(
                datalist.querySelectorAll("option")
            ).map((option) => option.value)
        ).toEqual(COMMON_CATEGORIES)
    })

    it("applies the expected maximum field lengths", async () => {
        await openForm()

        const form = fields()

        expect(form.title).toHaveAttribute("maxlength", "200")
        expect(form.category).toHaveAttribute("maxlength", "100")
        expect(form.compatibility).toHaveAttribute("maxlength", "500")
        expect(form.location).toHaveAttribute("maxlength", "200")
        expect(form.photo).toHaveAttribute("maxlength", "2048")
    })

    it("configures price as a positive decimal number", async () => {
        await openForm()

        const price = fields().price

        expect(price).toHaveAttribute("type", "number")
        expect(price).toHaveAttribute("min", "0.01")
        expect(price).toHaveAttribute("step", "0.01")
        expect(price).toHaveAttribute("inputmode", "decimal")
    })

    it("configures the description and photo fields appropriately", async () => {
        await openForm()

        const form = fields()

        expect(form.description.tagName).toBe("TEXTAREA")

        expect(form.photo).toHaveAttribute(
            "type",
            "url"
        )

        expect(
            screen.getByText(
                "A link to a photo that's already online."
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Form validation - 8 tests
    // --------------------------------------------------

    it("marks all mandatory listing fields as required", async () => {
        await openForm()

        const form = fields()

        expect(form.title).toBeRequired()
        expect(form.price).toBeRequired()
        expect(form.condition).toBeRequired()
        expect(form.category).toBeRequired()
        expect(form.location).toBeRequired()

        expect(form.compatibility).not.toBeRequired()
        expect(form.description).not.toBeRequired()
        expect(form.photo).not.toBeRequired()
    })

    it("prevents publishing an entirely empty listing", async () => {
        const { user, onSaved } = await openForm()

        await user.click(publishButton())

        expect(api.post).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()
    })

    it.each([
        ["title", ""],
        ["price", ""],
        ["category", ""],
        ["location", ""],
    ])("prevents publishing when %s is missing", async (field, value) => {
        const { user } = await openForm()

        await fillRequired(user, {
            [field]: value,
        })

        expect(
            fields()[field].checkValidity()
        ).toBe(false)

        await user.click(publishButton())

        expect(api.post).not.toHaveBeenCalled()
    })

    it("rejects zero and negative listing prices", async () => {
        const { user } = await openForm()

        await fillRequired(user, {
            price: "0",
        })

        expect(
            fields().price.validity.rangeUnderflow
        ).toBe(true)

        await user.click(publishButton())

        expect(api.post).not.toHaveBeenCalled()

        await replaceValue(
            user,
            fields().price,
            "-10"
        )

        expect(
            fields().price.validity.rangeUnderflow
        ).toBe(true)

        await user.click(publishButton())

        expect(api.post).not.toHaveBeenCalled()
    })

    it("rejects an invalid photo URL", async () => {
        const { user } = await openForm()

        await fillRequired(user)

        await user.type(
            fields().photo,
            "not-a-valid-url"
        )

        expect(
            fields().photo.validity.typeMismatch
        ).toBe(true)

        await user.click(publishButton())

        expect(api.post).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Creating listings - 7 tests
    // --------------------------------------------------

    it("posts a new listing to the marketplace endpoint", async () => {
        const { user } = await openForm()

        await fillRequired(user)
        await user.click(publishButton())

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace",
            requiredBody
        )

        expect(api.put).not.toHaveBeenCalled()
    })

    it("converts the entered price to a number", async () => {
        const { user } = await openForm()

        await fillRequired(user, {
            price: "299.99",
        })

        await user.click(publishButton())

        const body = api.post.mock.calls[0][1]

        expect(body.price).toBe(299.99)
        expect(typeof body.price).toBe("number")
    })

    it("accepts the minimum permitted price of one cent", async () => {
        const { user } = await openForm()

        await fillRequired(user, {
            price: "0.01",
        })

        await user.click(publishButton())

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace",
            {
                ...requiredBody,
                price: 0.01,
            }
        )
    })

    it("trims required text fields before submitting", async () => {
        const { user } = await openForm()

        await fillRequired(user, {
            title: "  Motorcycle Helmet  ",
            category: "  Helmets  ",
            location: "  San Diego, CA  ",
        })

        await user.click(publishButton())

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace",
            requiredBody
        )
    })

    it("includes and trims optional fields when provided", async () => {
        const { user } = await openForm()

        await fillRequired(user)

        const form = fields()

        await user.type(
            form.compatibility,
            "  Universal fit  "
        )

        await user.type(
            form.description,
            "  Brand new helmet  "
        )

        await user.type(
            form.photo,
            "https://example.com/helmet.jpg"
        )

        await user.click(publishButton())

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace",
            {
                ...requiredBody,
                compatibility: "Universal fit",
                description: "Brand new helmet",
                photo_url: "https://example.com/helmet.jpg",
            }
        )
    })

    it("omits empty and whitespace-only optional fields from new listings", async () => {
        const { user } = await openForm()

        await fillRequired(user)

        await user.type(
            fields().compatibility,
            "   "
        )

        await user.type(
            fields().description,
            "   "
        )

        await user.click(publishButton())

        const body = api.post.mock.calls[0][1]

        expect(body).not.toHaveProperty("compatibility")
        expect(body).not.toHaveProperty("description")
        expect(body).not.toHaveProperty("photo_url")
    })

    it("supports a custom category and a different condition", async () => {
        const { user } = await openForm()

        await fillRequired(user, {
            category: "Custom fabrication",
            condition: "fair",
        })

        await user.click(publishButton())

        expect(api.post).toHaveBeenCalledWith(
            "/marketplace",
            {
                ...requiredBody,
                category: "Custom fabrication",
                condition: "fair",
            }
        )
    })

    // --------------------------------------------------
    // Updating listings - 5 tests
    // --------------------------------------------------

    it("updates an existing listing using its ID", async () => {
        const { user } = await openForm({ listing })

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/701",
            {
                title: listing.title,
                price: listing.price,
                condition: listing.condition,
                category: listing.category,
                location: listing.location,
                compatibility: listing.compatibility,
                description: listing.description,
                photo_url: listing.photo_url,
            }
        )

        expect(api.post).not.toHaveBeenCalled()
    })

    it("submits updated required listing information", async () => {
        const { user } = await openForm({ listing })

        await fillRequired(user, {
            title: "Updated Touring Exhaust",
            price: "225",
            condition: "good",
            category: "Parts",
            location: "El Cajon, CA",
        })

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/701",
            {
                title: "Updated Touring Exhaust",
                price: 225,
                condition: "good",
                category: "Parts",
                location: "El Cajon, CA",
                compatibility: listing.compatibility,
                description: listing.description,
                photo_url: listing.photo_url,
            }
        )
    })

    it("sends null to clear all previously saved optional fields", async () => {
        const { user } = await openForm({ listing })

        const form = fields()

        await user.clear(form.compatibility)
        await user.clear(form.description)
        await user.clear(form.photo)

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/701",
            expect.objectContaining({
                compatibility: null,
                description: null,
                photo_url: null,
            })
        )
    })

    it("preserves optional fields that were not cleared", async () => {
        const { user } = await openForm({ listing })

        await user.clear(fields().description)

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/701",
            expect.objectContaining({
                compatibility: listing.compatibility,
                description: null,
                photo_url: listing.photo_url,
            })
        )
    })

    it("trims edited optional fields and converts whitespace-only values to null", async () => {
        const { user } = await openForm({ listing })

        const form = fields()

        await replaceValue(
            user,
            form.compatibility,
            "  Touring models 2018-2026  "
        )

        await replaceValue(
            user,
            form.description,
            "   "
        )

        await replaceValue(
            user,
            form.photo,
            "https://example.com/updated.jpg"
        )

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/marketplace/701",
            expect.objectContaining({
                compatibility: "Touring models 2018-2026",
                description: null,
                photo_url: "https://example.com/updated.jpg",
            })
        )
    })

    // --------------------------------------------------
    // Saving and callbacks - 5 tests
    // --------------------------------------------------

    it("passes the created listing response to onSaved", async () => {
        const { user, onSaved } = await openForm()

        await fillRequired(user)
        await user.click(publishButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                newListing
            )
        })

        expect(onSaved).toHaveBeenCalledTimes(1)
    })

    it("passes the updated listing response to onSaved", async () => {
        const updated = {
            ...listing,
            price: 225,
        }

        api.put.mockResolvedValue({
            data: updated,
        })

        const { user, onSaved } = await openForm({
            listing,
        })

        await replaceValue(
            user,
            fields().price,
            "225"
        )

        await user.click(saveButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                updated
            )
        })

        expect(onSaved).toHaveBeenCalledTimes(1)
    })

    it("disables the submit button while publishing", async () => {
        let resolveRequest

        api.post.mockImplementation(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user, onSaved } = await openForm()

        await fillRequired(user)
        await user.click(publishButton())

        expect(
            screen.getByRole("button", {
                name: /^Saving/i,
            })
        ).toBeDisabled()

        expect(onSaved).not.toHaveBeenCalled()

        resolveRequest({
            data: newListing,
        })

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                newListing
            )
        })
    })

    it("prevents repeated submissions while publishing", async () => {
        let resolveRequest

        api.post.mockImplementation(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user, onSaved } = await openForm()

        await fillRequired(user)
        await user.click(publishButton())

        const pendingButton = screen.getByRole(
            "button",
            { name: /^Saving/i }
        )

        await user.click(pendingButton)
        await user.click(pendingButton)

        expect(api.post).toHaveBeenCalledTimes(1)

        resolveRequest({
            data: newListing,
        })

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledTimes(1)
        })
    })

    it("disables submission while updating an existing listing", async () => {
        let resolveRequest

        api.put.mockImplementation(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user, onSaved } = await openForm({
            listing,
        })

        await user.click(saveButton())

        const pendingButton = screen.getByRole(
            "button",
            { name: /^Saving/i }
        )

        expect(pendingButton).toBeDisabled()

        await user.click(pendingButton)

        expect(api.put).toHaveBeenCalledTimes(1)
        expect(onSaved).not.toHaveBeenCalled()

        resolveRequest({
            data: listing,
        })

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                listing
            )
        })
    })

    // --------------------------------------------------
    // Error handling and retry - 4 tests
    // --------------------------------------------------

    it("displays a server error when publishing fails", async () => {
        api.post.mockRejectedValueOnce(serverError)

        const { user, onSaved } = await openForm()

        await fillRequired(user)
        await user.click(publishButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to save this listing."
        )

        expect(onSaved).not.toHaveBeenCalled()

        expect(
            publishButton()
        ).toBeEnabled()
    })

    it("preserves entered form values after a failed submission", async () => {
        api.post.mockRejectedValueOnce(serverError)

        const { user } = await openForm()

        await fillRequired(user)

        await user.type(
            fields().description,
            "Brand new helmet"
        )

        await user.click(publishButton())

        await screen.findByRole("alert")

        const form = fields()

        expect(form.title).toHaveValue("Motorcycle Helmet")
        expect(form.price).toHaveValue(175.50)
        expect(form.category).toHaveValue("Helmets")
        expect(form.location).toHaveValue("San Diego, CA")
        expect(form.description).toHaveValue("Brand new helmet")
    })

    it("allows publishing to be retried successfully after an error", async () => {
        api.post.mockRejectedValueOnce(serverError)

        const { user, onSaved } = await openForm()

        await fillRequired(user)
        await user.click(publishButton())

        await screen.findByRole("alert")

        await user.click(publishButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                newListing
            )
        })

        expect(api.post).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("displays an update error and permits a successful retry", async () => {
        api.put.mockRejectedValueOnce(validationError)

        const { user, onSaved } = await openForm({
            listing,
        })

        await user.click(saveButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "The listing price is invalid."
        )

        expect(onSaved).not.toHaveBeenCalled()
        expect(saveButton()).toBeEnabled()

        await replaceValue(
            user,
            fields().price,
            "225"
        )

        await user.click(saveButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledTimes(1)
        })

        expect(api.put).toHaveBeenCalledTimes(2)

        expect(api.put).toHaveBeenLastCalledWith(
            "/marketplace/701",
            expect.objectContaining({
                price: 225,
            })
        )
    })

    // --------------------------------------------------
    // Deletion and dismissal - 5 tests
    // --------------------------------------------------

    it("displays Delete listing when editing with an onDelete callback", async () => {
        await openForm({
            listing,
            onDelete: vi.fn(),
        })

        expect(
            screen.getByRole("button", {
                name: "Delete listing",
            })
        ).toBeEnabled()
    })

    it("hides Delete listing when no deletion callback is supplied", async () => {
        await openForm({ listing })

        expect(
            screen.queryByRole("button", {
                name: "Delete listing",
            })
        ).not.toBeInTheDocument()
    })

    it("invokes the deletion callback without submitting the form", async () => {
        const onDelete = vi.fn()

        const { user, onSaved } = await openForm({
            listing,
            onDelete,
        })

        await user.click(
            screen.getByRole("button", {
                name: "Delete listing",
            })
        )

        expect(onDelete).toHaveBeenCalledTimes(1)

        expect(api.post).not.toHaveBeenCalled()
        expect(api.put).not.toHaveBeenCalled()
        expect(api.delete).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()
    })

    it("does not show Delete listing for a new listing even if a callback is supplied", async () => {
        await openForm({
            onDelete: vi.fn(),
        })

        expect(
            screen.queryByRole("button", {
                name: "Delete listing",
            })
        ).not.toBeInTheDocument()
    })

    it("dismisses the form with Escape without submitting changes", async () => {
        const {
            user,
            onSaved,
            onOpenChange,
        } = await openForm()

        await user.type(
            fields().title,
            "Unpublished listing"
        )

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(onOpenChange).toHaveBeenCalledWith(false)
        expect(api.post).not.toHaveBeenCalled()
        expect(api.put).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()
    })
})

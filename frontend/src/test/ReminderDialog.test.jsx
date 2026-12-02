import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"

import ReminderDialog from "@/components/maintenance/ReminderDialog"
import { api } from "@/api/client"
import { COMMON_SERVICES } from "@/lib/maintenance"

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

const savedReminder = {
    id: 301,
    motorcycle_id: 101,
    title: "Oil Change",
    due_date: "2027-01-15",
    due_mileage: 15000,
    completed: false,
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function DialogHarness({
    bikes,
    onSaved,
    onOpenChange,
    initiallyOpen,
}) {
    const [open, setOpen] = useState(initiallyOpen)

    function handleOpenChange(nextOpen) {
        setOpen(nextOpen)
        onOpenChange(nextOpen)
    }

    return (
        <>
            <button onClick={() => handleOpenChange(true)}>
                Open reminder dialog
            </button>

            <ReminderDialog
                open={open}
                onOpenChange={handleOpenChange}
                motorcycles={bikes}
                onSaved={onSaved}
            />
        </>
    )
}

function renderDialog({
    bikes = motorcycles,
    initiallyOpen = true,
} = {}) {
    const onSaved = vi.fn()
    const onOpenChange = vi.fn()

    const result = render(
        <DialogHarness
            bikes={bikes}
            onSaved={onSaved}
            onOpenChange={onOpenChange}
            initiallyOpen={initiallyOpen}
        />
    )

    return {
        ...result,
        onSaved,
        onOpenChange,
    }
}

function motorcycleField() {
    return screen.getByRole("combobox", {
        name: /^motorcycle/i,
    })
}

function serviceField() {
    return screen.getByLabelText(/^service type/i)
}

function dateField() {
    return screen.getByLabelText(/^due date/i)
}

function mileageField() {
    return screen.getByLabelText(/^due mileage/i)
}

function createButton() {
    return screen.getByRole("button", {
        name: "Create Reminder",
    })
}

async function fillReminder(user, {
    title = "Oil Change",
    date = "2027-01-15",
    mileage = "15000",
} = {}) {
    await user.clear(serviceField())

    if (title !== "") {
        await user.type(serviceField(), title)
    }

    fireEvent.change(dateField(), {
        target: { value: date },
    })

    await user.clear(mileageField())

    if (mileage !== "") {
        await user.type(
            mileageField(),
            String(mileage)
        )
    }
}

// --------------------------------------------------
// Setup
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()

    api.post.mockResolvedValue({
        data: savedReminder,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ReminderDialog", () => {

    // --------------------------------------------------
    // Dialog rendering and initial values
    // --------------------------------------------------

    it("does not display the dialog when closed", () => {
        renderDialog({
            initiallyOpen: false,
        })

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("displays the reminder dialog when opened", async () => {
        const user = userEvent.setup()

        renderDialog({
            initiallyOpen: false,
        })

        await user.click(
            screen.getByRole("button", {
                name: "Open reminder dialog",
            })
        )

        expect(
            screen.getByRole("dialog", {
                name: /set a reminder/i,
            })
        ).toBeInTheDocument()
    })

    it("displays the dialog heading and description", () => {
        renderDialog()

        expect(
            screen.getByText("Future service")
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "Get a heads-up before a service is due."
            )
        ).toBeInTheDocument()
    })

    it("renders all reminder form fields", () => {
        renderDialog()

        expect(motorcycleField()).toBeInTheDocument()
        expect(serviceField()).toBeInTheDocument()
        expect(dateField()).toBeInTheDocument()
        expect(mileageField()).toBeInTheDocument()
        expect(createButton()).toBeInTheDocument()
    })

    it("initializes the first motorcycle and empty reminder fields", () => {
        renderDialog()

        expect(motorcycleField()).toHaveValue("101")
        expect(serviceField()).toHaveValue("")
        expect(dateField()).toHaveValue("")
        expect(mileageField()).toHaveValue(null)
    })

    // --------------------------------------------------
    // Motorcycle selection and service suggestions
    // --------------------------------------------------

    it("displays all motorcycles in the dropdown", () => {
        renderDialog()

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

    it("allows the rider to select another motorcycle", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.selectOptions(
            motorcycleField(),
            "102"
        )

        expect(motorcycleField()).toHaveValue("102")
    })

    it("displays the motorcycle dropdown even with only one bike", () => {
        renderDialog({
            bikes: [motorcycles[0]],
        })

        expect(motorcycleField()).toHaveValue("101")

        expect(
            screen.getByRole("option", {
                name: "2024 Harley-Davidson Street Glide",
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("option", {
                name: "2023 Honda Rebel",
            })
        ).not.toBeInTheDocument()
    })

    it("provides common service suggestions through a datalist", () => {
        renderDialog()

        expect(serviceField()).toHaveAttribute(
            "list",
            "reminder-service-options"
        )

        const datalist = document.getElementById(
            "reminder-service-options"
        )

        expect(datalist).toBeInTheDocument()

        const options = Array.from(
            datalist.querySelectorAll("option")
        ).map((option) => option.value)

        expect(options).toEqual(COMMON_SERVICES)
    })

    it("allows a custom service reminder title", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.type(
            serviceField(),
            "Inspect electrical connectors"
        )

        expect(serviceField()).toHaveValue(
            "Inspect electrical connectors"
        )
    })

    // --------------------------------------------------
    // Required fields and deadline validation
    // --------------------------------------------------

    it("requires motorcycle and service type", () => {
        renderDialog()

        expect(motorcycleField()).toBeRequired()
        expect(serviceField()).toBeRequired()

        expect(dateField()).not.toBeRequired()
        expect(mileageField()).not.toBeRequired()
    })

    it("limits the service title to 200 characters", () => {
        renderDialog()

        expect(serviceField()).toHaveAttribute(
            "maxlength",
            "200"
        )
    })

    it("prevents submission when the service title is empty", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.type(
            mileageField(),
            "15000"
        )

        await user.click(createButton())

        expect(serviceField()).toBeInvalid()
        expect(api.post).not.toHaveBeenCalled()
    })

    it("explains that either a date or mileage deadline can be used", () => {
        renderDialog()

        expect(
            screen.getByText(
                "Fill in a date, an odometer reading, or both. Whichever comes first counts."
            )
        ).toBeInTheDocument()
    })

    it("rejects reminders without either deadline", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.type(
            serviceField(),
            "Oil Change"
        )

        await user.click(createButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Add a due date, a due mileage, or both."
        )

        expect(api.post).not.toHaveBeenCalled()
        expect(createButton()).toBeEnabled()
    })

    it("rejects negative due mileage", async () => {
        const user = userEvent.setup()

        renderDialog()

        expect(mileageField()).toHaveAttribute(
            "min",
            "0"
        )

        await user.type(
            serviceField(),
            "Oil Change"
        )

        await user.type(
            mileageField(),
            "-100"
        )

        expect(mileageField()).toBeInvalid()

        await user.click(createButton())

        expect(api.post).not.toHaveBeenCalled()
    })

    it("allows submission after correcting a missing deadline", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.type(
            serviceField(),
            "Oil Change"
        )

        await user.click(createButton())

        await screen.findByRole("alert")

        await user.type(
            mileageField(),
            "15000"
        )

        await user.click(createButton())

        expect(api.post).toHaveBeenCalledTimes(1)

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            {
                motorcycle_id: 101,
                title: "Oil Change",
                due_mileage: 15000,
            }
        )
    })

    // --------------------------------------------------
    // API submission and payload construction
    // --------------------------------------------------

    it("creates a reminder with both date and mileage deadlines", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillReminder(user)
        await user.click(createButton())

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            {
                motorcycle_id: 101,
                title: "Oil Change",
                due_date: "2027-01-15",
                due_mileage: 15000,
            }
        )

        expect(api.post).toHaveBeenCalledTimes(1)
    })

    it("creates a date-only reminder without including due mileage", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillReminder(user, {
            mileage: "",
        })

        await user.click(createButton())

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            {
                motorcycle_id: 101,
                title: "Oil Change",
                due_date: "2027-01-15",
            }
        )
    })

    it("creates a mileage-only reminder without including a due date", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillReminder(user, {
            date: "",
        })

        await user.click(createButton())

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            {
                motorcycle_id: 101,
                title: "Oil Change",
                due_mileage: 15000,
            }
        )
    })

    it("creates the reminder for the selected motorcycle", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.selectOptions(
            motorcycleField(),
            "102"
        )

        await fillReminder(user)
        await user.click(createButton())

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            expect.objectContaining({
                motorcycle_id: 102,
            })
        )
    })

    it("converts motorcycle ID and due mileage to numeric values", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillReminder(user)
        await user.click(createButton())

        const payload = api.post.mock.calls[0][1]

        expect(typeof payload.motorcycle_id).toBe("number")
        expect(typeof payload.due_mileage).toBe("number")

        expect(payload.motorcycle_id).toBe(101)
        expect(payload.due_mileage).toBe(15000)
    })

    it("trims whitespace from the service title", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillReminder(user, {
            title: "  Oil Change  ",
        })

        await user.click(createButton())

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            expect.objectContaining({
                title: "Oil Change",
            })
        )
    })

    it("preserves zero as a valid due mileage", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillReminder(user, {
            date: "",
            mileage: "0",
        })

        expect(mileageField()).toBeValid()

        await user.click(createButton())

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            {
                motorcycle_id: 101,
                title: "Oil Change",
                due_mileage: 0,
            }
        )
    })

    // --------------------------------------------------
    // Saving states and callbacks
    // --------------------------------------------------

    it("disables submission while reminder creation is pending", async () => {
        const user = userEvent.setup()

        api.post.mockReturnValue(
            new Promise(() => {})
        )

        renderDialog()

        await fillReminder(user)
        await user.click(createButton())

        const button = screen.getByRole("button", {
            name: /saving/i,
        })

        expect(button).toBeDisabled()

        await user.click(button)

        expect(api.post).toHaveBeenCalledTimes(1)
    })

    it("passes the created reminder returned by the API to the parent", async () => {
        const user = userEvent.setup()

        const { onSaved } = renderDialog()

        await fillReminder(user)
        await user.click(createButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                savedReminder
            )
        })

        expect(onSaved).toHaveBeenCalledTimes(1)
    })

    it("closes the dialog after successful reminder creation", async () => {
        const user = userEvent.setup()

        const { onOpenChange } = renderDialog()

        await fillReminder(user)
        await user.click(createButton())

        await waitFor(() => {
            expect(onOpenChange).toHaveBeenCalledWith(
                false
            )

            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })
    })

    // --------------------------------------------------
    // Error handling and retry
    // --------------------------------------------------

    it("displays API errors and preserves all entered reminder information", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValueOnce({
            response: {
                status: 400,
                data: {
                    detail: "Unable to create reminder.",
                },
            },
        })

        const {
            onSaved,
            onOpenChange,
        } = renderDialog()

        await user.selectOptions(
            motorcycleField(),
            "102"
        )

        await fillReminder(user)
        await user.click(createButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to create reminder."
        )

        expect(motorcycleField()).toHaveValue("102")
        expect(serviceField()).toHaveValue("Oil Change")
        expect(dateField()).toHaveValue("2027-01-15")
        expect(mileageField()).toHaveValue(15000)

        expect(createButton()).toBeEnabled()
        expect(onSaved).not.toHaveBeenCalled()
        expect(onOpenChange).not.toHaveBeenCalled()

        expect(
            screen.getByRole("dialog")
        ).toBeInTheDocument()
    })

    it("displays a connection error when the backend is unavailable", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValueOnce(
            new Error("Network Error")
        )

        renderDialog()

        await fillReminder(user)
        await user.click(createButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            /can't reach the RideHub server/i
        )

        expect(createButton()).toBeEnabled()
    })

    it("allows retry after a failed reminder creation request", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Temporary server error.",
                },
            },
        })

        const { onSaved } = renderDialog()

        await fillReminder(user)
        await user.click(createButton())

        await screen.findByRole("alert")

        await user.click(createButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                savedReminder
            )

            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(api.post).toHaveBeenCalledTimes(2)
    })

    // --------------------------------------------------
    // Cancellation and reset
    // --------------------------------------------------

    it("cancels unsaved reminder changes with Escape", async () => {
        const user = userEvent.setup()

        const {
            onSaved,
            onOpenChange,
        } = renderDialog()

        await fillReminder(user)

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(onOpenChange).toHaveBeenCalledWith(
            false
        )

        expect(api.post).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()
    })

    it("restores default values and clears errors when reopened", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.selectOptions(
            motorcycleField(),
            "102"
        )

        await user.type(
            serviceField(),
            "Unsaved reminder"
        )

        await user.click(createButton())

        await screen.findByRole("alert")

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        await user.click(
            screen.getByRole("button", {
                name: "Open reminder dialog",
            })
        )

        expect(motorcycleField()).toHaveValue("101")
        expect(serviceField()).toHaveValue("")
        expect(dateField()).toHaveValue("")
        expect(mileageField()).toHaveValue(null)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()

        expect(api.post).not.toHaveBeenCalled()
    })
})

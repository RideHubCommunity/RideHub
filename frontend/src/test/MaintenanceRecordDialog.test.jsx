
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"

import MaintenanceRecordDialog from "@/components/garage/MaintenanceRecordDialog"
import { api } from "@/api/client"
import { todayDateString } from "@/lib/format"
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

const existingRecord = {
    id: 201,
    motorcycle_id: 102,
    service_type: "Oil Change",
    service_date: "2026-01-15",
    mileage: 4500,
    cost: 89.99,
    notes: "Replaced oil and filter.",
}

const savedRecord = {
    id: 301,
    motorcycle_id: 101,
    service_type: "Oil Change",
    service_date: "2026-01-20",
    mileage: 12500,
    cost: 75.50,
    notes: "Installed a new oil filter.",
}

const updatedRecord = {
    ...existingRecord,
    service_type: "Brake Service",
    cost: 125.50,
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function DialogHarness({
    bikes,
    record,
    defaults,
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
                Open maintenance dialog
            </button>

            <MaintenanceRecordDialog
                open={open}
                onOpenChange={handleOpenChange}
                motorcycles={bikes}
                record={record}
                defaults={defaults}
                onSaved={onSaved}
            />
        </>
    )
}

function renderDialog({
    bikes = motorcycles,
    record,
    defaults,
    initiallyOpen = true,
} = {}) {
    const onSaved = vi.fn()
    const onOpenChange = vi.fn()

    const result = render(
        <DialogHarness
            bikes={bikes}
            record={record}
            defaults={defaults}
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
    return screen.getByLabelText(/^service date/i)
}

function mileageField() {
    return screen.getByLabelText(/^mileage/i)
}

function costField() {
    return screen.getByLabelText(/^cost/i)
}

function notesField() {
    return screen.getByLabelText(/^notes/i)
}

function saveButton() {
    return screen.getByRole("button", {
        name: "Save Record",
    })
}

async function replaceValue(user, field, value) {
    await user.clear(field)

    if (value !== "") {
        await user.type(field, String(value))
    }
}

async function fillRecord(user, {
    service = "Oil Change",
    date = "2026-01-20",
    mileage = "12500",
    cost = "75.50",
    notes = "Installed a new oil filter.",
} = {}) {
    await replaceValue(
        user,
        serviceField(),
        service
    )

    fireEvent.change(dateField(), {
        target: { value: date },
    })

    await replaceValue(
        user,
        mileageField(),
        mileage
    )

    await replaceValue(
        user,
        costField(),
        cost
    )

    await replaceValue(
        user,
        notesField(),
        notes
    )
}

// --------------------------------------------------
// Setup
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()

    api.post.mockResolvedValue({
        data: savedRecord,
    })

    api.put.mockResolvedValue({
        data: updatedRecord,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("MaintenanceRecordDialog", () => {

    // --------------------------------------------------
    // Dialog rendering and default values
    // --------------------------------------------------

    it("does not display the dialog when closed", () => {
        renderDialog({
            initiallyOpen: false,
        })

        expect(
            screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
    })

    it("displays the add maintenance record dialog", () => {
        renderDialog()

        expect(
            screen.getByRole("dialog", {
                name: /add maintenance record/i,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText("Completed work")
        ).toBeInTheDocument()
    })

    it("displays instructions identifying the required fields", () => {
        renderDialog()

        expect(
            screen.getByText(
                "Service type and date are required."
            )
        ).toBeInTheDocument()
    })

    it("renders all maintenance record fields", () => {
        renderDialog()

        expect(motorcycleField()).toBeInTheDocument()
        expect(serviceField()).toBeInTheDocument()
        expect(dateField()).toBeInTheDocument()
        expect(mileageField()).toBeInTheDocument()
        expect(costField()).toBeInTheDocument()
        expect(notesField()).toBeInTheDocument()
    })

    it("defaults the service date to today", () => {
        renderDialog()

        expect(dateField()).toHaveValue(
            todayDateString()
        )
    })

    it("initializes service type, cost and notes as empty", () => {
        renderDialog()

        expect(serviceField()).toHaveValue("")
        expect(costField()).toHaveValue(null)
        expect(notesField()).toHaveValue("")
    })

    // --------------------------------------------------
    // Motorcycle selection and reminder defaults
    // --------------------------------------------------

    it("defaults to the first motorcycle and its current mileage", () => {
        renderDialog()

        expect(motorcycleField()).toHaveValue("101")
        expect(mileageField()).toHaveValue(12500)
    })

    it("displays all available motorcycles in the dropdown", () => {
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

    it("displays the motorcycle name without a dropdown when only one bike exists", () => {
        renderDialog({
            bikes: [motorcycles[0]],
        })

        expect(
            screen.queryByRole("combobox", {
                name: /^motorcycle/i,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getByText(
                "For your 2024 Harley-Davidson Street Glide"
            )
        ).toBeInTheDocument()

        expect(mileageField()).toHaveValue(12500)
    })

    it("prefills the motorcycle, service type and mileage from reminder defaults", () => {
        renderDialog({
            defaults: {
                motorcycleId: 102,
                serviceType: "Brake Service",
            },
        })

        expect(motorcycleField()).toHaveValue("102")
        expect(serviceField()).toHaveValue("Brake Service")
        expect(mileageField()).toHaveValue(5000)
    })

    // --------------------------------------------------
    // Service suggestions and input validation
    // --------------------------------------------------

    it("provides the common service suggestions through a datalist", () => {
        renderDialog()

        expect(serviceField()).toHaveAttribute(
            "list",
            "record-service-options"
        )

        const datalist = document.getElementById(
            "record-service-options"
        )

        expect(datalist).toBeInTheDocument()

        const options = Array.from(
            datalist.querySelectorAll("option")
        ).map((option) => option.value)

        expect(options).toEqual(COMMON_SERVICES)
    })

    it("allows a custom service type outside the suggestions", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.type(
            serviceField(),
            "Custom electrical inspection"
        )

        expect(serviceField()).toHaveValue(
            "Custom electrical inspection"
        )
    })

    it("requires service type and date but leaves mileage, cost and notes optional", () => {
        renderDialog()

        expect(serviceField()).toBeRequired()
        expect(dateField()).toBeRequired()
        expect(motorcycleField()).toBeRequired()

        expect(mileageField()).not.toBeRequired()
        expect(costField()).not.toBeRequired()
        expect(notesField()).not.toBeRequired()
    })

    it("limits service type to 150 characters and prevents empty submissions", async () => {
        const user = userEvent.setup()

        renderDialog()

        expect(serviceField()).toHaveAttribute(
            "maxlength",
            "150"
        )

        await user.click(saveButton())

        expect(serviceField()).toBeInvalid()
        expect(api.post).not.toHaveBeenCalled()
        expect(api.put).not.toHaveBeenCalled()
    })

    it("rejects service dates in the future", () => {
        renderDialog()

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

    it("rejects negative mileage and cost while accepting decimal costs", () => {
        renderDialog()

        expect(mileageField()).toHaveAttribute(
            "min",
            "0"
        )

        expect(costField()).toHaveAttribute(
            "min",
            "0"
        )

        expect(costField()).toHaveAttribute(
            "step",
            "0.01"
        )

        fireEvent.change(mileageField(), {
            target: { value: "-100" },
        })

        fireEvent.change(costField(), {
            target: { value: "-25" },
        })

        expect(mileageField()).toBeInvalid()
        expect(costField()).toBeInvalid()

        fireEvent.change(mileageField(), {
            target: { value: "12500" },
        })

        fireEvent.change(costField(), {
            target: { value: "75.50" },
        })

        expect(mileageField()).toBeValid()
        expect(costField()).toBeValid()
    })

    // --------------------------------------------------
    // Creating maintenance records
    // --------------------------------------------------

    it("creates a maintenance record using the correct POST endpoint and payload", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillRecord(user)
        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/motorcycles/101/maintenance",
            {
                service_type: "Oil Change",
                service_date: "2026-01-20",
                mileage: 12500,
                cost: 75.50,
                notes: "Installed a new oil filter.",
            }
        )

        expect(api.put).not.toHaveBeenCalled()
    })

    it("creates the record for the selected motorcycle", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.selectOptions(
            motorcycleField(),
            "102"
        )

        await fillRecord(user, {
            mileage: "5000",
        })

        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/motorcycles/102/maintenance",
            expect.objectContaining({
                mileage: 5000,
            })
        )
    })

    it("trims whitespace from service type and notes", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillRecord(user, {
            service: "  Oil Change  ",
            notes: "  Replaced the filter.  ",
        })

        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/motorcycles/101/maintenance",
            expect.objectContaining({
                service_type: "Oil Change",
                notes: "Replaced the filter.",
            })
        )
    })

    it("omits empty optional fields when creating a record", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillRecord(user, {
            mileage: "",
            cost: "",
            notes: "",
        })

        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/motorcycles/101/maintenance",
            {
                service_type: "Oil Change",
                service_date: "2026-01-20",
            }
        )
    })

    it("preserves zero mileage and zero cost as numeric values", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillRecord(user, {
            mileage: "0",
            cost: "0",
            notes: "",
        })

        await user.click(saveButton())

        expect(api.post).toHaveBeenCalledWith(
            "/motorcycles/101/maintenance",
            expect.objectContaining({
                mileage: 0,
                cost: 0,
            })
        )
    })

    it("does not include motorcycle_id in the record payload", async () => {
        const user = userEvent.setup()

        renderDialog()

        await fillRecord(user)
        await user.click(saveButton())

        const payload = api.post.mock.calls[0][1]

        expect(payload).not.toHaveProperty(
            "motorcycle_id"
        )

        expect(typeof payload.mileage).toBe("number")
        expect(typeof payload.cost).toBe("number")
    })

    // --------------------------------------------------
    // Editing maintenance records
    // --------------------------------------------------

    it("displays the edit maintenance record dialog", () => {
        renderDialog({
            record: existingRecord,
        })

        expect(
            screen.getByRole("dialog", {
                name: /edit maintenance record/i,
            })
        ).toBeInTheDocument()
    })

    it("prefills all existing maintenance record values", () => {
        renderDialog({
            record: existingRecord,
        })

        expect(serviceField()).toHaveValue(
            existingRecord.service_type
        )

        expect(dateField()).toHaveValue(
            existingRecord.service_date
        )

        expect(mileageField()).toHaveValue(4500)
        expect(costField()).toHaveValue(89.99)

        expect(notesField()).toHaveValue(
            existingRecord.notes
        )
    })

    it("prevents moving an existing record to another motorcycle", () => {
        renderDialog({
            record: existingRecord,
        })

        expect(
            screen.queryByRole("combobox", {
                name: /^motorcycle/i,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getByText(
                "For your 2023 Honda Rebel"
            )
        ).toBeInTheDocument()
    })

    it("updates an existing maintenance record using PUT instead of POST", async () => {
        const user = userEvent.setup()

        renderDialog({
            record: existingRecord,
        })

        await fillRecord(user, {
            service: "Brake Service",
            mileage: "5000",
            cost: "125.50",
            notes: "Replaced front brake pads.",
        })

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/maintenance/201",
            {
                service_type: "Brake Service",
                service_date: "2026-01-20",
                mileage: 5000,
                cost: 125.50,
                notes: "Replaced front brake pads.",
            }
        )

        expect(api.post).not.toHaveBeenCalled()
    })

    it("sends null for optional fields cleared during editing", async () => {
        const user = userEvent.setup()

        renderDialog({
            record: existingRecord,
        })

        await user.clear(mileageField())
        await user.clear(costField())
        await user.clear(notesField())

        await user.click(saveButton())

        expect(api.put).toHaveBeenCalledWith(
            "/maintenance/201",
            {
                service_type: existingRecord.service_type,
                service_date: existingRecord.service_date,
                mileage: null,
                cost: null,
                notes: null,
            }
        )
    })

    // --------------------------------------------------
    // Saving state and callbacks
    // --------------------------------------------------

    it("disables submission while the save request is pending", async () => {
        const user = userEvent.setup()

        api.post.mockReturnValue(
            new Promise(() => {})
        )

        renderDialog()

        await user.type(
            serviceField(),
            "Oil Change"
        )

        await user.click(saveButton())

        const button = screen.getByRole("button", {
            name: /saving/i,
        })

        expect(button).toBeDisabled()

        await user.click(button)

        expect(api.post).toHaveBeenCalledTimes(1)
    })

    it("passes the newly created record to the parent and closes the dialog", async () => {
        const user = userEvent.setup()

        const {
            onSaved,
            onOpenChange,
        } = renderDialog()

        await user.type(
            serviceField(),
            "Oil Change"
        )

        await user.click(saveButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                savedRecord
            )

            expect(onOpenChange).toHaveBeenCalledWith(
                false
            )

            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(onSaved).toHaveBeenCalledTimes(1)
    })

    it("passes the updated record to the parent after editing", async () => {
        const user = userEvent.setup()

        const {
            onSaved,
            onOpenChange,
        } = renderDialog({
            record: existingRecord,
        })

        await replaceValue(
            user,
            serviceField(),
            "Brake Service"
        )

        await user.click(saveButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                updatedRecord
            )

            expect(onOpenChange).toHaveBeenCalledWith(
                false
            )
        })
    })

    // --------------------------------------------------
    // Error handling and retry
    // --------------------------------------------------

    it("displays creation errors and preserves entered information", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValueOnce({
            response: {
                status: 400,
                data: {
                    detail: "Unable to save maintenance record.",
                },
            },
        })

        const {
            onSaved,
            onOpenChange,
        } = renderDialog()

        await fillRecord(user)
        await user.click(saveButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to save maintenance record."
        )

        expect(serviceField()).toHaveValue("Oil Change")
        expect(dateField()).toHaveValue("2026-01-20")
        expect(mileageField()).toHaveValue(12500)
        expect(costField()).toHaveValue(75.50)

        expect(notesField()).toHaveValue(
            "Installed a new oil filter."
        )

        expect(saveButton()).toBeEnabled()
        expect(onSaved).not.toHaveBeenCalled()
        expect(onOpenChange).not.toHaveBeenCalled()
    })

    it("displays editing errors without closing the dialog", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValueOnce({
            response: {
                status: 400,
                data: {
                    detail: "Unable to update maintenance record.",
                },
            },
        })

        const { onSaved } = renderDialog({
            record: existingRecord,
        })

        await replaceValue(
            user,
            serviceField(),
            "Brake Service"
        )

        await user.click(saveButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to update maintenance record."
        )

        expect(serviceField()).toHaveValue(
            "Brake Service"
        )

        expect(saveButton()).toBeEnabled()
        expect(onSaved).not.toHaveBeenCalled()

        expect(
            screen.getByRole("dialog")
        ).toBeInTheDocument()
    })

    it("allows retry after a failed maintenance record submission", async () => {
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

        await user.type(
            serviceField(),
            "Oil Change"
        )

        await user.click(saveButton())

        await screen.findByRole("alert")

        await user.click(saveButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                savedRecord
            )

            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(api.post).toHaveBeenCalledTimes(2)
    })

    // --------------------------------------------------
    // Cancellation and form reset
    // --------------------------------------------------

    it("cancels unsaved maintenance changes with Escape", async () => {
        const user = userEvent.setup()

        const {
            onSaved,
            onOpenChange,
        } = renderDialog()

        await user.type(
            serviceField(),
            "Unsaved service"
        )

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
        expect(api.put).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()
    })

    it("restores default form values when reopened after cancellation", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.type(
            serviceField(),
            "Unsaved service"
        )

        await replaceValue(
            user,
            mileageField(),
            "15000"
        )

        await user.type(costField(), "100")
        await user.type(notesField(), "Unsaved notes")

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        await user.click(
            screen.getByRole("button", {
                name: "Open maintenance dialog",
            })
        )

        expect(serviceField()).toHaveValue("")
        expect(mileageField()).toHaveValue(12500)
        expect(costField()).toHaveValue(null)
        expect(notesField()).toHaveValue("")

        expect(dateField()).toHaveValue(
            todayDateString()
        )

        expect(api.post).not.toHaveBeenCalled()
    })
})

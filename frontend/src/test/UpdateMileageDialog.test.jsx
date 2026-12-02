import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"

import UpdateMileageDialog from "@/components/garage/UpdateMileageDialog"
import { api } from "@/api/client"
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
            put: vi.fn(),
        },
    }
})

// --------------------------------------------------
// Test data
// --------------------------------------------------

const motorcycle = {
    id: 101,
    make: "Harley-Davidson",
    model: "Street Glide",
    year: 2024,
    mileage: 12500,
}

const updatedMotorcycle = {
    ...motorcycle,
    mileage: 13000,
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function DialogHarness({
    bike,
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
                Open mileage dialog
            </button>

            <UpdateMileageDialog
                open={open}
                onOpenChange={handleOpenChange}
                motorcycle={bike}
                onSaved={onSaved}
            />
        </>
    )
}

function renderDialog({
    bike = motorcycle,
    initiallyOpen = true,
} = {}) {
    const onSaved = vi.fn()
    const onOpenChange = vi.fn()

    const result = render(
        <DialogHarness
            bike={bike}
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

function mileageField() {
    return screen.getByRole("spinbutton", {
        name: /odometer reading/i,
    })
}

function updateButton() {
    return screen.getByRole("button", {
        name: "Update Mileage",
    })
}

async function enterMileage(user, mileage) {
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

    api.put.mockResolvedValue({
        data: updatedMotorcycle,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("UpdateMileageDialog", () => {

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

    it("displays the mileage update dialog when opened", async () => {
        const user = userEvent.setup()

        renderDialog({
            initiallyOpen: false,
        })

        await user.click(
            screen.getByRole("button", {
                name: "Open mileage dialog",
            })
        )

        expect(
            screen.getByRole("dialog", {
                name: /update mileage/i,
            })
        ).toBeInTheDocument()
    })

    it("displays the dialog instructions", () => {
        renderDialog()

        expect(
            screen.getByText(
                "Enter the number on your odometer now."
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText("Odometer", {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    it("prefills the current motorcycle mileage", () => {
        renderDialog()

        expect(mileageField()).toHaveValue(12500)
    })

    it("displays the last recorded mileage as a hint", () => {
        renderDialog()

        expect(
            screen.getByText(
                `Last recorded: ${formatKm(12500)}.`
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Mileage validation
    // --------------------------------------------------

    it("requires a numeric odometer reading", () => {
        renderDialog()

        expect(mileageField()).toBeRequired()

        expect(mileageField()).toHaveAttribute(
            "type",
            "number"
        )

        expect(mileageField()).toHaveAttribute(
            "inputmode",
            "numeric"
        )
    })

    it("prevents submission when mileage is empty", async () => {
        const user = userEvent.setup()

        renderDialog()

        await user.clear(mileageField())
        await user.click(updateButton())

        expect(mileageField()).toBeInvalid()
        expect(api.put).not.toHaveBeenCalled()
    })

    it("rejects negative mileage values", async () => {
        const user = userEvent.setup()

        renderDialog()

        expect(mileageField()).toHaveAttribute(
            "min",
            "0"
        )

        await enterMileage(user, "-100")

        expect(mileageField()).toBeInvalid()

        await user.click(updateButton())

        expect(api.put).not.toHaveBeenCalled()
    })

    it("accepts zero as a valid mileage value", async () => {
        const user = userEvent.setup()

        renderDialog()

        await enterMileage(user, "0")

        expect(mileageField()).toHaveValue(0)
        expect(mileageField()).toBeValid()
    })

    // --------------------------------------------------
    // API submission and numeric conversion
    // --------------------------------------------------

    it("submits the updated mileage to the correct motorcycle endpoint", async () => {
        const user = userEvent.setup()

        renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        expect(api.put).toHaveBeenCalledWith(
            "/motorcycles/101",
            {
                mileage: 13000,
            }
        )

        expect(api.put).toHaveBeenCalledTimes(1)
    })

    it("converts the entered mileage into a number", async () => {
        const user = userEvent.setup()

        renderDialog()

        await enterMileage(user, "15000")
        await user.click(updateButton())

        const payload = api.put.mock.calls[0][1]

        expect(typeof payload.mileage).toBe("number")
        expect(payload.mileage).toBe(15000)
    })

    it("does not include unrelated motorcycle fields in the payload", async () => {
        const user = userEvent.setup()

        renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        const payload = api.put.mock.calls[0][1]

        expect(Object.keys(payload)).toEqual([
            "mileage",
        ])

        expect(payload).not.toHaveProperty("make")
        expect(payload).not.toHaveProperty("model")
        expect(payload).not.toHaveProperty("year")
        expect(payload).not.toHaveProperty("image_url")
    })

    it("uses the ID of the motorcycle passed into the dialog", async () => {
        const user = userEvent.setup()

        renderDialog({
            bike: {
                id: 102,
                make: "Honda",
                model: "Rebel",
                year: 2023,
                mileage: 5000,
            },
        })

        await enterMileage(user, "5500")
        await user.click(updateButton())

        expect(api.put).toHaveBeenCalledWith(
            "/motorcycles/102",
            {
                mileage: 5500,
            }
        )
    })

    // --------------------------------------------------
    // Saving state and callbacks
    // --------------------------------------------------

    it("disables submission while the mileage update is pending", async () => {
        const user = userEvent.setup()

        api.put.mockReturnValue(
            new Promise(() => {})
        )

        renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        const savingButton = screen.getByRole(
            "button",
            {
                name: /saving/i,
            }
        )

        expect(savingButton).toBeDisabled()

        await user.click(savingButton)

        expect(api.put).toHaveBeenCalledTimes(1)
    })

    it("passes the updated motorcycle returned by the API to the parent", async () => {
        const user = userEvent.setup()

        const { onSaved } = renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                updatedMotorcycle
            )
        })

        expect(onSaved).toHaveBeenCalledTimes(1)
    })

    it("closes the dialog after a successful mileage update", async () => {
        const user = userEvent.setup()

        const { onOpenChange } = renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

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

    it("displays API errors and preserves the entered mileage", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValueOnce({
            response: {
                status: 400,
                data: {
                    detail: "Unable to update mileage.",
                },
            },
        })

        const {
            onSaved,
            onOpenChange,
        } = renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to update mileage."
        )

        expect(mileageField()).toHaveValue(13000)
        expect(updateButton()).toBeEnabled()

        expect(onSaved).not.toHaveBeenCalled()
        expect(onOpenChange).not.toHaveBeenCalled()

        expect(
            screen.getByRole("dialog")
        ).toBeInTheDocument()
    })

    it("displays a connection error when the backend is unavailable", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValueOnce(
            new Error("Network Error")
        )

        renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            /can't reach the RideHub server/i
        )

        expect(updateButton()).toBeEnabled()
    })

    it("allows retry after a failed mileage update", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Temporary server error.",
                },
            },
        })

        const { onSaved } = renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        await screen.findByRole("alert")

        await user.click(updateButton())

        await waitFor(() => {
            expect(onSaved).toHaveBeenCalledWith(
                updatedMotorcycle
            )

            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(api.put).toHaveBeenCalledTimes(2)
    })

    // --------------------------------------------------
    // Cancellation and form reset
    // --------------------------------------------------

    it("closes with Escape without submitting mileage changes", async () => {
        const user = userEvent.setup()

        const {
            onSaved,
            onOpenChange,
        } = renderDialog()

        await enterMileage(user, "14000")
        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(onOpenChange).toHaveBeenCalledWith(
            false
        )

        expect(api.put).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()
    })

    it("restores the original mileage when reopened after cancellation", async () => {
        const user = userEvent.setup()

        renderDialog()

        await enterMileage(user, "14000")
        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        await user.click(
            screen.getByRole("button", {
                name: "Open mileage dialog",
            })
        )

        expect(mileageField()).toHaveValue(12500)

        expect(api.put).not.toHaveBeenCalled()
    })

    it("clears previous API errors when the dialog is reopened", async () => {
        const user = userEvent.setup()

        api.put.mockRejectedValueOnce({
            response: {
                status: 400,
                data: {
                    detail: "Invalid mileage update.",
                },
            },
        })

        renderDialog()

        await enterMileage(user, "13000")
        await user.click(updateButton())

        await screen.findByRole("alert")

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        await user.click(
            screen.getByRole("button", {
                name: "Open mileage dialog",
            })
        )

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()

        expect(mileageField()).toHaveValue(12500)
    })
})

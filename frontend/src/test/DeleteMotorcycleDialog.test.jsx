import { useState } from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import DeleteMotorcycleDialog from "@/components/garage/DeleteMotorcycleDialog"
import { api } from "@/api/client"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      delete: vi.fn(),
    },
  }
})

const motorcycle = {
  id: 101,
  year: 2024,
  make: "Harley-Davidson",
  model: "Street Glide",
  mileage: 12500,
  image_url: null,
}

const onDeleted = vi.fn()
const onOpenChange = vi.fn()

function DialogHarness({ initiallyOpen = true }) {
  const [open, setOpen] = useState(initiallyOpen)

  function handleOpenChange(nextOpen) {
    onOpenChange(nextOpen)
    setOpen(nextOpen)
  }

  function handleDeleted() {
    onDeleted()
    setOpen(false)
  }

  return (
    <>
      <button onClick={() => setOpen(true)}>
        Open delete dialog
      </button>

      <DeleteMotorcycleDialog
        open={open}
        onOpenChange={handleOpenChange}
        motorcycle={motorcycle}
        onDeleted={handleDeleted}
      />
    </>
  )
}

function renderDialog(initiallyOpen = true) {
  return render(
    <DialogHarness initiallyOpen={initiallyOpen} />
  )
}

function deleteButton() {
  return screen.getByRole("button", {
    name: /^delete motorcycle$/i,
  })
}

function cancelButton() {
  return screen.getByRole("button", {
    name: /^cancel$/i,
  })
}

function apiError(status, detail) {
  return {
    response: {
      status,
      data: { detail },
    },
  }
}

describe("DeleteMotorcycleDialog", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    api.delete.mockResolvedValue({
      data: {},
    })
  })

  it("renders an accessible alert dialog", () => {
    renderDialog()

    expect(
      screen.getByRole("alertdialog")
    ).toBeInTheDocument()
  })

  it("identifies the motorcycle being deleted", () => {
    renderDialog()

    expect(
      screen.getByRole("alertdialog", {
        name: /delete 2024 Harley-Davidson Street Glide/i,
      })
    ).toBeInTheDocument()
  })

  it("warns that associated motorcycle records will also be deleted", () => {
    renderDialog()

    const dialog = screen.getByRole("alertdialog")

    expect(dialog).toHaveTextContent(
      /maintenance history/i
    )

    expect(dialog).toHaveTextContent(
      /reminders/i
    )

    expect(dialog).toHaveTextContent(
      /ride logs/i
    )

    expect(dialog).toHaveTextContent(
      /past appointments/i
    )

    expect(dialog).toHaveTextContent(
      /can't be undone/i
    )
  })

  it("does not display the alert dialog when closed", () => {
    renderDialog(false)

    expect(
      screen.queryByRole("alertdialog")
    ).not.toBeInTheDocument()

    expect(api.delete).not.toHaveBeenCalled()
  })

  it("provides Cancel and Delete motorcycle buttons", () => {
    renderDialog()

    expect(cancelButton()).toBeEnabled()
    expect(deleteButton()).toBeEnabled()

    expect(api.delete).not.toHaveBeenCalled()
  })

  it("cancels deletion without making an API request", async () => {
    const user = userEvent.setup()

    renderDialog()

    await user.click(cancelButton())

    await waitFor(() => {
      expect(
        screen.queryByRole("alertdialog")
      ).not.toBeInTheDocument()
    })

    expect(onOpenChange).toHaveBeenCalledWith(
      false
    )

    expect(api.delete).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it("sends the correct DELETE request after confirmation", async () => {
    const user = userEvent.setup()

    renderDialog()

    await user.click(deleteButton())

    expect(api.delete).toHaveBeenCalledWith(
      "/motorcycles/101"
    )

    expect(api.delete).toHaveBeenCalledTimes(1)
  })

  it("notifies the parent after successful deletion", async () => {
    const user = userEvent.setup()

    renderDialog()

    await user.click(deleteButton())

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledTimes(1)

      expect(
        screen.queryByRole("alertdialog")
      ).not.toBeInTheDocument()
    })
  })

  it("disables deletion while the API request is pending", async () => {
    const user = userEvent.setup()

    api.delete.mockReturnValue(
      new Promise(() => {})
    )

    renderDialog()

    await user.click(deleteButton())

    const deletingButton = screen.getByRole(
      "button",
      {
        name: /^deleting/i,
      }
    )

    expect(deletingButton).toBeDisabled()

    await user.click(deletingButton)

    expect(api.delete).toHaveBeenCalledTimes(1)
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it("displays appointment conflict errors and keeps the dialog open", async () => {
    const user = userEvent.setup()

    api.delete.mockRejectedValue(
      apiError(
        409,
        "Motorcycle has pending or confirmed appointments."
      )
    )

    renderDialog()

    await user.click(deleteButton())

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Motorcycle has pending or confirmed appointments."
    )

    expect(
      screen.getByRole("alertdialog")
    ).toBeInTheDocument()

    expect(deleteButton()).toBeEnabled()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it("allows retry after a failed deletion request", async () => {
    const user = userEvent.setup()

    api.delete
      .mockRejectedValueOnce(
        apiError(500, "Temporary server error")
      )
      .mockResolvedValueOnce({
        data: {},
      })

    renderDialog()

    await user.click(deleteButton())

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Temporary server error"
    )

    await user.click(deleteButton())

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledTimes(1)

      expect(
        screen.queryByRole("alertdialog")
      ).not.toBeInTheDocument()
    })

    expect(api.delete).toHaveBeenCalledTimes(2)
  })

  it("clears previous errors when the dialog is closed and reopened", async () => {
    const user = userEvent.setup()

    api.delete.mockRejectedValue(
      apiError(500, "Unable to delete motorcycle")
    )

    renderDialog()

    await user.click(deleteButton())

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Unable to delete motorcycle"
    )

    await user.click(cancelButton())

    await waitFor(() => {
      expect(
        screen.queryByRole("alertdialog")
      ).not.toBeInTheDocument()
    })

    await user.click(
      screen.getByRole("button", {
        name: "Open delete dialog",
      })
    )

    expect(
      screen.getByRole("alertdialog")
    ).toBeInTheDocument()

    expect(
      screen.queryByRole("alert")
    ).not.toBeInTheDocument()

    expect(deleteButton()).toBeEnabled()
    expect(onDeleted).not.toHaveBeenCalled()
    expect(api.delete).toHaveBeenCalledTimes(1)
  })
})

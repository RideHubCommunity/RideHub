import { useState } from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import MotorcycleFormDialog from "@/components/garage/MotorcycleFormDialog"
import { api } from "@/api/client"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      post: vi.fn(),
      put: vi.fn(),
    },
  }
})

const motorcycle = {
  id: 101,
  make: "Harley-Davidson",
  model: "Street Glide",
  year: 2024,
  mileage: 12500,
  image_url: "https://example.com/bike.jpg",
}

const onSaved = vi.fn()
const onOpenChange = vi.fn()

function DialogHarness({
  motorcycle,
  initiallyOpen = true,
}) {
  const [open, setOpen] = useState(initiallyOpen)

  function handleOpenChange(nextOpen) {
    onOpenChange(nextOpen)
    setOpen(nextOpen)
  }

  return (
    <>
      <button onClick={() => setOpen(true)}>
        Open motorcycle form
      </button>

      <MotorcycleFormDialog
        open={open}
        onOpenChange={handleOpenChange}
        motorcycle={motorcycle}
        onSaved={onSaved}
      />
    </>
  )
}

function renderDialog(bike, initiallyOpen = true) {
  return render(
    <DialogHarness
      motorcycle={bike}
      initiallyOpen={initiallyOpen}
    />
  )
}

function getFields() {
  return {
    make: screen.getByLabelText(/^make\b/i),
    model: screen.getByLabelText(/^model\b/i),
    year: screen.getByLabelText(/^year\b/i),
    mileage: screen.getByLabelText(
      /current mileage/i
    ),
    image: screen.getByLabelText(/photo link/i),
  }
}

async function fillRequired(
  user,
  {
    make = "Harley-Davidson",
    model = "Street Glide",
    year = "2024",
  } = {}
) {
  const fields = getFields()

  await user.clear(fields.make)
  await user.type(fields.make, make)

  await user.clear(fields.model)
  await user.type(fields.model, model)

  await user.clear(fields.year)
  await user.type(fields.year, year)
}

function addButton() {
  return screen.getByRole("button", {
    name: /^add to garage$/i,
  })
}

function saveButton() {
  return screen.getByRole("button", {
    name: /^save changes$/i,
  })
}

describe("MotorcycleFormDialog", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    api.post.mockResolvedValue({
      data: motorcycle,
    })

    api.put.mockResolvedValue({
      data: motorcycle,
    })
  })

  // Dialog rendering and accessibility

  it("displays the Add motorcycle dialog", () => {
    renderDialog()

    expect(
      screen.getByRole("dialog", {
        name: /add motorcycle/i,
      })
    ).toBeInTheDocument()
  })

  it("displays the Edit motorcycle dialog", () => {
    renderDialog(motorcycle)

    expect(
      screen.getByRole("dialog", {
        name: /edit motorcycle/i,
      })
    ).toBeInTheDocument()

    expect(saveButton()).toBeInTheDocument()
  })

  it("does not render the form while the dialog is closed", () => {
    renderDialog(undefined, false)

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument()

    expect(
      screen.queryByLabelText(/^make\b/i)
    ).not.toBeInTheDocument()
  })

  it("initializes all add motorcycle fields as empty", () => {
    renderDialog()

    const fields = getFields()

    expect(fields.make).toHaveValue("")
    expect(fields.model).toHaveValue("")
    expect(fields.year).toHaveValue(null)
    expect(fields.mileage).toHaveValue(null)
    expect(fields.image).toHaveValue("")
  })

  // Form validation

  it("marks make, model and year as required", () => {
    renderDialog()

    const fields = getFields()

    expect(fields.make).toBeRequired()
    expect(fields.model).toBeRequired()
    expect(fields.year).toBeRequired()

    expect(fields.mileage).not.toBeRequired()
    expect(fields.image).not.toBeRequired()
  })

  it("prevents submission when required fields are missing", async () => {
    const user = userEvent.setup()

    renderDialog()

    await user.click(addButton())

    expect(api.post).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it("rejects motorcycle years earlier than 1885", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user, {
      year: "1884",
    })

    const { year } = getFields()

    expect(year).toHaveAttribute("min", "1885")
    expect(year.validity.rangeUnderflow).toBe(true)
    expect(year).toBeInvalid()

    await user.click(addButton())

    expect(api.post).not.toHaveBeenCalled()
  })

  it("rejects motorcycle years beyond next calendar year", async () => {
    const user = userEvent.setup()

    renderDialog()

    const maxYear = new Date().getFullYear() + 1

    await fillRequired(user, {
      year: String(maxYear + 1),
    })

    const { year } = getFields()

    expect(year).toHaveAttribute(
      "max",
      String(maxYear)
    )

    expect(year.validity.rangeOverflow).toBe(true)
    expect(year).toBeInvalid()

    await user.click(addButton())

    expect(api.post).not.toHaveBeenCalled()
  })

  it("rejects negative motorcycle mileage", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user)

    const { mileage } = getFields()

    await user.type(mileage, "-1")

    expect(mileage).toHaveAttribute("min", "0")
    expect(mileage.validity.rangeUnderflow).toBe(true)
    expect(mileage).toBeInvalid()

    await user.click(addButton())

    expect(api.post).not.toHaveBeenCalled()
  })

  // Adding motorcycles

  it("submits the correct POST payload when adding a motorcycle", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user)

    await user.type(
      getFields().mileage,
      "12500"
    )

    await user.click(addButton())

    expect(api.post).toHaveBeenCalledWith(
      "/motorcycles",
      {
        make: "Harley-Davidson",
        model: "Street Glide",
        year: 2024,
        mileage: 12500,
      }
    )

    expect(api.put).not.toHaveBeenCalled()
  })

  it("trims whitespace from motorcycle make and model", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user, {
      make: "  Triumph  ",
      model: "  Street Triple RS  ",
      year: "2025",
    })

    await user.click(addButton())

    expect(api.post).toHaveBeenCalledWith(
      "/motorcycles",
      {
        make: "Triumph",
        model: "Street Triple RS",
        year: 2025,
        mileage: 0,
      }
    )
  })

  it("defaults blank mileage to zero", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user)

    await user.click(addButton())

    expect(api.post).toHaveBeenCalledWith(
      "/motorcycles",
      expect.objectContaining({
        mileage: 0,
      })
    )
  })

  it("converts year and mileage to numeric values", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user)

    await user.type(
      getFields().mileage,
      "8500"
    )

    await user.click(addButton())

    const payload = api.post.mock.calls[0][1]

    expect(typeof payload.year).toBe("number")
    expect(typeof payload.mileage).toBe("number")

    expect(payload.year).toBe(2024)
    expect(payload.mileage).toBe(8500)
  })

  it("includes the photo URL when one is supplied", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user)

    await user.type(
      getFields().image,
      motorcycle.image_url
    )

    await user.click(addButton())

    expect(api.post).toHaveBeenCalledWith(
      "/motorcycles",
      expect.objectContaining({
        image_url: motorcycle.image_url,
      })
    )
  })

  it("omits image_url when adding without a photo", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user)

    await user.click(addButton())

    const payload = api.post.mock.calls[0][1]

    expect(payload).not.toHaveProperty("image_url")
  })

  // Editing motorcycles

  it("prepopulates the form with existing motorcycle information", () => {
    renderDialog(motorcycle)

    const fields = getFields()

    expect(fields.make).toHaveValue(
      motorcycle.make
    )

    expect(fields.model).toHaveValue(
      motorcycle.model
    )

    expect(fields.year).toHaveValue(
      motorcycle.year
    )

    expect(fields.mileage).toHaveValue(
      motorcycle.mileage
    )

    expect(fields.image).toHaveValue(
      motorcycle.image_url
    )
  })

  it("submits edited motorcycle information using PUT", async () => {
    const user = userEvent.setup()

    renderDialog(motorcycle)

    const fields = getFields()

    await user.clear(fields.model)
    await user.type(fields.model, "Road Glide")

    await user.clear(fields.mileage)
    await user.type(fields.mileage, "15000")

    await user.click(saveButton())

    expect(api.put).toHaveBeenCalledWith(
      "/motorcycles/101",
      {
        make: "Harley-Davidson",
        model: "Road Glide",
        year: 2024,
        mileage: 15000,
        image_url: motorcycle.image_url,
      }
    )

    expect(api.post).not.toHaveBeenCalled()
  })

  it("sends null when removing an existing motorcycle photo", async () => {
    const user = userEvent.setup()

    renderDialog(motorcycle)

    await user.clear(getFields().image)

    await user.click(saveButton())

    expect(api.put).toHaveBeenCalledWith(
      "/motorcycles/101",
      expect.objectContaining({
        image_url: null,
      })
    )
  })

  it("allows the motorcycle photo URL to be replaced", async () => {
    const user = userEvent.setup()

    renderDialog(motorcycle)

    const newUrl = "https://example.com/new-bike.jpg"

    await user.clear(getFields().image)
    await user.type(getFields().image, newUrl)

    await user.click(saveButton())

    expect(api.put).toHaveBeenCalledWith(
      "/motorcycles/101",
      expect.objectContaining({
        image_url: newUrl,
      })
    )
  })

  // Submission and error handling

  it("disables submission while saving and prevents duplicate requests", async () => {
    const user = userEvent.setup()

    api.post.mockReturnValue(
      new Promise(() => {})
    )

    renderDialog()

    await fillRequired(user)

    await user.click(addButton())

    const savingButton = screen.getByRole(
      "button",
      {
        name: /^saving/i,
      }
    )

    expect(savingButton).toBeDisabled()

    await user.click(savingButton)

    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it("passes the saved motorcycle to the parent and closes the dialog", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user)

    await user.click(addButton())

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(
        motorcycle
      )

      expect(onOpenChange).toHaveBeenCalledWith(
        false
      )

      expect(
        screen.queryByRole("dialog")
      ).not.toBeInTheDocument()
    })
  })

  it("displays API errors and preserves entered information", async () => {
    const user = userEvent.setup()

    api.post.mockRejectedValue({
      response: {
        status: 400,
        data: {
          detail: "Unable to save motorcycle",
        },
      },
    })

    renderDialog()

    await fillRequired(user)

    await user.type(
      getFields().mileage,
      "12500"
    )

    await user.click(addButton())

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Unable to save motorcycle"
    )

    expect(getFields().make).toHaveValue(
      "Harley-Davidson"
    )

    expect(getFields().model).toHaveValue(
      "Street Glide"
    )

    expect(getFields().mileage).toHaveValue(
      12500
    )

    expect(addButton()).toBeEnabled()

    expect(
      screen.getByRole("dialog")
    ).toBeInTheDocument()

    expect(onSaved).not.toHaveBeenCalled()
  })

  it("allows retry after a failed motorcycle submission", async () => {
    const user = userEvent.setup()

    api.post
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: {
            detail: "Temporary server error",
          },
        },
      })
      .mockResolvedValueOnce({
        data: motorcycle,
      })

    renderDialog()

    await fillRequired(user)

    await user.click(addButton())

    await screen.findByRole("alert")

    await user.click(addButton())

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(
        motorcycle
      )

      expect(
        screen.queryByRole("dialog")
      ).not.toBeInTheDocument()
    })

    expect(api.post).toHaveBeenCalledTimes(2)
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  // Dialog cancellation and reset

  it("closes the dialog without saving when Escape is pressed", async () => {
    const user = userEvent.setup()

    renderDialog()

    await user.type(
      getFields().make,
      "Triumph"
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

  it("resets unsaved form information when the dialog is reopened", async () => {
    const user = userEvent.setup()

    renderDialog()

    await fillRequired(user, {
      make: "Triumph",
      model: "Street Triple RS",
      year: "2025",
    })

    await user.keyboard("{Escape}")

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog")
      ).not.toBeInTheDocument()
    })

    await user.click(
      screen.getByRole("button", {
        name: "Open motorcycle form",
      })
    )

    const fields = getFields()

    expect(fields.make).toHaveValue("")
    expect(fields.model).toHaveValue("")
    expect(fields.year).toHaveValue(null)
    expect(fields.mileage).toHaveValue(null)
    expect(fields.image).toHaveValue("")

    expect(api.post).not.toHaveBeenCalled()
  })
})

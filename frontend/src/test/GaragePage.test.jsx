import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"

import GaragePage from "@/views/rider/GaragePage"
import { api } from "@/api/client"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      get: vi.fn(),
      post: vi.fn(),
    },
  }
})

const firstMotorcycle = {
  id: 101,
  make: "Harley-Davidson",
  model: "Street Glide",
  year: 2024,
  mileage: 12500,
  image_url: null,
}

const secondMotorcycle = {
  id: 102,
  make: "Triumph",
  model: "Street Triple RS",
  year: 2022,
  mileage: 8500,
  image_url: null,
}

const newMotorcycle = {
  id: 103,
  make: "Ducati",
  model: "Monster",
  year: 2025,
  mileage: 500,
  image_url: null,
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/rider/garage"]}>
      <GaragePage />
    </MemoryRouter>
  )
}

function apiError(status, detail) {
  return {
    response: {
      status,
      data: { detail },
    },
  }
}

async function openAddDialog(user) {
  const buttons = screen.getAllByRole("button", {
    name: /^add motorcycle$/i,
  })

  await user.click(buttons[0])

  return screen.getByRole("dialog", {
    name: /add motorcycle/i,
  })
}

async function fillMotorcycleForm(user) {
  const dialog = screen.getByRole("dialog")

  await user.type(
    within(dialog).getByLabelText(/^make\b/i),
    newMotorcycle.make
  )

  await user.type(
    within(dialog).getByLabelText(/^model\b/i),
    newMotorcycle.model
  )

  await user.type(
    within(dialog).getByLabelText(/^year\b/i),
    String(newMotorcycle.year)
  )

  await user.type(
    within(dialog).getByLabelText(/current mileage/i),
    String(newMotorcycle.mileage)
  )
}

async function submitMotorcycle(user) {
  await user.click(
    screen.getByRole("button", {
      name: /^add to garage$/i,
    })
  )
}

describe("GaragePage", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    api.get.mockResolvedValue({
      data: [firstMotorcycle, secondMotorcycle],
    })

    api.post.mockResolvedValue({
      data: newMotorcycle,
    })
  })

  it("displays the My Garage page heading", async () => {
    renderPage()

    expect(
      screen.getByRole("heading", {
        name: /^my garage$/i,
      })
    ).toBeInTheDocument()

    await screen.findByText("Harley-Davidson Street Glide")
  })

  it("requests motorcycles from the correct API endpoint", async () => {
    renderPage()

    await screen.findByText("Harley-Davidson Street Glide")

    expect(api.get).toHaveBeenCalledWith(
      "/motorcycles"
    )

    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it("displays a loading state while retrieving motorcycles", () => {
    api.get.mockReturnValue(
      new Promise(() => {})
    )

    renderPage()

    expect(
      screen.getByText(/loading/i)
    ).toBeInTheDocument()

    expect(
      screen.queryByRole("article")
    ).not.toBeInTheDocument()

    expect(
      screen.queryByText(/your garage is empty/i)
    ).not.toBeInTheDocument()
  })

  it("displays all motorcycles returned by the API", async () => {
    renderPage()

    expect(
      await screen.findByRole("heading", {
        name: "Harley-Davidson Street Glide",
      })
    ).toBeInTheDocument()

    expect(
      screen.getByRole("heading", {
        name: "Triumph Street Triple RS",
      })
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(2)

    expect(
      screen.getAllByRole("listitem")
    ).toHaveLength(2)
  })

  it("provides the correct details link for each motorcycle", async () => {
    renderPage()

    await screen.findByText("Harley-Davidson Street Glide")

    const cards = screen.getAllByRole("article")

    expect(
      within(cards[0]).getByRole("link")
    ).toHaveAttribute(
      "href",
      "/rider/garage/101"
    )

    expect(
      within(cards[1]).getByRole("link")
    ).toHaveAttribute(
      "href",
      "/rider/garage/102"
    )
  })

  it("displays the empty garage message when no motorcycles exist", async () => {
    api.get.mockResolvedValue({
      data: [],
    })

    renderPage()

    expect(
      await screen.findByText(
        "Your garage is empty. Add your first motorcycle."
      )
    ).toBeInTheDocument()

    expect(
      screen.queryByRole("article")
    ).not.toBeInTheDocument()
  })

  it("displays both Add Motorcycle buttons in an empty garage", async () => {
    api.get.mockResolvedValue({
      data: [],
    })

    renderPage()

    await screen.findByText(/your garage is empty/i)

    expect(
      screen.getAllByRole("button", {
        name: /^add motorcycle$/i,
      })
    ).toHaveLength(2)
  })

  it("displays API errors when motorcycles cannot be loaded", async () => {
    api.get.mockRejectedValue(
      apiError(500, "Unable to load garage")
    )

    renderPage()

    expect(
      await screen.findByText(
        "Unable to load garage"
      )
    ).toBeInTheDocument()

    expect(
      screen.getByRole("button", {
        name: /try again/i,
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole("article")
    ).not.toBeInTheDocument()
  })

  it("recovers successfully after retrying a failed request", async () => {
    const user = userEvent.setup()

    api.get
      .mockRejectedValueOnce(
        apiError(500, "Temporary garage error")
      )
      .mockResolvedValueOnce({
        data: [firstMotorcycle],
      })

    renderPage()

    await screen.findByText("Temporary garage error")

    await user.click(
      screen.getByRole("button", {
        name: /try again/i,
      })
    )

    expect(
      await screen.findByText(
        "Harley-Davidson Street Glide"
      )
    ).toBeInTheDocument()

    expect(api.get).toHaveBeenCalledTimes(2)

    expect(
      screen.queryByText("Temporary garage error")
    ).not.toBeInTheDocument()
  })

  it("opens the actual Add Motorcycle form dialog", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText("Harley-Davidson Street Glide")

    const dialog = await openAddDialog(user)

    expect(dialog).toBeInTheDocument()

    expect(
      within(dialog).getByLabelText(/^make\b/i)
    ).toHaveValue("")

    expect(
      within(dialog).getByLabelText(/^model\b/i)
    ).toHaveValue("")
  })

  it("opens the form from the empty garage button", async () => {
    const user = userEvent.setup()

    api.get.mockResolvedValue({
      data: [],
    })

    renderPage()

    await screen.findByText(/your garage is empty/i)

    const buttons = screen.getAllByRole("button", {
      name: /^add motorcycle$/i,
    })

    await user.click(buttons[1])

    expect(
      screen.getByRole("dialog", {
        name: /add motorcycle/i,
      })
    ).toBeInTheDocument()
  })

  it("closes the form without adding a motorcycle when cancelled", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText("Harley-Davidson Street Glide")

    await openAddDialog(user)

    await user.type(
      screen.getByLabelText(/^make\b/i),
      "Ducati"
    )

    await user.keyboard("{Escape}")

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog")
      ).not.toBeInTheDocument()
    })

    expect(api.post).not.toHaveBeenCalled()

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(2)
  })

  it("adds a saved motorcycle without reloading the garage", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText("Harley-Davidson Street Glide")

    await openAddDialog(user)
    await fillMotorcycleForm(user)
    await submitMotorcycle(user)

    expect(api.post).toHaveBeenCalledWith(
      "/motorcycles",
      {
        make: "Ducati",
        model: "Monster",
        year: 2025,
        mileage: 500,
      }
    )

    expect(
      await screen.findByRole("heading", {
        name: "Ducati Monster",
      })
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(3)

    expect(api.get).toHaveBeenCalledTimes(1)

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument()

    expect(
      screen.getByText(
        "2025 Ducati Monster was added to your garage."
      )
    ).toBeInTheDocument()
  })

  it("replaces the empty garage state after adding the first motorcycle", async () => {
    const user = userEvent.setup()

    api.get.mockResolvedValue({
      data: [],
    })

    renderPage()

    await screen.findByText(/your garage is empty/i)

    await openAddDialog(user)
    await fillMotorcycleForm(user)
    await submitMotorcycle(user)

    expect(
      await screen.findByRole("heading", {
        name: "Ducati Monster",
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByText(/your garage is empty/i)
    ).not.toBeInTheDocument()

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(1)

    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it("preserves the garage and allows retry when adding a motorcycle fails", async () => {
    const user = userEvent.setup()

    api.post
      .mockRejectedValueOnce(
        apiError(400, "Unable to add motorcycle")
      )
      .mockResolvedValueOnce({
        data: newMotorcycle,
      })

    renderPage()

    await screen.findByText("Harley-Davidson Street Glide")

    await openAddDialog(user)
    await fillMotorcycleForm(user)
    await submitMotorcycle(user)

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Unable to add motorcycle"
    )

    expect(
      screen.getByRole("dialog")
    ).toBeInTheDocument()

    expect(
      screen.queryByText(/was added to your garage/i)
    ).not.toBeInTheDocument()

    expect(
      screen.getByLabelText(/^make\b/i)
    ).toHaveValue("Ducati")

    expect(
      screen.getByLabelText(/^model\b/i)
    ).toHaveValue("Monster")

    await submitMotorcycle(user)

    expect(
      await screen.findByRole("heading", {
        name: "Ducati Monster",
      })
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(3)

    expect(api.post).toHaveBeenCalledTimes(2)
    expect(api.get).toHaveBeenCalledTimes(1)

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument()
  })
})

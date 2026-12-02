import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  MemoryRouter,
  Routes,
  Route,
} from "react-router-dom"

import MotorcycleDetailsPage from "@/pages/rider/MotorcycleDetailsPage"
import { api } from "@/api/client"
import { formatKm, formatMoney } from "@/lib/format"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      get: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  }
})

vi.mock(
  "@/components/garage/UpdateMileageDialog",
  () => ({
    default: function MockMileageDialog({
      open,
      onOpenChange,
      motorcycle,
      onSaved,
    }) {
      if (!open) return null

      return (
        <div role="dialog" aria-label="Update mileage">
          <button
            onClick={() => {
              onSaved({
                ...motorcycle,
                mileage: 15000,
              })
              onOpenChange(false)
            }}
          >
            Simulate mileage update
          </button>

          <button onClick={() => onOpenChange(false)}>
            Cancel mileage update
          </button>
        </div>
      )
    },
  })
)

vi.mock(
  "@/components/garage/MaintenanceRecordDialog",
  () => ({
    default: function MockMaintenanceDialog({
      open,
      onOpenChange,
      motorcycles,
      onSaved,
    }) {
      if (!open) return null

      return (
        <div role="dialog" aria-label="Add maintenance record">
          <p>
            Selected motorcycle: {motorcycles[0].make}
          </p>

          <button
            onClick={() => {
              onSaved({
                id: 303,
                motorcycle_id: motorcycles[0].id,
                service_type: "Brake inspection",
                service_date: "2026-12-01",
                mileage: 12500,
                cost: 75,
                appointment_id: null,
              })

              onOpenChange(false)
            }}
          >
            Simulate maintenance record
          </button>
        </div>
      )
    },
  })
)

const motorcycle = {
  id: 101,
  make: "Harley-Davidson",
  model: "Street Glide",
  year: 2024,
  mileage: 12500,
  image_url: "https://example.com/bike.jpg",
}

const maintenanceRecord = {
  id: 201,
  motorcycle_id: 101,
  service_type: "Oil change",
  service_date: "2026-11-15",
  mileage: 12000,
  cost: 125,
  appointment_id: null,
}

const workshopRecord = {
  id: 202,
  motorcycle_id: 101,
  service_type: "Tire replacement",
  service_date: "2026-11-10",
  mileage: 11500,
  cost: 350,
  appointment_id: 501,
}

const openReminder = {
  id: 301,
  motorcycle_id: 101,
  title: "Check tire pressure",
  due_date: "2026-12-15",
  due_mileage: 14000,
  completed: false,
}

const completedReminder = {
  id: 302,
  motorcycle_id: 101,
  title: "Completed oil reminder",
  due_date: "2026-11-15",
  due_mileage: 12000,
  completed: true,
}

const ride = {
  id: 401,
  motorcycle_id: 101,
  title: "Pacific Coast Highway",
  ride_date: "2026-11-20",
  distance: 150,
}

function mockDetails({
  bike = motorcycle,
  records = [maintenanceRecord, workshopRecord],
  reminders = [openReminder, completedReminder],
  rides = [ride],
} = {}) {
  api.get.mockImplementation(async (url) => {
    switch (url) {
      case "/motorcycles/101":
        return { data: bike }

      case "/motorcycles/101/maintenance":
        return { data: records }

      case "/reminders":
        return { data: reminders }

      case "/ride-logs":
        return { data: rides }

      default:
        throw new Error(`Unexpected API request: ${url}`)
    }
  })
}

function renderPage() {
  return render(
    <MemoryRouter
      initialEntries={["/rider/garage/101"]}
    >
      <Routes>
        <Route
          path="/rider/garage/:id"
          element={<MotorcycleDetailsPage />}
        />

        <Route
          path="/rider/garage"
          element={<h1>Garage destination</h1>}
        />
      </Routes>
    </MemoryRouter>
  )
}

async function waitForDetails() {
  return screen.findByRole("heading", {
    level: 1,
    name: /2024 Harley-Davidson\s*Street Glide/i,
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

describe("MotorcycleDetailsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    mockDetails()

    api.put.mockResolvedValue({
      data: {
        ...motorcycle,
        model: "Road Glide",
      },
    })

    api.delete.mockResolvedValue({
      data: {},
    })
  })

  // Loading and API requests

  it("displays a loading state while retrieving motorcycle details", () => {
    api.get.mockReturnValue(
      new Promise(() => {})
    )

    renderPage()

    expect(
      screen.getByRole("status")
    ).toHaveTextContent(/loading motorcycle/i)

    expect(
      screen.queryByRole("article")
    ).not.toBeInTheDocument()
  })

  it("requests all four motorcycle data endpoints", async () => {
    renderPage()

    await waitForDetails()

    expect(api.get).toHaveBeenCalledWith(
      "/motorcycles/101"
    )

    expect(api.get).toHaveBeenCalledWith(
      "/motorcycles/101/maintenance"
    )

    expect(api.get).toHaveBeenCalledWith(
      "/reminders",
      {
        params: {
          motorcycle_id: "101",
        },
      }
    )

    expect(api.get).toHaveBeenCalledWith(
      "/ride-logs",
      {
        params: {
          motorcycle_id: "101",
          limit: 3,
        },
      }
    )

    expect(api.get).toHaveBeenCalledTimes(4)
  })

  // Motorcycle information

  it("displays the motorcycle year, make and model", async () => {
    renderPage()

    expect(
      await waitForDetails()
    ).toBeInTheDocument()
  })

  it("displays the formatted motorcycle odometer", async () => {
    renderPage()

    await waitForDetails()

    expect(
      screen.getByText(
        `${formatKm(motorcycle.mileage)} on the odometer`
      )
    ).toBeInTheDocument()
  })

  it("displays the motorcycle photo with accessible alternative text", async () => {
    renderPage()

    await waitForDetails()

    expect(
      screen.getByRole("img", {
        name: "2024 Harley-Davidson Street Glide",
      })
    ).toHaveAttribute(
      "src",
      motorcycle.image_url
    )
  })

  it("displays all four motorcycle information panels", async () => {
    renderPage()

    await waitForDetails()

    expect(
      screen.getByText("Details", { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.getByText("Upcoming reminders", {
        exact: true,
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText("Maintenance history", {
        exact: true,
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText("Recent rides", {
        exact: true,
      })
    ).toBeInTheDocument()
  })

  // Maintenance, reminders and ride history

  it("displays maintenance records and their formatted costs", async () => {
    renderPage()

    await waitForDetails()

    expect(
      screen.getByText("Oil change")
    ).toBeInTheDocument()

    expect(
      screen.getByText("Tire replacement")
    ).toBeInTheDocument()

    expect(
      screen.getByText(formatMoney(125))
    ).toBeInTheDocument()

    expect(
      screen.getByText(formatMoney(350))
    ).toBeInTheDocument()
  })

  it("identifies maintenance records logged by a workshop", async () => {
    renderPage()

    await waitForDetails()

    const record = screen
      .getByText("Tire replacement")
      .closest("li")

    expect(record).toHaveTextContent(
      "Workshop"
    )

    const personalRecord = screen
      .getByText("Oil change")
      .closest("li")

    expect(personalRecord).not.toHaveTextContent(
      "Workshop"
    )
  })

  it("displays open reminders and excludes completed reminders", async () => {
    renderPage()

    await waitForDetails()

    expect(
      screen.getByText("Check tire pressure")
    ).toBeInTheDocument()

    expect(
      screen.queryByText("Completed oil reminder")
    ).not.toBeInTheDocument()
  })

  it("displays recent rides and their formatted distances", async () => {
    renderPage()

    await waitForDetails()

    const rideItem = screen
      .getByText("Pacific Coast Highway")
      .closest("li")

    expect(rideItem).toHaveTextContent(
      formatKm(150)
    )
  })

  it("displays empty states when no related records exist", async () => {
    mockDetails({
      records: [],
      reminders: [],
      rides: [],
    })

    renderPage()

    await waitForDetails()

    expect(
      screen.getByText(
        "No maintenance recorded yet."
      )
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        "No open reminders for this motorcycle."
      )
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        "No rides logged on this motorcycle yet."
      )
    ).toBeInTheDocument()
  })

  // Navigation and errors

  it("provides navigation links to the garage, maintenance and riding journal", async () => {
    renderPage()

    await waitForDetails()

    expect(
      screen.getByRole("link", {
        name: /back to my garage/i,
      })
    ).toHaveAttribute(
      "href",
      "/rider/garage"
    )

    expect(
      screen.getByRole("link", {
        name: /full history/i,
      })
    ).toHaveAttribute(
      "href",
      "/rider/maintenance"
    )

    expect(
      screen.getByRole("link", {
        name: /riding journal/i,
      })
    ).toHaveAttribute(
      "href",
      "/rider/journal"
    )
  })

  it("displays a specific message when the motorcycle is not found", async () => {
    api.get.mockRejectedValue(
      apiError(404, "Motorcycle not found")
    )

    renderPage()

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "This motorcycle isn't in your garage."
    )

    expect(
      screen.getByRole("link", {
        name: /back to my garage/i,
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole("article")
    ).not.toBeInTheDocument()
  })

  it("displays other API errors without showing motorcycle details", async () => {
    api.get.mockRejectedValue(
      apiError(500, "Unable to load motorcycle")
    )

    renderPage()

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Unable to load motorcycle"
    )

    expect(
      screen.queryByRole("article")
    ).not.toBeInTheDocument()
  })

  // Edit motorcycle integration

  it("opens the actual edit motorcycle dialog with existing information", async () => {
    const user = userEvent.setup()

    renderPage()

    await waitForDetails()

    await user.click(
      screen.getByRole("button", {
        name: /^edit motorcycle$/i,
      })
    )

    const dialog = screen.getByRole("dialog", {
      name: /edit motorcycle/i,
    })

    expect(
      within(dialog).getByLabelText(/^make\b/i)
    ).toHaveValue("Harley-Davidson")

    expect(
      within(dialog).getByLabelText(/^model\b/i)
    ).toHaveValue("Street Glide")
  })

  it("updates motorcycle information after saving without reloading the page", async () => {
    const user = userEvent.setup()

    renderPage()

    await waitForDetails()

    await user.click(
      screen.getByRole("button", {
        name: /^edit motorcycle$/i,
      })
    )

    const model = screen.getByLabelText(/^model\b/i)

    await user.clear(model)
    await user.type(model, "Road Glide")

    await user.click(
      screen.getByRole("button", {
        name: /^save changes$/i,
      })
    )

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /2024 Harley-Davidson\s*Road Glide/i,
      })
    ).toBeInTheDocument()

    expect(api.put).toHaveBeenCalledWith(
      "/motorcycles/101",
      expect.objectContaining({
        model: "Road Glide",
      })
    )

    expect(api.get).toHaveBeenCalledTimes(4)

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument()
  })

  // Mileage and maintenance callbacks

  it("updates the displayed mileage after the mileage dialog saves", async () => {
    const user = userEvent.setup()

    renderPage()

    await waitForDetails()

    await user.click(
      screen.getByRole("button", {
        name: /^update mileage$/i,
      })
    )

    expect(
      screen.getByRole("dialog", {
        name: /update mileage/i,
      })
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", {
        name: "Simulate mileage update",
      })
    )

    expect(
      screen.getByText(
        `${formatKm(15000)} on the odometer`
      )
    ).toBeInTheDocument()

    expect(api.get).toHaveBeenCalledTimes(4)

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument()
  })

  it("adds a saved maintenance record to the existing history", async () => {
    const user = userEvent.setup()

    renderPage()

    await waitForDetails()

    await user.click(
      screen.getByRole("button", {
        name: /^add maintenance record$/i,
      })
    )

    expect(
      screen.getByText(
        "Selected motorcycle: Harley-Davidson"
      )
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", {
        name: "Simulate maintenance record",
      })
    )

    expect(
      screen.getByText("Brake inspection")
    ).toBeInTheDocument()

    expect(
      screen.getByText("Oil change")
    ).toBeInTheDocument()

    expect(
      screen.getByText("Tire replacement")
    ).toBeInTheDocument()

    expect(api.get).toHaveBeenCalledTimes(4)

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument()
  })

  // Delete motorcycle integration

  it("allows motorcycle deletion to be cancelled", async () => {
    const user = userEvent.setup()

    renderPage()

    await waitForDetails()

    await user.click(
      screen.getByRole("button", {
        name: /^delete motorcycle$/i,
      })
    )

    const dialog = screen.getByRole("alertdialog")

    await user.click(
      within(dialog).getByRole("button", {
        name: /^cancel$/i,
      })
    )

    await waitFor(() => {
      expect(
        screen.queryByRole("alertdialog")
      ).not.toBeInTheDocument()
    })

    expect(api.delete).not.toHaveBeenCalled()

    expect(
      await waitForDetails()
    ).toBeInTheDocument()
  })

  it("returns to the garage after successfully deleting the motorcycle", async () => {
    const user = userEvent.setup()

    renderPage()

    await waitForDetails()

    await user.click(
      screen.getByRole("button", {
        name: /^delete motorcycle$/i,
      })
    )

    const dialog = screen.getByRole("alertdialog")

    await user.click(
      within(dialog).getByRole("button", {
        name: /^delete motorcycle$/i,
      })
    )

    expect(api.delete).toHaveBeenCalledWith(
      "/motorcycles/101"
    )

    expect(
      await screen.findByRole("heading", {
        name: "Garage destination",
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole("alertdialog")
    ).not.toBeInTheDocument()
  })
})

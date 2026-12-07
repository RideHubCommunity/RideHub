
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
    waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"

import MaintenancePage from "@/views/rider/MaintenancePage"
import { api } from "@/api/client"

// --------------------------------------------------
// API mocks
// --------------------------------------------------

vi.mock("@/api/client", async (importOriginal) => {
    const actual = await importOriginal()

    return {
        ...actual,
        api: {
            ...actual.api,
            get: vi.fn(),
            post: vi.fn(),
            put: vi.fn(),
            delete: vi.fn(),
        },
    }
})

// --------------------------------------------------
// Confirmation dialog mock
// --------------------------------------------------

vi.mock("@/components/common/ConfirmDialog", () => ({
    default: function MockConfirmDialog({
        open,
        onOpenChange,
        title,
        description,
        confirmLabel,
        onConfirm,
    }) {
        if (!open) return null

        return (
            <div role="dialog" aria-label={title}>
                <h2>{title}</h2>
                <p>{description}</p>

                <button
                    onClick={() => onOpenChange(false)}
                >
                    Cancel
                </button>

                <button onClick={onConfirm}>
                    {confirmLabel}
                </button>
            </div>
        )
    },
}))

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

const oilRecord = {
    id: 201,
    motorcycle_id: 101,
    service_type: "Oil Change",
    service_date: "2026-11-20",
    mileage: 12000,
    cost: 75,
    appointment_id: null,
}

const brakeRecord = {
    id: 202,
    motorcycle_id: 102,
    service_type: "Brake Service",
    service_date: "2026-11-25",
    mileage: 4800,
    cost: 250,
    appointment_id: 501,
}

const chainRecord = {
    id: 203,
    motorcycle_id: 101,
    service_type: "Chain Inspection",
    service_date: "2026-11-10",
    mileage: 11500,
    cost: 25,
    appointment_id: null,
}

const overdueReminder = {
    id: 301,
    motorcycle_id: 101,
    title: "Battery Inspection",
    due_mileage: 12000,
    due_date: null,
    completed: false,
}

const soonReminder = {
    id: 302,
    motorcycle_id: 102,
    title: "Coolant Service",
    due_mileage: 5250,
    due_date: null,
    completed: false,
}

const completedReminder = {
    id: 303,
    motorcycle_id: 101,
    title: "Completed Service",
    due_mileage: 11000,
    completed: true,
}

const newRecord = {
    id: 204,
    motorcycle_id: 101,
    service_type: "Engine Inspection",
    service_date: "2026-12-01",
    mileage: 12500,
    appointment_id: null,
}

const reminderWorkRecord = {
    ...newRecord,
    service_type: "Battery Inspection",
}

const newReminder = {
    id: 304,
    motorcycle_id: 101,
    title: "Tire Inspection",
    due_mileage: 13000,
    due_date: null,
    completed: false,
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function mockLoad({
    bikes = motorcycles,
    reminders = [
        overdueReminder,
        soonReminder,
        completedReminder,
    ],
    firstBikeRecords = [
        oilRecord,
        chainRecord,
    ],
    secondBikeRecords = [
        brakeRecord,
    ],
} = {}) {
    api.get.mockImplementation(async (url) => {
        switch (url) {
            case "/motorcycles":
                return { data: bikes }

            case "/reminders":
                return { data: reminders }

            case "/motorcycles/101/maintenance":
                return { data: firstBikeRecords }

            case "/motorcycles/102/maintenance":
                return { data: secondBikeRecords }

            default:
                throw new Error(
                    `Unexpected GET: ${url}`
                )
        }
    })
}

function renderPage() {
    return render(
        <MemoryRouter>
            <MaintenancePage />
        </MemoryRouter>
    )
}

async function renderReady() {
    renderPage()

    await screen.findByRole("heading", {
        name: "Maintenance",
        level: 1,
    })
}

function history() {
    return screen.getByRole("region", {
        name: /service history/i,
    })
}

function recordRow(title) {
    return within(history()).getByRole("row", {
        name: new RegExp(title, "i"),
    })
}

function queryRecord(title) {
    return within(history()).queryByRole("row", {
        name: new RegExp(title, "i"),
    })
}

function bikeFilter() {
    return within(history()).getByRole(
        "combobox",
        { name: /^motorcycle/i }
    )
}

function serviceFilter() {
    return within(history()).getByRole(
        "combobox",
        { name: /^service type/i }
    )
}

function reminderRegion(name) {
    return screen.getByRole("region", {
        name: new RegExp(`^${name}`, "i"),
    })
}

function recordWorkButton(title) {
    return screen.getByRole("button", {
        name: new RegExp(
            `^record work\\s*:\\s*${title}$`,
            "i"
        ),
    })
}

function removeReminderButton(title) {
    return screen.getByRole("button", {
        name: new RegExp(
            `^remove\\s*reminder\\s*:\\s*${title}$`,
            "i"
        ),
    })
}

async function openAddRecord(user) {
    await user.click(
        screen.getByRole("button", {
            name: /^add record$/i,
        })
    )

    return screen.getByRole("dialog", {
        name: /add maintenance record/i,
    })
}

async function openReminder(user) {
    await user.click(
        screen.getByRole("button", {
            name: /^set reminder$/i,
        })
    )

    return screen.getByRole("dialog", {
        name: /set a reminder/i,
    })
}

async function openEditRecord(user, title) {
    await user.click(
        within(recordRow(title)).getByRole(
            "button",
            { name: /^edit/i }
        )
    )

    return screen.getByRole("dialog", {
        name: /edit maintenance record/i,
    })
}

async function openDeleteRecord(user, title) {
    await user.click(
        within(recordRow(title)).getByRole(
            "button",
            { name: /^delete/i }
        )
    )

    return screen.getByRole("dialog", {
        name: new RegExp(
            `delete "${title}"`,
            "i"
        ),
    })
}

async function saveRecord(user, dialog) {
    await user.click(
        within(dialog).getByRole("button", {
            name: "Save Record",
        })
    )
}

// --------------------------------------------------
// Setup
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()

    mockLoad()

    api.post.mockResolvedValue({
        data: newRecord,
    })

    api.put.mockResolvedValue({
        data: {
            ...overdueReminder,
            completed: true,
        },
    })

    api.delete.mockResolvedValue({
        data: null,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("MaintenancePage", () => {

    // --------------------------------------------------
    // Loading and API requests
    // --------------------------------------------------

    it("displays a loading status while requests are pending", () => {
        api.get.mockReturnValue(
            new Promise(() => {})
        )

        renderPage()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(
            /loading maintenance/i
        )
    })

    it("loads motorcycles and reminders", async () => {
        await renderReady()

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles"
        )

        expect(api.get).toHaveBeenCalledWith(
            "/reminders"
        )
    })

    it("loads maintenance records for every motorcycle", async () => {
        await renderReady()

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles/101/maintenance"
        )

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles/102/maintenance"
        )

        expect(api.get).toHaveBeenCalledTimes(4)
    })

    it("displays the maintenance page heading", async () => {
        await renderReady()

        expect(
            screen.getByRole("heading", {
                name: "Maintenance",
                level: 1,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                "Across your motorcycles"
            )
        ).toBeInTheDocument()
    })

    it("displays the service history and creation controls", async () => {
        await renderReady()

        expect(history()).toBeInTheDocument()

        expect(
            screen.getByRole("button", {
                name: /^add record$/i,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole("button", {
                name: /^set reminder$/i,
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Loading errors and retry
    // --------------------------------------------------

    it("displays a server error when initial loading fails", async () => {
        api.get.mockRejectedValue({
            response: {
                status: 500,
                data: {
                    detail: "Unable to load maintenance.",
                },
            },
        })

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load maintenance."
        )

        expect(
            screen.getByRole("button", {
                name: "Try again",
            })
        ).toBeInTheDocument()
    })

    it("displays a connection error when the backend is unavailable", async () => {
        api.get.mockRejectedValue(
            new Error("Network Error")
        )

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            /can't reach the RideHub server/i
        )
    })

    it("displays an error when a motorcycle maintenance request fails", async () => {
        const originalGet =
            api.get.getMockImplementation()

        api.get.mockImplementation((url) => {
            if (
                url ===
                "/motorcycles/102/maintenance"
            ) {
                return Promise.reject({
                    response: {
                        status: 500,
                        data: {
                            detail: "Service history unavailable.",
                        },
                    },
                })
            }

            return originalGet(url)
        })

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Service history unavailable."
        )
    })

    it("reloads the maintenance page after clicking Try again", async () => {
        const user = userEvent.setup()

        api.get.mockRejectedValueOnce({
            response: {
                status: 500,
                data: {
                    detail: "Temporary error.",
                },
            },
        })

        renderPage()

        await screen.findByRole("alert")

        await user.click(
            screen.getByRole("button", {
                name: "Try again",
            })
        )

        expect(
            await screen.findByRole("heading", {
                name: "Maintenance",
                level: 1,
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Empty states
    // --------------------------------------------------

    it("displays a garage link when no motorcycles exist", async () => {
        mockLoad({
            bikes: [],
            reminders: [],
        })

        await renderReady()

        expect(
            screen.getByRole("link", {
                name: "Add one to your garage",
            })
        ).toHaveAttribute(
            "href",
            "/rider/garage"
        )
    })

    it("hides creation controls when the garage is empty", async () => {
        mockLoad({
            bikes: [],
            reminders: [],
        })

        await renderReady()

        expect(
            screen.queryByRole("button", {
                name: /^add record$/i,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: /^set reminder$/i,
            })
        ).not.toBeInTheDocument()
    })

    it("does not request motorcycle-specific records for an empty garage", async () => {
        mockLoad({
            bikes: [],
            reminders: [],
        })

        await renderReady()

        expect(api.get).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("region", {
                name: /service history/i,
            })
        ).not.toBeInTheDocument()
    })

    it("displays an empty service history when no records exist", async () => {
        mockLoad({
            firstBikeRecords: [],
            secondBikeRecords: [],
        })

        await renderReady()

        expect(
            within(history()).getByText(
                "No maintenance recorded yet."
            )
        ).toBeInTheDocument()

        expect(
            within(history()).queryByRole("table")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Record aggregation and filtering
    // --------------------------------------------------

    it("combines maintenance records from all motorcycles", async () => {
        await renderReady()

        expect(
            recordRow("Oil Change")
        ).toBeInTheDocument()

        expect(
            recordRow("Brake Service")
        ).toBeInTheDocument()

        expect(
            recordRow("Chain Inspection")
        ).toBeInTheDocument()
    })

    it("sorts combined service history newest first", async () => {
        await renderReady()

        const rows = within(history()).getAllByRole(
            "row"
        )

        expect(rows[1]).toHaveTextContent(
            "Brake Service"
        )

        expect(rows[2]).toHaveTextContent(
            "Oil Change"
        )

        expect(rows[3]).toHaveTextContent(
            "Chain Inspection"
        )
    })

    it("defaults both history filters to all", async () => {
        await renderReady()

        expect(bikeFilter()).toHaveValue("all")
        expect(serviceFilter()).toHaveValue("all")
    })

    it("lists all motorcycles in the history filter", async () => {
        await renderReady()

        const options = within(
            bikeFilter()
        ).getAllByRole("option")

        expect(
            options.map((option) => option.value)
        ).toEqual([
            "all",
            "101",
            "102",
        ])
    })

    it("lists unique service types in alphabetical order", async () => {
        mockLoad({
            firstBikeRecords: [
                oilRecord,
                chainRecord,
                {
                    ...oilRecord,
                    id: 205,
                    service_date: "2026-11-01",
                },
            ],
        })

        await renderReady()

        const options = within(
            serviceFilter()
        ).getAllByRole("option")

        expect(
            options.map((option) => option.value)
        ).toEqual([
            "all",
            "Brake Service",
            "Chain Inspection",
            "Oil Change",
        ])
    })

    it("filters service history by motorcycle", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            bikeFilter(),
            "101"
        )

        expect(
            recordRow("Oil Change")
        ).toBeInTheDocument()

        expect(
            recordRow("Chain Inspection")
        ).toBeInTheDocument()

        expect(
            queryRecord("Brake Service")
        ).not.toBeInTheDocument()
    })

    it("filters service history by service type", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            serviceFilter(),
            "Brake Service"
        )

        expect(
            recordRow("Brake Service")
        ).toBeInTheDocument()

        expect(
            queryRecord("Oil Change")
        ).not.toBeInTheDocument()

        expect(
            queryRecord("Chain Inspection")
        ).not.toBeInTheDocument()
    })

    it("combines motorcycle and service type filters", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            bikeFilter(),
            "101"
        )

        await user.selectOptions(
            serviceFilter(),
            "Oil Change"
        )

        expect(
            recordRow("Oil Change")
        ).toBeInTheDocument()

        expect(
            within(history()).getAllByRole("row")
        ).toHaveLength(2)
    })

    it("displays a no-matching-records message when filters exclude everything", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            bikeFilter(),
            "102"
        )

        await user.selectOptions(
            serviceFilter(),
            "Oil Change"
        )

        expect(
            within(history()).getByText(
                "No records match these filters."
            )
        ).toBeInTheDocument()
    })

    it("restores all records when filters are reset", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            bikeFilter(),
            "102"
        )

        await user.selectOptions(
            serviceFilter(),
            "Brake Service"
        )

        await user.selectOptions(
            bikeFilter(),
            "all"
        )

        await user.selectOptions(
            serviceFilter(),
            "all"
        )

        expect(
            within(history()).getAllByRole("row")
        ).toHaveLength(4)

        expect(api.get).toHaveBeenCalledTimes(4)
    })

    // --------------------------------------------------
    // Reminder board integration
    // --------------------------------------------------

    it("displays open reminders in their urgency categories", async () => {
        await renderReady()

        expect(
            within(
                reminderRegion("Overdue")
            ).getByText("Battery Inspection")
        ).toBeInTheDocument()

        expect(
            within(
                reminderRegion("Due soon")
            ).getByText("Coolant Service")
        ).toBeInTheDocument()
    })

    it("excludes completed reminders from the board", async () => {
        await renderReady()

        expect(
            screen.queryByText(
                "Completed Service",
                { exact: true }
            )
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: /record work.*completed service/i,
            })
        ).not.toBeInTheDocument()
    })

    it("does not filter the reminder board when service history filters change", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            bikeFilter(),
            "102"
        )

        expect(
            within(
                reminderRegion("Overdue")
            ).getByText("Battery Inspection")
        ).toBeInTheDocument()

        expect(
            within(
                reminderRegion("Due soon")
            ).getByText("Coolant Service")
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Creating maintenance records
    // --------------------------------------------------

    it("opens the actual add maintenance record dialog", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openAddRecord(user)

        expect(dialog).toBeInTheDocument()

        expect(
            within(dialog).getByLabelText(
                /^service type/i
            )
        ).toHaveValue("")
    })

    it("adds a new maintenance record to service history without reloading", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openAddRecord(user)

        await user.type(
            within(dialog).getByLabelText(
                /^service type/i
            ),
            "Engine Inspection"
        )

        await saveRecord(user, dialog)

        await waitFor(() => {
            expect(
                recordRow("Engine Inspection")
            ).toBeInTheDocument()
        })

        expect(api.post).toHaveBeenCalledWith(
            "/motorcycles/101/maintenance",
            expect.objectContaining({
                service_type: "Engine Inspection",
            })
        )

        expect(
            screen.getByText(
                '"Engine Inspection" was added.'
            )
        ).toBeInTheDocument()

        expect(api.get).toHaveBeenCalledTimes(4)
        expect(api.put).not.toHaveBeenCalled()
    })

    it("adds the new service type to the history filter", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openAddRecord(user)

        await user.type(
            within(dialog).getByLabelText(
                /^service type/i
            ),
            "Engine Inspection"
        )

        await saveRecord(user, dialog)

        await waitFor(() => {
            expect(
                within(serviceFilter()).getByRole(
                    "option",
                    { name: "Engine Inspection" }
                )
            ).toBeInTheDocument()
        })
    })

    it("cancels an unsaved maintenance record without changing history", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openAddRecord(user)

        await user.type(
            within(dialog).getByLabelText(
                /^service type/i
            ),
            "Unsaved work"
        )

        await user.keyboard("{Escape}")

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog")
            ).not.toBeInTheDocument()
        })

        expect(api.post).not.toHaveBeenCalled()

        expect(
            within(history()).getAllByRole("row")
        ).toHaveLength(4)
    })

    // --------------------------------------------------
    // Editing maintenance records
    // --------------------------------------------------

    it("opens an edit dialog with the selected record prefilled", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openEditRecord(
            user,
            "Oil Change"
        )

        expect(
            within(dialog).getByLabelText(
                /^service type/i
            )
        ).toHaveValue("Oil Change")

        expect(
            within(dialog).getByLabelText(
                /^mileage/i
            )
        ).toHaveValue(12000)
    })

    it("replaces an edited record instead of adding a duplicate", async () => {
        const user = userEvent.setup()

        api.put.mockResolvedValue({
            data: {
                ...oilRecord,
                service_type: "Oil and Filter Service",
            },
        })

        await renderReady()

        const dialog = await openEditRecord(
            user,
            "Oil Change"
        )

        const field = within(dialog).getByLabelText(
            /^service type/i
        )

        await user.clear(field)

        await user.type(
            field,
            "Oil and Filter Service"
        )

        await saveRecord(user, dialog)

        await waitFor(() => {
            expect(
                recordRow("Oil and Filter Service")
            ).toBeInTheDocument()
        })

        expect(
            queryRecord("Oil Change")
        ).not.toBeInTheDocument()

        expect(
            within(history()).getAllByRole("row")
        ).toHaveLength(4)

        expect(api.put).toHaveBeenCalledWith(
            "/maintenance/201",
            expect.objectContaining({
                service_type: "Oil and Filter Service",
            })
        )

        expect(
            screen.getByText("Record updated.")
        ).toBeInTheDocument()

        expect(api.post).not.toHaveBeenCalled()
    })

    it("does not expose editing or deletion controls for workshop records", async () => {
        await renderReady()

        const row = recordRow("Brake Service")

        expect(
            within(row).queryByRole("button", {
                name: /^edit/i,
            })
        ).not.toBeInTheDocument()

        expect(
            within(row).queryByRole("button", {
                name: /^delete/i,
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Deleting maintenance records
    // --------------------------------------------------

    it("opens a confirmation dialog for the selected maintenance record", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDeleteRecord(
            user,
            "Oil Change"
        )

        expect(
            within(dialog).getByText(
                /this removes the record from your service history/i
            )
        ).toBeInTheDocument()

        expect(api.delete).not.toHaveBeenCalled()
    })

    it("cancels record deletion without calling the API", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDeleteRecord(
            user,
            "Oil Change"
        )

        await user.click(
            within(dialog).getByRole("button", {
                name: "Cancel",
            })
        )

        expect(api.delete).not.toHaveBeenCalled()

        expect(
            recordRow("Oil Change")
        ).toBeInTheDocument()
    })

    it("deletes the selected record and updates service history", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openDeleteRecord(
            user,
            "Oil Change"
        )

        await user.click(
            within(dialog).getByRole("button", {
                name: "Delete record",
            })
        )

        await waitFor(() => {
            expect(
                queryRecord("Oil Change")
            ).not.toBeInTheDocument()
        })

        expect(api.delete).toHaveBeenCalledWith(
            "/maintenance/201"
        )

        expect(
            recordRow("Chain Inspection")
        ).toBeInTheDocument()

        expect(
            recordRow("Brake Service")
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                '"Oil Change" was deleted.'
            )
        ).toBeInTheDocument()

        expect(api.get).toHaveBeenCalledTimes(4)
    })

    // --------------------------------------------------
    // Creating reminders
    // --------------------------------------------------

    it("opens the actual reminder creation dialog", async () => {
        const user = userEvent.setup()

        await renderReady()

        const dialog = await openReminder(user)

        expect(dialog).toBeInTheDocument()
    })

    it("creates a reminder and updates the reminder board", async () => {
        const user = userEvent.setup()

        api.post.mockResolvedValue({
            data: newReminder,
        })

        await renderReady()

        const dialog = await openReminder(user)

        await user.type(
            within(dialog).getByLabelText(
                /^service type/i
            ),
            "Tire Inspection"
        )

        await user.type(
            within(dialog).getByLabelText(
                /^due mileage/i
            ),
            "13000"
        )

        await user.click(
            within(dialog).getByRole("button", {
                name: "Create Reminder",
            })
        )

        await waitFor(() => {
            expect(
                within(
                    reminderRegion("Due soon")
                ).getByText("Tire Inspection")
            ).toBeInTheDocument()
        })

        expect(api.post).toHaveBeenCalledWith(
            "/reminders",
            {
                motorcycle_id: 101,
                title: "Tire Inspection",
                due_mileage: 13000,
            }
        )

        expect(
            screen.getByText(
                'Reminder "Tire Inspection" was set.'
            )
        ).toBeInTheDocument()

        expect(api.get).toHaveBeenCalledTimes(4)
    })

    // --------------------------------------------------
    // Recording work from reminders
    // --------------------------------------------------

    it("prefills the service type and motorcycle when recording reminder work", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.click(
            recordWorkButton("Coolant Service")
        )

        const dialog = screen.getByRole(
            "dialog",
            {
                name: /add maintenance record/i,
            }
        )

        expect(
            within(dialog).getByLabelText(
                /^service type/i
            )
        ).toHaveValue("Coolant Service")

        expect(
            within(dialog).getByRole("combobox", {
                name: /^motorcycle/i,
            })
        ).toHaveValue("102")

        expect(
            within(dialog).getByLabelText(
                /^mileage/i
            )
        ).toHaveValue(5000)
    })

    it("records completed work and automatically closes its reminder", async () => {
        const user = userEvent.setup()

        api.post.mockResolvedValue({
            data: reminderWorkRecord,
        })

        await renderReady()

        await user.click(
            recordWorkButton("Battery Inspection")
        )

        const dialog = screen.getByRole(
            "dialog",
            {
                name: /add maintenance record/i,
            }
        )

        await saveRecord(user, dialog)

        await waitFor(() => {
            expect(
                recordRow("Battery Inspection")
            ).toBeInTheDocument()

            expect(
                within(
                    reminderRegion("Overdue")
                ).queryByText("Battery Inspection")
            ).not.toBeInTheDocument()
        })

        expect(api.post).toHaveBeenCalledWith(
            "/motorcycles/101/maintenance",
            expect.objectContaining({
                service_type: "Battery Inspection",
            })
        )

        expect(api.put).toHaveBeenCalledWith(
            "/reminders/301",
            { completed: true }
        )

        expect(
            screen.getByText(
                'Recorded "Battery Inspection" and closed its reminder.'
            )
        ).toBeInTheDocument()
    })

    it("preserves completed work when closing its reminder fails", async () => {
        const user = userEvent.setup()

        api.post.mockResolvedValue({
            data: reminderWorkRecord,
        })

        api.put.mockRejectedValue({
            response: {
                status: 500,
                data: {
                    detail: "Reminder update failed.",
                },
            },
        })

        await renderReady()

        await user.click(
            recordWorkButton("Battery Inspection")
        )

        const dialog = screen.getByRole(
            "dialog",
            {
                name: /add maintenance record/i,
            }
        )

        await saveRecord(user, dialog)

        expect(
            await screen.findByText(
                /the work was recorded, but the reminder couldn't be closed/i
            )
        ).toHaveTextContent(
            "Reminder update failed."
        )

        expect(
            recordRow("Battery Inspection")
        ).toBeInTheDocument()

        expect(
            within(
                reminderRegion("Overdue")
            ).getByText("Battery Inspection")
        ).toBeInTheDocument()
    })

    it("does not close a reminder when recording work fails", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValue({
            response: {
                status: 400,
                data: {
                    detail: "Unable to record work.",
                },
            },
        })

        await renderReady()

        await user.click(
            recordWorkButton("Battery Inspection")
        )

        const dialog = screen.getByRole(
            "dialog",
            {
                name: /add maintenance record/i,
            }
        )

        await saveRecord(user, dialog)

        expect(
            await within(dialog).findByRole("alert")
        ).toHaveTextContent(
            "Unable to record work."
        )

        expect(api.put).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Removing reminders
    // --------------------------------------------------

    it("opens a confirmation dialog before removing a reminder", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.click(
            removeReminderButton("Battery Inspection")
        )

        expect(
            screen.getByRole("dialog", {
                name: /remove the reminder "battery inspection"/i,
            })
        ).toBeInTheDocument()

        expect(api.delete).not.toHaveBeenCalled()
    })

    it("cancels reminder removal without changing the board", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.click(
            removeReminderButton("Battery Inspection")
        )

        const dialog = screen.getByRole("dialog", {
            name: /remove the reminder/i,
        })

        await user.click(
            within(dialog).getByRole("button", {
                name: "Cancel",
            })
        )

        expect(api.delete).not.toHaveBeenCalled()

        expect(
            within(
                reminderRegion("Overdue")
            ).getByText("Battery Inspection")
        ).toBeInTheDocument()
    })

    it("removes the selected reminder without deleting maintenance records", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.click(
            removeReminderButton("Battery Inspection")
        )

        const dialog = screen.getByRole("dialog", {
            name: /remove the reminder/i,
        })

        await user.click(
            within(dialog).getByRole("button", {
                name: "Remove reminder",
            })
        )

        await waitFor(() => {
            expect(
                within(
                    reminderRegion("Overdue")
                ).queryByText("Battery Inspection")
            ).not.toBeInTheDocument()
        })

        expect(api.delete).toHaveBeenCalledWith(
            "/reminders/301"
        )

        expect(api.delete).toHaveBeenCalledTimes(1)

        expect(
            within(
                reminderRegion("Due soon")
            ).getByText("Coolant Service")
        ).toBeInTheDocument()

        expect(
            within(history()).getAllByRole("row")
        ).toHaveLength(4)

        expect(
            screen.getByText(
                'Reminder "Battery Inspection" was removed.'
            )
        ).toBeInTheDocument()
    })
})

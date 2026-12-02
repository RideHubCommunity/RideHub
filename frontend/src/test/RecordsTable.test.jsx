
import { describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import RecordsTable from "@/components/maintenance/RecordsTable"
import {
    formatDate,
    formatKm,
    formatMoney,
} from "@/lib/format"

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

const bikesById = new Map(
    motorcycles.map((bike) => [bike.id, bike])
)

const ownerRecord = {
    id: 201,
    motorcycle_id: 101,
    service_type: "Oil Change",
    service_date: "2026-11-20",
    mileage: 12000,
    cost: 75.50,
    notes: "Replaced oil and filter.",
    appointment_id: null,
}

const workshopRecord = {
    id: 202,
    motorcycle_id: 102,
    service_type: "Brake Service",
    service_date: "2026-11-15",
    mileage: 4800,
    cost: 250,
    notes: "Replaced brake pads.",
    appointment_id: 501,
}

const secondOwnerRecord = {
    id: 203,
    motorcycle_id: 101,
    service_type: "Chain Inspection",
    service_date: "2026-11-10",
    mileage: 11500,
    cost: 25,
    notes: null,
    appointment_id: null,
}

const records = [
    ownerRecord,
    workshopRecord,
    secondOwnerRecord,
]

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderTable({
    items = records,
    bikes = bikesById,
} = {}) {
    const onEdit = vi.fn()
    const onDelete = vi.fn()

    const result = render(
        <RecordsTable
            records={items}
            bikesById={bikes}
            onEdit={onEdit}
            onDelete={onDelete}
        />
    )

    function updateTable(
        nextItems,
        nextBikes = bikes
    ) {
        result.rerender(
            <RecordsTable
                records={nextItems}
                bikesById={nextBikes}
                onEdit={onEdit}
                onDelete={onDelete}
            />
        )
    }

    return {
        ...result,
        onEdit,
        onDelete,
        updateTable,
    }
}

function recordRow(serviceType) {
    return screen.getByRole("row", {
        name: new RegExp(serviceType, "i"),
    })
}

function recordCells(serviceType) {
    return within(
        recordRow(serviceType)
    ).getAllByRole("cell")
}

function editButton(serviceType) {
    return screen.getByRole("button", {
        name: new RegExp(
            `^edit\\s*${serviceType}$`,
            "i"
        ),
    })
}

function deleteButton(serviceType) {
    return screen.getByRole("button", {
        name: new RegExp(
            `^delete\\s*${serviceType}$`,
            "i"
        ),
    })
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("RecordsTable", () => {

    // --------------------------------------------------
    // Table rendering and structure
    // --------------------------------------------------

    it("renders the maintenance history table", () => {
        renderTable()

        expect(
            screen.getByRole("table")
        ).toBeInTheDocument()
    })

    it("renders all seven column headers in the correct order", () => {
        renderTable()

        const headers = screen.getAllByRole(
            "columnheader"
        )

        expect(
            headers.map((header) =>
                header.textContent.trim()
            )
        ).toEqual([
            "Date",
            "Motorcycle",
            "Work completed",
            "Mileage",
            "Recorded by",
            "Cost",
            "Actions",
        ])
    })

    it("renders one data row per maintenance record", () => {
        renderTable()

        // Three data rows and one header row.
        expect(
            screen.getAllByRole("row")
        ).toHaveLength(4)
    })

    it("preserves the order of records supplied by the parent", () => {
        renderTable()

        const rows = screen.getAllByRole("row")

        expect(rows[1]).toHaveTextContent(
            "Oil Change"
        )

        expect(rows[2]).toHaveTextContent(
            "Brake Service"
        )

        expect(rows[3]).toHaveTextContent(
            "Chain Inspection"
        )
    })

    it("renders only the header row when no records exist", () => {
        renderTable({
            items: [],
        })

        expect(
            screen.getAllByRole("row")
        ).toHaveLength(1)

        expect(
            screen.queryAllByRole("cell")
        ).toHaveLength(0)

        expect(
            screen.queryAllByRole("button")
        ).toHaveLength(0)
    })

    // --------------------------------------------------
    // Record information and formatting
    // --------------------------------------------------

    it("formats the service date", () => {
        renderTable()

        expect(
            recordCells("Oil Change")[0]
        ).toHaveTextContent(
            formatDate(ownerRecord.service_date)
        )
    })

    it("displays the motorcycle make and model", () => {
        renderTable()

        expect(
            recordCells("Oil Change")[1]
        ).toHaveTextContent(
            "Harley-Davidson Street Glide"
        )
    })

    it("displays the correct motorcycle for each record", () => {
        renderTable()

        expect(
            recordCells("Brake Service")[1]
        ).toHaveTextContent(
            "Honda Rebel"
        )

        expect(
            recordCells("Chain Inspection")[1]
        ).toHaveTextContent(
            "Harley-Davidson Street Glide"
        )
    })

    it("displays the completed service type", () => {
        renderTable()

        expect(
            recordCells("Oil Change")[2]
        ).toHaveTextContent("Oil Change")

        expect(
            recordCells("Brake Service")[2]
        ).toHaveTextContent("Brake Service")
    })

    it("formats the recorded service mileage", () => {
        renderTable()

        expect(
            recordCells("Oil Change")[3]
        ).toHaveTextContent(
            formatKm(ownerRecord.mileage)
        )

        expect(
            recordCells("Brake Service")[3]
        ).toHaveTextContent(
            formatKm(workshopRecord.mileage)
        )
    })

    it("formats the maintenance cost as currency", () => {
        renderTable()

        expect(
            recordCells("Oil Change")[5]
        ).toHaveTextContent(
            formatMoney(ownerRecord.cost)
        )

        expect(
            recordCells("Brake Service")[5]
        ).toHaveTextContent(
            formatMoney(workshopRecord.cost)
        )
    })

    it("does not display maintenance notes as table columns", () => {
        renderTable()

        expect(
            screen.queryByText(
                ownerRecord.notes
            )
        ).not.toBeInTheDocument()

        expect(
            screen.queryByText(
                workshopRecord.notes
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Missing information and zero values
    // --------------------------------------------------

    it("displays a placeholder for an unknown motorcycle", () => {
        renderTable({
            items: [
                {
                    ...ownerRecord,
                    motorcycle_id: 999,
                },
            ],
        })

        expect(
            recordCells("Oil Change")[1]
        ).toHaveTextContent(/^—$/)
    })

    it("displays a placeholder when recorded mileage is null", () => {
        renderTable({
            items: [
                {
                    ...ownerRecord,
                    mileage: null,
                },
            ],
        })

        expect(
            recordCells("Oil Change")[3]
        ).toHaveTextContent(/^—$/)
    })

    it("displays a placeholder when maintenance cost is null", () => {
        renderTable({
            items: [
                {
                    ...ownerRecord,
                    cost: null,
                },
            ],
        })

        expect(
            recordCells("Oil Change")[5]
        ).toHaveTextContent(/^—$/)
    })

    it("displays zero mileage instead of a missing-value placeholder", () => {
        renderTable({
            items: [
                {
                    ...ownerRecord,
                    mileage: 0,
                },
            ],
        })

        expect(
            recordCells("Oil Change")[3]
        ).toHaveTextContent(
            formatKm(0)
        )
    })

    it("displays zero cost instead of a missing-value placeholder", () => {
        renderTable({
            items: [
                {
                    ...ownerRecord,
                    cost: 0,
                },
            ],
        })

        expect(
            recordCells("Oil Change")[5]
        ).toHaveTextContent(
            formatMoney(0)
        )
    })

    // --------------------------------------------------
    // Owner and workshop permissions
    // --------------------------------------------------

    it("identifies owner-created maintenance records", () => {
        renderTable()

        expect(
            recordCells("Oil Change")[4]
        ).toHaveTextContent(/^Owner$/)

        expect(
            recordCells("Chain Inspection")[4]
        ).toHaveTextContent(/^Owner$/)
    })

    it("identifies workshop-generated maintenance records", () => {
        renderTable()

        expect(
            recordCells("Brake Service")[4]
        ).toHaveTextContent(/^Workshop$/)
    })

    it("provides edit and delete controls for owner-created records", () => {
        renderTable()

        expect(
            editButton("Oil Change")
        ).toBeInTheDocument()

        expect(
            deleteButton("Oil Change")
        ).toBeInTheDocument()

        expect(
            editButton("Chain Inspection")
        ).toBeInTheDocument()

        expect(
            deleteButton("Chain Inspection")
        ).toBeInTheDocument()
    })

    it("does not provide edit controls for workshop-generated records", () => {
        renderTable()

        expect(
            within(
                recordRow("Brake Service")
            ).queryByRole("button", {
                name: /edit/i,
            })
        ).not.toBeInTheDocument()
    })

    it("does not provide delete controls for workshop-generated records", () => {
        renderTable()

        expect(
            within(
                recordRow("Brake Service")
            ).queryByRole("button", {
                name: /delete/i,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(4)
    })

    // --------------------------------------------------
    // Edit and delete callbacks
    // --------------------------------------------------

    it("passes the complete selected record to onEdit", async () => {
        const user = userEvent.setup()

        const {
            onEdit,
            onDelete,
        } = renderTable()

        await user.click(
            editButton("Oil Change")
        )

        expect(onEdit).toHaveBeenCalledWith(
            ownerRecord
        )

        expect(onEdit).toHaveBeenCalledTimes(1)
        expect(onDelete).not.toHaveBeenCalled()
    })

    it("passes the correct record when editing different maintenance records", async () => {
        const user = userEvent.setup()

        const { onEdit } = renderTable()

        await user.click(
            editButton("Oil Change")
        )

        await user.click(
            editButton("Chain Inspection")
        )

        expect(onEdit).toHaveBeenNthCalledWith(
            1,
            ownerRecord
        )

        expect(onEdit).toHaveBeenNthCalledWith(
            2,
            secondOwnerRecord
        )
    })

    it("passes the complete selected record to onDelete", async () => {
        const user = userEvent.setup()

        const {
            onEdit,
            onDelete,
        } = renderTable()

        await user.click(
            deleteButton("Oil Change")
        )

        expect(onDelete).toHaveBeenCalledWith(
            ownerRecord
        )

        expect(onDelete).toHaveBeenCalledTimes(1)
        expect(onEdit).not.toHaveBeenCalled()
    })

    it("passes the correct record when deleting different maintenance records", async () => {
        const user = userEvent.setup()

        const { onDelete } = renderTable()

        await user.click(
            deleteButton("Chain Inspection")
        )

        await user.click(
            deleteButton("Oil Change")
        )

        expect(onDelete).toHaveBeenNthCalledWith(
            1,
            secondOwnerRecord
        )

        expect(onDelete).toHaveBeenNthCalledWith(
            2,
            ownerRecord
        )
    })

    it("does not invoke edit or delete callbacks during rendering", () => {
        const {
            onEdit,
            onDelete,
        } = renderTable()

        expect(onEdit).not.toHaveBeenCalled()
        expect(onDelete).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Dynamic table updates
    // --------------------------------------------------

    it("displays a newly added maintenance record when props change", () => {
        const { updateTable } = renderTable()

        const newRecord = {
            id: 204,
            motorcycle_id: 102,
            service_type: "Battery Replacement",
            service_date: "2026-12-01",
            mileage: 5000,
            cost: 125,
            appointment_id: null,
        }

        updateTable([
            newRecord,
            ...records,
        ])

        expect(
            recordRow("Battery Replacement")
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("row")
        ).toHaveLength(5)
    })

    it("updates the displayed information when an existing record changes", () => {
        const { updateTable } = renderTable()

        const updatedRecord = {
            ...ownerRecord,
            service_type: "Engine Inspection",
            cost: 150,
        }

        updateTable([
            updatedRecord,
            workshopRecord,
            secondOwnerRecord,
        ])

        expect(
            screen.queryByRole("row", {
                name: /oil change/i,
            })
        ).not.toBeInTheDocument()

        expect(
            recordCells("Engine Inspection")[5]
        ).toHaveTextContent(
            formatMoney(150)
        )

        expect(
            editButton("Engine Inspection")
        ).toBeInTheDocument()
    })

    it("removes a maintenance record from the table when props change", () => {
        const { updateTable } = renderTable()

        updateTable([
            workshopRecord,
            secondOwnerRecord,
        ])

        expect(
            screen.queryByRole("row", {
                name: /oil change/i,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("row")
        ).toHaveLength(3)

        expect(
            recordRow("Brake Service")
        ).toBeInTheDocument()

        expect(
            recordRow("Chain Inspection")
        ).toBeInTheDocument()
    })
})

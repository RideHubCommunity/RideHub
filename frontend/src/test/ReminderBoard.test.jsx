import { describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import ReminderBoard from "@/components/maintenance/ReminderBoard"
import { describeDue } from "@/lib/reminders"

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

const overdueReminder = {
    id: 301,
    motorcycle_id: 101,
    title: "Oil Change",
    due_date: null,
    due_mileage: 12380,
    completed: false,
}

const soonReminder = {
    id: 302,
    motorcycle_id: 101,
    title: "Brake Service",
    due_date: null,
    due_mileage: 12750,
    completed: false,
}

const upcomingReminder = {
    id: 303,
    motorcycle_id: 101,
    title: "Tire Replacement",
    due_date: null,
    due_mileage: 15000,
    completed: false,
}

const hondaReminder = {
    id: 304,
    motorcycle_id: 102,
    title: "Chain Inspection",
    due_date: null,
    due_mileage: 5200,
    completed: false,
}

const reminders = [
    overdueReminder,
    soonReminder,
    upcomingReminder,
]

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderBoard({
    items = reminders,
    bikes = bikesById,
} = {}) {
    const onRecordWork = vi.fn()
    const onRemove = vi.fn()

    const result = render(
        <ReminderBoard
            reminders={items}
            bikesById={bikes}
            onRecordWork={onRecordWork}
            onRemove={onRemove}
        />
    )

    function updateBoard(
        nextItems,
        nextBikes = bikes
    ) {
        result.rerender(
            <ReminderBoard
                reminders={nextItems}
                bikesById={nextBikes}
                onRecordWork={onRecordWork}
                onRemove={onRemove}
            />
        )
    }

    return {
        ...result,
        onRecordWork,
        onRemove,
        updateBoard,
    }
}

function overdueGroup() {
    return screen.getByRole("region", {
        name: /^overdue\b/i,
    })
}

function soonGroup() {
    return screen.getByRole("region", {
        name: /^due soon\b/i,
    })
}

function upcomingGroup() {
    return screen.getByRole("region", {
        name: /^upcoming\b/i,
    })
}

function recordButton(title) {
    return screen.getByRole("button", {
        name: new RegExp(
            `^record work\\s*:\\s*${title}$`,
            "i"
        ),
    })
}

function removeButton(title) {
    return screen.getByRole("button", {
        name: new RegExp(
            `^remove\\s*reminder\\s*:\\s*${title}$`,
            "i"
        ),
    })
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ReminderBoard", () => {

    // --------------------------------------------------
    // Board rendering and empty states
    // --------------------------------------------------

    it("renders all three reminder categories", () => {
        renderBoard()

        expect(overdueGroup()).toBeInTheDocument()
        expect(soonGroup()).toBeInTheDocument()
        expect(upcomingGroup()).toBeInTheDocument()
    })

    it("displays the reminder count in each category heading", () => {
        renderBoard()

        expect(
            within(overdueGroup()).getByRole(
                "heading",
                { name: "Overdue (1)" }
            )
        ).toBeInTheDocument()

        expect(
            within(soonGroup()).getByRole(
                "heading",
                { name: "Due soon (1)" }
            )
        ).toBeInTheDocument()

        expect(
            within(upcomingGroup()).getByRole(
                "heading",
                { name: "Upcoming (1)" }
            )
        ).toBeInTheDocument()
    })

    it("displays all empty-state messages when no reminders exist", () => {
        renderBoard({
            items: [],
        })

        expect(
            within(overdueGroup()).getByText(
                "Nothing overdue."
            )
        ).toBeInTheDocument()

        expect(
            within(soonGroup()).getByText(
                "Nothing due soon."
            )
        ).toBeInTheDocument()

        expect(
            within(upcomingGroup()).getByText(
                "No upcoming reminders."
            )
        ).toBeInTheDocument()
    })

    it("displays zero counts when all reminder categories are empty", () => {
        renderBoard({
            items: [],
        })

        expect(
            screen.getByRole("heading", {
                name: "Overdue (0)",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole("heading", {
                name: "Due soon (0)",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole("heading", {
                name: "Upcoming (0)",
            })
        ).toBeInTheDocument()
    })

    it("renders no reminder action buttons when the board is empty", () => {
        renderBoard({
            items: [],
        })

        expect(
            screen.queryAllByRole("button")
        ).toHaveLength(0)

        expect(
            screen.queryAllByRole("listitem")
        ).toHaveLength(0)
    })

    // --------------------------------------------------
    // Reminder grouping and urgency
    // --------------------------------------------------

    it("places overdue reminders in the overdue category", () => {
        renderBoard()

        expect(
            within(overdueGroup()).getByText(
                "Oil Change"
            )
        ).toBeInTheDocument()

        expect(
            within(soonGroup()).queryByText(
                "Oil Change"
            )
        ).not.toBeInTheDocument()
    })

    it("places near-term reminders in the due soon category", () => {
        renderBoard()

        expect(
            within(soonGroup()).getByText(
                "Brake Service"
            )
        ).toBeInTheDocument()

        expect(
            within(upcomingGroup()).queryByText(
                "Brake Service"
            )
        ).not.toBeInTheDocument()
    })

    it("places future reminders in the upcoming category", () => {
        renderBoard()

        expect(
            within(upcomingGroup()).getByText(
                "Tire Replacement"
            )
        ).toBeInTheDocument()

        expect(
            within(overdueGroup()).queryByText(
                "Tire Replacement"
            )
        ).not.toBeInTheDocument()
    })

    it("renders each reminder exactly once", () => {
        renderBoard()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)

        for (const reminder of reminders) {
            expect(
                screen.getAllByText(
                    reminder.title,
                    { exact: true }
                )
            ).toHaveLength(1)
        }
    })

    it("groups multiple reminders in the same urgency category", () => {
        renderBoard({
            items: [
                ...reminders,
                hondaReminder,
            ],
        })

        expect(
            within(soonGroup()).getByRole(
                "heading",
                { name: "Due soon (2)" }
            )
        ).toBeInTheDocument()

        expect(
            within(soonGroup()).getAllByRole(
                "listitem"
            )
        ).toHaveLength(2)
    })

    it("calculates urgency using each motorcycle's own mileage", () => {
        renderBoard({
            items: [
                hondaReminder,
            ],
        })

        expect(
            within(soonGroup()).getByText(
                "Chain Inspection"
            )
        ).toBeInTheDocument()

        expect(
            within(overdueGroup()).queryByText(
                "Chain Inspection"
            )
        ).not.toBeInTheDocument()
    })

    it("classifies a reminder with a past due date as overdue", () => {
        renderBoard({
            items: [
                {
                    id: 305,
                    motorcycle_id: 101,
                    title: "Annual Inspection",
                    due_date: "2000-01-01",
                    due_mileage: null,
                    completed: false,
                },
            ],
        })

        expect(
            within(overdueGroup()).getByText(
                "Annual Inspection"
            )
        ).toBeInTheDocument()
    })

    it("uses the more urgent deadline when both date and mileage exist", () => {
        renderBoard({
            items: [
                {
                    id: 306,
                    motorcycle_id: 101,
                    title: "Full Service",
                    due_date: "2000-01-01",
                    due_mileage: 50000,
                    completed: false,
                },
            ],
        })

        expect(
            within(overdueGroup()).getByText(
                "Full Service"
            )
        ).toBeInTheDocument()

        expect(
            within(upcomingGroup()).queryByText(
                "Full Service"
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Motorcycle information and due descriptions
    // --------------------------------------------------

    it("displays the motorcycle year, make and model", () => {
        renderBoard()

        expect(
            within(overdueGroup()).getByText(
                /2024 Harley-Davidson Street Glide/i
            )
        ).toBeInTheDocument()
    })

    it("displays the correct motorcycle for each reminder", () => {
        renderBoard({
            items: [
                hondaReminder,
            ],
        })

        expect(
            within(soonGroup()).getByText(
                /2023 Honda Rebel/i
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                /2024 Harley-Davidson Street Glide/i
            )
        ).not.toBeInTheDocument()
    })

    it("displays the distance by which a reminder is overdue", () => {
        renderBoard()

        expect(
            within(overdueGroup()).getByText(
                /120 km overdue/i
            )
        ).toBeInTheDocument()
    })

    it("displays the remaining distance before maintenance is due", () => {
        renderBoard()

        expect(
            within(soonGroup()).getByText(
                /Due in 250 km/i
            )
        ).toBeInTheDocument()
    })

    it("displays both date and mileage when both deadlines exist", () => {
        const reminder = {
            id: 307,
            motorcycle_id: 101,
            title: "Combined Service",
            due_date: "2000-01-01",
            due_mileage: 13000,
            completed: false,
        }

        renderBoard({
            items: [reminder],
        })

        const description = describeDue(
            reminder,
            12500
        )

        expect(
            within(overdueGroup()).getByText(
                (content) => content.includes(
                    description
                )
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Record work and remove callbacks
    // --------------------------------------------------

    it("renders Record work and Remove buttons for every reminder", () => {
        renderBoard()

        for (const reminder of reminders) {
            expect(
                recordButton(reminder.title)
            ).toBeInTheDocument()

            expect(
                removeButton(reminder.title)
            ).toBeInTheDocument()
        }

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(6)
    })

    it("passes the complete reminder to onRecordWork", async () => {
        const user = userEvent.setup()

        const {
            onRecordWork,
            onRemove,
        } = renderBoard()

        await user.click(
            recordButton("Oil Change")
        )

        expect(onRecordWork).toHaveBeenCalledWith(
            overdueReminder
        )

        expect(onRecordWork).toHaveBeenCalledTimes(1)
        expect(onRemove).not.toHaveBeenCalled()
    })

    it("passes the correct selected reminder when recording work", async () => {
        const user = userEvent.setup()

        const { onRecordWork } = renderBoard()

        await user.click(
            recordButton("Brake Service")
        )

        await user.click(
            recordButton("Tire Replacement")
        )

        expect(onRecordWork).toHaveBeenNthCalledWith(
            1,
            soonReminder
        )

        expect(onRecordWork).toHaveBeenNthCalledWith(
            2,
            upcomingReminder
        )
    })

    it("passes the complete reminder to onRemove", async () => {
        const user = userEvent.setup()

        const {
            onRecordWork,
            onRemove,
        } = renderBoard()

        await user.click(
            removeButton("Brake Service")
        )

        expect(onRemove).toHaveBeenCalledWith(
            soonReminder
        )

        expect(onRemove).toHaveBeenCalledTimes(1)
        expect(onRecordWork).not.toHaveBeenCalled()
    })

    it("passes the correct selected reminder when removing different reminders", async () => {
        const user = userEvent.setup()

        const { onRemove } = renderBoard()

        await user.click(
            removeButton("Oil Change")
        )

        await user.click(
            removeButton("Tire Replacement")
        )

        expect(onRemove).toHaveBeenNthCalledWith(
            1,
            overdueReminder
        )

        expect(onRemove).toHaveBeenNthCalledWith(
            2,
            upcomingReminder
        )
    })

    // --------------------------------------------------
    // Dynamic updates and missing motorcycles
    // --------------------------------------------------

    it("ignores reminders associated with unknown motorcycles", () => {
        renderBoard({
            items: [
                ...reminders,
                {
                    id: 308,
                    motorcycle_id: 999,
                    title: "Unknown Motorcycle Service",
                    due_mileage: 1000,
                    completed: false,
                },
            ],
        })

        expect(
            screen.queryByText(
                "Unknown Motorcycle Service"
            )
        ).not.toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    it("displays empty categories when no associated motorcycles exist", () => {
        renderBoard({
            items: reminders,
            bikes: new Map(),
        })

        expect(
            screen.queryAllByRole("listitem")
        ).toHaveLength(0)

        expect(
            screen.getByText("Nothing overdue.")
        ).toBeInTheDocument()

        expect(
            screen.getByText("Nothing due soon.")
        ).toBeInTheDocument()

        expect(
            screen.getByText("No upcoming reminders.")
        ).toBeInTheDocument()
    })

    it("updates the board when a reminder is removed from its props", () => {
        const { updateBoard } = renderBoard()

        updateBoard([
            soonReminder,
            upcomingReminder,
        ])

        expect(
            screen.queryByText(
                "Oil Change",
                { exact: true }
            )
        ).not.toBeInTheDocument()

        expect(
            within(overdueGroup()).getByRole(
                "heading",
                { name: "Overdue (0)" }
            )
        ).toBeInTheDocument()

        expect(
            within(overdueGroup()).getByText(
                "Nothing overdue."
            )
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(2)
    })

    it("reclassifies reminders when motorcycle mileage changes", () => {
        const { updateBoard } = renderBoard()

        const updatedBikes = new Map([
            [
                101,
                {
                    ...motorcycles[0],
                    mileage: 12800,
                },
            ],
            [
                102,
                motorcycles[1],
            ],
        ])

        updateBoard(
            reminders,
            updatedBikes
        )

        expect(
            within(overdueGroup()).getByText(
                "Brake Service"
            )
        ).toBeInTheDocument()

        expect(
            within(overdueGroup()).getByRole(
                "heading",
                { name: "Overdue (2)" }
            )
        ).toBeInTheDocument()

        expect(
            within(soonGroup()).getByText(
                "Nothing due soon."
            )
        ).toBeInTheDocument()

        expect(
            within(upcomingGroup()).getByText(
                "Tire Replacement"
            )
        ).toBeInTheDocument()
    })
})

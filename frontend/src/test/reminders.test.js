import { describe, it, expect } from "vitest"

import {
    reminderUrgency,
    describeDue,
} from "@/lib/reminders"

import {
    formatDate,
    formatKm,
} from "@/lib/format"

// --------------------------------------------------
// Fixed test data
// --------------------------------------------------

// Use a fixed local date so urgency tests remain
// deterministic regardless of when they are executed.

const today = new Date(2026, 11, 1, 12, 0, 0)
const currentMileage = 10000

// --------------------------------------------------
// Reminder urgency
// --------------------------------------------------

describe("reminderUrgency", () => {

    // --------------------------------------------------
    // Date-based urgency
    // --------------------------------------------------

    it("marks a reminder overdue when its due date has passed", () => {
        expect(
            reminderUrgency(
                { due_date: "2026-11-30" },
                currentMileage,
                today
            )
        ).toBe("overdue")
    })

    it("marks a reminder due today as soon", () => {
        expect(
            reminderUrgency(
                { due_date: "2026-12-01" },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("marks a reminder due tomorrow as soon", () => {
        expect(
            reminderUrgency(
                { due_date: "2026-12-02" },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("marks a reminder due in 29 days as soon", () => {
        expect(
            reminderUrgency(
                { due_date: "2026-12-30" },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("includes exactly 30 days in the soon threshold", () => {
        expect(
            reminderUrgency(
                { due_date: "2026-12-31" },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("marks a reminder due in 31 days as upcoming", () => {
        expect(
            reminderUrgency(
                { due_date: "2027-01-01" },
                currentMileage,
                today
            )
        ).toBe("upcoming")
    })

    // --------------------------------------------------
    // Mileage-based urgency
    // --------------------------------------------------

    it("marks a reminder overdue when mileage exceeds its deadline", () => {
        expect(
            reminderUrgency(
                { due_mileage: 9999 },
                currentMileage,
                today
            )
        ).toBe("overdue")
    })

    it("marks a reminder at its exact due mileage as soon", () => {
        expect(
            reminderUrgency(
                { due_mileage: 10000 },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("marks a reminder one kilometer away as soon", () => {
        expect(
            reminderUrgency(
                { due_mileage: 10001 },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("marks a reminder 499 kilometers away as soon", () => {
        expect(
            reminderUrgency(
                { due_mileage: 10499 },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("includes exactly 500 kilometers in the soon threshold", () => {
        expect(
            reminderUrgency(
                { due_mileage: 10500 },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("marks a reminder 501 kilometers away as upcoming", () => {
        expect(
            reminderUrgency(
                { due_mileage: 10501 },
                currentMileage,
                today
            )
        ).toBe("upcoming")
    })

    // --------------------------------------------------
    // Combined date and mileage urgency
    // --------------------------------------------------

    it("prioritizes an overdue date over upcoming mileage", () => {
        expect(
            reminderUrgency(
                {
                    due_date: "2026-11-30",
                    due_mileage: 12000,
                },
                currentMileage,
                today
            )
        ).toBe("overdue")
    })

    it("prioritizes overdue mileage over an upcoming date", () => {
        expect(
            reminderUrgency(
                {
                    due_date: "2027-03-01",
                    due_mileage: 9500,
                },
                currentMileage,
                today
            )
        ).toBe("overdue")
    })

    it("prioritizes a soon date over upcoming mileage", () => {
        expect(
            reminderUrgency(
                {
                    due_date: "2026-12-15",
                    due_mileage: 12000,
                },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("prioritizes soon mileage over an upcoming date", () => {
        expect(
            reminderUrgency(
                {
                    due_date: "2027-03-01",
                    due_mileage: 10250,
                },
                currentMileage,
                today
            )
        ).toBe("soon")
    })

    it("returns upcoming when both deadlines are upcoming", () => {
        expect(
            reminderUrgency(
                {
                    due_date: "2027-03-01",
                    due_mileage: 12000,
                },
                currentMileage,
                today
            )
        ).toBe("upcoming")
    })

    // --------------------------------------------------
    // Missing deadlines
    // --------------------------------------------------

    it("returns upcoming when neither deadline is provided", () => {
        expect(
            reminderUrgency(
                {},
                currentMileage,
                today
            )
        ).toBe("upcoming")
    })

    it("ignores null deadlines but recognizes zero due mileage", () => {
        expect(
            reminderUrgency(
                {
                    due_date: null,
                    due_mileage: null,
                },
                currentMileage,
                today
            )
        ).toBe("upcoming")

        expect(
            reminderUrgency(
                {
                    due_date: null,
                    due_mileage: 0,
                },
                currentMileage,
                today
            )
        ).toBe("overdue")
    })
})

// --------------------------------------------------
// Human-readable due descriptions
// --------------------------------------------------

describe("describeDue", () => {

    it("formats a date-only reminder", () => {
        expect(
            describeDue(
                { due_date: "2026-12-15" },
                currentMileage
            )
        ).toBe(
            `Due ${formatDate("2026-12-15")}`
        )
    })

    it("describes the remaining mileage before service is due", () => {
        expect(
            describeDue(
                { due_mileage: 10214 },
                currentMileage
            )
        ).toBe(
            `Due in ${formatKm(214)}`
        )
    })

    it("describes a reminder at its exact due mileage", () => {
        expect(
            describeDue(
                { due_mileage: 10000 },
                currentMileage
            )
        ).toBe(
            `Due in ${formatKm(0)}`
        )
    })

    it("describes overdue mileage using a positive distance", () => {
        expect(
            describeDue(
                { due_mileage: 9880 },
                currentMileage
            )
        ).toBe(
            `${formatKm(120)} overdue`
        )
    })

    it("combines a due date and remaining mileage", () => {
        expect(
            describeDue(
                {
                    due_date: "2026-12-15",
                    due_mileage: 10500,
                },
                currentMileage
            )
        ).toBe(
            `Due ${formatDate("2026-12-15")} | Due in ${formatKm(500)}`
        )
    })

    it("combines a due date and overdue mileage", () => {
        expect(
            describeDue(
                {
                    due_date: "2026-12-15",
                    due_mileage: 9750,
                },
                currentMileage
            )
        ).toBe(
            `Due ${formatDate("2026-12-15")} | ${formatKm(250)} overdue`
        )
    })

    it("returns an empty description when deadlines are missing", () => {
        expect(
            describeDue({}, currentMileage)
        ).toBe("")

        expect(
            describeDue(
                {
                    due_date: null,
                    due_mileage: null,
                },
                currentMileage
            )
        ).toBe("")
    })

    it("recognizes zero as a valid due mileage", () => {
        expect(
            describeDue(
                { due_mileage: 0 },
                currentMileage
            )
        ).toBe(
            `${formatKm(10000)} overdue`
        )
    })
})

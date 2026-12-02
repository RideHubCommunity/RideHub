
import { describe, expect, it } from "vitest"

import {
    STATUS_LABELS,
    STATUS_HELP,
    isActive,
    appointmentStart,
    bikeName,
    sortAppointments,
} from "@/lib/appointments"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const pendingAppointment = {
    id: 101,
    status: "pending",
    date: "2026-12-05",
    time: "10:00:00",
}

const confirmedAppointment = {
    id: 102,
    status: "confirmed",
    date: "2026-12-03",
    time: "09:00:00",
}

const declinedAppointment = {
    id: 103,
    status: "declined",
    date: "2026-11-28",
    time: "11:00:00",
}

const completedAppointment = {
    id: 104,
    status: "completed",
    date: "2026-11-25",
    time: "14:00:00",
}

const cancelledAppointment = {
    id: 105,
    status: "cancelled",
    date: "2026-11-30",
    time: "08:00:00",
}

const appointments = [
    completedAppointment,
    pendingAppointment,
    cancelledAppointment,
    confirmedAppointment,
    declinedAppointment,
]

// --------------------------------------------------
// Status labels
// --------------------------------------------------

describe("STATUS_LABELS", () => {
    it("displays pending appointments as Pending", () => {
        expect(
            STATUS_LABELS.pending
        ).toBe("Pending")
    })

    it("displays confirmed appointments as Approved", () => {
        expect(
            STATUS_LABELS.confirmed
        ).toBe("Approved")
    })

    it("displays declined appointments as Declined", () => {
        expect(
            STATUS_LABELS.declined
        ).toBe("Declined")
    })

    it("displays completed appointments as Completed", () => {
        expect(
            STATUS_LABELS.completed
        ).toBe("Completed")
    })

    it("displays cancelled appointments as Cancelled", () => {
        expect(
            STATUS_LABELS.cancelled
        ).toBe("Cancelled")
    })

    it("defines labels for all five supported statuses", () => {
        expect(
            Object.keys(STATUS_LABELS).sort()
        ).toEqual([
            "cancelled",
            "completed",
            "confirmed",
            "declined",
            "pending",
        ])
    })
})

// --------------------------------------------------
// Status help descriptions
// --------------------------------------------------

describe("STATUS_HELP", () => {
    it("explains that pending requests await a shop decision", () => {
        expect(
            STATUS_HELP.pending
        ).toBe(
            "Waiting for the shop to accept or decline your request."
        )
    })

    it("explains that confirmed requests were accepted", () => {
        expect(
            STATUS_HELP.confirmed
        ).toBe(
            "The shop accepted your request."
        )
    })

    it("explains that declined requests can be rebooked", () => {
        expect(
            STATUS_HELP.declined
        ).toBe(
            "The shop declined this request. You can book another time."
        )
    })

    it("explains that completed work enters maintenance history", () => {
        expect(
            STATUS_HELP.completed
        ).toBe(
            "The work is done and was added to your maintenance history."
        )
    })

    it("explains that cancelled appointments were cancelled", () => {
        expect(
            STATUS_HELP.cancelled
        ).toBe(
            "This appointment was cancelled."
        )
    })

    it("provides help text for every supported status label", () => {
        expect(
            Object.keys(STATUS_HELP).sort()
        ).toEqual(
            Object.keys(STATUS_LABELS).sort()
        )
    })
})

// --------------------------------------------------
// Active appointment classification
// --------------------------------------------------

describe("isActive", () => {
    it("classifies pending appointments as active", () => {
        expect(
            isActive(pendingAppointment)
        ).toBe(true)
    })

    it("classifies confirmed appointments as active", () => {
        expect(
            isActive(confirmedAppointment)
        ).toBe(true)
    })

    it("classifies declined appointments as inactive", () => {
        expect(
            isActive(declinedAppointment)
        ).toBe(false)
    })

    it("classifies completed appointments as inactive", () => {
        expect(
            isActive(completedAppointment)
        ).toBe(false)
    })

    it("classifies cancelled appointments as inactive", () => {
        expect(
            isActive(cancelledAppointment)
        ).toBe(false)
    })

    it("does not classify unknown statuses as active", () => {
        expect(
            isActive({
                status: "unknown",
            })
        ).toBe(false)
    })

    it("does not classify a missing status as active", () => {
        expect(
            isActive({})
        ).toBe(false)
    })
})

// --------------------------------------------------
// UTC appointment start
// --------------------------------------------------

describe("appointmentStart", () => {
    it("combines the appointment date and time", () => {
        expect(
            appointmentStart(pendingAppointment)
        ).toBe(
            "2026-12-05T10:00:00Z"
        )
    })

    it("preserves midnight as a valid UTC time", () => {
        expect(
            appointmentStart({
                date: "2026-12-01",
                time: "00:00:00",
            })
        ).toBe(
            "2026-12-01T00:00:00Z"
        )
    })

    it("preserves hours, minutes and seconds", () => {
        expect(
            appointmentStart({
                date: "2026-12-01",
                time: "23:59:45",
            })
        ).toBe(
            "2026-12-01T23:59:45Z"
        )
    })

    it("produces a timestamp interpreted as UTC", () => {
        const timestamp = appointmentStart({
            date: "2026-12-01",
            time: "07:30:00",
        })

        expect(
            new Date(timestamp).getTime()
        ).toBe(
            Date.UTC(2026, 11, 1, 7, 30, 0)
        )
    })
})

// --------------------------------------------------
// Motorcycle names
// --------------------------------------------------

describe("bikeName", () => {
    it("combines motorcycle year, make and model", () => {
        expect(
            bikeName({
                year: 2024,
                make: "Harley-Davidson",
                model: "Street Glide",
            })
        ).toBe(
            "2024 Harley-Davidson Street Glide"
        )
    })

    it("preserves multi-word motorcycle models", () => {
        expect(
            bikeName({
                year: 2021,
                make: "Triumph",
                model: "Street Triple RS",
            })
        ).toBe(
            "2021 Triumph Street Triple RS"
        )
    })

    it("formats a motorcycle with a single-word model", () => {
        expect(
            bikeName({
                year: 2023,
                make: "Honda",
                model: "Rebel",
            })
        ).toBe(
            "2023 Honda Rebel"
        )
    })
})

// --------------------------------------------------
// Appointment sorting
// --------------------------------------------------

describe("sortAppointments", () => {
    it("returns an empty array when no appointments exist", () => {
        expect(
            sortAppointments([])
        ).toEqual([])
    })

    it("preserves a single appointment", () => {
        expect(
            sortAppointments([
                pendingAppointment,
            ])
        ).toEqual([
            pendingAppointment,
        ])
    })

    it("places active appointments before historical appointments", () => {
        const result = sortAppointments(
            appointments
        )

        expect(
            result.map(isActive)
        ).toEqual([
            true,
            true,
            false,
            false,
            false,
        ])
    })

    it("sorts active appointments from earliest to latest", () => {
        const result = sortAppointments([
            pendingAppointment,
            confirmedAppointment,
        ])

        expect(
            result.map((item) => item.id)
        ).toEqual([
            102,
            101,
        ])
    })

    it("sorts historical appointments from newest to oldest", () => {
        const result = sortAppointments([
            completedAppointment,
            cancelledAppointment,
            declinedAppointment,
        ])

        expect(
            result.map((item) => item.id)
        ).toEqual([
            105,
            103,
            104,
        ])
    })

    it("correctly sorts a mixture of all five statuses", () => {
        const result = sortAppointments(
            appointments
        )

        expect(
            result.map((item) => item.id)
        ).toEqual([
            102,
            101,
            105,
            103,
            104,
        ])
    })

    it("sorts active appointments on the same date by earliest time", () => {
        const morning = {
            id: 201,
            status: "pending",
            date: "2026-12-10",
            time: "08:00:00",
        }

        const afternoon = {
            id: 202,
            status: "confirmed",
            date: "2026-12-10",
            time: "15:30:00",
        }

        expect(
            sortAppointments([
                afternoon,
                morning,
            ]).map((item) => item.id)
        ).toEqual([
            201,
            202,
        ])
    })

    it("sorts historical appointments on the same date by latest time", () => {
        const morning = {
            id: 203,
            status: "completed",
            date: "2026-11-20",
            time: "08:00:00",
        }

        const afternoon = {
            id: 204,
            status: "cancelled",
            date: "2026-11-20",
            time: "15:30:00",
        }

        expect(
            sortAppointments([
                morning,
                afternoon,
            ]).map((item) => item.id)
        ).toEqual([
            204,
            203,
        ])
    })

    it("prioritizes active appointments even when history has a later date", () => {
        const active = {
            id: 205,
            status: "pending",
            date: "2026-12-01",
            time: "10:00:00",
        }

        const history = {
            id: 206,
            status: "cancelled",
            date: "2026-12-20",
            time: "10:00:00",
        }

        expect(
            sortAppointments([
                history,
                active,
            ]).map((item) => item.id)
        ).toEqual([
            205,
            206,
        ])
    })

    it("returns a new sorted array without mutating the original", () => {
        const original = [...appointments]

        const originalIds = original.map(
            (item) => item.id
        )

        Object.freeze(original)

        const result = sortAppointments(
            original
        )

        expect(result).not.toBe(original)

        expect(
            original.map((item) => item.id)
        ).toEqual(originalIds)

        expect(
            result.map((item) => item.id)
        ).toEqual([
            102,
            101,
            105,
            103,
            104,
        ])
    })
})

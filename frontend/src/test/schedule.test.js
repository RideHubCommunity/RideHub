
import { describe, expect, it } from "vitest"
import {
    isOnSchedule,
    startOfWeek,
    addDays,
    dayKey,
    appointmentDay,
    weekLabel,
} from "@/lib/schedule"

// Construct dates in the computer's local timezone.
const localDate = (
    year,
    month,
    day,
    hour = 0,
    minute = 0,
    second = 0
) =>
    new Date(
        year,
        month - 1,
        day,
        hour,
        minute,
        second
    )

// Independent expected local date key.
const expectedKey = (date) =>
    [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
    ].join("-")

const appointment = (
    status,
    date = "2026-12-02",
    time = "12:00:00"
) => ({
    id: 101,
    status,
    date,
    time,
})

// Normalize punctuation and spacing differences
// between Intl implementations.
const normalizeLabel = (value) =>
    value
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/\s*-\s*/g, "-")
        .replace(/\s+/g, " ")
        .trim()

// ==================================================
// 1. isOnSchedule — 7 tests
// ==================================================

describe("isOnSchedule", () => {
    it("includes pending appointments", () => {
        expect(
            isOnSchedule(appointment("pending"))
        ).toBe(true)
    })

    it("includes confirmed appointments", () => {
        expect(
            isOnSchedule(appointment("confirmed"))
        ).toBe(true)
    })

    it("includes completed appointments", () => {
        expect(
            isOnSchedule(appointment("completed"))
        ).toBe(true)
    })

    it("excludes declined appointments", () => {
        expect(
            isOnSchedule(appointment("declined"))
        ).toBe(false)
    })

    it("excludes cancelled appointments", () => {
        expect(
            isOnSchedule(appointment("cancelled"))
        ).toBe(false)
    })

    it("excludes unknown appointment statuses", () => {
        expect(
            isOnSchedule(appointment("unknown"))
        ).toBe(false)
    })

    it("excludes appointments without a status", () => {
        expect(
            isOnSchedule({ id: 101 })
        ).toBe(false)
    })
})

// ==================================================
// 2. startOfWeek — 10 tests
// ==================================================

describe("startOfWeek", () => {
    it("returns a Date object", () => {
        expect(
            startOfWeek(localDate(2026, 12, 2))
        ).toBeInstanceOf(Date)
    })

    it("keeps Monday on the same calendar day", () => {
        expect(
            startOfWeek(localDate(2026, 11, 30))
        ).toEqual(localDate(2026, 11, 30))
    })

    it("finds Monday from Tuesday", () => {
        expect(
            startOfWeek(localDate(2026, 12, 1))
        ).toEqual(localDate(2026, 11, 30))
    })

    it("finds Monday from Wednesday", () => {
        expect(
            startOfWeek(localDate(2026, 12, 2))
        ).toEqual(localDate(2026, 11, 30))
    })

    it("finds Monday from Thursday", () => {
        expect(
            startOfWeek(localDate(2026, 12, 3))
        ).toEqual(localDate(2026, 11, 30))
    })

    it("finds Monday from Friday", () => {
        expect(
            startOfWeek(localDate(2026, 12, 4))
        ).toEqual(localDate(2026, 11, 30))
    })

    it("finds Monday from Saturday", () => {
        expect(
            startOfWeek(localDate(2026, 12, 5))
        ).toEqual(localDate(2026, 11, 30))
    })

    it("assigns Sunday to the preceding Monday", () => {
        expect(
            startOfWeek(localDate(2026, 12, 6))
        ).toEqual(localDate(2026, 11, 30))
    })

    it("handles a week crossing a year boundary", () => {
        expect(
            startOfWeek(localDate(2027, 1, 1))
        ).toEqual(localDate(2026, 12, 28))
    })

    it("returns local midnight without mutating the input", () => {
        const original = localDate(
            2026, 12, 2, 15, 45, 30
        )

        const before = original.getTime()
        const result = startOfWeek(original)

        expect(result).toEqual(
            localDate(2026, 11, 30)
        )

        expect(result.getHours()).toBe(0)
        expect(result.getMinutes()).toBe(0)
        expect(result.getSeconds()).toBe(0)
        expect(result.getMilliseconds()).toBe(0)

        expect(original.getTime()).toBe(before)
        expect(result).not.toBe(original)
    })
})

// ==================================================
// 3. addDays — 9 tests
// ==================================================

describe("addDays", () => {
    it("adds one calendar day", () => {
        expect(
            addDays(localDate(2026, 12, 2), 1)
        ).toEqual(localDate(2026, 12, 3))
    })

    it("adds seven calendar days", () => {
        expect(
            addDays(localDate(2026, 12, 2), 7)
        ).toEqual(localDate(2026, 12, 9))
    })

    it("subtracts one calendar day", () => {
        expect(
            addDays(localDate(2026, 12, 2), -1)
        ).toEqual(localDate(2026, 12, 1))
    })

    it("subtracts seven calendar days", () => {
        expect(
            addDays(localDate(2026, 12, 2), -7)
        ).toEqual(localDate(2026, 11, 25))
    })

    it("returns the same date value when adding zero", () => {
        const original = localDate(2026, 12, 2)
        const result = addDays(original, 0)

        expect(result).toEqual(original)
        expect(result).not.toBe(original)
    })

    it("handles a month boundary", () => {
        expect(
            addDays(localDate(2026, 11, 30), 1)
        ).toEqual(localDate(2026, 12, 1))
    })

    it("handles a year boundary", () => {
        expect(
            addDays(localDate(2026, 12, 31), 1)
        ).toEqual(localDate(2027, 1, 1))
    })

    it("handles leap-year February", () => {
        expect(
            addDays(localDate(2028, 2, 28), 1)
        ).toEqual(localDate(2028, 2, 29))

        expect(
            addDays(localDate(2028, 2, 29), 1)
        ).toEqual(localDate(2028, 3, 1))
    })

    it("preserves local time without mutating the input", () => {
        const original = localDate(
            2026, 12, 2, 14, 35, 20
        )

        original.setMilliseconds(123)

        const before = original.getTime()
        const result = addDays(original, 3)

        expect(result.getDate()).toBe(5)
        expect(result.getHours()).toBe(14)
        expect(result.getMinutes()).toBe(35)
        expect(result.getSeconds()).toBe(20)
        expect(result.getMilliseconds()).toBe(123)

        expect(original.getTime()).toBe(before)
        expect(result).not.toBe(original)
    })
})

// ==================================================
// 4. dayKey — 6 tests
// ==================================================

describe("dayKey", () => {
    it("returns a YYYY-MM-DD string", () => {
        expect(
            dayKey(localDate(2026, 12, 15))
        ).toBe("2026-12-15")
    })

    it("pads a single-digit month", () => {
        expect(
            dayKey(localDate(2026, 3, 15))
        ).toBe("2026-03-15")
    })

    it("pads a single-digit day", () => {
        expect(
            dayKey(localDate(2026, 12, 2))
        ).toBe("2026-12-02")
    })

    it("pads both month and day", () => {
        expect(
            dayKey(localDate(2026, 1, 5))
        ).toBe("2026-01-05")
    })

    it("uses the local calendar day rather than the UTC day", () => {
        const date = new Date(
            "2026-12-02T01:00:00Z"
        )

        expect(dayKey(date)).toBe(
            expectedKey(date)
        )
    })

    it("handles a local midnight boundary", () => {
        expect(
            dayKey(
                localDate(2026, 12, 2, 23, 59)
            )
        ).toBe("2026-12-02")

        expect(
            dayKey(
                localDate(2026, 12, 3, 0, 0)
            )
        ).toBe("2026-12-03")
    })
})

// ==================================================
// 5. appointmentDay — 6 tests
// ==================================================

describe("appointmentDay", () => {
    it("returns the local day of an appointment", () => {
        const item = appointment(
            "confirmed",
            "2026-12-02",
            "12:00:00"
        )

        expect(appointmentDay(item)).toBe(
            expectedKey(
                new Date("2026-12-02T12:00:00Z")
            )
        )
    })

    it("handles an early UTC appointment", () => {
        const item = appointment(
            "pending",
            "2026-12-02",
            "00:30:00"
        )

        expect(appointmentDay(item)).toBe(
            expectedKey(
                new Date("2026-12-02T00:30:00Z")
            )
        )
    })

    it("handles a late UTC appointment", () => {
        const item = appointment(
            "confirmed",
            "2026-12-02",
            "23:30:00"
        )

        expect(appointmentDay(item)).toBe(
            expectedKey(
                new Date("2026-12-02T23:30:00Z")
            )
        )
    })

    it("handles an appointment near a month boundary", () => {
        const item = appointment(
            "confirmed",
            "2026-12-01",
            "00:15:00"
        )

        expect(appointmentDay(item)).toBe(
            expectedKey(
                new Date("2026-12-01T00:15:00Z")
            )
        )
    })

    it("handles an appointment near a year boundary", () => {
        const item = appointment(
            "confirmed",
            "2027-01-01",
            "00:15:00"
        )

        expect(appointmentDay(item)).toBe(
            expectedKey(
                new Date("2027-01-01T00:15:00Z")
            )
        )
    })

    it("calculates the date independently of appointment status", () => {
        const statuses = [
            "pending",
            "confirmed",
            "completed",
            "declined",
            "cancelled",
        ]

        const expected = expectedKey(
            new Date("2026-12-02T12:00:00Z")
        )

        for (const status of statuses) {
            expect(
                appointmentDay(appointment(status))
            ).toBe(expected)
        }
    })
})

// ==================================================
// 6. weekLabel — 5 tests
// ==================================================

describe("weekLabel", () => {
    it("formats a week contained within one month", () => {
        expect(
            normalizeLabel(
                weekLabel(localDate(2026, 11, 23))
            )
        ).toBe("November 23-29")
    })

    it("formats a week crossing two months", () => {
        expect(
            normalizeLabel(
                weekLabel(localDate(2026, 11, 30))
            )
        ).toBe("November 30-December 6")
    })

    it("formats a week crossing two years", () => {
        expect(
            normalizeLabel(
                weekLabel(localDate(2026, 12, 28))
            )
        ).toBe("December 28, 2026-January 3, 2027")
    })

    it("formats a week containing leap day", () => {
        expect(
            normalizeLabel(
                weekLabel(localDate(2028, 2, 28))
            )
        ).toBe("February 28-March 5")
    })

    it("formats seven inclusive calendar days without mutating the input", () => {
        const original = localDate(2026, 12, 7)
        const before = original.getTime()

        expect(
            normalizeLabel(weekLabel(original))
        ).toBe("December 7-13")

        expect(original.getTime()).toBe(before)
    })
})

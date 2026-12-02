
import { describe, expect, it } from "vitest"
import {
    parseDateTime,
    formatDay,
    formatTime,
    localDateKey,
    groupByLocalDay,
} from "@/lib/datetime"

// Independent local-time expectations.
// Avoid hardcoding the computer's timezone.

const expectedDay = (value) =>
    new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
    }).format(new Date(value))

const expectedTime = (value) =>
    new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
    }).format(new Date(value))

// Create a UTC timestamp from a known local date.
const localTimestamp = (
    year,
    month,
    day,
    hour = 12,
    minute = 0
) =>
    new Date(
        year,
        month - 1,
        day,
        hour,
        minute
    ).toISOString()

const slot = (id, start_time) => ({
    id,
    start_time,
})

// ==================================================
// 1. parseDateTime — 10 tests
// ==================================================

describe("parseDateTime", () => {
    it("returns a Date object", () => {
        expect(
            parseDateTime("2026-12-02T12:00:00Z")
        ).toBeInstanceOf(Date)
    })

    it("parses an explicit UTC timestamp", () => {
        expect(
            parseDateTime(
                "2026-12-02T12:00:00Z"
            ).toISOString()
        ).toBe("2026-12-02T12:00:00.000Z")
    })

    it("treats a timestamp without a zone as UTC", () => {
        expect(
            parseDateTime(
                "2026-12-02T12:00:00"
            ).toISOString()
        ).toBe("2026-12-02T12:00:00.000Z")
    })

    it("accepts a lowercase UTC marker", () => {
        expect(
            parseDateTime(
                "2026-12-02T12:00:00z"
            ).toISOString()
        ).toBe("2026-12-02T12:00:00.000Z")
    })

    it("handles a positive timezone offset", () => {
        expect(
            parseDateTime(
                "2026-12-02T12:00:00+09:00"
            ).toISOString()
        ).toBe("2026-12-02T03:00:00.000Z")
    })

    it("handles a negative timezone offset", () => {
        expect(
            parseDateTime(
                "2026-12-02T12:00:00-08:00"
            ).toISOString()
        ).toBe("2026-12-02T20:00:00.000Z")
    })

    it("handles an offset without a colon", () => {
        expect(
            parseDateTime(
                "2026-12-02T12:00:00+0530"
            ).toISOString()
        ).toBe("2026-12-02T06:30:00.000Z")
    })

    it("preserves milliseconds", () => {
        expect(
            parseDateTime(
                "2026-12-02T12:00:00.123"
            ).toISOString()
        ).toBe("2026-12-02T12:00:00.123Z")
    })

    it("handles offsets crossing a calendar day", () => {
        expect(
            parseDateTime(
                "2026-12-02T01:00:00+09:00"
            ).toISOString()
        ).toBe("2026-12-01T16:00:00.000Z")
    })

    it("returns an invalid Date for invalid input", () => {
        expect(
            Number.isNaN(
                parseDateTime("invalid-date").getTime()
            )
        ).toBe(true)
    })
})

// ==================================================
// 2. formatDay — 5 tests
// ==================================================

describe("formatDay", () => {
    it("formats a known local calendar day", () => {
        expect(
            formatDay(localTimestamp(2026, 11, 26))
        ).toBe("Thu, Nov 26")
    })

    it("formats the local day of a UTC timestamp", () => {
        const value = "2026-12-02T01:00:00Z"

        expect(formatDay(value)).toBe(
            expectedDay(value)
        )
    })

    it("treats timestamps without a zone as UTC", () => {
        expect(
            formatDay("2026-12-02T01:00:00")
        ).toBe(
            expectedDay("2026-12-02T01:00:00Z")
        )
    })

    it("formats timestamps with timezone offsets", () => {
        const value = "2026-12-02T01:00:00+09:00"

        expect(formatDay(value)).toBe(
            expectedDay(value)
        )
    })

    it("formats the first day of a new year", () => {
        expect(
            formatDay(localTimestamp(2027, 1, 1))
        ).toBe("Fri, Jan 1")
    })
})

// ==================================================
// 3. formatTime — 5 tests
// ==================================================

describe("formatTime", () => {
    it("formats a morning appointment", () => {
        expect(
            formatTime(
                localTimestamp(2026, 12, 2, 9, 0)
            )
        ).toBe("9:00 AM")
    })

    it("formats an afternoon appointment", () => {
        expect(
            formatTime(
                localTimestamp(2026, 12, 2, 15, 30)
            )
        ).toBe("3:30 PM")
    })

    it("formats midnight correctly", () => {
        expect(
            formatTime(
                localTimestamp(2026, 12, 2, 0, 0)
            )
        ).toBe("12:00 AM")
    })

    it("formats noon correctly", () => {
        expect(
            formatTime(
                localTimestamp(2026, 12, 2, 12, 0)
            )
        ).toBe("12:00 PM")
    })

    it("interprets a missing timezone marker as UTC", () => {
        expect(
            formatTime("2026-12-02T14:05:00")
        ).toBe(
            expectedTime("2026-12-02T14:05:00Z")
        )
    })
})

// ==================================================
// 4. localDateKey — 7 tests
// ==================================================

describe("localDateKey", () => {
    it("returns a YYYY-MM-DD date key", () => {
        expect(
            localDateKey(localTimestamp(2026, 12, 15))
        ).toBe("2026-12-15")
    })

    it("pads single-digit months", () => {
        expect(
            localDateKey(localTimestamp(2026, 3, 15))
        ).toBe("2026-03-15")
    })

    it("pads single-digit days", () => {
        expect(
            localDateKey(localTimestamp(2026, 12, 2))
        ).toBe("2026-12-02")
    })

    it("pads both month and day", () => {
        expect(
            localDateKey(localTimestamp(2026, 1, 5))
        ).toBe("2026-01-05")
    })

    it("handles a leap-year date", () => {
        expect(
            localDateKey(localTimestamp(2028, 2, 29))
        ).toBe("2028-02-29")
    })

    it("handles a local midnight boundary", () => {
        const before = localTimestamp(
            2026, 12, 2, 23, 59
        )

        const after = localTimestamp(
            2026, 12, 3, 0, 0
        )

        expect(localDateKey(before)).toBe(
            "2026-12-02"
        )

        expect(localDateKey(after)).toBe(
            "2026-12-03"
        )
    })

    it("handles a year boundary", () => {
        expect(
            localDateKey(
                localTimestamp(2026, 12, 31, 23, 59)
            )
        ).toBe("2026-12-31")

        expect(
            localDateKey(
                localTimestamp(2027, 1, 1, 0, 0)
            )
        ).toBe("2027-01-01")
    })
})

// ==================================================
// 5. groupByLocalDay — 8 tests
// ==================================================

describe("groupByLocalDay", () => {
    it("returns a Map", () => {
        expect(groupByLocalDay([])).toBeInstanceOf(Map)
    })

    it("returns an empty Map for no slots", () => {
        expect(groupByLocalDay([]).size).toBe(0)
    })

    it("groups a single appointment slot", () => {
        const first = slot(
            1,
            localTimestamp(2026, 12, 2, 9)
        )

        const result = groupByLocalDay([first])

        expect(result.size).toBe(1)
        expect(result.get("2026-12-02")).toEqual([
            first,
        ])
    })

    it("groups multiple slots on the same day", () => {
        const first = slot(
            1,
            localTimestamp(2026, 12, 2, 9)
        )

        const second = slot(
            2,
            localTimestamp(2026, 12, 2, 14)
        )

        const result = groupByLocalDay([
            first,
            second,
        ])

        expect(result.size).toBe(1)
        expect(result.get("2026-12-02")).toEqual([
            first,
            second,
        ])
    })

    it("separates slots on different days", () => {
        const first = slot(
            1,
            localTimestamp(2026, 12, 2, 9)
        )

        const second = slot(
            2,
            localTimestamp(2026, 12, 3, 9)
        )

        const result = groupByLocalDay([
            first,
            second,
        ])

        expect(result.size).toBe(2)
        expect(result.get("2026-12-02")).toEqual([
            first,
        ])
        expect(result.get("2026-12-03")).toEqual([
            second,
        ])
    })

    it("preserves chronological input order", () => {
        const slots = [
            slot(1, localTimestamp(2026, 12, 2, 9)),
            slot(2, localTimestamp(2026, 12, 2, 11)),
            slot(3, localTimestamp(2026, 12, 3, 9)),
            slot(4, localTimestamp(2026, 12, 4, 9)),
        ]

        const result = groupByLocalDay(slots)

        expect([...result.keys()]).toEqual([
            "2026-12-02",
            "2026-12-03",
            "2026-12-04",
        ])

        expect(
            result.get("2026-12-02").map(
                (item) => item.id
            )
        ).toEqual([1, 2])
    })

    it("separates slots across a local midnight", () => {
        const first = slot(
            1,
            localTimestamp(2026, 12, 2, 23, 59)
        )

        const second = slot(
            2,
            localTimestamp(2026, 12, 3, 0, 0)
        )

        const result = groupByLocalDay([
            first,
            second,
        ])

        expect(result.size).toBe(2)
        expect(result.get("2026-12-02")).toEqual([
            first,
        ])
        expect(result.get("2026-12-03")).toEqual([
            second,
        ])
    })

    it("does not mutate the original slot array", () => {
        const slots = Object.freeze([
            Object.freeze(
                slot(
                    1,
                    localTimestamp(2026, 12, 2, 9)
                )
            ),
            Object.freeze(
                slot(
                    2,
                    localTimestamp(2026, 12, 2, 10)
                )
            ),
        ])

        const result = groupByLocalDay(slots)

        expect(slots).toHaveLength(2)
        expect(result.get("2026-12-02")).toEqual(
            slots
        )
        expect(result.get("2026-12-02")).not.toBe(
            slots
        )
    })
})

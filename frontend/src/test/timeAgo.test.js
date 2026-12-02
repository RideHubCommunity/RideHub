
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest"

import { timeAgo } from "@/lib/timeAgo"

// ==================================================
// Test fixtures
// ==================================================

const NOW = new Date("2026-12-02T12:00:00Z")

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY
const MONTH = 30 * DAY
const YEAR = 365 * DAY

const ago = (seconds) =>
    new Date(
        NOW.getTime() - seconds * 1000
    ).toISOString()

const ahead = (seconds) =>
    new Date(
        NOW.getTime() + seconds * 1000
    ).toISOString()

beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
})

afterEach(() => {
    vi.useRealTimers()
})

// ==================================================
// 1. Immediate timestamps — 5 tests
// ==================================================

describe("timeAgo - immediate timestamps", () => {
    it("returns just now for the current time", () => {
        expect(
            timeAgo(NOW.toISOString())
        ).toBe("just now")
    })

    it("returns just now for one second ago", () => {
        expect(timeAgo(ago(1))).toBe("just now")
    })

    it("returns just now for 30 seconds ago", () => {
        expect(timeAgo(ago(30))).toBe("just now")
    })

    it("returns just now for 59 seconds ago", () => {
        expect(timeAgo(ago(59))).toBe("just now")
    })

    it("returns just now for a fractional second ago", () => {
        expect(timeAgo(ago(0.5))).toBe("just now")
    })
})

// ==================================================
// 2. Minutes — 5 tests
// ==================================================

describe("timeAgo - minutes", () => {
    it("formats exactly one minute ago", () => {
        expect(
            timeAgo(ago(MINUTE))
        ).toBe("1 minute ago")
    })

    it("formats multiple minutes ago", () => {
        expect(
            timeAgo(ago(5 * MINUTE))
        ).toBe("5 minutes ago")
    })

    it("truncates partial minutes", () => {
        expect(
            timeAgo(ago(5 * MINUTE + 59))
        ).toBe("5 minutes ago")
    })

    it("formats 59 minutes ago", () => {
        expect(
            timeAgo(ago(59 * MINUTE))
        ).toBe("59 minutes ago")
    })

    it("does not round up to one hour", () => {
        expect(
            timeAgo(ago(HOUR - 1))
        ).toBe("59 minutes ago")
    })
})

// ==================================================
// 3. Hours — 5 tests
// ==================================================

describe("timeAgo - hours", () => {
    it("formats exactly one hour ago", () => {
        expect(
            timeAgo(ago(HOUR))
        ).toBe("1 hour ago")
    })

    it("formats multiple hours ago", () => {
        expect(
            timeAgo(ago(3 * HOUR))
        ).toBe("3 hours ago")
    })

    it("truncates partial hours", () => {
        expect(
            timeAgo(
                ago(2 * HOUR + 50 * MINUTE)
            )
        ).toBe("2 hours ago")
    })

    it("formats 23 hours ago", () => {
        expect(
            timeAgo(ago(23 * HOUR))
        ).toBe("23 hours ago")
    })

    it("does not round up to one day", () => {
        expect(
            timeAgo(ago(DAY - 1))
        ).toBe("23 hours ago")
    })
})

// ==================================================
// 4. Days — 4 tests
// ==================================================

describe("timeAgo - days", () => {
    it("formats exactly one day as yesterday", () => {
        expect(
            timeAgo(ago(DAY))
        ).toBe("yesterday")
    })

    it("formats multiple days ago", () => {
        expect(
            timeAgo(ago(3 * DAY))
        ).toBe("3 days ago")
    })

    it("truncates partial days", () => {
        expect(
            timeAgo(ago(DAY + 23 * HOUR))
        ).toBe("yesterday")
    })

    it("does not round up to one week", () => {
        expect(
            timeAgo(ago(WEEK - 1))
        ).toBe("6 days ago")
    })
})

// ==================================================
// 5. Weeks — 4 tests
// ==================================================

describe("timeAgo - weeks", () => {
    it("formats exactly one week as last week", () => {
        expect(
            timeAgo(ago(WEEK))
        ).toBe("last week")
    })

    it("formats multiple weeks ago", () => {
        expect(
            timeAgo(ago(3 * WEEK))
        ).toBe("3 weeks ago")
    })

    it("truncates partial weeks", () => {
        expect(
            timeAgo(ago(2 * WEEK + 6 * DAY))
        ).toBe("2 weeks ago")
    })

    it("uses weeks until the 30-day month threshold", () => {
        expect(
            timeAgo(ago(MONTH - 1))
        ).toBe("4 weeks ago")
    })
})

// ==================================================
// 6. Months — 4 tests
// ==================================================

describe("timeAgo - months", () => {
    it("formats exactly 30 days as last month", () => {
        expect(
            timeAgo(ago(MONTH))
        ).toBe("last month")
    })

    it("formats multiple months ago", () => {
        expect(
            timeAgo(ago(3 * MONTH))
        ).toBe("3 months ago")
    })

    it("truncates partial months", () => {
        expect(
            timeAgo(ago(2 * MONTH + 29 * DAY))
        ).toBe("2 months ago")
    })

    it("uses months until the 365-day year threshold", () => {
        expect(
            timeAgo(ago(YEAR - 1))
        ).toBe("12 months ago")
    })
})

// ==================================================
// 7. Years — 4 tests
// ==================================================

describe("timeAgo - years", () => {
    it("formats exactly 365 days as last year", () => {
        expect(
            timeAgo(ago(YEAR))
        ).toBe("last year")
    })

    it("formats multiple years ago", () => {
        expect(
            timeAgo(ago(3 * YEAR))
        ).toBe("3 years ago")
    })

    it("truncates partial years", () => {
        expect(
            timeAgo(ago(YEAR + 364 * DAY))
        ).toBe("last year")
    })

    it("formats timestamps several years in the past", () => {
        expect(
            timeAgo(ago(10 * YEAR))
        ).toBe("10 years ago")
    })
})

// ==================================================
// 8. Future timestamps — 6 tests
// ==================================================

describe("timeAgo - future timestamps", () => {
    it("returns just now for less than one future minute", () => {
        expect(
            timeAgo(ahead(59))
        ).toBe("just now")
    })

    it("formats future minutes", () => {
        expect(
            timeAgo(ahead(5 * MINUTE))
        ).toBe("in 5 minutes")
    })

    it("formats future hours and truncates partial units", () => {
        expect(
            timeAgo(
                ahead(2 * HOUR + 59 * MINUTE)
            )
        ).toBe("in 2 hours")
    })

    it("formats one future day as tomorrow", () => {
        expect(
            timeAgo(ahead(DAY))
        ).toBe("tomorrow")
    })

    it("formats future weeks", () => {
        expect(
            timeAgo(ahead(WEEK))
        ).toBe("next week")

        expect(
            timeAgo(ahead(3 * WEEK))
        ).toBe("in 3 weeks")
    })

    it("formats future months and years", () => {
        expect(
            timeAgo(ahead(MONTH))
        ).toBe("next month")

        expect(
            timeAgo(ahead(3 * MONTH))
        ).toBe("in 3 months")

        expect(
            timeAgo(ahead(YEAR))
        ).toBe("next year")

        expect(
            timeAgo(ahead(3 * YEAR))
        ).toBe("in 3 years")
    })
})

// ==================================================
// 9. Timestamp parsing and edge cases — 5 tests
// ==================================================

describe("timeAgo - timestamp parsing", () => {
    it("accepts explicit UTC timestamps", () => {
        expect(
            timeAgo("2026-12-02T10:00:00Z")
        ).toBe("2 hours ago")
    })

    it("treats timestamps without a timezone as UTC", () => {
        expect(
            timeAgo("2026-12-02T10:00:00")
        ).toBe("2 hours ago")
    })

    it("handles positive timezone offsets", () => {
        expect(
            timeAgo("2026-12-02T12:00:00+02:00")
        ).toBe("2 hours ago")
    })

    it("handles negative timezone offsets", () => {
        expect(
            timeAgo("2026-12-02T02:00:00-08:00")
        ).toBe("2 hours ago")
    })

    it("currently falls back to just now for invalid timestamps", () => {
        expect(
            timeAgo("invalid-timestamp")
        ).toBe("just now")
    })
})


import { describe, expect, it } from "vitest"
import {
    SLOT_LENGTHS,
    toSlotBody,
    openSlots,
    buildSlots,
    overlaps,
} from "@/lib/slots"

// ==================================================
// Test fixtures
// ==================================================

const DATE = "2026-12-02"

const localISO = (date, time) =>
    new Date(`${date}T${time}`).toISOString()

const slot = (
    id,
    start_time,
    end_time,
    is_available = true
) => ({
    id,
    start_time,
    end_time,
    is_available,
})

const localSlot = (from, to, date = DATE) => ({
    start_time: localISO(date, from),
    end_time: localISO(date, to),
})

const durationMinutes = (item) =>
    (
        new Date(item.end_time).getTime() -
        new Date(item.start_time).getTime()
    ) / 60000

// ==================================================
// 1. SLOT_LENGTHS — 4 tests
// ==================================================

describe("SLOT_LENGTHS", () => {
    it("contains the five supported slot durations", () => {
        expect(SLOT_LENGTHS).toEqual([
            { minutes: 30, label: "30 minutes" },
            { minutes: 60, label: "1 hour" },
            { minutes: 90, label: "1.5 hours" },
            { minutes: 120, label: "2 hours" },
            { minutes: 180, label: "3 hours" },
        ])
    })

    it("contains only positive integer durations", () => {
        expect(
            SLOT_LENGTHS.every(
                (item) =>
                    Number.isInteger(item.minutes) &&
                    item.minutes > 0
            )
        ).toBe(true)
    })

    it("contains unique slot durations", () => {
        const durations = SLOT_LENGTHS.map(
            (item) => item.minutes
        )

        expect(new Set(durations).size).toBe(
            durations.length
        )
    })

    it("lists durations in ascending order", () => {
        expect(
            SLOT_LENGTHS.map((item) => item.minutes)
        ).toEqual([30, 60, 90, 120, 180])
    })
})

// ==================================================
// 2. toSlotBody — 5 tests
// ==================================================

describe("toSlotBody", () => {
    it("returns the start and end timestamps", () => {
        const item = slot(
            101,
            "2026-12-02T10:00:00Z",
            "2026-12-02T11:00:00Z"
        )

        expect(toSlotBody(item)).toEqual({
            start_time: "2026-12-02T10:00:00Z",
            end_time: "2026-12-02T11:00:00Z",
        })
    })

    it("removes fields not accepted by the API", () => {
        const item = {
            ...slot(
                101,
                "2026-12-02T10:00:00Z",
                "2026-12-02T11:00:00Z"
            ),
            shop_id: 201,
            appointment_id: 301,
            created_at: "2026-12-01T12:00:00Z",
        }

        expect(
            Object.keys(toSlotBody(item)).sort()
        ).toEqual([
            "end_time",
            "start_time",
        ])
    })

    it("preserves timezone markers without converting them", () => {
        const item = {
            start_time: "2026-12-02T10:00:00-08:00",
            end_time: "2026-12-02T11:00:00-08:00",
        }

        expect(toSlotBody(item)).toEqual(item)
    })

    it("accepts an already minimal slot object", () => {
        const item = localSlot("09:00", "10:00")

        expect(toSlotBody(item)).toEqual(item)
        expect(toSlotBody(item)).not.toBe(item)
    })

    it("does not mutate the original slot", () => {
        const item = Object.freeze(
            slot(
                101,
                "2026-12-02T10:00:00Z",
                "2026-12-02T11:00:00Z",
                false
            )
        )

        toSlotBody(item)

        expect(item.id).toBe(101)
        expect(item.is_available).toBe(false)
    })
})

// ==================================================
// 3. openSlots — 9 tests
// ==================================================

describe("openSlots", () => {
    const first = Object.freeze(
        slot(
            101,
            "2026-12-02T09:00:00Z",
            "2026-12-02T10:00:00Z"
        )
    )

    const second = Object.freeze(
        slot(
            102,
            "2026-12-02T11:00:00Z",
            "2026-12-02T12:00:00Z"
        )
    )

    const third = Object.freeze(
        slot(
            103,
            "2026-12-03T09:00:00Z",
            "2026-12-03T10:00:00Z"
        )
    )

    const unavailable = Object.freeze(
        slot(
            104,
            "2026-12-02T08:00:00Z",
            "2026-12-02T09:00:00Z",
            false
        )
    )

    it("returns an empty array when no slots exist", () => {
        expect(openSlots([])).toEqual([])
    })

    it("includes available slots", () => {
        expect(openSlots([first])).toEqual([
            first,
        ])
    })

    it("excludes unavailable slots", () => {
        expect(
            openSlots([unavailable])
        ).toEqual([])
    })

    it("filters unavailable slots from mixed results", () => {
        expect(
            openSlots([
                first,
                unavailable,
                second,
            ])
        ).toEqual([
            first,
            second,
        ])
    })

    it("sorts available slots by start time", () => {
        expect(
            openSlots([second, first])
        ).toEqual([
            first,
            second,
        ])
    })

    it("sorts slots across different calendar days", () => {
        expect(
            openSlots([
                third,
                second,
                first,
            ])
        ).toEqual([
            first,
            second,
            third,
        ])
    })

    it("sorts equivalent timestamps using timezone offsets", () => {
        const earlier = slot(
            201,
            "2026-12-02T10:00:00+02:00",
            "2026-12-02T11:00:00+02:00"
        )

        const later = slot(
            202,
            "2026-12-02T09:00:00Z",
            "2026-12-02T10:00:00Z"
        )

        expect(
            openSlots([later, earlier])
        ).toEqual([
            earlier,
            later,
        ])
    })

    it("excludes slots with missing availability flags", () => {
        const item = {
            id: 301,
            start_time: first.start_time,
            end_time: first.end_time,
        }

        expect(
            openSlots([item, first])
        ).toEqual([
            first,
        ])
    })

    it("does not mutate the original slot array", () => {
        const original = Object.freeze([
            third,
            unavailable,
            first,
            second,
        ])

        const result = openSlots(original)

        expect(result).toEqual([
            first,
            second,
            third,
        ])

        expect(original).toEqual([
            third,
            unavailable,
            first,
            second,
        ])

        expect(result).not.toBe(original)
    })
})

// ==================================================
// 4. buildSlots — 15 tests
// ==================================================

describe("buildSlots", () => {
    it("builds a single 30-minute slot", () => {
        expect(
            buildSlots(DATE, "09:00", "09:30", 30)
        ).toEqual([
            localSlot("09:00", "09:30"),
        ])
    })

    it("builds consecutive 30-minute slots", () => {
        expect(
            buildSlots(DATE, "09:00", "11:00", 30)
        ).toEqual([
            localSlot("09:00", "09:30"),
            localSlot("09:30", "10:00"),
            localSlot("10:00", "10:30"),
            localSlot("10:30", "11:00"),
        ])
    })

    it("builds consecutive one-hour slots", () => {
        expect(
            buildSlots(DATE, "09:00", "12:00", 60)
        ).toEqual([
            localSlot("09:00", "10:00"),
            localSlot("10:00", "11:00"),
            localSlot("11:00", "12:00"),
        ])
    })

    it("builds consecutive 90-minute slots", () => {
        expect(
            buildSlots(DATE, "09:00", "12:00", 90)
        ).toEqual([
            localSlot("09:00", "10:30"),
            localSlot("10:30", "12:00"),
        ])
    })

    it("builds the documented two-hour slot example", () => {
        expect(
            buildSlots(DATE, "10:00", "18:00", 120)
        ).toEqual([
            localSlot("10:00", "12:00"),
            localSlot("12:00", "14:00"),
            localSlot("14:00", "16:00"),
            localSlot("16:00", "18:00"),
        ])
    })

    it("builds consecutive three-hour slots", () => {
        expect(
            buildSlots(DATE, "09:00", "18:00", 180)
        ).toEqual([
            localSlot("09:00", "12:00"),
            localSlot("12:00", "15:00"),
            localSlot("15:00", "18:00"),
        ])
    })

    it("discards leftover time shorter than a full slot", () => {
        expect(
            buildSlots(DATE, "09:00", "11:30", 60)
        ).toEqual([
            localSlot("09:00", "10:00"),
            localSlot("10:00", "11:00"),
        ])
    })

    it("returns no slots when the interval is too short", () => {
        expect(
            buildSlots(DATE, "09:00", "09:20", 30)
        ).toEqual([])
    })

    it("returns no slots when start and end are equal", () => {
        expect(
            buildSlots(DATE, "09:00", "09:00", 60)
        ).toEqual([])
    })

    it("returns no slots when the end precedes the start", () => {
        expect(
            buildSlots(DATE, "12:00", "09:00", 60)
        ).toEqual([])
    })

    it("converts local timestamps to UTC ISO strings", () => {
        const result = buildSlots(
            DATE,
            "09:00",
            "10:00",
            60
        )

        expect(result[0].start_time).toBe(
            localISO(DATE, "09:00")
        )

        expect(result[0].end_time).toBe(
            localISO(DATE, "10:00")
        )

        expect(result[0].start_time).toMatch(/Z$/)
        expect(result[0].end_time).toMatch(/Z$/)
    })

    it("produces slots with the requested duration", () => {
        const result = buildSlots(
            DATE,
            "09:00",
            "15:00",
            90
        )

        expect(result).toHaveLength(4)

        for (const item of result) {
            expect(durationMinutes(item)).toBe(90)
        }
    })

    it("produces consecutive slots without gaps or overlaps", () => {
        const result = buildSlots(
            DATE,
            "09:00",
            "12:00",
            30
        )

        expect(result).toHaveLength(6)

        for (let i = 1; i < result.length; i++) {
            expect(result[i].start_time).toBe(
                result[i - 1].end_time
            )
        }
    })

    it("returns only the API-supported timestamp fields", () => {
        const result = buildSlots(
            DATE,
            "09:00",
            "10:00",
            30
        )

        for (const item of result) {
            expect(
                Object.keys(item).sort()
            ).toEqual([
                "end_time",
                "start_time",
            ])
        }
    })

    it("returns no slots for an invalid date or time", () => {
        expect(
            buildSlots(
                "invalid-date",
                "09:00",
                "12:00",
                60
            )
        ).toEqual([])

        expect(
            buildSlots(
                DATE,
                "invalid-time",
                "12:00",
                60
            )
        ).toEqual([])

        expect(
            buildSlots(
                DATE,
                "09:00",
                "invalid-time",
                60
            )
        ).toEqual([])
    })
})

// ==================================================
// 5. overlaps — 12 tests
// ==================================================

describe("overlaps", () => {
    const base = localSlot("10:00", "12:00")

    it("detects identical time slots", () => {
        expect(
            overlaps(
                base,
                localSlot("10:00", "12:00")
            )
        ).toBe(true)
    })

    it("detects partial overlap at the beginning", () => {
        expect(
            overlaps(
                base,
                localSlot("09:00", "11:00")
            )
        ).toBe(true)
    })

    it("detects partial overlap at the end", () => {
        expect(
            overlaps(
                base,
                localSlot("11:00", "13:00")
            )
        ).toBe(true)
    })

    it("detects a slot fully contained inside another", () => {
        expect(
            overlaps(
                base,
                localSlot("10:30", "11:30")
            )
        ).toBe(true)
    })

    it("detects a slot fully containing another", () => {
        expect(
            overlaps(
                base,
                localSlot("09:00", "13:00")
            )
        ).toBe(true)
    })

    it("detects overlapping slots with the same start", () => {
        expect(
            overlaps(
                base,
                localSlot("10:00", "11:00")
            )
        ).toBe(true)
    })

    it("detects overlapping slots with the same end", () => {
        expect(
            overlaps(
                base,
                localSlot("11:00", "12:00")
            )
        ).toBe(true)
    })

    it("rejects a completely earlier slot", () => {
        expect(
            overlaps(
                base,
                localSlot("08:00", "09:00")
            )
        ).toBe(false)
    })

    it("rejects a completely later slot", () => {
        expect(
            overlaps(
                base,
                localSlot("13:00", "14:00")
            )
        ).toBe(false)
    })

    it("allows back-to-back slots sharing a boundary", () => {
        expect(
            overlaps(
                base,
                localSlot("09:00", "10:00")
            )
        ).toBe(false)

        expect(
            overlaps(
                base,
                localSlot("12:00", "13:00")
            )
        ).toBe(false)
    })

    it("returns the same result regardless of argument order", () => {
        const conflicting = localSlot(
            "11:00",
            "13:00"
        )

        const separate = localSlot(
            "13:00",
            "14:00"
        )

        expect(
            overlaps(base, conflicting)
        ).toBe(true)

        expect(
            overlaps(conflicting, base)
        ).toBe(true)

        expect(
            overlaps(base, separate)
        ).toBe(false)

        expect(
            overlaps(separate, base)
        ).toBe(false)
    })

    it("compares actual instants across timezone offsets", () => {
        const first = {
            start_time: "2026-12-02T10:00:00+02:00",
            end_time: "2026-12-02T12:00:00+02:00",
        }

        const conflicting = {
            start_time: "2026-12-02T09:00:00Z",
            end_time: "2026-12-02T11:00:00Z",
        }

        const adjacent = {
            start_time: "2026-12-02T10:00:00Z",
            end_time: "2026-12-02T11:00:00Z",
        }

        expect(
            overlaps(first, conflicting)
        ).toBe(true)

        expect(
            overlaps(first, adjacent)
        ).toBe(false)
    })
})

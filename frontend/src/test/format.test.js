import { describe, it, expect, vi } from "vitest"
import {
  parseDateOnly,
  formatDate,
  formatKm,
  formatMoney,
  todayDateString,
  formatMonthDay,
} from "@/lib/format"

describe("parseDateOnly", () => {
  it("parses a date without shifting the day", () => {
    const date = parseDateOnly("2025-09-12")

    expect(date.getFullYear()).toBe(2025)
    expect(date.getMonth()).toBe(8)
    expect(date.getDate()).toBe(12)
  })
})

describe("formatDate", () => {
  it("formats a date correctly", () => {
    expect(formatDate("2025-09-12")).toBe("Sep 12, 2025")
  })

  it("handles an empty date", () => {
    expect(formatDate("")).toBe("")
  })

  it("handles a null date", () => {
    expect(formatDate(null)).toBe("")
  })
})

describe("formatKm", () => {
  it("formats large distances with commas", () => {
    expect(formatKm(14286)).toBe("14,286 km")
  })

  it("preserves decimal distances", () => {
    expect(formatKm(12.5)).toBe("12.5 km")
  })

  it("rounds distances to one decimal place", () => {
    expect(formatKm(12.56)).toBe("12.6 km")
  })

  it("handles zero distance", () => {
    expect(formatKm(0)).toBe("0 km")
  })

  it("handles numeric strings", () => {
    expect(formatKm("1250.5")).toBe("1,250.5 km")
  })
})

describe("formatMoney", () => {
  it("formats whole dollar amounts", () => {
    expect(formatMoney(126)).toBe("$126.00")
  })

  it("formats dollars and cents", () => {
    expect(formatMoney(49.99)).toBe("$49.99")
  })

  it("formats large amounts with commas", () => {
    expect(formatMoney(1250.5)).toBe("$1,250.50")
  })

  it("handles zero dollars", () => {
    expect(formatMoney(0)).toBe("$0.00")
  })
})

describe("todayDateString", () => {
  it("returns today's date in YYYY-MM-DD format", () => {
    vi.useFakeTimers()

    try {
      vi.setSystemTime(new Date(2026, 0, 5, 12))
      expect(todayDateString()).toBe("2026-01-05")
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("formatMonthDay", () => {
  it("formats a date using only month and day", () => {
    expect(formatMonthDay("2025-10-12")).toBe("Oct 12")
  })
})

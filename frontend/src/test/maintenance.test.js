import { describe, it, expect } from "vitest"
import {
  sortRecords,
  isWorkshopRecord,
} from "@/lib/maintenance"

describe("sortRecords", () => {
  it("sorts maintenance records from newest to oldest", () => {
    const records = [
      { id: 1, service_date: "2026-10-15" },
      { id: 2, service_date: "2026-12-01" },
      { id: 3, service_date: "2026-11-20" },
    ]

    const sorted = sortRecords(records)

    expect(sorted.map((record) => record.id)).toEqual([2, 3, 1])
  })

  it("sorts records with the same date by descending ID", () => {
    const records = [
      { id: 1, service_date: "2026-12-01" },
      { id: 3, service_date: "2026-12-01" },
      { id: 2, service_date: "2026-12-01" },
    ]

    const sorted = sortRecords(records)

    expect(sorted.map((record) => record.id)).toEqual([3, 2, 1])
  })

  it("does not modify the original records", () => {
    const records = [
      { id: 1, service_date: "2026-10-15" },
      { id: 2, service_date: "2026-12-01" },
    ]

    const original = records.map((record) => ({ ...record }))
    const sorted = sortRecords(records)

    expect(records).toEqual(original)
    expect(sorted).not.toBe(records)
  })

  it("handles an empty maintenance history", () => {
    expect(sortRecords([])).toEqual([])
  })

  it("handles a single maintenance record", () => {
    const records = [
      { id: 1, service_date: "2026-12-01" },
    ]

    expect(sortRecords(records)).toEqual(records)
  })
})

describe("isWorkshopRecord", () => {
  it("identifies maintenance completed by a workshop", () => {
    const record = { appointment_id: 15 }

    expect(isWorkshopRecord(record)).toBe(true)
  })

  it("identifies personally recorded maintenance", () => {
    const record = { appointment_id: null }

    expect(isWorkshopRecord(record)).toBe(false)
  })

  it("handles a missing appointment ID", () => {
    const record = {}

    expect(isWorkshopRecord(record)).toBe(false)
  })
})

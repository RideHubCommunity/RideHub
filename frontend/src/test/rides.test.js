import { describe, it, expect } from "vitest"
import { rideStats } from "@/lib/rides"

describe("rideStats", () => {
  const today = new Date(2026, 11, 15)

  const rides = [
    { id: 1, distance: 12.5, ride_date: "2026-12-01" },
    { id: 2, distance: 100, ride_date: "2026-12-05" },
    { id: 3, distance: 50, ride_date: "2026-11-20" },
    { id: 4, distance: 25, ride_date: "2025-12-10" },
  ]

  it("calculates the total riding distance", () => {
    const stats = rideStats(rides, today)

    expect(stats.totalKm).toBe(187.5)
  })

  it("calculates distance for the current month", () => {
    const stats = rideStats(rides, today)

    expect(stats.monthKm).toBe(112.5)
  })

  it("identifies the longest ride", () => {
    const stats = rideStats(rides, today)

    expect(stats.longest).toEqual(rides[1])
  })

  it("counts the total number of rides", () => {
    const stats = rideStats(rides, today)

    expect(stats.rideCount).toBe(4)
  })

  it("handles an empty riding journal", () => {
    expect(rideStats([], today)).toEqual({
      totalKm: 0,
      monthKm: 0,
      longest: null,
      rideCount: 0,
    })
  })

  it("preserves decimal ride distances", () => {
    const decimalRides = [
      { distance: 12.5, ride_date: "2026-12-01" },
      { distance: 7.25, ride_date: "2026-12-02" },
    ]

    const stats = rideStats(decimalRides, today)

    expect(stats.totalKm).toBeCloseTo(19.75)
    expect(stats.monthKm).toBeCloseTo(19.75)
  })

  it("handles distances returned as numeric strings", () => {
    const stringRides = [
      { distance: "12.5", ride_date: "2026-12-01" },
      { distance: "20.5", ride_date: "2026-12-02" },
    ]

    const stats = rideStats(stringRides, today)

    expect(stats.totalKm).toBe(33)
    expect(stats.longest).toEqual(stringRides[1])
  })

  it("excludes previous months and years from monthly totals", () => {
    const previousRides = [
      { distance: 50, ride_date: "2026-11-20" },
      { distance: 25, ride_date: "2025-12-10" },
    ]

    const stats = rideStats(previousRides, today)

    expect(stats.totalKm).toBe(75)
    expect(stats.monthKm).toBe(0)
  })
})

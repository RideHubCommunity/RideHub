import { parseDateOnly } from "@/lib/format"

// The summary numbers at the top of the Riding Journal.
export function rideStats(rides, today = new Date()) {
    let totalKm = 0
    let monthKm = 0
    let longest = null

    for (const ride of rides) {
        const distance = Number(ride.distance)
        totalKm += distance

        if (!longest || distance > Number(longest.distance)) {
            longest = ride
        }

        const date = parseDateOnly(ride.ride_date)
        if (date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth()) {
            monthKm += distance
        }
    }

    return { totalKm, monthKm, longest, rideCount: rides.length }
}
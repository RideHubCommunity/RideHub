import { describe, it, expect } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Routes, Route } from "react-router-dom"

import RideListItem from "@/components/journal/RideListItem"
import { formatKm, formatMonthDay } from "@/lib/format"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const motorcycle = {
    id: 101,
    make: "Harley-Davidson",
    model: "Street Glide",
    year: 2024,
    mileage: 12500,
    image_url: "https://example.com/motorcycle.jpg",
}

const ride = {
    id: 201,
    motorcycle_id: 101,
    title: "Pacific Coast Highway",
    ride_date: "2026-12-01",
    distance: 150,
    notes: "Beautiful coastal ride with ocean views.",
}

// --------------------------------------------------
// Render helper
// --------------------------------------------------

function renderRide(
    rideData = ride,
    motorcycleData = motorcycle
) {
    return render(
        <MemoryRouter initialEntries={["/rider/journal"]}>
            <Routes>
                <Route
                    path="/rider/journal"
                    element={
                        <ul>
                            <RideListItem
                                ride={rideData}
                                motorcycle={motorcycleData}
                            />
                        </ul>
                    }
                />

                <Route
                    path="/rider/journal/:id"
                    element={<h1>Ride details destination</h1>}
                />
            </Routes>
        </MemoryRouter>
    )
}

// --------------------------------------------------
// List structure and title
// --------------------------------------------------

describe("RideListItem", () => {
    it("renders the ride as a list item", () => {
        renderRide()

        expect(
            screen.getByRole("listitem")
        ).toBeInTheDocument()
    })

    it("displays the ride title as a heading", () => {
        renderRide()

        expect(
            screen.getByRole("heading", {
                level: 3,
                name: "Pacific Coast Highway",
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Date formatting
    // --------------------------------------------------

    it("displays the formatted ride date", () => {
        renderRide()

        expect(
            screen.getByText(formatMonthDay(ride.ride_date))
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Distance
    // --------------------------------------------------

    it("displays the distance label", () => {
        renderRide()

        expect(
            screen.getByText("Distance")
        ).toBeInTheDocument()
    })

    it("displays the formatted ride distance", () => {
        renderRide()

        expect(
            screen.getByText(formatKm(150))
        ).toBeInTheDocument()
    })

    it("displays a zero-distance ride", () => {
        renderRide({
            ...ride,
            distance: 0,
        })

        expect(
            screen.getByText(formatKm(0))
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Ride notes
    // --------------------------------------------------

    it("displays ride notes when provided", () => {
        renderRide()

        expect(
            screen.getByText(ride.notes)
        ).toBeInTheDocument()
    })

    it("does not display notes when notes are null", () => {
        renderRide({
            ...ride,
            notes: null,
        })

        expect(
            screen.queryByText(ride.notes)
        ).not.toBeInTheDocument()
    })

    it("does not render an empty notes paragraph", () => {
        const { container } = renderRide({
            ...ride,
            notes: "",
        })

        expect(
            container.querySelector("p.line-clamp-2")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Motorcycle information
    // --------------------------------------------------

    it("displays the motorcycle make and model", () => {
        renderRide()

        expect(
            screen.getByText("Harley-Davidson Street Glide")
        ).toBeInTheDocument()
    })

    it("displays the associated motorcycle photo", () => {
        const { container } = renderRide()

        const photo = container.querySelector("img")

        expect(photo).toBeInTheDocument()
        expect(photo).toHaveAttribute(
            "src",
            motorcycle.image_url
        )
    })

    it("renders the motorcycle photo as decorative", () => {
        const { container } = renderRide()

        const photo = container.querySelector("img")

        expect(photo).toHaveAttribute("alt", "")
        expect(
            screen.queryByRole("img")
        ).not.toBeInTheDocument()
    })

    it("handles a motorcycle without a photo URL", () => {
        const { container } = renderRide(ride, {
            ...motorcycle,
            image_url: null,
        })

        expect(
            container.querySelector("img")
        ).not.toBeInTheDocument()

        expect(
            screen.getByText("Harley-Davidson Street Glide")
        ).toBeInTheDocument()

        expect(
            screen.getByRole("heading", {
                name: ride.title,
            })
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Missing motorcycle
    // --------------------------------------------------

    it("renders the ride when no motorcycle is available", () => {
        renderRide(ride, null)

        const item = screen.getByRole("listitem")

        expect(
            within(item).getByRole("heading", {
                name: ride.title,
            })
        ).toBeInTheDocument()

        expect(
            within(item).getByText(formatKm(ride.distance))
        ).toBeInTheDocument()

        expect(
            within(item).getByRole("link")
        ).toBeInTheDocument()
    })

    it("omits motorcycle information and photo when unavailable", () => {
        const { container } = renderRide(ride, null)

        expect(
            screen.queryByText("Harley-Davidson Street Glide")
        ).not.toBeInTheDocument()

        expect(
            container.querySelector("img")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Navigation and accessibility
    // --------------------------------------------------

    it("provides an accessible View Ride link", () => {
        renderRide()

        expect(
            screen.getByRole("link", {
                name: /view ride\s*:\s*pacific coast highway/i,
            })
        ).toBeInTheDocument()
    })

    it("links to the correct ride details URL", () => {
        renderRide()

        expect(
            screen.getByRole("link", {
                name: /view ride/i,
            })
        ).toHaveAttribute(
            "href",
            "/rider/journal/201"
        )
    })

    it("navigates to the ride details page when clicked", async () => {
        const user = userEvent.setup()

        renderRide()

        await user.click(
            screen.getByRole("link", {
                name: /view ride/i,
            })
        )

        expect(
            screen.getByRole("heading", {
                name: "Ride details destination",
            })
        ).toBeInTheDocument()
    })
})


import {
    describe,
    expect,
    it,
} from "vitest"

import {
    render,
    screen,
} from "@testing-library/react"

import PersonAvatar from "@/components/messages/PersonAvatar"
import Initials from "@/components/common/Initials"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const rider = {
    id: 501,
    display_name: "Jordan Miller",
    role: "rider",
}

const secondRider = {
    id: 502,
    display_name: "Alex Morgan",
    role: "rider",
}

const shop = {
    id: 601,
    display_name: "RideHub Performance",
    role: "shop",
}

const secondShop = {
    id: 602,
    display_name: "Precision Motorcycle Repair",
    role: "shop",
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function getWrench(container) {
    return container.querySelector("svg.lucide-wrench")
}

function getWrenchBadge(container) {
    return getWrench(container)?.parentElement
}

function expectedInitials(name) {
    const result = render(
        <Initials name={name} />
    )

    const markup = result.container.innerHTML

    result.unmount()

    return markup
}

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("PersonAvatar", () => {

    // --------------------------------------------------
    // Workshop avatars - 4 tests
    // --------------------------------------------------

    it("renders a wrench icon for a workshop account", () => {
        const { container } = render(
            <PersonAvatar person={shop} />
        )

        expect(
            getWrench(container)
        ).toBeInTheDocument()
    })

    it("renders the workshop avatar with the red badge styling", () => {
        const { container } = render(
            <PersonAvatar person={shop} />
        )

        expect(
            getWrenchBadge(container)
        ).toHaveClass("bg-[#842830]")

        expect(
            getWrenchBadge(container)
        ).toHaveClass("rounded-full")
    })

    it("marks the decorative workshop badge as hidden from assistive technology", () => {
        const { container } = render(
            <PersonAvatar person={shop} />
        )

        expect(
            getWrenchBadge(container)
        ).toHaveAttribute("aria-hidden", "true")
    })

    it("uses the same wrench badge for different workshop accounts", () => {
        const { container, rerender } = render(
            <PersonAvatar person={shop} />
        )

        const original = container.innerHTML

        rerender(
            <PersonAvatar person={secondShop} />
        )

        expect(
            container.innerHTML
        ).toBe(original)

        expect(
            getWrench(container)
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Rider avatars - 4 tests
    // --------------------------------------------------

    it("renders initials for a rider account", () => {
        render(
            <PersonAvatar person={rider} />
        )

        expect(
            screen.getByText("JM", { exact: true })
        ).toBeInTheDocument()
    })

    it("renders the correct initials for a different rider", () => {
        render(
            <PersonAvatar person={secondRider} />
        )

        expect(
            screen.getByText("AM", { exact: true })
        ).toBeInTheDocument()
    })

    it("does not render a wrench icon for a rider", () => {
        const { container } = render(
            <PersonAvatar person={rider} />
        )

        expect(
            getWrench(container)
        ).not.toBeInTheDocument()
    })

    it("delegates rider avatar rendering to the actual Initials component", () => {
        const expected = expectedInitials(
            rider.display_name
        )

        const { container } = render(
            <PersonAvatar person={rider} />
        )

        expect(
            container.innerHTML
        ).toBe(expected)
    })

    // --------------------------------------------------
    // Role handling - 3 tests
    // --------------------------------------------------

    it("falls back to initials when the role is missing", () => {
        const person = {
            id: 701,
            display_name: "Taylor Smith",
        }

        const { container } = render(
            <PersonAvatar person={person} />
        )

        expect(
            screen.getByText("TS", { exact: true })
        ).toBeInTheDocument()

        expect(
            getWrench(container)
        ).not.toBeInTheDocument()
    })

    it("falls back to initials for an unrecognized role", () => {
        const person = {
            id: 702,
            display_name: "Morgan Lee",
            role: "unknown",
        }

        const { container } = render(
            <PersonAvatar person={person} />
        )

        expect(
            screen.getByText("ML", { exact: true })
        ).toBeInTheDocument()

        expect(
            getWrench(container)
        ).not.toBeInTheDocument()
    })

    it("uses a case-sensitive comparison for the shop role", () => {
        const person = {
            id: 703,
            display_name: "Performance Garage",
            role: "SHOP",
        }

        const expected = expectedInitials(
            person.display_name
        )

        const { container } = render(
            <PersonAvatar person={person} />
        )

        expect(
            getWrench(container)
        ).not.toBeInTheDocument()

        expect(
            container.innerHTML
        ).toBe(expected)
    })

    // --------------------------------------------------
    // Component updates - 3 tests
    // --------------------------------------------------

    it("updates the initials when the displayed rider changes", () => {
        const { rerender } = render(
            <PersonAvatar person={rider} />
        )

        expect(
            screen.getByText("JM", { exact: true })
        ).toBeInTheDocument()

        rerender(
            <PersonAvatar person={secondRider} />
        )

        expect(
            screen.getByText("AM", { exact: true })
        ).toBeInTheDocument()

        expect(
            screen.queryByText("JM", { exact: true })
        ).not.toBeInTheDocument()
    })

    it("replaces rider initials with a wrench when switching to a shop", () => {
        const { container, rerender } = render(
            <PersonAvatar person={rider} />
        )

        rerender(
            <PersonAvatar person={shop} />
        )

        expect(
            getWrench(container)
        ).toBeInTheDocument()

        expect(
            screen.queryByText("JM", { exact: true })
        ).not.toBeInTheDocument()
    })

    it("replaces the wrench with initials when switching to a rider", () => {
        const { container, rerender } = render(
            <PersonAvatar person={shop} />
        )

        expect(
            getWrench(container)
        ).toBeInTheDocument()

        rerender(
            <PersonAvatar person={rider} />
        )

        expect(
            getWrench(container)
        ).not.toBeInTheDocument()

        expect(
            screen.getByText("JM", { exact: true })
        ).toBeInTheDocument()
    })
})
